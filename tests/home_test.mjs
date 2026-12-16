import assert from 'node:assert/strict';
import {
  DEFAULT_SCENES, MAX_SCENES, deleteScene, isModified, normalizeScenes, pruneSceneRooms, resetScene, saveScene,
  sceneSpec, sceneTargets, validateScene
} from '../js/scenes.js';
import { DEMO_USER_ID, HOME_FORMAT, demoHome, emptyHome, homeKey, restoreHome, serializeHome } from '../js/home.js';
import {
  MAX_BACKGROUND_CHARS, addRoom, bgBox, duplicateRoom, drawArea, cleanBackground, fitBackground, fromTemplate, moveBackground, moveRoom,
  normalizeLayout, resizeBackgroundEdges, resizeRoomEdges, scaleBackground, setBackground
} from '../js/layout.js';
import { buildBackup, parseBackup, sanitizeSettings } from '../js/settings.js';
import { checkHealth, isOffline, offlineLights, offlineText, scanPool } from '../js/health.js';
import { NEW_DEVICE_CANDIDATES } from '../js/data.js';
import { addLevel, normalizeLevels, removeLevel, renameLevel, reservedFor, serializeLevels, setLevelLayout } from '../js/levels.js';

// Test cảnh tự tạo, nhà riêng của từng tài khoản, ảnh bản vẽ + tỉ lệ: `node tests/home_test.mjs`.
let passed = 0;
const test = (name, fn) => { fn(); passed += 1; console.log(`✓ ${name}`); };
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

// ---------------------------------------------------------------- Cảnh

test('H01 Luôn có đủ 6 cảnh mặc định, kể cả khi dữ liệu trống / hỏng', () => {
  for (const raw of [null, undefined, 'x', [], [null, 5, { id: 'abc' }]]) {
    const list = normalizeScenes(raw);
    assert.deepEqual(list.map((s) => s.id), [1, 2, 3, 4, 5, 6]);
    assert.ok(list.every((s) => s.builtin));
  }
});

test('H02 Tạo cảnh mới: id tiếp theo, tên sạch, Kelvin làm tròn 100, giới hạn số cảnh', () => {
  const r = saveScene(normalizeScenes(null), { name: '  Tiệc <b>tối</b> ', icon: '🎉', kelvin: 3249, lightness: 70, rooms: ['living'] });
  assert.equal(r.scene.id, 7);
  assert.equal(r.scene.name, 'Tiệc btối/b');
  assert.equal(r.scene.kelvin, 3200);
  assert.equal(r.scene.builtin, false);
  assert.deepEqual(r.scene.rooms, ['living']);
  let list = r.list;
  while (list.length < MAX_SCENES) list = saveScene(list, { name: `C${list.length}`, kelvin: 4000, lightness: 50 }).list;
  assert.match(saveScene(list, { name: 'Thừa', kelvin: 4000, lightness: 50 }).errors[0], /Tối đa/);
});

test('H03 Dữ liệu cảnh sai bị từ chối với lời nhắc tiếng Việt', () => {
  assert.deepEqual(validateScene({ name: '', kelvin: 4000, lightness: 50 }), ['Đặt tên cho cảnh']);
  assert.match(validateScene({ name: 'A', kelvin: 9000, lightness: 50 })[0], /2700–6500 K/);
  assert.match(validateScene({ name: 'A', kelvin: 4000, lightness: 0 })[0], /1–100/);
  assert.deepEqual(validateScene({ name: 'Tắt hết', off: true }), []);  // cảnh tắt đèn không cần màu / độ sáng
  assert.ok(saveScene(normalizeScenes(null), { name: '', kelvin: 4000, lightness: 50 }).errors);
});

