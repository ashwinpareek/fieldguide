/* ML.keyhole(pin, inner, opts) — the "pull back through a keyhole" transition from Somnia's hall.
   `inner` is ANY element filling `pin` (canvas, video, image, a whole scene). At k=0 you see `inner` full-screen;
   as k → 1 it shrinks into a keyhole with a dark depth ring, the keyhole onto an ornate escutcheon plate, the plate
   onto a planked double door with a ring knocker, and (opts.facade) the door onto a church facade with black gridded
   windows, lanterns, siding, steps, a rose window and a scrawl. Ink keeps a constant line weight while zooming.
   const kh = ML.keyhole(pin, canvas, { facade:true, scrawl:'it was never|locked', start:42, end:.42 });
   kh.set(k)  → returns { s, innerScale }  (skip rendering `inner` when innerScale is tiny). Needs ml-core.js. */
(() => {
  const ML = window.ML; if (ML.keyhole) return;
  const NS = 'http://www.w3.org/2000/svg', OUT = 'M-17 42.7A46 46 0 1 1 17 42.7L31 112H-31Z', IN = 'M-10 28.3A30 30 0 1 1 10 28.3L20 92H-20Z';
  let uid = 0;
  ML.keyhole = function (pin, inner, opt = {}) {
    const o = Object.assign({ wall: '#d4cbaf', door: '#d8cfb4', trim: '#ddd5bb', dark: '#111', ink: '#2a2620', ring: '#2e2a24', facade: true, scrawl: 'it was never|locked', start: 42, end: .42 }, opt);
    const id = 'mlKh' + (++uid), svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '-800 -450 1600 900'); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;visibility:hidden;pointer-events:none';
    svg.innerHTML = `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="-20000" y="-20000" width="40000" height="40000"><rect x="-20000" y="-20000" width="40000" height="40000" fill="#fff"/><path d="${OUT}" fill="#000"/></mask></defs>
      <g class="kh-zoom"><g mask="url(#${id})"><rect x="-20000" y="-20000" width="40000" height="40000" fill="${o.wall}"/><g class="kh-fac" fill="none" stroke="${o.ink}" stroke-width="1.6" stroke-linejoin="round"></g></g>
      <path d="${OUT}${IN}" fill="${o.ring}" fill-rule="evenodd"/><path d="${IN}" fill="none" stroke="#1d1b17" stroke-width="1.5" vector-effect="non-scaling-stroke"/></g>`;
    inner.after(svg);
    const zoom = svg.querySelector('.kh-zoom'), fac = svg.querySelector('.kh-fac');
    const P = (d, a = {}) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d);
      e.setAttribute('vector-effect', 'non-scaling-stroke'); if (a['stroke-width'] && +a['stroke-width'] < 10) a['stroke-width'] = Math.min(2.4, a['stroke-width'] * .55);
      for (const k in a) e.setAttribute(k, a[k]); fac.appendChild(e); return e; };
    if (o.facade) {
      let sid = ''; for (let y = -1640; y < 640; y += 58) sid += `M-3200 ${y}H2800`; P(sid, { 'stroke-width': 2, opacity: .7 });
      [-1450, 1050].forEach(x => P(`M${x - 70} -1700V640M${x + 70} -1700V640M${x - 90} -1700h180`, { fill: o.wall, 'stroke-width': 3 }));
      [-1900, 1500].forEach(x => { P(`M${x - 300} 360V-760a300 300 0 0 1 600 0V360Z`, { fill: o.wall, 'stroke-width': 4 }); P(`M${x - 250} 330V-740a250 250 0 0 1 500 0V330Z`, { fill: o.dark, stroke: 'none' });
      let g = ''; for (let k = 1; k < 3; k++) g += `M${x - 250 + k * 167} -980V330`; for (let k = 0; k < 6; k++) g += `M${x - 250} ${-700 + k * 185}H${x + 250}`; P(g, { stroke: o.wall, 'stroke-width': 18, 'vector-effect': 'none' });
      P(`M${x - 340} 360h680v40h-680Z`, { fill: o.wall }); });
      P('M-850 600V-460a650 650 0 0 1 1300 0V600', { fill: o.wall, 'stroke-width': 5 }); P('M-760 600V-460a560 560 0 0 1 1120 0V600Z', { fill: o.door, 'stroke-width': 4 });
      P('M-250 -1180h100v130h-100Z', { fill: o.wall });
      let pl2 = ''; for (let x = -680; x < 360; x += 115) if (Math.abs(x + 200) > 30) pl2 += `M${x} -400V600`; P(pl2, { 'stroke-width': 2, opacity: .7 }); P('M-200 -1020V600', { 'stroke-width': 4 });
      P('M-640 -320h330v40h-330ZM-90 -320h330v40h-330Z', { fill: o.trim });
      P('M-330 -60m-62 0a62 62 0 1 0 124 0a62 62 0 1 0 -124 0m14 0a48 48 0 1 1 96 0a48 48 0 1 1 -96 0M-330 -140v18', { 'stroke-width': 4 });
      P('M0 -300c40 50 70 80 72 150-16 40-36 60-36 150s20 110 36 150c-2 70-32 100-72 150-40-50-70-80-72-150 16-40 36-60 36-150s-20-110-36-150c2-70 32-100 72-150Z', { fill: o.trim, 'stroke-width': 4 });
      [-1100, 700].forEach(x => P(`M${x - 60} -380l60-90 60 90v150h-120Z M${x - 60} -300h120M${x - 40} -230v-60h80v60`, { fill: o.wall, 'stroke-width': 4 }));
      [-1100, 700].forEach(x => P(`M${x - 50} -270h100v-22h-100Z`, { fill: o.dark, stroke: 'none' }));
      P('M-1000 600h1600M-1060 660h1720M-1120 720h1840M-1180 780h1960', { 'stroke-width': 3 });
      P('M-1000 600L-1250 860M-960 560v-60M-1220 830v-80M-1000 500L-1250 760M400 600L650 860M440 560v-60M620 830v-80M400 500L650 760', { 'stroke-width': 4 });
      P('M-200 -1560m-260 0a260 260 0 1 0 520 0a260 260 0 1 0 -520 0', { fill: o.dark, stroke: 'none' }); let sp = ''; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; sp += `M-200 -1560l${Math.cos(a) * 250} ${Math.sin(a) * 250}`; } P(sp, { stroke: o.wall, 'stroke-width': 18, 'vector-effect': 'none' });
      const tx = document.createElementNS(NS, 'text'); tx.setAttribute('class', 'scrawl'); tx.setAttribute('x', -440); tx.setAttribute('y', -720); tx.setAttribute('transform', 'rotate(-4 -440 -720)');
      tx.innerHTML = (o.scrawl || '').split('|').map((l, i) => `<tspan x="${-460 + i * 60}" dy="${i ? 70 : 0}">${l}</tspan>`).join(''); fac.appendChild(tx);
    } else {  /* door + plate only */
      let pl = ''; for (let x = -680; x < 360; x += 115) pl += `M${x} -1400V900`; P(pl, { 'stroke-width': 2, opacity: .7 });
      P('M-330 -60m-62 0a62 62 0 1 0 124 0a62 62 0 1 0 -124 0m14 0a48 48 0 1 1 96 0a48 48 0 1 1 -96 0M-330 -140v18', { 'stroke-width': 4 });
      P('M0 -300c40 50 70 80 72 150-16 40-36 60-36 150s20 110 36 150c-2 70-32 100-72 150-40-50-70-80-72-150 16-40 36-60 36-150s-20-110-36-150c2-70 32-100 72-150Z', { fill: o.trim, 'stroke-width': 4 });
    }
    const st = { s: o.start, innerScale: 1 };
    st.set = k => {
      const { ease, lerp, range } = ML;
      if (k <= 0) { svg.style.visibility = 'hidden'; inner.style.transform = ''; st.s = o.start; st.innerScale = 1; return st; }
      const e = ease.io(k), s = Math.exp(lerp(Math.log(o.start), Math.log(o.end), e)), c2 = ease.io(range(k, .45, 1));
      const fx = o.facade ? lerp(0, -200, c2) : 0, fy = o.facade ? lerp(0, -380, c2) : 0;
      svg.style.visibility = 'visible'; zoom.setAttribute('transform', `scale(${s}) translate(${-fx} ${-fy})`);
      const W = pin.clientWidth, H = pin.clientHeight, vb = Math.max(W / 1600, H / 900), hx = W / 2 - fx * s * vb, hy = H / 2 - fy * s * vb;
      st.innerScale = Math.min(1, s / (o.start * .62)); st.s = s;
      inner.style.transformOrigin = `${hx}px ${hy}px`; inner.style.transform = `translate(${hx - W / 2}px,${hy - H / 2}px) scale(${st.innerScale})`;
      inner.style.visibility = st.innerScale > .02 ? 'visible' : 'hidden';
      return st; };
    return st;
  };
})();
