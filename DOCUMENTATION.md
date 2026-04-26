# SCMD Pro - Enterprise Security Management System Documentation
## Version: 2.5.0-Enterprise (Firebase, Performance & Logic Guards)
## Source of Truth (SOT)

Tài liệu này đóng vai trò là kiến trúc chuẩn và đặc tả nghiệp vụ cho hệ thống SCMD Pro. Mọi thay đổi trong tương lai phải tuân thủ các nguyên tắc được định nghĩa tại đây.

---

## 1. High-level Architecture

Hệ thống được xây dựng theo mô hình **B2B SaaS Multi-tenancy** với kiến trúc **Clean Architecture** và **Event-Driven**, kết hợp khả năng lưu trữ phân tán giữa **PostgreSQL** (Core Data) và **Firebase/Firestore** (Real-time & Evidence Storage).

### 1.1 Data Flow Diagram (Luồng dữ liệu)
React App (Vite + PWA) <---> Express.js Server (Node.js) <---> PostgreSQL (Managed)
                                 |
                                 +---> Redis (BullMQ / Pub-Sub Adapter / Caching)
                                 |
                                 +---> Firebase (Firestore / Auth / Storage)
                                 |
                                 +---> Gemini AI (Logic Analysis & Evaluation)

1.  **Request Pipeline**: Client gửi request -> Nginx/Cloud Run (SSL Termination) -> Express Middlewares (Correlation ID, Rate Limit, Auth, Tenant Context).
    - Áp dụng **Express Route-Level Execution**: `req.on('close')` để giải phóng khóa Idempotency nếu request gặp sự cố rớt mạng.
2.  **Multitenancy Isolation**:
    - Hệ thống nhận diện `tenantId` dựa trên Subdomain. Caching trạng thái Tenant đảm bảo các tenant suspended bị khóa hệ thống ngay lập tức trên Auth middleware.
    - **Prisma Isolation Guard**: Một lớp mở rộng của Prisma Client tự động inject `tenant_id` vào mọi câu lệnh `WHERE` và `DATA` của các bảng scoped. Áp dụng Strict Whitelist Model thay vì heuristic scan để chống False-Positive. `withTenant` tự động bypass `$transaction` với flag `readOnly`.
-   **Resilience & AI Safeguards**: 
    -   Sử dụng **Circuit Breaker (opossum)** cho tất cả các dịch vụ tích hợp AI (Gemini).
3.  **Real-time Stream (Scalable)**:
    -   Sử dụng Dedicated **RedisPubSubPool** cải thiện băng thông Pub/Sub cho hệ thống Socket.io.
    -   Socket kết nối được quản lý chặt chẽ với Rate-Limiting để chống DoS và đảm bảo kết nối bị ngắt (`resetSocket`) bằng tay trong quá trình Logout để chống rò rỉ phiên.
4.  **Reliability (Outbox Pattern & Worker Queues)**:
    -   **Worker Phân Luồng**: Logic ngầm định tách thành Heavy Worker (Concurrency: 3, dành cho PDF) và Light Worker (Concurrency: 30, dành cho Notifications).
    -   **Outbox Transaction Minification**: `OutboxProcessor` sử dụng mini-transactions và nhả `FOR UPDATE SKIP LOCKED` thay vì khóa batch dài hạn (tránh Database Lock contention).
    -   **Thundering Herd Cache**: Áp dụng exponential backoff khi cache miss wait thay vì delay cứng 500ms tĩnh.

---

## 2. Feature Specifications (Đặc tả chức năng)

### 2.1 Smart Patrol (Tuần tra thông minh)
-   **QR Scan & Verify**: Bảo vệ quét mã QR tại mục tiêu. Hệ thống xác thực tọa độ GPS và thời gian thực.
-   **Logic Chống Gian Lận (Anti-Fraud)**: Sử dụng chữ ký số (Digital Signature).
-   **PWA Offline Mode**: Hỗ trợ tuần tra khi mất sóng. Dữ liệu lưu vào IndexedDB, đẩy vào BullMQ khi có mạng thông qua Service Worker.
-   **Conflict Resolution**: Áp dụng cơ chế khử trùng lặp (Deduplication) dựa trên `offlineTimestamp` trong cửa sổ 60 giây.

### 2.2 The Watcher (AI Insights)
-   **Gemini Service Integration**: Phân tích quỹ đạo di chuyển (Trajectory) của bảo vệ trong ca trực.
-   **Phát hiện bất thường**: AI nhận diện các hành vi nghi vấn như: Di chuyển quá nhanh, đi tắt, hoặc ảnh chụp báo cáo không khớp.
-   **Evaluation Engine**: AI hỗ trợ xếp hạng nhà thầu dựa trên lịch sử SLA tích lũy.
-   **Resilience (Cầu dao tự động)**: Hệ thống tích hợp Circuit Breaker. Khi Gemini API quá tải, hệ thống tự động trả về kết quả giả định "Suspicious" để quản lý con người kiểm tra, tránh làm đứng line sản xuất.

