# Kế hoạch

## Vòng kế tiếp: chơi được trên tablet và mobile

Mục tiêu: mở `huang-tian.alandev.io.vn` trên điện thoại hoặc tablet, xoay ngang, chơi trọn một lượt từ menu tới bảng kết quả mà không cần bàn phím hay chuột. Bản desktop giữ nguyên khung hình, nhịp đánh và số đo đối chiếu trailer.

### Hiện trạng (24/12/2026)

- Chạm vào màn hình chỉ ra đòn đánh. Chưa có cách di chuyển, né, đỡ, dùng phép, đổi vũ khí hay tạm dừng bằng cảm ứng.
- Nhiều màn (bàn vũ khí, cây kinh mạch, vòng trữ vật, trò chuyện) có nút bấm được nhưng nhãn chỉ ghi phím.
- HUD tính theo bề rộng khung 16:9, nên chữ và nút rất nhỏ trên điện thoại. Chưa chừa tai thỏ và thanh gạt dưới màn hình.
- Có sẵn mức `?q=low`, nhưng phải tự gõ vào địa chỉ.
- Tài nguyên khoảng 27 MB, một phần đã tải sau menu.

### Việc cần làm, theo thứ tự

1. **Điều khiển cảm ứng** (`src/game/touch.ts`, `src/ui/Touch.tsx`)
   - Nửa trái: cần gạt nổi, hiện ở chỗ ngón tay đặt xuống, đi 8 hướng theo mức gạt.
   - Nửa phải: nút đánh lớn (giữ để đánh liên tục), quanh nó là né, đỡ, phá thế; bốn chữ phép 符 剑 雷 炎, nút xả chuỗi phép; chạm vào vũ khí trên HUD để đổi.
   - Nhiều ngón cùng lúc, mỗi ngón giữ riêng nút của mình. Mọi nút đi qua bộ đệm phím có sẵn trong `input.ts`, để nhịp combo và khung đỡ đòn giống hệt desktop.
   - Tự ngắm mục tiêu gần nhất theo hướng gạt. Nút chỉ hiện khi có chạm; dùng lại phím hoặc chuột thì ẩn đi.
   - Không gây React render trong lúc đánh.
2. **Bố cục cho màn hình nhỏ**
   - HUD, menu, thẻ nâng cấp, vòng trữ vật, bàn vũ khí, cây kinh mạch, trò chuyện, tạm dừng, thua và thắng: chữ tối thiểu 12 px, vùng chạm tối thiểu 44 px, chừa `safe-area-inset`.
   - Cây kinh mạch kéo và chụm hai ngón để phóng; giữ ngón tay để mở huyệt.
   - Nhãn phím đổi thành nhãn chạm khi đang dùng cảm ứng.
   - Màn hình dọc: báo xoay ngang và tự tạm dừng trận.
   - Chặn cuộn, phóng to khi chạm hai lần, menu giữ lâu và chọn chữ.
3. **Khung hình**: màn rộng hơn 16:9 (điện thoại 19,5:9) và hẹp hơn (tablet 4:3) vẫn thấy đủ khoảng cách đánh; nhân vật và đòn báo trước không bị ngón tay che.
4. **Hiệu năng**
   - Tự chọn mức đồ hoạ theo máy, có nút đổi trong màn tạm dừng; độ phân giải tự hạ khi khung hình tụt.
   - Mục tiêu: 30 khung hình/giây trở lên trên điện thoại tầm trung, 60 trên iPad đời mới. Dừng hẳn vẽ khi chuyển ứng dụng; phục hồi được khi trình duyệt thu hồi WebGL.
   - Giảm tải lần đầu cho mạng di động.
5. **Cài như ứng dụng**: `manifest.webmanifest`, biểu tượng, mở toàn màn hình ngang từ màn hình chính (iPhone không cho trang web tự vào toàn màn hình), âm thanh bật từ lần chạm đầu.

### Cách kiểm tra

- Playwright với chạm thật ở các khung: điện thoại nhỏ 667×375, iPhone 844×390, Android 915×412, iPad 1024×768 và 1180×820, trên cả Chromium lẫn WebKit: không lỗi console, không nút nào tràn hay đè nhau, đủ cỡ chạm.
- Một lượt chơi chỉ bằng chạm: di chuyển và đánh cùng lúc, né, đỡ, chuỗi phép, chọn thẻ, nhặt vòng, trò chuyện, tạm dừng.
- Safari trong iOS Simulator: máy này có Xcode nhưng chưa có thiết bị giả lập nào, phải tải thêm bản iOS (dung lượng lớn, cần chủ máy đồng ý trước). Không có thì dùng WebKit của Playwright.
- Số khung hình trên máy thật phải do người chơi đo; trình giả lập không cho số đáng tin.
- Chạy lại toàn bộ kiểm tra và bảng đối chiếu trailer của bản desktop.

## Sau đó: các phần còn thiếu so với trailer

- Các khu 53–57 s (đồng cỏ đêm xanh), 68–70 s (bãi nước sương), 72 s (gờ đá nhạt), 74–76 s (đầm sương), 130 s (vòng khảm vàng), 176–178 s (rừng trúc).
- Tầm nhìn thần thức 203–204,5 s và cảnh đình giữa trời sao 220–224 s.
- Trailer thứ hai (`_aq-Wb1Dlec`) chưa đối chiếu được vì chưa có tệp video.
