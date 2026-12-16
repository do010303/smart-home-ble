'use strict';

import { roomGroupAddress } from './mesh.js';

// Sơ đồ nhà do người dùng tự thiết kế: phòng (hình chữ nhật), nội thất, vị trí gateway.
// Hệ toạ độ 0–100 như sơ đồ 2D cũ, 1 đơn vị = 0,1 m (khung vẽ 9,6 × 9,6 m).
// Module không đụng DOM: mọi hàm trả về bản sao mới, test được bằng Node.

export const LAYOUT_KEY = 'homemesh-layout-v1';
export const UNIT_M = 0.1;         // 1 đơn vị = 0,1 m
export const GRID = 2;             // bắt lưới 0,2 m
export const MIN_SIZE = 12;        // phòng nhỏ nhất 1,2 m
export const CANVAS = Object.freeze({ min: 4, max: 96 });  // khung vẽ chuẩn (nới ra theo ảnh bản vẽ, xem drawArea)
export const OUTER = Object.freeze({ min: -400, max: 1000 });  // giới hạn cứng toạ độ phòng (ảnh bản vẽ to nhất)
export const MAX_ROOMS = 12;
export const MAX_NAME = 30;
export const MAX_BACKGROUND_CHARS = 2_500_000;  // ảnh bản vẽ (data URL) tối đa ~1,8 MB
const BG_RE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

// Loại phòng: tên mặc định, biểu tượng, sàn, kiểu sáng gợi ý.
export const ROOM_TYPES = Object.freeze({
  living: {
    label: 'Phòng khách', icon: '🛋️', floor: 'wood',
    presets: [
      { id: 'guests', name: 'Đón khách', icon: '✨', kelvin: 5000, lightness: 100 },
      { id: 'tv', name: 'Xem TV', icon: '📺', kelvin: 3000, lightness: 25 },
      { id: 'relax', name: 'Thư giãn', icon: '🛋️', kelvin: 2700, lightness: 45 }
    ]
  },
  bedroom: {
    label: 'Phòng ngủ', icon: '🛏️', floor: 'wood',
    presets: [
      { id: 'read', name: 'Đọc sách', icon: '📖', kelvin: 4000, lightness: 75 },
      { id: 'night', name: 'Ngủ ngon', icon: '🌙', kelvin: 2700, lightness: 8 },
      { id: 'wake', name: 'Thức dậy', icon: '☀️', kelvin: 5000, lightness: 85 }
    ]
  },
  kitchen: {
    label: 'Bếp & Bàn ăn', icon: '🍳', floor: 'tile',
    presets: [
      { id: 'cook', name: 'Nấu ăn', icon: '🍳', kelvin: 5000, lightness: 100 },
      { id: 'dinner', name: 'Bữa tối ấm', icon: '🍽️', kelvin: 3000, lightness: 55 },
      { id: 'late', name: 'Đêm khuya', icon: '🌙', kelvin: 2700, lightness: 20 }
    ]
  },
  office: {
    label: 'Phòng làm việc', icon: '💻', floor: 'wood',
    presets: [
      { id: 'focus', name: 'Tập trung', icon: '⚡', kelvin: 6500, lightness: 100 },
      { id: 'meeting', name: 'Họp online', icon: '🎥', kelvin: 4500, lightness: 85 },
      { id: 'break', name: 'Nghỉ ngơi', icon: '☕', kelvin: 3000, lightness: 40 }
    ]
  },
  kids: {
    label: 'Phòng trẻ em', icon: '🧸', floor: 'wood',
    presets: [
      { id: 'study', name: 'Học bài', icon: '✏️', kelvin: 5000, lightness: 95 },
      { id: 'play', name: 'Vui chơi', icon: '🎈', kelvin: 4000, lightness: 80 },
      { id: 'sleep', name: 'Ngủ ngon', icon: '🌙', kelvin: 2700, lightness: 5 }
    ]
  },
  bathroom: {
    label: 'Phòng tắm', icon: '🛁', floor: 'tile',
    presets: [
      { id: 'bright', name: 'Sáng rõ', icon: '💡', kelvin: 5000, lightness: 100 },
      { id: 'spa', name: 'Thư giãn', icon: '🛁', kelvin: 2700, lightness: 40 },
      { id: 'night', name: 'Đêm', icon: '🌙', kelvin: 2700, lightness: 10 }
    ]
  },
  balcony: {
    label: 'Ban công', icon: '🌿', floor: 'tile',
    presets: [
      { id: 'evening', name: 'Buổi tối', icon: '🌆', kelvin: 3000, lightness: 50 },
      { id: 'party', name: 'Tiệc nhỏ', icon: '🎉', kelvin: 4000, lightness: 90 },
      { id: 'guard', name: 'Đèn canh', icon: '🔦', kelvin: 4000, lightness: 15 }
    ]
  },
  hall: {
    label: 'Hành lang', icon: '🚪', floor: 'wood',
    presets: [
      { id: 'walk', name: 'Đi lại', icon: '🚶', kelvin: 4000, lightness: 70 },
      { id: 'night', name: 'Đêm', icon: '🌙', kelvin: 2700, lightness: 10 },
      { id: 'welcome', name: 'Về nhà', icon: '🏠', kelvin: 3500, lightness: 85 }
    ]
  }
});