test('H04 Cảnh mặc định: sửa được, không xoá được, khôi phục về như ban đầu', () => {
  const list = normalizeScenes(null);
  const edited = saveScene(list, { id: 4, name: 'Xem phim tối', kelvin: 2700, lightness: 10 });
  assert.equal(edited.scene.name, 'Xem phim tối');
  assert.ok(edited.scene.builtin);
  assert.ok(isModified(edited.scene));
  assert.equal(deleteScene(edited.list, 4), null);
  const back = resetScene(edited.list, 4).find((s) => s.id === 4);
  assert.deepEqual({ ...back, rooms: [...back.rooms] }, { ...DEFAULT_SCENES[3], rooms: [] });
  assert.ok(!isModified(back));
});

test('H05 Xoá cảnh tự tạo; cảnh đã sửa giữ nguyên sau khi lưu / đọc lại', () => {
  const { list } = saveScene(normalizeScenes(null), { name: 'Đọc truyện', kelvin: 4000, lightness: 60 });
  const restored = normalizeScenes(JSON.parse(JSON.stringify(list)));
  assert.equal(restored.length, 7);
  assert.equal(restored[6].name, 'Đọc truyện');
  assert.deepEqual(deleteScene(restored, 7).map((s) => s.id), [1, 2, 3, 4, 5, 6]);
  assert.equal(deleteScene(restored, 99), null);
});

test('H06 Cảnh theo phòng: chỉ đèn trong các phòng đã chọn; phòng bị xoá thì bỏ khỏi cảnh', () => {
  const lights = [{ id: 'a', room: 'living' }, { id: 'b', room: 'kitchen' }, { id: 'c', room: 'bedroom' }];
  const all = normalizeScenes(null)[0];
  const some = saveScene(normalizeScenes(null), { name: 'Bếp + khách', kelvin: 3000, lightness: 40, rooms: ['living', 'kitchen'] }).scene;
  assert.equal(sceneTargets(all, lights).length, 3);
  assert.deepEqual(sceneTargets(some, lights).map((l) => l.id), ['a', 'b']);
  assert.deepEqual(sceneTargets(some, lights, 'kitchen').map((l) => l.id), ['b']);
  assert.deepEqual(sceneTargets(some, lights, 'bedroom'), []);
  assert.deepEqual(pruneSceneRooms([some], ['kitchen'])[0].rooms, ['kitchen']);
  assert.equal(sceneSpec(some), '3000 K · 40 %');
  assert.equal(sceneSpec(normalizeScenes(null)[5]), 'Tắt đèn');
});

// ---------------------------------------------------------------- Nhà của từng tài khoản

test('H07 Khách mới bắt đầu nhà trống (0 đèn, bước "tạo sơ đồ"); demo có nhà mẫu 8 đèn', () => {
  const fresh = restoreHome(null, { userId: 'abc123' });
  assert.equal(fresh.setup, 'plan');
  assert.equal(fresh.lights.length, 0);
  assert.equal(fresh.scenes.length, 6);
  const demo = restoreHome(null, { userId: DEMO_USER_ID });
  assert.equal(demo.setup, 'done');
  assert.equal(demo.lights.length, 8);
  assert.notEqual(homeKey('abc123'), homeKey(DEMO_USER_ID));
});

test('H08 Dữ liệu bản cũ (dùng chung cả máy) chỉ chuyển sang tài khoản demo', () => {
  const layout = fromTemplate('studio');
  const legacy = { main: { lights: [{ id: 'L1', room: 'living', name: 'Cũ' }], path: 'proxy' }, layout };
  const demo = restoreHome(null, { userId: DEMO_USER_ID, legacy });
  assert.equal(demo.lights[0].name, 'Cũ');
  assert.equal(demo.layout.rooms.length, 3);
  assert.equal(demo.path, 'proxy');
  assert.equal(restoreHome(null, { userId: 'khac', legacy }).lights.length, 0);
});

