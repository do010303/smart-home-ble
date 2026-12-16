'use strict';

// Chia sẻ nhà (module lõi, không đụng DOM): laptop chạy `npm run server` làm server trong nhà,
// chủ nhà đưa nhà lên server, người trong nhà (app điện thoại) vào bằng mã mời 6 số.
// Quyền: owner (chủ nhà) · manager (quản lý: sửa sơ đồ, đèn, cảnh) · member (thành viên: chỉ điều khiển).

export const SHARE_PREFIX = 'homemesh-share-v1:';
export const shareKey = (userId) => `${SHARE_PREFIX}${userId || 'guest'}`;
export const DEFAULT_PORT = 8080;

export const ROLE_LABELS = Object.freeze({ owner: 'Chủ nhà', manager: 'Quản lý', member: 'Thành viên' });

// action: 'control' (bật / tắt, độ sáng, màu, gọi cảnh) · 'edit' (sơ đồ, thêm / gỡ đèn, sửa cảnh, cài đặt nhà)
//         · 'invite' (mời, đổi quyền, gỡ người, dừng chia sẻ). role = null → nhà của mình, không chia sẻ.
export function can(role, action) {
  if (!role || role === 'owner') return true;
  if (action === 'control') return true;
  if (action === 'edit') return role === 'manager';
  return false;
}

// "192.168.1.5" → "http://192.168.1.5:8080"; sai → null
export function normalizeServer(input) {
  let s = String(input ?? '').trim().replace(/\/+$/, '');
  if (!s || /\s/.test(s)) return null;
  if (!/^https?:\/\//i.test(s)) s = `http://${s}`;
  try {
    const u = new URL(s);
    if (!u.hostname || !/^[\w.-]+$/.test(u.hostname)) return null;
    if (!u.port && u.protocol === 'http:') u.port = String(DEFAULT_PORT);
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}

// Đèn đổi bật / tắt, độ sáng, màu giữa 2 bản (để thành viên chỉ gửi phần được phép)
export function lightChanges(before, after) {
  const prev = new Map(before.map((l) => [l.id, l]));
  return after
    .filter((l) => {
      const p = prev.get(l.id);
      return p && (p.on !== l.on || p.kelvin !== l.kelvin || p.lightness !== l.lightness);
    })
    .map(({ id, on, kelvin, lightness }) => ({ id, on, kelvin, lightness }));
}

export class ShareApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Gọi API server. base = "http://192.168.1.5:8080"
export function createShareApi(base, token = null, fetchImpl = globalThis.fetch) {
  async function call(path, { method = 'GET', body } = {}) {
    let res;
    try {
      res = await fetchImpl(base + path, {
        method,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: body === undefined ? undefined : JSON.stringify(body)
      });
    } catch {
      throw new ShareApiError(0, `Không kết nối được server ${base} — laptop đã chạy "npm run server" chưa, hai máy có chung Wi-Fi không?`);
    }
    let data = {};
    try { data = await res.json(); } catch { /* không có nội dung */ }
    if (!res.ok) throw new ShareApiError(res.status, data.error ?? `Lỗi ${res.status}`);
    return data;
  }
  return {
    ping: () => call('/api/ping'),
    createHouse: (ownerName, home) => call('/api/houses', { method: 'POST', body: { ownerName, home } }),
    join: (code, name) => call('/api/join', { method: 'POST', body: { code, name } }),
    getHome: (houseId) => call(`/api/houses/${houseId}`),
    version: (houseId) => call(`/api/houses/${houseId}/version`),
    putHome: (houseId, home) => call(`/api/houses/${houseId}`, { method: 'PUT', body: { home } }),
    patchLights: (houseId, changes) => call(`/api/houses/${houseId}/lights`, { method: 'PATCH', body: { changes } }),
    invite: (houseId, role) => call(`/api/houses/${houseId}/invites`, { method: 'POST', body: { role } }),
    members: (houseId) => call(`/api/houses/${houseId}/members`),
    setRole: (houseId, memberId, role) => call(`/api/houses/${houseId}/members/${memberId}`, { method: 'PATCH', body: { role } }),
    removeMember: (houseId, memberId) => call(`/api/houses/${houseId}/members/${memberId}`, { method: 'DELETE' }),
    stop: (houseId) => call(`/api/houses/${houseId}`, { method: 'DELETE' }),
    eventsUrl: (houseId) => `${base}/api/houses/${houseId}/events?token=${encodeURIComponent(token ?? '')}`
  };
}
