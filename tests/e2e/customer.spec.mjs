import { DEMO, PLAN_PNG, dragAny, dragOnMap, expect, loginDemo, mapPoint, registerUser, roomBounds, roomNames, test } from './fixtures.mjs';

// Kịch bản E2E theo góc nhìn khách hàng (mã E01–E14 khớp docs/TEST_CASES.md).

test('E01 Chưa đăng nhập → chuyển sang trang đăng nhập, xong quay lại đúng trang', async ({ page }) => {
  await page.goto('index.html?view=devices&nowelcome');
  await expect(page).toHaveURL(/login\.html\?next=/);
  await page.getByRole('button', { name: 'Điền sẵn' }).click();
  await page.locator('#pane-login').getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/view=devices/);
  await expect(page.locator('#view-title')).toHaveText('Thiết bị');
});

test('E02 Khách mới: nhà trống → chọn mẫu Studio → chỉnh → thêm đèn cho từng phòng → vào nhà', async ({ page }) => {
  await registerUser(page);
  await expect(page.locator('#onboarding')).toBeVisible();          // nhà trống: thẻ hướng dẫn 3 bước
  await expect(page.locator('#welcome-dialog')).toBeHidden();
  await expect(page.locator('#account-avatar')).toHaveText('KM');
  await page.getByRole('button', { name: 'Tạo sơ đồ nhà' }).click();
  await page.getByRole('button', { name: /Chọn mẫu căn hộ/ }).click();
  await page.locator('[data-template="studio"]').click();
  await expect(page.locator('#fp-editor')).toBeVisible();          // mẫu mở thẳng chế độ sửa để chỉnh
  await expect.poll(() => roomNames(page)).toEqual(['Không gian chính', 'Phòng tắm', 'Bếp']);
  await page.locator('#fp-done').click();

  const dlg = page.locator('#lights-dialog');                       // bước 2: thêm đèn cho từng phòng
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('#setup-lights > li')).toHaveCount(6);
  await expect(dlg.getByRole('button', { name: 'Để sau, vào nhà' })).toBeVisible();
  const first = dlg.locator('#setup-lights > li').nth(0);
  await first.locator('select').selectOption('kitchen');
  await first.getByRole('button', { name: 'Thêm', exact: true }).click();
  await expect(first).toContainText('Đã thêm vào Bếp');
  await dlg.locator('#setup-lights > li').nth(1).getByRole('button', { name: 'Thêm', exact: true }).click();
  await dlg.getByRole('button', { name: 'Xong · vào nhà (2 đèn)' }).click();

  await expect(page.locator('#onboarding')).toBeHidden();
  await expect(page.locator('#rooms .light-row')).toHaveCount(2);
  await expect(page.locator('#rooms .room-card[data-room="kitchen"] .light-row')).toHaveCount(1);
  await page.reload();                                               // tải lại: vẫn là nhà của khách, không quay lại bước đầu
  await expect(page.locator('#onboarding')).toBeHidden();
  await expect(page.locator('#rooms .light-row')).toHaveCount(2);
});

test('E03 Tự vẽ từ đầu: thêm phòng, đổi tên, xoá rồi hoàn tác', async ({ page }) => {
  await loginDemo(page);
  await page.locator('#fp-templates').evaluate((b) => b.click());  // mở hộp mẫu từ thanh công cụ
  await page.locator('[data-template="blank"]').click();
  await page.locator('#confirm-ok').click();               // nhà mẫu có 8 đèn → xác nhận gỡ đèn
  await expect(page.locator('#fp-editor')).toBeVisible();  // mẫu trống tự mở chế độ sửa
  await expect.poll(() => roomNames(page)).toEqual(['Phòng khách']);

  await page.locator('#fp-add-type').selectOption('bedroom');
  await page.getByRole('button', { name: '+ Thêm phòng' }).click();
  await expect.poll(() => roomNames(page)).toEqual(['Phòng khách', 'Phòng ngủ']);
  await expect(page.locator('#fp-room-form')).toBeVisible();

  await page.locator('#fp-room-name').fill('Phòng bé Na');
  await page.locator('#fp-room-name').press('Enter');
  await page.locator('#fp-room-name').blur();
  await expect.poll(() => roomNames(page)).toContain('Phòng bé Na');

  await page.getByRole('button', { name: 'Xoá phòng' }).click();
  await page.locator('#confirm-ok').click();
  await expect.poll(() => roomNames(page)).toEqual(['Phòng khách']);
  await page.getByRole('button', { name: 'Hoàn tác' }).click();
  await expect.poll(() => roomNames(page)).toContain('Phòng bé Na');
});

