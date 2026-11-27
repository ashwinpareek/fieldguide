import { pageAdapter, PAGE_MARK_CSS } from '../src/adapters/page.js';
import { mountPanel } from '../src/ui/panel.js';

const $ = (s) => document.querySelector(s);
const form = $('form');
const FEES = { tourist_single: 60, tourist_multiple: 120, business: 90, student: 75 };

// Look-alike simulation: same form, different branding and a "domain" that is not on the official list.
if (new URLSearchParams(location.search).has('lookalike')) {
  const m = document.createElement('meta'); m.name = 'fg-demo-host'; m.content = 'examplia-evisa-online.com'; document.head.appendChild(m);
  $('.gov').classList.add('fake');
  $('#ministry').textContent = 'examplia-evisa-online.com · Fast eVisa Help Centre';
  $('#lookalike').textContent = 'Back to the official demo portal';
  $('#lookalike').href = './';
}

function updateFees() {
  const v = form.visa_type.value;
  const off = $('#fee_official');
  off.dataset.fee = FEES[v] || 0;
  $('#feeText').textContent = v ? `USD ${FEES[v]}` : 'select a category';
  const total = (FEES[v] || 0) + (form.priority_addon.checked ? 149 : 0);
  $('#total').textContent = `USD ${total}`;
}
form.addEventListener('change', updateFees);
updateFees();

// Fictional sample answers with three planted mistakes:
// passport expires < 6 months after arrival, "unemployed" + salary + employer, refusal "yes" with no details.
const iso = (d) => d.toISOString().slice(0, 10);
const plus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return iso(d); };
$('#sample').addEventListener('click', () => {
  const v = {
    surname: 'Okonkwo-Reyes', given_names: 'Amara Lucia', dob: '1991-04-17', nationality: 'Nigeria', marital_status: 'married',
    passport_number: 'A12345678', issuing_country: 'Nigeria', passport_issue_date: '2017-03-02', passport_expiry_date: plus(120),
    visa_type: 'tourist_single', purpose: 'tourism', arrival_date: plus(30), departure_date: plus(44), address_in_examplia: 'Hotel Meridian, 4 Harbour Street, Port Elm',
    host_employer: '', employment_status: 'unemployed', employer_name: 'Lagos Textile Co.', monthly_income: '1450', funds_available: '2500', who_pays: 'self',
    refusal_details: '',
  };
  for (const [k, val] of Object.entries(v)) { const el = form.elements[k]; if (el) { el.value = val; el.dispatchEvent(new Event('input', { bubbles: true })); } }
  form.querySelector('#ref_yes').checked = true; form.querySelector('#ov_no').checked = true;
  form.dispatchEvent(new Event('change', { bubbles: true }));
  updateFees();
});

form.addEventListener('submit', (e) => { e.preventDefault(); $('#done').hidden = false; });

const style = document.createElement('style'); style.textContent = PAGE_MARK_CSS; document.head.appendChild(style);
document.body.classList.add('has-panel');
mountPanel(pageAdapter(document), { startOpen: matchMedia('(min-width: 1100px)').matches });

// ---- progress, active section, and the 4-step tour ----
const total = () => [...new Set([...form.elements].filter((e) => e.name && !['submit', 'button'].includes(e.type) && e.name !== 'priority_addon').map((e) => e.name))];
function progress() {
  const names = total();
  const done = names.filter((n) => { const els = form.elements[n]; const el = els.length && !els.tagName ? [...els] : [els]; return el.some((e) => (e.type === 'radio' || e.type === 'checkbox') ? e.checked : String(e.value || '').trim()); }).length;
  $('#progress').style.width = `${(done / names.length) * 100}%`;
  $('#progress-t').textContent = `${done} of ${names.length} answered`;
  document.querySelectorAll('form section').forEach((sec) => {
    const req = [...sec.querySelectorAll('[required]')];
    const ok = req.length && req.every((e) => (e.type === 'radio' || e.type === 'checkbox') ? sec.querySelector(`[name="${e.name}"]:checked`) : String(e.value || '').trim());
    document.querySelector(`.steps a[href="#${sec.id}"]`)?.classList.toggle('complete', !!ok);
  });
}
form.addEventListener('input', progress); form.addEventListener('change', progress); progress();
form.addEventListener('focusin', (e) => { const id = e.target.closest('section')?.id; document.querySelectorAll('.steps a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === '#' + id)); });
const step = (k) => document.querySelector(`.tour [data-step="${k}"]`)?.classList.add('ok');
$('#sample').addEventListener('click', () => step('sample'));
form.addEventListener('focusin', () => step('focus'));
document.addEventListener('fieldguide:lang', () => step('lang'));
document.addEventListener('fieldguide:plain', () => step('plain'));
form.addEventListener('submit', () => step('submit'), true);
