import assert from 'node:assert/strict';
import { ShareError, createStore } from '../server/store.mjs';
import { startServer } from '../server/server.mjs';
import { can, lightChanges, normalizeServer } from '../js/share.js';

// Test server chia sẻ nhà (laptop làm server, app điện thoại làm khách): `node tests/server_test.mjs`.
let passed = 0;
const test = async (name, fn) => { await fn(); passed += 1; console.log(`✓ ${name}`); };
const home = (lights = [{ id: 'L1', name: 'Đèn trần', room: 'living', on: false, kelvin: 3000, lightness: 50 }]) =>
  ({ format: 'homemesh-home', version: 3, setup: 'done', levels: [], lights, scenes: [] });
const throws = (fn, status) => assert.throws(fn, (e) => e instanceof ShareError && e.status === status);

await test('S01 Chủ nhà bật chia sẻ, tạo mã mời; khách nhập mã thành thành viên; mã chỉ dùng 1 lần, hết hạn sau 15 phút', () => {
  let t = 1000;
  let n = 0;
  const s = createStore({ now: () => t, token: () => `tok${(n += 1)}`.padEnd(24, 'x'), code: () => '123456' });
  const own = s.createHouse({ ownerName: 'Anh Chủ', home: home() });
  assert.equal(own.role, 'owner');
  const inv = s.createInvite(own.houseId, own.token, 'member');
  assert.equal(inv.code, '123456');
  const guest = s.join({ code: '123456', name: 'Bé Na' });
  assert.equal(guest.role, 'member');
  assert.equal(guest.ownerName, 'Anh Chủ');
  throws(() => s.join({ code: '123456', name: 'X' }), 404);            // đã dùng
  s.createInvite(own.houseId, own.token, 'manager');
  t += 16 * 60 * 1000;
  throws(() => s.join({ code: '123456', name: 'Y' }), 404);            // hết hạn
  throws(() => s.createInvite(own.houseId, guest.token), 403);         // khách không mời được
  throws(() => s.createHouse({ home: { format: 'khac' } }), 400);
  assert.deepEqual(s.members(own.houseId, own.token).map((m) => [m.name, m.role]), [['Anh Chủ', 'owner'], ['Bé Na', 'member']]);
  assert.equal(s.members(own.houseId, own.token)[0].token, undefined);  // không lộ token
});

await test('S02 Quyền: thành viên chỉ đổi trạng thái đèn; quản lý sửa được cả nhà; chủ nhà đổi quyền, gỡ người', () => {
  const s = createStore();
  const own = s.createHouse({ ownerName: 'Chủ', home: home() });
  const join = (role) => s.join({ code: s.createInvite(own.houseId, own.token, role).code, name: role });
  const mem = join('member');
  const man = join('manager');
  throws(() => s.putHome(own.houseId, mem.token, home([])), 403);
  const r = s.patchLights(own.houseId, mem.token, [{ id: 'L1', on: true, lightness: 180, kelvin: 1000, name: 'Hack', room: 'x' }, { id: 'khong-co', on: true }]);
  assert.equal(r.changed, 1);
  const l = s.getHome(own.houseId, own.token).home.lights[0];
  assert.deepEqual([l.on, l.lightness, l.kelvin, l.name, l.room], [true, 100, 2700, 'Đèn trần', 'living']);  // chỉ 3 trường, kẹp giới hạn
  assert.ok(s.putHome(own.houseId, man.token, home([])).version > r.version);
  assert.equal(s.getHome(own.houseId, man.token).members, undefined);   // chỉ chủ nhà xem danh sách
  s.setRole(own.houseId, own.token, mem.memberId, 'manager');
  assert.equal(s.getHome(own.houseId, mem.token).role, 'manager');
  throws(() => s.setRole(own.houseId, man.token, mem.memberId, 'member'), 403);
  throws(() => s.setRole(own.houseId, own.token, 'owner', 'member'), 404);   // không hạ quyền chủ nhà
  s.removeMember(own.houseId, own.token, mem.memberId);
  throws(() => s.getHome(own.houseId, mem.token), 401);                 // bị gỡ → mất quyền
  s.removeMember(own.houseId, man.token, man.memberId);                 // tự rời nhà
  throws(() => s.getHome(own.houseId, man.token), 401);
  s.stopSharing(own.houseId, own.token);
  throws(() => s.getHome(own.houseId, own.token), 401);
});

