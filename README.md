# HomeMesh — Smart Lighting qua BLE Mesh

**Dùng thử online:** https://do010303.github.io/smart-home-ble/ — mở trên máy tính hoặc điện thoại, không cần cài đặt.

Web app (cài được như ứng dụng điện thoại) cho hệ thống chiếu sáng thông minh:

- Đèn LED **12 W / 18 W**, nhiệt độ màu **2700 K – 6500 K**, thanh trượt hiển thị dải màu thật
- **Driver + Gateway** vào mạng nhà, toàn hệ thống chạy **BLE Mesh**
- Mục tiêu độ trễ **< 50 ms** (điều khiển local-first)

## Chức năng demo

| Màn hình | Nội dung |
| --- | --- |
| Bắt đầu (khách mới) | Nhà trống → **3 bước**, trong Sửa sơ đồ có **🧭 hướng dẫn từng bước** (tự ✓, nút làm ngay): tạo sơ đồ (tải **ảnh bản vẽ** làm nền / chọn mẫu / tự vẽ — chỉ có khung phòng, chưa có đèn) → **quét & đặt đèn lên sơ đồ** (chọn đèn rồi chạm đúng chỗ trong phòng, Nháy thử để tìm đèn thật) → thử cảnh. Có "Để sau" và "Xem thử nhà mẫu" |
| Nhiều tầng | Thẻ **Tầng 1 · Tầng 2 · ＋ Thêm tầng** trên sơ đồ: mỗi tầng một sơ đồ + ảnh bản vẽ riêng, chung một mạng đèn, cảnh, nút Bật / Tắt toàn nhà; đổi tên / xoá tầng khi Sửa sơ đồ; danh sách phòng xếp theo tầng, 3D theo tầng đang xem |
| Chia sẻ nhà | Laptop chạy `npm run server`; chủ nhà tạo **mã mời 6 số** (Thành viên / Quản lý), người trong nhà vào bằng app; thay đổi hiện ngay trên mọi máy; đổi quyền, gỡ người, rời nhà, dừng chia sẻ |
| Đèn mất kết nối | Đèn không phản hồi (khi gửi lệnh hoặc tự kiểm tra 10 giây / lần) → **thanh cảnh báo** trên Nhà, đèn tô đỏ; người dùng chọn **Kiểm tra lại**, **Quét để thêm lại** (đèn bị reset về đúng chỗ cũ) hoặc **Gỡ đèn** hỏng. Demo bằng **Giả lập sự cố** (mất điện / bị reset / hỏng) trong Mạng & gateway |
| Nhà của tôi | **Tự thiết kế nhà**: chọn mẫu (1 PN, 2 PN, Studio, tự vẽ) hoặc vẽ đè lên ảnh bản vẽ (phóng to ảnh bao nhiêu thì phòng kéo theo tới đó), rồi **✏️ Sửa sơ đồ** — thêm / kéo / đổi cỡ / đổi tên / xoá phòng, kéo đèn tới chỗ mới, hoàn tác. Sơ đồ căn hộ 2D có nội thất hoặc **mô hình 3D** xoay được (mỗi đèn chiếu sáng thật theo màu và độ sáng), bấm đèn để bật/tắt; bên cạnh là **điều khiển theo phòng**: công tắc, độ sáng, màu, 3 kiểu sáng chọn nhanh riêng từng phòng (Đón khách, Bữa tối ấm, Ngủ ngon, Tập trung…), từng đèn trong phòng; trong **✏️ Sửa sơ đồ**: **phóng to khung nhìn** (+ / − / ⤢, Ctrl + cuộn, chụm 2 ngón), **📡 Quét & thêm đèn**, chạm đèn để đổi tên / **đổi phòng** / gỡ, **⧉ nhân bản phòng**, nút 🗑 xoá ngay trên sơ đồ |
| Thiết bị | Nút **Quét & thêm đèn trên sơ đồ**, danh sách đèn trong mạng (**nháy nhận diện**, **đổi tên / chuyển phòng / xoá**, đèn mất kết nối được đánh dấu), thử **Web Bluetooth** thật |
| Chi tiết đèn | Slider gradient 2700–6500 K, preset, PWM kênh ấm/lạnh, công suất, gói tin hex, nháy nhận diện |
| Cảnh | 6 cảnh mặc định (sửa được, khôi phục được) + **cảnh tự tạo**: tên, biểu tượng, màu, độ sáng, chọn phòng; gọi cho toàn nhà hoặc từng phòng (Scene Recall) |
| Cài đặt → Mạng & gateway | Gateway (IP, cổng, MAC), đường truyền, TTL, **kiểm tra gateway** (API, MAC, node, độ trễ) và 2 công cụ đo bên dưới; REST API mô phỏng gọi được từ DevTools qua `window.HomeMeshAPI` |
| ↳ Mạng Mesh | Sơ đồ topology có hiệu ứng lan gói, độ trễ **một chiều** (so với mục tiêu) tách riêng với **khứ hồi** (lệnh có Ack), jitter, stress test, ping, mô phỏng mất gateway |
| ↳ Nhật ký | Access message thật (opcode, payload little-endian, segment, TTL), xuất JSON |
| Đăng nhập | Trang `login.html`: đăng nhập, đăng ký, quên mật khẩu (mã 6 số qua hộp thư giả lập); tài khoản demo `demo@homemesh.vn` / `homemesh123` |
| Cài đặt → Tài khoản | Đổi tên, **đổi mật khẩu**, đăng xuất, xoá tài khoản |
| Cài đặt | Chủ đề Sáng / Tối / theo hệ thống; sao lưu / khôi phục ra file; khôi phục mặc định; cài làm ứng dụng; sao chép link chia sẻ |

