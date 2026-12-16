// Server chia sẻ nhà HomeMesh — chạy trên laptop (đóng vai gateway trong nhà), không cần cài thêm gì:
//   npm run server            (cổng 8080; đổi: PORT=9000 npm run server)
// - Phục vụ web app (index.html, login.html, js/, css/, assets/) → chủ nhà mở http://localhost:8080
// - REST API /api/... + luồng sự kiện (Server-Sent Events) để mọi máy thấy thay đổi ngay
// - Lưu dữ liệu vào server/data/houses.json
// Điện thoại (app HomeMesh) cùng Wi-Fi nhập địa chỉ http://<IP laptop>:8080 và mã mời để vào nhà.

import { createServer } from 'node:http';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ShareError, createStore } from './store.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon'
};
const PUBLIC = /^(index\.html|login\.html|manifest\.webmanifest|sw\.js|(css|js|assets)\/[\w./-]+)$/;  // chỉ phục vụ file web
const MAX_BODY = 25 * 1024 * 1024;   // nhà có ảnh bản vẽ nhiều tầng
const JOIN_LIMIT = { tries: 10, windowMs: 5 * 60 * 1000 };  // chống dò mã mời 6 số

export function lanAddresses(port) {  // http://<IPv4 trong mạng LAN>:port
  return Object.values(networkInterfaces()).flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => `http://${i.address}:${port}`);
}

