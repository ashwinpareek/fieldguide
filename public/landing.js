/* --- motion-library: 00-crosshair-cursor --- */
(() => {
  const c = document.querySelector('.ml-cursor'); if (!c || matchMedia('(hover:none)').matches) return;
  document.documentElement.classList.add('has-ml-cursor');
  let x = innerWidth / 2, y = innerHeight / 2, sx = x, sy = y;
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; c.classList.add('on');
    const t = e.target.closest('a,button,[data-cursor=link]');
    c.classList.toggle('link', !!t); c.classList.toggle('text', !t && !!e.target.closest('p,h1,h2,h3,[data-cursor=text]')); });
  addEventListener('pointerleave', () => c.classList.remove('on'));
  (function f() { sx += (x - sx) * .28; sy += (y - sy) * .28; c.style.transform = `translate3d(${sx}px,${sy}px,0)`; requestAnimationFrame(f); })();
})();

/* --- motion-library: 01-hero-spec-stack --- */
(() => {
  document.querySelectorAll('.p-hero').forEach(root => {
    const { clamp, lerp, range, ease, scene, blockWord } = ML;
    const $ = s => root.querySelector(s);
    blockWord($('.wm'), root.dataset.word || 'FIGURE');
    /* dot chip: three dots at fixed spots that orbit slowly */
    const dots = [...root.querySelectorAll('.dotchip i')], D = [[.72, .26, .1], [.28, .62, .09], [.36, .7, .17]];
    /* marquee words, duplicated for a seamless loop */
    const words = ['English', 'Español', 'العربية', 'हिन्दी', '日本語', 'Français', 'Tagalog', 'Deutsch', 'Português', 'Kiswahili'], track = $('.track');
    track.innerHTML = [...words, ...words, ...words, ...words].map(w => `<div>${w}</div>`).join('');
    const bg = $('.bg'), wm = $('.wm'), v = $('.v'), chips = $('.chips'), h = $('.h'), h2 = $('.h2'), ml = $('.mini.l'), mr = $('.mini.r');
    let loopH = 0; const measure = () => { loopH = track.scrollHeight / 2; }; measure(); addEventListener('resize', measure);
    scene(root, (p, s) => {
      const vh = innerHeight, vw = innerWidth;
      /* vertical card: starts low, rises out of frame */
      v.style.transform = `translate3d(0,${lerp(.55, -.62, ease.inOutQuad(range(p, 0, .62))) * vh}px,0)`;
      chips.style.transform = `translate3d(0,${lerp(.55, -1.1, ease.inOutQuad(range(p, 0, .62))) * vh}px,0)`;
      /* wide card: enters from below, parks, leaves upward */
      const hin = ease.out(range(p, .16, .42)), hout = ease.io(range(p, .66, .96));
      h.style.transform = `translate3d(0,${(lerp(1.05, .28, hin) - hout * 1.25) * vh}px,0)`;
      /* side minis fly in from the screen edges */
      const m = ease.out(range(p, .24, .44)) - ease.io(range(p, .7, .9));
      ml.style.transform = `translate3d(${(m - 1) * 16}vw,0,0)`; mr.style.transform = `translate3d(${(1 - m) * 16}vw,0,0)`;
      /* second vertical card trails in */
      h2.style.transform = `translate3d(0,${lerp(1.05, -.05, ease.out(range(p, .62, 1))) * vh}px,0)`;
      /* backdrop photo fades up; wordmark greys out under it */
      const b = range(p, .2, .45); bg.style.opacity = b; bg.style.transform = `scale(${1.12 - b * .12})`;
      bg.style.clipPath = `inset(${(1 - ease.out(b)) * 60}% 0 0 0)`;
      wm.style.fill = b > .02 ? `rgb(${lerp(244, 190, b)},${lerp(244, 190, b)},${lerp(242, 188, b)})` : '';
      /* marquee: time-driven drift + a scroll kick */
      const y = (s.time * 38 + p * 900) % (loopH || 1); track.style.transform = `translate3d(0,${-y}px,0)`;
      dots.forEach((d, i) => { const a = s.time * (.4 + i * .15) + i * 2 + p * 6, r = .16 + i * .05, sz = D[i][2];
        d.style.cssText = `width:${sz * 100}%;height:${sz * 100}%;left:${(50 + Math.cos(a) * r * 100 - sz * 50)}%;top:${(50 + Math.sin(a) * r * 100 - sz * 50)}%`; });
    });
  });
})();

