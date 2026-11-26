/* ML.sticker — torn sticker headline: black torn label per line, mustard tape, marker strokes.
   <h2 class="stk">LINE ONE<br>LINE TWO</h2>  →  ML.sticker(el);  ML.sticker.swap(el, 'NEW<br>TEXT')
   swap() is cancellable: a newer swap replaces a pending one, and the HTML is only replaced after
   the out-animation of every line has finished. Needs ml-core.js + sticker.css. */
(() => {
  const ML = window.ML; if (ML.sticker) return;
  let sseed = 1; const srnd = () => (sseed = (sseed * 16807) % 2147483647) / 2147483647;
  const torn = () => { const p = [], n = 9; for (let i = 0; i <= n; i++) p.push(`${i / n * 100}% ${srnd() * 7}%`); p.push(`${100 - srnd() * 1.5}% 50%`);
    for (let i = n; i >= 0; i--) p.push(`${i / n * 100}% ${100 - srnd() * 7}%`); p.push(`${srnd() * 1.5}% 50%`); return `polygon(${p.join(',')})`; };
  function sticker(el, html) {
    if (html != null) el.innerHTML = html;
    sseed = [...el.textContent].reduce((a, c) => a + c.charCodeAt(0), 7) * 31 % 2147483646 + 1;   /* seeded by the text → stable tears */
    const lines = el.innerHTML.split(/<br\s*\/?>/i).map(s => s.trim()).filter(Boolean);
    el.innerHTML = lines.map((l, i) => `<span class="ln" style="--i:${i}"><span class="bg" style="clip-path:${torn()}"></span><span class="tx">${l}</span>` +
      (srnd() < .65 ? `<i class="mk" style="left:${10 + srnd() * 50}%;width:${18 + srnd() * 30}%;transform:rotate(${(srnd() - .5) * 8}deg)"></i>` : '') + `</span>`).join('');
    const tapes = +(el.dataset.tape || 2); for (let k = 0; k < tapes; k++) { const t = document.createElement('i'); t.className = 'tp';
      t.style.cssText = `left:${k % 2 ? 78 + srnd() * 18 : -6 + srnd() * 10}%;top:${15 + srnd() * 60}%;transform:rotate(${(srnd() - .5) * 70}deg)`; el.appendChild(t); }
    el.dataset.lines = lines.length; el.classList.remove('out'); el.classList.add('stk-ready'); void el.offsetWidth; el.classList.add('in');
  }
  sticker.swap = (el, html) => {
    clearTimeout(el._stkT); el._stkNext = html;
    if (!el.classList.contains('stk-ready') || ML.reduce) { sticker(el, html); return; }
    if (!el.classList.contains('out')) { el.classList.remove('in'); el.classList.add('out'); }
    const wait = 380 + (+el.dataset.lines || 1) * 40 + 30;                   /* out duration + last line's stagger */
    el._stkT = setTimeout(() => sticker(el, el._stkNext), wait);
  };
  ML.sticker = sticker;
})();
