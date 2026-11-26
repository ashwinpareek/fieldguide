/* ML.inkDissolve(draw, w, h, opts) — make anything "ink itself in" out of blotches (Somnia's crow).
   draw(ctx) paints your silhouette/drawing in a w×h box; set(t) reveals pixels whose 2-octave blot noise < t.
   const ink = ML.inkDissolve(ctx => { ctx.fill(new Path2D(ML.shapes.CROW)); }, 200, 140, { scale: 3 });
   someCtx.drawImage(ink.canvas, x, y, w*k, h*k);  ink.set(0..1)      (canvas is already DPR/scale-sharp)
   opts: scale (pixel density, default devicePixelRatio), blot (blot size px, default 14), fine (default 4). */
(() => {
  const ML = window.ML; if (ML.inkDissolve) return;
  const T = new Float32Array(65536); let sd = 29; for (let i = 0; i < T.length; i++) T[i] = (sd = sd * 16807 % 2147483647) / 2147483647;
  const vn = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), a = ix & 255, b = iy & 255, a1 = (a + 1) & 255, b1 = (b + 1) & 255;
    const p = T[b * 256 + a], q = T[b * 256 + a1], r = T[b1 * 256 + a], s = T[b1 * 256 + a1]; return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v; };
  ML.inkDissolve = function (draw, w, h, o = {}) {
    const k = o.scale || Math.min(devicePixelRatio || 1, 2), blot = o.blot || 14, fine = o.fine || 4;
    const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k); const cx = cv.getContext('2d');
    const off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height; const ox = off.getContext('2d'); ox.scale(k, k); draw(ox);
    const src = ox.getImageData(0, 0, cv.width, cv.height), out = cx.createImageData(cv.width, cv.height), n = cv.width * cv.height, N = new Float32Array(n);
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) N[y * cv.width + x] = vn(x / (blot * k), y / (blot * k)) * .65 + vn(x / (fine * k) + 50, y / (fine * k)) * .35;
    let last = -1;
    return { canvas: cv, get t() { return last; }, set(t) { if (Math.abs(t - last) < .003) return; last = t; const d = out.data, s = src.data;
      for (let i = 0; i < n; i++) { const j = i * 4, on = s[j + 3] > 0 && N[i] < t * 1.2 - .1; d[j] = s[j]; d[j + 1] = s[j + 1]; d[j + 2] = s[j + 2]; d[j + 3] = on ? s[j + 3] : 0; }
      cx.putImageData(out, 0, 0); } };
  };
})();
