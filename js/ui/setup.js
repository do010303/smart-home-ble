'use strict';

import { ROOMS } from '../data.js';

// Khách mới mở app lần đầu: nhà trống → (1) tạo sơ đồ nhà → (2) quét & đặt đèn lên sơ đồ → xong.
// state.setup: 'plan' | 'lights' | 'done' (lưu theo tài khoản, js/home.js).
export function mountSetup(ctx) {
  const { $, $$, state, escapeHtml, toast } = ctx;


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
    $('#ob-next').textContent = state.setup === 'lights' ? 'Quét & đặt đèn' : 'Tạo sơ đồ nhà';
    $('#ob-skip').hidden = state.setup !== 'lights';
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

  // Bấm "Xong" ở Sửa sơ đồ khi đang làm nhà lần đầu: đã đặt đèn → xong; chưa có đèn → nhắc bước quét đèn
  function afterEdit() {
    if (state.setup === 'done') return;
    state.setup = state.lights.length ? 'done' : 'lights';
    ctx.save();
    render();
    toast(state.lights.length
      ? `Xong! Nhà bạn có ${state.lights.length} đèn. Thử một cảnh ở mục Cảnh nhé.`
      : 'Sơ đồ đã lưu. Bước tiếp: bấm “Quét & đặt đèn” để thêm đèn cho từng phòng.');
  }

  // ---- Bước 2: quét & đặt đèn ngay trên sơ đồ (Sửa sơ đồ → 📡 Quét & thêm đèn)

  function openLights() {
    ctx.openScan();
  }

  // ---- Thẻ hướng dẫn

  $('#ob-next').addEventListener('click', () => (state.setup === 'lights' ? openLights() : openPlan()));
  $('#ob-skip').addEventListener('click', () => {  // vào nhà khi chưa có đèn; thêm sau bằng "+ Thêm đèn"
    state.setup = 'done';
    ctx.save();
    ctx.rebuildAll();
    render();
    toast('Bạn có thể thêm đèn sau bằng nút “+ Thêm đèn”.');
  });
  $('#ob-demo').addEventListener('click', () => {
    ctx.useDemoHome();
    toast('Đã nạp nhà mẫu 8 đèn. Muốn làm nhà của bạn: Cài đặt → Xoá dữ liệu.');
  });

  render();
  return { render, afterEdit, openLights, openPlan };
}
