'use strict';

import { DEFAULT_LIGHTS, DEFAULT_LIGHT_STATE } from './data.js';
import { fromTemplate, normalizeLayout } from './layout.js';
import { DEFAULT_LEVEL, allRoomIds, normalizeLevels, serializeLevels } from './levels.js';
import { normalizeScenes } from './scenes.js';

// Dữ liệu "ngôi nhà" của từng tài khoản: sơ đồ, đèn, cảnh, tiến độ cài đặt lần đầu.
// Mỗi tài khoản một khoá localStorage riêng → khách mới bắt đầu từ nhà trống, không thấy đèn của người khác.
// Module không đụng DOM, test được bằng Node.

export const HOME_FORMAT = 'homemesh-home';
export const HOME_PREFIX = 'homemesh-home-v2:';
export const homeKey = (userId) => `${HOME_PREFIX}${userId || 'guest'}`;

// Tiến độ lần đầu: plan = chưa có sơ đồ nhà, lights = đã có sơ đồ, đang thêm đèn, done = xong.
export const SETUP_STEPS = Object.freeze(['plan', 'lights', 'done']);
export const DEMO_USER_ID = 'demo';

export function demoLights() {  // 8 đèn của nhà mẫu
  return DEFAULT_LIGHTS.map((l) => ({ ...l, ...DEFAULT_LIGHT_STATE }));
}

// Nhà = { setup, levels: [{ id, name, layout }], level (tầng đang xem), layout (sơ đồ tầng đang xem), lights, scenes, … }
const oneLevel = (layout) => ({ levels: [{ id: DEFAULT_LEVEL, name: 'Tầng 1', layout }], level: DEFAULT_LEVEL, layout });

export function emptyHome() {  // Nhà trống cho khách mới
  return { setup: 'plan', ...oneLevel(fromTemplate('blank')), lights: [], scenes: normalizeScenes(null), path: null, gatewayOnline: true };
}

export function demoHome() {  // Nhà mẫu (tài khoản demo / nút "Dùng nhà mẫu")
  return { setup: 'done', ...oneLevel(fromTemplate('demo')), lights: demoLights(), scenes: normalizeScenes(null), path: null, gatewayOnline: true };
}

// Đọc nhà của một tài khoản.
// saved: JSON đã lưu theo khoá homeKey(userId); legacy: { main, layout } của bản ≤ 2.0 (dùng chung cho cả máy).
// Bản cũ chỉ chuyển sang cho tài khoản demo — tài khoản khác bắt đầu nhà trống.
export function restoreHome(saved, { userId, legacy = null } = {}) {
  if (saved && saved.format === HOME_FORMAT) {
    const levels = normalizeLevels(saved.levels, saved.layout);  // bản ≤ 2.2 chỉ có 1 sơ đồ → "Tầng 1"
    const active = levels.find((lv) => lv.id === saved.level) ?? levels[0];
    const ids = allRoomIds(levels);
    return {
      setup: SETUP_STEPS.includes(saved.setup) ? saved.setup : 'done',
      levels,
      level: active.id,
      layout: active.layout,
      lights: Array.isArray(saved.lights) ? saved.lights.filter((l) => l && typeof l === 'object' && l.id) : [],
      scenes: normalizeScenes(saved.scenes, ids),
      path: saved.path ?? null,
      gatewayOnline: saved.gatewayOnline ?? true
    };
  }
  if (userId !== DEMO_USER_ID) return emptyHome();
  if (legacy?.main?.lights?.length || legacy?.layout) {
    return {
      ...demoHome(),
      ...oneLevel(normalizeLayout(legacy.layout)),
      lights: legacy.main?.lights?.length ? legacy.main.lights : demoLights(),
      path: legacy.main?.path ?? null,
      gatewayOnline: legacy.main?.gatewayOnline ?? true
    };
  }
  return demoHome();
}

// Gói dữ liệu để lưu (bỏ các trường tính lại được của đèn).
export function serializeHome({ setup, levels, level, layout, lights, scenes, path, gatewayOnline }) {
  return {
    format: HOME_FORMAT,
    version: 3,
    setup,
    levels: serializeLevels(levels ?? oneLevel(layout).levels),
    level: level ?? DEFAULT_LEVEL,
    lights: lights.map(({ hops, rssi, ping, lastPacket, identifyUntil, ...rest }) => rest),
    scenes,
    path,
    gatewayOnline
  };
}
