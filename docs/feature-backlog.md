# Tính năng: đề xuất, chấm điểm, trạng thái

Mỗi vòng thêm 1 đến 2 đề xuất, chọn việc cao điểm nhất để làm, xong thì ghi kết quả vào bảng.

- **Tác động** (1 đến 5): cảm giác chơi và độ giống trailer.
- **Giá** (1 đến 5): draw call, ms mỗi khung hình, công sức, rủi ro.
- **Điểm** = tác động × 2 − giá.
- **Ngân sách**: 60 khung hình/giây ở 1080p trên Apple M1 (16,7 ms). Bài đo tốc độ đang cho 53 đến 60. Hiệu ứng mới nên giữ dưới 5 draw call và 0,5 ms.

## Đang mở

| Mã | Tính năng | Vì sao | Tác động | Giá | Điểm | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| FORM | Trận pháp có mắt trận: đánh trúng mắt sáu lần thì vỡ | Trailer 53 s, 落霞阵; mắt trận chỉ thấy bằng thần thức | 4 | 3 | 5 | Đề xuất |
| TELL | Thiên binh báo đòn theo đội hình, boss thêm một pha | Trận đánh dễ đọc hơn, boss dài hơi hơn | 4 | 3 | 5 | Đề xuất |
| SWORDS | Kiếm trận nhiều nhịp, chọn sẵn vài thế | Trailer 72 đến 76 s có mưa kiếm trên đầm | 4 | 3 | 5 | Đề xuất |
| FRACT | Mặt đất nứt và mòn sau đòn nặng, viền mực quanh nhân vật | Đòn nặng để lại dấu; shader đất đã có sẵn chỗ gắn | 3 | 2 | 4 | Đề xuất |
| STORM | Kiếp vân đổi thời tiết, tia sét nối giữa các vật | Độ kiếp hiện chỉ có sét đánh xuống | 3 | 2 | 4 | Đề xuất |
| ECHO | Bóng lưu lại theo chuỗi chiêu, không chỉ khi lướt | Đã có `Ghosts`, chỉ thêm chỗ gọi | 2 | 1 | 3 | Đề xuất |
| TREE | Cây ghép phù và chuỗi ấn, người chơi tự kết công thức | Chuỗi ấn đang có 9 công thức cố định | 3 | 4 | 2 | Đề xuất |
| REPLAY | Xem lại trận đánh, tua chậm để soi khung hình | Tiện cho việc đối chiếu trailer hơn là cho người chơi | 2 | 4 | 0 | Đề xuất |

## Phần của trailer còn thiếu

| Giây | Cảnh | Ghi chú |
| --- | --- | --- |
| 53 đến 57 | Đồng cỏ đêm xanh | Ánh sáng đêm; phần thần thức dùng lại được |
| 68,6 đến 72,3 | Bãi nước sương, gờ đá nhạt | Kèm vệt chém xanh nhạt rất lớn |
| 72,3 đến 75,9 | Đầm lau xanh ngọc, mưa kiếm | Đi cùng SWORDS |
| 129 đến 130 | Vòng khảm vàng, xích vây quanh | |
| 174,5 đến 178,6 | Rừng trúc, lối vào thung lũng ẩn | Chấm "空间波动" chỉ thấy bằng thần thức |
| 219 đến 224 | Đình trước hành tinh lớn | |

Trailer thứ hai (`_aq-Wb1Dlec`) chưa đối chiếu được: chưa có tệp video. Lưu video về máy rồi chạy `pnpm refs:ingest <tệp mp4> --id _aq-Wb1Dlec`.

## Đã làm

| Ngày | Mã | Kết quả |
| --- | --- | --- |
| 24/12/2026 | SENSE | Phím V, chuột giữa hoặc nút Thần. Hồn rời xác thành vệt sáng, trời đất tối xanh, sáu loại linh thảo cùng một linh mạch ở đồng cỏ, thung lũng và gờ đá, bảng tên theo đúng khổ trailer. 19 số đo khớp trailer: tối sau 0,25 s, về xác 0,32 s, bay 0,70 bề ngang khung hình mỗi giây (trailer khoảng 0,6). Thêm khoảng 4 draw call; tắt thử từng phần (màu đêm, vòng sáng, vệt hồn, linh thảo) thì mỗi khung hình chênh chưa tới 0,1 ms. |
| 24/12/2026 | STEAL | Khi có địch, thời gian chậm còn 35%, hồn ở ngoài được 3,5 s rồi nghỉ 6 s. Chạm vào địch thì viền đỏ, F lấy một linh châu và ít linh khí; địch chịu thêm 25% sát thương trong 6 s. Mỗi địch một lần. |
