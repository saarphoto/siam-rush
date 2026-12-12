import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
const errs=[]; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error' && !/fonts|ERR_/.test(m.text())) errs.push('console: '+m.text()); });
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={world:1,city:1}; s.sp={d3:1,d7:1,d30:1,r10:1,r50:1,r100:1}; s.gift=new Date().toDateString(); s.day1='before'; s.howtoBiz=1; s.pickSeen=1;
  m.save.runs=5; s.cardAt=99; s.lvl=6; m.save.wallet=500000; m.persist(); m.showCity(); });
await p.waitForTimeout(1500); await p.evaluate(()=>{ document.getElementById('tour')?.remove(); __meta.closeSheet(); });
const shot = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/gift_${n}.png` }); };
const close = async () => { await p.evaluate(()=>document.querySelector('#gift .gx')?.click()); await p.waitForTimeout(400); };
// --- build finish
console.log('build', await p.evaluate(() => { const m=__meta, c=m.city(); m.startBuild('shake'); m.finishBuild(c,'shake'); m.startBuild('massage'); const ok=m.perkOk(m.perk('build')); m.showGiftCard({perk:m.perk('build')}); return [ok, m.builds().length, m.cs('bkk').biz.massage.lv]; }));
await shot('build'); await close();
// --- boost: pending doubles
console.log('boost', await p.evaluate(() => { const m=__meta, c=m.city(), b=m.cs('bkk').biz.shake; b.t=Date.now()-2*3600e3; const p0=m.rawPending(c,'shake'); m.showGiftCard({perk:m.perk('boost')}); m.save.meta.boost={from:Date.now()-2*3600e3, until:Date.now()+3600e3}; const p1=m.rawPending(c,'shake'); return [Math.round(p0), Math.round(p1), m.perkOk(m.perk('boost'))]; }));
await shot('boost'); await close();
// --- crew
console.log('crew', await p.evaluate(() => { const m=__meta; const a=m.crews(); m.showGiftCard({perk:m.perk('crew')}); return [a, m.crews(), m.perkOk(m.perk('crew'))]; }));
await close();
// --- collect
console.log('collect', await p.evaluate(() => { const m=__meta; m.save.meta.boost=null; m.cs('bkk').biz.shake.t=Date.now()-5*3600e3; const ok=m.perkOk(m.perk('collect')); const w=m.save.wallet; m.showGiftCard({perk:m.perk('collect')}); return [ok, m.save.wallet-w]; }));
await shot('collect'); await close();
// --- money card
await p.evaluate(() => { const m=__meta; m.showGiftCard(m.drawGift().money ? {money: m.drawGift().money} : m.drawGift()); });
await shot('draw'); await close();
// --- ride perk card on city screen + badge
await p.evaluate(() => { const m=__meta; m.save.meta.perksNext=[]; m.showGiftCard({perk:m.perk('heart')}); });
await shot('heart');
await p.evaluate(() => { const m=__meta; ['shield','magnet','turbo','gold','cash2','revive','tip2','xp2','ease'].forEach(id=>m.save.meta.perksNext.push(id)); });
await close(); await p.evaluate(()=>__meta.showPerkBadge()); await shot('badge');
// --- deck sanity: draw 200 cards, none invalid
console.log('deck', await p.evaluate(() => { const m=__meta; const cnt={}; m.save.meta.perksNext=[]; for (let i=0;i<200;i++){ const c=m.drawGift(); const k=c.money?'money':c.perk.id; cnt[k]=(cnt[k]||0)+1; } return cnt; }));
// --- ride with all perks: start the real ride flow via play
await p.evaluate(() => { const m=__meta; m.save.meta.perksNext=['heart','shield','magnet','turbo','gold','cash2','revive','tip2','xp2','ease']; m.save.meta.rider='pack'; m.persist(); });
await p.evaluate(() => document.getElementById('rideBtn').click()); await p.waitForTimeout(800);
await p.evaluate(() => { const g=document.getElementById('bGo')||document.getElementById('slGo'); g && g.click(); });
await p.waitForTimeout(2500); await p.screenshot({path:'/tmp/gift_load.png'});
await p.waitForFunction(() => __game.state==='intro' || __game.state==='playing', null, {timeout: 120000});
const st = await p.evaluate(() => { const g=__game; g.endIntro && g.endIntro(); return { mods: g.mods, hearts: g.hearts, shields: g.shields, magnet: g.power.magnet, turbo: g.power.turbo, goldTarget: g.goldTarget, goldAt: g.goldAt, on: __meta.save.meta.perksOn, next: __meta.save.meta.perksNext, chip: document.getElementById('perkChip')?.innerText }; });
console.log('ride', JSON.stringify(st));
await p.waitForTimeout(800); await p.screenshot({path:'/tmp/gift_play.png'});
// crash 3+ times to see shield and revive work, then end ride
const cr = await p.evaluate(() => { const g=__game; renderer.setAnimationLoop(null); const o={x:g.x,z:0,type:'car',hw:1,hd:1}; const log=[]; for (let i=0;i<6;i++){ g.invuln=0; g.power.turbo=0; g.power.songkran=0; g.damage({...o}); log.push([g.hearts,g.shields,g.revived,g.state]); } return log; });
console.log('crashes', JSON.stringify(cr));
await p.waitForTimeout(2500);
console.log('after', await p.evaluate(() => [__game.state, __meta.save.meta.perksOn, document.getElementById('perkChip')?.style.display, document.body.dataset.screen]));
const fin = await p.evaluate(() => { const g=__game; g.hearts=4; g.state='playing'; g.revived=false; let i=0; while (g.state!=='over' && i<60*400){ if (g.state==='explain'&&g.endExplain) g.endExplain(); g.update(1/60); g.invuln=Math.max(g.invuln,0.5); i++; } return [g.state, g.won, g.earnings, g.goldGot, g.riderWin && g.riderWin.tip, __meta.save.meta.perksOn, document.getElementById('perkChip').style.display]; });
console.log('finish', JSON.stringify(fin));
console.log('ERR', errs); await b.close();
