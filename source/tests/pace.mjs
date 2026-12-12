import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
const what = () => p.evaluate(()=>['cele','howto','chest','gift','tour'].filter(id=>document.getElementById(id)).concat(__meta.sheetOpen()?['sheet']:[]).join(',')||'nothing');
const clear = () => p.evaluate(()=>{ ['cele','howto','chest','gift','tour'].forEach(id=>document.getElementById(id)?.remove()); __meta.closeSheet(); });
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={world:1,city:1,intro:1}; s.sp={}; s.gift=new Date().toDateString(); s.day1=new Date().toDateString(); s.pickSeen=1; delete s.cardAt; delete s.howtoBiz;
  m.save.runs=1; m.save.wallet=20000; m.persist(); m.goalMsgs=[{icon:'flag',title:'סיימת את הרחוב',sub:'',rewards:[]}]; m.showCity(); });
await p.waitForTimeout(4000); console.log('after ride 1:', await what()); await clear();
await p.evaluate(()=>__meta.showCity()); await p.waitForTimeout(4000); console.log('next visit:', await what()); await clear();
for (const r of [2,3,4]) { await p.evaluate((r)=>{ __meta.save.runs=r; __meta.showCity(); }, r); await p.waitForTimeout(3500); console.log('after ride', r, ':', await what(), 'cardAt', await p.evaluate(()=>__meta.save.meta.cardAt)); await clear(); }
console.log('ERR', errs); await b.close();
