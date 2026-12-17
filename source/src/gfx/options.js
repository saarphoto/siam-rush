// Session only. Never persist a tier or infer graphics opt-in from v2.
const query = new URLSearchParams(location.search);
export const graphics = query.get('gfx') === '1';
export const on = (key) => graphics && query.get(key) !== '0';

export function tier(gpu, weakGpu, quality) {
  const forced = query.get('tier');
  if (forced === 'max' || forced === 'lite') return forced;
  // iOS can report a capped core count. A high-density iPhone is a
  // candidate, not proof of a particular chip. The frame guard still runs.
  const retinaPhone =
    /iPhone/.test(navigator.userAgent) &&
    window.devicePixelRatio >= 3 &&
    Math.min(screen.width, screen.height) >= 393;
  if (
    quality > 1 ||
    weakGpu ||
    /SwiftShader|llvmpipe|Mali-G5/i.test(gpu) ||
    (navigator.deviceMemory || 8) <= 4 ||
    (!retinaPhone && (navigator.hardwareConcurrency || 8) < 6) ||
    navigator.connection?.saveData
  )
    return 'lite';
  // Safari hides the exact chip. Start capable devices at max, then
  // measure delivered frame intervals rather than guessing a model number.
  return 'max';
}

export function frameBudget(initial) {
  let current = initial,
    frames = 0,
    slow = 0,
    windows = 0;
  return (dt, playing) => {
    if (!playing || document.hidden) {
      frames = slow = windows = 0;
      return current;
    }
    if (current === 'max' && query.get('tier') !== 'max' && on('adaptive')) {
      if (dt > 0.023) slow++;
      if (++frames === 60) {
        windows = slow >= 18 ? windows + 1 : 0;
        if (windows >= 2) current = 'lite';
        frames = slow = 0;
      }
    }
    return current;
  };
}
