'use strict';

// Phần riêng khi chạy trong app Android (Capacitor). Trên trình duyệt: không làm gì.
// Plugin native có sẵn qua window.Capacitor.Plugins (không cần bundler):
//  - App: nút Back của Android
//  - StatusBar: màu thanh trạng thái theo giao diện sáng / tối
//  - Haptics: rung nhẹ khi bật / tắt đèn, chọn cảnh
export function isNativeApp() {
  return !!window.Capacitor?.isNativePlatform?.();
}

export function mountNative(ctx) {
  const { $, $$, state, toast } = ctx;
  if (!isNativeApp()) return { render() {} };
  const { App, StatusBar, Haptics } = window.Capacitor.Plugins;
  document.documentElement.classList.add('is-native');

  // ---- Nút Back: đóng hộp thoại → thoát Sửa sơ đồ → về tab Nhà → bấm 2 lần để thoát
  let lastBack = 0;
  App?.addListener('backButton', () => {
    const open = $$('dialog[open]');
    if (open.length) { open[open.length - 1].close(); return; }
    if (state.editing) { ctx.setEditing(false); return; }
    if (state.view !== 'home') { ctx.setView(['mesh', 'log'].includes(state.view) ? 'settings' : 'home'); return; }
    if (Date.now() - lastBack < 2000) { App.exitApp(); return; }
    lastBack = Date.now();
    toast('Bấm Back lần nữa để thoát');
  });

  // ---- Thanh trạng thái cùng màu nền app
  function render() {
    const dark = state.theme === 'dark';
    StatusBar?.setStyle({ style: dark ? 'DARK' : 'LIGHT' }).catch(() => {});
    StatusBar?.setBackgroundColor({ color: dark ? '#0E1116' : '#F8FAFC' }).catch(() => {});
  }

  // ---- Rung nhẹ khi chạm vào công tắc, kiểu sáng, cảnh, đèn trên sơ đồ
  const TAP = '.switch-row, .switch, [data-scene], [data-preset], .fp-fixture, #fp-all-on, #fp-all-off, [data-add]';
  document.addEventListener('click', (e) => {
    if (e.target.closest(TAP)) Haptics?.impact({ style: 'LIGHT' }).catch(() => {});
  }, true);

  render();
  return { render };
}