// Nội thất của nhà mẫu (giữ nguyên từ bản 1.x).
const DEMO_FURNITURE = [
  { room: 'bedroom', type: 'rug', x: 22, y: 20, w: 16, h: 22 },
  { room: 'bedroom', type: 'bed', x: 5, y: 22, w: 21, h: 16, side: 'left' },
  { room: 'bedroom', type: 'nightstand', x: 5, y: 16, w: 5, h: 5 },
  { room: 'bedroom', type: 'nightstand', x: 5, y: 39, w: 5, h: 5 },
  { room: 'bedroom', type: 'wardrobe', x: 34, y: 5, w: 13, h: 6, side: 'top' },
  { room: 'bedroom', type: 'plant', x: 41, y: 41, w: 5, h: 5 },
  { room: 'kitchen', type: 'fridge', x: 89, y: 5, w: 7, h: 7, side: 'right' },
  { room: 'kitchen', type: 'counter', x: 89, y: 12, w: 7, h: 26, side: 'right' },
  { room: 'kitchen', type: 'stove', x: 90, y: 15, w: 5, h: 6 },
  { room: 'kitchen', type: 'sink', x: 90, y: 27, w: 5, h: 6 },
  { room: 'kitchen', type: 'table', x: 58, y: 21, w: 18, h: 10 },
  { room: 'kitchen', type: 'chair', x: 60, y: 16, w: 5, h: 4.5, side: 'top' },
  { room: 'kitchen', type: 'chair', x: 69, y: 16, w: 5, h: 4.5, side: 'top' },
  { room: 'kitchen', type: 'chair', x: 60, y: 31.5, w: 5, h: 4.5, side: 'bottom' },
  { room: 'kitchen', type: 'chair', x: 69, y: 31.5, w: 5, h: 4.5, side: 'bottom' },
  { room: 'living', type: 'rug', x: 10, y: 70, w: 26, h: 18 },
  { room: 'living', type: 'tv', x: 12, y: 61, w: 22, h: 4, side: 'top' },
  { room: 'living', type: 'table', x: 16, y: 75, w: 13, h: 7, low: true },
  { room: 'living', type: 'sofa', x: 9, y: 87, w: 28, h: 8, side: 'bottom' },
  { room: 'living', type: 'armchair', x: 38, y: 72, w: 8, h: 9, side: 'right' },
  { room: 'living', type: 'plant', x: 41, y: 89, w: 5, h: 5 },
  { room: 'office', type: 'desk', x: 59, y: 62, w: 19, h: 8 },
  { room: 'office', type: 'chair', x: 66, y: 71, w: 5.5, h: 5, side: 'bottom' },
  { room: 'office', type: 'shelf', x: 91, y: 60, w: 5, h: 26, side: 'right' },
  { room: 'office', type: 'armchair', x: 56, y: 85, w: 9, h: 9, side: 'left' },
  { room: 'office', type: 'plant', x: 52, y: 61, w: 5, h: 5 }
];

const R = (id, type, x, y, w, h, name) => ({ id, type, name: name ?? ROOM_TYPES[type].label, bounds: { x, y, w, h } });

