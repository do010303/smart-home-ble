// Chép phần web (HTML, CSS, JS, ảnh) sang www/ để Capacitor đóng gói vào app Android.
// Không có bước build/bundle: app chạy đúng các file như trên GitHub Pages.
import { cp, mkdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const OUT = new URL('../www/', import.meta.url);
const FILES = ['index.html', 'login.html', 'manifest.webmanifest', 'css', 'js', 'assets'];  // sw.js không cần: file đã nằm sẵn trong APK

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
for (const f of FILES) await cp(new URL(f, `file://${ROOT}`), new URL(f, OUT), { recursive: true });
console.log(`Đã chép ${FILES.length} mục sang www/`);
