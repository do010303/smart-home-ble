'use strict';

import { ROLE_LABELS, can, createShareApi, lightChanges, normalizeServer, shareKey } from '../share.js';

// Chia sẻ nhà qua server trên laptop (`npm run server`).
//   Chủ nhà (web trên laptop): đưa nhà lên server, tạo mã mời, đổi quyền / gỡ người, dừng chia sẻ.
//   Khách (app điện thoại): nhập địa chỉ server + mã mời → vào "Nhà của <chủ>"; nhà riêng của khách giữ nguyên.
// Đồng bộ: mỗi lần lưu → gửi lên server (chủ / quản lý: cả nhà; thành viên: chỉ trạng thái đèn);
// server báo "có thay đổi" qua Server-Sent Events → máy khác tải lại.
export function mountShare(ctx) {
  const { $, state, toast, escapeHtml } = ctx;
  const key = shareKey(state.uid);
  let cfg = read();          // { mode: 'owner' | 'guest', server, houseId, token, role, memberId, ownerName }
  let api = cfg ? createShareApi(cfg.server, cfg.token) : null;
  let version = 0;
  let lastLights = [];       // bản đèn đã đồng bộ (thành viên chỉ gửi phần đổi)
  let timer = 0;
  let events = null;
  let applying = false;      // đang nạp bản từ server → không gửi ngược lên
  let pending = null;        // bản từ server đến khi đang Sửa sơ đồ → nạp khi bấm Xong
  let online = false;

  function read() {
    try { return JSON.parse(localStorage.getItem(key)) ?? null; } catch { return null; }
  }
  function write(next) {
    cfg = next;
    api = cfg ? createShareApi(cfg.server, cfg.token) : null;
    try { if (cfg) localStorage.setItem(key, JSON.stringify(cfg)); else localStorage.removeItem(key); } catch { /* bỏ qua */ }
    state.share = cfg ? { mode: cfg.mode, role: cfg.role, ownerName: cfg.ownerName } : null;
    applyRole();
  }

  const role = () => cfg?.role ?? null;
  const userName = () => ctx.currentUser()?.name ?? 'Tôi';

  function applyRole() {  // Ẩn nút sửa với thành viên (CSS .edit-only), báo trạng thái
    document.documentElement.dataset.role = can(role(), 'edit') ? 'editor' : 'member';
    render();
  }

  // ---- Đồng bộ

  function onSave() {  // app.js gọi sau mỗi lần lưu nhà
    if (!cfg || applying) return;
    clearTimeout(timer);
    timer = setTimeout(push, 250);
  }

  async function push() {
    if (!cfg) return;
    try {
      if (can(role(), 'edit')) {
        version = (await api.putHome(cfg.houseId, ctx.serializeHome())).version;
      } else {
        const changes = lightChanges(lastLights, state.lights);
        if (!changes.length) return;
        version = (await api.patchLights(cfg.houseId, changes)).version;
      }
      lastLights = snapshot();
      setOnline(true);
    } catch (e) { fail(e); }
  }

  const snapshot = () => state.lights.map(({ id, on, kelvin, lightness }) => ({ id, on, kelvin, lightness }));

  async function pull() {  // Tải bản mới nhất từ server
    if (!cfg) return;
    try {
      const r = await api.getHome(cfg.houseId);
      if (r.role !== cfg.role) { write({ ...cfg, role: r.role }); toast(`Quyền của bạn giờ là: ${ROLE_LABELS[r.role]}`); }
      version = r.version;
      setOnline(true);
      if (cfg.mode === 'guest') ctx.cacheShared(r.home);
      apply(r.home);
      if (r.members) renderMembers(r.members);
    } catch (e) { fail(e); }
  }

  function apply(home) {
    if (state.editing) { pending = home; toast('Người khác vừa đổi nhà — sẽ cập nhật khi bạn bấm Xong'); return; }
    applying = true;
    try { ctx.applyHome(home); } finally { applying = false; }
    lastLights = snapshot();
  }

  function afterEdit() {  // Bấm Xong ở Sửa sơ đồ: nạp bản đến trong lúc sửa (nếu có)
    if (!pending) return;
    const h = pending;
    pending = null;
    apply(h);
  }

  // App Android: lệnh mạng đi qua CapacitorHttp (native) → hỏi phiên bản mỗi 2 giây thay cho EventSource
  let poll = 0;
  function startPolling() {
    clearInterval(poll);
    poll = setInterval(async () => {
      if (!cfg) { clearInterval(poll); return; }
      try {
        const r = await api.version(cfg.houseId);
        setOnline(true);
        if (r.role !== cfg.role) { write({ ...cfg, role: r.role }); toast(`Quyền của bạn giờ là: ${ROLE_LABELS[r.role]}`); }
        if (r.version > version) { pull(); if (cfg.mode === 'owner') loadMembers(); }
      } catch (e) { fail(e); }
    }, 2000);
  }

  function listen() {  // Server-Sent Events: có thay đổi → tải lại
    events?.close();
    if (!cfg) return;
    if (window.Capacitor?.isNativePlatform?.() || typeof EventSource === 'undefined') { startPolling(); return; }
    events = new EventSource(api.eventsUrl(cfg.houseId));
    events.addEventListener('hello', () => setOnline(true));
    events.addEventListener('change', (e) => {
      const d = JSON.parse(e.data);
      if (d.what === 'members' && cfg.mode === 'owner') loadMembers();
      if (d.by === cfg.memberId || d.version <= version) return;
      pull();
    });
    events.addEventListener('role', (e) => {
      const r = JSON.parse(e.data).role;
      write({ ...cfg, role: r });
      toast(`Chủ nhà đổi quyền của bạn thành: ${ROLE_LABELS[r]}`);
    });
    events.addEventListener('removed', (e) => leaveLocal(JSON.parse(e.data).reason));
    events.addEventListener('closed', (e) => leaveLocal(JSON.parse(e.data).reason));
    events.onerror = () => setOnline(false);  // EventSource tự kết nối lại
  }

  function fail(e) {
    if (e.status === 401 || e.status === 404) { leaveLocal('Nhà chia sẻ không còn — bạn đã bị gỡ hoặc chủ nhà dừng chia sẻ'); return; }
    if (online || e.status) toast(e.message);
    setOnline(false);
  }

  function setOnline(on) {
    online = on;
    renderChip();
  }

  function leaveLocal(reason) {  // Bỏ cấu hình chia sẻ trên máy này
    const wasGuest = cfg?.mode === 'guest';
    events?.close();
    events = null;
    clearInterval(poll);
    write(null);
    if (wasGuest) ctx.useOwnHome();
    if (reason) toast(reason);
  }

  // ---- Chủ nhà

  async function startSharing() {
    const server = normalizeServer($('#share-server').value || location.origin);
    if (!server) { toast('Nhập địa chỉ server, ví dụ 192.168.1.5:8080'); return; }
    try {
      const r = await createShareApi(server).createHouse(userName(), ctx.serializeHome());
      write({ mode: 'owner', server, houseId: r.houseId, token: r.token, role: 'owner', memberId: r.memberId, ownerName: userName() });
      version = r.version;
      lastLights = snapshot();
      setOnline(true);
      listen();
      loadMembers();
      toast('Đã chia sẻ nhà. Bấm Tạo mã mời để mời người trong nhà.');
    } catch (e) { toast(e.message); }
  }

  async function invite() {
    try {
      const r = await api.invite(cfg.houseId, $('#share-role').value);
      const lan = (r.addresses ?? []).filter((a) => !a.includes('127.0.0.1'));
      const box = $('#share-code-box');
      box.hidden = false;
      box.innerHTML = `<span class="muted small">Mã mời (${ROLE_LABELS[r.role]}, dùng 1 lần, hết hạn sau 15 phút)</span>
        <b class="share-code-num" id="share-code-value">${r.code}</b>
        <span class="small">Trên điện thoại: Cài đặt → Chia sẻ nhà → địa chỉ server <b class="mono">${escapeHtml((lan[0] ?? cfg.server).replace(/^http:\/\//, ''))}</b> → nhập mã → Tham gia nhà.</span>`;
    } catch (e) { fail(e); }
  }

  async function loadMembers() {
    if (cfg?.mode !== 'owner') return;
    try { renderMembers((await api.members(cfg.houseId)).members); } catch (e) { fail(e); }
  }

  function renderMembers(list) {
    $('#share-members').innerHTML = list.map((m) => `<li data-member="${m.id}">
      <span class="share-member-name"><b>${escapeHtml(m.name)}</b>${m.role === 'owner' ? '<small>Chủ nhà (bạn)</small>' : ''}</span>
      ${m.role === 'owner' ? '' : `<select aria-label="Quyền của ${escapeHtml(m.name)}" data-member-role>
          <option value="member"${m.role === 'member' ? ' selected' : ''}>Thành viên</option>
          <option value="manager"${m.role === 'manager' ? ' selected' : ''}>Quản lý</option>
        </select>
        <button type="button" class="btn btn-danger small-btn" data-member-remove>Gỡ</button>`}
    </li>`).join('');
    state.shareCount = list.length;
    renderChip();
  }

  async function stopSharing() {
    const ok = await ctx.confirmAsk('Dừng chia sẻ?', 'Mọi người trong nhà sẽ bị ngắt khỏi nhà của bạn. Nhà của bạn vẫn giữ nguyên trên máy này.', 'Dừng chia sẻ');
    if (!ok) return;
    try { await api.stop(cfg.houseId); } catch { /* server tắt: vẫn bỏ trên máy này */ }
    leaveLocal('Đã dừng chia sẻ');
  }

  // ---- Khách

  async function join() {
    const server = normalizeServer($('#share-server').value);
    const code = $('#share-code').value.trim();
    if (!server) { toast('Nhập địa chỉ server mà chủ nhà gửi, ví dụ 192.168.1.5:8080'); return; }
    if (!/^\d{6}$/.test(code)) { toast('Mã mời gồm 6 số'); return; }
    try {
      const r = await createShareApi(server).join(code, userName());
      write({ mode: 'guest', server, houseId: r.houseId, token: r.token, role: r.role, memberId: r.memberId, ownerName: r.ownerName });
      $('#share-code').value = '';
      await pull();
      listen();
      ctx.setView('home');
      toast(`Đã vào Nhà của ${r.ownerName} · quyền ${ROLE_LABELS[r.role]}`);
    } catch (e) { toast(e.message); }
  }

  async function leave() {
    const ok = await ctx.confirmAsk(`Rời Nhà của ${cfg.ownerName}?`, 'Bạn quay về nhà của mình. Muốn vào lại phải xin chủ nhà mã mời mới.', 'Rời nhà');
    if (!ok) return;
    try { await api.removeMember(cfg.houseId, cfg.memberId); } catch { /* server tắt: vẫn rời trên máy này */ }
    leaveLocal('Đã rời nhà chia sẻ');
  }

  // ---- Giao diện

  function renderChip() {
    const chip = $('#share-chip');
    chip.hidden = !cfg;
    if (!cfg) return;
    chip.classList.toggle('is-offline', !online);
    chip.textContent = cfg.mode === 'owner'
      ? `🔗 Đang chia sẻ${state.shareCount > 1 ? ` · ${state.shareCount} người` : ''}${online ? '' : ' · mất kết nối server'}`
      : `🏠 Nhà của ${cfg.ownerName} · ${ROLE_LABELS[cfg.role]}${online ? '' : ' · mất kết nối'}`;
  }

  function render() {
    $('#share-none').hidden = !!cfg;
    $('#share-owner').hidden = cfg?.mode !== 'owner';
    $('#share-guest').hidden = cfg?.mode !== 'guest';
    $('#share-status').textContent = !cfg ? 'Chưa chia sẻ' : cfg.mode === 'owner' ? 'Đang chia sẻ' : `Khách · ${ROLE_LABELS[cfg.role]}`;
    $('#share-status').className = `tag${cfg ? ' ok' : ''}`;
    if (!cfg && !$('#share-server').value && /^https?:$/.test(location.protocol) && location.port) $('#share-server').value = location.host;
    if (cfg?.mode === 'owner') $('#share-owner-info').innerHTML = `Nhà của bạn đang chia sẻ qua server <b class="mono">${escapeHtml(cfg.server.replace(/^https?:\/\//, ''))}</b>.`;
    if (cfg?.mode === 'guest') {
      $('#share-guest-info').innerHTML = `Bạn đang ở <b>Nhà của ${escapeHtml(cfg.ownerName)}</b> · quyền <b>${ROLE_LABELS[cfg.role]}</b>${cfg.role === 'member' ? ' (bật / tắt, chỉnh độ sáng, màu, gọi cảnh)' : ' (sửa được sơ đồ, đèn, cảnh)'}. Nhà riêng của bạn vẫn giữ trên máy.`;
    }
    renderChip();
  }

  $('#share-start').addEventListener('click', startSharing);
  $('#share-join').addEventListener('click', join);
  $('#share-invite').addEventListener('click', invite);
  $('#share-stop').addEventListener('click', stopSharing);
  $('#share-leave').addEventListener('click', leave);
  $('#share-members').addEventListener('change', async (e) => {
    const li = e.target.closest('[data-member]');
    if (!li || !e.target.matches('[data-member-role]')) return;
    try { await api.setRole(cfg.houseId, li.dataset.member, e.target.value); toast('Đã đổi quyền'); } catch (err) { fail(err); }
  });
  $('#share-members').addEventListener('click', async (e) => {
    const li = e.target.closest('[data-member]');
    if (!li || !e.target.closest('[data-member-remove]')) return;
    const name = li.querySelector('b')?.textContent ?? '';
    if (!(await ctx.confirmAsk(`Gỡ ${name} khỏi nhà?`, 'Người này sẽ không điều khiển được nhà của bạn nữa.', 'Gỡ'))) return;
    try { await api.removeMember(cfg.houseId, li.dataset.member); loadMembers(); toast(`Đã gỡ ${name}`); } catch (err) { fail(err); }
  });

  // Khởi động: đã chia sẻ / đang là khách → kết nối lại
  state.share = cfg ? { mode: cfg.mode, role: cfg.role, ownerName: cfg.ownerName } : null;
  applyRole();
  if (cfg) {
    lastLights = snapshot();
    pull().then(() => { if (cfg) listen(); });
    if (cfg.mode === 'owner') loadMembers();
  }

  return { onSave, afterEdit, render, get isGuest() { return cfg?.mode === 'guest'; }, canEdit: () => can(role(), 'edit') };
}