export async function startServer({ port = 8080, host = '0.0.0.0', dataFile = join(ROOT, 'server/data/houses.json'), persist = true, log = console.log } = {}) {
  let data = { houses: {} };
  if (persist) {
    try { data = JSON.parse(await readFile(dataFile, 'utf8')); } catch { /* lần đầu chạy */ }
  }
  const store = createStore({ data });
  const streams = new Map();   // houseId → Set<{ res, memberId }>
  const joins = new Map();     // ip → [thời điểm thử]
  let saving = null;

  function persistSoon() {  // Ghi file (gộp nhiều thay đổi liên tiếp)
    if (!persist || saving) return;
    saving = setTimeout(async () => {
      saving = null;
      try {
        await mkdir(join(dataFile, '..'), { recursive: true });
        await writeFile(`${dataFile}.tmp`, JSON.stringify(store.data));
        await rename(`${dataFile}.tmp`, dataFile);
      } catch (e) { log(`Không ghi được dữ liệu: ${e.message}`); }
    }, 300);
  }

  function emit(houseId, event, payload, only = null) {  // Gửi sự kiện tới các máy đang mở nhà này
    const set = streams.get(houseId);
    for (const s of set ?? []) {
      if (s.res.writableEnded || s.res.destroyed) { set.delete(s); continue; }  // máy đã ngắt
      if (only && s.memberId !== only) continue;
      s.res.write(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`);
      if (event === 'removed' || event === 'closed') { s.res.end(); set.delete(s); }
    }
  }

  const send = (res, status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };

  async function readBody(req) {
    const chunks = [];
    let size = 0;
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) throw new ShareError(413, 'Dữ liệu quá lớn');
      chunks.push(c);
    }
    if (!size) return {};
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new ShareError(400, 'JSON không hợp lệ'); }
  }

  async function serveFile(res, pathname) {
    const rel = normalize(decodeURIComponent(pathname)).replace(/^[/\\]+/, '') || 'index.html';
    if (!PUBLIC.test(rel.replace(/\\/g, '/')) || rel.includes('..')) { send(res, 404, { error: 'Không có' }); return; }
    try {
      const body = await readFile(join(ROOT, rel));
      res.writeHead(200, { 'Content-Type': TYPES[extname(rel)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(body);
    } catch { send(res, 404, { error: 'Không có' }); }
  }

  async function api(req, res, url) {
    const parts = url.pathname.split('/').filter(Boolean);  // ['api', 'houses', id, ...]
    const token = (req.headers.authorization ?? '').replace(/^Bearer\s+/i, '') || url.searchParams.get('token') || '';
    const m = req.method;
    const id = parts[2];

    if (parts[1] === 'ping' && m === 'GET') {
      send(res, 200, { ok: true, name: 'HomeMesh server', addresses: lanAddresses(port), houses: Object.keys(store.data.houses).length });
      return;
    }
    if (parts[1] === 'join' && m === 'POST') {
      const ip = req.socket.remoteAddress ?? '?';
      const recent = (joins.get(ip) ?? []).filter((t) => Date.now() - t < JOIN_LIMIT.windowMs);
      if (recent.length >= JOIN_LIMIT.tries) throw new ShareError(429, 'Thử sai quá nhiều lần, đợi vài phút rồi thử lại');
      joins.set(ip, [...recent, Date.now()]);
      const body = await readBody(req);
      const r = store.join(body);
      persistSoon();
      emit(r.houseId, 'change', { version: r.version, by: r.memberId, what: 'members' });
      send(res, 201, r);
      return;
    }
    if (parts[1] !== 'houses') throw new ShareError(404, 'Không có API này');

    if (!id && m === 'POST') {
      const r = store.createHouse(await readBody(req));
      persistSoon();
      send(res, 201, r);
      return;
    }
    if (parts.length === 3) {
      if (m === 'GET') { send(res, 200, store.getHome(id, token)); return; }
      if (m === 'PUT') {
        const r = store.putHome(id, token, (await readBody(req)).home);
        persistSoon();
        emit(id, 'change', { version: r.version, by: r.by, what: 'home' });
        send(res, 200, r);
        return;
      }
      if (m === 'DELETE') {
        store.memberOf(id, token);
        store.stopSharing(id, token);
        persistSoon();
        emit(id, 'closed', { reason: 'Chủ nhà đã dừng chia sẻ' });
        streams.delete(id);
        send(res, 200, { ok: true });
        return;
      }
    }
    const sub = parts[3];
    if (sub === 'version' && m === 'GET') { send(res, 200, store.version(id, token)); return; }
    if (sub === 'lights' && m === 'PATCH') {
      const r = store.patchLights(id, token, (await readBody(req)).changes);
      if (r.changed) { persistSoon(); emit(id, 'change', { version: r.version, by: r.by, what: 'lights' }); }
      send(res, 200, r);
      return;
    }
    if (sub === 'invites' && m === 'POST') {
      const r = store.createInvite(id, token, (await readBody(req)).role);
      persistSoon();
      send(res, 201, { ...r, addresses: lanAddresses(port) });
      return;
    }
    if (sub === 'members') {
      const memberId = parts[4];
      if (!memberId && m === 'GET') { send(res, 200, { members: store.members(id, token) }); return; }
      if (memberId && m === 'PATCH') {
        const r = store.setRole(id, token, memberId, (await readBody(req)).role);
        persistSoon();
        emit(id, 'change', { version: r.version, by: 'owner', what: 'members' });
        emit(id, 'role', { role: r.member.role }, memberId);
        send(res, 200, r);
        return;
      }
      if (memberId && m === 'DELETE') {
        const r = store.removeMember(id, token, memberId);
        persistSoon();
        emit(id, 'removed', { reason: 'Bạn không còn trong nhà này' }, memberId);
        emit(id, 'change', { version: r.version, by: memberId, what: 'members' });
        send(res, 200, r);
        return;
      }
    }
    if (sub === 'events' && m === 'GET') {  // Server-Sent Events: báo có thay đổi để máy khác tải lại
      const member = store.memberOf(id, token);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      res.write(`event: hello\ndata: ${JSON.stringify({ version: store.data.houses[id].version, role: member.role })}\n\n`);
      const entry = { res, memberId: member.id };
      if (!streams.has(id)) streams.set(id, new Set());
      streams.get(id).add(entry);
      res.on('error', () => { /* máy ngắt giữa chừng */ });
      const ping = setInterval(() => { if (!res.writableEnded) res.write(': ping\n\n'); }, 25_000);
      req.on('close', () => { clearInterval(ping); streams.get(id)?.delete(entry); });
      return;
    }
    throw new ShareError(404, 'Không có API này');
  }

  const server = createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');  // app Android / web ở địa chỉ khác gọi được
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
    const url = new URL(req.url, 'http://localhost');
    try {
      if (url.pathname.startsWith('/api/')) await api(req, res, url);
      else if (req.method === 'GET') await serveFile(res, url.pathname);
      else send(res, 405, { error: 'Không hỗ trợ' });
    } catch (e) {
      if (!res.headersSent) send(res, e instanceof ShareError ? e.status : 500, { error: e instanceof ShareError ? e.message : 'Lỗi server' });
      if (!(e instanceof ShareError)) log(e);
    }
  });

  await new Promise((resolve) => server.listen(port, host, resolve));
  port = server.address().port;
  return {
    port,
    store,
    close: () => new Promise((resolve) => {
      for (const set of streams.values()) for (const s of set) s.res.end();
      server.close(resolve);
      server.closeAllConnections?.();
    })
  };
}

// Chạy trực tiếp: node server/server.mjs
if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  const port = Number(process.env.PORT) || 8080;
  const s = await startServer({ port });
  const lan = lanAddresses(s.port);
  console.log(`\nHomeMesh server đang chạy (cổng ${s.port})`);
  console.log(`  Chủ nhà mở trên laptop:  http://localhost:${s.port}`);
  console.log(lan.length
    ? `  Điện thoại cùng Wi-Fi nhập địa chỉ:  ${lan.join('  hoặc  ')}`
    : '  (Chưa thấy mạng LAN — kết nối Wi-Fi để điện thoại vào được)');
  console.log('  Dừng: Ctrl+C\n');
}