### 2.3 Incident Lifecycle (Vòng đời sự cố)
-   **Full Lifecycle Management**: Chuyển đổi từ "Báo cáo tĩnh" sang "Vòng đời động": `Mới báo cáo` -> `Đang điều tra (Assignee)` -> `Đã xử lý (Resolution Notes)` -> `Đóng`.
-   **Advanced Filtering & UX**: Hỗ trợ bộ lọc thông minh theo Trạng thái (Status), Mức độ (Severity), và Thời gian (Date Range). Giao diện tối ưu hóa hiển thị thẻ (Card-based table) giúp quản trị viên nắm bắt nhanh hiện trạng.
-   **MTTR Tracking**: Hệ thống tự động tính toán Mean Time To Resolve (Thời gian xử lý trung bình) dựa trên các mốc timestamp real-time.
-   **Evidence Compliance**: Yêu cầu hình ảnh và biên bản hiện trường tại bước Xử lý để đảm bảo bằng chứng pháp lý đối với khách hàng.

### 2.4 Surprise Audit (Kiểm tra đột xuất)
-   **Digital Checklist**: Auditor thực hiện kiểm tra hiện trường thông qua app với các tiêu chí SLA định sẵn.
-   **Anti-Tamper Evidence**: Gắn tọa độ GPS và Timestamp vào biên bản audit tại thời điểm tạo, ngăn chặn việc hậu kiểm (post-audit) gian lận.
-   **Penalty Calculation**: Điểm audit trực tiếp ảnh hưởng đến Compliance Score hàng tháng của nhà thầu.

### 2.5 Vendor Performance Evaluation (Xếp hạng nhà thầu)
-   **Cumulative Scoring**: Tính điểm tích lũy 12 tháng theo trọng số (weighted score), ưu tiên các tháng gần nhất.
-   **Automatic Ranking**: Phân loại nhà thầu thành `Chiến lược`, `Đạt chuẩn`, `Cần cải thiện`, and `Nguy cơ`.
-   **Contract Renewal Intelligence**: Cung cấp dữ liệu lịch sử khách quan để ra quyết định gia hạn hoặc chấm dứt hợp đồng.

### 2.6 UI Design Language: SCMD Pro Navy Theme
-   **Primary Palette**: Deep Navy (`#0D1324`), Primary Blue (`#2563EB`), Blue 400 (`#4285F4`), Light Silver (`#CCD6F6`).
-   **Thumb-first UX**: Các thành phần điều hướng và hành động chính (Bottom bar, Scan button) được đặt tại vùng thuận tiện cho ngón cái trên thiết bị di động.
-   **Typography**: Sử dụng Inter (Sans-serif) làm phông chữ chính cho mọi giao diện và JetBrains Mono cho các dữ liệu kỹ thuật/GPS. Đã lược bỏ hoàn toàn các kiểu định dạng chữ nghiêng (italic) để nâng cấp trải nghiệm đọc và tạo sự tinh gọn hiện đại cho hệ thống.

### 2.7 Task & Staff Management
-   **Role-based Access Control (RBAC)**: Phân quyền chặt chẽ.
-   **Session Revocation (Token Versioning)**: Mỗi người dùng có một `tokenVersion`. Khi thay đổi quyền hoặc sa thải, hệ thống tăng version này để hủy ngay lập tức tất cả JWT đang lưu hành (kết quả được cache tại Redis để tối ưu hiệu năng).
-   **Idempotency**: Ngăn chặn trùng lặp dữ liệu.

### 2.8 Enterprise Observability (Giám sát doanh nghiệp)
-   **OpenTelemetry Integration**: Hệ thống tích hợp OTel để theo dõi toàn bộ vòng đời của một request.
-   **Distributed Tracing**: Gắn `traceId` xuyên suốt từ Express -> Prisma (DB) -> Redis (BullMQ/Cache).
-   **Exporting Data**: Hỗ trợ xuất dữ liệu qua giao thức OTLP/HTTP đến các hệ thống như Jaeger, Grafana Tempo, hoặc Datadog thông qua `OTEL_EXPORTER_OTLP_ENDPOINT`.
-   **Audit Correlation**: Nhật ký Audit log tự động ghi lại `trace_id` để phối hợp điều tra sự cố.

### 2.9 Phân hệ Billing & Plan (Gói Dịch Vụ)
Hệ thống quản lý Tenant hỗ trợ 3 phân hạng (Tiers) dịch vụ, tự động khóa hoặc mở rộng các tính năng tương ứng theo gói:
1.  **SCMD FREE (Khởi tạo dùng cơ bản)**: 
    - Miễn phí vĩnh viễn (0đ).
    - Giới hạn quy mô: Tối đa 1 Quản lý và 2 Nhân viên.
    - Tính năng: Giám sát tuần tra Real-time, Check-in QR Code, SOS & Alarm cơ bản.