// Mẫu nhà để khách hàng bắt đầu nhanh.
export const TEMPLATES = Object.freeze({
  demo: {
    label: 'Căn hộ mẫu 4 phòng', desc: 'Khách, ngủ, bếp, làm việc · có sẵn nội thất',
    rooms: [R('living', 'living', 4, 50, 44, 46), R('bedroom', 'bedroom', 4, 4, 44, 46),
      R('kitchen', 'kitchen', 48, 4, 48, 46), R('office', 'office', 48, 50, 48, 46)],
    furniture: DEMO_FURNITURE
  },
  apt1: {
    label: 'Căn hộ 1 phòng ngủ', desc: 'Khách liền bếp, 1 ngủ, 1 tắm',
    rooms: [R('living', 'living', 4, 46, 60, 50), R('kitchen', 'kitchen', 64, 46, 32, 50),
      R('bedroom', 'bedroom', 4, 4, 52, 42), R('bathroom', 'bathroom', 56, 4, 24, 26), R('balcony', 'balcony', 80, 4, 16, 42)],
    furniture: []
  },
  apt2: {
    label: 'Căn hộ 2 phòng ngủ', desc: 'Khách, bếp, 2 ngủ, 1 tắm',
    rooms: [R('living', 'living', 4, 52, 56, 44), R('kitchen', 'kitchen', 60, 52, 36, 44),
      R('bedroom', 'bedroom', 4, 4, 40, 36, 'Phòng ngủ chính'), R('kids', 'kids', 56, 4, 40, 36),
      R('bathroom', 'bathroom', 44, 4, 12, 24), R('hall', 'hall', 4, 40, 92, 12)],
    furniture: []
  },
  studio: {
    label: 'Studio', desc: '1 không gian chính, bếp nhỏ, tắm',
    rooms: [R('living', 'living', 4, 4, 64, 92, 'Không gian chính'), R('bathroom', 'bathroom', 68, 4, 28, 30),
      R('kitchen', 'kitchen', 68, 34, 28, 62, 'Bếp')],
    furniture: []
  },
  blank: {
    label: 'Tự vẽ từ đầu', desc: 'Bắt đầu với 1 phòng, tự thêm và kéo thả',
    rooms: [R('living', 'living', 20, 20, 50, 40)],
    furniture: []
  }
});

