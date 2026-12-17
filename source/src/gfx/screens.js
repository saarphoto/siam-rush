import { on } from './options.js';

// Only decorate existing surfaces. Keep text, hit areas, stacking order of
// controls, reward flow and presentation timing in the original UI.
export function screens(reduced) {
  const sheet = document.createElement('style');
  const css = [];
  if (on('map'))
    css.push(`
 #world .mapbg{filter:saturate(1.12) contrast(1.045)}
 #world .mapbg::after{content:"";pointer-events:none;position:absolute;inset:0;
 background:radial-gradient(ellipse at 36% 38%,#ffea9b26,transparent 54%,#00327461)}
 #world .pin:not(.lock) .plate{box-shadow:inset 0 2px 1px #ffffff57,0 4px 0 #112656,0 8px 12px #00275373}
 #world .pin:not(.lock) .dot{filter:drop-shadow(0 0 7px #ffe56b)}
 `);
  if (on('city'))
    css.push(`
 #cityScr #cityBg{filter:saturate(1.17) contrast(1.08) brightness(1.055)}
 #cityScr .biz img{filter:drop-shadow(0 6px 4px #24274c59)}
 #cityScr .rcard .art{box-shadow:inset 0 2px 2px #ffffffe0,inset 0 -8px 22px #31204d3d}
 `);
  if (on('goldcard'))
    css.push(`
 #goldFx.on .gcard{background:repeating-linear-gradient(121deg,#fff4 0 1px,transparent 2px 7px),
 linear-gradient(122deg,#f28a00,#fffab8 23%,#ffcb2c 44%,#fff29e 64%,#ffa910);
 box-shadow:inset 0 0 0 3px #e2920e,inset 0 5px 10px #fff8c2,0 6px 0 #aa480b,0 15px 24px #2a134877,0 0 44px #ffce38}
 #goldFx.on .rays{mask-image:radial-gradient(circle,#000 15%,transparent 56%)}
 #goldFx.on .shine{background:linear-gradient(90deg,transparent,#fff7 28%,transparent 35%,white 65%,transparent)}
 `);
  if (on('chest'))
    css.push(`
 #chest .cwrap .chalo{background:radial-gradient(circle,#fffba7 12%,#ffbf38b3 34%,#ff743530 52%,transparent 69%)}
 #chest .cbox img{filter:drop-shadow(0 14px 7px #4c1e4380) drop-shadow(0 0 9px #fff8b8)}
 #chest .cwrap .crays{background:repeating-conic-gradient(#fff8aeab 0 4deg,transparent 4deg 8deg,#fff6cc4d 8deg 10deg,transparent 10deg 22deg)}
 `);
  if (on('finish'))
    css.push(`
 #over .card,#rwin .card{background:linear-gradient(163deg,#fff9dc 0%,white 36%,#fff5ce);
 box-shadow:inset 0 0 0 3px white,0 7px 0 #ce711d,0 18px 35px #04144185,0 0 28px #ffd15852}
 #over .stat.hero{background:linear-gradient(115deg,#10255b,#16498b 45%,#102560);box-shadow:inset 0 3px 3px #0a124785,0 3px 0 #e49313}
 #over #oStars .on{filter:drop-shadow(0 3px 0 #da790d) drop-shadow(0 0 6px #ffca33)}
 `);
  if (!reduced && on('chest'))
    css.push(`
 @keyframes gfxSpark{from{opacity:.45;scale:.91}to{opacity:1;scale:1.04}}
 #chest .chalo::after{content:"";position:absolute;inset:0;pointer-events:none;
 background:radial-gradient(ellipse 4px 9px at 24% 35%,white,transparent),radial-gradient(ellipse 4px 8px at 78% 57%,white,transparent),radial-gradient(circle 4px at 67% 26%,white,transparent);
 animation:gfxSpark 1.1s ease-in-out infinite alternate}
 `);
  if (css.length) {
    sheet.textContent = css.join('\n');
    document.head.append(sheet);
  }
}
