# App Android HomeMesh

App Android dùng **chung mã nguồn với web** (HTML, CSS, JavaScript trong `index.html`, `css/`, `js/`). [Capacitor](https://capacitorjs.com) đóng gói các file đó vào một app Android thật: bên trong là một WebView chạy đúng trang web, cộng thêm vài chức năng của điện thoại.

```text
index.html, css/, js/ ──(npm run build:web)──► www/ ──(cap sync)──► android/app/src/main/assets/public/
                                                                         │
                                                         Gradle build ◄──┘──► dist/HomeMesh-2.1.1-debug.apk
```

| Khác với bản web | Làm ở đâu |
|---|---|
| Nút **Back** của Android: đóng hộp thoại → thoát Sửa sơ đồ → về tab Nhà → bấm 2 lần để thoát | `js/ui/native.js` (plugin `@capacitor/app`) |
| **Thanh trạng thái** đổi màu theo giao diện sáng / tối | `js/ui/native.js` (plugin `@capacitor/status-bar`) |
| **Rung nhẹ** khi bật / tắt đèn, chọn cảnh, thêm đèn | `js/ui/native.js` (plugin `@capacitor/haptics`) |
| Mở được khi **không có mạng** (file nằm sẵn trong APK, không cần service worker) | `scripts/build-web.mjs` |
| Biểu tượng app, màn chờ nền tối | `android/app/src/main/res/` |

Phần Bluetooth / BLE Mesh vẫn **mô phỏng** như bản web. Trên trình duyệt, `js/ui/native.js` không làm gì cả, nên web và app dùng chung một mã nguồn.

## 1. Cài đặt một lần

| Cần | Phiên bản | Ghi chú |
|---|---|---|
| Node.js | ≥ 24 | Capacitor 9 yêu cầu |
| JDK | 21 | ví dụ Temurin 21: <https://adoptium.net> |
| Android SDK | platform 37, build-tools 37, platform-tools | cài qua Android Studio, hoặc bộ "Command line tools only" |

**Cách nhanh trên Linux, không cần quyền admin**:

```bash
# JDK 21
mkdir -p ~/.local/jdk && cd ~/.local/jdk
curl -L -o jdk.tar.gz "https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse"
tar xzf jdk.tar.gz && rm jdk.tar.gz

# Android command line tools (link mới nhất ở trang developer.android.com/studio, mục "Command line tools only")
mkdir -p ~/Android/Sdk/cmdline-tools && cd ~/Android/Sdk/cmdline-tools
curl -L -o clt.zip https://dl.google.com/android/repository/commandlinetools-linux-<số-phiên-bản>_latest.zip
unzip clt.zip && mv cmdline-tools latest && rm clt.zip

# Biến môi trường (thêm vào ~/.bashrc để lần sau khỏi gõ lại)
export JAVA_HOME=$(ls -d ~/.local/jdk/jdk-21*)
export ANDROID_HOME=~/Android/Sdk
export PATH=$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$PATH

# Đồng ý giấy phép rồi cài các gói SDK (~500 MB)
yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager "platform-tools" "platforms;android-37.0" "build-tools;37.0.0"
```

**Windows / macOS:** cài [Android Studio](https://developer.android.com/studio) (có sẵn JDK và SDK), rồi mở *SDK Manager* và cài **Android 17 (API 37)**.

## 2. Build file APK

```bash
cd smart-home-ble
npm install            # lần đầu
npm run android:apk    # chép web → đồng bộ Capacitor → Gradle build
```

Lần đầu build mất khoảng 5–7 phút vì Gradle tải thư viện (khoảng 1,3 GB, lưu ở `~/.gradle`); các lần sau chỉ mất vài giây. Kết quả nằm ở:

```text
dist/HomeMesh-2.1.1-debug.apk   (~5,5 MB)
```

Nếu báo `SDK location not found`: tạo file `android/local.properties` với một dòng `sdk.dir=/home/<tên>/Android/Sdk`.

**Không cần máy:** mỗi lần push lên `main`, GitHub Actions (job `android-apk`) tự build APK. Vào tab **Actions** → lần chạy mới nhất → mục **Artifacts** → tải `HomeMesh-apk`.

## 3. Cài lên điện thoại

**Cách 1: gửi file (dễ nhất)**
1. Gửi file `HomeMesh-2.1.1-debug.apk` sang điện thoại (Zalo, Google Drive, cáp USB…).
2. Mở file trên điện thoại. Android hỏi **"Cho phép cài ứng dụng không rõ nguồn gốc"** → bấm **Cài đặt** → bật cho ứng dụng vừa dùng để mở file.
3. Bấm **Cài đặt**. Mở app **HomeMesh** trên màn hình chính.

**Cách 2: cáp USB + adb (cho người làm code)**
1. Trên điện thoại: *Cài đặt → Thông tin điện thoại* → bấm 7 lần vào **Số hiệu bản tạo** để bật *Tùy chọn nhà phát triển* → bật **Gỡ lỗi USB**.
2. Cắm cáp, chọn **Cho phép** khi điện thoại hỏi.
3. Chạy:
   ```bash
   adb devices                                   # phải thấy máy, trạng thái "device"
   adb install -r dist/HomeMesh-2.1.1-debug.apk  # -r: cài đè bản cũ, giữ dữ liệu
   ```
4. Xem lỗi JavaScript trong app: mở Chrome trên máy tính → `chrome://inspect` → chọn WebView của HomeMesh.

Yêu cầu điện thoại: **Android 8.0 (API 26) trở lên**.

## 4. Sửa code rồi cập nhật app

1. Sửa `index.html`, `css/`, `js/` như bình thường; thử trên trình duyệt trước (`python3 -m http.server 8080`).
2. `npm test && npx playwright test`.
3. `npm run android:apk` → cài lại APK.

Kịch bản **E22** (`tests/e2e/customer.spec.mjs`) giả lập Capacitor trong trình duyệt để kiểm nút Back, thanh trạng thái và rung mà không cần điện thoại.

## 5. Checklist thử trên máy thật

| # | Thử | Mong đợi |
|---|---|---|
| A1 | Mở app lần đầu | Màn chờ nền tối có biểu tượng đèn, rồi tới trang đăng nhập |
| A2 | Đăng ký tài khoản mới | Thẻ "Bắt đầu trong 3 bước", không có đèn của người khác |
| A3 | Tạo sơ đồ → **Tải ảnh bản vẽ** | Mở được Máy ảnh / Thư viện; ảnh hiện mờ dưới sơ đồ |
| A4 | Thêm đèn cho từng phòng → Xong | Đèn hiện đúng phòng; điện thoại rung nhẹ khi bấm **Thêm** |
| A5 | Bấm **Back** khi đang mở hộp thoại / đang sửa sơ đồ / ở tab Cảnh | Lần lượt: đóng hộp thoại → thoát sửa → về tab Nhà |
| A6 | Bấm **Back** 2 lần ở tab Nhà | Lần 1 nhắc "Bấm Back lần nữa để thoát", lần 2 thoát app |
| A7 | Đổi giao diện Sáng / Tối | Thanh trạng thái đổi màu theo |
| A8 | Bật chế độ máy bay, mở lại app | App vẫn mở và điều khiển được (dữ liệu trong máy) |
| A9 | Xoay ngang màn hình | Giao diện không tràn, thanh dưới vẫn bấm được |
| A10 | Tắt app hẳn rồi mở lại | Vẫn đăng nhập (nếu chọn Ghi nhớ), nhà và cảnh còn nguyên |
| A11 | Laptop chạy `npm run server`, chủ nhà tạo mã mời; điện thoại (cùng Wi-Fi) → Cài đặt → Chia sẻ nhà → nhập địa chỉ laptop + mã → Tham gia nhà | Vào "Nhà của …"; bật đèn trên điện thoại thì laptop thấy ngay (≤ 2 giây) và ngược lại |
| A12 | Không vào được ở A11 | Kiểm tra: cùng Wi-Fi, gõ đúng IP laptop + cổng 8080, tường lửa laptop cho phép cổng 8080 (Ubuntu: `sudo ufw allow 8080`) |

App gọi server bằng **CapacitorHttp** (native, `capacitor.config.json`) và cho phép http trong mạng nội bộ (`android:usesCleartextTraffic`), nên không bị chặn như trình duyệt; vì vậy người trong nhà nên dùng **app**, không mở web bằng IP laptop trên trình duyệt điện thoại (trang http qua IP không đăng nhập được vì thiếu mã hoá của trình duyệt).

## 6. Bản phát hành (khi cần đưa lên Google Play)

APK debug ở trên chỉ dùng để thử và demo. Muốn đưa lên Google Play cần:
- tài khoản Google Play Console (phí 25 USD một lần);
- khoá ký riêng (`keytool -genkey …`), giữ bí mật, **không commit**;
- build bản release dạng AAB: `cd android && ./gradlew bundleRelease`;
- tăng `versionCode` trong `android/app/build.gradle` mỗi lần phát hành.