Có 3 đường truyền để so sánh: **LAN** (gateway), **BLE** (GATT Proxy), **Cloud**.

## Hướng dẫn nhanh

Trong app luôn có nút **❓ Hướng dẫn** ở thanh trên cùng.

1. Mở link dùng thử. **Đăng ký tài khoản mới** để đi luồng khách mới (nhà trống → sơ đồ → thêm đèn), hoặc đăng nhập demo để có sẵn nhà mẫu 8 đèn.
2. **Nhà của tôi** → ở thẻ Phòng khách bấm **Đón khách**, rồi kéo thanh **Màu ánh sáng** để thấy đèn đổi từ vàng ấm sang trắng.
3. Bấm **3D** trên sơ đồ → kéo để xoay căn hộ, bấm một đèn trên trần để bật/tắt.
4. **✏️ Sửa sơ đồ** → **📡 Quét & thêm đèn** → **Đặt lên sơ đồ** → chạm đúng chỗ đèn trong phòng. Thêm tầng: **＋ Thêm tầng** phía trên sơ đồ.
5. **Cài đặt → Mạng & gateway** → bấm **Kiểm tra MAC & API** → xem độ trễ tới đèn xa nhất có dưới 50 ms không; đổi TTL xuống 2 để thấy các đèn ở xa 3 hop bị cảnh báo vượt tầm.

Dữ liệu (sơ đồ các tầng, ảnh bản vẽ, đèn, cảnh) lưu trong trình duyệt, **riêng cho từng tài khoản** — tài khoản mới không thấy nhà của người khác.

### Chia sẻ nhà cho người trong nhà (laptop làm server)

1. Trên laptop: `npm run server` → in ra địa chỉ, ví dụ `http://192.168.1.5:8080`. Server vừa phục vụ web, vừa lưu nhà chia sẻ (`server/data/houses.json`), vừa báo thay đổi tức thì.
2. **Chủ nhà** mở **http://localhost:8080** trên laptop (không mở bản GitHub Pages: trình duyệt chặn trang https gọi server http) → **Cài đặt → Chia sẻ nhà → Chia sẻ nhà của tôi** → chọn quyền → **Tạo mã mời** (6 số, dùng 1 lần, 15 phút).
3. **Người trong nhà** mở **app Android** (điện thoại cùng Wi-Fi) → Cài đặt → Chia sẻ nhà → nhập địa chỉ server + mã mời → **Tham gia nhà**.
4. Quyền: **Thành viên** chỉ bật / tắt, chỉnh độ sáng, màu, gọi cảnh; **Quản lý** sửa được sơ đồ, đèn, cảnh. Chủ nhà đổi quyền, gỡ người, dừng chia sẻ. Ai đổi đèn thì máy kia thấy ngay; nhà riêng của khách vẫn giữ trên máy.

### App Android (file APK)

Cùng mã nguồn web, đóng gói bằng Capacitor: `npm run android:apk` → `dist/HomeMesh-<phiên bản>-debug.apk`, hoặc tải APK ở mục **Artifacts** của GitHub Actions. Hướng dẫn cài môi trường, build, cài lên điện thoại: [docs/ANDROID.md](docs/ANDROID.md).

### Cài như ứng dụng điện thoại (PWA, không cần APK)

- **Android (Chrome):** mở link → menu ⋮ → **Cài đặt ứng dụng** / **Thêm vào màn hình chính**. Hoặc vào **Cài đặt → Cài làm ứng dụng**.
- **iPhone (Safari):** mở link → nút Chia sẻ → **Thêm vào MH chính**.

