# Changelog

## 2.4.0 — 24/12/2026

### Bỏ — chia sẻ nhà (tập trung trải nghiệm một tài khoản)
- Mỗi tài khoản là **một nhà, người dùng có toàn quyền** (như Xiaomi Home). Bỏ thẻ **Chia sẻ nhà** (mã mời, quyền Thành viên / Quản lý, đồng bộ), chip "Nhà của …", chủ đề chia sẻ trong ❓ Hướng dẫn (còn 7 chủ đề) và nút **Sao chép link chia sẻ** ở Cài đặt.
- Xoá `js/share.js`, `js/ui/share.js`, `server/store.mjs`, `tests/e2e/share.spec.mjs` (E32, E33).
- `npm run server` giờ chỉ là server web: mở bản web ở **http://localhost:8080**, chỉ nghe trên máy (127.0.0.1), không lưu dữ liệu.
- App Android: tắt **CapacitorHttp** và `usesCleartextTraffic` (chỉ cần cho chia sẻ qua http).
### Thêm — Chế độ kỹ thuật (Developer options)
- Công tắc **Chế độ kỹ thuật (Developer options)** ở Cài đặt → Ứng dụng, **mặc định tắt** (cài đặt `devMode`, có trong file sao lưu). Tắt thì app gọn cho người dùng thường; bật khi cần demo / báo cáo kỹ thuật.
- Chỉ hiện khi bật (class `.dev-only`, `html[data-dev]`): thẻ **Mạng & gateway** (gateway, MAC, TTL, kiểm tra API, Mạng Mesh, Nhật ký gói tin, Giả lập sự cố), thẻ **Bluetooth thật**, cột Unicast / Firmware / Tín hiệu / Hop trong bảng thiết bị, PWM / màu hex / địa chỉ / hop / gói tin trong chi tiết đèn, nút Xoá số liệu đo. Link `?view=mesh` / `?view=log` khi tắt → về Cài đặt.
- Thẻ Thêm đèn mới ở Thiết bị nói bằng lời thường; phần "Unprovisioned Device Beacon 0x1827" chuyển vào Chế độ kỹ thuật.
- Test: 78 unit (server còn S01–S02), 36 kịch bản E2E (thêm E38; E20, E30 theo Chế độ kỹ thuật).

## 2.3.0 — 16/12/2026

### Thêm — nhà nhiều tầng
- Thẻ **Tầng 1 · Tầng 2 · ＋ Thêm tầng** phía trên sơ đồ (`js/levels.js`): mỗi tầng một sơ đồ + ảnh bản vẽ riêng, tạo bằng Mẫu nhà / Ảnh bản vẽ / tự vẽ; cả nhà chung một mạng đèn, cảnh, nút Bật / Tắt toàn nhà. Mã phòng và group address không trùng giữa các tầng (`fitIds`, `reservedFor`).
- Khi Sửa sơ đồ: **đổi tên tầng**, **Xoá tầng** (gỡ đèn của tầng, có hỏi lại). Chọn mẫu nhà chỉ làm lại tầng đang xem.
- Danh sách phòng ở trang Nhà có tiêu đề theo tầng; sơ đồ 2D / 3D vẽ tầng đang xem; gateway ở tầng đầu; ô chọn phòng của đèn ghi kèm tầng.
- Lưu nhà định dạng mới (`levels`, `level`), nhà bản cũ tự thành "Tầng 1"; sao lưu / khôi phục đủ các tầng.

### Thêm — chia sẻ nhà (laptop làm server)
- `npm run server` (`server/server.mjs`, Node thuần, không cần cài thêm): phục vụ web app, REST API, Server-Sent Events, lưu `server/data/houses.json`; in địa chỉ LAN cho điện thoại.
- **Cài đặt → Chia sẻ nhà** (`js/ui/share.js`, `js/share.js`): chủ nhà **Chia sẻ nhà của tôi** → **Tạo mã mời** 6 số (dùng 1 lần, 15 phút) với quyền **Thành viên** (chỉ điều khiển) hoặc **Quản lý** (sửa sơ đồ, đèn, cảnh); danh sách người: đổi quyền, gỡ; **Dừng chia sẻ**. Khách nhập địa chỉ server + mã → **Nhà của <chủ>**, chip trạng thái trên trang Nhà; **Rời nhà**; nhà riêng của khách giữ nguyên.
- Đồng bộ: chủ / quản lý gửi cả nhà, thành viên chỉ gửi trạng thái đèn; máy khác nhận ngay (SSE trên web, hỏi server mỗi 2 giây trong app Android). Server kiểm quyền (thành viên ghi cả nhà → 403), chống dò mã mời (429), không lộ token.
- Thành viên không thấy nút sửa (`.edit-only`), mở Sửa sơ đồ / Quét đèn bị chặn kèm lời nhắc.
- App Android: bật **CapacitorHttp** và `usesCleartextTraffic` để gọi server http trong mạng nhà.

