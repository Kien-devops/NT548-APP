# NT548-APP — Microservices Application Codebase

![Node.js](https://img.shields.io/badge/Node.js-20-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12_Flask-3776AB?style=flat-square&logo=python&logoColor=white)
![Nginx](https://img.shields.io/badge/Nginx-SPA_%26_Proxy-009639?style=flat-square&logo=nginx&logoColor=white)
![MySQL](https://img.shields.io/badge/Amazon_RDS-MySQL-4479A1?style=flat-square&logo=mysql&logoColor=white)
![ECS Fargate](https://img.shields.io/badge/Amazon_ECS-Fargate-FF9900?style=flat-square&logo=amazonecs&logoColor=white)
![CodeDeploy](https://img.shields.io/badge/AWS_CodeDeploy-Blue%2FGreen-1D8102?style=flat-square)
![GitHub Actions](https://img.shields.io/badge/GitHub_Actions-OIDC_CI%2FCD-2088FF?style=flat-square&logo=githubactions&logoColor=white)

Kho chứa mã nguồn các microservices trong hệ thống **NT548**, triển khai song song 2 môi trường (**DEV** & **PROD**) trên **Amazon ECS Fargate** qua **GitHub Actions + AWS IAM OIDC**.

Hạ tầng nền tảng (VPC, RDS MySQL `nt548` & `nt548_dev`, Shared ALB HTTP `:80` / HTTPS `:443` via Route 53 + ACM `devopsss.site` / Test `:8080`, ECS Cluster `nt548-cluster`, 9 ECR Repositories, IAM OIDC & Service Roles, CodeDeploy Blue/Green `nt548-prod-ecs`, Log Pipeline & Monitoring, SNS Topics) được quản lý tại repository hạ tầng: [NT548 (Infra)](https://github.com/Jonnysilverfang/NT548).

<table>
  <tr>
    <td width="50%" align="center">
      <strong>Trang đăng nhập HTTPS Live (<code>https://devopsss.site/login.html</code>)</strong><br />
      <img src="./docs/evidence/04-app-live-https-login.jpg" alt="App Live HTTPS Login" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>Bảng điều khiển sau đăng nhập (<code>https://devopsss.site/index.html</code> — 4/4 Sẵn sàng)</strong><br />
      <img src="./docs/evidence/05-app-live-https-dashboard.png" alt="App Live HTTPS Dashboard" width="100%" />
    </td>
  </tr>
</table>

---

## 1. Cấu trúc Microservices

| Service | Runtime / Công nghệ | Port | Chức năng chính |
|---|---|---:|---|
| [frontend](./frontend) | Nginx SPA | `80` | Giao diện điều khiển (Console), Health check, Reverse proxy |
| [be-user-service](./be-user-service) | Node.js / Express | `5001` | Xác thực người dùng, băm mật khẩu (Scrypt), cấp phát JWT |
| [be-product-service](./be-product-service) | Python / Flask | `5002` | API quản lý danh mục sản phẩm (yêu cầu JWT Bearer token) |
| [be-order-service](./be-order-service) | Node.js / Express | `5003` | API quản lý đơn hàng (yêu cầu JWT Bearer token) |
| [database](./database) | SQL Migrations | `3306` | Script khởi tạo schema cơ sở dữ liệu |

---

## 2. Kiến trúc CI/CD Tối ưu (GitHub Actions + Change Detection)

Monorepo áp dụng **Git-based Change Detection** để tách biệt build/test/deploy giữa các microservices, tránh build lại toàn bộ hệ thống khi chỉ có một service thay đổi:

| Script (`scripts/`) | Vai trò trong Pipeline |
| :--- | :--- |
| `scripts/detect-changes.sh` | Phân tích Git diff để xác định service thay đổi (`FRONTEND_CHANGED`, `USER_CHANGED`, `PRODUCT_CHANGED`, `ORDER_CHANGED`, `DATABASE_CHANGED`, `DOCS_ONLY`). |
| `scripts/test-service.sh <service>` | Runner kiểm thử độc lập cho từng service. |
| `scripts/build-service.sh <service> <tag> <env>` | Builder Docker chuẩn hóa, gắn tag commit SHA bất biến. |
| `scripts/push-image.sh <service> <tag> <env>` | Push image lên ECR an toàn và idempotent (tương thích ECR Tag Immutability). |
| `scripts/check-service-scan.sh <service> <tag> <env>` | Kiểm tra kết quả quét lỗ hổng ECR, fail-closed nếu `CRITICAL > 0` hoặc `HIGH > 0`. |
| `scripts/generate-imagedefinitions.sh` | Tạo `imagedefinitions-<service>.json` (service đổi nhận tag mới; service không đổi giữ nguyên image URI đang chạy). |
| `scripts/prod-deploy.sh` | Triển khai có chọn lọc, hỗ trợ cả **ECS Rolling Deploy** (`DEPLOY_MODE=ecs` cho DEV) và **CodeDeploy Blue/Green** (`DEPLOY_MODE=codedeploy` cho PROD). |
| `scripts/dev-smoke-test.sh` | Kiểm thử end-to-end DEV qua `Cookie: nt548-test=true` (`/health`, Login, Products, Orders). |
| `scripts/test-prod-deploy.sh` | Test suite kiểm tra logic script deploy. |

---

## 3. Hai Workflows GitHub Actions & Minh chứng Thực tế

### Nhánh `dev` (`.github/workflows/dev-pipeline.yml` — Persistent Lightweight DEV Auto `1 -> 0`)
DEV dùng chung `nt548-shared-alb` với PROD (`256 CPU / 512 MB`, `FARGATE_SPOT`, database riêng `nt548_dev`, định tuyến qua `Cookie: nt548-test=true`):
1. Push code lên nhánh `dev` (hoặc chạy `workflow_dispatch` với tùy chọn `keep_running`).
2. **Change Detection & Selective Test**: Chỉ test các service thay đổi.
3. **Selective Build & Push DEV ECR**: Build và push image tag commit SHA lên `nt548-dev-*`.
4. **Security Gate**: Chạy `check-service-scan.sh`, chỉ cho qua khi `CRITICAL=0, HIGH=0`.
5. **Scale DEV `0 -> 1` & Selective ECS Deploy**: Chạy `ENVIRONMENT=dev DEPLOY_MODE=ecs DESIRED_COUNT=1 scripts/prod-deploy.sh` cập nhật service thay đổi và scale đủ 4 service `nt548-dev-*` lên `1`.
6. **Cookie Smoke Test**: Chạy `scripts/dev-smoke-test.sh` xác minh `/health`, Login, Products, Orders qua `Cookie: nt548-test=true`.
7. **Auto Scale `1 -> 0`**: Tự động scale cả 4 service `nt548-dev-*` về `desired_count=0` sau khi smoke test hoàn tất để tiết kiệm chi phí (trừ khi `keep_running=true`).

### Nhánh `main` (`.github/workflows/prod-app.yml` — Production CodeDeploy Blue/Green Deployment)
1. Push / Merge code vào nhánh `main`.
2. **Change Detection & Selective Test**: Chỉ test các service thay đổi.
3. **Selective Build, Push & Scan PROD ECR**: Kiểm tra bảo mật (`CRITICAL=0, HIGH=0`) và sinh `imagedefinitions-*.json`.
4. **SNS Notification + Manual Approval Gate**: Gửi email qua SNS Topic `nt548-prod-deployment-approval` kèm `SCAN_SUMMARY`, chờ duyệt tại GitHub Environment `prod-app`.
5. **Selective Parallel PROD Blue/Green Deploy**: Chạy `ENVIRONMENT=prod DEPLOY_MODE=codedeploy scripts/prod-deploy.sh` kích hoạt **AWS CodeDeploy Blue/Green** (`nt548-prod-ecs`) — kiểm thử Green target groups trên Test Listener `:8080` bằng Lambda `nt548-codedeploy-api-validator`, tự động rollback nếu CloudWatch 5XX alarms kích hoạt.

<table>
  <tr>
    <td width="50%" align="center">
      <strong>DEV Pipeline (<code>dev-pipeline.yml</code> — ECR Scan Gate &amp; Auto 1 → 0)</strong><br />
      <img src="./docs/evidence/01-gha-dev-pipeline.png" alt="DEV Pipeline" width="100%" />
    </td>
    <td width="50%" align="center">
      <strong>PROD Pipeline (<code>prod-app.yml</code> — ECR Scan &amp; Approval Gate)</strong><br />
      <img src="./docs/evidence/02-gha-prod-app-pipeline.png" alt="PROD App Pipeline" width="100%" />
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <strong>AWS CodeDeploy Blue/Green (<code>nt548-prod-ecs</code> — 4 Deployment Groups <code>Succeeded</code>)</strong><br />
      <img src="./docs/evidence/03-codedeploy-deployment-groups.jpg" alt="CodeDeploy Deployment Groups" width="85%" />
    </td>
  </tr>
</table>

### Cấu hình GitHub cho `NT548-APP`
- **Repository Variables**:
  - `AWS_REGION`: `ap-southeast-2`
  - `AWS_DEV_ROLE_ARN`: ARN của `nt548-gha-dev-role`
  - `AWS_PROD_APP_ROLE_ARN`: ARN của `nt548-gha-prod-app-role`
- **GitHub Environment**: Tạo `prod-app` với **Required reviewers**.

---

## 4. Khởi chạy thử nghiệm cục bộ (Local Development)

Yêu cầu Docker và Docker Compose:

```bash
# 1. Sao chép biến môi trường
cp .env.example .env

# 2. Khởi động toàn bộ stack microservices
docker compose up -d

# 3. Kiểm tra trạng thái
docker compose ps
```

Truy cập giao diện tại: `http://localhost:8080` (hoặc cổng cấu hình trong `.env`).
