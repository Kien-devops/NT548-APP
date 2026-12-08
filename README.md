# NT548-APP — Microservices Application Codebase

Kho chứa mã nguồn của các microservices trong hệ thống **NT548**, được triển khai song song 2 môi trường (**DEV** & **PROD**) trên **Amazon ECS Fargate** qua **GitHub Actions + AWS IAM OIDC**.

Hạ tầng nền tảng (VPC, RDS MySQL `nt548` & `nt548_dev`, Shared ALB, ECS Cluster, ECR Repositories, IAM OIDC Roles, SNS Topics) được quản lý riêng biệt tại repository hạ tầng: [NT548 (Infra)](https://github.com/Jonnysilverfang/NT548).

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

Ứng dụng monorepo áp dụng kỹ thuật **Git-based Change Detection** để tách biệt build/test/deploy giữa các microservices, tránh build lại toàn bộ hệ thống khi chỉ có một service thay đổi:

### Các thành phần CI/CD tái sử dụng (`scripts/`)
- `scripts/detect-changes.sh`: Phân tích Git diff để xác định service thay đổi (`FRONTEND_CHANGED`, `USER_CHANGED`, `PRODUCT_CHANGED`, `ORDER_CHANGED`, `DATABASE_CHANGED`, `DOCS_ONLY`).
- `scripts/test-service.sh <service>`: Runner kiểm thử độc lập cho từng service.
- `scripts/build-service.sh <service> <tag> <env>`: Builder Docker chuẩn hóa, gắn tag commit SHA bất biến.
- `scripts/push-image.sh <service> <tag> <env>`: Push image lên ECR an toàn và idempotent (tương thích ECR Tag Immutability).
- `scripts/check-service-scan.sh <service> <tag> <env>`: Kiểm tra kết quả quét lỗ hổng ECR, fail-closed nếu `CRITICAL > 0` hoặc `HIGH > 0`.
- `scripts/generate-imagedefinitions.sh <account> <region> <tag> <env-file> <env>`: Tạo `imagedefinitions-<service>.json` (service thay đổi nhận tag mới; service không đổi giữ nguyên image URI đang chạy trên ECS).
- `scripts/prod-deploy.sh`: Triển khai song song có chọn lọc (selective parallel ECS rolling deployment) cho cả `ENVIRONMENT=dev` và `ENVIRONMENT=prod`.

---

## 3. Hai Workflows GitHub Actions

### Nhánh `dev` (`.github/workflows/dev-pipeline.yml` — Persistent Lightweight DEV)
DEV chạy song song với PROD trên cùng `nt548-shared-alb` (tài nguyên nhẹ `256 CPU / 512 MB`, `FARGATE_SPOT`, database riêng `nt548_dev`, định tuyến qua `Cookie: nt548-test=true`):
1. Push code lên nhánh `dev`.
2. **Change Detection & Selective Test**: Chỉ test các service thay đổi.
3. **Selective Build & Push DEV ECR**: Build và push image tag commit SHA lên `nt548-dev-*`.
4. **Security Gate**: Chạy `check-service-scan.sh`, chỉ cho qua khi `CRITICAL=0, HIGH=0`.
5. **Selective DEV Rolling Deploy**: Cập nhật các ECS service `nt548-dev-*` tương ứng.
6. **Cookie Smoke Test**: Chạy `scripts/dev-smoke-test.sh` xác minh `/health`, Login, Products, Orders qua `Cookie: nt548-test=true`.

### Nhánh `main` (`.github/workflows/prod-app.yml` — Production Rolling Deployment)
1. Push / Merge code vào nhánh `main`.
2. **Change Detection & Selective Test**: Chỉ test các service thay đổi.
3. **Selective Build, Push & Scan PROD ECR**: Kiểm tra bảo mật (`CRITICAL=0, HIGH=0`) và sinh `imagedefinitions-*.json`.
4. **SNS Notification + Manual Approval Gate**: Gửi email qua SNS Topic `nt548-prod-deployment-approval` kèm `SCAN_SUMMARY`, chờ duyệt tại GitHub Environment `prod-app`.
5. **Selective Parallel PROD Deploy**: Chạy `ENVIRONMENT=prod scripts/prod-deploy.sh` rolling deployment không downtime.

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