test('E04 Kéo phòng đè lên phòng khác bị chặn (viền đỏ), thả ra phòng không đổi', async ({ page, isMobile }) => {
  test.skip(isMobile, 'kéo chuột: kiểm trên máy tính');
  await loginDemo(page);
  await page.getByRole('button', { name: '✏️ Sửa sơ đồ' }).click();
  const before = await page.locator('[data-ed-room="bedroom"] .ed-room-rect').getAttribute('y');
  const a = await mapPoint(page, 30, 30);
  const b = await mapPoint(page, 30, 75);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 10 });
  await expect(page.locator('#floorplan-svg')).toHaveClass(/ed-blocked/);
  await page.mouse.up();
  await expect(page.locator('[data-ed-room="bedroom"] .ed-room-rect')).toHaveAttribute('y', before);
});

test('E05 Đổi cỡ phòng bằng ô ở góc, không hiện diện tích', async ({ page, isMobile }) => {
  test.skip(isMobile, 'kéo chuột: kiểm trên máy tính');
  await loginDemo(page);
  await page.getByRole('button', { name: '✏️ Sửa sơ đồ' }).click();
  await dragOnMap(page, { x: 47.6, y: 49.6 }, { x: 37.6, y: 39.6 });  // ô góc dưới phải của phòng ngủ (4..48, 4..50)
  expect(await roomBounds(page, 'bedroom')).toEqual({ x: 4, y: 4, w: 34, h: 36 });
  await expect(page.locator('#fp-room-size')).toHaveText('2 đèn');
  await expect(page.locator('#floorplan-svg')).not.toContainText('m²');
});

test('E06 Kéo đèn sang phòng khác → đèn đổi phòng, có thông báo', async ({ page, isMobile }) => {
  test.skip(isMobile, 'kéo chuột: kiểm trên máy tính');
  await loginDemo(page);
  await page.getByRole('button', { name: '✏️ Sửa sơ đồ' }).click();
  await dragOnMap(page, { x: 26, y: 70 }, { x: 30, y: 30 });  // L1 phòng khách → phòng ngủ
  await expect(page.locator('#toast')).toContainText('sang Phòng ngủ');
  await expect(page.locator('#rooms .room-card[data-room="bedroom"] .room-lights summary')).toHaveText('3 đèn trong phòng');
});

test('E07 Bật/tắt, kiểu sáng; tải lại trang vẫn giữ trạng thái và sơ đồ', async ({ page }) => {
  await loginDemo(page);
  const living = page.locator('#rooms .room-card[data-room="living"]');
  await living.getByRole('button', { name: /Xem TV/ }).click();
  await expect(page.locator('#toast')).toContainText('Xem TV');
  await page.getByRole('button', { name: 'Tắt toàn nhà' }).click();
  await expect(page.locator('#summary')).toContainText('0/8');
  await page.reload();
  await expect(page.locator('#summary')).toContainText('0/8');
  await expect.poll(() => roomNames(page)).toEqual(['Phòng khách', 'Phòng ngủ', 'Bếp & Bàn ăn', 'Phòng làm việc']);
});

test('E08 Xem 3D: dựng mô hình hoặc báo quay về 2D nếu máy không có WebGL', async ({ page }) => {
  await loginDemo(page);
  await page.locator('#fp-mode [data-mode="3d"]').click();
  await expect(async () => {
    const ok = await page.locator('.fp3d-room').count() > 0;
    const fallback = await page.locator('#fp-mode [data-mode="2d"]').getAttribute('aria-checked') === 'true';
    expect(ok || fallback).toBeTruthy();
  }).toPass({ timeout: 15_000 });
});

