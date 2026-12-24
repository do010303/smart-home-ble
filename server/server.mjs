// Server web HomeMesh — chạy bản web trên laptop, không cần cài thêm gì:
//   npm run server            (cổng 8080; đổi: PORT=9000 npm run server)
// Chỉ phục vụ các file của web app (index.html, login.html, js/, css/, assets/) → mở http://localhost:8080.
// Dữ liệu (tài khoản, nhà, cảnh) nằm trong localStorage của trình duyệt, server không lưu gì.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon'
};
const PUBLIC = /^(index\.html|login\.html|manifest\.webmanifest|sw\.js|(css|js|assets)\/[\w./-]+)$/;  // chỉ phục vụ file web

export async function startServer({ port = 8080, host = '127.0.0.1' } = {}) {
  const server = createServer(async (req, res) => {
    const notFound = (status = 404) => { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(status === 405 ? 'Không hỗ trợ' : 'Không có'); };
    if (req.method !== 'GET' && req.method !== 'HEAD') { notFound(405); return; }
    let rel;
    try { rel = normalize(decodeURIComponent(new URL(req.url, 'http://localhost').pathname)).replace(/^[/\\]+/, '') || 'index.html'; } catch { notFound(400); return; }
    if (rel.includes('..') || !PUBLIC.test(rel.replace(/\\/g, '/'))) { notFound(); return; }
    try {
      const body = await readFile(join(ROOT, rel));
      res.writeHead(200, { 'Content-Type': TYPES[extname(rel)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch { notFound(); }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);  // ví dụ cổng đang bị chương trình khác dùng (EADDRINUSE)
    server.listen(port, host, resolve);
  });
  return {
    port: server.address().port,
    close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections?.(); })
  };
}

// Chạy trực tiếp: node server/server.mjs
if (process.argv[1] && fileURLToPath(import.meta.url) === normalize(process.argv[1])) {
  const port = Number(process.env.PORT) || 8080;
  try {
    const s = await startServer({ port });
    console.log(`\nHomeMesh đang chạy: http://localhost:${s.port}`);
    console.log('  Dừng: Ctrl+C\n');
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw e;
    console.error(`\nCổng ${port} đang bị chương trình khác dùng (có thể là server HomeMesh mở từ trước).`);
    console.error(`  Xem là chương trình nào:  ss -ltnp | grep :${port}`);
    console.error(`  Hoặc chạy cổng khác:      PORT=9000 npm run server\n`);
    process.exitCode = 1;
  }
}
