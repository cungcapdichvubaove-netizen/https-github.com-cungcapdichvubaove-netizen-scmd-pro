# Changelog
All notable changes to the SCMD Pro will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.1.5] - 2026-04-26 (Brand Identity Refactor)
### Changed
- **Brand Colors**: Cập nhật toàn bộ hệ thống màu sắc theo chuẩn nhận diện thương hiệu mới. `Deep Navy` (#0A192F) -> `#0D1324`, `Primary Blue` (#2563EB) và `Blue 400` (#4285F4) thay thế cho `Cyber Cyan` (#64FFDA).
- **Typography**: Đã lược bỏ hoàn toàn phong cách chữ in nghiêng (italic) theo định hướng giao diện thiết kế chuyên nghiệp, loại bỏ nét rườm rà.
- **Admin Dashboard**: Cải tiến phân hệ Billing & Plan, chia thành 3 gói dịch vụ rõ ràng:
  1. **SCMD FREE**: Khởi tạo dùng cơ bản, tối đa 1 quản lý và 2 nhân viên (0đ).
  2. **Enterprise PRO**: Đầy đủ tính năng cốt lõi, tích hợp AI Watcher chống gian lận, báo cáo tự động, quản lý Vendor & SLA. Hỗ trợ 24/7 và tư vấn 1:1. (99.000đ/nhân viên).
  3. **Enterprise PRO MAX**: Gói giải pháp toàn diện cho tập đoàn lớn, bao gồm Server riêng (Data Isolation), SLA 99.99%, White-label App, API mở và Customize hệ thống. (Liên hệ).

## [1.1.4] - 2026-04-26 (Firebase Core Integration & Security Hardening)
### Added
- **Firebase Provisioning**: Hoàn tất tích hợp Firebase Admin SDK và Client SDK cho các dịch vụ real-time và authentication bổ trợ.
- **Master Gate Security Rules**: Triển khai bộ quy tắc bảo mật `firestore.rules` theo mô hình Zero-Trust, bảo vệ dữ liệu Tenant khỏi việc truy cập trái phép.
- **Connection Health Monitor**: Bổ sung cơ chế tự kiểm tra kết nối (`test/connection`) giúp hệ thống tự phục hồi và cảnh báo sớm nếu Firebase Gateway gặp sự cố.
- **Firebase Blueprint**: Cập nhật tệp cấu hình IR (`firebase-blueprint.json`) để đồng bộ hóa cấu trúc dữ liệu giữa logic nghiệp vụ và cơ sở dữ liệu NoSQL.

### Fixed
- **Permission Denied Loop**: Khắc phục lỗi "Missing or insufficient permissions" khi khởi chạy ứng dụng bằng cách ưu tiên các quy tắc kiểm tra kết nối lên hàng đầu.
- **Firestore Latency**: Chuyển đổi từ `getDocFromServer` sang `getDoc` cho các tác vụ kiểm tra ban đầu để tối ưu hóa hiệu năng và giảm độ trễ trong môi trường mạng không ổn định.

## [1.1.3] - 2026-04-26 (Performance & Logic Guard Updates)
### Added
- **Idempotency Stability**: Thêm sự kiện `on('close')` để giải phóng khóa Idempotency nếu request bị rớt mạng hoặc crash giữa chừng.
- **Incident State Machine**: Bổ sung validation chặt chẽ cho quá trình chuyển đổi trạng thái (open → investigating → resolved → closed).
- **Tránh Double Check-in**: Hàm điểm danh (Attendance) đã ngăn chặn check-in nhiều lần trong cùng một ngày.
- **Rate Limiter cho Socket.io**: Áp dụng giới hạn tốc độ (Rate Limit) cho mỗi socket để tránh tấn công DoS/Flood events qua WebSocket.
- **Cấu hình Worker Linh Hoạt**: Cải tiến logic worker để hỗ trợ Light (30 concurrency) và Heavy jobs (3 concurrency).

### Changed
- **Quản lý Connection RedisPubSub**: Tách riêng hai instance pub/sub hoạt động độc lập nhằm cải thiện thông lượng Pub/Sub của Socket/BullMQ.
- **N+1 Query Optimization**: Replace aggregate JS operations with `groupBy` in PostgreSQL cho function `getAttendance`.
- **Phân luồng Queue**: Bổ sung `getHeavyQueue` và `getLightQueue` thay thế cho queue tự động duy nhất `getAutomationQueue`.
- **Transaction Overhead Reduction**: Bổ sung cờ `readOnly` cho `withTenant`, tránh tạo Transaction block cho các query chỉ đọc (read-only).

### Fixed
- **Socket Disconnection Session**: Bổ sung lệnh `resetSocket` khi đăng xuất để chấm dứt các phòng (rooms) cũ.
- **Cross-tenant Bypass Patrol**: `patrolLog.findMany` trong sync service giờ đã đi qua Isolation Layer dựa trên `db.forTenant`.
- **False Positive Deep Scan**: Tránh bị chặn false-positive trong RLS do việc kiểm tra heuristic chuỗi; nay áp dụng Strict Whitelist Model Mapping.
- **Thundering Herd Retry Delay**: Khách hàng lấy cache miss sẽ retry bằng thuật toán *exponential backoff* thay vì chờ tĩnh (static 500ms).
- **Outbox N+1 Lock Process**: Events được xử lý từng phần tử bằng mini-transactions để nhả Row Lock (`FOR UPDATE`) nhanh hơn.
- **Cache Invalidation Guard**: Hàm `updateCheckpoint` và `deleteCheckpoint` xóa cache triệt để, khắc phục lỗi Partial Cache Invaliation.

## [1.1.2] - 2026-04-25 (PWA & UX Modernization)
### Added
- **PWA Integration**: Tích hợp `vite-plugin-pwa` hỗ trợ cài đặt ứng dụng trên Mobile/Desktop và hoạt động Offline cơ bản.
- **Service Worker**: Triển khai cơ chế caching tài nguyên tĩnh và đồng bộ dữ liệu ngầm (background sync logic).
- **Incident List 2.0**: Cải tiến giao diện danh sách sự cố với bộ lọc đa năng (Trạng thái, Mức độ ưu tiên, Thời gian) và chức năng sắp xếp.
- **Navy Theme Branding**: Chuẩn hóa hệ thống màu sắc `Deep Navy` chuyên nghiệp xuyên suốt ứng dụng.

### Changed
- **PatrolDashboard UX**: Điều chỉnh Action Bar (Scan QR) lên cao hơn để tránh xung đột với menu điều hướng, tối ưu cho thao tác một tay (Thumb-first).
- **Tenant List UI**: Làm mới danh sách Tenant theo phong cách Navy hiện đại, hỗ trợ hiển thị thẻ trực quan.

### Fixed
- **UI Overlap**: Khắc phục lỗi nút SOS và QR Scan che khuất các lựa chọn menu trên màn hình nhỏ.
- **Typing & Linting**: Xử lý các cảnh báo biến chưa sử dụng trong module quản lý sự cố.

## [1.1.1] - 2026-04-25 (Operations & Vendor Performance)
### Added
- **Incident Lifecycle Management**: Hệ thống quản lý vòng đời sự cố từ `Mới` -> `Tiếp nhận` -> `Xử lý` -> `Đóng`.
- **MTTR Stats**: Dashboard hiển thị chỉ số Mean Time To Resolve (MTTR) giúp tối ưu SLA xử lý sự cố.
- **Vendor Cumulative Evaluation**: Thuật toán đánh giá nhà thầu tích lũy 12 tháng với trọng số ưu tiên tháng gần nhất.
- **Vendor Ranking**: Phân loại nhà thầu tự động (`Chiến lược`, `Đạt chuẩn`, `Cần cải thiện`, `Nguy cơ`).
- **Surprise Audit System**: Tính năng kiểm tra đột xuất hiện trường với bằng chứng số hóa và GPS.

### Changed
- **Incident Schema Update**: Bổ sung các trường `assignedToId`, `investigatingAt`, `resolvedAt`, `closedAt`, và `resolutionNotes`.
- **Incident List Filters**: Cập nhật UI hỗ trợ lọc sự cố theo trạng thái thực tế.

## [1.1.0] - 2026-04-24 (Subscription & Logic Hardening)
### Added
- **Subscription Management (FREE/PRO)**: Triển khai hệ thống phân tầng dịch vụ (PRO/FREE) thông qua `subscriptionPlan`.
- **SuperAdmin Subscription UI**: Dashboard dành cho SuperAdmin cho phép chuyển đổi tức thời gói cước của Tenant.
- **UpdateTenantSubscriptionUseCase**: Business logic chuẩn Clean Architecture cho việc nâng cấp/hạ cấp gói cước.

### Fixed
- **Auth Context Logic**: Sửa lỗi ưu tiên toán tử (operator precedence) trong `AuthContext.tsx` khi xác định plan của người dùng, đảm bảo logic PRO/FREE phản ánh đúng trạng thái thực tế của Tenant.
- **SuperAdmin Stats Sync**: Đồng bộ logic thống kê (Stats) trong `superadmin.service.ts` để tính toán dựa trên `subscriptionPlan` mới thay vì chỉ dựa vào trường `plan` cũ.
- **Task Management RBAC**: Thêm quyền `task:read` và `task:write` cho hệ thống phân quyền (Super Admin, Tenant Admin, Supervisor, Technician, Guard).
- **Trạng thái Incident PostgreSQL**: Model `Incident` được thiết lập trên PostgreSQL (thay vì Firestore) bảo đảm Single Source of Truth cho dữ liệu tenant. 

### Fixed
- **Bypass Isolation Guard**: Khắc phục lỗ hổng query Prisma (như `prisma.staff.findMany`) không đi qua Isolation Guard; đã thay thế bằng `db.system()` cho Super Admin logic và `db.forTenant()` cho các tác vụ của tenant nhằm kích hoạt bắt RLS. 
- **Lỗ hổng Dual-Source Consistency**: Khắc phục tình trạng Incident lưu qua Firebase Admin và truy vấn dữ liệu từ PostgreSQL. Data luồng Incident nay được quy về một mối là PostgreSQL. 
- **AI Circuit Stack Trace Leak**: Sanitized thông báo lỗi tại các route AI (`/ai/analyze-patrol`, `/ai/analyze-behavior`). Trả về mã `AI_CIRCUIT_OPEN` bảo vệ an toàn stack trace server.
- **Môi trường DB FallBack Bypass**: Tái cấu trúc logic xác thực fallback (preview/mock mode) cho Prisma P1001 errors mà không dựa dẫm vào biến `NODE_ENV`.

## [6.1.0] - 2026-04-21
### Added
- **Enterprise Observability (OpenTelemetry)**: Tích hợp NodeSDK với khả năng truy vết phân tán xuyên suốt Express, Prisma, ioredis và BullMQ.
- **Trace Context Synchronization**: Đồng bộ `traceId` vào hệ thống Audit logs và Logger mixin, cho phép phối hợp điều tra sự cố từ nhật ký lịch sử đến sơ đồ thực thi trace.
- **AI Resilience (Circuit Breaker)**: Áp dụng thư viện `opossum` cho Gemini Service. Tự động ngắt kết nối và fallback về trạng thái "Chờ duyệt thủ công" khi AI gateway gặp sự cố, đảm bảo uptime 99.99%.
- **Lazy Telemetry Boot**: SDK chỉ khởi chạy khi có endpoint hợp lệ, triệt tiêu lỗi `ECONNREFUSED` trong môi trường dev chưa cấu hình collector.

### Fixed
- **OTLP Connection Noise**: Khắc phục lỗi `connect ECONNREFUSED 127.0.0.1:4318` bằng cách vô hiệu hóa `metricReader` mặc định và làm cho exporter trở nên tùy chọn.
- **Audit Schema Sync**: Bổ sung cột `trace_id` vào bảng `AuditLog` và tái cấu trúc Prisma Client.

## [6.0.0] - 2026-04-20
### Enterprise Hardening Release

### Security
- **Multi-tenant Isolation**: Enforced PostgreSQL Row-Level Security (RLS) (`FORCE ROW LEVEL SECURITY`) across all tenant-scoped tables (`staff`, `checkpoints`, `patrol_logs`).
- **Prisma Extension Safeguard**: Implemented recursive `isolationGuard` to prevent unscoped root/nested queries and strictly block raw SQL execution in client contexts.
- **Refresh Token Rotation**: Migrated to Atomic operations using Redis Lua Scripts to eliminate TOCTOU race conditions and enable instant token reuse detection.
- **Privilege Escalation Prevention**: Added explicit `SUPER_ADMIN` downgrade/promotion guards in `UpdateStaffUseCase`. `TENANT_ADMIN` cannot interact with `SUPER_ADMIN` roles.
- **SSRF Protection**: Forced whitelist validation pre-launch for Puppeteer URL rendering (`generatePDF` and `screenshot`).
- **Information Leakage**: Overridden `BaseEntity.toJSON()` and Prisma projection in `StaffRepository` to explicitly omit password hashes from all API responses.
- **SQL Injection Prevention**: Replaced string concatenation with parameterized template literals for PostgreSQL `SET LOCAL` commands within tenant context switching.

### Added
- **Transactional Outbox Pattern**: Implemented distributed event delivery with guarantees (`EventOutbox`).
- **Idempotency Layer**: Integrated Redis NX lock to discard duplicate mutation requests safely.
- **Trace Propagation**: Added `traceId` handling through worker contexts to track asynchronous job execution uniformly.

### Fixed
- **SuperAdmin Login Lockout**: Resolved ORM over-injection by bypassing the extended Prisma client for contexts targeting `tenantId = 'SYSTEM'`, returning raw transactions instead.
- **Outbox Processor Data Corruption**: Fixed notification timing by pulling `Socket.io.emit` outside of the `$transaction` callback to ensure execution strictly post-commit.
- **AuditService Deadlock**: Prevented connection pool deadlocks by injecting the parent execution transaction context (`tx`) into `AuditService.log`.
- **Seed Script Data Overwrite**: Wrapped initial system seed inside `withTenant('SYSTEM')` to correctly navigate the FORCE RLS constraints without overriding local tenant variables.

### Changed
- **Pessimistic Locking**: Enforced `FOR UPDATE SKIP LOCKED` and explicit `ReadCommitted` isolation levels for Outbox queue polling to gracefully handle multi-pod deployment scaling.
- **Architecture**: Enforced Strict Native ESM pattern (`.js` paths in internal imports).