test('H09 Lưu / đọc lại nhà: giữ tiến độ, cảnh, sơ đồ; bỏ trường tính lại được', () => {
  const home = { ...emptyHome(), setup: 'lights', lights: [{ id: 'L1', room: 'living', hops: 2, rssi: -60, name: 'A' }] };
  const saved = JSON.parse(JSON.stringify(serializeHome(home)));
  assert.equal(saved.format, HOME_FORMAT);
  assert.equal(saved.lights[0].hops, undefined);
  const back = restoreHome(saved, { userId: 'x' });
  assert.equal(back.setup, 'lights');
  assert.equal(back.lights[0].name, 'A');
  assert.equal(restoreHome({ ...saved, setup: 'lạ' }, { userId: 'x' }).setup, 'done');
  assert.equal(demoHome().scenes.length, 6);
});

// ---------------------------------------------------------------- Ảnh bản vẽ + tỉ lệ

test('H10 Ảnh nền chỉ nhận ảnh png / jpeg / webp dạng data URL, độ đậm 10–100 %', () => {
  assert.deepEqual(cleanBackground({ src: PNG }), { src: PNG, opacity: 0.5, ratio: 1 });
  assert.equal(cleanBackground({ src: PNG, opacity: 5 }).opacity, 1);
  assert.equal(cleanBackground({ src: PNG, opacity: 0 }).opacity, 0.1);
  for (const src of ['https://evil.vn/a.png', 'data:image/svg+xml;base64,PHN2Zz4=', 'data:text/html;base64,PGI+', `data:image/png;base64,${'A'.repeat(MAX_BACKGROUND_CHARS)}`, 42]) {
    assert.equal(cleanBackground({ src }), null, String(src).slice(0, 30));
  }
});

test('H11 Đặt / đổi độ đậm / bỏ ảnh nền; ảnh giữ nguyên khi kéo phòng và khi lưu', () => {
  const base = fromTemplate('apt1');
  const withBg = setBackground(base, { src: PNG, opacity: 0.6 });
  assert.equal(withBg.background.opacity, 0.6);
  assert.equal(setBackground(withBg, { opacity: 0.3 }).background.src, PNG);
  assert.equal(setBackground(base, { src: 'javascript:alert(1)' }), null);
  assert.equal(setBackground(withBg, null).background, undefined);
  const moved = moveRoom(withBg, 'balcony', 0, 2) ?? withBg;
  assert.equal(moved.background.src, PNG);
  assert.equal(normalizeLayout(JSON.parse(JSON.stringify(withBg))).background.src, PNG);
  assert.equal(normalizeLayout({ ...base, background: { src: 'x' } }).background, undefined);
});

test('H13 Sao lưu kèm cảnh tự tạo; nhà chưa có đèn vẫn sao lưu / khôi phục được', () => {
  const layout = fromTemplate('apt2');
  const { list } = saveScene(normalizeScenes(null), { name: 'Tiệc', kelvin: 3500, lightness: 80, rooms: ['living', 'xoa-roi'] });
  const file = JSON.stringify(buildBackup({ settings: sanitizeSettings(null), lights: [], layout, scenes: list }));
  const r = parseBackup(file, []);
  assert.ok(r.ok, r.error);
  assert.equal(r.scenes.length, 7);
  assert.deepEqual(r.scenes[6].rooms, ['living']);  // phòng không có trong sơ đồ bị bỏ
  assert.match(parseBackup(JSON.stringify({ format: 'homemesh-backup', lights: [] }), []).error, /không có đèn/);
});