### Thêm — hướng dẫn người mới, phóng to khung nhìn
- **Nút ❓ Hướng dẫn luôn ở thanh trên cùng** (mọi màn hình, như app phổ thông; `js/ui/help.js`): 8 chủ đề (tạo sơ đồ, thêm đèn, phòng bé / bản vẽ to, điều khiển, cảnh, nhiều tầng, đèn mất kết nối, chia sẻ nhà), mỗi chủ đề có nút làm ngay; thành viên nhà chia sẻ không thấy nút sửa; xem lại giới thiệu.
- **🧭 Hướng dẫn tạo sơ đồ từng bước** trong Sửa sơ đồ (`js/ui/guide.js`): đưa bản vẽ vào → căn ảnh → vẽ phòng → quét & đặt đèn → Xong. Tự hiện với tài khoản mới, bước đang làm có nút làm ngay, bước xong tự ✓, bước tuỳ chọn có "Bỏ qua"; **❓ Hướng dẫn** để mở lại, "Ẩn hướng dẫn" nhớ theo tài khoản.
- **Phóng to khung nhìn sơ đồ** (chỉ đổi cách xem): nút **+ / − / ⤢** ở góc sơ đồ, **Ctrl + cuộn chuột** / chụm touchpad, **chụm 2 ngón** trên điện thoại; dời khung bằng cuộn chuột, giữ **Space** hoặc nút giữa chuột rồi kéo, kéo chỗ trống, kéo 2 ngón. Ảnh bản vẽ to không còn làm phòng bé tí: phóng to lên thì phòng, nút kéo về cỡ bình thường.
- **Quét không thấy đèn** không còn bế tắc: mục **"Không thấy đèn của bạn?"** (tự mở khi quét xong mà không thấy gì) hướng dẫn bật cầu dao, bật – tắt 5 lần để reset đèn, đứng gần hơn; **Thêm bằng mã** in trên thân đèn (4 ký tự cuối); bản demo có **🔌 Cắm thêm 1 đèn mới** (không còn giới hạn 6 đèn mô phỏng).
- **Ảnh bản vẽ phóng to được tràn khung (cắt lề trắng)**: khung nhìn không còn tự nới theo cả ảnh, nên phóng ảnh to thì phần nhà trong ảnh to lên chiếm hết khung và phòng vẽ theo cũng to; phòng vẫn kéo ra quá mép khung được (khung nới theo phòng).
- **+ Thêm phòng** tạo phòng cỡ theo khung đang xem Vùng đang xem hết chỗ thì đặt ở chỗ trống gần nhất, không nhảy ra góc xa của ảnh. và đặt trong vùng đang nhìn thấy.
- Lúc xem (không sửa) sơ đồ vẫn cuộn trang dọc được trên điện thoại; khi đã phóng to thì kéo để dời khung.

### Sửa
- Chạm vào sơ đồ khi Sửa sơ đồ thì kết thúc ô đang gõ (phím Delete hoạt động ngay sau khi đổi phòng cho đèn).
- Test: H19 (nhiều tầng), S01–S04 (server), E31 (nhiều tầng), E32–E33 (chia sẻ nhà, 2 trình duyệt); test kéo / chạm tự cuộn sơ đồ vào màn hình.

## 2.2.0 — 16/12/2026 (gộp vào 2.3.0, chưa phát hành riêng)

