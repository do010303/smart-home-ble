'use strict';

// Hướng dẫn tạo sơ đồ cho người mới (hiện trong Sửa sơ đồ): đưa bản vẽ vào → căn ảnh → vẽ phòng → quét & đặt đèn → Xong.
// Bước tự đánh dấu ✓ theo việc đã làm; bước đang làm có nút "Làm ngay". Tự hiện khi tài khoản chưa xong lần đầu;
// ai cũng mở lại được bằng nút ❓ Hướng dẫn. Bấm "Ẩn" thì nhớ theo tài khoản.
export function mountGuide(ctx) {
  const { $, state, escapeHtml } = ctx;
  const offKey = `homemesh-guide-off:${state.uid}`;
  const skipped = new Set();  // bước tuỳ chọn đã bỏ qua (trong lần mở này)
  let open = null;            // null = theo mặc định (người mới thì hiện)

  const bg = () => state.layout.background;
  const STEPS = [
    {
      id: 'plan', title: 'Đưa bản vẽ nhà vào',
      text: 'Tải ảnh chụp bản vẽ / sổ đỏ / bản thiết kế. Không có ảnh thì chọn <b>Mẫu nhà…</b> hoặc tự vẽ.',
      done: () => !!bg() || state.layout.template !== 'blank',
      action: '<label class="btn btn-primary small-btn" for="fp-bg-file" role="button">🖼 Tải ảnh bản vẽ</label>',
      optional: true
    },
    {
      id: 'fit', title: 'Căn ảnh cho vừa khung',
      text: 'Bấm <b>✥ Chỉnh ảnh</b>, kéo ảnh, kéo góc hoặc − / + cho bản vẽ nằm gọn. Ảnh nhiều chi tiết: phóng to khung nhìn bằng nút <b>+</b> ở góc dưới (hoặc chụm 2 ngón).',
      when: () => !!bg(),
      done: () => !!bg()?.box,
      action: '<button type="button" class="btn btn-primary small-btn" data-guide-do="#fp-bg-adjust">✥ Chỉnh ảnh</button>',
      optional: true
    },
    {
      id: 'rooms', title: 'Vẽ phòng khớp bản vẽ',
      text: 'Chọn loại phòng → <b>+ Thêm phòng</b>, kéo phòng tới đúng chỗ, kéo <b>cạnh / góc</b> trùng tường trên ảnh. Chạm phòng để đặt tên. Phòng giống nhau: <b>⧉ Nhân bản</b>.',
      done: () => ctx.levelRooms().length >= 2,
      action: '<button type="button" class="btn btn-primary small-btn" data-guide-do="#fp-add-room">+ Thêm phòng</button>',
      optional: true
    },
    {
      id: 'lights', title: 'Quét & đặt đèn',
      text: 'Bật điện cho đèn → <b>📡 Quét &amp; thêm đèn</b> → chọn đèn (Nháy thử để biết đèn nào) → chạm đúng chỗ đèn trong phòng.',
      done: () => ctx.levelLights().length > 0,
      action: '<button type="button" class="btn btn-primary small-btn" data-guide-do="#fp-scan-open">📡 Quét &amp; thêm đèn</button>'
    },
    {
      id: 'save', title: 'Bấm Xong để lưu',
      text: 'Sơ đồ và đèn được lưu. Muốn sửa lại: <b>✏️ Sửa sơ đồ</b>. Nhà nhiều tầng: <b>＋ Thêm tầng</b> phía trên sơ đồ.',
      done: () => false,
      action: '<button type="button" class="btn btn-primary small-btn" data-guide-do="#fp-done">Xong</button>'
    }
  ];

  const offStored = () => { try { return localStorage.getItem(offKey) === '1'; } catch { return false; } };
  const visible = () => state.editing && (open ?? (state.setup !== 'done' && !offStored()));

  function render() {
    const box = $('#fp-guide');
    $('#fp-guide-toggle').setAttribute('aria-pressed', String(visible()));
    box.hidden = !visible();
    if (box.hidden) return;
    const steps = STEPS.filter((s) => !s.when || s.when());
    const current = steps.find((s) => !s.done() && !skipped.has(s.id)) ?? steps[steps.length - 1];
    const n = steps.indexOf(current) + 1;
    box.innerHTML = `
      <div class="fp-guide-head"><b>🧭 Tạo sơ đồ nhà · bước ${n}/${steps.length}</b>
        <button type="button" class="link-btn" data-guide-hide>Ẩn hướng dẫn</button></div>
      <ol class="fp-guide-steps">${steps.map((s) => {
        const done = s.done() || (skipped.has(s.id) && s !== current);
        const cls = s === current ? 'is-current' : done ? 'is-done' : '';
        return `<li class="${cls}" data-guide-step="${s.id}"><span class="fp-guide-num">${done && s !== current ? '✓' : steps.indexOf(s) + 1}</span>
          <span class="fp-guide-body"><b>${escapeHtml(s.title)}</b>${s === current ? `<small>${s.text}</small>
            <span class="fp-guide-actions">${s.action}${s.optional ? '<button type="button" class="link-btn" data-guide-skip>Bỏ qua bước này</button>' : ''}</span>` : ''}</span></li>`;
      }).join('')}</ol>`;
  }

  $('#fp-guide').addEventListener('click', (e) => {
    const go = e.target.closest('[data-guide-do]');
    if (go) { $(go.dataset.guideDo)?.click(); return; }
    if (e.target.closest('[data-guide-skip]')) {
      skipped.add(e.target.closest('[data-guide-step]').dataset.guideStep);
      render();
      return;
    }
    if (e.target.closest('[data-guide-hide]')) {
      open = false;
      try { localStorage.setItem(offKey, '1'); } catch { /* bỏ qua */ }
      render();
    }
  });
  $('#fp-guide-toggle').addEventListener('click', () => { open = !visible(); render(); });

  function show() {  // Mở hướng dẫn (từ trung tâm hướng dẫn ❓)
    open = true;
    render();
  }

  return { render, show };
}
