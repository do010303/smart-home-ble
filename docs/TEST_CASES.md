# Test cases — HomeMesh 2.3

Ba lớp kiểm thử, tất cả chạy tự động trong GitHub Actions trước mỗi lần deploy:

| Lớp | Lệnh | Số test | Kiểm gì |
|---|---|---|---|
| Unit — lõi điều khiển | `node tests/model_test.mjs` | 30 | màu & PWM, gói tin BLE Mesh, độ trễ, API, cài đặt, sao lưu |
| Unit — tài khoản | `node tests/auth_test.mjs` | 10 | đăng ký, đăng nhập, khoá 5 lần sai, quên / đổi mật khẩu |
| Unit — thiết kế nhà | `node tests/layout_test.mjs` | 18 | mẫu nhà, chồng phòng, kéo / đổi cỡ, thêm / xoá, đèn đổi phòng, dữ liệu hỏng, hoàn tác |
| Unit — cảnh, nhà riêng, ảnh bản vẽ | `node tests/home_test.mjs` | 18 | cảnh mặc định / tự tạo, nhà riêng từng tài khoản, ảnh nền, vùng vẽ theo ảnh, nhân bản phòng, mất kết nối, nhiều tầng, sao lưu |
| Unit — server chia sẻ nhà | `node tests/server_test.mjs` | 4 | mã mời, quyền, gỡ người, chống dò mã, server thật qua HTTP + sự kiện |
| E2E — kịch bản khách hàng | `npx playwright test` | 37 kịch bản × 2 thiết bị (máy tính, điện thoại Pixel 5; E32–E33 chỉ máy tính vì cần 2 trình duyệt) | xem bảng E01–E37 |

```bash
npm test               # 80 unit test
npx playwright test    # E2E
```

## Unit — thiết kế nhà (`tests/layout_test.mjs`)

| ID | Nội dung | Kết quả |
|---|---|---|
| L01 | 5 mẫu nhà hợp lệ: không chồng phòng, trong khung, đủ lớn, group riêng | Đạt |
| L02 | Mẫu 4 phòng giữ mã phòng & group của bản 1.x → đèn cũ không lạc phòng | Đạt |
| L03 | Phát hiện 2 phòng chồng nhau; chạm cạnh không tính | Đạt |
| L04 | Báo lỗi: 0 phòng, tên trống, < 1,2 m, ngoài khung, loại sai, trùng mã, thiếu kích thước | Đạt |
| L05 | Bắt lưới 0,2 m | Đạt |
| L06 | Dời phòng: nội thất đi theo; đè phòng khác / ra khung → từ chối; bản gốc không đổi | Đạt |
| L07 | Đổi cỡ: tối thiểu 1,2 m, không lấn phòng bên, nội thất không vừa bị bỏ | Đạt |
| L08 | Thêm phòng: tìm chỗ trống, tên tự đánh số, group mới; hết chỗ → báo | Đạt |
| L09 | Tối đa 12 phòng | Đạt |
| L10 | Xoá phòng: giữ ≥ 1 phòng, nội thất xoá theo | Đạt |
| L11 | Đổi tên / loại: lọc ký tự HTML, tên trống bị từ chối, giữ dấu & | Đạt |
| L12 | Sau khi sửa sơ đồ, đèn ngoài phòng chuyển vào phòng chứa nó / gần nhất | Đạt |
| L13 | Tìm phòng theo điểm, phòng gần nhất, kéo điểm vào trong phòng | Đạt |
| L14 | Tường chung chỉ vẽ 1 lần; khung bao đúng | Đạt |
| L15 | localStorage hỏng → nhà mẫu; dữ liệu đúng được giữ | Đạt |
| L16 | Mỗi loại phòng ≥ 3 kiểu sáng gợi ý trong 2700–6500 K | Đạt |
| L17 | Hoàn tác / Làm lại, giới hạn bước | Đạt |
| L18 | Sao lưu / khôi phục kèm sơ đồ; file 1.x vẫn đọc được; sơ đồ lỗi bị từ chối | Đạt |

## Unit — cảnh, nhà riêng, ảnh bản vẽ (`tests/home_test.mjs`)

