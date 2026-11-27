// Fieldguide panel. Works with any adapter (in-page or extension bridge).
import css from './panel.css?inline';
import { loadGuides, guideFor, DEFAULT_GUIDES } from '../engine/guides.js';
import { explainField, answerQuestion, plainLabel, plainLabelsBatch } from '../engine/explain.js';
import { contradictions, audit } from '../engine/checks.js';
import { explainDeclaration } from '../engine/declaration.js';
import * as vault from '../engine/vault.js';
import * as ledger from '../engine/ledger.js';
import { settings, LANGS, ON_DEVICE_LANGS, onDeviceStatus } from '../engine/ai.js';
import { hasFirebase } from '../engine/firebase.js';
import { listen, speak, stopSpeaking, voiceSupported, localRecognition } from '../engine/voice.js';
import { snapshot as reviewSnapshot, shareForReview, watchComments } from '../engine/review.js';
import { isSensitiveLabel, maskForDisplay } from '../engine/pii.js';
import { SITE_URL } from '../config.js';

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROUTE_LABEL = { on_device: 'On this device', in_cloud: 'Cloud · masked', local_rules: 'Local rules', blocked: 'Blocked by firewall', shared: 'Shared · masked' };
const route = (r) => `<span class="route ${r}">${r === 'on_device' ? '●' : r === 'in_cloud' ? '☁' : r === 'blocked' ? '⛔' : '◆'} ${ROUTE_LABEL[r] || r}</span>`;

