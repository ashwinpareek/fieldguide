// Per-site guides. Shipped as defaults and overridable from Firebase Remote Config
// (key: "fieldguide_guides", a JSON string), so a new portal or a fee change needs no app release.
import { remoteConfig } from './firebase.js';

export const DEFAULT_GUIDES = {
  version: 3,
  sites: [
    {
      id: 'examplia-evisa',
      name: 'Republic of Examplia · eVisa (fictional demo)',
      vertical: 'visa',
      // Hosts that are allowed to call themselves the official portal.
      officialHosts: ['evisa.examplia.example', 'localhost', '127.0.0.1', 'fieldguide-weld.vercel.app', '*.vercel.app'],
      match: { selector: 'form[data-portal="examplia-evisa"]' },
      currency: 'USD',
      officialFees: {
        tourist_single: 60, tourist_multiple: 120, business: 90, student: 75,
      },
      feeSource: 'Examplia Ministry of Foreign Affairs fee schedule (fictional), 2026',
      feesCheckedOn: '2026-11-20',
      passportValidityMonths: 6,
      minFundsPerDay: 80,
      fields: {
        surname: { note: 'Exactly as printed in your passport, including all family names. Do not translate.', mistake: 'Writing a shortened or translated name that does not match the passport.' },
        given_names: { note: 'All given names exactly as in the passport, in the same order.', mistake: 'Leaving out a middle name.' },
        dob: { note: 'Your date of birth as printed in the passport.', mistake: 'Swapping day and month.' },
        nationality: { note: 'The country that issued your passport, not where you live.', mistake: 'Choosing the country you live in instead of your citizenship.' },
        marital_status: { note: 'Your status today, not when you plan to travel.' },
        passport_number: { note: 'Found on the photo page, top right. Letters and digits only, no spaces.', mistake: 'Confusing the letter O with zero.' },
        passport_issue_date: { note: 'Date of issue on the photo page.' },
        passport_expiry_date: { note: 'Your passport must stay valid for at least 6 months after the day you arrive.', mistake: 'Applying with a passport that expires too soon.' },
        visa_type: { note: 'Pick the visa that matches what you will actually do. The fee depends on it.', mistake: 'Choosing tourist while attending paid work meetings.' },
        purpose: { note: 'The main reason for this trip.' },
        arrival_date: { note: 'The day you plan to enter Examplia.' },
        departure_date: { note: 'The day you plan to leave. Must be after arrival.' },
        address_in_examplia: { note: 'Hotel or host address for your first night.' },
        host_employer: { note: 'Only for business visits: the company that invited you.' },
        employment_status: { note: 'Your current work situation.' },
        employer_name: { note: 'Leave empty if you are not employed.' },
        monthly_income: { note: 'Income from your job, before tax, per month, in USD.' },
        funds_available: { note: 'Money you can use for this trip. You may be asked for bank statements.', mistake: 'Declaring funds you cannot show evidence of.' },
        who_pays: { note: 'Who pays for travel, stay and expenses.' },
        previous_refusal: { note: 'Any refused visa to ANY country, ever. Answering "No" when it is "Yes" can be treated as misrepresentation.', mistake: 'Forgetting a refusal from years ago.' },
        refusal_details: { note: 'Required if you answered Yes: which country, which year, the reason given.' },
        overstayed: { note: 'Have you ever stayed in any country longer than your visa allowed?' },
        priority_addon: { note: 'Optional extra service.' },
        declaration: { note: 'Ticking this is a legal statement that everything is true and complete.' },
      },
      declarationTitle: 'Declaration',
    },
  ],
};

let cache = null;
export async function loadGuides() {
  if (cache) return cache;
  cache = DEFAULT_GUIDES;
  try {
    const c = await remoteConfig({ fieldguide_guides: JSON.stringify(DEFAULT_GUIDES) });
    if (c) {
      const raw = c.rcMod.getValue(c.rc, 'fieldguide_guides').asString();
      const parsed = JSON.parse(raw);
      if (parsed?.sites?.length) cache = parsed;
    }
  } catch { /* keep defaults */ }
  return cache;
}

// snap = adapter snapshot (portal id from <form data-portal>, host name)
export function guideFor(guides, snap) {
  return guides.sites.find((s) => s.id === snap.portal || (s.match.hosts || []).includes(snap.host)) || null;
}

export function hostIsOfficial(guide, host) {
  if (!guide) return null;
  return guide.officialHosts.some((h) => (h.startsWith('*.') ? host.endsWith(h.slice(1)) : host === h));
}
