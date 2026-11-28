// Ẩn lợi nhuận bằng mật khẩu + giỏ hàng không gộp món trùng: node tests/browser/hideprofit.cjs <site> <ảnh> <service key>
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [site, out, SVC] = process.argv.slice(2);
const PW = process.env.BG_PROFIT_PW;   // mật khẩu xem lợi nhuận: truyền qua biến môi trường, không ghi vào repo công khai
if (!PW) { console.error('Cần đặt BG_PROFIT_PW'); process.exit(2); }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = path.join(site, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': T[path.extname(p)] || 'text/plain' }); r.end(d); } }); }).listen(8788);
const res = []; const ok = (c, m) => { res.push([c, m]); console.log(c ? '  ✔' : '  ✘', m); };
const U = 'http://localhost:8788/';
const db = async q => (await fetch('http://127.0.0.1:54321/rest/v1/' + q, { headers: { apikey: SVC, Authorization: 'Bearer ' + SVC } })).json();
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [tag, opts] of [['pc', { viewport: { width: 1366, height: 900 } }], ['dt', { ...devices['iPhone 13'] }]]) {
    const p = await (await b.newContext(opts)).newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.addInitScript(() => { localStorage.setItem('bonbien.theme', 'normal'); localStorage.setItem('bonbien.motion', 'off'); });
    await p.goto(U); await p.fill('input[type=email]', 'chu@test.vn'); await p.fill('input[type=password]', 'Matkhau@123');
    await p.click('form button:not([type=button])'); await p.waitForSelector('text=Doanh thu hôm nay', { timeout: 15000 }); await p.waitForTimeout(1200);
    const g = p.locator('div.card:has-text("Lợi nhuận hôm nay")').first(), r = p.locator('div.card:has-text("Lợi nhuận thực hôm nay")').first();
    const gt = await g.innerText(), rt = await r.innerText();
    ok(gt.includes('✱✱✱✱✱✱') && rt.includes('✱✱✱✱✱✱') && !/\d\.\d{3}đ/.test(gt + rt), `${tag}: 2 ô lợi nhuận hiện ✱✱✱✱✱✱, không lộ số nào`);
    if (tag === 'dt') await p.screenshot({ path: `${out}/${tag}_an.png` }); else await g.locator('xpath=..').screenshot({ path: `${out}/${tag}_an.png` });
    await g.click(); await p.waitForSelector('text=🔒 Xem lợi nhuận');
    await p.fill('input[aria-label="Mật khẩu xem lợi nhuận"]', '123456'); await p.click('button:has-text("Mở xem")');
    await p.waitForSelector('text=Sai mật khẩu');
    ok((await g.innerText()).includes('✱'), `${tag}: sai mật khẩu → vẫn ẩn, báo "Sai mật khẩu"`);
    await p.fill('input[aria-label="Mật khẩu xem lợi nhuận"]', PW); await p.click('button:has-text("Mở xem")'); await p.waitForTimeout(1300);
    const g2 = await g.innerText(), r2 = await r.innerText();
    ok(!g2.includes('✱') && /đ/.test(g2) && /đ/.test(r2) && await p.locator('text=🔒 Xem lợi nhuận').count() === 0, `${tag}: đúng mật khẩu → hiện cả 2 số (${g2.split('\n')[1]} / ${r2.split('\n')[1]})`);
    await r.click(); await p.waitForTimeout(300);
    ok((await g.innerText()).includes('✱') && (await r.innerText()).includes('✱'), `${tag}: bấm lại → ẩn lại`);
    // Gõ từng phím như người dùng; số toàn khổ (bàn phím một số máy); nút 👁
    await g.click(); const box = p.locator('input[aria-label="Mật khẩu xem lợi nhuận"]');
    ok(await box.getAttribute('type') === 'text' && await box.getAttribute('autocomplete') === 'one-time-code', `${tag}: ô mật khẩu không phải type=password → trình duyệt không tự điền mật khẩu đăng nhập`);
    await box.click(); await p.keyboard.type('ab' + PW + ' '); await p.waitForTimeout(100);
    ok(await box.inputValue() === PW && await p.locator('text=Đã nhập 6 chữ số').count() === 1, `${tag}: chỉ nhận chữ số, hiện "Đã nhập 6 chữ số"`);
    await p.click('button[aria-label="Hiện số đã nhập"]');
    ok(await box.evaluate(e => getComputedStyle(e).webkitTextSecurity || 'none') === 'none', `${tag}: bấm 👁 → thấy số đã nhập`);
    await box.fill(PW.replace(/\d/g, d => String.fromCharCode(d.charCodeAt(0) + 0xFEE0))); await p.click('button:has-text("Mở xem")'); await p.waitForTimeout(1000);
    ok(!(await g.innerText()).includes('✱'), `${tag}: số toàn khổ (bàn phím một số máy) vẫn mở được`);
    await g.click(); await p.waitForTimeout(200);
    await r.click(); await p.fill('input[aria-label="Mật khẩu xem lợi nhuận"]', PW); await p.click('button:has-text("Mở xem")'); await p.waitForTimeout(500);
    await p.goto(U + '#sales'); await p.waitForTimeout(600); await p.goto(U + '#dashboard'); await p.waitForTimeout(1200);
    ok((await p.locator('div.card:has-text("Lợi nhuận hôm nay")').first().innerText()).includes('✱'), `${tag}: rời trang Tổng quan rồi quay lại → tự ẩn lại`);
    // Giỏ hàng: bấm 2 lần cùng món → 2 dòng riêng
    await p.goto(U + '#sales'); await p.waitForSelector('text=Chọn hàng'); await p.waitForTimeout(600);
    const card = p.locator('div.rounded-2xl:has-text("Gạo Nàng Hoa 9")').filter({ has: p.locator('button:has-text("+ Kg")') }).first();
    await card.locator('button:has-text("+ Kg")').click(); await card.locator('button:has-text("+ Kg")').click(); await p.waitForTimeout(300);
    const lines = p.locator('#cart div.rounded-2xl.bg-ruong-50');
    ok(await lines.count() === 2 && await p.locator('text=Giỏ hàng (2)').count() >= 1, `${tag}: bấm "+ Kg" 2 lần cùng món → 2 dòng riêng, mỗi dòng 1 kg`);
    ok(await lines.nth(0).locator('input').nth(1).inputValue() === '1' && await lines.nth(1).locator('input').nth(1).inputValue() === '1', `${tag}: mỗi dòng SL = 1`);
    if (tag === 'pc') await p.locator('#cart').screenshot({ path: `${out}/${tag}_gio.png` });
    await p.locator('button:has-text("Lưu hóa đơn")').first().click(); await p.waitForSelector('text=Đã lưu hóa đơn', { timeout: 10000 });
    const inv = (await db('sales_invoices?select=id,invoice_code,total_amount&order=created_at.desc&limit=1'))[0];
    const its = await db(`sales_invoice_items?select=line_no,quantity,line_total&invoice_id=eq.${inv.id}&order=line_no`);
    ok(its.length === 2 && its.every(x => +x.quantity === 1) && +inv.total_amount === its.reduce((s, x) => s + +x.line_total, 0), `${tag}: hóa đơn ${inv.invoice_code} lưu 2 dòng 1 kg, tổng ${inv.total_amount}đ`);
    await p.click('button:has-text("Tạo hóa đơn mới")');
  }
  ok(!errs.length, 'Không có lỗi JavaScript ' + JSON.stringify(errs.slice(0, 2)));
  await b.close(); srv.close();
  console.log(`\nKẾT QUẢ: ${res.filter(x => x[0]).length} đạt, ${res.filter(x => !x[0]).length} lỗi`);
  process.exit(res.every(x => x[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