await test('S03 Phía app: quyền theo vai trò, địa chỉ server, đèn nào vừa đổi', () => {
  assert.ok(can('member', 'control') && !can('member', 'edit') && !can('member', 'invite'));
  assert.ok(can('manager', 'edit') && !can('manager', 'invite'));
  assert.ok(can('owner', 'invite') && can(null, 'edit'));               // không chia sẻ: toàn quyền
  assert.equal(normalizeServer(' 192.168.1.5:8080/ '), 'http://192.168.1.5:8080');
  assert.equal(normalizeServer('192.168.1.5'), 'http://192.168.1.5:8080');
  assert.equal(normalizeServer('https://nha.vn'), 'https://nha.vn');
  assert.equal(normalizeServer('không phải địa chỉ'), null);
  const a = [{ id: 'L1', on: false, kelvin: 3000, lightness: 50, name: 'A' }, { id: 'L2', on: true, kelvin: 4000, lightness: 80 }];
  const b = [{ id: 'L1', on: true, kelvin: 3000, lightness: 50, name: 'B' }, { id: 'L2', on: true, kelvin: 4000, lightness: 80 }];
  assert.deepEqual(lightChanges(a, b), [{ id: 'L1', on: true, kelvin: 3000, lightness: 50 }]);
});

await test('S04 Server thật qua HTTP: bật chia sẻ, mời, tham gia, khách bật đèn → chủ nhà nhận sự kiện; bị gỡ thì bị ngắt', async () => {
  const srv = await startServer({ port: 0, host: '127.0.0.1', persist: false, log: () => {} });
  const base = `http://127.0.0.1:${srv.port}`;
  const call = async (path, { method = 'GET', token, body } = {}) => {
    const res = await fetch(base + path, {
      method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
    return { status: res.status, body: await res.json() };
  };
  try {
    assert.equal((await call('/api/ping')).body.name, 'HomeMesh server');
    const page = await fetch(`${base}/index.html`);
    assert.equal(page.status, 200);                                     // phục vụ luôn web app
    assert.equal((await fetch(`${base}/server/data/houses.json`)).status, 404);   // không lộ dữ liệu
    assert.equal((await fetch(`${base}/package.json`)).status, 404);
    const own = (await call('/api/houses', { method: 'POST', body: { ownerName: 'Chủ', home: home() } })).body;
    const inv = (await call(`/api/houses/${own.houseId}/invites`, { method: 'POST', token: own.token, body: { role: 'member' } })).body;
    assert.match(inv.code, /^\d{6}$/);
    const guest = (await call('/api/join', { method: 'POST', body: { code: inv.code, name: 'Khách' } }));
    assert.equal(guest.status, 201);
    const g = guest.body;

    // Chủ nhà nghe sự kiện
    const ctrl = new AbortController();
    const events = [];
    const stream = fetch(`${base}/api/houses/${own.houseId}/events?token=${own.token}`, { signal: ctrl.signal }).then(async (res) => {
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          events.push(dec.decode(value));
        }
      } catch { /* dừng nghe */ }
    });
    await new Promise((r) => setTimeout(r, 100));
    const patch = await call(`/api/houses/${own.houseId}/lights`, { method: 'PATCH', token: g.token, body: { changes: [{ id: 'L1', on: true }] } });
    assert.equal(patch.status, 200);
    assert.equal((await call(`/api/houses/${own.houseId}`, { method: 'PUT', token: g.token, body: { home: home([]) } })).status, 403);
    await new Promise((r) => setTimeout(r, 100));
    assert.ok(events.join('').includes('"what":"lights"'), 'chủ nhà nhận sự kiện đèn đổi');
    assert.equal((await call(`/api/houses/${own.houseId}`, { token: own.token })).body.home.lights[0].on, true);

    assert.equal((await call(`/api/houses/${own.houseId}/members/${g.memberId}`, { method: 'DELETE', token: own.token })).status, 200);
    assert.equal((await call(`/api/houses/${own.houseId}`, { token: g.token })).status, 401);
    for (let i = 0; i < 12; i += 1) await call('/api/join', { method: 'POST', body: { code: '000000', name: 'dò' } });
    assert.equal((await call('/api/join', { method: 'POST', body: { code: '000000' } })).status, 429);   // chống dò mã
    ctrl.abort();
    await stream;
  } finally {
    await srv.close();
  }
});

console.log(`\n${passed} test server chia sẻ nhà passed.`);
