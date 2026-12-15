'use strict';

import { cleanName } from './layout.js';

// Cảnh ánh sáng: 6 cảnh mặc định (sửa được, không xoá được) + cảnh người dùng tự tạo.
// Scene Recall gửi số cảnh (id) → đèn tự đổi theo bản lưu trong Scene Server của nó.
// Module không đụng DOM: mọi hàm trả về mảng mới, test được bằng Node.

export const MAX_SCENES = 24;
export const KELVIN_RANGE = Object.freeze({ min: 2700, max: 6500 });
export const SCENE_ICONS = Object.freeze(['🌙', '📖', '⚡', '🎬', '☀️', '😴', '🎉', '🍽️', '🧘', '💡', '🌿', '❤️']);

export const DEFAULT_SCENES = Object.freeze([
  { id: 1, name: 'Thư giãn', icon: '🌙', kelvin: 2700, lightness: 35, off: false, desc: 'Ánh vàng ấm, dịu mắt' },
  { id: 2, name: 'Đọc sách', icon: '📖', kelvin: 5000, lightness: 90, off: false, desc: 'Trắng sáng, rõ chữ' },
  { id: 3, name: 'Làm việc', icon: '⚡', kelvin: 6500, lightness: 100, off: false, desc: 'Ánh sáng ngày, tập trung' },
  { id: 4, name: 'Xem phim', icon: '🎬', kelvin: 3000, lightness: 15, off: false, desc: 'Tối nhẹ, ấm' },
  { id: 5, name: 'Buổi sáng', icon: '☀️', kelvin: 4500, lightness: 80, off: false, desc: 'Trung tính, tỉnh táo' },
  { id: 6, name: 'Đi ngủ', icon: '😴', kelvin: 2700, lightness: 0, off: true, desc: 'Tắt toàn bộ đèn' }
].map((s) => Object.freeze({ ...s, rooms: Object.freeze([]), builtin: true })));

const isBuiltinId = (id) => DEFAULT_SCENES.some((d) => d.id === id);
const clampInt = (v, min, max, fallback) => (Number.isFinite(Number(v)) ? Math.min(max, Math.max(min, Math.round(Number(v)))) : fallback);

// Kiểm tra dữ liệu người dùng nhập. Trả mảng lỗi tiếng Việt (rỗng = hợp lệ).
export function validateScene(input) {
  const errors = [];
  if (!cleanName(input?.name)) errors.push('Đặt tên cho cảnh');
  if (!input?.off) {
    const k = Number(input?.kelvin);
    if (!Number.isFinite(k) || k < KELVIN_RANGE.min || k > KELVIN_RANGE.max) errors.push(`Màu ánh sáng phải trong ${KELVIN_RANGE.min}–${KELVIN_RANGE.max} K`);
    const l = Number(input?.lightness);
    if (!Number.isFinite(l) || l < 1 || l > 100) errors.push('Độ sáng phải trong 1–100 %');
  }
  return errors;
}

// Chuẩn hoá một cảnh (đọc từ bộ nhớ / file / form). roomIds: chỉ giữ phòng còn tồn tại.
function cleanScene(s, base = {}, roomIds = null) {
  const off = !!(s.off ?? base.off);
  const rooms = Array.isArray(s.rooms) ? [...new Set(s.rooms.map(String))] : [...(base.rooms ?? [])];
  return {
    id: s.id ?? base.id,
    name: cleanName(s.name) || base.name || 'Cảnh mới',
    icon: SCENE_ICONS.includes(s.icon) ? s.icon : (base.icon ?? '💡'),
    kelvin: Math.round(clampInt(s.kelvin, KELVIN_RANGE.min, KELVIN_RANGE.max, base.kelvin ?? 4000) / 100) * 100,
    lightness: off ? 0 : clampInt(s.lightness, 1, 100, base.lightness || 70),
    off,
    desc: base.builtin ? base.desc : '',
    rooms: roomIds ? rooms.filter((r) => roomIds.includes(r)) : rooms,
    builtin: !!base.builtin
  };
}

// Danh sách cảnh đầy đủ: luôn có 6 cảnh mặc định (bản đã sửa nếu có) + cảnh riêng hợp lệ.
export function normalizeScenes(raw, roomIds = null) {
  const list = Array.isArray(raw) ? raw.filter((s) => s && typeof s === 'object') : [];
  const builtins = DEFAULT_SCENES.map((d) => {
    const saved = list.find((s) => s.id === d.id);
    return saved ? cleanScene(saved, d, roomIds) : cleanScene({}, d, roomIds);
  });
  const seen = new Set(builtins.map((s) => s.id));
  const customs = [];
  list.forEach((s) => {
    const id = Number(s.id);
    if (!Number.isInteger(id) || id < 1 || id > 0xffff || seen.has(id) || isBuiltinId(id)) return;
    if (validateScene(s).length || customs.length + builtins.length >= MAX_SCENES) return;
    seen.add(id);
    customs.push(cleanScene({ ...s, id }, {}, roomIds));
  });
  return [...builtins, ...customs];
}

// Tạo mới (input không có id) hoặc sửa cảnh. Trả { list, scene } hoặc { errors }.
export function saveScene(list, input) {
  const errors = validateScene(input);
  if (errors.length) return { errors };
  if (input.id != null) {
    const old = list.find((s) => s.id === input.id);
    if (!old) return { errors: ['Không tìm thấy cảnh'] };
    const scene = cleanScene({ ...input, id: old.id }, old);
    return { list: list.map((s) => (s.id === old.id ? scene : s)), scene };
  }
  if (list.length >= MAX_SCENES) return { errors: [`Tối đa ${MAX_SCENES} cảnh`] };
  const id = Math.max(...DEFAULT_SCENES.map((s) => s.id), ...list.map((s) => s.id)) + 1;
  const scene = cleanScene({ ...input, id });
  return { list: [...list, scene], scene };
}

export function deleteScene(list, id) {  // Xoá cảnh tự tạo; cảnh mặc định → null
  if (isBuiltinId(id) || !list.some((s) => s.id === id)) return null;
  return list.filter((s) => s.id !== id);
}

export function resetScene(list, id) {  // Đưa cảnh mặc định về như ban đầu
  const d = DEFAULT_SCENES.find((s) => s.id === id);
  if (!d) return null;
  return list.map((s) => (s.id === id ? cleanScene({}, d) : s));
}

export function isModified(scene) {  // Cảnh mặc định đã bị người dùng sửa chưa
  const d = DEFAULT_SCENES.find((s) => s.id === scene.id);
  if (!d) return false;
  return ['name', 'icon', 'kelvin', 'lightness', 'off'].some((k) => scene[k] !== d[k]) || scene.rooms.length > 0;
}

export function pruneSceneRooms(list, roomIds) {  // Bỏ phòng đã xoá khỏi sơ đồ
  return list.map((s) => (s.rooms.every((r) => roomIds.includes(r)) ? s : { ...s, rooms: s.rooms.filter((r) => roomIds.includes(r)) }));
}

// Đèn nhận cảnh: cảnh có chọn phòng → chỉ đèn trong các phòng đó; scope = 1 phòng → giao với phòng đó.
export function sceneTargets(scene, lights, scope = 'all') {
  return lights.filter((l) => (scope === 'all' || l.room === scope) && (!scene.rooms.length || scene.rooms.includes(l.room)));
}

export function sceneSpec(scene) {  // "2700 K · 35 %" hoặc "Tắt đèn"
  return scene.off ? 'Tắt đèn' : `${scene.kelvin} K · ${scene.lightness} %`;
}