Sau khi cài, app mở toàn màn hình và vẫn chạy khi mất mạng.

> Tầng BLE Mesh được **mô phỏng** (chưa cần phần cứng). Gói tin được mã hoá đúng đặc tả SIG Mesh Model; độ trễ và Jitter lấy từ mô hình trong `js/mesh.js`, cần đo lại trên phần cứng thật.

## Cấu trúc

```text
smart-home-ble/
├── index.html
├── login.html        # đăng nhập, đăng ký, quên mật khẩu
├── css/style.css
├── js/
│   ├── app.js        # state, điều hướng, điều khiển đèn, các màn hình gốc
│   ├── api.js        # REST API Gateway mô phỏng + window.HomeMeshAPI
│   ├── auth.js       # tài khoản: băm mật khẩu, phiên, mã khôi phục
│   ├── layout.js     # sơ đồ nhà: mẫu, kiểm tra hợp lệ, kéo / đổi cỡ, hoàn tác, ảnh bản vẽ, vùng vẽ nới theo ảnh
│   ├── scenes.js     # cảnh mặc định + cảnh tự tạo: tạo / sửa / xoá / khôi phục
│   ├── home.js       # nhà riêng của từng tài khoản, nhà trống / nhà mẫu
│   ├── cct.js        # màu & driver (Kelvin → RGB, trộn PWM, công suất)
│   ├── mesh.js       # gói tin BLE Mesh, mô hình độ trễ một chiều / khứ hồi, jitter
│   ├── data.js       # phòng, đèn, toạ độ mặt bằng, cảnh, thiết bị quét được
│   ├── scanner.js    # lịch quét mô phỏng, cường độ tín hiệu, Web Bluetooth
│   ├── health.js     # đèn mất kết nối: kiểm tra định kỳ, sự cố giả lập, quét thấy lại đèn bị reset
│   ├── levels.js     # nhà nhiều tầng: thêm / đổi tên / xoá tầng, mã phòng & group không trùng giữa các tầng
│   ├── share.js      # chia sẻ nhà: quyền theo vai trò, gọi API server, đèn vừa đổi
│   ├── settings.js   # cài đặt mặc định, kiểm tra hợp lệ, sao lưu / khôi phục
│   ├── vendor/three.module.min.js  # Three.js r160 (MIT) cho mô hình 3D
│   └── ui/
│       ├── furniture2d.js # nội thất & sàn trên sơ đồ 2D
│       ├── floorplan3d.js # mô hình 3D căn hộ, đèn chiếu sáng thật
│       ├── devices.js    # màn hình Thiết bị
│       ├── settings.js   # màn hình Cài đặt
│       ├── account.js    # thẻ Tài khoản, đổi mật khẩu, đăng xuất
│       ├── scenes.js     # màn hình Cảnh + hộp tạo / sửa cảnh
│       ├── setup.js      # hướng dẫn khách mới: sơ đồ → quét & đặt đèn
│       ├── scanpanel.js  # Quét & thêm đèn ngay trong Sửa sơ đồ (chọn đèn → chạm chỗ đặt)
│       ├── share.js      # thẻ Chia sẻ nhà + đồng bộ (gửi lên server, nhận sự kiện / hỏi định kỳ)
│       ├── guide.js      # hướng dẫn tạo sơ đồ từng bước cho người mới
│       ├── help.js       # nút ❓ Hướng dẫn (thanh trên cùng) + trung tâm hướng dẫn
│       ├── native.js     # chỉ trong app Android: nút Back, thanh trạng thái, rung
│       └── login.js      # script của login.html
├── server/           # npm run server: server chia sẻ nhà (server.mjs HTTP + SSE, store.mjs dữ liệu & quyền)
├── assets/           # biểu tượng ứng dụng
├── manifest.webmanifest  # khai báo PWA (cài như app)
├── sw.js             # service worker: dùng offline
├── capacitor.config.json  # cấu hình app Android
├── android/          # project Android (Capacitor) — build ra APK
├── scripts/          # build-web.mjs (chép web → www/), copy-apk.mjs
├── .github/workflows/deploy.yml  # chạy test rồi đưa lên GitHub Pages
├── docs/
│   ├── ARCHITECTURE.md   # kiến trúc, stack, ngân sách độ trễ
│   ├── FLOWS.md          # luồng hoạt động (sequence diagram)
│   ├── BLE_MESH_SPEC.md  # địa chỉ, model, opcode, driver PWM
│   ├── UI_UX.md          # màn hình, nguyên tắc, design tokens
│   ├── ANDROID.md        # build & cài app Android
│   └── TEST_CASES.md
└── tests/
    ├── model_test.mjs
    ├── auth_test.mjs
    ├── layout_test.mjs
    ├── home_test.mjs
    └── e2e/customer.spec.mjs   # Playwright, kịch bản khách hàng
```