/* --- motion-library: 08-twin-dial-rings --- */
(() => {
  document.querySelectorAll('.p-rings').forEach(root => {
    const { lerp, range, ease, scene } = ML;
    const WORDS = ['(Explain)', '(Protect)', '(Radar)', '(Fees)', '(Declare)', '(Vault)', '(Review)', '(Voice)'];
    const rings = [...root.querySelectorAll('.ring')].map((el, side) => {
      const box = el.querySelector('.labels'), spans = [];
      for (let k = 0; k < 40; k++) { const s = document.createElement('span'); s.textContent = WORDS[k % WORDS.length]; box.appendChild(s); spans.push(s); }
      return { el, box, spans, side, hand: el.querySelector('.hand'), ball: el.querySelector('.ball') };
    });
    const layout = () => rings.forEach(r => { const R = r.el.offsetWidth * .425; r.spans.forEach((s, k) => { const a = k / r.spans.length * Math.PI * 2;
      s.style.transform = `translate(-50%,-50%) rotate(${a}rad) translate(${R}px,0) rotate(${r.side ? 90 : -90}deg)`; }); });
    layout(); addEventListener('resize', layout);
    /* polygon morph: triangle ↔ circle, same vertex count so clip-path can interpolate */
    const N = 48, tri = [], circ = [];
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2 - Math.PI / 2; circ.push([Math.cos(a) * .5, Math.sin(a) * .5]);
      const seg = Math.floor(i / (N / 3)), t = (i % (N / 3)) / (N / 3), v = k => [Math.cos(k * 2.094 - Math.PI / 2) * .56, Math.sin(k * 2.094 - Math.PI / 2) * .56 + .07];
      const A = v(seg), B = v(seg + 1); tri.push([lerp(A[0], B[0], t), lerp(A[1], B[1], t)]); }
    const morph = root.querySelector('.morph');
    scene(root, (p, st) => {
      const vh = innerHeight;
      const enter = ease.out(range(p, 0, .3)), leave = ease.io(range(p, .72, 1));
      rings.forEach(r => { const dir = r.side ? 1 : -1, rot = (p * 140 + st.time * 2) * (r.side ? -1 : 1);
        r.el.style.transform = `translate3d(${dir * leave * 30}vw,${(-.5 + (1 - enter) * .9 - leave * .35) * 100}%,0)`;
        r.box.style.transform = `rotate(${rot}deg)`;
        /* label nearest the centre-facing side becomes the active one */
        const face = r.side ? Math.PI : 0; let best = 0, bd = 9;
        r.spans.forEach((s, k) => { let a = (k / r.spans.length * Math.PI * 2 + rot * Math.PI / 180 - face) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; const d = Math.min(a, Math.PI * 2 - a); if (d < bd) { bd = d; best = k; } });
        r.spans.forEach((s, k) => s.classList.toggle('on', k === best));
        const ha = (r.side ? Math.PI : 0) + Math.sin(p * 6 + r.side) * .9; r.hand.style.transform = `rotate(${ha}rad)`;
        const W = r.el.offsetWidth * .7 * .5 * .92; r.ball.style.transform = `translate(${Math.cos(ha) * W}px,${Math.sin(ha) * W}px)`; });
      const m = ease.io(range(p, .3, .62)), size = lerp(14, Math.min(innerWidth * .11, 150), ease.out(range(p, .45, .9)));
      morph.style.clipPath = 'polygon(' + tri.map((t, i) => `${(lerp(t[0], circ[i][0], m) + .5) * 100}% ${(lerp(t[1], circ[i][1], m) + .5) * 100}%`).join(',') + ')';
      morph.style.transform = `translate3d(0,${(.5 - enter) * 30 + leave * 18}vh,0) scale(${size / 200}) rotate(${(1 - m) * 180 + p * 30}deg)`;
    });
  });
})();

