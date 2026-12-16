import { expect, registerUser, servePage, test } from './fixtures.mjs';
import { startServer } from '../../server/server.mjs';

// Chrome chặn trang web gọi địa chỉ mạng nội bộ khi chưa được cho phép (Local Network Access). Ngoài đời chủ nhà mở web
// ngay trên server (cùng địa chỉ), app Android gọi qua CapacitorHttp (native) → không bị chặn; ở đây 2 trình duyệt test
// đóng vai 2 thiết bị nên tắt kiểm tra này.
test.use({ launchOptions: { args: ['--disable-features=LocalNetworkAccessChecks'] } });

// Chia sẻ nhà: laptop chạy server (ở đây: server thật trên cổng ngẫu nhiên), chủ nhà và khách là 2 trình duyệt riêng.
let srv;
test.beforeAll(async () => { srv = await startServer({ port: 0, host: '127.0.0.1', persist: false, log: () => {} }); });
test.afterAll(async () => { await srv?.close(); });

test('E32 Chia sẻ nhà: chủ nhà tạo mã mời → khách vào bằng mã; thành viên chỉ điều khiển, thấy thay đổi tức thì; đổi quyền, gỡ', async ({ page, browser, isMobile }) => {
  test.skip(isMobile, 'luồng 2 trình duyệt: kiểm trên máy tính');
  const server = `127.0.0.1:${srv.port}`;
  const owner = page;
  await registerUser(owner, { name: 'Anh Chủ', email: 'chu@nha.vn', password: 'ChuNha2026' });
  await owner.getByRole('button', { name: 'Xem thử nhà mẫu' }).click();       // nhà có sẵn 8 đèn
  await owner.goto('index.html?view=settings&nowelcome');
  await owner.locator('#share-server').fill(server);
  await owner.getByRole('button', { name: 'Chia sẻ nhà của tôi' }).click();
  await expect(owner.locator('#toast')).toContainText('Đã chia sẻ');
  await expect(owner.locator('#share-status')).toHaveText('Đang chia sẻ');
  await owner.locator('#share-role').selectOption('member');
  await owner.getByRole('button', { name: 'Tạo mã mời' }).click();
  const code = await owner.locator('#share-code-value').textContent();
  expect(code).toMatch(/^\d{6}$/);

  const ctx2 = await browser.newContext();                             // khách: trình duyệt khác (như app trên điện thoại)
  const guest = await ctx2.newPage();
  await servePage(guest);
  await registerUser(guest, { name: 'Bé Na', email: 'na@nha.vn', password: 'BeNa20262026' });
  await expect(guest.locator('#onboarding')).toBeVisible();            // nhà riêng của khách đang trống
  await guest.goto('index.html?view=settings&nowelcome');
  await guest.locator('#share-server').fill(server);
  await guest.locator('#share-code').fill(code);
  await guest.getByRole('button', { name: 'Tham gia nhà' }).click();
  await expect(guest.locator('#share-chip')).toHaveText('🏠 Nhà của Anh Chủ · Thành viên');
  await expect(guest.locator('#rooms .light-row')).toHaveCount(8);
  await expect(guest.locator('#fp-edit')).toBeHidden();               // thành viên: không có nút sửa
  await expect(guest.locator('#fp-add-light')).toBeHidden();

  await owner.goto('index.html?view=settings&nowelcome');
  await expect(owner.locator('#share-members')).toContainText('Bé Na');
  await owner.goto('index.html?nowelcome');
  const ownerLiving = owner.locator('#rooms .room-card[data-room="living"] [data-action="room-toggle"]');
  const guestLiving = guest.locator('#rooms .room-card[data-room="living"] [data-action="room-toggle"]');
  await owner.locator('#fp-all-off').click();                          // chủ nhà tắt cả nhà → khách thấy tắt
  await expect(guestLiving).not.toBeChecked();
  await guest.locator('#rooms .room-card[data-room="living"] .room-card-head .switch-row').click();   // khách bật phòng khách
  await expect(ownerLiving).toBeChecked();                             // chủ nhà thấy ngay (Server-Sent Events)

  await owner.goto('index.html?view=settings&nowelcome');               // nâng quyền → khách sửa được sơ đồ
  await owner.locator('#share-members [data-member-role]').selectOption('manager');
  await expect(guest.locator('#share-chip')).toHaveText('🏠 Nhà của Anh Chủ · Quản lý');
  await expect(guest.locator('#fp-edit')).toBeVisible();

  await owner.locator('#share-members [data-member-remove]').click();   // gỡ khách
  await owner.locator('#confirm-ok').click();
  await expect(guest.locator('#toast')).toContainText('không còn trong nhà');
  await expect(guest.locator('#share-chip')).toBeHidden();
  await expect(guest.locator('#onboarding')).toBeVisible();            // về lại nhà riêng (trống) của khách
  await ctx2.close();
});

test('E33 Khách dùng app Android (giả lập Capacitor): hỏi server mỗi 2 giây thay cho EventSource, vẫn thấy chủ nhà đổi đèn; rời nhà', async ({ page, browser, isMobile }) => {
  test.skip(isMobile, 'luồng 2 trình duyệt: kiểm trên máy tính');
  const server = `127.0.0.1:${srv.port}`;
  await registerUser(page, { name: 'Chị Chủ', email: 'chi@nha.vn', password: 'ChiChu20262026' });
  await page.getByRole('button', { name: 'Xem thử nhà mẫu' }).click();
  await page.goto('index.html?view=settings&nowelcome');
  await page.locator('#share-server').fill(server);
  await page.getByRole('button', { name: 'Chia sẻ nhà của tôi' }).click();
  await expect(page.locator('#share-status')).toHaveText('Đang chia sẻ');
  await page.locator('#share-role').selectOption('manager');
  await page.getByRole('button', { name: 'Tạo mã mời' }).click();
  const code = await page.locator('#share-code-value').textContent();

  const ctx2 = await browser.newContext();
  const app = await ctx2.newPage();
  await app.addInitScript(() => {  // app Android giả: có Capacitor, không dùng EventSource
    const ok = () => Promise.resolve();
    window.EventSource = undefined;
    window.Capacitor = { isNativePlatform: () => true, Plugins: { App: { addListener: ok, exitApp: ok }, StatusBar: { setStyle: ok, setBackgroundColor: ok }, Haptics: { impact: ok } } };
  });
  await servePage(app);
  await registerUser(app, { name: 'Anh Út', email: 'ut@nha.vn', password: 'AnhUt2026ab' });
  await app.goto('index.html?view=settings&nowelcome');
  await app.locator('#share-server').fill(server);
  await app.locator('#share-code').fill(code);
  await app.getByRole('button', { name: 'Tham gia nhà' }).click();
  await expect(app.locator('#share-chip')).toHaveText('🏠 Nhà của Chị Chủ · Quản lý');
  await expect(app.locator('#fp-edit')).toBeVisible();                 // quản lý sửa được sơ đồ

  await page.goto('index.html?nowelcome');
  await page.locator('#fp-all-off').click();
  await expect(app.locator('#summary')).toContainText('0/8', { timeout: 6000 });   // nhận qua hỏi định kỳ
  await page.locator('#fp-all-on').click();
  await expect(app.locator('#summary')).toContainText('8/8', { timeout: 6000 });

  await app.goto('index.html?view=settings&nowelcome');
  await app.getByRole('button', { name: 'Rời nhà này' }).click();
  await app.locator('#confirm-ok').click();
  await expect(app.locator('#share-chip')).toBeHidden();
  await expect(app.locator('#share-status')).toHaveText('Chưa chia sẻ');
  await ctx2.close();
});
