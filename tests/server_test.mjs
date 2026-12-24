import assert from 'node:assert/strict';
import { startServer } from '../server/server.mjs';

// Test server web trên laptop (npm run server): `node tests/server_test.mjs`.
let passed = 0;
const test = async (name, fn) => { await fn(); passed += 1; console.log(`✓ ${name}`); };

const s = await startServer({ port: 0 });
const base = `http://127.0.0.1:${s.port}`;
try {
  await test('S01 Phục vụ web app: trang chủ, trang đăng nhập, JS, CSS đúng kiểu file', async () => {
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type'), /text\/html/);
    assert.match(await home.text(), /HomeMesh/);
    assert.equal((await fetch(`${base}/login.html`)).status, 200);
    const js = await fetch(`${base}/js/app.js`);
    assert.equal(js.status, 200);
    assert.match(js.headers.get('content-type'), /javascript/);
    assert.match((await fetch(`${base}/css/style.css`)).headers.get('content-type'), /text\/css/);
  });

  await test('S02 Không lộ file ngoài web (package.json, server/, tests/, ../), không nhận ghi dữ liệu', async () => {
    for (const path of ['/package.json', '/server/server.mjs', '/tests/server_test.mjs', '/CLAUDE.md', '/js/../package.json', '/%2e%2e/package.json']) {
      assert.equal((await fetch(`${base}${path}`)).status, 404, path);
    }
    assert.equal((await fetch(`${base}/`, { method: 'POST', body: '{}' })).status, 405);
  });
} finally {
  await s.close();
}
console.log(`\n${passed} test server đạt`);