### Thêm — quét & đặt đèn ngay trên sơ đồ
- **📡 Quét & thêm đèn** trong Sửa sơ đồ (`js/ui/scanpanel.js`): sơ đồ mới chỉ có khung phòng, người dùng tự quét rồi **chọn đèn → chạm đúng chỗ** trong phòng (app ghép nối 7 bước, gán phòng theo chỗ chạm), hoặc **chạm chỗ trong phòng → ＋ Thêm đèn vào chỗ này**. Đang chờ chạm thì danh sách thu gọn, màn hình cuộn tới sơ đồ.
- Gộp phần quét thiết bị vào đây: bỏ hộp "Thêm đèn cho từng phòng" của bước 2, bỏ hộp Provisioning và radar ở trang Thiết bị; nút **+ Thêm đèn** (Nhà, Thiết bị, Mạng) đều mở Sửa sơ đồ + khung quét. Bước 2 của hướng dẫn: **Quét & đặt đèn**, có **Để sau, vào nhà**.
- **Đổi phòng cho đèn** bằng ô chọn **Phòng** trong ô đèn (không cần kéo).
- **⧉ Nhân bản phòng**: cùng loại, cỡ, nội thất, chưa có đèn, tên đánh số tiếp, đặt sát bên cạnh (`duplicateRoom`).
- **Đèn mất kết nối** (`js/health.js`): app phát hiện khi gửi lệnh không có phản hồi và tự kiểm tra 10 giây / lần → thanh cảnh báo trên Nhà (tên, phòng, mất từ lúc nào), chip "N đèn mất kết nối", đèn tô đỏ trên sơ đồ / danh sách / Thiết bị. Người dùng chọn **Kiểm tra lại**, **Quét để thêm lại** (đèn bị reset hiện lại khi quét, thêm lại đúng tên / phòng / chỗ cũ) hoặc **Gỡ đèn** hỏng; có hướng dẫn xử lý. Lệnh tới đèn mất kết nối không đổi trạng thái của nó.
- **Giả lập sự cố đèn** (Cài đặt → Mạng & gateway): mất điện / bị reset / hỏng phần cứng — chỉ để demo.
- Test: H17, H18, E29 (nhân bản), E30 (mất kết nối); viết lại E02, E15, E20, E25 cho cách quét & đặt đèn mới; E27 thêm đổi phòng.

### Thêm — xoá trong Sửa sơ đồ
- **Nút 🗑 ngay trên sơ đồ** cho thứ đang chọn (phòng hoặc đèn) — trên điện thoại không phải cuộn xuống tìm nút Xoá; phím Delete / Backspace trên máy tính.
- **Chạm một đèn** (không kéo) để chọn: ô đèn hiện tên (sửa được), phòng, **Nháy thử** để tìm đèn thật, **Gỡ đèn** (gỡ khỏi mạng, có hỏi lại — dùng khi đèn hỏng, tháo đi, thêm nhầm).
- **Xoá phòng có đèn: khách chọn** *Xoá phòng, giữ đèn* (đèn sang phòng gần nhất, hoàn tác được) hoặc *Xoá phòng và gỡ N đèn*. Phòng cuối cùng không xoá được (gợi ý Mẫu nhà → Tự vẽ từ đầu).
- **Bỏ nội thất** của một phòng (bàn ghế, giường vẽ sẵn của mẫu không khớp nhà thật / che ảnh bản vẽ), hoàn tác được.
- Hộp xác nhận có thêm nút phụ (`confirmAsk(…, altLabel)` trả `'alt'`).
- Test: E27 (chọn / đổi tên / gỡ đèn), E28 (xoá phòng giữ / gỡ đèn, bỏ nội thất); E03 bấm đúng nút Xoá phòng.

## 2.1.2 — 16/12/2026

### Đổi
- **Chọn mẫu nhà = bắt đầu nhà mới, chưa có đèn.** Trước đây chọn mẫu khi nhà đã có đèn (vd. tài khoản demo 8 đèn) thì đèn cũ được dời sang phòng mới; nay app hỏi lại rồi **gỡ hết đèn cũ khỏi mạng**, mở Sửa sơ đồ để chỉnh, bấm **Xong** thì sang bước **Thêm đèn cho từng phòng** như khách mới — người dùng tự đăng ký đèn cho phòng của mình. Bấm Huỷ thì nhà giữ nguyên.
- **Phòng khớp theo ảnh bản vẽ, không còn giới hạn bề rộng.** Trước đây phòng chỉ nằm trong khung 9,2 m nên phóng to ảnh bản vẽ thì không kéo phòng phủ hết ảnh được. Nay vùng vẽ **nới theo ảnh** (`drawArea`): ảnh to tới đâu, phòng kéo / dời / thêm tới đó; khung nhìn tự nới ra (giữ yên trong lúc kéo), nút kéo, nhãn, đèn to theo để vẫn dễ chạm; mô hình 3D căn giữa theo nhà.
- **Bỏ tính diện tích.** Sơ đồ chỉ cần khớp bản vẽ, không cần số đo: bỏ m² và "rộng × cao m" trên sơ đồ, ô phòng chỉ còn số đèn; bỏ ô **Đặt tỉ lệ** (`setScale`, `unitM`, `areaText`, `sizeText`, `roomArea`).
- Test: bỏ H12 (đặt tỉ lệ), thêm H16 (vùng vẽ theo ảnh), E25 (chọn mẫu = nhà mới), E26 (phòng kéo theo ảnh phóng to); E05, E15, E24 kiểm khung phòng thay cho số mét.