| ID | Nội dung | Kết quả |
|---|---|---|
| H01 | Luôn đủ 6 cảnh mặc định kể cả khi dữ liệu trống / hỏng | Đạt |
| H02 | Tạo cảnh: id tiếp theo, tên lọc HTML, Kelvin làm tròn 100, tối đa 24 cảnh | Đạt |
| H03 | Dữ liệu cảnh sai (tên trống, Kelvin / độ sáng ngoài khoảng) bị từ chối; cảnh tắt đèn hợp lệ | Đạt |
| H04 | Cảnh mặc định sửa được, không xoá được, khôi phục về như cũ | Đạt |
| H05 | Xoá cảnh tự tạo; cảnh giữ nguyên sau khi lưu / đọc lại | Đạt |
| H06 | Cảnh theo phòng chỉ tác động đèn trong phòng đã chọn; phòng bị xoá được bỏ khỏi cảnh | Đạt |
| H07 | Khách mới: nhà trống, 0 đèn, bước "tạo sơ đồ"; demo: nhà mẫu 8 đèn | Đạt |
| H08 | Dữ liệu bản cũ chỉ chuyển sang tài khoản demo | Đạt |
| H09 | Lưu / đọc lại nhà giữ tiến độ, cảnh, sơ đồ; tiến độ lạ → coi như xong | Đạt |
| H10 | Ảnh nền chỉ nhận data URL png / jpeg / webp ≤ 2,5 MB; chặn link ngoài, SVG, HTML | Đạt |
| H11 | Đặt / đổi độ đậm / bỏ ảnh; ảnh giữ khi kéo phòng và khi lưu | Đạt |
| H13 | Sao lưu kèm cảnh; nhà chưa có đèn vẫn sao lưu / khôi phục được | Đạt |
| H15 | Kéo cạnh / góc phòng: bắt lưới, cạnh đối diện đứng yên, tối thiểu 1,2 m, chặn chồng phòng / ra khung; kéo cạnh / góc ảnh giữ tỉ lệ | Đạt |
| H16 | Vùng vẽ nới theo ảnh bản vẽ: ảnh phóng to ×2 → phòng rộng 110 đơn vị (quá khung 4–96) được, quá mép ảnh bị chặn; thu ảnh lại thì phòng đã thò ra vẫn sửa được (không thò thêm), tải lại không mất | Đạt |
| H17 | Nhân bản phòng: cùng loại / cỡ / nội thất, group riêng, tên "Phòng ngủ 2" → "Phòng ngủ 3", đặt sát bên phải nếu còn chỗ, khung đầy thì sát bên ngoài | Đạt |
| H18 | Đèn mất kết nối: kiểm tra định kỳ đánh dấu / giữ mốc / bỏ đánh dấu; đèn bị reset hiện đầu danh sách quét; "từ 10:32" / "từ 16/12 10:32" | Đạt |
| H19 | Nhà nhiều tầng: thêm Tầng 2 từ mẫu → mã phòng `f2-…`, group không trùng; thêm phòng trên tầng 2 không lấy mã / group tầng 1; đổi sơ đồ tầng giữ mã không trùng; đổi tên (trống → từ chối), xoá (còn 1 tầng → từ chối); nhà bản cũ → Tầng 1; lưu / đọc lại nhớ tầng đang xem; sao lưu đủ tầng | Đạt |
| H14 | Ảnh bản vẽ vừa khung theo tỉ lệ; dời, phóng to / thu nhỏ giữ tỉ lệ, ra ngoài khung được; Vừa khung; vị trí vô lý bị bỏ | Đạt |

## Unit — server chia sẻ nhà (`tests/server_test.mjs`)