test('E09 Giao diện không tràn ngang: đăng nhập, nhà, sửa sơ đồ, cài đặt', async ({ page }) => {
  const noOverflow = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy();
  await page.goto('login.html');
  await noOverflow();
  await loginDemo(page);
  await noOverflow();
  await page.getByRole('button', { name: '✏️ Sửa sơ đồ' }).click();
  await noOverflow();
  await page.goto('index.html?view=settings&nowelcome');
  await noOverflow();
});

test('E10 Sao lưu ra file có cả sơ đồ nhà', async ({ page }) => {
  await loginDemo(page, 'index.html?view=settings&nowelcome');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Sao lưu ra file' }).click();
  const file = await download;
  const data = JSON.parse(await (await file.createReadStream()).toArray().then((c) => Buffer.concat(c).toString()));
  expect(data.format).toBe('homemesh-backup');
  expect(data.layout.rooms).toHaveLength(4);
  expect(data.lights).toHaveLength(8);
});

test('E11 Tên phòng chứa mã HTML chỉ hiện như chữ, không chạy', async ({ page }) => {
  await loginDemo(page);
  await page.getByRole('button', { name: '✏️ Sửa sơ đồ' }).click();
  await page.locator('[data-ed-room="office"] .ed-room-rect').click({ position: { x: 20, y: 60 } });
  await page.locator('#fp-room-name').fill('<img src=x onerror=alert(1)>');
  await page.locator('#fp-room-name').blur();
  await expect(page.locator('#rooms .room-card[data-room="office"] h3')).toHaveText('img src=x onerror=alert(1)');
  await expect(page.locator('#rooms img')).toHaveCount(0);
});

test('E12 Quên mật khẩu: nhận mã, đặt mật khẩu mới, vào được app', async ({ page }) => {
  await page.goto('login.html#forgot');
  await page.locator('#pane-forgot [name=email]').fill(DEMO.email);
  await page.getByRole('button', { name: 'Gửi mã' }).click();
  const code = await page.locator('#mail-code').textContent();
  expect(code).toMatch(/^\d{6}$/);
  const f = page.locator('#pane-reset');
  await f.locator('[name=code]').fill(code);
  await f.locator('[name=password]').fill('MatKhauMoi2026');
  await f.locator('[name=confirm]').fill('MatKhauMoi2026');
  await f.getByRole('button', { name: 'Đặt lại và đăng nhập' }).click();
  await expect(page).toHaveURL(/index\.html/);
});

test('E13 Đăng xuất → về trang đăng nhập, mở lại app vẫn bị chặn', async ({ page }) => {
  await loginDemo(page, 'index.html?view=settings&nowelcome');
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await page.locator('#confirm-ok').click();
  await expect(page).toHaveURL(/login\.html\?loggedout/);
  await expect(page.locator('#pane-login .form-alert')).toHaveText('Bạn đã đăng xuất.');
  await page.goto('index.html');
  await expect(page).toHaveURL(/login\.html/);
});

test('E14 Dữ liệu nhà hỏng trong trình duyệt → app vẫn mở với căn hộ mẫu', async ({ page }) => {
  await loginDemo(page);
  const demoRooms = ['Phòng khách', 'Phòng ngủ', 'Bếp & Bàn ăn', 'Phòng làm việc'];
  await page.evaluate(() => localStorage.setItem('homemesh-home-v2:demo', '{"rooms":"hỏng'));  // JSON hỏng
  await page.reload();
  await expect.poll(() => roomNames(page)).toEqual(demoRooms);
  await page.evaluate(() => localStorage.setItem('homemesh-home-v2:demo', JSON.stringify({ format: 'homemesh-home', setup: 'done', layout: { rooms: 'hỏng' }, lights: 'x', scenes: 7 })));
  await page.reload();
  await expect.poll(() => roomNames(page)).toEqual(demoRooms);
  await page.locator('.nav-item[data-view="scenes"]').click();
  await expect(page.locator('#scene-grid .scene')).toHaveCount(6);  // cảnh hỏng → vẫn đủ 6 cảnh mặc định
});

