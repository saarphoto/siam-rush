import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8765/index.html?chests=1');
await p.waitForFunction(() => window.__goHandler, null, { timeout: 60000 }); await p.waitForTimeout(1500);
await p.evaluate(()=>window.__goHandler());
await p.waitForFunction(() => window.__meta && document.getElementById('chestTest'), null, { timeout: 120000 });
await p.waitForTimeout(3000); await p.evaluate(()=>{ document.getElementById('tour')?.remove(); __meta.closeSheet(); });
await p.screenshot({path:'/tmp/ct1.png'});
for (const r of ['', 'l', 'e']) {
  await p.evaluate((r)=>document.querySelector(`#chestTest button[data-r="${r}"]`).click(), r); await p.waitForTimeout(900);
  const bb = await (await p.$('#chest .cwrap')).boundingBox(); await p.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2); await p.waitForTimeout(450); await p.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2);
  await p.waitForTimeout(3500); console.log(r||'random', await p.evaluate(()=>document.getElementById('gift')?.className + ' ' + document.querySelector('#gift .gt')?.textContent));
  await p.evaluate(()=>document.querySelector('#gift .gx')?.click()); await p.waitForTimeout(500);
}
console.log('ERR', errs); await b.close();
