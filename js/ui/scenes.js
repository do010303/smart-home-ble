'use strict';

import { ROOMS } from '../data.js';
import { kelvinToHex } from '../cct.js';
import { ADDRESS, formatAddress } from '../mesh.js';
import { SCENE_ICONS, deleteScene, isModified, resetScene, saveScene, sceneSpec } from '../scenes.js';

// Màn hình Cảnh: bấm thẻ để gọi cảnh, ✏️ để sửa, "+ Tạo cảnh" để thêm.
// 6 cảnh mặc định sửa được nhưng không xoá được (có nút Khôi phục mặc định).
export function mountScenes(ctx) {
  const { $, $$, state, escapeHtml, toast, confirmAsk } = ctx;
  const dialog = $('#scene-dialog');
  const form = $('#scene-form');
  let editingId = null;  // null = cảnh mới

  const roomName = (id) => ROOMS.find((r) => r.id === id)?.name ?? id;
  const tagOf = (s) => {  // Dòng nhỏ dưới thẻ: loại cảnh + phòng áp dụng
    const kind = !s.builtin ? 'Cảnh của bạn' : isModified(s) ? 'Mặc định · đã sửa' : 'Mặc định';
    return s.rooms.length ? `${kind} · ${s.rooms.map(roomName).join(', ')}` : kind;
  };

  function render() {  // Dựng lại ô phạm vi + lưới thẻ cảnh
    const scope = $('#scene-scope');
    const keep = scope.value;
    scope.innerHTML = `<option value="all">Toàn nhà (${formatAddress(ADDRESS.GROUP_ALL_LIGHTS)})</option>` +
      ROOMS.map((r) => `<option value="${r.id}">${escapeHtml(r.name)} (${formatAddress(r.group)})</option>`).join('');
    if ([...scope.options].some((o) => o.value === keep)) scope.value = keep;

    $('#scene-grid').innerHTML = state.scenes.map((s) => `
      <div class="scene-card${s.builtin ? '' : ' is-custom'}">
        <button type="button" class="scene" data-scene="${s.id}" style="--c:${kelvinToHex(s.kelvin)};--o:${s.off ? 0.08 : 0.2 + s.lightness / 200}">
          <span class="scene-icon" aria-hidden="true">${s.icon}</span>
          <h3>${escapeHtml(s.name)}</h3>
          <p>${escapeHtml(s.desc || tagOf(s))}</p>
          <span class="scene-spec">${sceneSpec(s)} · Scene #${s.id}</span>
          ${s.desc ? `<small class="scene-tag">${escapeHtml(tagOf(s))}</small>` : ''}
        </button>
        <button type="button" class="icon-btn scene-edit edit-only" data-scene-edit="${s.id}" aria-label="Sửa cảnh ${escapeHtml(s.name)}">✏️</button>
      </div>`).join('');
    update();
  }

  function update() {  // Tô cảnh đang áp dụng
    $$('#scene-grid .scene').forEach((el) => el.classList.toggle('is-applied', Number(el.dataset.scene) === state.appliedScene));
  }

  // ---- Hộp tạo / sửa cảnh

  function draft() {  // Đọc form thành object cảnh
    const f = form.elements;
    return {
      id: editingId,
      name: f.name.value,
      icon: $('#scene-icons [aria-pressed="true"]')?.dataset.icon ?? '💡',
      off: f.off.checked,
      kelvin: Number(f.kelvin.value),
      lightness: Number(f.lightness.value),
      rooms: $$('#scene-rooms input:checked').map((i) => i.value)
    };
  }

  function paintPreview() {  // Vòng sáng xem trước + chữ
    const d = draft();
    $('#scene-light-fields').hidden = d.off;
    $('#scene-k-text').textContent = `${d.kelvin} K`;
    $('#scene-l-text').textContent = `${d.lightness} %`;
    const light = $('#scene-preview');
    light.style.setProperty('--c', d.off ? '#262c37' : kelvinToHex(d.kelvin));
    light.style.setProperty('--o', d.off ? 0.15 : 0.35 + d.lightness / 160);
    $('#scene-preview-text').textContent = `${d.off ? 'Tắt đèn' : `${d.kelvin} K · ${d.lightness} %`} · ${d.rooms.length ? `${d.rooms.length} phòng` : 'cả nhà'}`;
  }

  function open(id = null) {
    const s = state.scenes.find((x) => x.id === id) ?? { name: '', icon: '🎉', kelvin: 3500, lightness: 70, off: false, rooms: [], builtin: false };
    editingId = id;
    form.querySelector('.form-alert').hidden = true;
    $('#scene-dialog-title').textContent = id == null ? 'Cảnh mới' : `Sửa “${s.name}”`;
    $('#scene-kind').textContent = s.builtin ? 'Cảnh mặc định' : 'Cảnh của bạn';
    form.elements.name.value = s.name;
    form.elements.off.checked = s.off;
    form.elements.kelvin.value = s.kelvin;
    form.elements.lightness.value = s.lightness || 70;
    $('#scene-icons').innerHTML = SCENE_ICONS.map((ic) => `<button type="button" class="icon-choice" data-icon="${ic}" aria-pressed="${ic === s.icon}" aria-label="Biểu tượng ${ic}">${ic}</button>`).join('');
    $('#scene-rooms').innerHTML = ROOMS.map((r) => `<label class="chip-check"><input type="checkbox" value="${r.id}"${s.rooms.includes(r.id) ? ' checked' : ''} /><span>${r.icon} ${escapeHtml(r.name)}</span></label>`).join('');
    $('#scene-delete').hidden = id == null || s.builtin;
    $('#scene-reset').hidden = !s.builtin || !isModified(s);
    paintPreview();
    dialog.showModal();
    if (id == null) form.elements.name.focus();
  }

  function showAlert(msg) {
    const a = form.querySelector('.form-alert');
    a.textContent = msg;
    a.hidden = false;
  }

  $('#scene-grid').addEventListener('click', (e) => {
    const edit = e.target.closest('[data-scene-edit]');
    if (edit) { open(Number(edit.dataset.sceneEdit)); return; }
    const card = e.target.closest('[data-scene]');
    if (card) ctx.recallScene(Number(card.dataset.scene), $('#scene-scope').value);
  });
  $('#scene-new').addEventListener('click', () => open(null));
  form.addEventListener('input', paintPreview);
  $('#scene-icons').addEventListener('click', (e) => {
    const b = e.target.closest('[data-icon]');
    if (!b) return;
    $$('#scene-icons [data-icon]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const res = saveScene(state.scenes, draft());
    if (res.errors) { showAlert(res.errors[0]); return; }
    ctx.saveScenes(res.list);
    dialog.close();
    toast(editingId == null ? `Đã tạo cảnh “${res.scene.name}”` : `Đã lưu cảnh “${res.scene.name}”`);
  });
  $('#scene-delete').addEventListener('click', async () => {
    const s = state.scenes.find((x) => x.id === editingId);
    dialog.close();
    if (!s || !(await confirmAsk(`Xoá cảnh “${s.name}”?`, 'Cảnh tự tạo sẽ bị xoá khỏi danh sách.', 'Xoá cảnh'))) return;
    const list = deleteScene(state.scenes, s.id);
    if (list) { ctx.saveScenes(list); toast(`Đã xoá cảnh “${s.name}”`); }
  });
  $('#scene-reset').addEventListener('click', () => {
    const list = resetScene(state.scenes, editingId);
    if (!list) return;
    ctx.saveScenes(list);
    dialog.close();
    toast('Đã khôi phục cảnh mặc định');
  });

  render();
  return { render, update, open };
}