## 2.1.1 — 15/12/2026

### Sửa
- Nút **🖼 Ảnh bản vẽ** / **Tải ảnh bản vẽ nhà** không mở hộp chọn ảnh trên một số điện thoại: đổi sang `<label>` gắn thẳng vào ô chọn file (trình duyệt tự mở, chạy cả Safari iPhone và WebView của app Android); nút **Khôi phục từ file** cũng vậy.
- Nhận mọi loại ảnh trình duyệt đọc được (kể cả HEIC trên iPhone, file Android không báo loại), tự chuyển sang JPEG.

## 2.1.0 — 15/12/2026

Hướng tới khách hàng thật: người mới mở app chưa có gì, phải đưa được nhà mình vào rồi gắn đèn cho từng phòng.

### Thêm
- **Mỗi tài khoản một ngôi nhà riêng** (`homemesh-home-v2:<id tài khoản>`): sơ đồ, đèn, cảnh, tiến độ. Khách mới **bắt đầu từ nhà trống**, không thấy đèn của người khác; tài khoản demo giữ nhà mẫu 8 đèn (dữ liệu bản ≤ 2.0 tự chuyển sang demo). Xoá tài khoản xoá luôn nhà.
- **Hướng dẫn lần đầu 3 bước** thay cho sơ đồ khi nhà còn trống: (1) **Tạo sơ đồ nhà** — tải **ảnh bản vẽ**, chọn mẫu căn hộ hoặc tự vẽ; (2) **Thêm đèn cho từng phòng** — danh sách đèn quét thấy, chọn phòng, **Nháy thử**, **Thêm**; (3) thử cảnh. Có nút **Xem thử nhà mẫu**.
- **Ảnh bản vẽ làm nền** khi Sửa sơ đồ: ảnh được thu nhỏ ≤ 1600 px, nén JPEG, chỉ lưu trong máy; chỉnh **độ đậm**, đổi / bỏ ảnh (hoàn tác được). **✥ Chỉnh ảnh**: kéo để dời ảnh, kéo **cạnh hoặc góc** khung ảnh hoặc nút − / + để phóng to / thu nhỏ (giữ tỉ lệ, được ra ngoài khung), **Vừa khung** — dùng được bằng ngón tay trên điện thoại. Chỉ nhận ảnh png / jpeg / webp.
- **Đổi cỡ phòng bằng 4 cạnh và 4 góc** (trước đây chỉ có ô góc dưới phải): cạnh đối diện đứng yên, bắt lưới, dừng sát tường phòng bên; chỗ nhiều phòng chung tường thì phòng đang chạm được ưu tiên. Dải kéo dày, dễ chạm trên điện thoại.
- **Đặt tỉ lệ**: nhập chiều rộng thật của một phòng → mọi phòng tính lại mét và m².
- **Cảnh tự tạo**: **+ Tạo cảnh** (tên, biểu tượng, màu 2700–6500 K, độ sáng, cảnh tắt đèn, chọn phòng áp dụng), **sửa**, **xoá**. 6 cảnh mặc định sửa được nhưng không xoá được, có **Khôi phục mặc định**. Sao lưu / khôi phục gồm cả cảnh.
- **App Android** (Capacitor 9, cùng mã nguồn web): nút Back (đóng hộp thoại → thoát sửa sơ đồ → về Nhà → bấm 2 lần thoát), thanh trạng thái theo giao diện, rung nhẹ khi chạm, biểu tượng + màn chờ nền tối, chạy không cần mạng. `npm run android:apk` → `dist/HomeMesh-2.1.0-debug.apk`; GitHub Actions tự build APK. Hướng dẫn: `docs/ANDROID.md`.
- Module lõi `js/scenes.js`, `js/home.js`; màn hình `js/ui/scenes.js`, `js/ui/setup.js`; `tests/home_test.mjs` (15 test); E2E thêm E15–E24 (24 kịch bản, E22 giả lập app Android).

