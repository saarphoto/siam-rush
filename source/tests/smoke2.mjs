import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={world:1,city:1}; s.gift=new Date().toDateString(); s.day1='before'; s.howtoBiz=1; m.save.runs=5; s.cardAt=99; m.persist(); m.showCity(); });
await p.waitForTimeout(1500); await p.evaluate(()=>{ document.getElementById('tour')?.remove(); __meta.closeSheet(); });
// build the scene: open chest + smoke, card hidden underneath
await p.evaluate(()=>{ const m=__meta; m.openChest({perk:m.perk('revive')}); });
await p.waitForTimeout(1200);
await p.evaluate(()=>{ const box=document.querySelector('#chest .cwrap'); box.classList.remove('idle'); box.classList.add('open'); document.querySelector('#chest .ctap').style.opacity=0; __meta.chestSmoke(box); document.getElementById('gsmoke').remove=()=>{}; document.getElementById('chest').remove=()=>{}; });
for (const ms of [150, 300, 550]) {
  await p.evaluate((ms)=>{ for (const a of document.getAnimations()) { if (a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#gsmoke')) { a.pause(); a.currentTime = ms; } } }, ms);
  await p.waitForTimeout(300); await p.screenshot({path:`/tmp/sm2_${ms}.png`});
}
// now hide the chest and show the card under the smoke, smoke clearing
await p.evaluate(()=>{ document.getElementById('chest').style.visibility='hidden'; const m=__meta; m.revealGift(m.applyGift({perk:m.perk('revive')}), true); m.showGift(document.getElementById('gift'), {r:'l'}); });
for (const ms of [1150, 1450]) {
  await p.evaluate((ms)=>{ for (const a of document.getAnimations()) { if (a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#gsmoke')) { a.pause(); a.currentTime = ms; } } }, ms);
  await p.waitForTimeout(600); await p.screenshot({path:`/tmp/sm2_${ms}.png`});
}
await b.close();