/* --- motion-library: 10-zoom-out-blueprint --- */
(() => {
  document.querySelectorAll('.p-zoom').forEach(root => {
    const { lerp, range, ease, scene } = ML, $ = s => root.querySelector(s);
    const poster = $('.poster'), grid = $('.grid'), tys = [...root.querySelectorAll('.ty')], WORDS = ['check.', 'mask.', 'explain...'];
    let lastN = -1;
    scene(root, p => {
      const vh = innerHeight;
      /* 1) pan down the tall poster, 2) shrink it into a card, 3) card drifts up and leaves */
      const pan = ease.inOutQuad(range(p, 0, .22)), sh = ease.io(range(p, .18, .55)), up = ease.io(range(p, .6, .85));
      const sc = lerp(1, .22, sh), y = -pan * .5 * vh * (1 - sh) - up * vh * .9;
      poster.style.transform = `translate3d(0,${y + sh * vh * .02}px,0) scale(${sc})`;
      poster.style.borderColor = sh > .05 ? '#8a8a86' : 'transparent';
      grid.style.opacity = ease.out(range(p, .35, .6));
      /* typer: each cell types the three words as scroll advances */
      const n = Math.floor(range(p, .7, .95) * 7);
      if (n !== lastN) { lastN = n; tys.forEach((t, i) => { const k = Math.max(0, Math.min(3, n - i)); t.innerHTML = WORDS.slice(0, k).map((w, j) => `<i class="${j === 1 ? 'dim' : ''}">${w}</i>`).join(' '); }); }
    });
  });
})();

/* --- motion-library: 11-footer-wordmark --- */
(() => {
  document.querySelectorAll('.p-foot').forEach(root => {
    const { range, ease, scene } = ML;
    const gs = ML.blockWord(root.querySelector('.wm'), root.dataset.word || 'FIGURE');
    /* back-out easing gives a small overshoot as each letter lands */
    gs.forEach(g => g.dataset.b = g.getAttribute('transform'));
    const back = t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
    scene(root, p => { gs.forEach((g, i) => { const t = range(p, .25 + i * .05, .62 + i * .05); const e = t <= 0 ? 0 : back(t);
      g.setAttribute('transform', `${g.dataset.b} translate(0 ${(1 - e) * 7})`); }); });
  });
})();

/* --- Fieldguide: problem lines reveal --- */
(() => {
  const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('in')), { threshold: .4 });
  document.querySelectorAll('.p-why .line, .p-why .wc, .p-feat .fc, .p-feat .log-demo li').forEach((el, i) => { el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el); });
})();
/* --- Fieldguide: route-slot sentence. Tiles leave a tray and land inside inline slots,
       one per scroll beat, on a short arc. Slots are sized to their tile so the text reflows once. --- */
(() => {
  document.querySelectorAll('.p-slots').forEach((root) => {
    const { range, ease, lerp, scene } = ML;
    const pin = root.querySelector('.pin'), tray = root.querySelector('.tray');
    const tiles = [...root.querySelectorAll('.tile')], slots = [...root.querySelectorAll('.slot')];
    let home = [];
    const layout = () => {
      slots.forEach((s, i) => { s.style.width = tiles[i].offsetWidth + 'px'; s.style.height = tiles[i].offsetHeight + 'px'; });
      const tr = tray.getBoundingClientRect(), pr = pin.getBoundingClientRect();
      let x = 18, y = 22; const gap = 12, W = tr.width - 18;
      home = tiles.map((t) => { const w = t.offsetWidth; if (x + w > W) { x = 0; y += t.offsetHeight + gap; } const h = { x: tr.left - pr.left + x, y: tr.top - pr.top + y }; x += w + gap; return h; });
    };
    layout(); addEventListener('resize', layout); document.fonts?.ready.then(layout);
    scene(root, (p) => {
      const pr = pin.getBoundingClientRect();
      tiles.forEach((t, i) => {
        const a = .08 + i * .11, k = ease.out(range(p, a, a + .12));
        const s = slots[i].getBoundingClientRect();
        const tx = s.left - pr.left, ty = s.top - pr.top, h = home[i] || { x: 0, y: 0 };
        const x = lerp(h.x, tx, k), y = lerp(h.y, ty, k) - Math.sin(Math.PI * k) * 90, r = (1 - k) * (i % 2 ? 8 : -8) + Math.sin(Math.PI * k) * (i % 2 ? -10 : 10);
        t.style.transform = `translate3d(${x}px,${y}px,0) rotate(${r}deg) scale(${1 + Math.sin(Math.PI * k) * .12})`;
        t.classList.toggle('landed', k > .98);
        slots[i].classList.toggle('filled', k > .98);
      });
    });
  });
})();
