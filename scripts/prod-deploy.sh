#!/bin/bash
set -euo pipefail

AWS_REGION="${AWS_REGION:-ap-southeast-2}"
CLUSTER_NAME="${CLUSTER_NAME:-nt548-cluster}"
ENVIRONMENT="${ENVIRONMENT:-prod}"
DEPLOY_MODE="${DEPLOY_MODE:-ecs}"
CODEDEPLOY_APP_NAME="${CODEDEPLOY_APP_NAME:-nt548-prod-ecs}"
CODEDEPLOY_HOOK_LAMBDA="${CODEDEPLOY_HOOK_LAMBDA:-nt548-codedeploy-api-validator}"
DESIRED_COUNT="${DESIRED_COUNT:-}"
COMPONENTS_FILE="${COMPONENTS_FILE:-changed_components.env}"
PYTHON_BIN="${PYTHON_BIN:-python3}"

[[ -f "$COMPONENTS_FILE" ]] || { echo "[ERROR] Missing $COMPONENTS_FILE" >&2; exit 1; }
# shellcheck disable=SC1090
source "$COMPONENTS_FILE"

for flag_name in FRONTEND_CHANGED USER_CHANGED PRODUCT_CHANGED ORDER_CHANGED; do
  flag_value="${!flag_name:-}"
  [[ "$flag_value" == "true" || "$flag_value" == "false" ]] || { echo "[ERROR] Invalid or missing $flag_name in $COMPONENTS_FILE" >&2; exit 1; }
done

register_new_task_definition() {
  local service="$1" container="$2" ecs_service="$3" image_uri="$4"
  local current_task_definition current_definition register_definition new_task_definition

  current_task_definition="$(aws ecs describe-services --cluster "$CLUSTER_NAME" --services "$ecs_service" --region "$AWS_REGION" --query 'services[0].taskDefinition' --output text)"
  [[ -n "$current_task_definition" && "$current_task_definition" != "None" ]] || { echo "[ERROR] No task definition for $ecs_service" >&2; return 1; }

  current_definition=".taskdef-${service}.json"
  register_definition=".taskdef-${service}-register.json"
  aws ecs describe-task-definition --task-definition "$current_task_definition" --region "$AWS_REGION" --query 'taskDefinition' --output json > "$current_definition"

  IMAGE_URI="$image_uri" CONTAINER_NAME="$container" CURRENT_DEFINITION="$current_definition" REGISTER_DEFINITION="$register_definition" "$PYTHON_BIN" - <<'PY'
import json, os
source = json.load(open(os.environ["CURRENT_DEFINITION"], encoding="utf-8"))
allowed = {"family", "taskRoleArn", "executionRoleArn", "networkMode", "containerDefinitions", "volumes", "placementConstraints", "requiresCompatibilities", "cpu", "memory", "pidMode", "ipcMode", "proxyConfiguration", "inferenceAccelerators", "ephemeralStorage", "runtimePlatform", "enableFaultInjection"}
definition = {key: value for key, value in source.items() if key in allowed}
name = os.environ["CONTAINER_NAME"]
for item in definition["containerDefinitions"]:
    if item.get("name") == name:
        item["image"] = os.environ["IMAGE_URI"]
        break
else:
    raise SystemExit(f"missing application container {name}")
json.dump(definition, open(os.environ["REGISTER_DEFINITION"], "w", encoding="utf-8"), separators=(",", ":"))
PY

  new_task_definition="$(aws ecs register-task-definition --cli-input-json "file://$register_definition" --region "$AWS_REGION" --query 'taskDefinition.taskDefinitionArn' --output text)"
  rm -f "$current_definition" "$register_definition"
  [[ -n "$new_task_definition" && "$new_task_definition" != "None" ]] || { echo "[ERROR] Registration failed for $service" >&2; return 1; }
  printf '%s\n' "$new_task_definition"
}

