// Bán nhanh: giỏ hàng món mới lên đầu, −/＋, khách đưa nhanh, ⭐ Hay bán, lưu xong về ô tìm hàng
// node tests/browser/fastsell.cjs <site> <ảnh> <service key>
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [site, out, SVC] = process.argv.slice(2);
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = path.join(site, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': T[path.extname(p)] || 'text/plain' }); r.end(d); } }); }).listen(8791);
const res = []; const ok = (c, m) => { res.push([c, m]); console.log(c ? '  ✔' : '  ✘', m); };
const U = 'http://localhost:8791/';
const db = async q => (await fetch('http://127.0.0.1:54321/rest/v1/' + q, { headers: { apikey: SVC, Authorization: 'Bearer ' + SVC } })).json();
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [tag, opts] of [['dt', { ...devices['iPhone 13'] }], ['pc', { viewport: { width: 1366, height: 900 } }]]) {
    const p = await (await b.newContext(opts)).newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.addInitScript(() => { localStorage.setItem('bonbien.theme', 'normal'); localStorage.setItem('bonbien.motion', 'off'); });
    await p.goto(U); await p.fill('input[type=email]', 'chu@test.vn'); await p.fill('input[type=password]', 'Matkhau@123');
    await p.click('form button:not([type=button])'); await p.waitForSelector('text=Doanh thu hôm nay', { timeout: 15000 });
    await p.goto(U + '#sales'); await p.waitForSelector('text=Chọn hàng'); await p.waitForTimeout(600);
    ok(await p.locator('text=⭐ Hay bán').count() === 0, `${tag}: máy mới chưa bán gì → chưa có hàng "⭐ Hay bán"`);
    const card = n => p.locator('div.rounded-2xl', { hasText: n }).filter({ has: p.locator('button:has-text("+ Kg")') }).first();
    const names = ['Gạo Nàng Hoa 9', 'Nếp cái hoa vàng', 'Gạo Tài Nguyên', 'Cám gạo loại 1', 'Gạo Nàng Hoa 9'];
    for (const n of names) await card(n).locator('button:has-text("+ Kg")').click();
    const lines = p.locator('#cart div.rounded-2xl.bg-ruong-50');
    const heads = await lines.evaluateAll(ls => ls.map(l => l.innerText.split('\n').slice(0, 2).join(' ')));
    ok(heads.length === 5 && /^5 Gạo Nàng Hoa 9/.test(heads[0]) && /^4 Cám/.test(heads[1]) && /^1 Gạo Nàng Hoa 9/.test(heads[4]), `${tag}: giỏ hàng hiện 5 → 1, món nhập sau cùng ở trên (${heads.map(h => h.split(' ')[0]).join(' ')})`);
    // −/＋ ở món trên cùng (món số 5)
    const top = lines.first(), sl = top.locator('input[inputmode=decimal]');
    await top.locator('button[aria-label="Thêm 1"]').click(); await top.locator('button[aria-label="Thêm 1"]').click();
    ok(await sl.inputValue() === '3', `${tag}: bấm ＋ 2 lần → SL 3 (không cần mở bàn phím)`);
    await top.locator('button[aria-label="Bớt 1"]').click();
    ok(await sl.inputValue() === '2', `${tag}: bấm − → SL 2`);
    const h = await lines.first().boundingBox(); ok(h.height < 260, `${tag}: mỗi dòng giỏ hàng gọn (${Math.round(h.height)}px)`);
    if (tag === 'dt') { await p.click('button:has-text("Giỏ hàng (5)")'); await p.waitForTimeout(900); await p.screenshot({ path: `${out}/${tag}_gio_dao.png` }); }
    // Khách đưa nhanh
    const totTxt = await p.locator('text=Tổng thanh toán >> xpath=..').innerText(); const total = Number(totTxt.replace(/\D/g, ''));
    const chips = await p.locator('[aria-label="Khách đưa nhanh"] button').allInnerTexts();
    ok(chips[0] === 'Đưa đủ' && chips.length >= 3, `${tag}: tổng ${total}đ → nút khách đưa: ${chips.join(', ')}`);
    await p.locator('[aria-label="Khách đưa nhanh"] button').nth(1).click(); await p.waitForTimeout(200);
    const given = Number((await p.locator('input[aria-label="Khách đưa"]').inputValue()).replace(/\D/g, ''));
    const chg = await p.locator('[aria-label="Tiền thừa"]').innerText();
    ok(given > total && Number(chg.replace(/\D/g, '')) === given - total, `${tag}: bấm ${chips[1]} → thối lại ${given - total}đ (${chg.replace(/\n/g, ' ')})`);
    if (tag === 'dt') await p.locator('[aria-label="Tiền thừa"]').scrollIntoViewIfNeeded();
    // Lưu → thứ tự dòng trong hóa đơn giữ đúng thứ tự nhập
    await p.locator('button:has-text("Lưu hóa đơn")').first().click(); await p.waitForSelector('text=Đã lưu hóa đơn', { timeout: 10000 });
    const inv = (await db('sales_invoices?select=id,invoice_code,cash_given&order=created_at.desc&limit=1'))[0];
    const its = await db(`sales_invoice_items?select=line_no,product_name,quantity&invoice_id=eq.${inv.id}&order=line_no`);
    const its2 = its.length ? its : await db(`sales_invoice_items?select=line_no,quantity,product_id&invoice_id=eq.${inv.id}&order=line_no`);
    ok(its2.length === 5 && +its2[4].quantity === 2 && +its2[0].quantity === 1 && +inv.cash_given === given, `${tag}: hóa đơn ${inv.invoice_code} lưu 5 dòng đúng thứ tự nhập (dòng 5 = 2 kg), khách đưa ${inv.cash_given}`);
    const first = await p.locator('[role=dialog] button, .fixed button').filter({ hasText: 'Tạo hóa đơn mới' }).first();
    ok(await p.evaluate(() => document.activeElement?.innerText?.includes('Tạo hóa đơn mới')), `${tag}: lưu xong, nút "Tạo hóa đơn mới" được chọn sẵn (Enter là xong)`);
    await first.click(); await p.waitForTimeout(1200);
    ok(await p.evaluate(() => scrollY) < 50 && await p.evaluate(() => document.activeElement?.id === 'sales-search'), `${tag}: tạo hóa đơn mới → về đầu trang, con trỏ ở ô tìm hàng`);
    // ⭐ Hay bán
    await p.waitForSelector('text=⭐ Hay bán');
    const favs = await p.locator('button[aria-label^="Thêm nhanh"]').allInnerTexts();
    ok(/Gạo Nàng Hoa 9/.test(favs[0] || ''), `${tag}: hàng "⭐ Hay bán" có món bán nhiều nhất lên đầu (${(favs[0] || '').split('\n')[0]})`);
    await p.locator('button[aria-label^="Thêm nhanh"]').first().click(); await p.waitForTimeout(200);
    ok(await lines.count() === 1, `${tag}: bấm món ⭐ → vào giỏ ngay`);
    if (tag === 'dt') await p.screenshot({ path: `${out}/${tag}_hay_ban.png` });
    await lines.first().locator('button[aria-label="Xóa dòng"]').click();
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(w[0] <= w[1], `${tag}: không tràn ngang`);
  }
  ok(!errs.length, 'Không có lỗi JavaScript ' + JSON.stringify(errs.slice(0, 2)));
  await b.close(); srv.close();
  console.log(`\nKẾT QUẢ: ${res.filter(x => x[0]).length} đạt, ${res.filter(x => !x[0]).length} lỗi`);
  process.exit(res.every(x => x[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
