// Kho dữ liệu của server chia sẻ nhà (chạy trên laptop, đóng vai gateway trong nhà).
// Không đụng mạng / file: server.mjs lo HTTP và ghi file; module này test được bằng Node.
//
// Một "nhà chia sẻ" = { id, ownerName, version, home (JSON nhà của chủ, định dạng homemesh-home),
//   members: [{ id, name, role, token, joinedAt }], invites: [{ code, role, expiresAt }] }
// Quyền: owner (chủ nhà) > manager (quản lý: sửa sơ đồ, đèn, cảnh) > member (thành viên: chỉ điều khiển đèn).

import { randomBytes as nodeRandomBytes, randomInt } from 'node:crypto';

export const ROLES = Object.freeze(['owner', 'manager', 'member']);
export const INVITE_ROLES = Object.freeze(['manager', 'member']);
export const INVITE_TTL_MS = 15 * 60 * 1000;   // mã mời dùng 1 lần, hết hạn sau 15 phút
export const MAX_INVITES = 10;
export const MAX_MEMBERS = 20;
const KELVIN = { min: 2700, max: 6500 };

export class ShareError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const canEdit = (role) => role === 'owner' || role === 'manager';
const cleanName = (s) => String(s ?? '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const isHome = (h) => h && typeof h === 'object' && h.format === 'homemesh-home' && Array.isArray(h.lights);
const publicMember = ({ token, ...m }) => m;

export function createStore({
  data = { houses: {} },
  now = () => Date.now(),
  token = () => nodeRandomBytes(24).toString('hex'),
  code = () => String(randomInt(0, 1_000_000)).padStart(6, '0')
} = {}) {
  const houses = data.houses ?? (data.houses = {});

  function auth(houseId, tok) {  // Thành viên ứng với token, không có → 401
    const house = houses[houseId];
    const member = house?.members.find((m) => m.token === tok);
    if (!house || !tok || !member) throw new ShareError(401, 'Không có quyền vào nhà này (mã đã hết hạn hoặc bạn đã bị gỡ)');
    return { house, member };
  }

  const ownerOnly = (member) => { if (member.role !== 'owner') throw new ShareError(403, 'Chỉ chủ nhà làm được việc này'); };
  const bump = (house) => { house.version += 1; house.updatedAt = now(); return house.version; };

  return {
    data,

    // Chủ nhà bật chia sẻ: đưa nhà lên server, nhận token chủ nhà
    createHouse({ ownerName, home }) {
      if (!isHome(home)) throw new ShareError(400, 'Dữ liệu nhà không hợp lệ');
      let id;
      do { id = token().slice(0, 12); } while (houses[id]);
      const owner = { id: 'owner', name: cleanName(ownerName) || 'Chủ nhà', role: 'owner', token: token(), joinedAt: now() };
      houses[id] = { id, ownerName: owner.name, version: 1, updatedAt: now(), home, members: [owner], invites: [] };
      return { houseId: id, token: owner.token, memberId: owner.id, role: 'owner', version: 1 };
    },

    getHome(houseId, tok) {
      const { house, member } = auth(houseId, tok);
      return {
        home: house.home, version: house.version, role: member.role, memberId: member.id, ownerName: house.ownerName,
        ...(member.role === 'owner' ? { members: house.members.map(publicMember) } : {})
      };
    },

    // Chủ nhà / quản lý ghi cả nhà (sơ đồ, đèn, cảnh). Thành viên → 403.
    putHome(houseId, tok, home) {
      const { house, member } = auth(houseId, tok);
      if (!canEdit(member.role)) throw new ShareError(403, 'Thành viên chỉ điều khiển đèn, không sửa được nhà');
      if (!isHome(home)) throw new ShareError(400, 'Dữ liệu nhà không hợp lệ');
      house.home = home;
      return { version: bump(house), by: member.id };
    },

    // Mọi người: bật / tắt, độ sáng, màu của đèn có sẵn (không thêm / xoá đèn, không đổi trường khác)
    patchLights(houseId, tok, changes) {
      const { house, member } = auth(houseId, tok);
      if (!Array.isArray(changes) || changes.length > 200) throw new ShareError(400, 'Danh sách thay đổi không hợp lệ');
      let n = 0;
      changes.forEach((c) => {
        const l = house.home.lights.find((x) => x.id === c?.id);
        if (!l) return;
        if (typeof c.on === 'boolean') l.on = c.on;
        if (Number.isFinite(c.kelvin)) l.kelvin = Math.min(KELVIN.max, Math.max(KELVIN.min, Math.round(c.kelvin)));
        if (Number.isFinite(c.lightness)) l.lightness = Math.min(100, Math.max(0, Math.round(c.lightness)));
        n += 1;
      });
      if (!n) return { version: house.version, by: member.id, changed: 0 };
      return { version: bump(house), by: member.id, changed: n };
    },

    createInvite(houseId, tok, role = 'member') {  // Mã mời 6 số, dùng 1 lần
      const { house, member } = auth(houseId, tok);
      ownerOnly(member);
      if (!INVITE_ROLES.includes(role)) throw new ShareError(400, 'Quyền không hợp lệ');
      house.invites = house.invites.filter((i) => i.expiresAt > now()).slice(-(MAX_INVITES - 1));
      const taken = new Set(Object.values(houses).flatMap((h) => h.invites.map((i) => i.code)));
      let c;
      do { c = code(); } while (taken.has(c));
      const invite = { code: c, role, expiresAt: now() + INVITE_TTL_MS };
      house.invites.push(invite);
      return invite;
    },

    join({ code: c, name }) {  // Khách nhập mã mời → thành viên mới
      const house = Object.values(houses).find((h) => h.invites.some((i) => i.code === String(c) && i.expiresAt > now()));
      if (!house) throw new ShareError(404, 'Mã mời sai hoặc đã hết hạn — nhờ chủ nhà tạo mã mới');
      if (house.members.length >= MAX_MEMBERS) throw new ShareError(409, 'Nhà đã đủ người');
      const invite = house.invites.find((i) => i.code === String(c));
      house.invites = house.invites.filter((i) => i !== invite);
      let id;
      do { id = token().slice(0, 8); } while (house.members.some((m) => m.id === id));
      const m = { id, name: cleanName(name) || 'Khách', role: invite.role, token: token(), joinedAt: now() };
      house.members.push(m);
      bump(house);
      return { houseId: house.id, token: m.token, memberId: m.id, role: m.role, ownerName: house.ownerName, version: house.version };
    },

    members(houseId, tok) {
      const { house, member } = auth(houseId, tok);
      ownerOnly(member);
      return house.members.map(publicMember);
    },

    setRole(houseId, tok, memberId, role) {
      const { house, member } = auth(houseId, tok);
      ownerOnly(member);
      const m = house.members.find((x) => x.id === memberId && x.role !== 'owner');
      if (!m) throw new ShareError(404, 'Không thấy người này');
      if (!INVITE_ROLES.includes(role)) throw new ShareError(400, 'Quyền không hợp lệ');
      m.role = role;
      return { version: bump(house), member: publicMember(m) };
    },

    removeMember(houseId, tok, memberId) {  // Chủ nhà gỡ người, hoặc tự rời nhà (memberId = chính mình)
      const { house, member } = auth(houseId, tok);
      if (member.id !== memberId) ownerOnly(member);
      const m = house.members.find((x) => x.id === memberId && x.role !== 'owner');
      if (!m) throw new ShareError(404, 'Không thấy người này');
      house.members = house.members.filter((x) => x !== m);
      return { version: bump(house), removed: m.id };
    },

    stopSharing(houseId, tok) {  // Chủ nhà dừng chia sẻ: xoá nhà khỏi server, mọi khách bị ngắt
      const { member } = auth(houseId, tok);
      ownerOnly(member);
      delete houses[houseId];
      return { ok: true };
    },

    version(houseId, tok) {  // App Android hỏi định kỳ: có bản mới chưa, quyền của tôi
      const { house, member } = auth(houseId, tok);
      return { version: house.version, role: member.role };
    },

    memberOf(houseId, tok) {  // Dùng cho luồng sự kiện (SSE)
      return auth(houseId, tok).member;
    }
  };
}
