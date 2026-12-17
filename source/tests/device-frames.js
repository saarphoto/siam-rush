// Paste into Safari Web Inspector on a private test build, once per run.
// No injection into the shipped game. Counts visible animation intervals,
// including stalls, without the desktop benchmark's synchronous GPU readback.
(() => {
  const samples = [];
  let last, city, quality;
  function finish() {
    const sorted = samples.slice().sort((a, b) => a - b);
    const percentile = p => sorted[Math.ceil(p * sorted.length) - 1];
    console.log(JSON.stringify({
      city, quality, endQuality: window.__quality?.(),
      count: samples.length, p50: percentile(.50), p95: percentile(.95),
      p99: percentile(.99), over20ms: samples.filter(ms => ms > 20).length,
      samples
    }));
  }
  function measure(t) {
    const game = window.__game;
    if (!document.hidden && game?.state === 'playing') {
      const id = game.cityId || 'bkk';
      if (city && city !== id) return finish();
      if (!city) {
        city = id;
        quality = window.__quality?.();
      }
      if (last !== undefined) samples.push(t - last);
      last = t;
      if (samples.length >= 1800) return finish();
    } else if (city) {
      return finish();
    }
    requestAnimationFrame(measure);
  }
  requestAnimationFrame(measure);
})();
