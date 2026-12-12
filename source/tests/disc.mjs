import { chromium, devices } from 'playwright';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ ...devices['iPhone 13'] });
const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8765/index.html');
await p.waitForFunction(() => window.__game && window.__meta, null, { timeout: 120000 });
await p.waitForTimeout(2500);
await p.evaluate(()=>{ document.querySelectorAll('#story,#title').forEach(e=>e.remove()); const L=document.getElementById('loading'); if(L) L.style.display='none';
  const m=__meta, s=m.save.meta; s.intro=true; s.tour={world:1,city:1,intro:1}; s.howtoBiz=1; m.save.runs=5; s.cardAt=99; s.lvl=40; m.save.wallet=9e9; m.persist(); m.showCity(); });
await p.waitForTimeout(1500);
console.log(await p.evaluate(()=>{ const m=__meta, c=m.city(), out={};
  // fresh Bangkok: investor = cheapest next build here
  let g=m.applyGift({perk:m.perk('investor')}); out.investorFresh=g.gain; out.base=m.nextBuildBase();
  // the discount does not grow if you wait for an expensive build
  out.priceHotelL1=[m.cost(c,'stay',1), m.buildCost(c,'stay',1)];
  // it expires after 24h
  m.save.meta.disc.until=Date.now()-1; out.afterExpiry=m.discNow(); 
  // everything built: no discount offered, a waiting one is removed
  m.applyGift({perk:m.perk('deal')}); for (const x of ['bkk','cnx','hkt','usm','kpg','pty']) { if(!m.save.meta.reveal.includes(x)) m.save.meta.reveal.push(x); for (const k of ['shake','massage','stay','attr']) { const b=m.cs(x).biz[k]; b.lv=4; delete b.bld; } }
  out.waitingAfterAllBuilt=m.discNow(); out.offerDeal=m.perkOk(m.perk('deal')); out.offerCrew=m.perkOk(m.perk('crew')); out.offerInvestor=m.perkOk(m.perk('investor'));
  return out; }));
console.log('ERR', errs); await b.close();