export async function mountPanel(adapter, { host = document.body, docked = true, startOpen = true } = {}) {
  const el = document.createElement('fieldguide-panel');
  const root = el.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${css}</style><div class="fg ${docked ? 'dock' : ''} ${startOpen ? '' : 'hidden'}" role="complementary" aria-label="Fieldguide"></div>${docked ? `<button class="fab" ${startOpen ? 'hidden' : ''}>Open Fieldguide</button>` : ''}`;
  host.appendChild(el);
  const $ = root.querySelector('.fg');
  const fab = root.querySelector('.fab');

  // Render first with safe defaults; slow things (Remote Config, IndexedDB, model checks) fill in after,
  // each with a timeout, so a slow network or a browser without built-in AI never leaves the panel blank.
  const within = (p, ms, fallback) => Promise.race([Promise.resolve(p).catch(() => fallback), new Promise((r) => setTimeout(() => r(fallback), ms))]);
  const S = {
    tab: 'guide', snap: await within(adapter.snapshot(), 3000, { fields: [], fees: [], declaration: '', host: location.hostname, portal: null, title: document.title }),
    guides: DEFAULT_GUIDES, guide: null,
    current: null, explain: {}, issues: [], facts: {}, map: {}, vaultConflicts: [],
    nano: 'unknown', plainOn: false, plainDone: 0, plainTotal: 0, plainBusy: false, declaration: null, reviewId: null, comments: [], asking: false, answer: null, big: false,
  };
  S.guide = guideFor(S.guides, S.snap);

  const raw = () => S.snap.fields.map((f) => f.value).filter((v) => v && String(v).length >= 4);
  const field = (k) => S.snap.fields.find((f) => f.key === k);

  function recheck() {
    S.vaultConflicts = vault.conflicts(S.snap.fields, S.facts, S.map);
    const ans = Object.fromEntries(S.snap.fields.map((f) => [f.key, f.value]));
    S.issues = contradictions(ans, S.guide, S.vaultConflicts);
    const marks = {};
    for (const i of S.issues) for (const k of i.fields) if (marks[k] !== 'block') marks[k] = i.severity;
    adapter.mark(marks);
  }

  async function explainCurrent() {
    const f = field(S.current); if (!f) return;
    const k = `${f.key}|${settings.lang}`;
    if (S.explain[k]) return;
    S.explain[k] = { loading: true }; render();
    S.explain[k] = await explainField(f, S.guide, { lang: settings.lang, rawValues: raw() });
    render();
  }

  // ---------- Plain mode: rewrite every question on the page, in place ----------
  let plainRun = 0;
  const langName = (code) => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) || 'English'; } catch { return 'English'; } };
  const plainFields = () => S.snap.fields.filter((f) => f.label && f.type !== 'hidden' && f.type !== 'checkbox');
  async function runPlain() {
    const run = ++plainRun;
    const list = plainFields();
    S.plainBusy = true; S.plainDone = 0; S.plainTotal = list.length; render();
    const opts = { lang: settings.lang, langName: langName(settings.lang), rawValues: raw() };
    // On-device: one question at a time (small prompts for Nano, lines appear one by one).
    // Cloud: batches of 10 in one request each, so a whole form is 2-3 calls, not 25.
    const local = !settings.simulateNoNano && S.nano === 'available' && ON_DEVICE_LANGS.includes(settings.lang);
    if (local) {
      for (const f of list) {
        if (run !== plainRun || !S.plainOn) return;
        const r = await plainLabel(f, S.guide, opts);
        if (run !== plainRun || !S.plainOn) return;
        await adapter.plain?.({ [f.key]: r });
        S.plainDone++; render();
      }
    } else {
      for (let i = 0; i < list.length; i += 10) {
        if (run !== plainRun || !S.plainOn) return;
        const chunk = list.slice(i, i + 10);
        const rs = await plainLabelsBatch(chunk, S.guide, opts);
        if (run !== plainRun || !S.plainOn) return;
        await adapter.plain?.(Object.fromEntries(chunk.map((f, j) => [f.key, rs[j]])));
        S.plainDone += chunk.length; render();
      }
    }
    S.plainBusy = false; render();
  }
  function togglePlain() {
    S.plainOn = !S.plainOn;
    if (S.plainOn) { document.dispatchEvent(new CustomEvent('fieldguide:plain')); runPlain(); }
    else { plainRun++; S.plainBusy = false; adapter.plain?.(null); render(); }
  }
  const plainCard = () => `<div class="plaincard ${S.plainOn ? 'on' : ''}"><button class="switch" data-act="plain" role="switch" aria-checked="${S.plainOn}" aria-label="Plain words"><i></i></button>
    <div><b>Plain words</b><small>${S.plainOn ? (S.plainBusy ? `Rewriting ${S.plainDone} of ${S.plainTotal} questions in ${esc(LANGS[settings.lang])}…` : `Every question rewritten in ${esc(LANGS[settings.lang])}, right on the form. Your answers never leave this device.`) : `Rewrite every question on this form so anyone can understand it, in ${esc(LANGS[settings.lang])}.`}</small></div>
    ${S.plainBusy ? '<span class="spin"></span>' : ''}</div>`;

  // ---------- render ----------
  function header() {
    const nano = { available: 'Gemini Nano ready', downloadable: 'Gemini Nano: downloads on first use', downloading: 'Gemini Nano downloading', unavailable: 'No on-device model', unsupported: 'No on-device model' }[S.nano] || 'Checking model…';
    const t = ledger.totals();
    return `<div class="top"><div class="mark" aria-hidden="true"></div><div class="brand">FIELDGUIDE<small>${esc(S.guide?.name || S.snap.title || 'No form found')}</small></div><span class="sp"></span>
      <button class="iconbtn" data-act="big" title="Larger text" aria-pressed="${S.big}">Aa</button>${docked ? '<button class="iconbtn" data-act="hide" title="Hide panel">✕</button>' : ''}</div>
      <div class="status">
        <span class="chip ${S.nano === 'available' ? 'on_device' : ''}"><i></i>${nano}</span>
        <span class="chip ${hasFirebase() ? 'in_cloud' : 'local_rules'}"><i></i>${hasFirebase() ? (settings.neverCloud ? 'Strict privacy: cloud refused' : settings.simulateNoNano ? 'Simulating: no on-device model' : 'Cloud fallback: masked only') : 'Local rules mode'}</span>
        <span class="chip ok"><i></i>${t.sensitiveSent} sensitive values sent</span>
      </div>
      <div class="status">
        <select class="lang" data-act="lang" aria-label="Language">${Object.entries(LANGS).map(([c, n]) => `<option value="${c}" ${c === settings.lang ? 'selected' : ''}>${n}${ON_DEVICE_LANGS.includes(c) ? '' : ' · cloud'}</option>`).join('')}</select>
        <label class="toggle" title="Refuse every cloud request; on-device model or local rules only"><input type="checkbox" data-act="nocloud" ${settings.neverCloud ? 'checked' : ''}> Strict privacy (on-device only)</label>
      </div>`;
  }

  function nav() {
    const blocks = S.issues.filter((i) => i.severity === 'block').length;
    const n = S.issues.length ? `<span class="n ${blocks ? '' : 'rev'}">${S.issues.length}</span>` : '';
    const tabs = [['guide', 'Understand'], ['checks', 'Verify' + n], ['privacy', 'Protect'], ['vault', 'Vault'], ['review', 'Review']];
    return `<nav role="tablist">${tabs.map(([id, l]) => `<button role="tab" data-tab="${id}" aria-selected="${S.tab === id}">${l}</button>`).join('')}</nav>`;
  }

  function guideTab() {
    const f = field(S.current);
    if (!f) return `${plainCard()}<div class="empty"><span class="big">☝︎</span>Click any question on the form.<br>Fieldguide explains it in plain words, in your language.</div>${issuesTeaser()}`;
    const idx = S.snap.fields.indexOf(f) + 1;
    const ex = S.explain[`${f.key}|${settings.lang}`];
    const prot = isSensitiveLabel(f.label);
    const body = !ex || ex.loading
      ? `<div class="skel" style="width:90%"></div><div class="skel" style="width:70%"></div><div class="skel" style="width:80%"></div>`
      : `<p>${esc(ex.plain)}</p><div class="kv"><b>Why</b><span>${esc(ex.why)}</span><b>Watch out</b><span>${esc(ex.mistake)}</span><b>Check</b><span>${esc(ex.check)}</span></div>
         <div class="row" style="margin-top:12px">${route(ex.route)}<button class="btn ghost small" data-act="speak">🔊 Read aloud</button></div>`;
    const fieldIssues = S.issues.filter((i) => i.fields.includes(f.key));
    const sugg = S.map[f.key] && S.facts[S.map[f.key]] && !f.value ? `<div class="card"><p class="lbl">(From your vault)</p><div class="row"><span>${esc(vault.FACTS[S.map[f.key]].label)}: <b>${esc(maskForDisplay(S.facts[S.map[f.key]].value))}</b></span><button class="btn small" data-act="fill" data-key="${esc(f.key)}">Fill in</button></div><p class="note">Filled from this device only. Nothing is sent.</p></div>` : '';
    return `${plainCard()}<p class="lbl" aria-live="polite">(Question ${idx} of ${S.snap.fields.length}${f.section ? ' · ' + esc(f.section) : ''})</p>
      <div class="card" aria-live="polite"><h3>${esc(f.label)}${f.required ? ' <span title="required">*</span>' : ''}</h3>${prot ? '<p class="lock">🔒 Protected field: your answer never leaves this device.</p>' : ''}${body}
        <div class="ask"><input type="text" placeholder="Ask about this question…" data-act="askinput" aria-label="Ask a question">${voiceSupported() ? '<button class="iconbtn" data-act="mic" title="Ask by voice">🎤</button>' : ''}<button class="btn small" data-act="ask">Ask</button></div>
        ${S.asking ? '<div class="answer"><span class="spin"></span> Thinking…</div>' : S.answer ? `<div class="answer">${esc(S.answer.answer)}<div class="row" style="margin-top:8px">${route(S.answer.route)}<button class="btn ghost small" data-act="speakans">🔊</button></div></div>` : ''}
      </div>${sugg}${fieldIssues.map(issue).join('')}`;
  }

  const issue = (i) => `<div class="issue ${i.severity}" data-focus="${esc(i.fields[i.fields.length - 1])}" role="button" tabindex="0" aria-label="${esc((i.kind || '') + ': ' + i.title + '. Go to the question.')}"><span class="kind">${esc(i.kind || (i.severity === 'block' ? 'Contradiction' : 'Possible inconsistency'))}</span><b>${i.severity === 'block' ? '⛔' : '⚠︎'} ${esc(i.title)}</b><small>${esc(i.detail)}</small>${i.why ? `<small class="why">Why flagged: ${esc(i.why)}</small>` : ''}</div>`;
  const issuesTeaser = () => (S.issues.length ? `<p class="lbl" style="margin-top:14px">(Things to look at)</p>${S.issues.slice(0, 3).map(issue).join('')}` : '');

  function checksTab() {
    const decl = S.declaration;
    return `<p class="lbl">(Verify · contradiction radar · deterministic rules on this device, no AI)</p>
      ${S.issues.length ? S.issues.map(issue).join('') : '<div class="card">✓ Your answers agree with each other so far.</div>'}
      <p class="lbl" style="margin-top:16px">(Explain my declaration)</p>
      <div class="card">${!S.snap.declaration ? '<p>No declaration found on this page yet.</p>' : decl?.loading ? '<span class="spin"></span> Reading the declaration…' : decl ? `<p><b>${esc(decl.summary)}</b></p><ul class="promises">${(decl.promises || []).map((p) => `<li class="${(decl.serious || []).some((s) => s && p.includes(s.slice(0, 25))) ? 'serious' : ''}">${esc(p)}</li>`).join('')}</ul>${route(decl.route)}<button class="btn ghost small" data-act="speakdecl" style="margin-left:6px">🔊</button>` : '<p>Before you tick the declaration, see what you are promising, in plain words.</p><button class="btn small" data-act="decl">Explain my declaration</button>'}</div>
      <p class="note">Fieldguide explains the form's own text. It is not legal, tax or immigration advice.</p>`;
  }

  function vaultTab() {
    const facts = Object.entries(S.facts);
    return `<p class="lbl">(Personal facts vault · encrypted, this device only)</p>
      <div class="card">${facts.length ? `<ul class="facts">${facts.map(([k, v]) => `<li><span>${esc(vault.FACTS[k]?.label || k)}</span><b>${esc(maskForDisplay(v.value))}</b></li>`).join('')}</ul>` : '<p>Your vault is empty. After you check this form, save your confirmed answers so the next form is faster and consistent.</p>'}
        <div class="row" style="margin-top:12px"><button class="btn small" data-act="remember">Save confirmed answers</button>${facts.length ? '<button class="btn ghost small" data-act="clearvault">Erase vault</button>' : ''}</div>
        <p class="note">AES-256 encrypted with a key that cannot leave this browser. Never uploaded, never used by the cloud model. Matching questions to facts uses the on-device model only.</p></div>
      ${S.vaultConflicts.length ? `<p class="lbl">(Different from what you said before)</p>${S.vaultConflicts.map((c) => issue({ severity: 'review', title: 'Changed answer', detail: c.detail, fields: [c.key] })).join('')}` : ''}`;
  }

  function reviewTab() {
    if (!hasFirebase()) return `<div class="card"><p><b>Family review</b> lets someone you trust check your answers before you submit. Protected fields stay hidden from them.</p><p class="note">Needs Firebase (Auth + Firestore). This copy is running in local mode.</p></div>`;
    const link = S.reviewId ? `${SITE_URL}/review/?id=${S.reviewId}` : '';
    return `<p class="lbl">(Ask someone you trust to check)</p>
      <div class="card">${S.reviewId ? `<p>Shared. Send this link to your reviewer:</p><input type="text" readonly value="${esc(link)}"><div class="row" style="margin-top:8px"><button class="btn small" data-act="copylink">Copy link</button></div>` : `<p>They see your answers and the warnings. Passport, ID numbers, contact details and birth date are hidden. Only you can submit.</p><input type="email" placeholder="reviewer@email.com" data-act="revemail"><div class="row" style="margin-top:8px"><button class="btn small" data-act="share">Share masked copy</button></div>`}</div>
      ${S.reviewId ? `<p class="lbl">(Comments)</p>${S.comments.length ? S.comments.map((c) => `<div class="card"><b>${esc(c.by)}</b>${c.fieldKey ? ` on <a href="#" data-focus="${esc(c.fieldKey)}">${esc(field(c.fieldKey)?.label || c.fieldKey)}</a>` : ''}<p>${esc(c.text)}</p></div>`).join('') : '<p class="note">No comments yet.</p>'}` : ''}`;
  }

  function privacyTab() {
    const t = ledger.totals();
    const items = ledger.all().slice().reverse();
    return `<div class="big-n"><div class="zero"><strong>${t.sensitiveSent}</strong><span>sensitive values sent</span></div><div><strong>${t.sensitiveDetected}</strong><span>protected on this device</span></div>
      <div><strong>${t.on_device || 0}</strong><span>AI answers on this device</span></div><div><strong>${t.in_cloud || 0}</strong><span>cloud answers (masked)</span></div></div>
      <div class="card"><p class="lbl">(Try the hybrid states)</p>
        <label class="toggle"><input type="checkbox" data-act="simnano" ${settings.simulateNoNano ? 'checked' : ''}> Simulate: no on-device model</label><br>
        <label class="toggle"><input type="checkbox" data-act="nocloud" ${settings.neverCloud ? 'checked' : ''}> Strict privacy: refuse cloud</label>
        <p class="note">1 on-device → 2 no model → masked cloud → 3 strict privacy → local rules only. Click a question after each switch and watch the log.</p></div>
      <div class="card"><p class="lbl">(Live log · every AI request)</p>${items.length ? `<ul class="log" aria-live="polite">${items.map((e) => `<li>${route(e.route)} <b>${esc(e.task)}</b><br><small>${e.asked ? `Asked Firebase AI Logic: <code>${esc(e.asked)}</code> · ` : ''}${e.source ? `inferenceSource: <code>${esc(e.source)}</code> · ` : ''}${esc(e.reason)}${e.ms ? ` · ${e.ms} ms` : ''}${e.bytesSent ? ` · ${e.bytesSent} bytes` : ''}</small>${e.payload ? `<details><summary>Exactly what was sent</summary><pre>${esc(e.payload)}</pre></details>` : ''}</li>`).join('')}</ul>` : '<p class="note">Nothing yet. Every AI request will appear here with where it ran.</p>'}</div>`;
  }

  function render() {
    const scroll = $.querySelector('main')?.scrollTop || 0;
    const focused = root.activeElement?.dataset?.act;
    const val = root.activeElement?.value;
    $.classList.toggle('big', S.big);
    $.innerHTML = header() + nav() + `<main>${{ guide: guideTab, checks: checksTab, vault: vaultTab, review: reviewTab, privacy: privacyTab }[S.tab]()}</main>
      <div class="foot">Fieldguide helps you understand forms. Not legal advice. Firebase AI Logic · hybrid inference.</div>`;
    $.querySelector('main').scrollTop = scroll;
    if (focused) { const e = root.querySelector(`[data-act="${focused}"]`); if (e && 'value' in e) { e.value = val ?? e.value; e.focus(); } }
  }

  // ---------- events ----------
  $.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-act],[data-tab],[data-focus]'); if (!t) return;
    if (t.dataset.tab) { S.tab = t.dataset.tab; return render(); }
    if (t.dataset.focus) { e.preventDefault(); return adapter.focus(t.dataset.focus); }
    const f = field(S.current);
    switch (t.dataset.act) {
      case 'hide': $.classList.add('hidden'); fab.hidden = false; document.body.classList.remove('fg-panel-open'); break;
      case 'big': S.big = !S.big; render(); break;
      case 'plain': togglePlain(); break;
      case 'speak': { const ex = S.explain[`${f.key}|${settings.lang}`]; speak(`${ex.plain} ${ex.why} ${ex.mistake}`, settings.lang); break; }
      case 'speakans': speak(S.answer.answer, settings.lang); break;
      case 'speakdecl': speak([S.declaration.summary, ...S.declaration.promises].join('. '), settings.lang); break;
      case 'ask': return ask(root.querySelector('[data-act="askinput"]').value);
      case 'mic': {
        const local = await localRecognition(settings.lang);
        if (!local && !confirm('On-device speech recognition is not available for this language. Your voice would be processed by your browser\'s speech service. Continue?')) return;
        t.textContent = '…'; try { const q = await listen(settings.lang, { local }); if (q) ask(q); } catch (err) { alert('Voice: ' + err.message); } t.textContent = '🎤'; break;
      }
      case 'fill': await adapter.fill(t.dataset.key, S.facts[S.map[t.dataset.key]].value); break;
      case 'decl': S.declaration = { loading: true }; render(); S.declaration = await explainDeclaration(S.snap.declaration, { lang: settings.lang, rawValues: raw() }); render(); break;
      case 'remember': {
        const n = S.snap.fields.filter((x) => S.map[x.key] && x.value).length;
        if (!n) return alert('Nothing to save yet.');
        if (!confirm(`Save ${n} answers to your encrypted vault on this device?`)) return;
        S.facts = vault.rememberFrom(S.snap.fields, S.map, S.facts, S.guide?.name || S.snap.host); await vault.saveFacts(S.facts); recheck(); render(); break;
      }
      case 'clearvault': if (confirm('Erase all saved facts from this device?')) { S.facts = {}; await vault.saveFacts({}); recheck(); render(); } break;
      case 'share': {
        const email = root.querySelector('[data-act="revemail"]').value;
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return alert('Enter the reviewer\'s email.');
        t.disabled = true; t.textContent = 'Sharing…';
        try {
          const snap = reviewSnapshot({ fields: S.snap.fields, contradictions: S.issues, declaration: S.declaration?.summary ? { summary: S.declaration.summary, promises: S.declaration.promises } : null, site: S.guide });
          // The reviewer is meant to see ordinary answers; the firewall checks that no PROTECTED value is in the copy.
          const protectedValues = S.snap.fields.filter((x) => isSensitiveLabel(x.label) && x.value && String(x.value).length >= 4).map((x) => x.value);
          S.reviewId = await shareForReview(snap, email, protectedValues);
          watchComments(S.reviewId, (c) => { S.comments = c; render(); });
        } catch (err) { alert(err.message); }
        render(); break;
      }
      case 'copylink': navigator.clipboard?.writeText(root.querySelector('input[readonly]').value); t.textContent = 'Copied'; break;
    }
  });
  $.addEventListener('change', (e) => {
    const a = e.target.dataset.act;
    if (a === 'lang') { settings.lang = e.target.value; S.answer = null; render(); explainCurrent(); if (S.plainOn) runPlain(); document.dispatchEvent(new CustomEvent('fieldguide:lang', { detail: settings.lang })); }
    if (a === 'nocloud') { settings.neverCloud = e.target.checked; S.explain = {}; render(); explainCurrent(); if (S.plainOn) runPlain(); }
    if (a === 'simnano') { settings.simulateNoNano = e.target.checked; S.explain = {}; render(); explainCurrent(); if (S.plainOn) runPlain(); }
  });
  $.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.dataset.act === 'askinput') ask(e.target.value);
    if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset.focus) { e.preventDefault(); adapter.focus(e.target.dataset.focus); }
  });
  fab?.addEventListener('click', () => { $.classList.remove('hidden'); fab.hidden = true; document.body.classList.add('fg-panel-open'); });
  if (docked && startOpen) document.body.classList.add('fg-panel-open');

  async function ask(q) {
    if (!q?.trim()) return;
    S.asking = true; S.answer = null; render();
    S.answer = await answerQuestion(q, field(S.current), S.guide, { lang: settings.lang, rawValues: raw() });
    S.asking = false; render();
  }

  adapter.on('focus', (k) => { if (k === S.current) return; S.current = k; S.answer = null; stopSpeaking(); if (S.tab !== 'guide') S.tab = 'guide'; render(); explainCurrent(); });
  adapter.on('change', (snap) => { S.snap = snap; recheck(); render(); });
  adapter.on('form', async (snap) => { S.snap = snap; if (S.plainOn) runPlain(); S.guide = guideFor(S.guides, snap); S.map = await vault.mapFields(snap.fields); recheck(); render(); });
  adapter.on('submit', ({ id, snapshot }) => { S.snap = snapshot; recheck(); showAudit(id); });
  ledger.subscribe(() => { if (S.tab === 'privacy' || true) render(); });

  // Submission readiness report: masked, generated on this device, nothing uploaded.
  function downloadReport(r) {
    const t = ledger.totals();
    const lines = [`FIELDGUIDE · SUBMISSION READINESS REPORT`, `${S.guide?.name || S.snap.host} · ${new Date().toLocaleString()}`, `Verdict: ${r.verdict.toUpperCase()}`, '',
      ...r.items.map((i) => `[${i.status.toUpperCase()}] ${i.label}\n    ${i.detail}${i.basis ? `\n    Based on: ${i.basis}` : ''}`), '',
      'Flags:', ...(r.contradictions.length ? r.contradictions.map((c) => `- ${c.kind}: ${c.title} — ${c.detail}`) : ['- none']), '',
      `Privacy: ${t.requests} AI requests · ${t.on_device || 0} on this device · ${t.in_cloud || 0} cloud (masked) · ${t.sensitiveSent} sensitive values sent`,
      '', 'Your answers are not included in this report. Fieldguide explains a form\'s own text; it is not legal advice.'];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/plain' }));
    a.download = 'fieldguide-report.txt'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function showAudit(id) {
    const fees = S.snap.fees;
    const ans = Object.fromEntries(S.snap.fields.map((f) => [f.key, f.value]));
    const r = audit({ fields: S.snap.fields, answers: ans, guide: S.guide, fees, vaultConflicts: S.vaultConflicts, privacyTotals: ledger.totals(), host: S.snap.host });
    const v = { block: 'Fix before submitting', review: 'Please double-check', clear: 'Ready to submit' }[r.verdict];
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="Submission check"><p class="lbl">(Submission check)</p><h2>Before you submit</h2><span class="verdict ${r.verdict}">${v}</span>
      <ul class="audit">${r.items.map((i) => `<li><span class="ic ${i.status}">${i.status === 'ok' ? '✓' : i.status === 'block' ? '!' : '?'}</span><div><b>${esc(i.label)}</b><small>${esc(i.detail)}</small>${i.basis ? `<small class="why">Based on: ${esc(i.basis)}</small>` : ''}${(i.list || []).filter((x) => x.title).map((x) => `<small>• ${esc(x.title)}: ${esc(x.detail)}</small>`).join('')}</div></li>`).join('')}</ul>
      <div class="row"><button class="btn" data-m="fix">Go back and fix</button><button class="btn ghost" data-m="report">Download report</button>${r.verdict !== 'block' ? `<button class="btn ghost" data-m="go">${r.verdict === 'clear' ? 'Submit' : 'Submit anyway'}</button>` : ''}</div>
      <p class="note">Checked on this device by rules, not AI. Fieldguide never submits for you.</p></div>`;
    root.appendChild(m);
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-m]'); if (!b) return;
      if (b.dataset.m === 'report') return downloadReport(r);
      m.remove();
      if (b.dataset.m === 'go') adapter.resolveSubmit(id, true);
      else { adapter.resolveSubmit(id, false); const first = r.contradictions[0]; if (first) adapter.focus(first.fields[first.fields.length - 1]); S.tab = 'checks'; render(); }
    });
  }

  recheck();
  render();
  (async () => {
    S.guides = await within(loadGuides(), 2500, DEFAULT_GUIDES); S.guide = guideFor(S.guides, S.snap) || S.guide;
    S.facts = await within(vault.loadFacts(), 2000, {});
    S.nano = await within(onDeviceStatus(), 2000, 'unsupported');
    recheck(); render();
    S.map = await within(vault.mapFields(S.snap.fields), 6000, S.map);
    recheck(); render();
  })();
  return { el, state: S, open: () => { $.classList.remove('hidden'); if (fab) fab.hidden = true; } };
}