test('H14 Ảnh bản vẽ: vừa khung theo tỉ lệ ảnh; kéo dời, phóng to / thu nhỏ giữ tỉ lệ, ra ngoài khung được; Vừa khung', () => {
  const wide = setBackground(fromTemplate('apt1'), { src: PNG, ratio: 2 });  // ảnh ngang 2:1
  assert.deepEqual(bgBox(wide.background), { x: 4, y: 27, w: 92, h: 46 });
  const tall = setBackground(fromTemplate('apt1'), { src: PNG, ratio: 0.5 });
  assert.deepEqual(bgBox(tall.background), { x: 27, y: 4, w: 46, h: 92 });
  const moved = moveBackground(wide, -30, 10);
  assert.deepEqual(moved.background.box, { x: -26, y: 37, w: 92, h: 46 });  // ra ngoài khung để căn
  const big = scaleBackground(wide, 2);  // phóng quanh tâm, giữ tỉ lệ
  assert.deepEqual(big.background.box, { x: -42, y: 4, w: 184, h: 92 });
  const corner = scaleBackground(wide, 0.5, 'corner');  // kéo ô góc: giữ góc trên trái
  assert.deepEqual(corner.background.box, { x: 4, y: 27, w: 46, h: 23 });
  assert.equal(scaleBackground(wide, 0.001).background.box.w, 10);  // nhỏ nhất 1 m
  assert.equal(fitBackground(big).background.box, undefined);
  assert.equal(normalizeLayout(JSON.parse(JSON.stringify(big))).background.box.w, 184);  // lưu / đọc lại giữ vị trí
  assert.equal(cleanBackground({ src: PNG, box: { x: 9999, y: 0, w: 50 } }).box, undefined);  // vị trí vô lý bị bỏ
  assert.equal(cleanBackground({ src: PNG, ratio: 50 }).ratio, 1);
});

test('H15 Kéo 4 cạnh / 4 góc: phòng bắt lưới, cạnh đối diện đứng yên, tối thiểu 1,2 m, chặn chồng phòng; ảnh giữ tỉ lệ', () => {
  const l = fromTemplate('blank');  // 1 phòng x20 y20 w50 h40
  const b = (x) => x.rooms[0].bounds;
  assert.deepEqual(b(resizeRoomEdges(l, 'living', 'w', -7.3, 0)), { x: 12, y: 20, w: 58, h: 40 });   // kéo cạnh trái ra
  assert.deepEqual(b(resizeRoomEdges(l, 'living', 'n', 0, 5)), { x: 20, y: 26, w: 50, h: 34 });      // kéo cạnh trên xuống
  assert.deepEqual(b(resizeRoomEdges(l, 'living', 'ne', 10, -10)), { x: 20, y: 10, w: 60, h: 50 });  // góc trên phải
  assert.deepEqual(b(resizeRoomEdges(l, 'living', 'e', -999, 0)), { x: 20, y: 20, w: 12, h: 40 });   // dừng ở 1,2 m
  assert.equal(resizeRoomEdges(l, 'living', 'w', -30, 0), null);                                     // ra ngoài khung
  assert.equal(resizeRoomEdges(l, 'living', 'x', 1, 1), null);
  const apt = fromTemplate('apt1');
  assert.equal(resizeRoomEdges(apt, 'living', 'n', 0, -6), null);                                    // lấn phòng ngủ phía trên
  const wide = setBackground(fromTemplate('apt1'), { src: PNG, ratio: 2 });                         // box x4 y27 w92 h46
  assert.deepEqual(resizeBackgroundEdges(wide, 'w', -8, 0).background.box, { x: -4, y: 25, w: 100, h: 50 });  // cạnh phải đứng yên
  assert.deepEqual(resizeBackgroundEdges(wide, 'n', 0, -4).background.box, { x: 0, y: 23, w: 100, h: 50 });   // cạnh dưới đứng yên
  assert.deepEqual(resizeBackgroundEdges(wide, 'se', 8, 1).background.box, { x: 4, y: 27, w: 100, h: 50 });   // góc trên trái đứng yên
});

