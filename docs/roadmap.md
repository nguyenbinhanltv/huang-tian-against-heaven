# Kế hoạch

## Đã xong 24/12/2026: chơi được trên tablet và mobile

Cần gạt, nút bấm, bố cục cho màn hình nhỏ, tự chọn đồ hoạ, xoay ngang, cài như ứng dụng. Cách chơi nằm trong `README.md`, cách kiểm tra trong `scripts/verify/touch.mjs`.

Còn lại cho phần này:

- **Đo trên máy thật.** Chưa có số khung hình và thời gian vào game trên điện thoại, tablet thật; mới thử trên Chromium và WebKit của Playwright. Lần mở đầu có thể lâu hơn vì trình duyệt phải biên dịch shader.
- **Tải lần đầu nhẹ hơn.** Lần mở đầu tải về khoảng 15 MB (đo trên domain, đã nén). Hướng làm: tải khu đầu tiên trước, các khu sau tải ngầm.
- **Quái dưới ngón tay phải.** Quái ở góc dưới phải có thể bị nút che; cân nhắc lệch khung hình sang trái khi có quái ở đó.

## Vòng kế tiếp: đa ngôn ngữ

Tiếng Việt, tiếng Trung và tiếng Anh tách hẳn nhau: mỗi lúc màn hình chỉ có một thứ tiếng, không còn chữ Trung kèm chữ Anh như hiện nay. Hiện có khoảng 400 chỗ viết chữ Trung trực tiếp trong mã, nằm rải ở 23 tệp.

## Sau đó: các phần còn thiếu so với trailer

- Các khu 53–57 s (đồng cỏ đêm xanh), 68–70 s (bãi nước sương), 72 s (gờ đá nhạt), 74–76 s (đầm sương), 130 s (vòng khảm vàng), 176–178 s (rừng trúc).
- Tầm nhìn thần thức 203–204,5 s và cảnh đình giữa trời sao 220–224 s.
- Trailer thứ hai (`_aq-Wb1Dlec`) chưa đối chiếu được vì chưa có tệp video.
