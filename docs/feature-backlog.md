# Tính năng: đề xuất, chấm điểm, trạng thái

Mỗi vòng thêm 1 đến 2 đề xuất, chọn việc cao điểm nhất để làm, xong thì ghi kết quả vào bảng.

- **Tác động** (1 đến 5): cảm giác chơi và độ giống trailer.
- **Giá** (1 đến 5): draw call, ms mỗi khung hình, công sức, rủi ro.
- **Điểm** = tác động × 2 − giá.
- **Ngân sách**: 60 khung hình/giây ở 1080p trên Apple M1 (16,7 ms). Đo ngày 24/12/2026, với nhân vật mới: 48 đến 60; thấp nhất là lúc boss tung màn mực liên tục (48) và khu gờ đá (50). Hiệu ứng mới nên giữ dưới 5 draw call và 0,5 ms.

## Đang mở

| Mã | Tính năng | Vì sao | Tác động | Giá | Điểm | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- |
| FORM | Trận pháp có mắt trận: đánh trúng mắt sáu lần thì vỡ | Trailer 53 s, 落霞阵; mắt trận chỉ thấy bằng thần thức | 4 | 3 | 5 | Đề xuất |
| TELL | Thiên binh báo đòn theo đội hình, boss thêm một pha | Trận đánh dễ đọc hơn, boss dài hơi hơn | 4 | 3 | 5 | Đề xuất |
| CLASH | Đối đao (破刃 拼刀): nhát chém của mình gặp đòn của địch đúng lúc thì hai lưỡi bật nhau, cả hai cùng khựng | Nhà phát triển mô tả hệ này trong [bài giới thiệu](https://nichegamer.com/huang-tian-against-heaven-mixes-xianxia-cultivation-with-roguelike-combat/); chưa đo trong phim | 3 | 1 | 5 | Đề xuất |
| LOAD | Vào game nhanh: tải đồng cỏ trước, các khu sau tải ngầm | Lần mở đầu tải khoảng 16 MB, trong đó 7 MB là năm khu chưa cần tới ngay. Người chơi điện thoại chờ lâu nhất | 4 | 3 | 5 | Đề xuất |
| WALL | Khu mới: mặt thành đổ trong bão cát vàng, rồi trời quang | Nửa đầu PV, và trailer 29 s nhìn từ xa | 4 | 4 | 4 | Đề xuất |
| PILLAR | Trụ sáng trời giáng: bụi vàng 0,75 s báo trước, rồi cột sáng và đĩa sáng | PV 65 s và 75 s; chiêu cho thiên binh cầm phép | 3 | 2 | 4 | Đề xuất |
| STORM | Kiếp vân đổi thời tiết, tia sét nối giữa các vật | Độ kiếp hiện chỉ có sét đánh xuống | 3 | 2 | 4 | Đề xuất |
| REMNANT | Kiếm tàn: kiếm trận tan thì hơn chục thanh còn cắm lại quanh đó, nhát kết của một chuỗi chém hất chúng vào địch gần nhất | Nối kiếm trận với đánh tay, trận đánh không đứt nhịp sau chiêu lớn; dùng lại 300 thanh kiếm đã có | 3 | 2 | 4 | Đề xuất |
| SHEATH | Vỏ kiếm Lôi Ngân: phá thế địch thì sét giáng xuống | PV 50 s có thẻ vật phẩm 雷痕剑鞘 ghi đúng luật này; sau đó sét giáng thật ở 62 s, 72 s, 86 s | 2 | 1 | 3 | Đề xuất |
| ECHO | Bóng lưu lại theo chuỗi chiêu, không chỉ khi lướt | Đã có `Ghosts`, chỉ thêm chỗ gọi | 2 | 1 | 3 | Đề xuất |
| MARSH | Khu mới: đầm lau xanh ngọc, đêm, có sương | Trailer 72 đến 76 s; nơi kiếm trận diễn ra trong phim | 3 | 4 | 2 | Đề xuất |
| TREE | Cây ghép phù và chuỗi ấn, người chơi tự kết công thức | Chuỗi ấn đang có 9 công thức cố định | 3 | 4 | 2 | Đề xuất |
| REPLAY | Xem lại trận đánh, tua chậm để soi khung hình | Tiện cho việc đối chiếu trailer hơn là cho người chơi | 2 | 4 | 0 | Đề xuất |

## Phần của trailer còn thiếu

| Giây | Cảnh | Ghi chú |
| --- | --- | --- |
| 53 đến 57 | Đồng cỏ đêm xanh | Ánh sáng đêm; phần thần thức dùng lại được |
| 68,6 đến 72,3 | Bãi nước sương, gờ đá nhạt | Kèm vệt chém xanh nhạt rất lớn |
| 72,3 đến 75,9 | Đầm lau xanh ngọc | Kiếm trận đã có (SWORDS), khu đầm thì chưa: MARSH |
| 128 đến 130 | Hoa văn khảm vàng lớn dưới đất, cỏ bốc cháy quanh chỗ nện | Vòng sợi bện quanh đại đao đã có (FRACT); hoa văn và cỏ cháy thì chưa |
| 174,5 đến 178,6 | Rừng trúc, lối vào thung lũng ẩn | Chấm "空间波动" chỉ thấy bằng thần thức |
| 219 đến 224 | Đình trước hành tinh lớn | |

## Phần của PV còn thiếu

PV chiến đấu đầu tiên (`c3yhmKDMYcw`) là bản đang phát triển: khung hình ghi rõ máy quay được kéo cao để khoe cảnh và HUD là bản cũ. Vì vậy PV chỉ dùng cho hiệu ứng và địa điểm. Khung hình, tỉ lệ nhân vật và HUD vẫn theo trailer chính.

| Giây | Cảnh | Ghi chú |
| --- | --- | --- |
| 5 đến 16 | Bay dọc mặt thành đổ trong bão cát | WALL |
| 17 đến 29 | Đấu tay đôi trên mặt thành, trời vàng | WALL |
| 30 đến 49 | Vẫn mặt thành đó, trời quang, nắng thấp | WALL |
| 50 đến 51 | Thẻ vật phẩm trên nền đen, có luật và chuyện kể | Game đã có bảng đồ trong nhẫn, chưa có thẻ riêng; SHEATH |
| 52 đến 86 | Bãi đá nứt cuối bức thành, rễ xanh phát sáng, nắng xiên | |
| 62, 72, 86 | Đỡ đúng nhịp phá thế địch, sét mảnh giáng xuống địch | SHEATH |
| 65, 75 | Trụ sáng trời giáng xuống nhân vật chính | PILLAR |

Trailer thứ hai (`_aq-Wb1Dlec`) chưa đối chiếu được: chưa có tệp video. Lưu video về máy rồi chạy `pnpm refs:ingest <tệp mp4> --id _aq-Wb1Dlec`.

## Đã làm

| Ngày | Mã | Kết quả |
| --- | --- | --- |
| 24/12/2026 | SENSE | Phím V, chuột giữa hoặc nút Thần. Hồn rời xác thành vệt sáng, trời đất tối xanh, sáu loại linh thảo cùng một linh mạch ở đồng cỏ, thung lũng và gờ đá, bảng tên theo đúng khổ trailer. 19 số đo khớp trailer: tối sau 0,25 s, về xác 0,32 s, bay 0,70 bề ngang khung hình mỗi giây (trailer khoảng 0,6). Thêm khoảng 4 draw call; tắt thử từng phần (màu đêm, vòng sáng, vệt hồn, linh thảo) thì mỗi khung hình chênh chưa tới 0,1 ms. |
| 24/12/2026 | STEAL | Khi có địch, thời gian chậm còn 35%, hồn ở ngoài được 3,5 s rồi nghỉ 6 s. Chạm vào địch thì viền đỏ, F lấy một linh châu và ít linh khí; địch chịu thêm 25% sát thương trong 6 s. Mỗi địch một lần. |
| 24/12/2026 | FRACT | Lính chém rộng để lại vết vàng rực, nguội thành mực, 3 giây mới tan. Cú nện làm nứt đất, đại đao xới đất thành vòng sợi cháy, kiếm viết ba nét mực. Đòn quét của thủ lĩnh để lại rãnh lửa, 1,5 giây sau phụt sáu lần dọc theo rãnh; đỡ không được, phải bước ra hoặc lướt qua. Gạt trúng đòn quét, đánh gãy thế lúc lưỡi còn đang rạch, hoặc hạ thủ lĩnh trước thì rãnh tắt. Mặt nước không giữ dấu. 18 số đo khớp ba video. Mọi dấu nằm trong 1 draw call; bật tắt thử không thấy tốn thêm, nhưng lúc đo máy đang bận nên chỉ chắc tới cỡ 1 ms. |
| 24/12/2026 | STRUCK | Trúng đòn thì mép khung hình đỏ lên rồi nhạt dần, một viên ngọc sáng khép quanh người trong 0,42 s, lưỡi vũ khí đỏ rực 0,55 s. Đòn làm cạn thanh máu thì năm sợi chỉ đỏ căng từ người lên trời, sợi cuối tắt sau 1,1 s. Sửa một chỗ hiểu sai: trong phim các sợi đỏ chỉ có ở đòn làm cạn máu, không phải ở mọi đòn nặng. 18 số đo khớp phim. Mỗi lúc thêm 1 draw call; bật tắt thử, mỗi khung hình chênh chưa tới 0,2 ms. |
| 24/12/2026 | THREAD | Mạng treo sợi chỉ. Ba lần đỡ đúng nhịp se được một sợi, treo ở đầu trái thanh máu; lướt xuyên qua một đòn tính nửa lần. Có sợi trọn thì đòn chí mạng chỉ để lại thanh máu rỗng và 8 giây: một phần tư sát thương gây ra trở lại thành máu, đỡ được 8%, hạ một địch được 15%. Lấy lại đủ 25% máu, hoặc không còn địch, thì sống tiếp. Luật này là của riêng game, dựng trên hình ảnh của phim. Bản đầu cho không một sợi mỗi cảnh giới; thử bằng máy tự chơi thì người không bao giờ đỡ cũng thắng 7 trên 12 lượt, nên đổi thành phải tự se. 2 số đo khớp phim (nhịp viền đỏ lúc thanh máu rỗng). |
| 24/12/2026 | LANCE | Lính thương đứng cách 3,3 đến 7 m có thể đâm xa: sao trắng báo trước 0,57 s, trục sáng dài 7,2 m, vòng trắng và vòng vàng bay ngược về phía hắn, rồi hắn đứng trơ 1,3 s. Bước sang bên, lướt qua hoặc đỡ đều được. Sửa một chỗ hiểu sai: đây là đòn của địch, không phải của nhân vật chính. 7 số đo khớp phim. Máy tự chơi ở mức khá gặp 31 cú trong 8 lượt, trúng 5, và vẫn thắng cả 8. Thêm 1 draw call, thời gian không đo ra khác biệt. |
| 24/12/2026 | SWORDS | Chuỗi đủ bốn hệ gọi 300 thanh kiếm mọc từ đất lên quanh đám địch, ánh vàng chạy qua, rồi tất cả lao vào giữa. Ấn cuối chọn thế: Kiếm trút mười nhịp nhanh, Lôi cho sét chạy từ thanh này sang thanh kia, Hỏa quay vòng kiếm thành bánh xe lửa, Phù làm lính đứng sững tại chỗ rồi giáng ba đòn nặng. Lính không ra được khỏi vòng; tướng và boss ra được nhưng kiếm đuổi theo trong 14 m. Nhân vật giơ tay điều kiếm khi đứng yên, và luôn được phép bỏ đi, chém hoặc lướt. 10 số đo khớp trailer: đứng đủ sau 0,7 s, đi sau 1,3 s, trúng đòn đầu sau 1,73 s, dồn dập 1,08 s (phim 1,1), vòng rộng 2,8 đến 5,7 m (phim 6), máy quay lại gần 1,29 lần rồi lùi ra 1,78 lần (phim 1,3 và 1,84). Kiếm chỉ thêm 1 draw call và 0,1 đến 0,4 ms. Lúc máy lùi ra ở đồng cỏ, mỗi khung hình nặng thêm khoảng 30% trong 1,5 s; cỏ được vẽ thưa đi lúc đó, không thì là 40%. Sửa kèm một lỗi có từ trước: nền sân đình đứt ngang ở mép nam, đứng gần đó thấy khoảng trống xám. |