| ID | Nội dung | Kết quả |
|---|---|---|
| S01 | Chủ nhà bật chia sẻ, tạo mã mời; khách nhập mã thành thành viên; mã dùng 1 lần, hết hạn sau 15 phút; khách không tạo mã được; danh sách người không lộ token | Đạt |
| S02 | Thành viên chỉ đổi on / độ sáng / màu (kẹp giới hạn, không đổi tên / phòng), không ghi cả nhà; quản lý ghi được; chủ đổi quyền, không hạ quyền chủ; gỡ người / tự rời → mất quyền; dừng chia sẻ | Đạt |
| S03 | Phía app: `can()` theo vai trò, chuẩn hoá địa chỉ server (thêm http://, cổng 8080), chỉ gửi đèn vừa đổi | Đạt |
| S04 | Server thật qua HTTP: ping, phục vụ web nhưng không lộ `server/data` / `package.json`; tạo nhà → mời → tham gia → khách bật đèn → chủ nhận sự kiện; thành viên ghi cả nhà → 403; gỡ → 401; dò mã quá 10 lần → 429 | Đạt |

## E2E — kịch bản khách hàng (`tests/e2e/customer.spec.mjs`, `tests/e2e/share.spec.mjs`)

| ID | Kịch bản | Kết quả mong đợi | Máy tính | Điện thoại |
|---|---|---|---|---|
| E01 | Mở `?view=devices` khi chưa đăng nhập | Sang trang đăng nhập; đăng nhập xong mở đúng Thiết bị | Đạt | Đạt |
| E02 | Khách mới đăng ký → nhà trống → mẫu Studio → 📡 Quét & thêm đèn → Đặt lên sơ đồ → chạm trong Bếp; chạm Không gian chính → ＋ Thêm đèn vào chỗ này → Thêm vào đây → Xong → tải lại | Sơ đồ chỉ có khung phòng (0 đèn); đèn vào đúng phòng chạm; "Nhà bạn có 2 đèn"; Bếp 1 đèn; tải lại không quay về bước đầu | Đạt | Đạt |
| E03 | Mẫu "Tự vẽ từ đầu" → thêm phòng ngủ → đổi tên → xoá → hoàn tác | Phòng xuất hiện, đổi tên, mất, rồi quay lại | Đạt | Đạt |
| E04 | Kéo phòng ngủ đè lên phòng khách | Viền đỏ khi kéo, thả ra phòng không đổi | Đạt | — (kéo chuột) |
| E05 | Kéo ô góc dưới phải phòng ngủ để thu nhỏ | Phòng còn 3,4 × 3,6 (đơn vị sơ đồ ×10); ô phòng chỉ hiện "2 đèn", không có m² | Đạt | — |
| E06 | Kéo đèn L1 từ phòng khách sang phòng ngủ | Thông báo "sang Phòng ngủ", phòng ngủ có 3 đèn | Đạt | — |
| E07 | Chọn "Xem TV", tắt toàn nhà, tải lại trang | Vẫn 0/8 đèn bật, sơ đồ giữ nguyên | Đạt | Đạt |
| E08 | Bấm 3D | Có mô hình 3D, hoặc tự về 2D nếu máy không có WebGL | Đạt | Đạt |
| E09 | Đăng nhập, Nhà, Sửa sơ đồ, Cài đặt | Không trang nào tràn ngang | Đạt | Đạt |
| E10 | Sao lưu ra file | File JSON có `layout` 4 phòng và 8 đèn | Đạt | Đạt |
| E11 | Đặt tên phòng `<img src=x onerror=alert(1)>` | Hiện như chữ, không có thẻ `<img>` nào | Đạt | Đạt |
| E12 | Quên mật khẩu → mã 6 số → mật khẩu mới | Vào được app | Đạt | Đạt |
| E13 | Đăng xuất, mở lại app | Về đăng nhập, báo "Bạn đã đăng xuất.", app vẫn bị chặn | Đạt | Đạt |
| E14 | Ghi dữ liệu nhà hỏng (JSON lỗi / sơ đồ lỗi / cảnh lỗi) vào localStorage, tải lại | App vẫn mở với căn hộ mẫu, đủ 6 cảnh | Đạt | Đạt |
| E15 | Tải ảnh bản vẽ → độ đậm 80 % → Bỏ ảnh → Hoàn tác → chọn phòng → Xong → tải lại → Quét & đặt đèn | Ảnh hiện / mất / quay lại; ô phòng "0 đèn"; ảnh được lưu; bước 2 mở Sửa sơ đồ kèm khung quét | Đạt | Đạt |
| E16 | Chọn file không phải ảnh | Báo "Không đọc được ảnh", nhà vẫn trống | Đạt | Đạt |
| E17 | Tạo cảnh "Tiệc tối" cho Phòng khách + Bếp → gọi → tải lại → đổi tên → xoá | Chỉ 4 đèn đổi; cảnh còn sau khi tải lại; xoá xong còn 6 cảnh | Đạt | Đạt |
| E18 | Sửa cảnh mặc định "Xem phim" (tên trống bị nhắc) → Khôi phục mặc định | Không có nút xoá; hiện "đã sửa"; khôi phục về 3000 K · 15 % | Đạt | Đạt |
| E19 | Khách A tạo cảnh → đăng nhập demo | Demo vẫn 8 đèn, không thấy cảnh của A | Đạt | Đạt |
| E20 | Tự vẽ → Xong khi chưa có đèn (thẻ hướng dẫn nhắc bước 2) → Để sau, vào nhà → Bật toàn nhà, gọi cảnh, mở mọi màn hình, 3D | Nhắc "Nhà chưa có đèn", "thêm đèn trước"; mọi màn hình chạy | Đạt | Đạt |
| E21 | Khách mới bấm "Xem thử nhà mẫu" | Có ngay 8 đèn, còn sau khi tải lại | Đạt | Đạt |
| E22 | Giả lập app Android (Capacitor): bấm Back nhiều lần, đổi giao diện, chạm công tắc | Đóng hộp thoại → thoát sửa sơ đồ → về Nhà → nhắc → thoát; thanh trạng thái đổi màu; có rung | Đạt | Đạt |

| E23 | Ảnh bản vẽ ngang 3:1 → Chỉnh ảnh → +, −, kéo dời (chuột / ngón tay), kéo góc, Vừa khung, hoàn tác | Ảnh giữ tỉ lệ, dời đúng 1 m, phòng đứng yên; hoàn tác được | Đạt | Đạt |
| E24 | Kéo cạnh dưới phòng ngủ lên, cạnh trái phòng làm việc sang phải, rồi kéo lấn sang phòng khách; hoàn tác (chuột / ngón tay) | Cạnh đối diện đứng yên; dừng sát tường phòng khách; hoàn tác đúng | Đạt | Đạt |
| E25 | Tài khoản demo (8 đèn) chọn mẫu Studio: huỷ, rồi chọn lại và xác nhận "Dùng mẫu, gỡ 8 đèn"; Xong → Quét & đặt đèn → đặt 1 đèn vào Bếp; tải lại | Huỷ giữ nguyên 8 đèn; xác nhận: sơ đồ Studio không có đèn nào, thẻ hướng dẫn mở bước quét đèn; còn đúng 1 đèn sau khi tải lại | Đạt | Đạt |
| E26 | Tải ảnh bản vẽ → Chỉnh ảnh → + 5 lần (ảnh tràn khung) → Xong chỉnh ảnh → kéo cạnh phải phòng ra quá mép khung 96 (chuột / ngón tay) → Xong | Khung nhìn giữ nguyên (ảnh tràn, bị cắt lề → bản vẽ to lên); phòng kéo ra quá khung cũ được, khung nhìn nới theo phòng | Đạt | Đạt |
| E27 | Demo → Sửa sơ đồ → chạm đèn L1 → đổi tên, Nháy thử, đổi phòng sang Phòng ngủ bằng ô chọn → 🗑 Gỡ đèn (huỷ, rồi gỡ thật); chọn L8 → phím Delete (máy tính) | Hiện ô đèn "L1", phòng Phòng khách, đèn được tô viền; đổi phòng: Phòng ngủ có 3 đèn; tên mới hiện ở danh sách; huỷ giữ 8 đèn, gỡ còn 7 (Delete còn 6); ô và nút 🗑 ẩn sau khi gỡ | Đạt | Đạt |
| E28 | Demo → chọn Phòng ngủ → Bỏ nội thất → hoàn tác; Xoá phòng, giữ đèn → hoàn tác; Phòng làm việc → Xoá phòng và gỡ 2 đèn; tải lại | Nội thất mất rồi quay lại; giữ đèn: còn 8 đèn, phòng quay lại khi hoàn tác; gỡ cả đèn: còn 6 đèn, vẫn 6 sau khi tải lại | Đạt | Đạt |
| E29 | Demo → chọn Phòng ngủ → ⧉ Nhân bản → hoàn tác | "Phòng ngủ 2" được chọn sẵn, "0 đèn", nội thất nhân theo, vẫn 8 đèn; hoàn tác thì mất | Đạt | Đạt |
| E30 | Giả lập sự cố: L3 mất điện → Nhà: thanh cảnh báo, đèn tô đỏ, bấm đèn → "không phản hồi", Kiểm tra lại → vẫn mất; cấp điện lại → hết cảnh báo. L5 bị reset → Quét để thêm lại → "Thêm lại". L8 hỏng → Gỡ đèn | Cảnh báo đúng đèn / phòng, chip "1 đèn mất kết nối"; L5 về đúng chỗ cũ; còn 7 đèn | Đạt | Đạt |
| E31 | Demo → ＋ Thêm tầng → Mẫu nhà Studio (không hỏi lại) → đổi tên "Tầng lửng" → quét & đặt 1 đèn vào Bếp → Xong → chuyển Tầng 1 → Tắt toàn nhà → tải lại → Xoá tầng | Thẻ tầng, tiêu đề tầng trong danh sách phòng; sơ đồ chỉ vẽ tầng đang xem (8 / 1 đèn); tắt cả 9 đèn (0/9); lưu đủ tầng; xoá tầng gỡ 1 đèn, còn 8 | Đạt | Đạt |
| E34 | Đăng ký mới → tải ảnh bản vẽ → hướng dẫn: bước 1 ✓, Bỏ qua "Căn ảnh", "+ Thêm phòng" trong hướng dẫn, "📡 Quét" → đặt 1 đèn → "Xong"; Sửa sơ đồ lần sau → ❓ Hướng dẫn → Ẩn | Hướng dẫn tự hiện, bước 2/5…; mỗi nút làm ngay bấm đúng nút thanh công cụ; bước tự ✓; xong thì vào nhà 1 đèn; lần sau không tự hiện, ❓ mở được, Ẩn đóng | Đạt | Đạt |
| E35 | Ảnh bản vẽ phóng to 12 lần (tràn khung, khung nhìn vẫn ≤ 100) → phóng to khung nhìn (máy tính: nút +; điện thoại: chụm 2 ngón thật ở vùng trống) → + Thêm phòng → ⤢ | Khung nhìn nhỏ lại ≥ 2 lần; phòng mới rộng ≥ 15 % khung, nằm trong vùng đang xem; ⤢ về toàn bộ, 1.0× | Đạt | Đạt |
| E36 | Mẫu Studio → 📡 → "Không thấy đèn của bạn?" → mã sai 9999 → mã 11d0 (Enter) → chạm Bếp → 🔌 Cắm thêm 1 đèn mới → Đặt lên sơ đồ → chạm Phòng tắm → Xong | Có hướng dẫn reset 5 lần; mã sai báo lỗi; mã đúng → chờ chạm, đèn vào Bếp; đèn cắm thêm hiện ngay với mã, vào Phòng tắm; nhà 2 đèn | Đạt | Đạt |
| E37 | Demo → nút ❓ ở Nhà / Cảnh / Thiết bị / Cài đặt → mở → "Làm ngay — hướng dẫn từng bước" → Xong → ❓ → Cảnh → Mở Cảnh; giả làm thành viên → ❓ | Nút luôn hiện; 8 chủ đề; làm ngay mở Sửa sơ đồ kèm hướng dẫn; mở đúng màn Cảnh; thành viên không thấy nút "quét đèn" | Đạt | Đạt |
| E32 | Server thật; chủ nhà (trình duyệt 1) bật chia sẻ, tạo mã Thành viên; khách (trình duyệt 2) nhập địa chỉ + mã → khách bật phòng khách, chủ tắt cả nhà; chủ nâng quyền Quản lý; chủ gỡ khách | Khách thấy "Nhà của Anh Chủ · Thành viên", không có nút sửa; thay đổi hiện ngay 2 phía (SSE); nâng quyền → khách có ✏️ Sửa sơ đồ; bị gỡ → báo, về nhà riêng | Đạt | — |
| E33 | Như E32 nhưng khách là app Android giả lập (Capacitor, không có EventSource), quyền Quản lý; chủ Tắt / Bật toàn nhà; khách Rời nhà | Khách nhận thay đổi qua hỏi server mỗi 2 giây (0/8 → 8/8); rời nhà → về "Chưa chia sẻ" | Đạt | — |

Thử trên điện thoại thật: checklist A1–A10 trong [ANDROID.md](ANDROID.md).

Mọi kịch bản còn kiểm: **không có lỗi JavaScript** nào trong lúc chạy.

## Thủ công

| # | Bước | Kết quả mong đợi |
|---|---|---|
| 1 | Mở trang | 4 phòng, 8 đèn, gateway Online |
| 2 | Nhà của tôi → mở "2 đèn trong phòng" → tắt 1 đèn | Thẻ mờ, bóng tắt, pill hiện ms, Nhật ký có `Generic OnOff Set` |
| 3 | Mở đèn, kéo Nhiệt độ màu 6500 → 2700 | Bóng đổi dần trắng → vàng; PWM lạnh về 0 %, PWM ấm tăng |
| 4 | Kéo Độ sáng xuống 50 % | Công suất ước tính ≈ 25 % định mức (thang perceptual) |
| 5 | Bấm preset "Trung tính 4000K" | Slider nhảy về 4000 K, chip được chọn |
| 6 | Kéo thanh "Màu ánh sáng" của một phòng | Nhật ký: gói tới địa chỉ group `0xC00x (n)`, không phải n gói |
| 7 | Tab Cảnh → "Thư giãn" | Mọi đèn 2700 K 35 %, gói `Scene Recall Unack` |
| 8 | Cài đặt → Mạng & gateway → Mạng Mesh → Thử tải 100 lệnh | ≥ 95 % lệnh < 50 ms, P95 < 50 ms ở chế độ LAN |
| 9 | Chuyển sang Cloud, gửi lệnh | Pill đỏ (> 50 ms) — minh hoạ vì sao phải local-first |
| 10 | Tắt "Gateway online", gửi lệnh | Toast chuyển BLE Proxy, cột Đường = BLE |
| 11 | + Thêm đèn → chọn thiết bị → Phòng ngủ → Bắt đầu | 7 bước chạy lần lượt, đèn mới xuất hiện trên sơ đồ và Trang chủ |
| 12 | Tải lại trang | Trạng thái đèn, đường truyền, đèn mới vẫn còn (localStorage) |
| 13 | Thu nhỏ còn 390 px | Thanh dưới 4 mục, sơ đồ trên, thẻ phòng dưới, chi tiết đèn thành bottom sheet |
| 14 | Thiết bị → Bắt đầu quét | Radar quay 6 giây, các đèn mới hiện dần, đèn tín hiệu mạnh hiện trước |
| 15 | Bấm Thêm ở một đèn → đặt tên, chọn phòng → Bắt đầu provisioning | 7 bước chạy lần lượt; đèn có trong bảng Thiết bị, Trang chủ, Sơ đồ nhà; biến mất khỏi danh sách quét |
| 16 | Bảng Thiết bị → Nháy | Đèn nhấp nháy 5 giây ở mọi màn hình, Nhật ký có `Health Attention Set` |
| 17 | Sửa → đổi tên + chuyển phòng | Đèn đổi tên, sang phòng mới; Nhật ký có `Config Model Subscription Overwrite` |
| 18 | Xoá một đèn relay (ví dụ L5) → Xác nhận | Đèn biến mất; đèn con (L6) nối lên node cha, số hop cập nhật |
| 19 | Thiết bị → Tìm thiết bị gần đây (Chrome/Edge, HTTPS) | Hộp chọn Bluetooth của trình duyệt mở ra; Firefox/Safari hiện thông báo không hỗ trợ |
| 23 | Cài đặt → TTL = 2 | Gợi ý đỏ "2 đèn ở xa hơn 2 hop"; bảng Thiết bị gắn nhãn "vượt TTL" |
| 24 | Cài đặt → đổi IP gateway | Ô gateway ở thanh bên và dòng "Địa chỉ API" khi Kiểm tra dùng IP mới |
| 25 | Sao lưu ra file → Khôi phục mặc định → Khôi phục từ file | Về 8 đèn mẫu, rồi trở lại đúng danh sách đèn đã sao lưu |
| 26 | Điện thoại 390 px → mở lần lượt 8 màn hình | Không màn hình nào bị tràn ngang |
| 27 | Mở link lần đầu | Hiện hộp hướng dẫn; bấm Bắt đầu thì lần sau không hiện lại |
| 28 | Cài như app (Android Chrome), tắt mạng, mở lại | App mở toàn màn hình, vẫn chạy khi offline |
| 29 | Sơ đồ nhà → tắt Phòng ngủ | Phòng ngủ tối hẳn trên bản 2D, các phòng khác vẫn sáng |
| 30 | Bấm **3D** | Hiện mô hình 3D có nội thất; phòng có đèn bật được chiếu sáng theo màu của đèn |
| 31 | Kéo chuột / cuộn chuột trên mô hình 3D | Căn hộ xoay, phóng to / thu nhỏ; **Góc nhìn** đưa về như cũ |
| 32 | Click một đèn trên trần (3D) | Đèn bật/tắt, phòng sáng/tối theo; click đúp mở bảng chỉnh màu |
| 33 | Kéo Nhiệt độ màu 2700 → 6500 K khi đang xem 3D | Ánh sáng trong phòng đổi từ vàng ấm sang trắng |
| 34 | Tải lại trang | Sơ đồ nhà mở lại đúng kiểu xem 2D / 3D đã chọn |
| 35 | Nhà của tôi → Phòng khách → **Đón khách** | Cả phòng 5000 K 100 %, nút Đón khách được tô; sơ đồ sáng theo |
| 36 | Bấm tên phòng "Phòng làm việc" trên sơ đồ 2D | Thẻ Phòng làm việc được viền cam và cuộn tới |
| 37 | Kéo thanh độ sáng của 1 đèn trong danh sách đèn | Chỉ đèn đó đổi, thẻ phòng cập nhật công suất |
| 38 | Cài đặt → Mạng & gateway → **Kiểm tra MAC & API** | 5 dòng ✓: địa chỉ API, MAC, REST API 200 OK, 8/8 node, độ trễ < 50 ms |
| 39 | Nhập MAC sai (ví dụ `12:34`) | Báo "Giá trị không hợp lệ — giữ nguyên" |
| 40 | Mạng & gateway → Mạng Mesh → **← Cài đặt** | Quay lại Cài đặt; thanh điều hướng luôn tô mục Cài đặt |
| 41 | Mở `?view=test` hoặc `?view=api` | Tự mở Nhà của tôi (2 màn hình này đã gỡ) |
| 42 | Mở web khi chưa đăng nhập (`?view=devices`) | Chuyển sang trang đăng nhập; đăng nhập xong mở đúng Thiết bị |
| 43 | Đăng nhập sai mật khẩu 5 lần | Báo số lần còn lại; lần 5 khoá 5 phút |
| 44 | Quên mật khẩu → nhập email demo → nhập mã trong hộp thư giả lập + mật khẩu mới | Đăng nhập luôn; mật khẩu cũ không còn dùng được |
| 45 | Nhập sai mã khôi phục | Báo "Mã không đúng (còn 4 lần)"; nút Gửi lại khoá 30 giây |
| 46 | Đăng ký mật khẩu `abc` | Báo "Mật khẩu cần ít nhất 8 ký tự" |
| 47 | Cài đặt → Tài khoản → Đổi mật khẩu với mật khẩu hiện tại sai | Báo lỗi ngay ô Mật khẩu hiện tại |
| 48 | Đăng xuất | Về trang đăng nhập, hiện "Bạn đã đăng xuất."; trạng thái đèn vẫn giữ |
| 49 | Sửa sơ đồ trên điện thoại: chạm giữ rồi kéo phòng / đèn | Phòng, đèn đi theo ngón tay, trang không cuộn |
| 50 | Chọn mẫu khác khi đã có đèn | Đèn tự xếp vào phòng gần nhất; Hoàn tác (↶) đưa về sơ đồ cũ |
| 51 | Đang xem 3D, đổi sơ đồ | 3D dựng lại đúng phòng mới |