test('E15 Tải ảnh bản vẽ làm nền, chỉnh độ đậm, bỏ ảnh / hoàn tác; ảnh được lưu', async ({ page, isMobile }) => {
  await registerUser(page);
  await page.getByRole('button', { name: 'Tạo sơ đồ nhà' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Tải ảnh bản vẽ nhà/ }).click();
  await (await chooser).setFiles({ name: 'ban-ve.png', mimeType: 'image/png', buffer: PLAN_PNG });
  await expect(page.locator('#fp-editor')).toBeVisible();
  await expect(page.locator('#floorplan-svg .fp-plan-image')).toHaveCount(1);
  await expect(page.locator('#fp-bg-tools')).toBeVisible();
  await page.locator('#fp-bg-opacity').fill('80');
  await expect(page.locator('#floorplan-svg .fp-plan-image')).toHaveAttribute('opacity', '0.8');

  await page.getByRole('button', { name: 'Bỏ ảnh' }).click();
  await expect(page.locator('#floorplan-svg .fp-plan-image')).toHaveCount(0);
  await page.locator('#fp-undo').click();
  await expect(page.locator('#floorplan-svg .fp-plan-image')).toHaveCount(1);

  await page.locator('#floorplan-svg').scrollIntoViewIfNeeded();
  const p = await mapPoint(page, 45, 40);                            // bấm (chạm) vào phòng duy nhất để chọn
  if (isMobile) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
  await expect(page.locator('#fp-room-form')).toBeVisible();
  await expect(page.locator('#fp-room-size')).toHaveText('0 đèn');
  await page.locator('#fp-done').click();
  await page.reload();                                               // ảnh được lưu
  await page.locator('#ob-next').click();                            // đang ở bước 2
  await expect(page.locator('#lights-dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('homemesh-home-v2:')))).layout);
  expect(saved.background.src).toMatch(/^data:image\/jpeg;base64,/);
});

test('E16 Ảnh không phải ảnh (file .txt đổi tên) bị từ chối, sơ đồ không đổi', async ({ page }) => {
  await registerUser(page);
  await page.getByRole('button', { name: 'Tạo sơ đồ nhà' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Tải ảnh bản vẽ nhà/ }).click();
  await (await chooser).setFiles({ name: 'ban-ve.png', mimeType: 'image/png', buffer: Buffer.from('không phải ảnh') });
  await expect(page.locator('#toast')).toContainText('Không đọc được ảnh');
  await expect(page.locator('#onboarding')).toBeVisible();
});

test('E17 Cảnh: tạo cảnh riêng theo phòng, gọi cảnh, sửa, xoá; tải lại vẫn còn', async ({ page }) => {
  await loginDemo(page, 'index.html?view=scenes&nowelcome');
  await page.getByRole('button', { name: '+ Tạo cảnh' }).click();
  const form = page.locator('#scene-form');
  await form.locator('[name=name]').fill('Tiệc tối');
  await form.locator('[data-icon="🎉"]').click();
  await form.locator('[name=kelvin]').fill('3200');
  await form.locator('[name=lightness]').fill('80');
  await form.locator('.chip-check', { hasText: 'Phòng khách' }).click();
  await form.locator('.chip-check', { hasText: 'Bếp' }).click();
  await expect(page.locator('#scene-preview-text')).toHaveText('3200 K · 80 % · 2 phòng');
  await form.getByRole('button', { name: 'Lưu cảnh' }).click();

  const card = page.locator('#scene-grid .scene', { hasText: 'Tiệc tối' });
  await expect(card).toContainText('Cảnh của bạn · Phòng khách, Bếp & Bàn ăn');
  await card.click();
  await expect(page.locator('#toast')).toContainText('Cảnh “Tiệc tối” → 4 đèn');  // chỉ 4 đèn của 2 phòng
  await expect(card).toHaveClass(/is-applied/);

  await page.reload();
  await page.getByRole('button', { name: 'Sửa cảnh Tiệc tối' }).click();
  await form.locator('[name=name]').fill('Tiệc cuối tuần');
  await form.getByRole('button', { name: 'Lưu cảnh' }).click();
  await expect(page.locator('#scene-grid')).toContainText('Tiệc cuối tuần');
  await page.getByRole('button', { name: 'Sửa cảnh Tiệc cuối tuần' }).click();
  await form.getByRole('button', { name: 'Xoá cảnh' }).click();
  await page.locator('#confirm-ok').click();
  await expect(page.locator('#scene-grid .scene')).toHaveCount(6);
});

test('E18 Cảnh mặc định: sửa được, không có nút xoá, khôi phục về như cũ', async ({ page }) => {
  await loginDemo(page, 'index.html?view=scenes&nowelcome');
  await page.getByRole('button', { name: 'Sửa cảnh Xem phim' }).click();
  const form = page.locator('#scene-form');
  await expect(form.getByRole('button', { name: 'Xoá cảnh' })).toBeHidden();
  await form.locator('[name=name]').fill('');
  await form.getByRole('button', { name: 'Lưu cảnh' }).click();
  await expect(form.locator('.form-alert')).toHaveText('Đặt tên cho cảnh');  // tên trống bị nhắc
  await form.locator('[name=name]').fill('Xem phim tối');
  await form.locator('[name=lightness]').fill('5');
  await form.getByRole('button', { name: 'Lưu cảnh' }).click();
  const card = page.locator('[data-scene="4"]');
  await expect(card).toContainText('Xem phim tối');
  await expect(card).toContainText('Mặc định · đã sửa');
  await page.getByRole('button', { name: 'Sửa cảnh Xem phim tối' }).click();
  await form.getByRole('button', { name: 'Khôi phục mặc định' }).click();
  await expect(card).toContainText('Xem phim');
  await expect(card).toContainText('3000 K · 15 %');
  await expect(page.locator('#scene-grid .scene')).toHaveCount(6);
});

test('E19 Mỗi tài khoản một nhà riêng: khách mới không thấy đèn, cảnh của người khác', async ({ page }) => {
  await registerUser(page, { name: 'An Nguyễn', email: 'an@vidu.vn' });
  await expect(page.locator('#rooms .light-row')).toHaveCount(0);
  await page.locator('.nav-item[data-view="scenes"]').click();
  await page.getByRole('button', { name: '+ Tạo cảnh' }).click();
  await page.locator('#scene-form [name=name]').fill('Cảnh của An');
  await page.locator('#scene-form').getByRole('button', { name: 'Lưu cảnh' }).click();
  await page.evaluate(() => { sessionStorage.clear(); localStorage.removeItem('homemesh-session-v1'); });

  await loginDemo(page);
  await expect(page.locator('#rooms .light-row')).toHaveCount(8);  // nhà mẫu của demo còn nguyên
  await page.locator('.nav-item[data-view="scenes"]').click();
  await expect(page.locator('#scene-grid')).not.toContainText('Cảnh của An');
});

test('E20 Nhà chưa có đèn: bỏ qua bước thêm đèn, mọi màn hình vẫn chạy và nhắc thêm đèn', async ({ page }) => {
  await registerUser(page);
  await page.getByRole('button', { name: 'Tạo sơ đồ nhà' }).click();
  await page.getByRole('button', { name: /Tự vẽ từ đầu/ }).click();
  await page.locator('#fp-done').click();
  await page.getByRole('button', { name: 'Để sau, vào nhà' }).click();
  await expect(page.locator('#onboarding')).toBeHidden();
  await page.locator('#fp-all-on').click();
  await expect(page.locator('#toast')).toContainText('Nhà chưa có đèn');
  await page.locator('.nav-item[data-view="scenes"]').click();
  await page.locator('[data-scene="1"]').click();
  await expect(page.locator('#toast')).toContainText('thêm đèn trước');
  for (const view of ['devices', 'mesh', 'log', 'settings', 'home']) {
    await page.goto(`index.html?view=${view}`);
    await expect(page.locator('#view-' + view)).toBeVisible();
  }
  await page.locator('#fp-mode [data-mode="3d"]').click();
  await expect(page.locator('#fp3d')).toBeVisible();
});

test('E21 "Xem thử nhà mẫu" cho khách mới: có ngay 8 đèn để thử', async ({ page }) => {
  await registerUser(page);
  await page.getByRole('button', { name: 'Xem thử nhà mẫu' }).click();
  await expect(page.locator('#onboarding')).toBeHidden();
  await expect(page.locator('#rooms .light-row')).toHaveCount(8);
  await page.reload();
  await expect(page.locator('#rooms .light-row')).toHaveCount(8);
});

test('E22 App Android (giả lập Capacitor): nút Back đóng hộp thoại → thoát sửa sơ đồ → về Nhà → bấm 2 lần thoát; thanh trạng thái, rung', async ({ page }) => {
  await page.addInitScript(() => {  // plugin native giả: ghi lại lệnh để kiểm
    const calls = (window.__native = []);
    const ok = (name) => (arg) => { calls.push([name, arg]); return Promise.resolve(); };
    window.Capacitor = {
      isNativePlatform: () => true,
      Plugins: {
        App: { addListener: (ev, fn) => { window.__back = fn; return Promise.resolve(); }, exitApp: ok('exitApp') },
        StatusBar: { setStyle: ok('setStyle'), setBackgroundColor: ok('setBackgroundColor') },
        Haptics: { impact: ok('impact') }
      }
    };
  });
  await loginDemo(page);
  const calls = () => page.evaluate(() => window.__native.map(([n]) => n));
  const back = () => page.evaluate(() => window.__back());
  await expect(page.locator('html')).toHaveClass(/is-native/);
  expect(await calls()).toContain('setBackgroundColor');

  await page.locator('#fp-all-off').click();
  await expect.poll(calls).toContain('impact');                       // rung nhẹ khi chạm

  await page.locator('#fp-edit').click();
  await page.locator('#fp-templates').click();
  await expect(page.locator('#template-dialog')).toBeVisible();
  await back();
  await expect(page.locator('#template-dialog')).toBeHidden();         // 1. đóng hộp thoại
  await expect(page.locator('#fp-editor')).toBeVisible();
  await back();
  await expect(page.locator('#fp-editor')).toBeHidden();               // 2. thoát Sửa sơ đồ
  await page.locator('.nav-item[data-view="settings"]').first().click();
  await back();
  await expect(page.locator('#view-title')).toHaveText('Chiếu sáng');  // 3. về tab Nhà
  await back();
  await expect(page.locator('#toast')).toContainText('Bấm Back lần nữa để thoát');
  expect(await calls()).not.toContain('exitApp');
  await back();
  await expect.poll(calls).toContain('exitApp');                       // 4. bấm 2 lần → thoát
});

test('E23 Ảnh bản vẽ to / dài: Chỉnh ảnh → kéo dời, kéo góc, nút +/−, Vừa khung, hoàn tác', async ({ page, isMobile }) => {
  await registerUser(page);
  await page.getByRole('button', { name: 'Tạo sơ đồ nhà' }).click();
  const wide = await page.evaluate(() => {  // bản vẽ ngang 3:1 (nhà dài)
    const c = document.createElement('canvas'); c.width = 900; c.height = 300;
    const g = c.getContext('2d'); g.fillStyle = '#eee'; g.fillRect(0, 0, 900, 300); g.strokeRect(20, 20, 860, 260);
    return c.toDataURL('image/png').split(',')[1];
  });
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Tải ảnh bản vẽ nhà/ }).click();
  await (await chooser).setFiles({ name: 'nha-dai.png', mimeType: 'image/png', buffer: Buffer.from(wide, 'base64') });
  const img = page.locator('#floorplan-svg .fp-plan-image');
  const box = async () => Object.fromEntries(await Promise.all(['x', 'y', 'width', 'height'].map(async (k) => [k, Number(await img.getAttribute(k))])));
  await expect(img).toHaveAttribute('height', /^30\.6/);               // vừa khung, giữ tỉ lệ 3:1
  expect((await box()).width).toBe(92);

  await page.getByRole('button', { name: '✥ Chỉnh ảnh' }).click();
  await expect(page.locator('#floorplan-svg [data-bg-move]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Phóng to ảnh' }).click();
  expect((await box()).width).toBeCloseTo(101.2, 1);                   // +10 %, quanh tâm
  expect((await box()).height).toBeCloseTo(33.7, 1);
  await page.getByRole('button', { name: 'Thu nhỏ ảnh' }).click();
  await page.getByRole('button', { name: 'Thu nhỏ ảnh' }).click();
  expect((await box()).width).toBeCloseTo(83.6, 1);

  if (isMobile) {                                                      // điện thoại: kéo bằng ngón tay (sự kiện chạm thật qua CDP)
    const before = await box();
    await page.locator('#floorplan-svg').scrollIntoViewIfNeeded();
    const a = await mapPoint(page, 50, 50);
    const z = await mapPoint(page, 40, 60);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    await touch('touchStart', a);
    for (let i = 1; i <= 10; i++) await touch('touchMove', { x: a.x + (z.x - a.x) * i / 10, y: a.y + (z.y - a.y) * i / 10 });
    await touch('touchEnd');
    const after = await box();
    expect(after.x).toBeCloseTo(before.x - 10, 0);
    expect(after.y).toBeCloseTo(before.y + 10, 0);
  } else {                                                             // kéo chuột: dời ảnh, rồi kéo góc
    const before = await box();
    await page.locator('#floorplan-svg').scrollIntoViewIfNeeded();
    await dragOnMap(page, { x: 50, y: 50 }, { x: 40, y: 60 });
    const after = await box();
    expect(after.x).toBeCloseTo(before.x - 10, 0);
    expect(after.y).toBeCloseTo(before.y + 10, 0);
    await expect.poll(roomNamesOnly(page)).toEqual(['Phòng khách']);   // phòng không bị kéo theo
    await dragOnMap(page, { x: after.x + after.width - 1, y: after.y + after.height - 1 }, { x: after.x + after.width + 19, y: after.y + after.height + 5 });
    expect((await box()).width).toBeCloseTo(after.width + 20, 0);
    await page.locator('#fp-undo').click();
    expect((await box()).width).toBeCloseTo(after.width, 0);
  }

  await page.getByRole('button', { name: 'Vừa khung' }).click();
  expect((await box()).width).toBe(92);
  await page.locator('#fp-undo').click();
  expect((await box()).width).not.toBe(92);
  await page.getByRole('button', { name: '✓ Xong chỉnh ảnh' }).click();
  await expect(page.locator('#floorplan-svg [data-bg-move]')).toHaveCount(0);
});

