'use strict';

import { NEW_DEVICE_CANDIDATES, ROOMS } from '../data.js';

// Khách mới mở app lần đầu: nhà trống → (1) tạo sơ đồ nhà → (2) thêm đèn cho từng phòng → xong.
// state.setup: 'plan' | 'lights' | 'done' (lưu theo tài khoản, js/home.js).
export function mountSetup(ctx) {
  const { $, $$, state, escapeHtml, toast } = ctx;
  const added = new Map();  // uuid → tên phòng, đèn vừa thêm trong lần mở hộp này

  const signal = (rssi) => (rssi > -60 ? 'mạnh' : rssi > -72 ? 'vừa' : 'yếu');

  function render() {  // Thẻ hướng dẫn 3 bước thay cho sơ đồ khi nhà còn trống
    const on = state.setup !== 'done';
    const showCard = on && !state.editing;
    $('#onboarding').hidden = !showCard;
    $('#view-home').classList.toggle('is-setup', showCard);
    const order = ['plan', 'lights', 'done'];
    const now = order.indexOf(state.setup);
    $$('#onboarding [data-ob-step]').forEach((li) => {
      const i = order.indexOf(li.dataset.obStep);
      li.classList.toggle('is-current', i === now);
      li.classList.toggle('is-done', i < now);
    });
    $('#ob-next').textContent = state.setup === 'lights' ? 'Thêm đèn cho từng phòng' : 'Tạo sơ đồ nhà';
    $('#ob-title').textContent = state.setup === 'lights'
      ? `Sơ đồ ${ROOMS.length} phòng đã xong — giờ thêm đèn`
      : 'Chào bạn! Bắt đầu trong 3 bước';
  }

  // ---- Bước 1: chọn cách tạo sơ đồ

  function openPlan() {
    $('#plan-dialog').showModal();
  }

  $('#plan-upload').addEventListener('keydown', (e) => {  // label mở hộp chọn ảnh; Enter / Space cho bàn phím
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('#plan-file').click(); }
  });
  $('#plan-file').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    $('#plan-dialog').close();
    await ctx.usePlanImage(file);
  });
  $('#plan-template').addEventListener('click', () => { $('#plan-dialog').close(); ctx.openTemplates(); });
  $('#plan-blank').addEventListener('click', () => { $('#plan-dialog').close(); ctx.applyTemplate('blank'); });

  function afterEdit() {  // Bấm "Xong" ở Sửa sơ đồ: khách mới sang bước thêm đèn
    if (state.setup !== 'plan') return;
    state.setup = 'lights';
    ctx.save();
    render();
    openLights();
  }

  // ---- Bước 2: thêm đèn cho từng phòng

  function candidates() {  // Đèn quét thấy mà chưa vào mạng
    const taken = new Set(state.lights.map((l) => l.uuid).filter(Boolean));
    return NEW_DEVICE_CANDIDATES.filter((c) => !taken.has(c.uuid) || added.has(c.uuid));
  }

  function renderLights() {
    const list = candidates();
    const fresh = list.filter((c) => !added.has(c.uuid)).length;
    $('#lights-scan').textContent = fresh
      ? `Đang quét quanh nhà · thấy ${fresh} đèn mới`
      : added.size ? 'Đã thêm hết đèn quét thấy' : 'Không thấy đèn mới nào gần đây';
    const rooms = ROOMS.map((r) => `<option value="${r.id}">${r.icon} ${escapeHtml(r.name)}</option>`).join('');
    $('#setup-lights').innerHTML = list.map((c, i) => {
      const done = added.get(c.uuid);
      return `<li class="setup-light${done ? ' is-added' : ''}" data-uuid="${c.uuid}">
        <div class="setup-light-head">
          <span class="setup-bulb" aria-hidden="true"></span>
          <span class="setup-light-name"><b>${escapeHtml(c.model.replace(' CCT', ''))}</b><small>Sóng ${signal(c.rssi)} · mã ${c.uuid.slice(-4)}</small></span>
          <button type="button" class="btn btn-ghost small-btn" data-blink>Nháy thử</button>
        </div>
        <div class="setup-light-row">
          ${done
            ? `<span class="setup-added">✓ Đã thêm vào ${escapeHtml(done)}</span>`
            : `<select aria-label="Phòng cho ${escapeHtml(c.model)}" data-room-for="${c.uuid}">${rooms}</select>
               <button type="button" class="btn btn-primary" data-add>Thêm</button>`}
        </div>
      </li>`;
    }).join('');
    // Gợi ý phòng lần lượt để khách đỡ phải chọn
    $$('#setup-lights select').forEach((sel, i) => { if (ROOMS.length) sel.value = ROOMS[i % ROOMS.length].id; });
    $('#lights-done').textContent = state.setup === 'done'
      ? 'Xong'
      : added.size ? `Xong · vào nhà (${state.lights.length} đèn)` : 'Để sau, vào nhà';
  }

  function openLights() {
    added.clear();
    $('#lights-step').textContent = state.setup === 'done' ? 'Thêm đèn' : 'Bước 2 / 2';
    renderLights();
    $('#lights-dialog').showModal();
  }

  $('#setup-lights').addEventListener('click', (e) => {
    const li = e.target.closest('[data-uuid]');
    if (!li) return;
    const cand = NEW_DEVICE_CANDIDATES.find((c) => c.uuid === li.dataset.uuid);
    if (e.target.closest('[data-blink]')) {
      li.classList.remove('is-blinking');
      void li.offsetWidth;  // chạy lại hiệu ứng nháy
      li.classList.add('is-blinking');
      toast(`${cand.model.replace(' CCT', '')} đang nháy 3 giây — nhìn xem đèn nào trong nhà đang nháy`);
      return;
    }
    if (e.target.closest('[data-add]')) {
      const roomId = $(`[data-room-for="${cand.uuid}"]`, li).value;
      const light = ctx.quickProvision(cand, roomId);
      const room = ROOMS.find((r) => r.id === light.room);
      added.set(cand.uuid, room.name);
      renderLights();
      toast(`Đã thêm “${light.name}” vào ${room.name}`);
    }
  });

  $('#lights-done').addEventListener('click', () => {
    $('#lights-dialog').close();
    if (state.setup === 'done') return;
    state.setup = 'done';
    ctx.save();
    ctx.rebuildAll();
    render();
    ctx.setView('home');
    toast(state.lights.length
      ? `Xong! Nhà bạn có ${state.lights.length} đèn. Thử một cảnh ở mục Cảnh nhé.`
      : 'Bạn có thể thêm đèn sau bằng nút “+ Thêm đèn”.');
  });

  // ---- Thẻ hướng dẫn

  $('#ob-next').addEventListener('click', () => (state.setup === 'lights' ? openLights() : openPlan()));
  $('#ob-demo').addEventListener('click', () => {
    ctx.useDemoHome();
    toast('Đã nạp nhà mẫu 8 đèn. Muốn làm nhà của bạn: Cài đặt → Xoá dữ liệu.');
  });

  render();
  return { render, afterEdit, openLights, openPlan };
}
