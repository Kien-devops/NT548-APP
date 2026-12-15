-- Local Docker Compose initialization only. Never applied automatically to RDS.
CREATE TABLE IF NOT EXISTS orders (
  order_id VARCHAR(64) PRIMARY KEY,
  customer VARCHAR(160) NOT NULL,
  total DECIMAL(12,2) NOT NULL,
  status VARCHAR(32) NOT NULL,
  user_id VARCHAR(64) NULL,
  product_id INT NULL,
  created_at TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT IGNORE INTO orders (order_id, customer, total, status)
VALUES ('ORD-9021', 'Nguyễn Văn A', 49.99, 'COMPLETED');