### Sửa
- Nhà chưa có đèn: Bật / tắt toàn nhà và gọi cảnh báo "Nhà chưa có đèn" thay vì gửi gói rỗng.
- Đổi mẫu nhà giữ lại ảnh bản vẽ đã tải.

## 2.0.0 — 26/11/2026

Theo góp ý sau buổi thuyết trình: ứng dụng còn "cứng", căn hộ vẽ sẵn trong code, khách hàng không đưa được nhà mình vào.

### Thêm
- **Thiết kế nhà của tôi**: chọn **mẫu nhà** (Căn hộ mẫu 4 phòng, 1 PN, 2 PN, Studio, Tự vẽ từ đầu) ngay sau lần đăng nhập đầu tiên.
- **✏️ Sửa sơ đồ**: thêm phòng theo 8 loại (khách, ngủ, bếp, làm việc, trẻ em, tắm, ban công, hành lang), kéo để dời, kéo góc để đổi cỡ (bắt lưới 0,2 m, hiện kích thước và m²), đổi tên, đổi loại, xoá; chặn phòng chồng nhau (viền đỏ); kéo đèn tới chỗ mới, đèn tự nhận phòng và gửi lệnh đổi group; **Hoàn tác / Làm lại** (Ctrl+Z / Ctrl+Y).
- Kiểu sáng gợi ý theo **loại phòng**: phòng mới thêm có ngay 3 kiểu sáng.
- Mô hình 3D và sơ đồ 2D tự dựng theo sơ đồ của khách.
- Sao lưu / khôi phục gồm cả sơ đồ nhà; file 1.x vẫn đọc được.
- `js/layout.js` (lõi, không đụng DOM) + `tests/layout_test.mjs` (18 test).
- **E2E Playwright** `tests/e2e/` (14 kịch bản khách hàng × máy tính + điện thoại), chạy trong GitHub Actions trước khi deploy.

### Sửa
- Tên phòng do người dùng gõ được lọc ký tự HTML trước khi hiển thị.
- `setRoom` bỏ qua phòng không còn trong sơ đồ (trước đây lỗi khi gọi API với mã phòng sai).

## 1.3.0 — 19/11/2026

### Thêm
- **Trang đăng nhập** `login.html`: đăng nhập, đăng ký, **quên mật khẩu** (mã 6 số hết hạn sau 10 phút, sai 5 lần phải gửi lại; chưa có máy chủ email nên mã hiện trong "hộp thư giả lập"). Có tài khoản demo `demo@homemesh.vn` / `homemesh123`.
- Mở app khi chưa đăng nhập → tự chuyển sang trang đăng nhập, xong quay lại đúng trang (giữ `?view=…`).
- **Cài đặt → Tài khoản**: đổi tên hiển thị, **đổi mật khẩu**, đăng xuất, xoá tài khoản. Nút avatar trên thanh trên cùng.
- `js/auth.js`: tài khoản lưu JSON trong localStorage (`homemesh-users-v1`), mật khẩu băm PBKDF2-SHA256 100 000 vòng + salt; phiên 12 giờ, "Ghi nhớ" 30 ngày; sai mật khẩu 5 lần khoá 5 phút.
- `tests/auth_test.mjs` (10 test), chạy cả trong GitHub Actions.

## 1.2.1 — 13/11/2026

### Gỡ bỏ
- Màn hình **Điều khiển thử** và **API Gateway** (console REST) trong Cài đặt → Kỹ thuật viên, cùng `js/testbench.js`, `js/ui/testbench.js` và phần CSS đi kèm. Kỹ thuật viên còn 2 công cụ: Mạng Mesh và Nhật ký.
- REST API mô phỏng (`js/api.js`) vẫn giữ: nút **Kiểm tra MAC & API** dùng nó, và vẫn gọi được từ DevTools qua `window.HomeMeshAPI`.
- Link cũ `?view=test` và `?view=api` tự mở Nhà của tôi.

### Thay đổi
- Không còn trang "Kỹ thuật viên": thẻ trong Cài đặt đổi tên thành **Mạng & gateway** (gateway, MAC, Kiểm tra MAC & API, mở Mạng Mesh / Nhật ký).

## 1.2.0 — 12/11/2026

Tập trung vào người dùng: ít màn hình hơn, chỉnh đèn ngay trên một trang.

