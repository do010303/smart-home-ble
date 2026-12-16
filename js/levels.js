'use strict';

import { cleanName, fitIds, fromTemplate, normalizeLayout } from './layout.js';

// Nhà nhiều tầng (module lõi, không đụng DOM). Mỗi tầng: { id, name, layout } — layout là sơ đồ thường của js/layout.js.
// Cả nhà dùng chung một mạng đèn, cảnh, nút Bật / Tắt toàn nhà: mã phòng và group address không trùng giữa các tầng.

export const MAX_LEVELS = 6;
export const DEFAULT_LEVEL = 'f1';

const strip = ({ reserved, ...layout }) => layout;  // bỏ phần app gắn tạm (mã / group của tầng khác)

export function levelLayouts(levels) { return levels.map((lv) => lv.layout); }

// Mã phòng + group của mọi tầng trừ tầng `exceptId` — gắn vào sơ đồ đang sửa để không cấp trùng.
export function reservedFor(levels, exceptId) {
  const rooms = levels.filter((lv) => lv.id !== exceptId).flatMap((lv) => lv.layout.rooms);
  return { ids: rooms.map((r) => r.id), groups: rooms.map((r) => r.group) };
}

export const allRoomIds = (levels) => levels.flatMap((lv) => lv.layout.rooms.map((r) => r.id));

// Đọc danh sách tầng đã lưu (hoặc 1 sơ đồ của bản cũ → "Tầng 1"). Sửa mã / group trùng giữa các tầng.
export function normalizeLevels(raw, fallbackLayout = null) {
  const list = Array.isArray(raw) && raw.length ? raw.slice(0, MAX_LEVELS) : [{ id: DEFAULT_LEVEL, name: 'Tầng 1', layout: fallbackLayout }];
  const seen = new Set();
  const out = [];
  list.forEach((lv, i) => {
    let id = typeof lv?.id === 'string' && /^[a-z0-9-]{1,12}$/.test(lv.id) ? lv.id : `f${i + 1}`;
    while (seen.has(id)) id = `${id}x`;
    seen.add(id);
    const layout = fitIds(normalizeLayout(lv?.layout ?? fallbackLayout), reservedFor(out, null), id);
    out.push({ id, name: cleanName(lv?.name) || `Tầng ${i + 1}`, layout });
  });
  return out;
}

// Tầng mới: tên "Tầng N" kế tiếp, sơ đồ theo mẫu (mã / group tránh trùng các tầng có sẵn). Quá 6 tầng → null.
export function addLevel(levels, templateId = 'blank') {
  if (levels.length >= MAX_LEVELS) return null;
  let n = 1;
  while (levels.some((lv) => lv.id === `f${n}`)) n += 1;
  const id = `f${n}`;
  let k = levels.length + 1;
  while (levels.some((lv) => lv.name === `Tầng ${k}`)) k += 1;
  const layout = fitIds(fromTemplate(templateId), reservedFor(levels, null), id);
  const level = { id, name: `Tầng ${k}`, layout };
  return { levels: [...levels, level], level };
}

export function renameLevel(levels, id, name) {  // Tên trống → null
  const clean = cleanName(name);
  if (!clean || !levels.some((lv) => lv.id === id)) return null;
  return levels.map((lv) => (lv.id === id ? { ...lv, name: clean } : lv));
}

export function removeLevel(levels, id) {  // Nhà phải còn ít nhất 1 tầng
  if (levels.length <= 1 || !levels.some((lv) => lv.id === id)) return null;
  return levels.filter((lv) => lv.id !== id);
}

// Đặt sơ đồ mới cho một tầng (giữ mã / group không trùng tầng khác).
export function setLevelLayout(levels, id, layout) {
  return levels.map((lv) => (lv.id === id ? { ...lv, layout: fitIds(strip(layout), reservedFor(levels, id), id) } : lv));
}

export const serializeLevels = (levels) => levels.map(({ id, name, layout }) => ({ id, name, layout: strip(layout) }));