const roomNamesOnly = (page) => () => roomNames(page);

test('E24 Đổi cỡ phòng bằng cách kéo cạnh (chuột / ngón tay): cạnh đối diện đứng yên, dừng sát tường phòng bên', async ({ page, isMobile }) => {
  await loginDemo(page);
  await page.getByRole('button', { name: '✏️ Sửa sơ đồ' }).click();
  await page.locator('#floorplan-svg').scrollIntoViewIfNeeded();
  const cdp = isMobile ? await page.context().newCDPSession(page) : null;
  const drag = async (from, to) => {  // máy tính: chuột; điện thoại: sự kiện chạm thật
    if (!isMobile) return dragOnMap(page, from, to);
    const a = await mapPoint(page, from.x, from.y);
    const z = await mapPoint(page, to.x, to.y);
    const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
    await touch('touchStart', a);
    for (let i = 1; i <= 10; i++) await touch('touchMove', { x: a.x + (z.x - a.x) * i / 10, y: a.y + (z.y - a.y) * i / 10 });
    await touch('touchEnd');
  };
  const bounds = (id) => page.evaluate((rid) => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('homemesh-home-v2:'));
    return JSON.parse(localStorage.getItem(k)).layout.rooms.find((r) => r.id === rid).bounds;
  }, id);

  await drag({ x: 26, y: 49 }, { x: 26, y: 41 });                    // cạnh dưới phòng ngủ kéo lên
  expect(await bounds('bedroom')).toEqual({ x: 4, y: 4, w: 44, h: 38 });

  await drag({ x: 48.6, y: 73 }, { x: 56.6, y: 73 });                // cạnh trái phòng làm việc kéo sang phải
  expect(await bounds('office')).toEqual({ x: 56, y: 50, w: 40, h: 46 });

  await drag({ x: 56.6, y: 73 }, { x: 40, y: 73 });                  // kéo lấn sang phòng khách → dừng sát tường, không lấn
  expect(await bounds('office')).toEqual({ x: 48, y: 50, w: 48, h: 46 });
  expect(await bounds('living')).toEqual({ x: 4, y: 50, w: 44, h: 46 });
  await page.locator('#fp-undo').click();
  await expect.poll(() => bounds('office')).toEqual({ x: 56, y: 50, w: 40, h: 46 });
});