2.  **Enterprise PRO (Bản tiêu chuẩn)**:
    - Chi phí: 99.000 VNĐ / Nhân viên.
    - Điểm nhấn: Sở hữu toàn bộ chức năng cốt lõi (SCMD CORE), tích hợp AI Watcher chống gian lận, báo cáo tự động Smart PDF & Excel, quản lý Vendor & SLA chuyên sâu, ưu tiên hỗ trợ 24/7 và tư vấn bảo mật 1:1.
3.  **Enterprise PRO MAX (Bản dành cho Tập đoàn)**:
    - Chi phí: Liên hệ bộ phận Kinh doanh.
    - SLA & Hạ tầng: Dedicated Server, Data Isolation, Cam kết SLA 99.99% uptime.
    - Dịch vụ đi kèm: White-label App, API Access để tuỳ biến tích hợp với hệ thống ERP nội bộ, và Customize định dạng báo cáo. Đội ngũ kỹ thuật hỗ trợ On-site.

---

## 3. API Reference & Environment

### 3.1 Core Endpoints (V1)
| Endpoint | Method | Permission | Description |
| :--- | :--- | :--- | :--- |
| `/api/v1/auth/login` | POST | Public | Đăng nhập hệ thống (Có rate limit) |
| `/api/v1/auth/trial-register` | POST | Public | Đăng ký dùng thử (Auto-provisioning) |
| `/api/v1/tenant/staff` | GET/POST | `staff:read/write` | Quản lý nhân sự |
| `/api/v1/tenant/incidents` | GET/POST | `log:read/write` | Quản lý vòng đời sự cố |
| `/api/v1/tenant/audits` | GET/POST | `staff:read/write` | Phiên kiểm tra đột xuất |
| `/api/admin/vendors/:id/evaluation` | GET | `vendor:read` | Lấy báo cáo đánh giá 12 tháng |
| `/api/v1/reports/generate-pdf` | POST | `report:generate` | Xuất báo cáo (Sử dụng Puppeteer) |

### 3.2 Environment Variables (`.env`)
-   **OTEL_EXPORTER_OTLP_ENDPOINT**: Endpoint xuất dữ liệu giám sát (ví dụ: Grafana Agent).
-   **OTEL_DEBUG**: Bật chế độ debug log cho OpenTelemetry (`true/false`).
-   `DATABASE_URL`: URI kết nối PostgreSQL (Prisma).
-   `REDIS_URL`: Kết nối Redis cho BullMQ và Caching.
-   `JWT_SECRET`: Khóa bí mật ký Access Token (15m).
-   `JWT_REFRESH_SECRET`: Khóa bí mật ký Refresh Token (7d).
-   `GEMINI_API_KEY`: API Key cho dịch vụ AI.
-   `CORS_ORIGIN`: Danh sách domain Front-end được phép truy cập.

---

## 4. Operation & Maintenance (Vận hành & Bảo trì)

### 4.1 Development Setup
1.  **Cài đặt**: `npm install`
2.  **Generate DB Client**: `npx prisma generate`
3.  **Run Dev**: `npm run dev` (Chạy cả API và Worker/Realtime).

### 4.2 Database Maintenance
-   **Migrations**: Sử dụng `npx prisma migrate dev` để cập nhật schema.
-   **RLS Setup**: Sau khi tạo bảng mới, cần chạy file `prisma/rls_setup.sql` để thiết lập Row-level Security ở tầng DB.
-   **Triggers**: Kiểm tra và nạp lại `prisma/realtime_triggers.sql` nếu hệ thống Socket.io không nhận được sự kiện từ DB.

### 4.3 Monitoring Metrics
Hệ thống cung cấp endpoint `/api/v1/monitor/metrics` (Dành cho Super Admin) để theo dõi:
-   Tỷ lệ lỗi (Error Rate).
-   Độ trễ API (Latency Tracking).
-   Trạng thái hàng chờ (Queue Status).

---

## 5. Security Protocols (Giao thức bảo mật)

-   **Zero Trust Architecture**: Mọi request đều phải được xác thực và kiểm tra quyền hạn (Auth Middleware).
-   **PII Protection**: Dữ liệu cá nhân nhạy cảm được mã hóa hoặc cô lập trong bảng riêng.
-   **Firestore Security Rules**: Áp dụng mô hình **8 trụ cột bảo mật (8 Pillars)** cho Firestore, đảm bảo mọi truy vấn đều được xác thực danh tính (Auth check) và đúng schema (isValidEntity).
-   **Input Validation**: Sử dụng **Zod** để validate schema đầu vào tại tầng Controller và UseCase.
