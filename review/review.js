import { hasFirebase } from '../src/engine/firebase.js';
import { reviewerAuth, reviewerSignIn, reviewerSignOut, loadReview, addComment, watchComments } from '../src/engine/review.js';

const app = document.getElementById('app');
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const id = new URLSearchParams(location.search).get('id');

async function start() {
  if (!hasFirebase()) { app.innerHTML = '<p>Family review needs the Firebase backend, which is not configured on this deployment yet.</p>'; return; }
  if (!id) { app.innerHTML = '<p>Open the review link the applicant sent you.</p>'; return; }
  app.innerHTML = '<p>Getting sign-in ready…</p>';
  const ctx = await reviewerAuth();
  const u = ctx.a.auth.currentUser;
  if (u && !u.isAnonymous) return open(ctx);
  app.innerHTML = '<p>Sign in with the Google account the applicant shared this with.</p><button class="btn" id="si">Sign in with Google</button>';
  // signInWithPopup is called synchronously inside the click, so the popup is not blocked.
  document.getElementById('si').onclick = () => reviewerSignIn(ctx).then(() => open(ctx)).catch((e) => fail(e, ctx));
}

async function open(ctx) {
  try { show(await loadReview(id), ctx); } catch (e) { fail(e, ctx); }
}

function fail(e, ctx) {
  const email = ctx.a.auth.currentUser?.email;
  const msg = /permission|insufficient/i.test(e.message) ? 'This review was not shared with this Google account.' : e.message;
  app.innerHTML = `<p>${esc(msg)}</p>${email ? `<p><small>Signed in as ${esc(email)}.</small></p>` : ''}<button class="btn" id="sw">Use a different Google account</button>`;
  document.getElementById('sw').onclick = async () => { await reviewerSignOut(ctx); reviewerSignIn(ctx).then(() => open(ctx)).catch((err) => fail(err, ctx)); };
}

function show(r, ctx) {
  const flagFor = (k) => r.flags.filter((f) => f.fields.includes(k));
  app.innerHTML = `<p class="lbl" style="color:#6f6f6b">(${esc(r.site)}) · signed in as ${esc(ctx.a.auth.currentUser.email || '')} · <a href="#" id="so">switch account</a></p>
    ${r.flags.length ? `<h3>Fieldguide flagged ${r.flags.length}</h3>${r.flags.map((f) => `<div class="flag ${f.severity}"><b>${esc(f.title)}</b><br><small>${esc(f.detail)}</small></div>`).join('')}` : '<p>No conflicts flagged.</p>'}
    ${r.declaration ? `<h3>What they are declaring</h3><p>${esc(r.declaration.summary)}</p><ul>${r.declaration.promises.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
    <h3>Answers</h3>
    ${r.fields.map((f) => `<div class="row"><b>${esc(f.label)}${f.required ? ' *' : ''}</b><span class="a">${esc(f.answer || '—')}${flagFor(f.key).length ? ' ⚠︎' : ''}</span><button class="btn" style="padding:6px 10px;font-size:12px" data-k="${esc(f.key)}">Comment</button></div>`).join('')}
    <h3>Comments</h3><div id="cm"></div>
    <textarea id="txt" rows="3" placeholder="Write a comment for the applicant"></textarea><input type="hidden" id="fk"><p><button class="btn" id="send">Send comment</button> <small id="on"></small></p>`;
  document.getElementById('so').onclick = async (e) => { e.preventDefault(); await reviewerSignOut(ctx); reviewerSignIn(ctx).then(() => open(ctx)).catch((err) => fail(err, ctx)); };
  app.addEventListener('click', (e) => { const k = e.target.dataset.k; if (k) { document.getElementById('fk').value = k; document.getElementById('on').textContent = 'on: ' + r.fields.find((f) => f.key === k).label; document.getElementById('txt').focus(); } });
  document.getElementById('send').onclick = async () => {
    const t = document.getElementById('txt'); if (!t.value.trim()) return;
    await addComment(id, document.getElementById('fk').value, t.value); t.value = '';
  };
  watchComments(id, (cs) => { document.getElementById('cm').innerHTML = cs.map((c) => `<div class="flag" style="border-color:#1d6b4f;background:#e3f1ea"><b>${esc(c.by)}</b>${c.fieldKey ? ` · ${esc(r.fields.find((f) => f.key === c.fieldKey)?.label || '')}` : ''}<br>${esc(c.text)}</div>`).join('') || '<small>No comments yet.</small>'; });
}
start();