test('H16 Vùng vẽ nới theo ảnh bản vẽ: phòng kéo ra theo ảnh được, không theo ảnh thì vẫn chặn', () => {
  const l = fromTemplate('blank');  // 1 phòng x20 y20 w50 h40
  assert.deepEqual(drawArea(l), { x: 4, y: 4, w: 92, h: 92 });   // chưa có ảnh: khung chuẩn
  const big = scaleBackground(setBackground(l, { src: PNG, ratio: 1 }), 2);  // ảnh 184 đơn vị, tâm giữa khung
  assert.deepEqual(drawArea(big), { x: -42, y: -42, w: 184, h: 184 });
  const wide = resizeRoomEdges(big, 'living', 'e', 60, 0);
  assert.deepEqual(wide.rooms[0].bounds, { x: 20, y: 20, w: 110, h: 40 });   // rộng 11 m, quá khung cũ
  assert.equal(resizeRoomEdges(big, 'living', 'e', 130, 0), null);            // quá mép ảnh → chặn
  assert.ok(moveRoom(big, 'living', -50, 0));                                  // dời ra ngoài khung cũ, vẫn trên ảnh
  const shrunk = fitBackground(wide);                                          // thu ảnh về vừa khung: phòng đã thò ra
  assert.ok(normalizeLayout(JSON.parse(JSON.stringify(shrunk))).rooms[0].bounds.w === 110, 'không mất sơ đồ khi tải lại');
  assert.ok(resizeRoomEdges(shrunk, 'living', 'e', -10, 0), 'thu nhỏ về phía khung được');
  assert.equal(resizeRoomEdges(shrunk, 'living', 'e', 10, 0), null, 'không thò ra thêm');
  assert.ok(addRoom(wide, 'bedroom'));
});

test('H17 Nhân bản phòng: cùng loại / cỡ / nội thất, tên đánh số tiếp, đặt chỗ trống; hết chỗ trong khung thì đặt sát bên ngoài', () => {
  const demo = fromTemplate('demo');
  const a = duplicateRoom(demo, 'bedroom');
  assert.equal(a.room.name, 'Phòng ngủ 2');
  assert.equal(a.room.type, 'bedroom');
  assert.deepEqual([a.room.bounds.w, a.room.bounds.h], [44, 46]);
  assert.equal(a.layout.furniture.filter((f) => f.room === a.room.id).length, demo.furniture.filter((f) => f.room === 'bedroom').length);
  assert.notEqual(a.room.group, demo.rooms.find((r) => r.id === 'bedroom').group);  // group riêng
  const b = duplicateRoom(a.layout, a.room.id);
  assert.equal(b.room.name, 'Phòng ngủ 3');                     // "Phòng ngủ 2" → bỏ số cũ, đánh số tiếp
  const small = { ...fromTemplate('blank'), rooms: [{ id: 'living', type: 'living', name: 'Khách', bounds: { x: 4, y: 4, w: 20, h: 20 } }], furniture: [] };
  const c = duplicateRoom(small, 'living');
  assert.deepEqual(c.room.bounds, { x: 24, y: 4, w: 20, h: 20 });  // sát bên phải
  assert.equal(duplicateRoom(demo, 'khong-co'), null);
});

test('H18 Đèn mất kết nối: kiểm tra định kỳ đánh dấu / bỏ đánh dấu; đèn bị reset hiện lại khi quét', () => {
  const lights = [{ id: 'L1', name: 'A', watts: 12 }, { id: 'L2', name: 'B', watts: 18, fault: 'power' }, { id: 'L3', name: 'C', watts: 12, fault: 'reset', uuid: 'X-1' }];
  const r1 = checkHealth(lights, 1000);
  assert.deepEqual(r1.lost, ['L2', 'L3']);
  assert.deepEqual(r1.back, []);
  assert.equal(offlineLights(r1.lights).length, 2);
  const r2 = checkHealth(r1.lights, 5000);
  assert.deepEqual(r2.lost, []);                                 // đã báo rồi thì không báo lại
  assert.equal(r2.lights[1].offlineSince, 1000);                 // giữ mốc mất kết nối đầu tiên
  const fixed = r2.lights.map((l) => (l.id === 'L2' ? { ...l, fault: undefined } : l));
  const r3 = checkHealth(fixed, 9000);
  assert.deepEqual(r3.back, ['L2']);
  assert.ok(!isOffline(r3.lights[1]));
  const pool = scanPool(NEW_DEVICE_CANDIDATES, r3.lights);
  assert.equal(pool[0].readd, 'L3');                              // đèn bị reset quét thấy lại, đứng đầu
  assert.equal(pool.length, NEW_DEVICE_CANDIDATES.length + 1);
  assert.equal(scanPool(NEW_DEVICE_CANDIDATES, [{ id: 'N', uuid: NEW_DEVICE_CANDIDATES[0].uuid }]).length, NEW_DEVICE_CANDIDATES.length - 1);
  const t = new Date(2026, 11, 16, 10, 32).getTime();
  assert.equal(offlineText(t, t + 60_000), 'từ 10:32');
  assert.equal(offlineText(t, t + 86_400_000), 'từ 16/12 10:32');
});

