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
await p.waitForTimeout(1500); await p.evaluate(()=>{ document.getElementById('tour')?.remove(); __meta.closeSheet(); const m=__meta,c=m.city(); m.startBuild('shake'); m.finishBuild(c,'shake'); m.startBuild('massage'); });
const tapChest = async () => { const bb = await (await p.$('#chest .cwrap')).boundingBox(); await p.mouse.click(bb.x+bb.width/2, bb.y+bb.height/2); };
// chest flow with a legendary gift
await p.evaluate(()=>{ const m=__meta; m.openChest({perk:m.perk('deal')}); });
await p.waitForTimeout(900); await p.screenshot({path:'/tmp/ch_1idle.png'});
await tapChest(); await p.waitForTimeout(200); await p.screenshot({path:'/tmp/ch_2tap1.png'});
await p.waitForTimeout(400); await tapChest(); await p.waitForTimeout(150); await tapChest(); await tapChest(); // extra taps must do nothing
await p.waitForTimeout(650); await p.screenshot({path:'/tmp/ch_3open.png'});
await p.waitForTimeout(800); await p.screenshot({path:'/tmp/ch_4reveal_l.png'});
console.log('after deal', await p.evaluate(()=>[document.querySelectorAll('#gift').length, JSON.stringify(__meta.save.meta.disc), document.querySelector('#chest')?1:0]));
await p.evaluate(()=>document.querySelector('#gift .gx').click()); await p.waitForTimeout(400);
// discount shows in build sheet
await p.evaluate(()=>{ __meta.openBiz('stay'); }); await p.waitForTimeout(600); await p.screenshot({path:'/tmp/ch_5disc.png'});
console.log('disc build', await p.evaluate(()=>{ const m=__meta, c=m.city(); const w=m.save.wallet; m.save.meta.crewUntil=Date.now()+3600e3; m.startBuild('stay'); return [w-m.save.wallet, m.cost(c,'stay',1), JSON.stringify(m.save.meta.disc||null)]; }));
await p.evaluate(()=>__meta.closeSheet());
// reveal cards per rarity directly
for (const id of ['shake3','magnet','bargain','viral','envelope','deal','mechanic','recommend','investor']) {
  await p.evaluate((id)=>{ const m=__meta; document.querySelectorAll('#gift').forEach(e=>e.remove()); m.revealGift(m.applyGift({perk:m.perk(id)})); }, id);
  await p.waitForTimeout(1300); const el=await p.$('#gift .gcard'); await el.screenshot({path:`/tmp/ch_card_${id}.png`});
}
console.log('state', await p.evaluate(()=>{ const m=__meta.save.meta; return {next:m.perksNext, tipBoost:m.tipBoost, viral:!!m.viral}; }));
// draw distribution
console.log('dist', await p.evaluate(()=>{ const m=__meta; m.save.meta.perksNext=[]; delete m.save.meta.disc; m.save.meta.tipBoost=0; const R={c:0,r:0,e:0,l:0}; let rep=0, last=null; for (let i=0;i<4000;i++){ const g=m.drawGift(); R[g.perk.r]++; if (g.perk.id===last) rep++; last=g.perk.id; } return [R, rep]; }));
console.log('ERR', errs); await b.close();