test('E25 Chọn mẫu nhà = nhà mới chưa có đèn: gỡ đèn cũ (có hỏi lại), vẽ xong → tự thêm đèn', async ({ page }) => {
  await loginDemo(page);
  await expect(page.locator('#rooms .light-row')).toHaveCount(8);
  await page.locator('#fp-templates').evaluate((b) => b.click());
  await page.locator('[data-template="studio"]').click();
  await expect(page.locator('#confirm-message')).toContainText('8 đèn hiện có sẽ được gỡ');
  await page.locator('#confirm-cancel').click();                     // huỷ: nhà giữ nguyên
  await expect(page.locator('#rooms .light-row')).toHaveCount(8);

  await page.locator('#fp-templates').evaluate((b) => b.click());
  await page.locator('[data-template="studio"]').click();
  await page.getByRole('button', { name: 'Dùng mẫu, gỡ 8 đèn' }).click();
  await expect(page.locator('#fp-editor')).toBeVisible();
  await expect.poll(() => roomNames(page)).toEqual(['Không gian chính', 'Phòng tắm', 'Bếp']);
  await expect(page.locator('#floorplan-svg [data-light]')).toHaveCount(0);   // không có đèn tạo sẵn
  await page.locator('#fp-done').click();
  const dlg = page.locator('#lights-dialog');                        // sang bước thêm đèn như khách mới
  await expect(dlg).toBeVisible();
  const first = dlg.locator('#setup-lights > li').nth(0);
  await first.locator('select').selectOption('kitchen');
  await first.getByRole('button', { name: 'Thêm', exact: true }).click();
  await dlg.getByRole('button', { name: 'Xong · vào nhà (1 đèn)' }).click();
  await expect(page.locator('#rooms .light-row')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('#rooms .light-row')).toHaveCount(1);
});