## Chạy local

Không cần cài package, không cần build. Chỉ cần một web server tĩnh, vì trình duyệt không tải được ES module khi mở `index.html` trực tiếp bằng `file://`.

### 1. Lấy code

```bash
git clone https://github.com/do010303/smart-home-ble.git
cd smart-home-ble
```

### 2. Chạy web server (chọn 1 cách)

**Python 3** (có sẵn trên Linux/macOS):

```bash
python3 -m http.server 8080
```

Trên Windows dùng `python -m http.server 8080`.

**Node.js:**

```bash
npx serve -l 8080
```

**VS Code:** cài extension *Live Server* → chuột phải `index.html` → **Open with Live Server**.

### 3. Mở trình duyệt

Vào `http://localhost:8080` (Chrome, Edge hoặc Firefox bản mới).

- Xem giao diện app mobile: mở DevTools (`F12`) → bật chế độ thiết bị (`Ctrl+Shift+M`) → chọn chiều rộng dưới 760 px.
- Xem trên điện thoại thật cùng Wi-Fi: mở `http://<IP máy tính>:8080`.
- Dừng server: `Ctrl+C` trong terminal.

### Lỗi thường gặp

| Hiện tượng | Nguyên nhân và cách xử lý |
| --- | --- |
| Trang trắng, Console báo lỗi CORS / module | Đang mở bằng `file://`. Chạy qua web server như bước 2. |
| `Address already in use` | Cổng 8080 đang bị chiếm. Đổi cổng khác, ví dụ `python3 -m http.server 5500`. |
| Trạng thái đèn cũ còn lưu lại | Demo lưu vào `localStorage`. Xoá bằng DevTools → Application → Local Storage → Clear. |

## Test

Cần Node.js 18 trở lên.

```bash
npm test               # 80 unit test
npm install && npx playwright test   # 37 kịch bản E2E × máy tính + điện thoại
```

30 + 10 + 18 + 18 + 4 unit test. Server chia sẻ: mã mời 1 lần / hết hạn, quyền thành viên / quản lý / chủ nhà, gỡ người, chống dò mã, chạy server thật qua HTTP + sự kiện. Cảnh & nhà riêng: luôn đủ 6 cảnh mặc định, tạo / sửa / xoá / khôi phục, cảnh theo phòng, khách mới nhà trống, ảnh bản vẽ chỉ nhận ảnh hợp lệ, phòng kéo ra theo ảnh phóng to, nhân bản phòng, đèn mất kết nối, nhà nhiều tầng. Tài khoản: email/mật khẩu hợp lệ, không lưu mật khẩu thô, phiên hết hạn, khoá sau 5 lần sai, quên mật khẩu bằng mã, đổi mật khẩu, xoá tài khoản. Còn lại: màu & PWM, mã hoá gói tin (gồm Health Attention, Node Reset, Subscription Overwrite), độ trễ một chiều / khứ hồi, quét thiết bị, cài đặt và sao lưu, API, vị trí nội thất, kiểu sáng theo phòng, MAC gateway.

Test thủ công: `docs/TEST_CASES.md`.

## Deploy (GitHub Pages)

Mỗi lần push lên `main`, GitHub Actions ([deploy.yml](.github/workflows/deploy.yml)) chạy unit test; test đạt thì đẩy bản mới sang nhánh `gh-pages` và trang online tự cập nhật sau khoảng 1 phút.

Thiết lập một lần (nếu link còn báo 404): repo → **Settings → Pages** → Source **Deploy from a branch** → Branch **`gh-pages`** / **`/ (root)`** → **Save**.

Khi phát hành bản mới có đổi file, tăng `CACHE` trong `sw.js` để máy đã cài app nhận bản mới ngay.

## Lộ trình sau MVP

1. **Phần cứng mẫu:** 1 gateway (ESP32-S3 + nRF52840) + 3–5 driver nRF52832, đo độ trễ thật.
2. Thay `transmit()` trong `js/app.js` bằng WebSocket tới gateway.
3. App Flutter + Nordic nRF Mesh Library (provisioning, GATT proxy).
4. Backend NestJS + MQTT cho điều khiển từ xa, lịch hẹn giờ.
5. Mesh DFU cập nhật firmware đèn.
