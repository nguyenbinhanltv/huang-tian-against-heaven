# Kế hoạch

## Đã xong 24/12/2026: chơi được trên tablet và mobile

Cần gạt, nút bấm, bố cục cho màn hình nhỏ, tự chọn đồ hoạ, xoay ngang, cài như ứng dụng. Cách chơi nằm trong `README.md`, cách kiểm tra trong `scripts/verify/touch.mjs`.

Còn lại cho phần này:

- **Đo trên máy thật.** Chưa có số khung hình và thời gian vào game trên điện thoại, tablet thật; mới thử trên Chromium và WebKit của Playwright. Lần mở đầu có thể lâu hơn vì trình duyệt phải biên dịch shader.
- **Tải lần đầu nhẹ hơn.** Lần mở đầu tải về khoảng 15 MB (đo trên domain, đã nén). Hướng làm: tải khu đầu tiên trước, các khu sau tải ngầm.
- **Quái dưới ngón tay phải.** Quái ở góc dưới phải có thể bị nút che; cân nhắc lệch khung hình sang trái khi có quái ở đó.

## Đã xong 24/12/2026: đa ngôn ngữ

Tiếng Việt, tiếng Trung và tiếng Anh tách hẳn nhau, mỗi lúc chỉ một thứ tiếng trên màn hình. Cách dùng nằm trong `README.md`, chữ nằm trong `src/i18n/`, cách kiểm tra trong `scripts/verify/tongues.mjs`.

Muốn thêm một thứ tiếng: thêm một tệp theo kiểu `Words`, khai báo trong `src/i18n/index.ts`, thêm phông ở đầu `src/styles.css` và một tệp `manifest` trong `public/`.

Còn lại cho phần này:

- **Đọc lại bằng mắt người.** Bản tiếng Trung cần một người đọc thạo tiếng Trung xem lại câu chữ.
- **Phông trên Windows và Android.** Bố cục mới thử với phông của macOS; máy khác sẽ dùng phông thay thế cùng loại, độ rộng chữ có thể lệch đôi chút.

## Sau đó: các phần còn thiếu so với trailer

- Các khu 53–57 s (đồng cỏ đêm xanh), 68–70 s (bãi nước sương), 72 s (gờ đá nhạt), 74–76 s (đầm sương), 130 s (vòng khảm vàng), 176–178 s (rừng trúc).
- Tầm nhìn thần thức 203–204,5 s và cảnh đình giữa trời sao 220–224 s.
- Trailer thứ hai (`_aq-Wb1Dlec`) chưa đối chiếu được vì chưa có tệp video.
