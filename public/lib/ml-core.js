/* motion-library core — tiny, dependency-free scroll-scene runtime.
   Inlined into every part so each part works on its own. Safe to include many times. */
window.ML = window.ML || (() => {
  'use strict';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const range = (p, a, b) => clamp((p - a) / (b - a));           /* sub-progress of p inside [a,b] */
  const ease = {
    out: t => 1 - Math.pow(1 - t, 3),
    outExpo: t => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
    io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    inOutQuad: t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    sine: t => -(Math.cos(Math.PI * t) - 1) / 2
  };
  /* frame-rate independent exponential smoothing: same feel at 60, 120 or 144 Hz */
  const damp = (k, dt) => 1 - Math.pow(1 - k, dt * 60);

  /* scene(el, fn, {smooth}): fn(p, state, dt) every frame while el is near the viewport.
     p = 0 when el's top hits the viewport top, 1 when its bottom hits the viewport bottom
     (elements shorter than the viewport: 0 entering from below, 1 leaving at the top).
     p is eased toward the true scroll position (k per 60 Hz frame) for a weighty feel.
     state.time only advances while the scene is on screen, and stays 0 with reduced motion,
     so anything ambient freezes into a static composed frame for those users.
     state.v = smoothed scroll velocity of p (per second), for speed-reactive motion. */
  const scenes = []; let running = false, raf = 0, last = 0;
  function scene(el, fn, opt = {}) {
    const s = { el, fn, p: 0, t: 0, k: reduce ? 1 : (opt.smooth ?? .14), vis: false, first: true, time: 0, v: 0, top: 0, h: 0 };
    scenes.push(s); start(); return s;
  }
  function start() { if (!running && !document.hidden) { running = true; last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now; const vh = innerHeight;
    for (const s of scenes) { const r = s.el.getBoundingClientRect(); s.top = r.top; s.h = r.height; }   /* all reads first … */
    for (const s of scenes) {                                                                              /* … then all writes */
      const total = s.h - vh;
      s.t = total > 1 ? clamp(-s.top / total) : clamp((vh - s.top) / (vh + s.h));
      s.vis = s.top + s.h > -vh * .25 && s.top < vh * 1.25;
      if (s.first) { s.p = s.t; s.first = false; }
      const prev = s.p; s.p += (s.t - s.p) * damp(s.k, dt); if (Math.abs(s.t - s.p) < 1e-5) s.p = s.t;
      s.v += ((s.p - prev) / Math.max(dt, 1e-3) - s.v) * damp(.2, dt);
      if (s.vis) { if (!reduce) s.time += dt; s.fn(s.p, s, dt); }
    }
    raf = requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); running = false; } else start(); });
  addEventListener('pagehide', () => { cancelAnimationFrame(raf); running = false; });
  addEventListener('pageshow', start);
  return { reduce, clamp, lerp, smooth, range, ease, damp, scene };
})();
