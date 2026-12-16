import { test as base, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

// Phục vụ file của dự án cho http://localhost:4173 ngay trong trình duyệt test (không cần server).
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json'
};

// Phục vụ file dự án cho một trang (dùng cả cho trang thứ hai trong test chia sẻ nhà)
export async function servePage(page) {
  await page.route('http://localhost:4173/**', async (route) => {
    const url = new URL(route.request().url());
    const rel = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, '') || 'index.html';
    try {
      const body = await readFile(join(ROOT, rel));
      await route.fulfill({ status: 200, contentType: TYPES[extname(rel)] ?? 'application/octet-stream', body });
    } catch {
      await route.fulfill({ status: 404, body: 'not found' });
    }
  });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());  // không phụ thuộc mạng ngoài
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await servePage(page);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await use(page);
    expect(errors, 'không có lỗi JavaScript').toEqual([]);
  }
});
export { expect };

export const DEMO = { email: 'demo@homemesh.vn', password: 'homemesh123' };

// Đăng nhập tài khoản demo, bỏ qua hộp hướng dẫn.
export async function loginDemo(page, path = 'index.html?nowelcome') {
  await page.goto(path);
  await expect(page).toHaveURL(/login\.html/);
  await page.getByRole('button', { name: 'Điền sẵn' }).click();
  await page.locator('#pane-login').getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page).toHaveURL(/index\.html/);
  await expect(page.locator('#account-btn')).toBeVisible();
}

// Toạ độ trên sơ đồ (0–100) → toạ độ màn hình.
export async function mapPoint(page, x, y) {
  return page.locator('#floorplan-svg').evaluate((svg, [px, py]) => {
    const m = svg.getScreenCTM();
    return { x: m.a * px + m.e, y: m.d * py + m.f };
  }, [x, y]);
}

export async function dragOnMap(page, from, to) {  // Kéo chuột từ điểm sơ đồ này sang điểm khác
  await showPoints(page, [from, to]);
  const a = await mapPoint(page, from.x, from.y);
  const b = await mapPoint(page, to.x, to.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 12 });
  await page.mouse.up();
}

// Đăng ký tài khoản mới (vào thẳng app, nhà trống).
export async function registerUser(page, { name = 'Khách Hàng Mới', email = 'khach@vidu.vn', password = 'KhachHang2026' } = {}) {
  await page.goto('login.html#register');
  const f = page.locator('#pane-register');
  await f.locator('[name=name]').fill(name);
  await f.locator('[name=email]').fill(email);
  await f.locator('[name=password]').fill(password);
  await f.locator('[name=confirm]').fill(password);
  await f.getByRole('button', { name: 'Tạo tài khoản' }).click();
  await expect(page).toHaveURL(/index\.html/);
  await expect(page.locator('#account-btn')).toBeVisible();
}

// Ảnh PNG nhỏ (bản vẽ giả) để thử chức năng tải ảnh.
export const PLAN_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAJElEQVR42mP8z8DwnwEJMDKgAkYGJIBTAqYAk4QMDAwMDAwAAJhGBf0LsBJ2AAAAAElFTkSuQmCC',
  'base64'
);

export const roomNames = (page) => page.locator('#rooms .room-card h3').allTextContents();

// Kéo trên sơ đồ: máy tính dùng chuột, điện thoại dùng sự kiện chạm thật (CDP).
export async function dragAny(page, isMobile, from, to) {
  if (!isMobile) return dragOnMap(page, from, to);
  await showPoints(page, [from, to]);
  const cdp = await page.context().newCDPSession(page);
  const a = await mapPoint(page, from.x, from.y);
  const z = await mapPoint(page, to.x, to.y);
  const touch = (type, p) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: p.x, y: p.y }] : [] });
  await touch('touchStart', a);
  for (let i = 1; i <= 10; i++) await touch('touchMove', { x: a.x + (z.x - a.x) * i / 10, y: a.y + (z.y - a.y) * i / 10 });
  await touch('touchEnd');
}

// Khung phòng đã lưu của tài khoản đang đăng nhập.
export function roomBounds(page, id) {
  return page.evaluate((rid) => {
    const k = Object.keys(localStorage).find((x) => x.startsWith('homemesh-home-v2:'));
    return JSON.parse(localStorage.getItem(k)).levels.flatMap((lv) => lv.layout.rooms).find((r) => r.id === rid).bounds;
  }, id);
}

// Bấm (máy tính) / chạm (điện thoại) vào một điểm trên sơ đồ.
export async function tapMap(page, isMobile, x, y) {
  await showPoints(page, [{ x, y }]);
  const p = await mapPoint(page, x, y);
  if (isMobile) await page.touchscreen.tap(p.x, p.y);
  else await page.mouse.click(p.x, p.y);
}

// Cuộn để mọi điểm sơ đồ cần chạm / kéo nằm trong màn hình (chỉ cuộn khi cần).
async function showPoints(page, pts) {
  await page.locator('#floorplan-svg').scrollIntoViewIfNeeded();
  const vh = page.viewportSize().height;
  for (const pt of pts) {
    const p = await mapPoint(page, pt.x, pt.y);
    if (p.y < 70 || p.y > vh - 90) {
      await page.evaluate((dy) => window.scrollBy(0, dy), p.y - vh / 2);
      return;
    }
  }
}
