'use strict';

import { NEW_DEVICE_CANDIDATES, ROOMS } from '../data.js';
import { scanPool } from '../health.js';
import { PROVISIONING_STEPS } from '../mesh.js';
import { SCAN_DURATION_MS, planScan, rssiBars, rssiLabel } from '../scanner.js';

const bars = (rssi) => `<span class="signal" title="${rssi} dBm · ${rssiLabel(rssi)}" aria-label="Tín hiệu ${rssiLabel(rssi)}">${[1, 2, 3, 4]
  .map((i) => `<i class="${i <= rssiBars(rssi) ? 'on' : ''}"></i>`).join('')}</span>`;

// Quét & thêm đèn ngay trong Sửa sơ đồ: sơ đồ mới chỉ có khung phòng, khách tự quét rồi đặt từng đèn lên đúng chỗ.
//   Cách 1: chọn đèn trong danh sách → chạm vào chỗ đặt trên sơ đồ.
//   Cách 2: chạm chỗ trống trong phòng → "＋ Thêm đèn vào chỗ này" → chọn đèn → đặt luôn ở chỗ đó.
// Đèn trong nhà bị reset cũng hiện lại ở đây ("Thêm lại" → về đúng chỗ cũ).
export function mountScanPanel(ctx) {
  const { $, state, escapeHtml, toast } = ctx;
  const scan = { running: false, found: [], timers: [], startedAt: 0, raf: 0 };
  let placing = null;   // thiết bị đang chờ chạm chỗ đặt
  let spot = null;      // chỗ khách đã chạm sẵn ({ x, y, room }) — chọn đèn là đặt luôn
  let busy = false;     // đang ghép nối

  const panel = $('#fp-scan');
  // Đèn "cắm thêm" (bản demo mô phỏng): ngoài 6 đèn có sẵn, khách tự tạo thêm đèn chờ ghép nối để thêm cho mọi phòng
  const extraKey = `homemesh-nearby:${state.uid}`;
  let extra = [];
  try { extra = JSON.parse(localStorage.getItem(extraKey)) ?? []; } catch { extra = []; }
  const MODELS = [['LED Panel 18W CCT', 18], ['LED Downlight 12W CCT', 12], ['LED Ceiling 18W CCT', 18], ['LED Spot 12W CCT', 12], ['LED Tube 18W CCT', 18]];
  const pool = () => scanPool([...NEW_DEVICE_CANDIDATES, ...extra], state.lights);
  const hex = () => Math.floor(Math.random() * 0x10000).toString(16).toUpperCase().padStart(4, '0');

  function plugNew() {  // 🔌 Cắm thêm 1 đèn mới (mô phỏng): đèn chờ ghép nối, quét thấy ngay
    let uuid;
    do { uuid = `A4C1-${hex()}-${hex()}`; } while ([...NEW_DEVICE_CANDIDATES, ...extra].some((d) => d.uuid === uuid));
    const [model, watts] = MODELS[extra.length % MODELS.length];
    const d = { uuid, model, rssi: -52 - Math.floor(Math.random() * 18), watts, fw: '1.2.0', oob: 'QR Static OOB' };
    extra.push(d);
    try { localStorage.setItem(extraKey, JSON.stringify(extra.slice(-60))); } catch { /* bỏ qua */ }
    scan.found.push(d);
    render();
    toast(`Đèn mới ${model.replace(' CCT', '')} (mã ${uuid.slice(-4)}) đang chờ ghép nối`);
  }

  function addByCode() {  // Thêm bằng mã in trên đèn (khi quét không thấy vì sóng yếu)
    const code = $('#fp-scan-code').value.replace(/[^0-9a-z]/gi, '').toUpperCase();
    if (code.length < 4) { toast('Nhập ít nhất 4 ký tự cuối của mã trên đèn'); return; }
    const d = pool().find((x) => !x.readd && x.uuid.replace(/-/g, '').toUpperCase().endsWith(code));
    if (!d) { toast(`Không thấy đèn mã ${code} đang chờ ghép nối — kiểm tra lại mã, bật điện hoặc bật – tắt đèn 5 lần rồi thử lại`); return; }
    $('#fp-scan-code').value = '';
    if (!scan.found.some((x) => x.uuid === d.uuid)) scan.found.push({ ...d });
    const item = scan.found.find((x) => x.uuid === d.uuid);
    if (spot) provision(item, spot);
    else { placing = item; render(); toast(`Đã tìm thấy đèn mã ${code}. Chạm vào chỗ đặt đèn trên sơ đồ`); $('#floorplan-svg').scrollIntoView?.({ block: 'center' }); }
  }

  function open({ at = null } = {}) {  // Mở khung quét (đang Sửa sơ đồ); at = chỗ đặt đã chọn sẵn
    spot = at;
    placing = null;
    panel.hidden = false;
    ctx.onPanel?.();
    if (!scan.running) start();
    render();
  }

  function close() {
    stop();
    panel.hidden = true;
    placing = null;
    spot = null;
    ctx.onPanel?.();
  }

  function start() {  // Quét mô phỏng 6 giây: tín hiệu mạnh thấy trước
    stop();
    const plan = planScan(pool(), []);
    scan.running = true;
    scan.found = [];
    scan.startedAt = performance.now();
    plan.forEach((d) => scan.timers.push(setTimeout(() => { scan.found.push(d); render(); }, d.readd ? 250 : d.atMs)));
    scan.timers.push(setTimeout(() => {
      stop();
      render();
      if (!scan.found.some((d) => !d.done)) $('#fp-scan-help').open = true;  // không thấy đèn nào → mở hướng dẫn
    }, SCAN_DURATION_MS));
    tick();
  }

  function stop() {
    scan.timers.forEach(clearTimeout);
    scan.timers = [];
    cancelAnimationFrame(scan.raf);
    scan.running = false;
    $('#fp-scan-progress').style.width = '0%';
  }

  function tick() {
    const pct = Math.min(100, ((performance.now() - scan.startedAt) / SCAN_DURATION_MS) * 100);
    $('#fp-scan-progress').style.width = `${scan.running ? pct : 0}%`;
    if (scan.running) scan.raf = requestAnimationFrame(tick);
  }

  function render() {  // Danh sách đèn quét thấy + lời nhắc bước tiếp theo
    if (panel.hidden) return;
    panel.classList.toggle('is-placing', !!placing);  // đang chờ chạm chỗ đặt: thu gọn danh sách, chừa chỗ cho sơ đồ
    const list = scan.found.filter((d) => !d.done);
    $('#fp-scan-status').textContent = scan.running
      ? `Đang quét… thấy ${list.length} đèn`
      : list.length ? `Thấy ${list.length} đèn chưa vào nhà` : 'Không thấy đèn mới nào';
    $('#fp-scan-again').hidden = scan.running;
    const room = spot && ctx.roomById.get(spot.room);
    $('#fp-scan-hint').innerHTML = placing
      ? `👉 Chạm vào <b>chỗ đặt ${escapeHtml(placing.name ?? placing.model.replace(' CCT', ''))}</b> trên sơ đồ (bên trong một phòng). <button type="button" class="link-btn" id="fp-scan-cancel">Huỷ</button>`
      : room ? `Chọn đèn để thêm vào <b>${room.icon} ${escapeHtml(room.name)}</b>, đúng chỗ bạn vừa chạm.`
        : 'Bật điện cho đèn mới, bấm <b>Nháy thử</b> để biết đèn nào, rồi <b>Đặt lên sơ đồ</b>.';
    $('#fp-scan-list').innerHTML = list.map((d) => {
      const label = d.readd ? 'Thêm lại' : room ? 'Thêm vào đây' : 'Đặt lên sơ đồ';
      return `<li class="fp-scan-item${placing?.uuid === d.uuid ? ' is-placing' : ''}${d.readd ? ' is-again' : ''}" data-uuid="${d.uuid}">
        <span class="setup-bulb" aria-hidden="true"></span>
        <span class="fp-scan-name"><b>${escapeHtml(d.readd ? d.name : d.model.replace(' CCT', ''))}</b>
          <small>${d.readd ? 'Đèn cũ bị reset — thêm lại đúng chỗ cũ' : `${bars(d.rssi)} mã ${d.uuid.slice(-4)}`}</small></span>
        <span class="fp-scan-actions">
          <button type="button" class="btn btn-ghost small-btn" data-scan-blink>Nháy thử</button>
          <button type="button" class="btn btn-primary small-btn" data-scan-pick>${label}</button>
        </span>
        <span class="fp-scan-steps" aria-live="polite"></span>
      </li>`;
    }).join('') + (scan.running ? '<li class="fp-scan-item searching"><span class="spinner" aria-hidden="true"></span><small class="muted">Đang lắng nghe đèn chờ ghép nối…</small></li>' : '');
  }

  // Ghép nối (7 bước Provisioning, chạy nhanh) rồi đặt đèn vào phòng ở chỗ (x, y)
  async function provision(device, at) {
    busy = true;
    const li = $(`#fp-scan-list [data-uuid="${CSS.escape(device.uuid)}"]`);
    const steps = li && li.querySelector('.fp-scan-steps');
    for (let i = 0; i < PROVISIONING_STEPS.length; i += 1) {
      if (steps) steps.textContent = `Ghép nối ${i + 1}/${PROVISIONING_STEPS.length}: ${PROVISIONING_STEPS[i].title}`;
      await new Promise((r) => setTimeout(r, 70));
    }
    const light = device.readd ? ctx.readdLight(device.readd) : ctx.quickProvision(device, at.room, null, { fx: at.x, fy: at.y });
    device.done = true;
    placing = null;
    spot = null;
    busy = false;
    render();
    if (light) {
      const room = ctx.roomById.get(light.room);
      toast(device.readd ? `Đã thêm lại “${light.name}” vào ${room?.name}` : `Đã thêm “${light.name}” vào ${room?.name}. Đổi tên ở ô bên dưới nếu muốn.`);
      ctx.selectLight(light.id);
    }
  }

  // Chạm lên sơ đồ khi đang chờ đặt đèn. Trả true nếu đã xử lý (app.js không chọn phòng / đèn nữa).
  function placeAt(p) {
    if (!placing || busy) return false;
    const room = ctx.roomAt(p.x, p.y);
    if (!room) { toast('Chạm vào bên trong một phòng để đặt đèn'); return true; }
    provision(placing, { x: p.x, y: p.y, room: room.id });
    return true;
  }

  panel.addEventListener('click', (e) => {
    if (e.target.closest('#fp-scan-plug')) { plugNew(); return; }
    if (e.target.closest('#fp-scan-code-add')) { addByCode(); return; }
    if (e.target.closest('#fp-scan-close')) { close(); return; }
    if (e.target.closest('#fp-scan-again')) { start(); render(); return; }
    if (e.target.closest('#fp-scan-cancel')) { placing = null; render(); return; }
    const li = e.target.closest('[data-uuid]');
    const d = li && scan.found.find((x) => x.uuid === li.dataset.uuid);
    if (!d || busy) return;
    if (e.target.closest('[data-scan-blink]')) {
      li.classList.remove('is-blinking');
      void li.offsetWidth;
      li.classList.add('is-blinking');
      toast(`${d.readd ? d.name : d.model.replace(' CCT', '')} đang nháy 3 giây — nhìn xem đèn nào trong nhà đang nháy`);
      return;
    }
    if (!e.target.closest('[data-scan-pick]')) return;
    if (d.readd) provision(d, null);
    else if (spot) provision(d, spot);
    else if (!ROOMS.length) toast('Vẽ ít nhất một phòng trước');
    else {
      placing = d;
      render();
      toast('Chạm vào chỗ đặt đèn trên sơ đồ');
      $('#floorplan-svg').scrollIntoView?.({ block: 'center' });  // điện thoại: sơ đồ nằm dưới khung quét
    }
  });

  $('#fp-scan-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addByCode(); } });

  return { open, close, render, placeAt, get placing() { return placing; }, get isOpen() { return !panel.hidden; } };
}
