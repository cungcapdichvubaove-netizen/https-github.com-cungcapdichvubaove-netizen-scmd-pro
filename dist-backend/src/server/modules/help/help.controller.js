export class HelpController {
    static async getArticles(_req, res) {
        const articles = [
            {
                id: 'ta-1',
                title: 'Tổng quan Trung tâm Chỉ huy (Command Center)',
                category: 'Admin',
                content: `Trung tâm Chỉ huy (Command Center) là trái tim của hệ thống SCMD Pro, cung cấp cái nhìn toàn cảnh và theo thời gian thực về tình hình an ninh.

### 1. Bản đồ Chiến thuật (Tactical Map)
- Hiển thị vị trí trực quan của tất cả các điểm tuần tra.
- **Màu xanh**: Điểm đang hoạt động bình thường.
- **Màu xám**: Điểm chưa đến giờ tuần tra.
- **Màu đỏ (Nhấp nháy)**: Điểm đang có sự cố (SOS) cần xử lý ngay lập tức.

### 2. Luồng Sự kiện (Live Feed)
- Cập nhật liên tục các hoạt động của nhân viên bảo vệ (check-in, quét QR, báo cáo).
- Các sự kiện quan trọng (CRITICAL) sẽ được đánh dấu nổi bật.

### 3. Danh sách Ưu tiên (Priorities)
- Gợi ý các công việc cần xử lý gấp dựa trên phân tích của AI (ví dụ: điểm tuần tra bị bỏ lỡ, khu vực có rủi ro cao).`,
                lastUpdated: new Date().toISOString()
            },
            {
                id: 'ta-2',
                title: 'Hệ thống Cảnh báo AI và Trust Score',
                category: 'Admin',
                content: `Hệ thống SCMD Pro tích hợp Trí tuệ Nhân tạo (AI) để tự động đánh giá và cảnh báo các rủi ro an ninh.

### 1. Điểm Tin cậy (Trust Score)
- Là chỉ số tổng hợp (từ 0-100) đánh giá mức độ an toàn của mục tiêu.
- Điểm số được tính toán dựa trên: Tỷ lệ hoàn thành tuần tra, thời gian phản hồi sự cố, và số lượng cảnh báo bất thường.
- **Mục tiêu**: Duy trì Trust Score trên 90 điểm (EXCELLENT).

### 2. Cảnh báo Bất thường (Anomalies)
AI liên tục phân tích dữ liệu tuần tra để phát hiện các hành vi bất thường:
- **Đứng yên quá lâu**: Nhân viên không di chuyển trong khoảng thời gian dài.
- **Sai lệch tuyến đường**: Nhân viên đi chệch khỏi tuyến đường đã được phân công.
- **Bỏ lỡ điểm quét**: Quá thời gian quy định nhưng chưa quét mã QR.

Khi có cảnh báo, hệ thống sẽ tự động thông báo cho Quản lý (Tenant Admin) để kịp thời xử lý.`,
                lastUpdated: new Date().toISOString()
            },
            {
                id: 'ta-3',
                title: 'Quản lý Nhân sự và Phân quyền',
                category: 'Admin',
                content: `Hướng dẫn thêm mới và quản lý đội ngũ bảo vệ.

### 1. Thêm mới Nhân viên
1. Truy cập mục **Nhân sự** trên thanh menu.
2. Nhấn nút **+ Thêm nhân sự**.
3. Điền đầy đủ thông tin: Mã nhân viên, Họ tên, Tên đăng nhập.
4. Chọn vai trò: \`Guard\` (Bảo vệ) hoặc \`Tenant Admin\` (Quản lý).
5. Nhấn **Lưu**.

### 2. Theo dõi Chấm công
- Hệ thống tự động ghi nhận thời gian bắt đầu và kết thúc ca trực khi nhân viên đăng nhập/đăng xuất hoặc thực hiện quét QR lần đầu/lần cuối trong ngày.
- Quản lý có thể xem chi tiết tại tab **Chấm công**.`,
                lastUpdated: new Date().toISOString()
            },
            {
                id: 'ta-4',
                title: 'Thiết lập Điểm tuần tra và Tuyến đường',
                category: 'Admin',
                content: `Để hệ thống hoạt động, bạn cần thiết lập các điểm quét QR và nhóm chúng thành các tuyến đường.

### 1. Tạo Điểm tuần tra (Checkpoint)
- Mỗi điểm tuần tra tương ứng với một mã QR duy nhất.
- Bạn cần nhập Tên điểm (VD: Hầm B1, Cổng chính) và Tọa độ (Lat/Lng) để hiển thị trên Bản đồ chiến thuật.
- Sau khi tạo, hệ thống sẽ tự động sinh mã QR. Bạn có thể in mã này và dán tại vị trí thực tế.

### 2. Tạo Tuyến đường (Route)
- Tuyến đường là tập hợp các điểm tuần tra theo một thứ tự nhất định.
- Bạn có thể thiết lập **Tần suất** (VD: 2 giờ/lần) và **Khung giờ** áp dụng.`,
                lastUpdated: new Date().toISOString()
            },
            {
                id: 'g-1',
                title: 'Hướng dẫn Quét mã QR Tuần tra',
                category: 'Guard',
                content: `Quy trình thực hiện tuần tra chuẩn dành cho nhân viên bảo vệ.

### Các bước thực hiện:
1. Đăng nhập vào ứng dụng SCMD bằng tài khoản được cấp.
2. Di chuyển đến vị trí có dán mã QR (Điểm tuần tra).
3. Mở tính năng **Quét QR** trên ứng dụng.
4. Hướng camera vào mã QR.
5. Nếu hệ thống yêu cầu, hãy chụp một bức ảnh hiện trạng hoặc nhập ghi chú (nếu có sự cố nhỏ).
6. Nhấn **Xác nhận**. Hệ thống sẽ thông báo "Quét thành công".

### Lưu ý:
- Phải bật Dịch vụ định vị (GPS) trên điện thoại để hệ thống xác thực vị trí.
- Nếu quét mã QR ở khoảng cách quá xa so với tọa độ gốc, hệ thống sẽ cảnh báo.`,
                lastUpdated: new Date().toISOString()
            },
            {
                id: 'g-2',
                title: 'Quy trình Báo cáo Sự cố (SOS)',
                category: 'Guard',
                content: `Trong trường hợp khẩn cấp, nhân viên bảo vệ cần kích hoạt báo động SOS ngay lập tức.

### Cách kích hoạt SOS:
1. Nhấn giữ nút **SOS** màu đỏ trên màn hình chính của ứng dụng trong 3 giây.
2. Hệ thống sẽ tự động:
   - Gửi cảnh báo khẩn cấp (kèm tọa độ hiện tại) về Trung tâm Chỉ huy (NOC).
   - Phát âm thanh báo động trên thiết bị của Quản lý.
   - Ghi lại toàn bộ sự kiện vào Nhật ký sự cố.

### Khi nào nên dùng SOS?
- Phát hiện cháy nổ.
- Có kẻ gian đột nhập, trộm cắp.
- Xung đột, ẩu đả gây mất an ninh trật tự.
- Tai nạn nghiêm trọng cần cấp cứu.`,
                lastUpdated: new Date().toISOString()
            },
            {
                id: 'gen-1',
                title: 'Bảo mật Tài khoản và Đăng nhập',
                category: 'General',
                content: `Hướng dẫn bảo vệ tài khoản của bạn trên hệ thống SCMD Pro.

### 1. Đăng nhập
- Sử dụng Tên đăng nhập (hoặc Mã nhân viên) và Mật khẩu được cấp.
- Không chia sẻ tài khoản cho bất kỳ ai, kể cả đồng nghiệp.

### 2. Đổi mật khẩu
- Khuyến nghị đổi mật khẩu ngay trong lần đăng nhập đầu tiên.
- Mật khẩu nên có ít nhất 8 ký tự, bao gồm chữ hoa, chữ thường và số.

### 3. Xử lý khi quên mật khẩu
- Nhân viên bảo vệ (Guard): Vui lòng liên hệ Quản lý mục tiêu (Tenant Admin) để được cấp lại mật khẩu.
- Quản lý mục tiêu: Sử dụng tính năng "Quên mật khẩu" trên màn hình đăng nhập hoặc liên hệ đội ngũ Hỗ trợ SCMD.`,
                lastUpdated: new Date().toISOString()
            }
        ];
        res.json(articles);
    }
}
