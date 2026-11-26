/* Fieldguide landing motion. Built on ashwinpareek/motion-library modules
   (ML.scene, ML.sticker, ML.inkDissolve, ML.keyhole, ML.blockWord) and combined into new pieces. */
(() => {
  'use strict';
  const { lerp, range, ease, clamp, smooth, scene, reduce } = ML;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  /* ---------- cursor (motion-library crosshair, re-skinned ink) ---------- */
  (() => {
    const c = $('.ml-cursor'); if (!c || matchMedia('(hover:none)').matches) return;
    document.documentElement.classList.add('has-ml-cursor');
    let x = innerWidth / 2, y = innerHeight / 2, sx = x, sy = y;
    addEventListener('pointermove', (e) => { x = e.clientX; y = e.clientY; c.classList.add('on');
      const t = e.target.closest('a,button'); c.classList.toggle('link', !!t); c.classList.toggle('text', !t && !!e.target.closest('p,h1,h2,h3')); });
    addEventListener('pointerleave', () => c.classList.remove('on'));
    (function f() { sx += (x - sx) * .28; sy += (y - sy) * .28; c.style.transform = `translate3d(${sx}px,${sy}px,0)`; requestAnimationFrame(f); })();
  })();

  /* ---------- 1 · hero: flutter-to-stack (papers physics feel, settling into a form stack) ---------- */
  (() => {
    const stack = $('.stack'); if (!stack) return;
    const FORMS = [
      { head: ['Benefit claim', 'Page 3 of 9'], title: 'Household income', fields: [['Monthly income', '—'], ['People in household', '—'], ['Start date', '—']] },
      { head: ['Insurance claim', 'Form IC-2'], title: 'Describe the loss', fields: [['Date of incident', '—'], ['Policy number', '••••••41'], ['Amount claimed', '—']] },
      { head: ['Tax return', 'Schedule A'], title: 'Deductions', fields: [['Tax ID', '•••••••19'], ['Filing status', 'Single'], ['Dependants', '0']] },
      { head: ['Medical intake', 'New patient'], title: 'About you', fields: [['Date of birth', '••/••/••••'], ['Allergies', '—'], ['Emergency contact', '—']] },
      { head: ['Republic of Examplia · eVisa', '2. Passport'], title: 'Passport details', fields: [['Passport number *', '•••••••78'], ['Valid until *', '2027-03-26', true], ['Issued by *', 'Nigeria']] },
    ];
    const sheets = FORMS.map((f, i) => {
      const el = document.createElement('div'); el.className = 'sheet';
      el.innerHTML = `<div class="sh-head"><b>${f.head[0]}</b><span>${f.head[1]}</span></div><h4>${f.title}</h4>` +
        f.fields.map(([l, v, on]) => `<div class="f${on ? ' on' : ''}"><span>${l}</span><i>${on ? '<mark></mark>' : ''}${v}</i></div>`).join('') +
        `<div class="lines">${'<u></u>'.repeat(5).replace(/<u><\/u>/g, () => `<u style="width:${55 + rnd() * 45}%"></u>`)}</div>`;
      stack.appendChild(el);
      const top = i === FORMS.length - 1;
      el.style.zIndex = i + 1;
      return { el, delay: i * .34, x0: (i % 2 ? 1 : -1) * (180 + rnd() * 160), y0: -innerHeight * .9 - 120, rx0: 28 + rnd() * 18, ry0: (i % 2 ? -1 : 1) * (14 + rnd() * 12), rz0: (i % 2 ? 1 : -1) * (24 + rnd() * 22), ph: rnd() * 6,
        xt: top ? 0 : (i % 2 ? 1 : -1) * (8 + rnd() * 16), yt: -i * 5, rzt: top ? -1.5 : (i % 2 ? 1 : -1) * (2 + rnd() * 4) };
    });
    /* Each sheet glides down on one soft S-curve (like ML.papers' tilt-dependent lift, but deterministic),
       lands, and the next one arrives on top of it. Sheets are layered by z-index, never intersected in 3D. */
    const T = 1.6; let t0 = null;
    const place = (s, t) => {
      const k = clamp((t - s.delay) / T), e = ease.out(k), f = 1 - e;
      const sway = Math.sin(k * Math.PI * 1.6 + s.ph * .2) * 70 * f;
      const x = lerp(s.x0, s.xt, e) + sway, y = lerp(s.y0, s.yt, ease.sine(Math.min(1, k * 1.08)));
      const flip = Math.sin(k * Math.PI) * f;
      s.el.style.opacity = k > 0 ? 1 : 0;
      s.el.style.boxShadow = `0 ${2 + 30 * f}px ${10 + 50 * f}px rgba(22,32,43,${.1 + .08 * f})`;
      s.el.style.transform = `perspective(1600px) translate3d(${x}px,${y}px,0) rotateX(${s.rx0 * flip}deg) rotateY(${s.ry0 * f}deg) rotateZ(${lerp(s.rz0, s.rzt, e)}deg)`;
    };
    const run = (now) => {
      if (t0 == null) t0 = now;
      const t = reduce ? 99 : (now - t0) / 1000;
      sheets.forEach((s) => place(s, t));
      if (t < T + sheets[sheets.length - 1].delay + .1) requestAnimationFrame(run);
      else { document.body.classList.add('ready'); setTimeout(() => { const n = $('.desk .note'); n.classList.add('in'); ML.sticker(n); }, reduce ? 0 : 1500); }
    };
    sheets.forEach((s) => place(s, 0));
    (document.fonts?.ready || Promise.resolve()).then(() => requestAnimationFrame(run));
    /* cursor tilt + scroll drift */
    const desk = $('.desk'); let tx = 0, ty = 0;
    desk.addEventListener('pointermove', (e) => { const r = desk.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - .5); ty = ((e.clientY - r.top) / r.height - .5); });
    desk.addEventListener('pointerleave', () => { tx = ty = 0; });
    let cx = 0, cy = 0;
    scene($('.hero'), (p, st, dt) => {
      cx += (tx - cx) * ML.damp(.08, dt); cy += (ty - cy) * ML.damp(.08, dt);
      stack.style.transform = `translate3d(0,${p * 90}px,0) rotateX(${8 - cy * 10 + p * 10}deg) rotateY(${cx * 14 - 6}deg)`;
    });
  })();

  /* ---------- 2 · plain-language lens: a real 1.6× magnifier that rewrites what it reads ----------
     Scroll drives it through the declaration; pointing at a sentence takes over. Language chips switch
     the plain version (en/es on-device, ar via cloud with masked text — mirrors the app's routing). */
  (() => {
    const root = $('.lens'); if (!root) return;
    const pin = $('.pin', root), ring = $('.lens-ring', root), mag = $('.mag', ring), decl = $('.decl', root), phs = $$('.ph', decl);
    const foot = $('.lf-t', root), prog = $('.lens-prog i', root), cnt = $('.lens-count', root);
    const setText = (lang) => phs.forEach((ph) => { const t = lang === 'en' ? ph.dataset.plain : ph.dataset[lang]; ph._pl.innerHTML = `<b>${t}</b>`; ph._pl.dir = lang === 'ar' ? 'rtl' : 'ltr'; });
    phs.forEach((ph) => { const legal = ph.textContent.trim(); ph.innerHTML = `<span class="lg">${legal}</span><span class="pl"></span>`; ph._pl = $('.pl', ph); });
    setText('en');
    let clone = decl.cloneNode(true); mag.appendChild(clone); let cph = $$('.ph', clone);
    const reclone = () => { clone.remove(); clone = decl.cloneNode(true); mag.appendChild(clone); cph = $$('.ph', clone); layout(); last = -2; };
    const FOOT = { en: 'English runs on your device (Gemini Nano). Nothing is sent.', es: 'Spanish also runs on your device. Nothing is sent.', ar: 'Arabic isn\'t on-device yet: only the form\'s own legal text goes to cloud Gemini — never your answers.' };
    $$('.langs button', root).forEach((b) => b.addEventListener('click', () => {
      $$('.langs button', root).forEach((x) => x.classList.toggle('on', x === b));
      setText(b.dataset.l); foot.textContent = FOOT[b.dataset.l]; reclone();
    }));
    let C = [], D = { x: 0, y: 0, w: 0 }, R = 0;
    const layout = () => {
      const pr = pin.getBoundingClientRect(), dr = decl.getBoundingClientRect();
      D = { x: dr.left - pr.left, y: dr.top - pr.top, w: dr.width }; R = ring.offsetWidth / 2;
      clone.style.width = D.w + 'px';
      C = phs.map((ph) => { const r = ph.getBoundingClientRect(); return { x: r.left - pr.left + Math.min(r.width, D.w * .45) * .5, y: r.top - pr.top + r.height / 2, el: ph }; });
    };
    layout(); addEventListener('resize', layout); document.fonts?.ready.then(layout);
    let hover = null, last = -1, lx = 0, ly = 0;
    pin.addEventListener('pointermove', (e) => { const pr = pin.getBoundingClientRect(); hover = { x: e.clientX - pr.left, y: e.clientY - pr.top }; });
    pin.addEventListener('pointerleave', () => { hover = null; });
    scene(root, (p, st, dt) => {
      let tx, ty, cur;
      if (hover) {
        tx = hover.x; ty = hover.y;
        cur = C.reduce((best, c, i) => (Math.abs(c.y - ty) < Math.abs(C[best].y - ty) ? i : best), 0);
      } else {
        const f = clamp(range(p, .04, .92) * phs.length, 0, phs.length - .001), k = Math.floor(f), fr = smooth(.55, 1, f - k);
        const a = C[k], b = C[Math.min(k + 1, C.length - 1)]; if (!a) return;
        tx = lerp(a.x, b.x, fr); ty = lerp(a.y, b.y, fr); cur = fr > .5 ? Math.min(k + 1, phs.length - 1) : k;
      }
      lx += (tx - lx) * ML.damp(.18, dt); ly += (ty - ly) * ML.damp(.18, dt);
      ring.style.transform = `translate3d(${lx}px,${ly}px,0)`;
      prog.style.transform = `scaleX(${clamp(range(p, .04, .92))})`; cnt.textContent = `${Math.min(phs.length, cur + 1)} / ${phs.length}`;
      /* magnifier: the clone of the declaration, scaled 2× around the lens centre */
      const S = 1.6;
      clone.style.transform = `translate3d(${R - (lx - D.x) * S}px,${R - (ly - D.y) * S}px,0) scale(${S})`;
      const live = hover || p > .05;
      if (cur !== last) { last = cur; [phs, cph].forEach((list) => list.forEach((ph, i) => { ph.classList.toggle('on', live && i === cur); ph.classList.toggle('done', !hover && live && i < cur); })); }
    });
  })();

  /* ---------- 3 · route: tiles leave the tray and land inside the sentence (new; inspired by Offmap) ---------- */
  (() => {
    const root = $('.route'); if (!root) return;
    const pin = $('.pin', root), tray = $('.tray', root), tiles = $$('.tile', root), slots = $$('.slot', root);
    let home = [];
    const layout = () => {
      slots.forEach((s, i) => { s.style.width = tiles[i].offsetWidth + 'px'; s.style.height = tiles[i].offsetHeight + 'px'; });
      const tr = tray.getBoundingClientRect(), pr = pin.getBoundingClientRect();
      let x = 22, y = 26; const gap = 12, W = tr.width - 22;
      home = tiles.map((t) => { const w = t.offsetWidth; if (x + w > W) { x = 22; y += t.offsetHeight + gap; } const h = { x: tr.left - pr.left + x, y: tr.top - pr.top + y, r: (rnd() - .5) * 10 }; x += w + gap; return h; });
    };
    layout(); addEventListener('resize', layout); document.fonts?.ready.then(layout);
    scene(root, (p) => {
      const pr = pin.getBoundingClientRect();
      tiles.forEach((t, i) => {
        const a = .08 + i * .11, k = ease.out(range(p, a, a + .12)), s = slots[i].getBoundingClientRect(), h = home[i] || { x: 0, y: 0, r: 0 };
        const x = lerp(h.x, s.left - pr.left, k), y = lerp(h.y, s.top - pr.top, k) - Math.sin(Math.PI * k) * 110;
        const r = lerp(h.r, 0, k) + Math.sin(Math.PI * k) * (i % 2 ? -12 : 12);
        t.style.transform = `translate3d(${x}px,${y}px,0) rotate(${r}deg) scale(${1 + Math.sin(Math.PI * k) * .14})`;
        t.classList.toggle('landed', k > .98); slots[i].classList.toggle('filled', k > .98);
      });
    });
  })();

  /* ---------- 4 · privacy: the form pulls back through a keyhole (ML.keyhole) ---------- */
  (() => {
    const root = $('.privacy'); if (!root || !ML.keyhole) return;
    const pin = $('.pin', root), inner = $('.kh-inner', root), cap = $('.kh-cap .stk', root);
    const kh = ML.keyhole(pin, inner, { facade: false, wall: '#e9e2d2', door: '#e3dbc9', trim: '#f6f1e6', dark: '#16202b', ink: '#16202b', ring: '#16202b', start: 42, end: .5 });
    const deco = $('.door-deco', root);
    const CAPS = ['Your passport number', 'stays behind your own door.', '0 sensitive values sent.'];
    ML.sticker(cap, CAPS[0]); let ci = 0;
    scene(root, (p) => {
      const k = ease.inOutQuad(range(p, .18, .82)); kh.set(k);
      deco.style.opacity = smooth(.55, .85, k); deco.style.setProperty('--glow', smooth(.75, 1, k));
      const n = p < .3 ? 0 : p < .7 ? 1 : 2;
      if (n !== ci) { ci = n; ML.sticker.swap(cap, CAPS[n]); }
    });
  })();

  /* ---------- 5 · checks: rubber stamps slam down and ink in (ML.inkDissolve) ---------- */
  (() => {
    const root = $('.checks'); if (!root || !ML.inkDissolve) return;
    const card = $('.formcard', root), cv = $('.stamps', root), ctx = cv.getContext('2d'), rows = $$('.fc-row', root);
    const makeStamp = (text, color, w, h) => ML.inkDissolve((c) => {
      c.strokeStyle = color; c.fillStyle = color; c.lineWidth = 5;
      const r = 12; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, r); c.stroke();
      c.lineWidth = 2; c.beginPath(); c.roundRect(12, 12, w - 24, h - 24, r - 4); c.stroke();
      c.font = `800 ${h * .34}px "Inter Tight", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(text, w / 2, h / 2 + 2, w - 40);
    }, w, h, { blot: 9, fine: 3 });
    let S = [];
    const build = () => {
      const r = card.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2);
      cv.width = r.width * k; cv.height = r.height * k; ctx.setTransform(k, 0, 0, k, 0, 0);
      const rr = rows.map((row) => { const b = row.getBoundingClientRect(); return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height }; });
      const W = Math.min(280, r.width * .42), H = W * .3;
      S = [
        { ink: makeStamp('CONTRADICTION', '#c2412d', W, H), x: rr[0].x + rr[0].w * .78, y: rr[0].y + rr[0].h * .5, rot: -8, w: W, h: H, row: 0 },
        { ink: makeStamp('NOT AN OFFICIAL FEE', '#c2412d', W * 1.1, H), x: rr[1].x + rr[1].w * .74, y: rr[1].y + rr[1].h * .5, rot: 5, w: W * 1.1, h: H, row: 1 },
        { ink: makeStamp('LOOK-ALIKE SITE', '#c2412d', W, H), x: rr[2].x + rr[2].w * .76, y: rr[2].y + rr[2].h * .5, rot: -4, w: W, h: H, row: 2 },
        { ink: makeStamp('CHECKED ON YOUR DEVICE', '#1e6b55', W * 1.5, H * 1.1), x: r.width - W * .85, y: r.height - H * .85, rot: -6, w: W * 1.5, h: H * 1.1, row: -1 },
      ];
    };
    (document.fonts?.ready || Promise.resolve()).then(build); addEventListener('resize', build);
    scene(root, (p) => {
      if (!S.length) return;
      ctx.clearRect(0, 0, cv.width, cv.height);
      S.forEach((s, i) => {
        const a = .14 + i * .17, k = range(p, a, a + .1); if (s.row >= 0) rows[s.row].classList.toggle('hit', k > .2);
        if (k <= 0) return;
        const drop = ease.outExpo(clamp(k * 1.6)), sc = lerp(1.9, 1, drop), shake = (1 - drop) * Math.sin(k * 60) * 2;
        s.ink.set(clamp(k * 1.25));
        ctx.save(); ctx.translate(s.x + shake, s.y); ctx.rotate(s.rot * Math.PI / 180); ctx.scale(sc, sc); ctx.globalAlpha = .88 * clamp(k * 3);
        ctx.drawImage(s.ink.canvas, -s.w / 2, -s.h / 2, s.w, s.h); ctx.restore();
      });
    });
  })();

  /* ---------- 6 · features on a cylinder of thick cards; the front card leans toward the cursor ---------- */
  (() => {
    const root = $('.cyl'); if (!root) return;
    const ringEl = $('.ring', root);
    const CARDS = [
      ['1', '(Explain)', 'Field explainer', 'Click any question: plain words, why it matters, the common mistake, what to check. Grounded in the form\'s own instructions.', 'On device', 'g'],
      ['2', '(Protect)', 'PII firewall', 'Passport, ID, card and account numbers are found by code (checksums, patterns, labels) and never put in a prompt.', 'Deterministic', ''],
      ['3', '(Check)', 'Contradiction radar', '“Unemployed” with a salary. A passport that expires too soon. A refusal with no details. Caught as you type.', 'Rules', ''],
      ['4', '(Submit)', 'Submission check', 'Required answers, conflicts, fees against the official schedule, and whether this is the official site at all.', 'Rules', ''],
      ['5', '(Declare)', 'Explain my declaration', 'The legal text above the tick box, as the plain promises you are making. The serious ones are marked.', 'On device', 'g'],
      ['6', '(Remember)', 'Personal facts vault', 'Confirmed answers, AES-encrypted on this device only. Prefills the next form and warns when an answer changes.', 'Device only', 'g'],
      ['7', '(Together)', 'Family review', 'Share a masked copy with someone you trust. They comment; protected fields stay hidden; only you submit.', 'Masked copy', 'b'],
      ['+', '(Voice)', 'Ask out loud', 'Speak in your language and hear the answer. On-device speech where Chrome supports it.', 'Hybrid', 'g'],
    ];
    const N = CARDS.length, step = 360 / N;
    const cards = CARDS.map(([n, t, h, p, rc, cls], i) => {
      const el = document.createElement('div'); el.className = 'card3' + (i === N - 1 ? ' dark' : '');
      el.innerHTML = [10, 8, 6, 4, 2].map((z) => `<i class="slab" style="transform:translateZ(-${z}px)"></i>`).join('') +
        `<div class="face"><span class="n">${n}</span><span class="t">${t}</span><h3>${h}</h3><p>${p}</p><span class="rc ${cls}">${rc}</span></div>`;
      ringEl.appendChild(el); return el;
    });
    let px = 0, py = 0, sx = 0, sy = 0;
    root.addEventListener('pointermove', (e) => { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; });
    scene(root, (p, st, dt) => {
      const w = cards[0].offsetWidth, R = (w / 2) / Math.tan(Math.PI / N) * 1.18;
      sx += (px - sx) * ML.damp(.1, dt); sy += (py - sy) * ML.damp(.1, dt);
      const rot = -p * step * (N - .6);
      ringEl.style.transform = `translateZ(${-R}px) rotateX(${-4 - sy * 4}deg) rotateY(${rot}deg)`;
      cards.forEach((c, i) => {
        let a = (i * step + rot) % 360; if (a > 180) a -= 360; if (a < -180) a += 360;
        const front = smooth(step * .9, 0, Math.abs(a));
        c.style.transform = `rotateY(${i * step}deg) translateZ(${R}px) rotateY(${-sx * 18 * front}deg) rotateX(${sy * 12 * front}deg) translateZ(${front * 40}px)`;
        c.style.opacity = clamp(1 - Math.abs(a) / 150 + .15);
      });
    });
  })();

  /* ---------- 7 · footer wordmark rises letter by letter (motion-library footer-wordmark) ---------- */
  (() => {
    const root = $('.p-foot'); if (!root) return;
    const gs = ML.blockWord($('.wm', root), root.dataset.word);
    gs.forEach((g) => (g.dataset.b = g.getAttribute('transform')));
    const back = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
    scene(root, () => { const r = root.getBoundingClientRect(), v = clamp((innerHeight - r.top) / r.height); gs.forEach((g, i) => { const t = range(v, .3 + i * .03, .6 + i * .03); g.setAttribute('transform', `${g.dataset.b} translate(0 ${(1 - (t <= 0 ? 0 : back(t))) * 7})`); }); });
  })();
})();