deploy_service_ecs() {
  local service="$1" container="$2" ecs_service="$3" new_task_definition="$4"
  local current_definition verified=false

  echo "[DEPLOY] $service -> new task definition $new_task_definition"
  if [[ -n "$DESIRED_COUNT" ]]; then
    aws ecs update-service --cluster "$CLUSTER_NAME" --service "$ecs_service" --task-definition "$new_task_definition" --desired-count "$DESIRED_COUNT" --region "$AWS_REGION" >/dev/null
  else
    aws ecs update-service --cluster "$CLUSTER_NAME" --service "$ecs_service" --task-definition "$new_task_definition" --region "$AWS_REGION" >/dev/null
  fi

  current_definition=".taskdef-${service}-verify.json"
  for _attempt in $(seq 1 60); do
    aws ecs describe-services --cluster "$CLUSTER_NAME" --services "$ecs_service" --region "$AWS_REGION" --query 'services[0]' --output json > "$current_definition"
    if EXPECTED_TASK_DEFINITION="$new_task_definition" VERIFY_DEFINITION="$current_definition" "$PYTHON_BIN" - <<'PY'
import json, os
service = json.load(open(os.environ["VERIFY_DEFINITION"], encoding="utf-8"))
expected = os.environ["EXPECTED_TASK_DEFINITION"]
active = service.get("taskDefinition")
primary = next((item for item in service.get("deployments", []) if item.get("status") == "PRIMARY"), None)
primary_task_definition = primary.get("taskDefinition") if primary else None
rollout_state = (primary or {}).get("rolloutState")
if active == expected and primary_task_definition == expected and rollout_state in (None, "COMPLETED"):
    raise SystemExit(0)
if rollout_state == "FAILED":
    raise SystemExit(
        f"Deployment rolled back or did not activate expected revision: active={active!r}, primary={primary_task_definition!r}, rolloutState={rollout_state!r}, expected={expected!r}"
    )
PY
    then
      verified=true
      break
    fi
    sleep 10
  done
  [[ "$verified" == "true" ]] || { echo "[ERROR] Timed out waiting for $service deployment to complete" >&2; rm -f "$current_definition"; return 1; }
  rm -f "$current_definition"
  echo "[VERIFY] $service active task definition: $new_task_definition"
}

deploy_service_codedeploy() {
  local service="$1" container="$2" port="$3" new_task_definition="$4"
  local dg_name="nt548-${ENVIRONMENT}-${service}-dg"
  local appspec_file=".appspec-${service}.json"
  local deployment_id status_json dep_status

  TASK_DEF_ARN="$new_task_definition" CONTAINER_NAME="$container" CONTAINER_PORT="$port" HOOK_NAME="$CODEDEPLOY_HOOK_LAMBDA" APPSPEC_FILE="$appspec_file" "$PYTHON_BIN" - <<'PY'
import json, os
spec = {
    "version": 0.0,
    "Resources": [{
        "TargetService": {
            "Type": "AWS::ECS::Service",
            "Properties": {
                "TaskDefinition": os.environ["TASK_DEF_ARN"],
                "LoadBalancerInfo": {
                    "ContainerName": os.environ["CONTAINER_NAME"],
                    "ContainerPort": int(os.environ["CONTAINER_PORT"]),
                },
            },
        }
    }],
    "Hooks": [{
        "AfterAllowTestTraffic": os.environ["HOOK_NAME"]
    }],
}
json.dump(spec, open(os.environ["APPSPEC_FILE"], "w", encoding="utf-8"), separators=(",", ":"))
PY

  local appspec_content
  appspec_content="$(cat "$appspec_file")"
  rm -f "$appspec_file"

  local revision_file=".revision-${service}.json"
  APPSPEC_CONTENT="$appspec_content" REVISION_FILE="$revision_file" "$PYTHON_BIN" - <<'PY'
import json, os
rev = {
    "revisionType": "AppSpecContent",
    "appSpecContent": {
        "content": os.environ["APPSPEC_CONTENT"]
    }
}
json.dump(rev, open(os.environ["REVISION_FILE"], "w", encoding="utf-8"), separators=(",", ":"))
PY

  deployment_id="$(aws deploy create-deployment \
    --application-name "$CODEDEPLOY_APP_NAME" \
    --deployment-group-name "$dg_name" \
    --revision "file://$revision_file" \
    --region "$AWS_REGION" \
    --query 'deploymentId' \
    --output text)"
  rm -f "$revision_file"
  [[ -n "$deployment_id" && "$deployment_id" != "None" ]] || { echo "[ERROR] CodeDeploy creation failed for $service" >&2; return 1; }
  echo "[CODEDEPLOY] $service started deployment $deployment_id (taskDef=$new_task_definition)"

  status_json=".codedeploy-${service}.json"
  for _attempt in $(seq 1 90); do
    aws deploy get-deployment --deployment-id "$deployment_id" --region "$AWS_REGION" --query 'deploymentInfo' --output json > "$status_json"
    dep_status="$("$PYTHON_BIN" - "$status_json" <<'PY'