const clone = (v) => JSON.parse(JSON.stringify(v));
// Tên phòng do người dùng gõ: bỏ ký tự HTML để chèn an toàn vào giao diện.
export const cleanName = (s) => String(s ?? '').replace(/[<>"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
export const snap = (v) => Math.round(v / GRID) * GRID;  // Bắt lưới

export function overlaps(a, b) {  // Hai phòng chồng lên nhau (chạm cạnh thì không tính)
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

export function inCanvas(b, area = { x: CANVAS.min, y: CANVAS.min, w: CANVAS.max - CANVAS.min, h: CANVAS.max - CANVAS.min }) {  // Phòng nằm trong vùng
  return b.x >= area.x && b.y >= area.y && b.x + b.w <= area.x + area.w && b.y + b.h <= area.y + area.h;
}

// Vùng được vẽ phòng: khung chuẩn 4–96, nới ra để phủ hết ảnh bản vẽ (ảnh phóng to / dời ra ngoài khung
// thì phòng vẫn kéo tới mọi chỗ trên ảnh được — khớp phòng theo bản vẽ, không giới hạn bề rộng phòng).
export function drawArea(layout) {
  let [x0, y0, x1, y1] = [CANVAS.min, CANVAS.min, CANVAS.max, CANVAS.max];
  const bg = layout?.background;
  if (bg) {
    const b = bgBox(bg);
    [x0, y0, x1, y1] = [Math.min(x0, snap(b.x)), Math.min(y0, snap(b.y)), Math.max(x1, snap(b.x + b.w)), Math.max(y1, snap(b.y + b.h))];
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function overflow(b, a) {  // Phần phòng thò ra ngoài vùng a (0 = nằm gọn trong)
  return Math.max(0, a.x - b.x) + Math.max(0, a.y - b.y)
    + Math.max(0, b.x + b.w - a.x - a.w) + Math.max(0, b.y + b.h - a.y - a.h);
}

export function contains(b, x, y) {  // Điểm nằm trong phòng (tính cả cạnh)
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}

export const roomAt = (rooms, x, y) => rooms.find((r) => contains(r.bounds, x, y)) ?? null;  // Phòng chứa điểm

export function nearestRoom(rooms, x, y) {  // Phòng gần điểm nhất (tính tới mép)
  let best = null;
  let bestD = Infinity;
  rooms.forEach((r) => {
    const b = r.bounds;
    const dx = Math.max(b.x - x, 0, x - (b.x + b.w));
    const dy = Math.max(b.y - y, 0, y - (b.y + b.h));
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = r; }
  });
  return best;
}

export function clampInto(b, x, y, pad = 3) {  // Kéo điểm vào trong phòng, cách mép pad
  const px = Math.min(pad, b.w / 2);
  const py = Math.min(pad, b.h / 2);
  return {
    x: Math.round(Math.min(b.x + b.w - px, Math.max(b.x + px, x)) * 10) / 10,
    y: Math.round(Math.min(b.y + b.h - py, Math.max(b.y + py, y)) * 10) / 10
  };
}

export function bboxOf(rooms) {  // Khung bao quanh mọi phòng
  if (!rooms.length) return { x: CANVAS.min, y: CANVAS.min, w: 0, h: 0 };
  const x0 = Math.min(...rooms.map((r) => r.bounds.x));
  const y0 = Math.min(...rooms.map((r) => r.bounds.y));
  const x1 = Math.max(...rooms.map((r) => r.bounds.x + r.bounds.w));
  const y1 = Math.max(...rooms.map((r) => r.bounds.y + r.bounds.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// Tường: 4 cạnh mỗi phòng, cạnh chung giữa 2 phòng chỉ giữ 1 lần.
export function wallsOf(rooms) {
  const seen = new Set();
  const out = [];
  rooms.forEach(({ bounds: b }) => {
    [[b.x, b.y, b.x + b.w, b.y], [b.x, b.y + b.h, b.x + b.w, b.y + b.h], [b.x, b.y, b.x, b.y + b.h], [b.x + b.w, b.y, b.x + b.w, b.y + b.h]]
      .forEach((s) => {
        const key = s.join(',');
        if (!seen.has(key)) { seen.add(key); out.push(s); }
      });
  });
  return out;
}

// Kiểm tra toàn bộ sơ đồ. Trả mảng lỗi tiếng Việt (rỗng = hợp lệ).
export function validateLayout(layout) {
  const errors = [];
  const rooms = layout?.rooms;
  if (!Array.isArray(rooms) || rooms.length === 0) return ['Nhà cần ít nhất 1 phòng'];
  if (rooms.length > MAX_ROOMS) errors.push(`Tối đa ${MAX_ROOMS} phòng`);
  const ids = new Set();
  rooms.forEach((r, i) => {
    const b = r?.bounds;
    const label = r?.name || `Phòng ${i + 1}`;
    if (!r?.id || ids.has(r.id)) errors.push(`${label}: mã phòng trống hoặc bị trùng`);
    ids.add(r?.id);
    if (!String(r?.name ?? '').trim()) errors.push(`Phòng ${i + 1}: chưa có tên`);
    if (String(r?.name ?? '').length > MAX_NAME) errors.push(`${label}: tên dài quá ${MAX_NAME} ký tự`);
    if (!ROOM_TYPES[r?.type]) errors.push(`${label}: loại phòng không hợp lệ`);
    if (!b || ![b.x, b.y, b.w, b.h].every(Number.isFinite)) { errors.push(`${label}: thiếu kích thước`); return; }
    if (b.w < MIN_SIZE || b.h < MIN_SIZE) errors.push(`${label}: nhỏ hơn ${MIN_SIZE * UNIT_M} m`);
    if (!inCanvas(b, { x: OUTER.min, y: OUTER.min, w: OUTER.max - OUTER.min, h: OUTER.max - OUTER.min })) errors.push(`${label}: nằm ngoài khung vẽ`);
  });
  for (let i = 0; i < rooms.length; i += 1) {
    for (let j = i + 1; j < rooms.length; j += 1) {
      if (rooms[i]?.bounds && rooms[j]?.bounds && overlaps(rooms[i].bounds, rooms[j].bounds)) {
        errors.push(`${rooms[i].name} chồng lên ${rooms[j].name}`);
      }
    }
  }
  return errors;
}

// Mỗi phòng một group address riêng, giữ group cũ nếu có. reserved: group đã dùng ở tầng khác (nhà nhiều tầng).
function assignGroups(rooms, reserved = []) {
  const used = new Set([...reserved, ...rooms.map((r) => r.group).filter(Number.isInteger)]);
  let i = 0;
  return rooms.map((r) => {
    if (Number.isInteger(r.group)) return r;
    while (used.has(roomGroupAddress(i))) i += 1;
    used.add(roomGroupAddress(i));
    return { ...r, group: roomGroupAddress(i) };
  });
}

// Nhà nhiều tầng: mỗi tầng một sơ đồ, nhưng mã phòng và group address phải khác nhau trên cả nhà
// (đèn, cảnh trỏ tới phòng bằng mã). layout.reserved = { ids, groups } của các tầng khác — app gắn vào sơ đồ
// tầng đang xem để addRoom / duplicateRoom không cấp trùng; không lưu xuống bộ nhớ.
const idTaken = (layout, id) => layout.rooms.some((r) => r.id === id) || (layout.reserved?.ids ?? []).includes(id);

// Đổi mã phòng / group trùng với tầng khác (khi tạo tầng mới từ mẫu, tải nhà cũ). prefix: thêm trước mã trùng.
export function fitIds(layout, reserved = { ids: [], groups: [] }, prefix = 'f') {
  const ids = new Set(reserved.ids);
  const map = {};
  const rooms = layout.rooms.map((r) => {
    let id = r.id;
    if (ids.has(id)) {
      let k = 2;
      id = `${prefix}-${r.id}`;
      while (ids.has(id) || layout.rooms.some((x) => x.id === id && x !== r)) id = `${prefix}${k++}-${r.id}`;
      map[r.id] = id;
    }
    ids.add(id);
    return { ...r, id, group: (reserved.groups ?? []).includes(r.group) ? undefined : r.group };
  });
  return {
    ...layout,
    rooms: assignGroups(rooms, reserved.groups ?? []),
    furniture: layout.furniture.map((f) => (map[f.room] ? { ...f, room: map[f.room] } : f))
  };
}

export function fromTemplate(id) {  // Sơ đồ mới từ mẫu
  const t = TEMPLATES[id] ?? TEMPLATES.demo;
  const rooms = assignGroups(clone(t.rooms));
  const box = bboxOf(rooms);
  return {
    version: 1,
    template: TEMPLATES[id] ? id : 'demo',
    rooms,
    furniture: clone(t.furniture),
    gateway: { x: snap(box.x + box.w / 2), y: snap(box.y + box.h / 2) }
  };
}

// Dữ liệu đọc từ localStorage / file: hỏng thì dùng nhà mẫu, thiếu group thì cấp mới.
export function normalizeLayout(raw) {
  if (!raw || validateLayout(raw).length) return fromTemplate('demo');
  const rooms = assignGroups(raw.rooms.map((r) => ({ id: String(r.id), type: r.type, name: cleanName(r.name) || ROOM_TYPES[r.type].label, group: r.group, bounds: { ...r.bounds } })));
  const ids = new Set(rooms.map((r) => r.id));
  const furniture = Array.isArray(raw.furniture) ? raw.furniture.filter((f) => ids.has(f?.room)) : [];
  const box = bboxOf(rooms);
  const gw = raw.gateway && Number.isFinite(raw.gateway.x) && Number.isFinite(raw.gateway.y) ? raw.gateway : null;
  const background = cleanBackground(raw.background);
  return {
    version: 1,
    template: raw.template ?? 'custom',
    rooms,
    furniture,
    ...(background ? { background } : {}),
    gateway: gw ? { x: Math.min(OUTER.max, Math.max(OUTER.min, gw.x)), y: Math.min(OUTER.max, Math.max(OUTER.min, gw.y)) } : { x: snap(box.x + box.w / 2), y: snap(box.y + box.h / 2) }
  };
}

// Thông tin tính thêm cho giao diện: biểu tượng, sàn, vị trí nhãn (không tính diện tích — sơ đồ chỉ cần khớp bản vẽ).
export function deriveRoom(r) {
  const t = ROOM_TYPES[r.type] ?? ROOM_TYPES.living;
  return { ...r, icon: t.icon, floor: t.floor, labelPos: { x: r.bounds.x + r.bounds.w / 2, y: r.bounds.y + 7 } };
}

// Bản sao mới nếu hợp lệ, không thì null. changed: phòng vừa dời / đổi cỡ / thêm — phải nằm trong vùng vẽ
// (phòng đã thò ra ngoài, vd. sau khi thu nhỏ ảnh, vẫn sửa được miễn không thò ra thêm).
const commit = (layout, rooms, furniture = layout.furniture, changed = null) => {
  const next = { ...layout, template: 'custom', rooms, furniture };
  if (validateLayout(next).length) return null;
  if (changed) {
    const area = drawArea(next);
    const now = rooms.find((r) => r.id === changed)?.bounds;
    const was = layout.rooms.find((r) => r.id === changed)?.bounds;
    if (now && overflow(now, area) > (was ? overflow(was, area) : 0)) return null;
  }
  return next;
};

export function moveRoom(layout, id, dx, dy) {  // Dời phòng (nội thất đi theo); chồng phòng khác / ra ngoài → null
  const room = layout.rooms.find((r) => r.id === id);
  if (!room) return null;
  const sdx = snap(dx);
  const sdy = snap(dy);
  if (!sdx && !sdy) return layout;
  const rooms = layout.rooms.map((r) => (r.id === id ? { ...r, bounds: { ...r.bounds, x: r.bounds.x + sdx, y: r.bounds.y + sdy } } : r));
  const furniture = layout.furniture.map((f) => (f.room === id ? { ...f, x: f.x + sdx, y: f.y + sdy } : f));
  return commit(layout, rooms, furniture, id);
}

export function resizeRoom(layout, id, w, h) {  // Đổi kích thước (kéo góc dưới phải); nội thất không còn vừa bị bỏ
  const room = layout.rooms.find((r) => r.id === id);
  if (!room) return null;
  const bounds = { ...room.bounds, w: Math.max(MIN_SIZE, snap(w)), h: Math.max(MIN_SIZE, snap(h)) };
  const rooms = layout.rooms.map((r) => (r.id === id ? { ...r, bounds } : r));
  const furniture = layout.furniture.filter((f) => f.room !== id
    || (f.x >= bounds.x && f.y >= bounds.y && f.x + f.w <= bounds.x + bounds.w && f.y + f.h <= bounds.y + bounds.h));
  return commit(layout, rooms, furniture, id);
}

// Kéo cạnh / góc: edges gồm n (trên), s (dưới), w (trái), e (phải), ví dụ "w", "se".
// Cạnh được kéo bắt lưới, cạnh đối diện đứng yên; nhỏ hơn 1,2 m thì dừng ở 1,2 m. Chồng phòng / ra ngoài khung → null.
export function resizeRoomEdges(layout, id, edges, dx, dy) {
  const room = layout.rooms.find((r) => r.id === id);
  if (!room || !/^[nswe]{1,2}$/.test(edges)) return null;
  const b = room.bounds;
  let [x0, y0, x1, y1] = [b.x, b.y, b.x + b.w, b.y + b.h];
  if (edges.includes('w')) x0 = Math.min(snap(x0 + dx), x1 - MIN_SIZE);
  if (edges.includes('e')) x1 = Math.max(snap(x1 + dx), x0 + MIN_SIZE);
  if (edges.includes('n')) y0 = Math.min(snap(y0 + dy), y1 - MIN_SIZE);
  if (edges.includes('s')) y1 = Math.max(snap(y1 + dy), y0 + MIN_SIZE);
  const bounds = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  if (bounds.x === b.x && bounds.y === b.y && bounds.w === b.w && bounds.h === b.h) return layout;
  const rooms = layout.rooms.map((r) => (r.id === id ? { ...r, bounds } : r));
  const furniture = layout.furniture.filter((f) => f.room !== id
    || (f.x >= bounds.x && f.y >= bounds.y && f.x + f.w <= bounds.x + bounds.w && f.y + f.h <= bounds.y + bounds.h));
  return commit(layout, rooms, furniture, id);
}

export function updateRoom(layout, id, { name, type }) {  // Đổi tên / loại phòng
  const rooms = layout.rooms.map((r) => {
    if (r.id !== id) return r;
    const next = { ...r };
    if (type !== undefined && ROOM_TYPES[type]) {
      // Tên đang là tên mặc định của loại cũ → đổi theo loại mới
      if (r.name === ROOM_TYPES[r.type]?.label) next.name = ROOM_TYPES[type].label;
      next.type = type;
    }
    if (name !== undefined) next.name = cleanName(name);
    return next;
  });
  return commit(layout, rooms);
}

// Thêm phòng: tìm chỗ trống đầu tiên (thử cỡ lớn trước). Hết chỗ → null.
// scale: phóng cỡ phòng mới theo khung đang xem (ảnh bản vẽ to → phòng mới to theo); within: vùng đang xem —
// tìm chỗ trống trong đó trước để phòng mới hiện ngay trước mắt.
export function addRoom(layout, type = 'living', { scale = 1, within = null } = {}) {
  if (!ROOM_TYPES[type] || layout.rooms.length >= MAX_ROOMS) return null;
  let n = 1;
  while (idTaken(layout, `${type}-${n}`)) n += 1;
  const id = `${type}-${n}`;
  const sameType = layout.rooms.filter((r) => r.type === type).length;
  const name = sameType ? `${ROOM_TYPES[type].label} ${sameType + 1}` : ROOM_TYPES[type].label;
  const area = drawArea(layout);
  const sizes = [...new Set([30, 24, 20, 16, MIN_SIZE].map((v) => Math.max(MIN_SIZE, snap(v * scale))))].sort((a, b) => b - a);
  const zones = [area];
  if (within) {  // vùng đang xem ∩ vùng vẽ, bắt lưới
    const x0 = snap(Math.max(area.x, within.x) + GRID / 2);
    const y0 = snap(Math.max(area.y, within.y) + GRID / 2);
    const x1 = Math.min(area.x + area.w, within.x + within.w);
    const y1 = Math.min(area.y + area.h, within.y + within.h);
    if (x1 > x0 && y1 > y0) zones.unshift({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
  }
  // Vùng đang xem hết chỗ → chỗ trống gần giữa vùng đang xem nhất (không nhảy ra góc xa của ảnh)
  const cx = within ? within.x + within.w / 2 : area.x;
  const cy = within ? within.y + within.h / 2 : area.y;
  for (const [i, zone] of zones.entries()) {
    const step = Math.max(GRID, snap(Math.max(zone.w, zone.h) / 60));  // vùng rất rộng: bước thưa hơn cho nhanh
    for (const size of sizes) {
      const spots = [];
      for (let y = zone.y; y + size <= zone.y + zone.h; y += step) {
        for (let x = zone.x; x + size <= zone.x + zone.w; x += step) spots.push({ x, y, w: size, h: size });
      }
      if (within && i === zones.length - 1) spots.sort((a, b) => Math.hypot(a.x + size / 2 - cx, a.y + size / 2 - cy) - Math.hypot(b.x + size / 2 - cx, b.y + size / 2 - cy));
      for (const bounds of spots) {
        if (layout.rooms.some((r) => overlaps(r.bounds, bounds))) continue;
        const [room] = assignGroups([...layout.rooms, { id, type, name, bounds }], layout.reserved?.groups).slice(-1);
        const next = commit(layout, [...layout.rooms, room], layout.furniture, id);
        if (next) return { layout: next, room };
      }
    }
  }
  return null;
}

// Nhân bản phòng (nút ⧉): cùng loại, cùng cỡ, cùng nội thất, chưa có đèn. Đặt sát bên phải / dưới / trái / trên
// phòng gốc, hết chỗ thì tìm chỗ trống trong vùng vẽ. Tên: "Phòng ngủ" → "Phòng ngủ 2" (bỏ số cũ ở cuối rồi đánh số tiếp).
export function duplicateRoom(layout, id) {
  const src = layout.rooms.find((r) => r.id === id);
  if (!src || layout.rooms.length >= MAX_ROOMS) return null;
  let n = 1;
  while (idTaken(layout, `${src.type}-${n}`)) n += 1;
  const newId = `${src.type}-${n}`;
  const base = src.name.replace(/\s+\d+$/, '');
  let k = 2;
  while (layout.rooms.some((r) => r.name === `${base} ${k}`)) k += 1;
  const name = cleanName(`${base} ${k}`);
  const b = src.bounds;
  const area = drawArea(layout);
  const beside = [[b.x + b.w, b.y], [b.x, b.y + b.h], [b.x - b.w, b.y], [b.x, b.y - b.h]];
  const grid = [];
  for (let y = area.y; y + b.h <= area.y + area.h; y += GRID) {
    for (let x = area.x; x + b.w <= area.x + area.w; x += GRID) grid.push([x, y]);
  }
  // 1) sát phòng gốc, trong vùng vẽ  2) chỗ trống bất kỳ trong vùng vẽ  3) sát phòng gốc, ra ngoài khung (sơ đồ nới theo)
  const tries = [...beside.map((s) => [s, true]), ...grid.map((s) => [s, true]), ...beside.map((s) => [s, false])];
  for (const [[x, y], inside] of tries) {
    const bounds = { x, y, w: b.w, h: b.h };
    if (layout.rooms.some((r) => overlaps(r.bounds, bounds))) continue;
    const [room] = assignGroups([...layout.rooms, { id: newId, type: src.type, name, bounds }], layout.reserved?.groups).slice(-1);
    const copies = layout.furniture.filter((f) => f.room === id).map((f) => ({ ...f, room: newId, x: f.x + x - b.x, y: f.y + y - b.y }));
    const next = commit(layout, [...layout.rooms, room], [...layout.furniture, ...copies], inside ? newId : null);
    if (next) return { layout: next, room };
  }
  return null;
}

export function removeRoom(layout, id) {  // Xoá phòng (giữ tối thiểu 1 phòng)
  if (layout.rooms.length <= 1) return null;
  return commit(layout, layout.rooms.filter((r) => r.id !== id), layout.furniture.filter((f) => f.room !== id));
}

// Sau khi sơ đồ đổi: đèn nằm ngoài phòng của nó được gán phòng chứa nó (hoặc gần nhất) và kéo vào trong.
// Trả { lights, moved: [{ id, from, to }] } để app gửi lệnh đổi group cho đèn đổi phòng.
export function relocateLights(lights, rooms) {
  const moved = [];
  const out = lights.map((l) => {
    const own = rooms.find((r) => r.id === l.room);
    if (own && contains(own.bounds, l.fx, l.fy)) return l;
    const target = roomAt(rooms, l.fx, l.fy) ?? own ?? nearestRoom(rooms, l.fx, l.fy);
    const p = clampInto(target.bounds, l.fx, l.fy);
    if (target.id !== l.room) moved.push({ id: l.id, from: l.room, to: target.id });
    return { ...l, room: target.id, fx: p.x, fy: p.y };
  });
  return { lights: out, moved };
}

// ---- Ảnh bản vẽ làm nền

// Ảnh nền: chỉ nhận data URL ảnh png / jpeg / webp (không link ngoài, không SVG có script).
// ratio: rộng / cao của ảnh; box: vị trí & cỡ ảnh trên sơ đồ (khách kéo, phóng to / thu nhỏ để khớp phòng).
export const BG_BOX = Object.freeze({ min: 10, max: 600, reach: 400 });  // cạnh ảnh 1–60 m; được ra ngoài khung để căn
export function cleanBackground(bg) {
  if (!bg || typeof bg.src !== 'string' || bg.src.length > MAX_BACKGROUND_CHARS || !BG_RE.test(bg.src)) return null;
  const o = Number(bg.opacity);
  const r = Number(bg.ratio);
  const out = {
    src: bg.src,
    opacity: Number.isFinite(o) ? Math.min(1, Math.max(0.1, Math.round(o * 100) / 100)) : 0.5,
    ratio: Number.isFinite(r) && r >= 0.1 && r <= 10 ? Math.round(r * 1000) / 1000 : 1
  };
  const b = bg.box;
  if (b && [b.x, b.y, b.w].every(Number.isFinite) && b.w >= BG_BOX.min && b.w <= BG_BOX.max
    && Math.abs(b.x) <= BG_BOX.reach && Math.abs(b.y) <= BG_BOX.reach) {
    const w = Math.round(b.w * 10) / 10;
    out.box = { x: Math.round(b.x * 10) / 10, y: Math.round(b.y * 10) / 10, w, h: Math.round((w / out.ratio) * 10) / 10 };
  }
  return out;
}

// Chỗ đặt ảnh: khách đã chỉnh thì theo box, chưa thì vừa khung vẽ (giữ tỉ lệ, căn giữa).
export function bgBox(bg) {
  if (bg.box) return bg.box;
  const size = CANVAS.max - CANVAS.min;
  const w = bg.ratio >= 1 ? size : size * bg.ratio;
  const h = w / bg.ratio;
  return { x: CANVAS.min + (size - w) / 2, y: CANVAS.min + (size - h) / 2, w, h };
}

// Dời / đổi cỡ ảnh (giữ tỉ lệ). scale quanh tâm ảnh. Ngoài giới hạn → giữ nguyên.
export function moveBackground(layout, dx, dy) {
  const bg = layout.background;
  if (!bg) return null;
  const b = bgBox(bg);
  return setBackground(layout, { box: { x: b.x + dx, y: b.y + dy, w: b.w } }) ?? layout;
}
export function scaleBackground(layout, factor, anchor = 'center') {
  const bg = layout.background;
  if (!bg) return null;
  const b = bgBox(bg);
  const w = Math.min(BG_BOX.max, Math.max(BG_BOX.min, b.w * factor));
  const h = w / bg.ratio;
  const x = anchor === 'center' ? b.x + (b.w - w) / 2 : b.x;
  const y = anchor === 'center' ? b.y + (b.h - h) / 2 : b.y;
  return setBackground(layout, { box: { x, y, w } }) ?? layout;
}
// Kéo cạnh / góc khung ảnh: phóng to / thu nhỏ giữ tỉ lệ, cạnh (góc) đối diện đứng yên.
export function resizeBackgroundEdges(layout, edges, dx, dy) {
  const bg = layout.background;
  if (!bg || !/^[nswe]{1,2}$/.test(edges)) return null;
  const b = bgBox(bg);
  const horiz = edges.includes('e') ? dx : edges.includes('w') ? -dx : null;
  const vert = edges.includes('s') ? dy : edges.includes('n') ? -dy : null;
  // Góc: theo hướng kéo nhiều hơn; cạnh: theo đúng chiều của cạnh đó
  const byWidth = vert === null || (horiz !== null && Math.abs(horiz) >= Math.abs(vert * bg.ratio));
  const w = Math.min(BG_BOX.max, Math.max(BG_BOX.min, byWidth ? b.w + horiz : (b.h + vert) * bg.ratio));
  const h = w / bg.ratio;
  const x = edges.includes('w') ? b.x + b.w - w : edges.includes('e') ? b.x : b.x + (b.w - w) / 2;
  const y = edges.includes('n') ? b.y + b.h - h : edges.includes('s') ? b.y : b.y + (b.h - h) / 2;
  return setBackground(layout, { box: { x, y, w } }) ?? layout;
}

export function fitBackground(layout) {  // Về vừa khung vẽ
  const bg = layout.background;
  if (!bg) return null;
  const { box, ...rest } = bg;
  return { ...layout, template: 'custom', background: rest };
}

export function setBackground(layout, bg) {  // Đặt / đổi độ đậm / bỏ ảnh nền (bg = null). Ảnh lỗi → null
  const { background, ...rest } = layout;
  if (bg === null) return { ...rest, template: 'custom' };
  const clean = cleanBackground({ ...background, ...bg });
  return clean ? { ...rest, template: 'custom', background: clean } : null;
}

// Lịch sử để Hoàn tác / Làm lại (tối đa 30 bước).
export function createHistory(limit = 30) {
  const undo = [];
  const redo = [];
  return {
    push(snapshot) { undo.push(clone(snapshot)); if (undo.length > limit) undo.shift(); redo.length = 0; },
    undo(current) { if (!undo.length) return null; redo.push(clone(current)); return undo.pop(); },
    redo(current) { if (!redo.length) return null; undo.push(clone(current)); return redo.pop(); },
    get canUndo() { return undo.length > 0; },
    get canRedo() { return redo.length > 0; },
    clear() { undo.length = 0; redo.length = 0; }
  };
}