test('E26 Ảnh bản vẽ phóng to quá khung: phòng kéo rộng ra theo ảnh được, khung vẽ nới theo', async ({ page, isMobile }) => {
  await registerUser(page);
  await page.getByRole('button', { name: 'Tạo sơ đồ nhà' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Tải ảnh bản vẽ nhà/ }).click();
  await (await chooser).setFiles({ name: 'ban-ve.png', mimeType: 'image/png', buffer: PLAN_PNG });
  await page.getByRole('button', { name: '✥ Chỉnh ảnh' }).click();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Phóng to ảnh' }).click();   // ảnh ~148 đơn vị, tràn khung 4–96
  await page.getByRole('button', { name: '✓ Xong chỉnh ảnh' }).click();
  const box = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('homemesh-home-v2:'));
    return JSON.parse(localStorage.getItem(k)).layout.background.box;
  });
  expect(box.x + box.w).toBeGreaterThan(115);
  const viewRight = async () => { const v = (await page.locator('#floorplan-svg').getAttribute('viewBox')).split(' ').map(Number); return v[0] + v[2]; };
  expect(await viewRight()).toBeGreaterThan(115);                    // khung nhìn nới ra phủ hết ảnh

  await page.locator('#floorplan-svg').scrollIntoViewIfNeeded();
  await dragAny(page, isMobile, { x: 70.4, y: 40 }, { x: 110.4, y: 40 });   // cạnh phải phòng (20..70) kéo qua mép khung cũ
  expect(await roomBounds(page, 'living')).toEqual({ x: 20, y: 20, w: 90, h: 40 });
  await page.locator('#fp-done').click();                            // xong: sơ đồ vẫn hiện đủ phòng rộng
  await page.keyboard.press('Escape');
  expect(await viewRight()).toBeGreaterThanOrEqual(110);
});
