// Che số lợi nhuận / khóa cả trang, nhập mật khẩu mới xem (Tổng quan, Doanh thu & lợi nhuận, Chi tiêu). Dùng chung 1 mật khẩu.
import { useState } from 'react';
import { Modal, Input, Button } from './ui.jsx';

// Mật khẩu xem lợi nhuận: chỉ lưu mã băm (repo công khai). Đây là màn che khi người khác nhìn màn hình,
// không phải bảo mật thật: người rành máy tính vẫn xem được số liệu qua công cụ trình duyệt.
const PROFIT_HASH = '775b984461c2596055d752ed072a4f58085cc0ea6f71096c7c02ed28de7d4429';
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
export const HIDDEN = '✱✱✱✱✱✱';
// Chữ số kể cả số toàn khổ (０-９) của một số bàn phím; bỏ mọi ký tự khác
const digitsOnly = v => String(v).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0)).replace(/\D/g, '');

export function UnlockProfit({ onOk, onClose, where = 'Tổng quan', title = '🔒 Xem lợi nhuận', what = 'xem lợi nhuận' }) {
  const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [see, setSee] = useState(false);
  const submit = async e => {
    e.preventDefault(); setBusy(true);
    if (await sha('bangao-loinhuan:' + digitsOnly(pw)) === PROFIT_HASH) onOk();
    else { setErr(`Sai mật khẩu (bạn đã nhập ${pw.length} chữ số)`); setPw(''); await new Promise(r => setTimeout(r, 800)); }
    setBusy(false);
  };
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <p className="text-sm text-slate-600">Nhập mật khẩu để {what}. Rời trang {where} hoặc tải lại app là số liệu tự ẩn lại.</p>
        {/* Ô chữ thường + che bằng CSS: trình duyệt không tự điền mật khẩu đăng nhập đã lưu vào đây. Chỉ nhận chữ số. */}
        <div className="relative">
          <Input plain type="text" inputMode="numeric" autoComplete="one-time-code" name="profit-pin" autoFocus maxLength={12} value={pw}
            onChange={e => { setPw(digitsOnly(e.target.value)); setErr(''); }} placeholder="Mật khẩu" aria-label="Mật khẩu xem lợi nhuận"
            style={see ? undefined : { WebkitTextSecurity: 'disc' }} className="text-center text-2xl tracking-[.4em] pr-12" />
          <button type="button" onClick={() => setSee(!see)} className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-100 text-lg" aria-label={see ? 'Ẩn số đã nhập' : 'Hiện số đã nhập'}>{see ? '🙈' : '👁'}</button>
        </div>
        <p className="text-xs text-slate-500 text-center">Đã nhập {pw.length} chữ số</p>
        {err && <p className="text-rose-600 font-bold text-sm">⚠️ {err}</p>}
        <Button className="w-full" disabled={busy || !pw}>🔓 Mở xem</Button>
      </form>
    </Modal>
  );
}

/** Khóa cả trang: chưa nhập đúng mật khẩu thì trang chưa được mở (chưa tải số liệu). Rời trang là khóa lại. */
export function PageLock({ name, icon, children }) {
  const [ok, setOk] = useState(false), [ask, setAsk] = useState(true);
  if (ok) return children;
  return (
    <div className="max-w-md mx-auto mt-6 rounded-3xl bg-white/95 shadow-soft p-6 text-center" aria-label={`Trang ${name} đang khóa`}>
      <div className="text-5xl">🔒</div>
      <p className="mt-2 text-lg font-extrabold">{icon} {name} đang khóa</p>
      <p className="text-sm text-slate-600 mt-1">Cần nhập mật khẩu để mở trang này.</p>
      <Button className="w-full mt-4" onClick={() => setAsk(true)}>🔓 Nhập mật khẩu</Button>
      {ask && <UnlockProfit title={`🔒 Mở ${name}`} what={`mở trang ${name}`} where={name} onOk={() => setOk(true)} onClose={() => setAsk(false)} />}
    </div>
  );
}
