// Che lợi nhuận ở Doanh thu, nút lên đầu trang (Bán hàng, điện thoại), ẩn Nhập hàng/Ghi thu
// node tests/browser/round3.cjs <site> <ảnh>   (mật khẩu qua biến BG_PROFIT_PW, không ghi vào repo)
const { chromium, devices } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const [site, out] = process.argv.slice(2); const PW = process.env.BG_PROFIT_PW;
if (!PW) { console.error('Cần đặt BG_PROFIT_PW'); process.exit(2); }
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((q, r) => { let p = path.join(site, q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  fs.readFile(p, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': T[path.extname(p)] || 'text/plain' }); r.end(d); } }); }).listen(8789);
const res = []; const ok = (c, m) => { res.push([c, m]); console.log(c ? '  ✔' : '  ✘', m); };
const U = 'http://localhost:8789/';
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [tag, opts] of [['pc', { viewport: { width: 1366, height: 900 } }], ['dt', { ...devices['iPhone 13'] }]]) {
    const p = await (await b.newContext(opts)).newPage();
    p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await p.addInitScript(() => { localStorage.setItem('bonbien.theme', 'normal'); localStorage.setItem('bonbien.motion', 'off'); });
    await p.goto(U); await p.fill('input[type=email]', 'chu@test.vn'); await p.fill('input[type=password]', 'Matkhau@123');
    await p.click('form button:not([type=button])'); await p.waitForSelector('text=Doanh thu hôm nay', { timeout: 15000 }); await p.waitForTimeout(800);
    // 3. Ẩn Nhập hàng, Ghi thu
    const quick = await p.locator('main').first().innerText();
    ok(!/Nhập hàng/.test(quick) && !/\bGhi thu\b/.test(quick) && /Tạo hóa đơn/.test(quick) && /Chi tiêu/.test(quick), `${tag}: Tổng quan không còn nút "Nhập hàng", "Ghi thu" (vẫn còn Tạo hóa đơn, Chi tiêu)`);
    if (tag === 'dt') await p.click('nav >> text=Thêm');
    const nav = await p.evaluate(() => [...document.querySelectorAll('aside a, aside button, nav a, nav button, [role=dialog] button, div.fixed button')].map(e => e.innerText).join(' | '));
    ok(!/Nhập hàng/.test(nav) && /Thu chi/.test(nav), `${tag}: menu không còn "Nhập hàng", vẫn còn "Thu chi & công nợ"`);
    await p.goto(U + '#purchase'); await p.reload(); await p.waitForTimeout(1200);
    ok(await p.locator('text=Phiếu nhập').count() === 0 || await p.locator('h1:has-text("Nhập hàng")').count() === 0, `${tag}: gõ thẳng #purchase cũng không mở trang Nhập hàng`);
    await p.goto(U + '#cash'); await p.waitForTimeout(1000);
    ok(await p.locator('text=Ghi thu khác').count() === 0 && await p.locator('text=Sổ quỹ').count() >= 1, `${tag}: trang Thu chi không còn ô "Ghi thu khác", vẫn còn Sổ quỹ`);
    // 1. Doanh thu & lợi nhuận: che 2 ô lợi nhuận ngày
    await p.goto(U + '#reports'); await p.waitForSelector('text=Tiền mặt nhận ngày', { timeout: 10000 }); await p.waitForTimeout(800);
    const g = p.locator('[aria-label="Lợi nhuận ngày"]'), r = p.locator('[aria-label="Lợi nhuận thực ngày"]');
    const gt = await g.innerText(), rt = await r.innerText();
    ok(gt.includes('✱✱✱✱✱✱') && rt.includes('✱✱✱✱✱✱') && !/\d\.\d{3}đ/.test(gt + rt), `${tag}: Doanh thu: "Lợi nhuận ngày", "Lợi nhuận thực ngày" hiện ✱, không lộ số`);
    await g.click(); const box = p.locator('input[aria-label="Mật khẩu xem lợi nhuận"]'); await box.click(); await p.keyboard.type('111111'); await p.click('button:has-text("Mở xem")');
    await p.waitForSelector('text=Sai mật khẩu'); ok((await g.innerText()).includes('✱'), `${tag}: Doanh thu: sai mật khẩu → vẫn ẩn`);
    await box.click(); await p.keyboard.type(PW); await p.click('button:has-text("Mở xem")'); await p.waitForTimeout(500);
    ok(!(await g.innerText()).includes('✱') && /đ/.test(await g.innerText()) && !(await r.innerText()).includes('✱'), `${tag}: Doanh thu: đúng mật khẩu (gõ từng phím) → hiện cả 2 số`);
    if (tag === 'dt') await p.screenshot({ path: `${out}/${tag}_doanhthu_mo.png` });
    await r.click(); await p.waitForTimeout(200);
    ok((await g.innerText()).includes('✱') && (await r.innerText()).includes('✱'), `${tag}: Doanh thu: bấm lại → ẩn lại`);
    if (tag === 'dt') await p.screenshot({ path: `${out}/${tag}_doanhthu_an.png` });
    // 2. Bán hàng: nút lên đầu trang (chỉ điện thoại)
    await p.goto(U + '#sales'); await p.waitForSelector('text=Chọn hàng'); await p.waitForTimeout(600);
    const up = p.locator('button[aria-label="Lên đầu trang tìm hàng"]');
    ok(await up.count() === 0, `${tag}: đầu trang chưa hiện nút ⬆`);
    if (tag === 'dt') {
      await p.locator('button:has-text("+ Kg"):not([disabled])').first().click(); await p.waitForTimeout(200);
      await p.click('button:has-text("Giỏ hàng (1)")'); await p.waitForTimeout(1200);
      ok(await up.isVisible(), `${tag}: bấm thanh giỏ hàng → cuộn xuống giỏ, hiện nút ⬆ TÌM`);
      const bb = await up.boundingBox(), cb = await p.locator('button:has-text("Giỏ hàng (1)")').boundingBox();
      ok(bb && cb && bb.y + bb.height <= cb.y, `${tag}: nút ⬆ nằm trên thanh giỏ hàng, không đè lên`);
      await p.screenshot({ path: `${out}/${tag}_nut_len.png` });
      await up.click(); await p.waitForTimeout(1200)
      ok(await p.evaluate(() => scrollY) < 50 && await p.evaluate(() => document.activeElement?.placeholder?.includes('Tên, mã hàng')), `${tag}: bấm ⬆ → về đầu trang, con trỏ sẵn ở ô tìm hàng`);
      ok(await up.count() === 0, `${tag}: về đầu trang thì nút ⬆ tự ẩn`);
    } else {
      ok(await up.count() === 0 || !(await up.isVisible()), `${tag}: máy tính không hiện nút ⬆ (giỏ hàng đã nằm cạnh danh sách hàng)`);
    }
    const w = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); ok(w[0] <= w[1], `${tag}: không tràn ngang`);
  }
  ok(!errs.length, 'Không có lỗi JavaScript ' + JSON.stringify(errs.slice(0, 2)));
  await b.close(); srv.close();
  console.log(`\nKẾT QUẢ: ${res.filter(x => x[0]).length} đạt, ${res.filter(x => !x[0]).length} lỗi`);
  process.exit(res.every(x => x[0]) ? 0 : 1);
})().catch(e => { console.error(e); process.exit(1); });
