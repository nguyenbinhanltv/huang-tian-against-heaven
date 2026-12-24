# Kế hoạch dựng lại nhân vật

Viết ngày 24/12/2026, đo trên commit `2c9c98a`. Kế hoạch được duyệt ngày 24/12/2026. Cùng ngày, **phương án A** được chọn, các cổng còn lại của hero và 440 credit Tripo được duyệt trước. Việc đẩy lên `main` vẫn chờ câu "Đẩy đi". Chặng 0 tới 9 của hero đã làm xong trên nhánh; phần [Kết quả](#kết-quả) ghi số đo.

Nhân vật chính được dựng lại bằng [AAA Studio](https://github.com/nguyenbinhanltv/aaa-studio), theo cách đang làm với lãng khách của Hồn Kiếm. Luật chơi giữ nguyên, chỉ thay phần nhìn thấy.

## Đã quyết

| Việc | Quyết định |
| --- | --- |
| Làm ai trước | Nhân vật chính. Boss, đội trưởng, ông lão, lính để sau. Quái thú cần một kế hoạch riêng, vì studio chỉ nhận dáng người |
| Dựng mesh bằng gì | Tripo, đi qua Xưởng nhân vật của studio. Hồn Kiếm đã so Tripo, Meshy và script Blender rồi chọn Tripo |
| Làm ở đâu | Một dự án riêng tên "Against Heaven" trong studio, để không chặn dự án Hồn Kiếm |
| Chia nhân vật | Lớp trong bằng Tripo: đầu, tóc sát đầu và búi, thân, áo trong ngắn, quần, giày, tay. Lớp ngoài bằng script Blender: áo khoác, bốn tà, cổ lông, giáp vai, dải bện, đuôi tóc dài |
| Vũ khí | Giữ nguyên trong `weapons.glb` |
| Biểu cảm | Bỏ qua, trừ khi cần cảnh cận mặt |
| Đưa vào game | Kế hoạch ban đầu là thử sau `?look=new`. Vì các cổng được duyệt trước, bước này được bỏ: hero mới là mặc định ngay, mesh cũ đã gỡ, muốn xem lại thì lấy ở lịch sử git |

## Các câu hỏi lúc lập kế hoạch

Đã được quyết cùng lúc với phương án A: theo đề xuất ở cả ba câu.

| Câu hỏi | Đề xuất | Cần trước |
| --- | --- | --- |
| Tệp hero mới được nặng bao nhiêu? | Nhắm 2,5 MB, trần 4 MB. Hero cũ chỉ góp 0,5 MB trong 17,3 MB tải lần đầu, nên 4 MB làm lần đầu nặng thêm khoảng 20%, trong khi `roadmap.md` đang muốn giảm | Chặng 6 |
| Trần credit Tripo? | 440 cho hero, theo giá công bố. Xem số dư trong Tripo Studio trước, vì công cụ không đọc được | Chặng 3 |
| Có đáng trả credit cho lớp trong? | Có, nhưng quyết sau khi xem bản vẽ ở góc camera game. Trong cả sáu cảnh mốc người chơi chỉ thấy lưng: áo khoác, cổ lông và tóc che gần hết lớp trong, không cảnh nào thấy mặt. Lớp ngoài, vốn miễn phí, mới quyết định vẻ ngoài | Cổng 2 |

## Quy tắc cho mọi chặng

- Dừng ở mỗi cổng duyệt, gửi ảnh so sánh rồi chờ trả lời.
- Mỗi lần chạy Tripo hay Meshy: nói trước đầu vào, số lần chạy, số credit, rồi chờ đồng ý. Dùng MCP tripo và meshy, không mở web của họ. Lỗi texture nhỏ thì sửa miễn phí trên máy trước (vẽ lại một ảnh rồi bake vào đúng chỗ lỗi), không chạy lại Tripo.
- Làm từng bước ngay trong Xưởng nhân vật để thấy được trên giao diện, không chỉ để ở thư mục tạm.
- Không gửi khung hình trailer trong `refs/` cho bất kỳ dịch vụ nào, kể cả Codex. Ảnh nguồn là ảnh render model của chính game này cộng mô tả bằng chữ.
- Lỗi của studio thì sửa bằng nhánh và pull request để chủ repo merge.
- Tắt tiếng khi mở game.
- Commit trên nhánh riêng, không đẩy lên `main`: đẩy `main` là tự phát hành.
- Repo công khai: không ghi đường dẫn máy, mã dự án studio hay thông tin riêng vào đây.

## Hợp đồng của hero hiện tại

Đếm từ `hero.glb`, `manifest.json` và mã nguồn. Số tam giác, dung lượng, mã băm và thời lượng của cả 38 clip trong tệp đều khớp manifest.

| Mục | Hiện tại |
| --- | --- |
| Tệp | 1.055.760 byte; 526.561 byte sau gzip. Mesh 664 KB, clip 145 KB, phần JSON 162 KB |
| Lưới | 29.122 tam giác, 20.400 đỉnh, 1 mesh, 4 vật liệu |
| Vật liệu (tam giác) | `cloth` 23.932, `metal` 3.508, `skin` 1.458, `glow` 224 |
| Bề mặt | Không UV, không texture. Mọi màu và bóng khuất nằm ở màu đỉnh |
| Xương | 57: gốc, 19 xương thân, 27 xương chuỗi, 2 xương tay áo, 8 socket. Clip điều khiển 20 xương: 19 xương thân và gốc, gốc đứng yên |
| Cao | 1,945 m tới đỉnh búi tóc ở tư thế nghỉ, 1,87 m khi đứng trong game |
| Rộng nhất | 0,90 m, từ đầu sừng giáp vai tới mép tay áo trái. Gấu áo 0,88 × 0,85 m ở độ cao 0,4 m |
| Tư thế nghỉ | Hai tay buông. Nhân vật của studio đứng chữ T, nên chuyển clip phải bù phần lệch này |

**Chuỗi vải** do game điều khiển, phải giữ tên và số đốt: `cape_a`, `cape_b`, `cape_c` 4 đốt, treo ở ngực; `skirt_f`, `skirt_k`, `skirt_l`, `skirt_r` 3 đốt, treo ở hông; `hair` 3 đốt, treo ở đầu. `sleeve_L` và `sleeve_R` có trong tệp nhưng không mã nào điều khiển.

**Socket**, vị trí ở tư thế nghỉ tính bằng mét (x sang trái nhân vật, y lên, z ra trước):

| Socket | Xương cha | Vị trí | Mã dùng cho |
| --- | --- | --- | --- |
| `weapon_R` | `hand_R` | −0,345 · 0,870 · 0,035 | Cả ba vũ khí |
| `talisman_L` | `hand_L` | 0,350 · 0,820 · 0,060 | Chỗ phép bay ra, của hero và của địch |
| `aura_core` | `chest` | 0 · 1,360 · 0,130 | Đồ nhặt bay vào, ánh sáng lúc đột phá |
| `aura_crown` | `head` | 0 · 2,020 · −0,020 | Chớp sáng khi dệt phép |
| `weapon_L` | `hand_L` | 0,345 · 0,870 · 0,035 | Chưa dùng |
| `back` | `chest` | 0 · 1,400 · −0,190 | Chưa dùng |
| `cape_L`, `cape_R` | `chest` | ±0,170 · 1,470 · −0,120 | Chưa dùng |

Hai socket vũ khí có hướng (0; 0,7071; 0,7071; 0). Các socket kia không xoay.

### Clip

Thời lượng và thời điểm trúng đòn tính bằng giây ở tốc độ 1. Sát thương dựa vào các số này, nên clip mới phải khớp từng số.

**Riêng của hero, 18 clip:**

| Clip | Dài | Trúng | Tốc độ | | Clip | Dài | Trúng | Tốc độ |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `idle` | 2,000 | | 1 | | `h_atk1` | 0,867 | 0,333 | 1,25 |
| `dash` | 0,367 | | 1,35 | | `h_atk2` | 0,933 | 0,300 | 1,2 |
| `atk4` | 0,733 | 0,200 | 1,25 | | `h_atk3` | 1,333 | 0,567 | 1,3 |
| `parry` | 0,467 | 0,067 | 1,1 | | `p_idle` | 1,867 | | 1 |
| `cast` | 0,567 | 0,200 | 1,25 | | `p_run` | 0,600 | | 1 |
| `take` | 0,933 | 0,400 | 1 | | `p_atk1` | 0,567 | 0,167 | 1,3 |
| `meditate` | 2,000 | | 1 | | `p_atk2` | 0,567 | 0,167 | 1,35 |
| `h_idle` | 2,133 | | 1 | | `p_atk3` | 0,733 | 0,267 | 1,3 |
| `h_run` | 0,600 | | 1 | | `p_atk4` | 0,933 | 0,300 | 1,25 |

**Hero dùng chung với nhân vật khác, 7 clip:**

| Clip | Dài | Trúng | Hero | Ai dùng chung |
| --- | --- | --- | --- | --- |
| `run` | 0,600 | | 1,12 | Lính, đội trưởng, ông lão, boss |
| `hit` | 0,333 | | 1,2 | Lính, đội trưởng, ông lão, boss |
| `death` | 0,867 | | 1 | Lính, đội trưởng, ông lão, boss |
| `atk1` | 0,467 | 0,133 | 1,3 | Boss |
| `atk2` | 0,500 | 0,133 | 1,3 | Boss |
| `atk3` | 0,667 | 0,233 | 1,35 | Boss |
| `chain_cast` | 0,867 | 0,267 | 1,25 | Boss |

**Nằm trong `hero.glb` nhưng hero không dùng, 13 clip:**

| Clip | Dài | Trúng | Ai dùng |
| --- | --- | --- | --- |
| `walk` | 1,200 | | Lính, đội trưởng, ông lão, boss |
| `e_idle` | 1,867 | | Lính, đội trưởng, ông lão |
| `e_thrust` | 1,333 | 0,700 | Lính, đội trưởng, ông lão |
| `e_sweep` | 1,533 | 0,800 | Lính, đội trưởng, ông lão |
| `e_cast` | 1,533 | 0,933 | Lính, đội trưởng, ông lão, boss |
| `b_slam` | 1,600 | 0,800 | Boss |
| `b_charge` | 1,467 | 0,800 | Boss |
| `b_rise` | 2,400 | 1,800 | Boss |
| `b_reveal` | 3,667 | 1,333 | Boss |
| `o_idle` | 2,400 | | Ông lão |
| `o_bow` | 1,467 | | Ông lão |
| `o_draw` | 1,000 | | Ông lão |
| `o_salute` | 1,333 | | Không ai |

Vậy hero mới cần 25 clip trên xương mới, còn **20 clip** (7 + 13) phải giữ trên xương cũ cho bốn nhân vật kia.

Sau lần đếm này `main` có thêm tính năng thần thức với clip `sense`, riêng của hero: 2,400 giây, lặp, người lơ lửng, hai chân buông. Vậy hero cần **26 clip**. Đếm lại ngay trước chặng 7.

## Mốc để so về sau

Đo trên Apple M1, 16 GB, đồ hoạ mức cao. Lúc đo máy còn chạy việc khác, nên số khung hình thấp hơn thực tế.

**Khi chơi**, `pnpm verify --only perf`, hai lượt liền nhau, mỗi cảnh 7 giây:

| Cảnh | Cỡ | Khung hình/giây, lượt 1 và 2 | 95% số khung dưới (ms) | Lệnh vẽ, nhiều nhất | Triệu tam giác |
| --- | --- | --- | --- | --- | --- |
| Giao tranh | 1280 × 720 | 56 và 55 | 33,3 và 33,3 | 244 | 1,42 |
| Giao tranh | 1920 × 1080 | 47 và 46 | 33,4 và 33,4 | 244 | 1,44 |
| Thung lũng | 1920 × 1080 | 29 và 43 | 66,6 và 50,0 | 193 | 0,60 |
| Gờ đá | 1920 × 1080 | 32 và 46 | 50,1 và 33,4 | 92 | 0,27 |
| Sân đá | 1920 × 1080 | 45 và 54 | 33,4 và 33,3 | 62 | 0,29 |
| Độ kiếp | 1920 × 1080 | 48 và 26 | 33,4 và 66,7 | 116 | 0,64 |
| Sóng của boss | 1920 × 1080 | 53 và 24 | 33,4 và 66,7 | 61 | 0,42 |
| Gai của boss | 1920 × 1080 | 56 và 38 | 33,3 và 50,0 | 65 | 0,28 |
| Đột phá | 1920 × 1080 | 48 và 54 | 33,4 và 33,3 | 151 | 1,01 |

Mức đạt của bài kiểm là trên 40. Mỗi lượt có vài cảnh hụt, nhưng là những cảnh khác nhau, và cảnh nào cũng đạt ở ít nhất một lượt, nên nhiều khả năng là do máy bận chứ không phải do game. Game cũng tự hạ độ phân giải xuống 0,75 đến 0,85 ở phần lớn các cảnh. Vì vậy các số này chỉ cho biết khoảng, không làm mức sàn được. Mức sàn thật lấy ở chặng 7, khi đo hero cũ và mới xen kẽ lúc máy rảnh.

**Từng cảnh**, 1600 × 900, đứng hình ở một khoảnh khắc:

| Cảnh | Lệnh vẽ | Tam giác | Riêng hero kèm vũ khí | Hero cao so với khung hình |
| --- | --- | --- | --- | --- |
| stance | 175 | 1.113.710 | 18 lệnh, 59.944 | 22% |
| combo | 157 | 1.057.971 | 18 lệnh, 59.944 | 22% |
| dash | 167 | 1.239.566 | 18 lệnh, 59.944; thêm bóng lưu 5 lệnh, 119.660 | 21% |
| greatblade | 179 | 1.177.474 | 22 lệnh, 94.324 | 23% |
| spear | 181 | 1.168.263 | 22 lệnh, 63.760 | 22% |
| menu | 193 | 1.385.069 | 18 lệnh, 59.944 | 46% |

- **Hero được vẽ 2 lần mỗi khung hình**, hình chính và bóng đổ. Con số "khoảng năm lần" trong ghi chú cũ của `costume.py` không còn đúng.
- **Hero chiếm 4 đến 8% số tam giác** ở sáu cảnh này. Tắt hero đi, mỗi khung hình nhanh hơn nhiều nhất khoảng 2 ms, ngang với sai số đo.
- **Bóng lưu khi lướt là chỗ tốn tam giác nhất.** Mỗi bóng vẽ lại toàn bộ phần `cloth`, 23.932 tam giác. Phần `cloth` mới nặng gấp đôi thì mỗi bóng cũng nặng gấp đôi.
- **Tải lần đầu:** 33 tệp, 28,4 MB, còn 17,3 MB sau gzip.

## Ngân sách của hero mới

| Mục | Hiện tại | Giới hạn |
| --- | --- | --- |
| Tam giác, cả lớp ngoài | 29.122 | 35.000 |
| Trong đó phần `cloth`, vì bóng lưu chép lại | 23.932 | 24.000 |
| Lệnh vẽ kèm kiếm | 18 | 22 |
| Texture | không có | Tối đa 2K; một bộ dùng chung cho cả người, gồm màu, pháp tuyến, độ nhám và kim loại |
| Tệp | 1,06 MB | Nhắm 2,5 MB, trần 4 MB, chờ bạn quyết |
| Tốc độ | bảng trên | Không chậm hơn hero cũ khi đo xen kẽ trong cùng một lượt |
| Tải | một hero | Vẫn một: chỉ tải hero đang dùng |

Một bộ ba ảnh 2K chiếm khoảng 67 MB bộ nhớ đồ hoạ khi không nén. Game chạy cả trên điện thoại, nên mức đồ hoạ thấp cần bản 1K, khoảng 17 MB.

**Credit Tripo**, theo giá công bố mà phiên lãng khách đã ghi, chưa đối chiếu với số trừ thật. Giá import và export chưa rõ.

| Chặng | Việc | Credit |
| --- | --- | --- |
| 3 | Hai mesh: đầu, thân | 2 × 100 = 200 |
| 4 | Tách phần hai mesh; UV và texture cho bốn nhóm | 2 × 40 + 4 × 20 + 4 × 20 = 240 |
| | **Tổng** | **440** |
| | Làm lại một mesh, nếu phải | thêm 100 |

Các chặng còn lại chạy trên máy, không tốn credit. Trong cài đặt xưởng, cách tạo ảnh phải để "custom"; để "tripo" là trừ credit.

## Các chặng và cổng duyệt

| Chặng | Làm gì | Cổng: bạn duyệt gì | Credit |
| --- | --- | --- | --- |
| 0 | Khảo sát, mốc đo, kế hoạch | Kế hoạch này | 0 |
| 1 | Hai phương án thiết kế, có ảnh theo góc camera game | 1. Chọn A hoặc B | 0 |
| 2 | Bản vẽ ba mặt, bảng số đo, 8 ảnh cho xưởng | 2. Bản vẽ | 0 |
| 3 | Mesh đầu và thân. Chỉ chạy khi bạn gõ "Chạy Tripo" | 3. Hình khối | 200 |
| 4 | Tách phần, UV, texture, tỉ lệ. Chỉ chạy khi bạn gõ "Chạy texture" | 4. Màu, tỉ lệ | 240 |
| 5 | Xương, thử ngay bằng clip của game | 5. Dáng khi cử động | 0 |
| 6 | Lớp ngoài | 6. Nhân vật đủ đồ | 0 |
| 7 | Bản chơi thử | 7. Đi tiếp, sửa hay dừng | 0 |
| 8 | Nâng cấp động tác, giữ tên, thời lượng và lúc trúng đòn | 8. Phim các động tác | 0 |
| 9 | Hero mới thành mặc định, gỡ mesh cũ, kiểm tra đủ | 9. "Đẩy đi" | 0 |
| 10 | Boss, đội trưởng, ông lão, lính, lần lượt từng người | Như trên | khoảng 440 mỗi người |

- **Phương án A** sát hiện tại: áo khoác hoàng thổ gấu nâu gỉ viền chàm, cổ lông bạc, giáp vai phải với sừng lưỡi liềm, dải bện đỏ vàng, tay phải sẫm màu quỷ có vòng tím, quần chàm, tóc búi cao và đuôi tóc tới thắt lưng. **Phương án B** giữ bảng màu và bóng dáng nhìn từ trên, thiết kế lại trang phục.
- Màu phát sáng giữ nguyên để người chơi còn nhận ra: hero `#7a4dff`, boss `#ff2a1a`, đội trưởng `#ffc65a`, lính `#7df5d8`, ông lão `#dfe6ff`.
- **Trước chặng 7**, việc đang làm dở ở `main` phải commit xong, rồi nhánh này kéo `main` mới nhất về.
- Số credit bạn đồng ý là mức trần: chạm trần thì dừng và hỏi.

## Bản vẽ

Vẽ bằng Codex ngày 24/12/2026. Lời giao nằm trong [concepts/prompts](concepts/prompts): `common.txt` dùng cho mọi nhân vật của game, `hero-common.txt` cho cả hai phương án của hero, các tệp `-fix` là lượt sửa. Ảnh nguồn chỉ là ảnh render `hero.glb`.

| Ảnh | Cho thấy |
| --- | --- |
| [hero-today](concepts/hero-today.jpg) | Hero hiện tại, sáu góc, ánh sáng trung tính |
| [hero-a](concepts/hero-a.jpg), [hero-b](concepts/hero-b.jpg) | Hai phương án: chéo trước và sau lưng |
| [hero-compare](concepts/hero-compare.jpg) | Hero hiện tại, A, B cạnh nhau |
| [hero-game-camera](concepts/hero-game-camera.jpg) | Cả ba ở đúng góc và đúng cỡ của game. A và B là ảnh vẽ ghép vào cảnh game trên máy, ánh sáng chỉ gần đúng |

Ngôn ngữ hình chung cho mọi nhân vật: phe trời là trật tự (vòng khép kín, vạch thẳng, hai bên đều nhau), người chống trời là trật tự vỡ (vòng khuyết, hai bên lệch, gấu rách, vết nứt như sét đánh). Không chữ, không rồng, không âm dương.

| | A: sát hiện tại | B: người bước ra từ mộ |
| --- | --- | --- |
| Vai | Cổ lông bạc chữ V, giáp vai ba lớp, sừng lưỡi liềm và kim dài | Vải liệm trắng xương quấn dày, mảnh hào quang vỡ có vết nứt tím |
| Lưng | Áo hoàng thổ liền tấm, dải bện đỏ vàng | Áo xẻ giữa lộ lót chàm, dây đỏ vàng ba nút |
| Tay phải | Tay áo rộng, lộ từ khuỷu | Để trần từ vai |
| Chân | Váy bốn tấm phủ tới bắp chân, quần, ủng | Vạt ngắn tới giữa đùi, quần, xà cạp trắng |
| Nguyên bản | Trang phục gốc được dựng theo nhân vật trong trailer *Huang Tian*, nên A vẫn gần nhân vật đó | Trang phục mới, chỉ giữ bảng màu và bóng dáng |
| Lợi | Người chơi thấy ngay là nhân vật cũ | Riêng của game này; ít vải dài đè lên chân nên `take` và `meditate` dễ hơn; vải quấn dễ dựng bằng script hơn lông |
| Khó | Hai lớp vải dài chồng nhau, đúng chỗ hỏng nhiều nhất ở lãng khách; lông tốn tam giác | Đường xẻ nằm đúng chuỗi `cape_b`, phải chia lại trọng số để hai tà tách nhau; cánh tay trần lộ hết nên mesh và texture của Tripo phải tốt |

## Bản vẽ làm việc của phương án A

| Ảnh | Cho thấy |
| --- | --- |
| [hero-a-turnaround](concepts/hero-a-turnaround.jpg) | Ba mặt đủ đồ, cùng tỉ lệ |
| [hero-a-details](concepts/hero-a-details.jpg) | Sáu món của lớp ngoài, vẽ rời |
| [hero-a-workshop](concepts/hero-a-workshop.jpg) | Tám ảnh đưa vào xưởng: chỉ lớp trong |

**Lớp ngoài đã chốt**, dựng bằng Blender: áo khoác dài mở trước với hai tay áo rộng, bốn tà rách, cổ lông, giáp vai phải ba lớp có sừng và kim, dải bện có tua, ba vòng tím, đuôi tóc dài. Đuôi tóc trong bản vẽ dừng ở mũi chữ V của cổ lông vì dải bện bắt đầu từ đó.

**Số đo**, đọc từ ảnh rồi quy về chiều cao của hero hiện tại (mét):

| Chỗ | Bản vẽ | Xương hiện tại |
| --- | --- | --- |
| Đỉnh búi tóc | 1,92 | 1,945 |
| Đỉnh đầu | 1,845 | 1,85 |
| Cằm | 1,605 | 1,60 |
| Khớp vai | 1,46 | 1,46 |
| Thắt lưng | 1,16 | 1,085 |
| Gấu áo trong | 0,86 | |
| Đầu gối | 0,54 | 0,52 |
| Miệng ủng | 0,38 | |
| Sải tay, đầu ngón tới đầu ngón | 1,81 | |
| Vai tới cổ tay | 0,53 | 0,54 |

Tỉ lệ đầu: 7,7 lần chiều cao tới đỉnh đầu. Các khớp lệch với xương hiện tại nhiều nhất vài xăng-ti-mét, nên clip cũ chạy được trên cùng bộ tên và trục xương.

## Thứ tự chạy lại

Làm lại một bước thì phải chạy lại mọi bước sau nó, nếu không các sửa phía sau mất hết. Ở lãng khách, cổ và đồ trang bị từng mất theo cách này.

| Bước | Ở đâu | Ra gì |
| --- | --- | --- |
| 1. Mesh, texture, tỉ lệ | Xưởng nhân vật, dự án "Against Heaven" | Lớp trong đứng dang tay, đã tô |
| 2. Khớp xương, trọng số da, cổ, chỗ đặt đầu | Xưởng: skeleton, bones, weights, springs, finish | Tệp của xưởng |
| 3. Nhập lớp trong, đúng dáng đã hoàn tất ở xưởng | `intake.py` | `hero/inner.npz`, `hero/atlas.webp` |
| 4. Lớp ngoài, chuỗi vải, socket | `hero.py`, `bind.py` | |
| 5. Động tác | `hero_moves.py`, thời lượng và lúc trúng đòn lấy từ `rig.py` | |
| 6. Đóng gói | `pnpm assets:build --only hero` | `hero.glb`, `hero.webp`, `manifest.json` |

Bước 3 chỉ cần khi lớp trong đổi. Hai tệp trong `hero/` nằm trong git, nên ai cũng dựng lại được từ bước 4 mà không cần xưởng hay credit.

## Kết quả

Đo ngày 24/12/2026, bản cũ và bản mới xen kẽ trong cùng một trình duyệt, 1600 × 900. Máy còn chạy việc khác, nên chỉ so hai cột với nhau.

| Mục | Hero cũ | Hero mới | Giới hạn |
| --- | --- | --- | --- |
| Tam giác | 29.122 | 29.490 | 35.000 |
| Lệnh vẽ kèm kiếm | 18 | 18 | 22 |
| Mô hình và ảnh màu | 1,06 MB | 1,74 MB | nhắm 2,5 MB |
| Tải lần đầu, sau gzip | 16,6 MB | 17,3 MB | |
| Một khung hình, trung vị: đứng yên | 20,2 ms | 20,6 ms | không chậm hơn |
| kiếm | 15,7 ms | 15,8 ms | |
| đại đao | 18,3 ms | 18,7 ms | |
| thương | 29,6 ms | 30,2 ms | |
| menu | 19,4 ms | 19,7 ms | |
| đồ hoạ thấp, đứng yên | 9,5 ms | 9,3 ms | |

Cảnh lướt đo hai lần cho kết quả trái chiều (31,8 và 36,1 ms; 45,2 và 41,5 ms), nên chưa kết luận được.

Credit Tripo đã dùng: 440, đúng mức trần.

## Những chỗ trong mã sẽ hỏng nếu chỉ thay tệp

| Chỗ | Vì sao | Cách xử lý |
| --- | --- | --- |
| `assets.ts` | Gom clip của hero và quái thú vào một bảng theo tên, mọi dáng người dùng chung | Tách 20 clip cũ ra tệp riêng cho bốn nhân vật kia, hero có bảng riêng |
| `clipSource` trong manifest | Script build ghi ra, không mã nào đọc | Đọc nó khi chọn bảng clip, hoặc bỏ |
| `patchCharacter` trong `surface.ts` | Dùng màu đỉnh vô điều kiện; độ bóng của tóc cũng suy từ màu đỉnh | Thêm nhánh cho model có texture, tóc nhận mặt nạ riêng |
| Tên vật liệu `cloth`, `skin`, `metal`, `glow` | Shader và bóng lưu nhận theo tên | Giữ đúng bốn tên |
| `Ghosts` trong `humanoid.ts` | Chỉ chép mesh dùng `cloth` | Lớp ngoài là `cloth`; quần áo lớp trong tính vào ngân sách 24.000 |
| `Humanoid` | Đẩy vải theo tên chuỗi và trục +Y của xương; chân theo `thigh_`, `shin_` | Đặt trục xương mới y như cũ, kiểm bằng clip thật |
| Vật liệu MToon của xưởng | Shader của game vá vào `MeshStandardMaterial` | Đổi khi nhập |
| Nén meshopt | Tệp giảm lưới của studio dùng, `GLTFLoader` ở đây chưa có bộ giải nén | Thêm bộ giải nén, hoặc bỏ nén khi nhập |
| `build-assets.mjs` | Tạo `hero.glb` từ script nên sẽ ghi đè model nhập | Thêm loại việc cho model nhập, ghi nguồn và mã băm |

## Rủi ro

| Rủi ro | Cách giữ |
| --- | --- |
| Áo khoác dài đè lên quần, vải lún vào chân. Đây là chỗ hỏng nhiều nhất ở lãng khách và chỉ lộ ra khi chạy động tác thật | Chia hai lớp; thử bằng clip của game ngay ở chặng 5, trước khi làm áo khoác |
| Tư thế ngồi yếu nhất, mà game này có `take` (quỳ) và `meditate` (ngồi) | Xem kỹ hai clip này ở chặng 5, 6 và 8 |
| Đầu và thân của Tripo mỗi bên mang một khúc cổ cắt thô, rách khi quay đầu | Nối cổ ở chặng 5; kiểm quay, gật, nghiêng |
| Ảnh vẽ sai chỗ da và vải, texture sai theo | Soát ranh giới cổ, ngực, cổ tay trước khi gửi Tripo; lỗi nhỏ thì bake lại trên máy |
| Viền đen trên tay bị in thành vệt | Vẽ viền mảnh, soát từng ảnh |
| Tay cầm không khớp cán, nhất là đại đao và thương cầm hai tay | Giữ đúng vị trí và hướng của `socket_weapon_R`; ghi chỗ đặt tay trái ở chặng 6 |
| Hoạ tiết nhỏ thành nhiễu, vì hero chỉ cao khoảng 22% khung hình | Ba mảng lớn dễ đọc; duyệt ở góc camera game |
| Giảm lưới về 35.000 làm nát mép áo | Dựng lớp ngoài đúng ngân sách ngay từ đầu, không trông vào bước giảm lưới |
| Texture làm nặng bộ nhớ điện thoại | Bản 1K cho mức đồ hoạ thấp |
| Codex từ chối vẽ vũ khí hoặc phần nào đó | Tô bằng script, không đổi lời để lách |
| Hai dự án dùng chung một tài khoản Tripo, chạm giới hạn chạy cùng lúc | Chờ, không gửi lại bằng yêu cầu mới |
| `main` đổi trong lúc làm, thêm clip hoặc sửa cùng chỗ | Chặng 1 tới 6 không đụng mã game; đếm lại hợp đồng trước chặng 7 |
