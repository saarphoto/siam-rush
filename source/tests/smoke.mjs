import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={world:1,city:1}; s.sp={d3:1,d7:1,d30:1,r10:1,r50:1,r100:1}; s.gift=new Date().toDateString(); s.day1='before'; s.howtoBiz=1; s.pickSeen=1;
  m.save.runs=5; s.cardAt=99; s.lvl=6; m.save.wallet=900000; m.persist(); m.showCity(); });
await p.waitForTimeout(1500); await p.evaluate(()=>{ document.getElementById('tour')?.remove(); __meta.closeSheet(); });
// slow the page's animations down 5x so the screenshots catch each phase
const cdp = await p.context().newCDPSession(p); await cdp.send('Animation.enable'); await cdp.send('Animation.setPlaybackRate', { playbackRate: 1 });
await p.evaluate(()=>{ const m=__meta; m.openChest({perk:m.perk('revive')}); });
await p.waitForTimeout(900);
const bb = await (await p.$('#chest .cwrap')).boundingBox(); const tap=()=>p.touchscreen.tap(bb.x+bb.width/2, bb.y+bb.height/2);
await tap(); await p.waitForTimeout(450); await tap();
const t0=Date.now(); const shots=[600,1000,1250,1450,1700,2000,2400];
for (const ms of shots) { const w = ms-(Date.now()-t0); if (w>0) await p.waitForTimeout(w); await p.screenshot({path:`/tmp/sm_${ms}.png`}); }
console.log(await p.evaluate(()=>[!!document.getElementById('chest'), !!document.getElementById('gsmoke'), document.getElementById('gift')?.className]));
console.log('ERR', errs); await b.close();
