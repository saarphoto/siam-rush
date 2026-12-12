import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={city:1,intro:1}; s.gift=new Date().toDateString(); s.day1='before'; s.howtoBiz=1; s.pickSeen=1; m.save.runs=5; s.cardAt=99; s.lvl=30; s.rider='party';
  s.reveal=['bkk','cnx','hkt','usm','kpg']; s.visit=s.visit||{}; for (const id of s.reveal) s.visit[id]=Date.now(); s.cta={bkk:1,cnx:1,hkt:1,usm:1,kpg:1}; s.city='kpg'; m.persist(); m.showCity(); });
await p.waitForTimeout(1500);
await p.evaluate(()=>{ document.getElementById('tour')?.remove(); __meta.closeSheet&&__meta.closeSheet(); document.getElementById('rideBtn').click(); });
await p.waitForTimeout(1000);
await p.evaluate(() => { const g=document.getElementById('bGo')||document.getElementById('slGo'); g && g.click(); });
await p.waitForFunction(() => __game.state==='intro' || __game.state==='playing', null, {timeout: 180000});
await p.evaluate(()=>{ __game.endIntro&&__game.endIntro(); __game.invuln=999; const e=__game.cityEvent; e.from=__game.dist+20; });
await p.waitForFunction(()=>__game.obstacles.some(o=>o.cross&&o.z>-22&&o.z<-8), null, {timeout:200000}); await p.screenshot({path:'/tmp/ct_near.png'}); for (let i=0;i<1;i++){ await p.waitForTimeout(2000); console.log(JSON.stringify(await p.evaluate(()=>{ const g=__game; return { d:Math.round(g.dist), n:g.cityEvent.n, wk:g.walkerKinds().length, cross:g.obstacles.filter(o=>o.cross).map(o=>[o.type,o.x.toFixed(1),Math.round(o.z),!!o.group.userData.pusher]) }; }))); }
console.log(errs); await b.close();
