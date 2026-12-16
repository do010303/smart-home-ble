'use strict';

// Đèn mất kết nối (module lõi, không đụng DOM).
// Bản mô phỏng: "sự cố" (fault) là trạng thái thật của đèn ngoài đời — chỉ đặt được ở Giả lập sự cố.
// App không biết nguyên nhân: nó chỉ thấy đèn không phản hồi (gửi lệnh không có ACK / kiểm tra định kỳ)
// rồi ghi offlineSince và báo người dùng tự kiểm tra, quét để thêm lại, hoặc gỡ đèn hỏng.

export const HEALTH_INTERVAL_MS = 10_000;  // kiểm tra định kỳ mỗi 10 giây

export const FAULTS = Object.freeze({
  power: { label: 'Mất điện', detail: 'Tắt công tắc / cầu dao. Cấp điện lại là đèn tự kết nối lại.' },
  reset: { label: 'Bị reset', detail: 'Bật tắt nhiều lần nên đèn quên mạng, về chế độ chờ ghép nối — quét sẽ thấy lại.' },
  broken: { label: 'Hỏng phần cứng', detail: 'Đèn không bao giờ phản hồi nữa — cần gỡ và thay đèn mới.' }
});

export const isOffline = (l) => Number.isFinite(l?.offlineSince);
export const isReachable = (l) => !l?.fault;  // đèn ngoài đời còn nhận lệnh
export const offlineLights = (lights) => lights.filter(isOffline);

// Kiểm tra định kỳ: đèn có sự cố → đánh dấu mất kết nối (giữ mốc thời gian cũ); đèn bình thường → hết mất kết nối.
// Trả { lights, lost, back }: lost / back = id đèn vừa mất / vừa có lại kết nối.
export function checkHealth(lights, now = Date.now()) {
  const lost = [];
  const back = [];
  const out = lights.map((l) => {
    if (l.fault && !isOffline(l)) { lost.push(l.id); return { ...l, offlineSince: now }; }
    if (!l.fault && isOffline(l)) {
      back.push(l.id);
      const { offlineSince, ...rest } = l;
      return rest;
    }
    return l;
  });
  return { lights: out, lost, back };
}

// Danh sách quét: đèn mới chưa vào mạng + đèn trong nhà đã bị reset (quét thấy lại, thêm lại đúng chỗ cũ).
export function scanPool(candidates, lights) {
  const taken = new Set(lights.map((l) => l.uuid).filter(Boolean));
  const fresh = candidates.filter((c) => !taken.has(c.uuid));
  const again = lights.filter((l) => l.fault === 'reset').map((l) => ({
    uuid: l.uuid ?? `RESET-${l.id}`, model: l.model ?? `LED ${l.watts}W`, rssi: -60, watts: l.watts,
    fw: l.fw, oob: 'No OOB', readd: l.id, name: l.name
  }));
  return [...again, ...fresh];
}

// "mất kết nối từ 10:32" / "từ 15/12 10:32" nếu khác ngày.
export function offlineText(since, now = Date.now()) {
  const d = new Date(since);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return new Date(now).toDateString() === d.toDateString() ? `từ ${hm}` : `từ ${d.getDate()}/${d.getMonth() + 1} ${hm}`;
}
