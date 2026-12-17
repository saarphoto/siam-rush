import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
const clean = () => p.evaluate(()=>{ ['tour','howto','cele','chest','giftCard'].forEach(i=>document.getElementById(i)?.remove()); document.querySelectorAll('.gift,.chestW,#gift').forEach(e=>e.remove()); try{__meta.closeSheet()}catch(e){} __meta.popped=false; });
const shot = async (n, wait=1500) => { await p.waitForTimeout(wait); await p.screenshot({path:`/tmp/ss_${n}.png`}); };
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={city:1,intro:1}; s.gift=new Date().toDateString(); s.day1='before'; s.howtoBiz=1; s.pickSeen=1; m.save.runs=5; s.cardAt=99; s.lvl=6; s.rider='pack'; m.persist(); m.showWorld(); m.worldIntro(); });
await shot(1, 2500);
if (process.env.RIDE) { await p.evaluate(()=>{document.getElementById('tour')?.remove(); __meta.showCity();}); }
if (!process.env.RIDE) try { await clean(); await p.evaluate(()=>{ __meta.showCity(); }); await p.waitForTimeout(1200); await clean(); await p.evaluate(()=>{ __meta.agentIntro(__meta.city()); }); await shot(2, 2000); } catch(e){ errs.push('s2 '+e.message); }
if (!process.env.RIDE) try { await clean(); await p.evaluate(()=>{ __meta.showHowto(()=>{}); }); await shot(3, 1800); } catch(e){ errs.push('s3 '+e.message); }
if (!process.env.RIDE) try { await clean(); await p.evaluate(()=>{ const s=__meta.save.meta; s.cta={}; s.ctaT=0; __meta.maybeCta(__meta.city(), true); }); await shot(4, 2000); } catch(e){ errs.push('s4 '+e.message); }
if (!process.env.RIDE) try { await clean(); await p.evaluate(()=>{ __meta.save.meta.cardAt=0; __meta.queueGiftCard(); }); await p.waitForTimeout(2500); await shot('5a', 200);
  await p.touchscreen.tap(195, 420); await p.waitForTimeout(700); await p.touchscreen.tap(195, 420); await shot('5b', 3200); } catch(e){ errs.push('s5 '+e.message); }
try { await clean(); await p.evaluate(()=>{ document.querySelectorAll('[id*=chest],[class*=chest],[id*=gift],[class*=gift]').forEach(e=>{ if(!e.closest('#hud')) e.remove(); }); __meta.save.meta.cardAt=99; __meta.showCity(); }); await p.waitForTimeout(1200); await clean();
  await p.evaluate(()=>{ document.getElementById('rideBtn').click(); }); await p.waitForTimeout(800);
  await p.evaluate(() => { const g=document.getElementById('bGo')||document.getElementById('slGo'); g && g.click(); });
  await p.waitForFunction(() => __game.state==='intro' || __game.state==='playing', null, {timeout: 120000});
  await shot(6, 2500);
  await p.evaluate(()=>{ __game.endIntro&&__game.endIntro(); __game.invuln=999; });
  await p.waitForTimeout(6000);
  await p.evaluate(()=>{ const g=__game; g.state='paused'; const it=g.getItem('ticket'); it.x=0; it.z=-13; it.y=1.4; it.group.position.set(0,1.4,-13); document.querySelectorAll('.hint,#hint,#tip').forEach(e=>e.style.display='none'); });
  await shot(7, 1500);
  await p.evaluate(()=>{ __game.ui.goldFx(); clearTimeout(__game.ui._gfx); setTimeout(()=>document.getAnimations().forEach(a=>{ try{ a.currentTime=900; a.pause(); }catch(e){} }),50); }); await shot(8, 1200);
} catch(e){ errs.push('s6 '+e.message); }
console.log('ERR', errs.slice(0,8)); await b.close();