test('H19 Nhà nhiều tầng: thêm tầng không trùng mã phòng / group; đổi tên, xoá; nhà cũ → Tầng 1; sao lưu đủ tầng', () => {
  const one = normalizeLevels(null, fromTemplate('demo'));
  assert.deepEqual(one.map((l) => [l.id, l.name]), [['f1', 'Tầng 1']]);
  const { levels, level } = addLevel(one, 'demo');                // tầng 2 cùng mẫu căn hộ
  assert.equal(level.name, 'Tầng 2');
  const ids = levels.flatMap((l) => l.layout.rooms.map((r) => r.id));
  const groups = levels.flatMap((l) => l.layout.rooms.map((r) => r.group));
  assert.equal(new Set(ids).size, 8);
  assert.equal(new Set(groups).size, 8);
  assert.ok(level.layout.rooms.every((r) => r.id.startsWith('f2-')));
  const view = { ...level.layout, reserved: reservedFor(levels, 'f2') };
  const add = addRoom(view, 'living');                            // thêm phòng trên tầng 2: không lấy mã / group của tầng 1
  assert.ok(add === null || (!ids.includes(add.room.id) && !groups.includes(add.room.group)));
  const merged = setLevelLayout(levels, 'f2', fromTemplate('studio'));  // tầng 2 đổi sang mẫu khác: mã trùng tầng 1 được đổi
  assert.ok(merged[1].layout.rooms.every((r) => !one[0].layout.rooms.some((x) => x.id === r.id)));
  assert.equal(renameLevel(levels, 'f2', '  Tầng lửng ')[1].name, 'Tầng lửng');
  assert.equal(renameLevel(levels, 'f2', '   '), null);
  assert.equal(removeLevel(one, 'f1'), null);                     // còn 1 tầng thì không xoá
  assert.equal(removeLevel(levels, 'f2').length, 1);
  assert.equal(serializeLevels([{ ...levels[1], layout: view }])[0].layout.reserved, undefined);
  const old = restoreHome({ format: HOME_FORMAT, version: 2, setup: 'done', layout: fromTemplate('studio'), lights: [] }, { userId: 'x' });
  assert.equal(old.levels.length, 1);                              // bản ≤ 2.2 → Tầng 1
  assert.equal(old.layout.rooms.length, 3);
  const saved = JSON.parse(JSON.stringify(serializeHome({ ...old, levels, level: 'f2' })));
  const back = restoreHome(saved, { userId: 'x' });
  assert.equal(back.levels.length, 2);
  assert.equal(back.level, 'f2');
  const file = JSON.stringify(buildBackup({ settings: sanitizeSettings(null), lights: [{ id: 'L1', name: 'A', room: 'f2-living', unicast: 2, watts: 12, via: 'gateway' }], levels }));
  const r = parseBackup(file, []);
  assert.ok(r.ok, r.error);
  assert.equal(r.levels.length, 2);                                // đèn ở tầng 2 hợp lệ
});

console.log(`\n${passed} test cảnh, nhà riêng, ảnh bản vẽ passed.`);
