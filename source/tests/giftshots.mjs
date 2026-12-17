import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={world:1,city:1}; s.sp={d3:1,d7:1,d30:1,r10:1,r50:1,r100:1}; s.gift=new Date().toDateString(); s.day1='before'; s.howtoBiz=1; s.pickSeen=1;
  m.save.runs=5; s.cardAt=99; s.lvl=6; m.save.wallet=900000; m.persist(); m.showCity(); });
await p.waitForTimeout(1500); await p.evaluate(()=>{ document.getElementById('tour')?.remove(); __meta.closeSheet(); const m=__meta,c=m.city(); m.startBuild('shake'); m.finishBuild(c,'shake'); m.startBuild('massage'); m.finishBuild(c,'massage'); m.startBuild('stay'); for (const k of ['shake','massage']) m.cs('bkk').biz[k].t=Date.now()-6*3600e3; });
const ids=['heart','cash2','tip2','shield','revive','magnet','turbo','gold','ease','xp2','build','boost','collect','crew','money'];
for (const id of ids) {
  await p.evaluate((id)=>{ const m=__meta; m.save.meta.perksNext=[]; m.save.meta.boost=null; m.save.meta.crewUntil=0; if (id==='money') m.showGiftCard({money:{em:'💦',t:'לכבוד חג הסונגקרן!',x:'מלחמת המים הכי גדולה בעולם עברה ממש על הטוק טוק שלך. התייבשת, והטיפים נשארו.',b:16000}}); else { if (id==='collect') for (const k of ['shake','massage']) m.cs('bkk').biz[k].t=Date.now()-6*3600e3; m.showGiftCard({perk:m.perk(id)}); } }, id);
  await p.waitForTimeout(900);
  const el = await p.$('#gift .gcard'); await el.screenshot({ path: `/tmp/card_${id}.png` });
  await p.evaluate(()=>{ const g=document.getElementById('gift'); g && g.remove(); });
}
await b.close();
