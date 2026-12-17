import { Vector3 } from 'three';
import { on } from './options.js';

// Reuse the transparent speed layer. No particles are added to the gameplay
// pool and no event listeners, timers or scoring callbacks are needed.
export function response(game, world, reduced) {
  const smoke = on('smoke'),
    dust = on('dust'),
    speed = on('speedfx'),
    turbo = on('turbo'),
    jump = on('jump'),
    pickup = on('pickup'),
    impact = on('impact');
  let coins = 0,
    flash = 0,
    lastTime = 0;
  const pos = new Vector3();
  const tau = Math.PI * 2;
  return (ctx, dt, max) => {
    const w = ctx.canvas.width,
      h = ctx.canvas.height;
    const t = game.runTime;
    if (game.state !== 'playing' || !w || !h || t < lastTime) {
      coins = game.coinsCollected;
      flash = 0;
      lastTime = t;
      return;
    }
    lastTime = t;
    if (pickup && game.coinsCollected > coins) flash = 1;
    else flash = Math.max(0, flash - dt * 3.4);
    coins = game.coinsCollected;
    ctx.save();
    const disc = (x, y, r, a, color) => {
      ctx.fillStyle = color;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, tau);
      ctx.fill();
    };
    if (smoke && !reduced && !game.sea) {
      game.camera.updateMatrixWorld();
      let budget = max ? 4 : 2;
      for (const segment of world.segments)
        for (const source of segment.steam) {
          const z = source.z + segment.group.position.z;
          if (z > -7 || z < -38 || !budget) continue;
          pos.set(source.x, source.y, z).project(game.camera);
          if (Math.abs(pos.x) < 0.54 || Math.abs(pos.x) > 1.12) continue;
          budget--;
          const scale = w / (6 - z),
            count = max ? 8 : 4;
          for (let j = 0; j < count; j++) {
            const p = (world.time * 0.54 + j / count) % 1;
            disc(
              (pos.x + 1) * w * 0.5 + scale * p * (0.5 + 0.33 * Math.sin(p * 9 + source.x)),
              (1 - pos.y) * h * 0.5 - p * scale * 2.4,
              scale * (0.12 + p * 0.38),
              0.125 * Math.sin(p * Math.PI),
              '#fff2d5',
            );
          }
        }
    }
    const active = turbo && game.power.turbo > 0;
    const k = speed ? Math.min(1, Math.max(0, (game.speed - 20) / 20)) : 0;
    const hurt = impact ? Math.max(0, (game.hurtT - 0.61) / 0.39) : 0;
    if ((k || active || hurt) && !reduced) {
      for (const sign of [-1, 1]) {
        ctx.save();
        ctx.translate(sign < 0 ? w : 0, 0);
        ctx.scale(sign, 1);
        const grad = ctx.createLinearGradient(0, 0, w * 0.135, 0);
        grad.addColorStop(0, hurt ? '#ff6842' : active ? '#ffb321' : '#94eeff');
        grad.addColorStop(1, 'transparent');
        ctx.fillStyle = grad;
        ctx.globalAlpha = hurt ? 0.46 * hurt : active ? 0.33 : k * 0.16;
        ctx.fillRect(0, h * 0.22, w * 0.14, h * 0.78);
        if (!hurt) {
          const count = max ? 9 : 4;
          for (let i = 0; i < count; i++) {
            const p = (t * (1.7 + k) + i * 0.618) % 1;
            const x = w * (0.13 - p * 0.15),
              y = h * (0.31 + ((i * 17) % 11) * 0.05 + p * 0.12);
            ctx.fillStyle = active ? (i % 2 ? '#fffaca' : '#ffb52c') : '#eeffff';
            ctx.globalAlpha = Math.sin(Math.PI * p) * (active ? 0.7 : k * 0.35);
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - w * 0.058, y + (y - h * 0.38) * 0.24);
            ctx.lineTo(x - w * 0.053, y + (y - h * 0.38) * 0.24 + 3);
            ctx.fill();
          }
        }
        ctx.restore();
      }
    }
    // All wheel effects stay behind the vehicle, below the playable horizon.
    if (!reduced && (dust || jump || active || flash)) {
      game.camera.updateMatrixWorld();
      pos.set(game.x, 0.06, 1.1).project(game.camera);
      const x = (pos.x + 1) * w * 0.5,
        y = Math.min(0.84, Math.max(0.74, (1 - pos.y) * 0.5)) * h;
      if (dust && !game.sea && !game.rain && game.jumpT < 0 && game.speed > 12) {
        const count = max ? 10 : 5;
        for (let j = 0; j < count; j++) {
          const p = (t * 2 + j * 0.618) % 1;
          disc(
            x + (j % 2 ? 1 : -1) * w * (0.12 + p * 0.076),
            y + w * (0.24 * p - 0.024 * Math.sin(j * 23)),
            w * (0.008 + 0.028 * p),
            0.18 * (1 - p),
            '#ffdaa3',
          );
        }
      }
      if (active)
        for (const side of [-1, 1]) {
          const ox = x + w * 0.115 * side;
          const g = ctx.createLinearGradient(0, y, 0, h);
          g.addColorStop(0, '#fffbd4');
          g.addColorStop(0.27, '#ffd22c');
          g.addColorStop(1, '#ff6e0000');
          ctx.fillStyle = g;
          ctx.globalAlpha = 0.82 + 0.12 * Math.sin(t * 45);
          ctx.beginPath();
          ctx.moveTo(ox, y);
          ctx.lineTo(ox + w * 0.16 * side, h);
          ctx.lineTo(ox + w * 0.055 * side, h);
          ctx.fill();
        }
      if (jump && game.jumpT >= 0) {
        const p = game.jumpT;
        ctx.strokeStyle = '#fffadd';
        ctx.globalAlpha = 0.68 * (1 - p);
        ctx.lineWidth = 2;
        for (const side of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(
            x,
            y,
            w * (0.14 + p * 0.29),
            w * (0.035 + 0.075 * p),
            0,
            side * 1.57 - 1.2,
            side * 1.57 + 1.2,
          );
          ctx.stroke();
        }
      }
      if (flash)
        for (let i = 0; i < 8; i++) {
          const a = (i * tau) / 8 + t * 1.7,
            r = w * (0.17 + 0.13 * (1 - flash));
          ctx.save();
          ctx.translate(x + r * Math.cos(a), y - 0.12 * w + 0.45 * r * Math.sin(a));
          ctx.scale(flash, flash);
          ctx.globalAlpha = flash;
          ctx.fillStyle = i % 2 ? '#fffce4' : '#ffcc33';
          ctx.beginPath();
          ctx.moveTo(0, -9);
          ctx.lineTo(2, -2);
          ctx.lineTo(6, 0);
          ctx.lineTo(2, 2);
          ctx.lineTo(0, 9);
          ctx.lineTo(-2, 2);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-2, -2);
          ctx.fill();
          ctx.restore();
        }
    }
    ctx.restore();
  };
}