import json, sys
info = json.load(open(sys.argv[1], encoding="utf-8"))
print(info.get("status", "Unknown"))
PY
)"
    case "$dep_status" in
      Succeeded)
        rm -f "$status_json"
        echo "[VERIFY] $service CodeDeploy Blue/Green succeeded ($deployment_id)"
        return 0
        ;;
      Failed|Stopped)
        "$PYTHON_BIN" - "$status_json" "$service" <<'PY'
import json, sys
info = json.load(open(sys.argv[1], encoding="utf-8"))
print(f"[ERROR] {sys.argv[2]} CodeDeploy {info.get('status')}: error={info.get('errorInformation')} rollback={info.get('rollbackInformation')}", file=sys.stderr)
PY
        rm -f "$status_json"
        return 1
        ;;
    esac
    sleep 10
  done

  rm -f "$status_json"
  echo "[ERROR] Timed out waiting for $service CodeDeploy deployment $deployment_id" >&2
  return 1
}

deploy_service() {
  local service="$1" flag container port ecs_service image_definition image_uri new_task_definition
  case "$service" in
    frontend) flag="${FRONTEND_CHANGED:-false}"; container=frontend; port=80; ecs_service="nt548-${ENVIRONMENT}-frontend" ;;
    user) flag="${USER_CHANGED:-false}"; container=user; port=5001; ecs_service="nt548-${ENVIRONMENT}-user" ;;
    product) flag="${PRODUCT_CHANGED:-false}"; container=product; port=5002; ecs_service="nt548-${ENVIRONMENT}-product" ;;
    order) flag="${ORDER_CHANGED:-false}"; container=order; port=5003; ecs_service="nt548-${ENVIRONMENT}-order" ;;
    *) echo "[ERROR] Unknown service: $service" >&2; return 1 ;;
  esac
  if [[ "$flag" != "true" ]]; then echo "[SKIP] $service unchanged"; return 0; fi

  image_definition="imagedefinitions-${service}.json"
  [[ -f "$image_definition" ]] || { echo "[ERROR] Missing $image_definition" >&2; return 1; }
  image_uri="$(IMAGE_DEFINITION="$image_definition" CONTAINER_NAME="$container" "$PYTHON_BIN" - <<'PY'
import json, os
items = json.load(open(os.environ["IMAGE_DEFINITION"], encoding="utf-8"))
name = os.environ["CONTAINER_NAME"]
for item in items:
    if item.get("name") == name and item.get("imageUri"):
        print(item["imageUri"])
        break
else:
    raise SystemExit(f"missing image definition for {name}")
PY
)"
  [[ -n "$image_uri" ]] || { echo "[ERROR] Empty image URI for $service" >&2; return 1; }

  new_task_definition="$(register_new_task_definition "$service" "$container" "$ecs_service" "$image_uri")"

  if [[ "$DEPLOY_MODE" == "codedeploy" ]]; then
    deploy_service_codedeploy "$service" "$container" "$port" "$new_task_definition"
  else
    deploy_service_ecs "$service" "$container" "$ecs_service" "$new_task_definition"
  fi
}

pids=()
pid_services=()
for service in frontend user product order; do
  case "$service" in
    frontend) changed="${FRONTEND_CHANGED:-false}" ;;
    user) changed="${USER_CHANGED:-false}" ;;
    product) changed="${PRODUCT_CHANGED:-false}" ;;
    order) changed="${ORDER_CHANGED:-false}" ;;
  esac
  if [[ "$changed" == "true" ]]; then deploy_service "$service" & pids+=("$!"); pid_services+=("$service"); else echo "[SKIP] $service unchanged"; fi
done

if ((${#pids[@]} == 0)); then echo "[SKIP] No application service changes detected."; exit 0; fi
failed=0
for index in "${!pids[@]}"; do
  wait "${pids[$index]}" || { echo "[ERROR] ${pid_services[$index]} deployment failed" >&2; failed=1; }
done
exit "$failed"
