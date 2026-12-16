'use strict';

// Trung tâm hướng dẫn: nút ❓ luôn ở thanh trên cùng (mọi màn hình), mở danh sách chủ đề.
// Mỗi chủ đề có cách làm ngắn gọn và nút "Làm ngay" đưa thẳng tới đúng chỗ.
// Nút sửa (vẽ sơ đồ, thêm đèn…) có class .edit-only → thành viên nhà chia sẻ không thấy.
export function mountHelp(ctx) {
  const { $, state } = ctx;
  const dialog = $('#help-dialog');

  const go = {
    plan: () => { ctx.setView('home'); ctx.setEditing(true); ctx.showGuide(); },
    scan: () => ctx.openScan(),
    home: () => ctx.setView('home'),
    scenes: () => ctx.setView('scenes'),
    devices: () => ctx.setView('devices'),
    share: () => { ctx.setView('settings'); $('#share-card')?.scrollIntoView({ block: 'start' }); },
    welcome: () => ctx.showWelcome()
  };

  function open() {
    $('#help-role').hidden = !state.share || state.share.role === 'owner';
    dialog.showModal();
  }

  dialog.addEventListener('click', (e) => {
    const b = e.target.closest('[data-help-go]');
    if (!b) { if (e.target === dialog) dialog.close(); return; }
    dialog.close();
    go[b.dataset.helpGo]?.();
  });
  $('#help-btn').addEventListener('click', open);

  return { open };
}
