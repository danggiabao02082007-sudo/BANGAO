// Khóa trang Chi tiêu bằng mật khẩu chung: node tests/browser/lockexp.cjs <site> <ảnh>  (mật khẩu qua BG_PROFIT_PW)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [site, out] = process.argv.slice(2); const PW = process.env.BG_PROFIT_PW;
if (!PW) { console.error('Cần đặt BG_PROFIT_PW'); process.exit(2); }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = path.join(site, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': T[path.extname(p)] || 'text/plain' }); r.end(d); } }); }).listen(8792);
const res = []; const ok = (c, m) => { res.push([c, m]); console.log(c ? '  ✔' : '  ✘', m); };
const U = 'http://localhost:8792/';
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [tag, opts] of [['pc', { viewport: { width: 1366, height: 900 } }], ['dt', { ...devices['iPhone 13'] }]]) {
    const ctx = await b.newContext(opts); const p = await ctx.newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    let expReq = 0; p.on('request', r => { if (/rest\/v1\/(expenses|v_expenses|fixed_costs)/.test(r.url())) expReq++; });
    await p.addInitScript(() => { localStorage.setItem('bonbien.theme', 'normal'); localStorage.setItem('bonbien.motion', 'off'); });
    await p.goto(U); await p.fill('input[type=email]', 'chu@test.vn'); await p.fill('input[type=password]', 'Matkhau@123');
    await p.click('form button:not([type=button])'); await p.waitForSelector('text=Doanh thu hôm nay', { timeout: 15000 }); await p.waitForTimeout(800);
    expReq = 0;
    await p.goto(U + '#expenses'); await p.waitForTimeout(1200);
    ok(await p.locator('text=🔒 Mở Chi tiêu').count() === 1 && await p.locator('[aria-label="Trang Chi tiêu đang khóa"]').count() === 1, `${tag}: vào Chi tiêu → hỏi mật khẩu ngay, trang đang khóa`);
    ok(expReq === 0, `${tag}: chưa mở khóa thì chưa tải số liệu chi tiêu (${expReq} yêu cầu)`);
    const box = p.locator('input[aria-label="Mật khẩu xem lợi nhuận"]');
    await box.click(); await p.keyboard.type('999999'); await p.click('button:has-text("Mở xem")'); await p.waitForSelector('text=Sai mật khẩu');
    ok(await p.locator('[aria-label="Trang Chi tiêu đang khóa"]').count() === 1, `${tag}: sai mật khẩu → vẫn khóa`);
    await p.click('button[aria-label="Đóng"]'); await p.waitForTimeout(200);
    ok(await p.locator('button:has-text("🔓 Nhập mật khẩu")').count() === 1, `${tag}: đóng hộp mật khẩu → còn nút "🔓 Nhập mật khẩu" để mở lại`);
    if (tag === 'dt') await p.screenshot({ path: `${out}/${tag}_chitieu_khoa.png` });
    await p.click('button:has-text("🔓 Nhập mật khẩu")'); await box.click(); await p.keyboard.type(PW); await p.click('button:has-text("Mở xem")'); await p.waitForTimeout(1500);
    ok(await p.locator('[aria-label="Trang Chi tiêu đang khóa"]').count() === 0 && expReq > 0, `${tag}: đúng mật khẩu (chung với ô lợi nhuận) → mở trang Chi tiêu, tải số liệu`);
    await p.goto(U + '#sales'); await p.waitForTimeout(600); await p.goto(U + '#expenses'); await p.waitForTimeout(800);
    ok(await p.locator('[aria-label="Trang Chi tiêu đang khóa"]').count() === 1, `${tag}: rời trang rồi quay lại → khóa lại`);
    // Nút "Chi tiêu" ở Tổng quan cũng bị khóa
    await p.goto(U + '#dashboard'); await p.waitForTimeout(900);
    await p.locator('main button:has-text("Chi tiêu")').first().click(); await p.waitForTimeout(800);
    ok(await p.locator('[aria-label="Trang Chi tiêu đang khóa"]').count() === 1, `${tag}: bấm nút "Chi tiêu" ở Tổng quan → cũng phải nhập mật khẩu`);
    await p.click('button[aria-label="Đóng"]');
    await p.goto(U + '#invoices'); await p.waitForTimeout(800);
    ok(await p.locator('[aria-label$="đang khóa"]').count() === 0, `${tag}: trang khác (Hóa đơn) không bị khóa`);
    await ctx.close();
  }
  ok(!errs.length, 'Không có lỗi JavaScript ' + JSON.stringify(errs.slice(0, 2)));
  await b.close(); srv.close();
  console.log(`\nKẾT QUẢ: ${res.filter(x => x[0]).length} đạt, ${res.filter(x => !x[0]).length} lỗi`);
  process.exit(res.every(x => x[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