### Thay đổi
- **Nhà của tôi** gộp Trang chủ và Sơ đồ nhà: sơ đồ 2D/3D bên trái, điều khiển theo phòng bên phải. Mỗi phòng có công tắc, thanh độ sáng, thanh màu, 3 **kiểu sáng chọn nhanh** riêng (Phòng khách: Đón khách / Xem TV / Thư giãn; Bếp: Nấu ăn / Bữa tối ấm / Đêm khuya…) và danh sách đèn có thanh độ sáng riêng. Bấm tên phòng trên sơ đồ để nhảy tới phòng đó.
- Thanh điều hướng còn 4 mục: Nhà của tôi, Cảnh, Thiết bị, Cài đặt. Điều khiển thử, Mạng Mesh, API Gateway, Nhật ký chuyển vào **Cài đặt → Kỹ thuật viên**, kèm cấu hình gateway, đường truyền, tham số mesh.
- Thêm **Kiểm tra gateway**: địa chỉ API, MAC, REST API, số node trong tầm TTL, độ trễ tới đèn xa nhất. Thêm trường địa chỉ MAC gateway.
- Bỏ menu "Thêm" trên điện thoại; link cũ `?view=floorplan` tự mở Nhà của tôi.

### Sửa
- Nút cam (nút chính) khi di chuột vào bị đổi nền xám, chữ trắng khó đọc.

## 1.1.0 — 12/11/2026

### Thêm
- **Sơ đồ nhà 2D có nội thất:** giường, tủ, bếp, tủ lạnh, bàn ăn, sofa, TV, bàn làm việc, giá sách, cây; sàn gỗ và gạch. Phòng tối dần khi tắt đèn, sáng lại theo độ sáng thật.
- **Mô hình 3D căn hộ** (nút 2D / 3D): mỗi đèn là một nguồn sáng thật, màu theo Kelvin, cường độ theo độ sáng tuyến tính của driver. Kéo để xoay, cuộn hoặc chụm 2 ngón để phóng to; click đèn để bật/tắt, click đúp để chỉnh màu; chế độ Ban ngày / Ban đêm. Three.js r160 để sẵn trong `js/vendor/`, chỉ tải khi mở 3D và vẫn chạy offline.

## 1.0.0 — 12/11/2026

Bản hoàn thiện để nộp và chia sẻ online.

### Thêm
- **Thiết bị:** quét đèn mới bằng radar mô phỏng (cường độ tín hiệu, firmware, kiểu OOB), thêm vào phòng có đặt tên, nháy nhận diện (Health Attention), đổi tên, chuyển phòng (Config Model Subscription Overwrite), xoá khỏi mạng (Config Node Reset); thử Bluetooth thật qua Web Bluetooth.
- **Điều khiển thử:** 8 loại lệnh, đích là một đèn / một phòng / toàn nhà, xem trước gói tin, chạy lặp tới 200 lần, đo độ trễ một chiều và khứ hồi, kết luận Đạt / Chưa đạt, 4 bài thử nhanh.
- **Cài đặt:** chủ đề theo hệ thống, tên và địa chỉ gateway, TTL, mục tiêu độ trễ, nhịp gửi slider, thời gian nháy, môi trường mô phỏng; sao lưu / khôi phục ra file; khôi phục mặc định.
- **Cài như ứng dụng (PWA):** manifest, biểu tượng, service worker chạy offline.
- Hộp hướng dẫn lần đầu; menu **Thêm** trên điện thoại cho các màn hình kỹ thuật.
- API: `POST /lights/:id/identify`, `DELETE /lights/:id`; lệnh cURL theo địa chỉ gateway trong Cài đặt.
- Deploy tự động lên GitHub Pages bằng GitHub Actions (chạy test trước).

### Sửa
- Thống kê tách **độ trễ một chiều** (so với mục tiêu 50 ms) khỏi **khứ hồi** của lệnh có Ack. Trước đây gộp chung nên stress test chỉ đạt 90 % dưới 50 ms.
- Đổi nhãn jitter thành "IPDV trung bình" cho đúng cách tính (không phải bộ lọc RFC 3550).
- Chế độ Sáng: bóng đèn và thanh màu có viền, không còn lẫn vào nền trắng; thanh điều hướng mobile theo màu chủ đề.
- Console API: nhãn phương thức và đường dẫn nằm sát nhau.
- ID đèn mới không bị trùng sau khi xoá đèn.

## 0.2.0 — 06/10/2026
Sơ đồ mặt bằng nhà, API Gateway mô phỏng, đo jitter và khứ hồi, chế độ sáng/tối.

## 0.1.0 — 02/10/2026
MVP đầu tiên: trang chủ, chi tiết đèn, cảnh, mạng mesh, nhật ký gói tin.
