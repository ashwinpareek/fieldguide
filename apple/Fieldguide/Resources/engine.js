(function() {
	// src/engine/pii.js
	var luhn = (digits) => {
		let sum = 0, alt = false;
		for (let i = digits.length - 1; i >= 0; i--) {
			let n = +digits[i];
			if (alt) {
				n *= 2;
				if (n > 9) n -= 9;
			}
			sum += n;
			alt = !alt;
		}
		return sum % 10 === 0;
	};
	var ibanValid = (raw) => {
		const s = raw.replace(/\s+/g, "").toUpperCase();
		if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(s)) return false;
		const re = (s.slice(4) + s.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
		let rem = 0;
		for (const ch of re) rem = (rem * 10 + +ch) % 97;
		return rem === 1;
	};
	var DETECTORS = [
		{
			type: "email",
			re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi
		},
		{
			type: "us_ssn",
			re: /\b(?!000|666|9\d\d)\d{3}[- ]?(?!00)\d{2}[- ]?(?!0000)\d{4}\b/g
		},
		{
			type: "card_number",
			re: /\b(?:\d[ -]?){13,19}\b/g,
			check: (m) => luhn(m.replace(/\D/g, ""))
		},
		{
			type: "iban",
			re: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){2,7}(?:[ ]?[A-Z0-9]{1,4})?\b/gi,
			check: ibanValid
		},
		{
			type: "phone",
			re: /(?:\+\d{1,3}[ .-]?)?(?:\(\d{2,4}\)[ .-]?)?\d{3,4}[ .-]\d{3,4}(?:[ .-]\d{2,4})?\b/g
		},
		{
			type: "passport_like",
			re: /\b[A-Z]{1,2}\d{6,8}\b/g
		},
		{
			type: "long_number",
			re: /\b\d{8,}\b/g
		},
		{
			type: "date",
			re: /\b(?:\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})\b/g
		}
	];
	var SENSITIVE_LABEL = /(passport|document)\s*(no|num|#)|passport number|\bssn\b|social security|national (id|insurance)|tax (id|number)|\btin\b|\bnin\b|aadhaar|\bpan\b|iban|account (no|number)|routing|sort code|swift|bic|card number|cvv|security code|date of birth|\bdob\b|birth date|phone|mobile|e-?mail|street|address line|postcode|zip|full name|surname|given name|first name|last name|mother'?s maiden|visa number|alien|a-number|biometric|fingerprint/i;
	function isSensitiveLabel(label = "") {
		return SENSITIVE_LABEL.test(label);
	}
	function detect(text = "") {
		const hits = [];
		for (const d of DETECTORS) {
			d.re.lastIndex = 0;
			let m;
			while (m = d.re.exec(text)) {
				if (d.check && !d.check(m[0])) continue;
				hits.push({
					type: d.type,
					start: m.index,
					end: m.index + m[0].length
				});
			}
		}
		hits.sort((a, b) => a.start - b.start || b.end - a.end);
		const out = [];
		for (const h of hits) if (!out.length || h.start >= out[out.length - 1].end) out.push(h);
		return out;
	}
	function scrubText(text = "") {
		const hits = detect(text);
		let res = "", i = 0;
		for (const h of hits) {
			res += text.slice(i, h.start) + `[${h.type.toUpperCase()}]`;
			i = h.end;
		}
		return {
			text: res + text.slice(i),
			hits
		};
	}
	function shapeOf(value) {
		if (value == null || value === "") return "empty";
		const v = String(value);
		if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return "date";
		if (/^-?\d+(\.\d+)?$/.test(v)) return "number";
		if (v.length <= 3) return "short-text";
		return "text";
	}
	function maskedFieldContext(field) {
		return {
			label: scrubText(field.label).text,
			help: scrubText(field.help || "").text,
			type: field.type,
			required: !!field.required,
			options: (field.options || []).slice(0, 12).map((o) => scrubText(o).text),
			section: scrubText(field.section || "").text,
			answer: isSensitiveLabel(field.label) ? "[PROTECTED]" : field.type === "select" || field.type === "radio" ? scrubText(field.value || "").text : shapeOf(field.value)
		};
	}
	function assertClean(payload, rawValues = []) {
		const s = typeof payload === "string" ? payload : JSON.stringify(payload);
		const found = [];
		for (const h of detect(s)) {
			const snippet = s.slice(h.start, h.end);
			if (h.type === "date" || h.type === "phone") continue;
			found.push({
				type: h.type,
				snippet: snippet.replace(/[A-Z0-9]/gi, "•")
			});
		}
		for (const v of rawValues) {
			const t = String(v ?? "").trim();
			if (t.length >= 4 && s.includes(t)) found.push({
				type: "raw_value",
				snippet: "•".repeat(Math.min(t.length, 12))
			});
		}
		return {
			clean: found.length === 0,
			found,
			bytes: new TextEncoder().encode(s).length
		};
	}
	function maskForDisplay(value = "") {
		const v = String(value);
		if (v.length <= 4) return "•".repeat(v.length);
		return "•".repeat(v.length - 2) + v.slice(-2);
	}
	// src/engine/guides.js
	var DEFAULT_GUIDES = {
		version: 3,
		sites: [{
			id: "examplia-evisa",
			name: "Republic of Examplia · eVisa (fictional demo)",
			vertical: "visa",
			officialHosts: [
				"evisa.examplia.example",
				"localhost",
				"127.0.0.1",
				"fieldguide-weld.vercel.app",
				"*.vercel.app"
			],
			match: { selector: "form[data-portal=\"examplia-evisa\"]" },
			currency: "USD",
			officialFees: {
				tourist_single: 60,
				tourist_multiple: 120,
				business: 90,
				student: 75
			},
			feeSource: "Examplia Ministry of Foreign Affairs fee schedule (fictional), 2026",
			feesCheckedOn: "2026-11-20",
			passportValidityMonths: 6,
			minFundsPerDay: 80,
			fields: {
				surname: {
					note: "Exactly as printed in your passport, including all family names. Do not translate.",
					mistake: "Writing a shortened or translated name that does not match the passport."
				},
				given_names: {
					note: "All given names exactly as in the passport, in the same order.",
					mistake: "Leaving out a middle name."
				},
				dob: {
					note: "Your date of birth as printed in the passport.",
					mistake: "Swapping day and month."
				},
				nationality: {
					note: "The country that issued your passport, not where you live.",
					mistake: "Choosing the country you live in instead of your citizenship."
				},
				marital_status: { note: "Your status today, not when you plan to travel." },
				passport_number: {
					note: "Found on the photo page, top right. Letters and digits only, no spaces.",
					mistake: "Confusing the letter O with zero."
				},
				passport_issue_date: { note: "Date of issue on the photo page." },
				passport_expiry_date: {
					note: "Your passport must stay valid for at least 6 months after the day you arrive.",
					mistake: "Applying with a passport that expires too soon."
				},
				visa_type: {
					note: "Pick the visa that matches what you will actually do. The fee depends on it.",
					mistake: "Choosing tourist while attending paid work meetings."
				},
				purpose: { note: "The main reason for this trip." },
				arrival_date: { note: "The day you plan to enter Examplia." },
				departure_date: { note: "The day you plan to leave. Must be after arrival." },
				address_in_examplia: { note: "Hotel or host address for your first night." },
				host_employer: { note: "Only for business visits: the company that invited you." },
				employment_status: { note: "Your current work situation." },
				employer_name: { note: "Leave empty if you are not employed." },
				monthly_income: { note: "Income from your job, before tax, per month, in USD." },
				funds_available: {
					note: "Money you can use for this trip. You may be asked for bank statements.",
					mistake: "Declaring funds you cannot show evidence of."
				},
				who_pays: { note: "Who pays for travel, stay and expenses." },
				previous_refusal: {
					note: "Any refused visa to ANY country, ever. Answering \"No\" when it is \"Yes\" can be treated as misrepresentation.",
					mistake: "Forgetting a refusal from years ago."
				},
				refusal_details: { note: "Required if you answered Yes: which country, which year, the reason given." },
				overstayed: { note: "Have you ever stayed in any country longer than your visa allowed?" },
				priority_addon: { note: "Optional extra service." },
				declaration: { note: "Ticking this is a legal statement that everything is true and complete." }
			},
			declarationTitle: "Declaration"
		}]
	};
	function hostIsOfficial(guide, host) {
		if (!guide) return null;
		return guide.officialHosts.some((h) => h.startsWith("*.") ? host.endsWith(h.slice(1)) : host === h);
	}
	// src/engine/checks.js
	var d = (s) => s ? /* @__PURE__ */ new Date(s + "T00:00:00") : null;
	var months = (a, b) => (b - a) / 2630016e3;
	var days = (a, b) => Math.round((b - a) / 864e5);
	var num = (v) => v === "" || v == null ? null : +String(v).replace(/[^\d.]/g, "");
	var RULES = [
		{
			id: "departure_after_arrival",
			fields: ["arrival_date", "departure_date"],
			test: (a) => d(a.arrival_date) && d(a.departure_date) && d(a.departure_date) <= d(a.arrival_date),
			severity: "block",
			title: "Leaving before you arrive",
			say: () => "Your departure date is on or before your arrival date."
		},
		{
			id: "passport_validity",
			fields: ["passport_expiry_date", "arrival_date"],
			test: (a, g) => d(a.passport_expiry_date) && d(a.arrival_date) && months(d(a.arrival_date), d(a.passport_expiry_date)) < (g?.passportValidityMonths || 6),
			severity: "block",
			title: "Passport expires too soon",
			say: (a, g) => `Your passport must be valid for ${g?.passportValidityMonths || 6} months after arrival. Yours has about ${Math.max(0, Math.floor(months(d(a.arrival_date), d(a.passport_expiry_date))))}.`
		},
		{
			id: "issue_after_expiry",
			fields: ["passport_issue_date", "passport_expiry_date"],
			test: (a) => d(a.passport_issue_date) && d(a.passport_expiry_date) && d(a.passport_issue_date) >= d(a.passport_expiry_date),
			severity: "block",
			title: "Passport dates swapped?",
			say: () => "The issue date is after the expiry date. Check if they are swapped."
		},
		{
			id: "born_after_issue",
			fields: ["dob", "passport_issue_date"],
			test: (a) => d(a.dob) && d(a.passport_issue_date) && d(a.dob) >= d(a.passport_issue_date),
			severity: "block",
			title: "Birth date after passport issue",
			say: () => "Your date of birth is after your passport was issued. One of the dates is wrong."
		},
		{
			id: "not_employed_but_employer",
			fields: [
				"employment_status",
				"employer_name",
				"monthly_income"
			],
			test: (a) => [
				"unemployed",
				"student",
				"retired"
			].includes(a.employment_status) && (a.employer_name?.trim() || num(a.monthly_income) > 0),
			severity: "review",
			title: "Work answers don't match",
			say: (a) => `You chose “${a.employment_status}” but also gave ${a.employer_name?.trim() ? "an employer" : ""}${a.employer_name?.trim() && num(a.monthly_income) > 0 ? " and " : ""}${num(a.monthly_income) > 0 ? "a monthly salary" : ""}. If the income is from rent, a pension or freelancing, the form may expect it somewhere else.`
		},
		{
			id: "employed_no_employer",
			fields: ["employment_status", "employer_name"],
			test: (a) => a.employment_status === "employed" && !a.employer_name?.trim(),
			severity: "block",
			title: "Employer missing",
			say: () => "You said you are employed but left the employer name empty."
		},
		{
			id: "refusal_without_details",
			fields: ["previous_refusal", "refusal_details"],
			test: (a) => a.previous_refusal === "yes" && !a.refusal_details?.trim(),
			severity: "block",
			title: "Refusal details missing",
			say: () => "You said you were refused a visa before. The form requires details (country, year, reason)."
		},
		{
			id: "details_but_no_refusal",
			fields: ["previous_refusal", "refusal_details"],
			test: (a) => a.previous_refusal === "no" && a.refusal_details?.trim(),
			severity: "review",
			title: "“No refusal”, but details written",
			say: () => "You answered “No” to previous refusals but wrote refusal details. Which one is true?"
		},
		{
			id: "tourist_with_business_host",
			fields: ["visa_type", "host_employer"],
			test: (a) => /^tourist/.test(a.visa_type || "") && a.host_employer?.trim(),
			severity: "review",
			title: "Tourist visa, business host",
			say: () => "You chose a tourist visa but named a company that invited you. Business visits usually need a business visa."
		},
		{
			id: "funds_too_low",
			fields: [
				"funds_available",
				"arrival_date",
				"departure_date",
				"who_pays"
			],
			test: (a, g) => {
				const n = num(a.funds_available), A = d(a.arrival_date), D = d(a.departure_date);
				return a.who_pays === "self" && n != null && A && D && D > A && n < days(A, D) * (g?.minFundsPerDay || 80);
			},
			severity: "review",
			title: "Funds look low for the trip",
			say: (a, g) => `For ${days(d(a.arrival_date), d(a.departure_date))} days the guide expects about ${g?.currency || "USD"} ${days(d(a.arrival_date), d(a.departure_date)) * (g?.minFundsPerDay || 80)}. You declared ${a.funds_available}.`
		}
	];
	function contradictions(answers, guide, vaultConflicts = []) {
		const out = [];
		for (const r of RULES) try {
			if (r.test(answers, guide)) out.push({
				id: r.id,
				severity: r.severity,
				kind: r.severity === "block" ? "Contradiction" : "Possible inconsistency",
				title: r.title,
				detail: r.say(answers, guide),
				fields: r.fields,
				why: `Rule “${r.id}” compares: ${r.fields.join(", ")}`
			});
		} catch {}
		for (const c of vaultConflicts) out.push({
			id: "vault_" + c.key,
			severity: "review",
			kind: "Possible inconsistency",
			title: "Different from what you said before",
			detail: c.detail,
			fields: [c.key],
			why: "Compared with your encrypted vault on this device"
		});
		return out;
	}
	function audit({ fields, answers, guide, fees, vaultConflicts, privacyTotals, host }) {
		const items = [];
		const missing = fields.filter((f) => f.required && f.type !== "checkbox" && !String(f.value || "").trim());
		items.push({
			id: "required",
			label: "Required answers",
			status: missing.length ? "block" : "ok",
			detail: missing.length ? `${missing.length} empty: ${missing.slice(0, 4).map((f) => f.label).join(", ")}` : "All required questions answered"
		});
		const cs = contradictions(answers, guide, vaultConflicts);
		const worst = cs.some((c) => c.severity === "block") ? "block" : cs.length ? "review" : "ok";
		items.push({
			id: "consistency",
			label: "Answers agree with each other",
			status: worst,
			detail: cs.length ? `${cs.length} to look at` : "No conflicts found",
			list: cs
		});
		items.push({
			id: "privacy",
			label: "Your private data",
			status: privacyTotals.sensitiveSent ? "block" : "ok",
			detail: `${privacyTotals.sensitiveSent} sensitive values sent · ${privacyTotals.requests} AI requests · ${privacyTotals.on_device || 0} on this device`
		});
		if (guide) {
			const official = Object.values(guide.officialFees);
			const unknown = fees.filter((f) => f.checked && f.amount > 0).filter((f) => !official.includes(f.amount));
			items.push({
				id: "fees",
				label: "Fees match the official schedule",
				status: unknown.length ? "review" : "ok",
				detail: unknown.length ? `${unknown.map((f) => `${guide.currency} ${f.amount} “${f.label.slice(0, 48)}”`).join("; ")} is not in the ${guide.feeSource} (last checked ${guide.feesCheckedOn}). Optional extras are usually not required.` : `Matches ${guide.feeSource} (last checked ${guide.feesCheckedOn})`,
				list: unknown
			});
			const off = hostIsOfficial(guide, host);
			items.push({
				id: "site",
				label: "This is the official site",
				status: off ? "ok" : "block",
				detail: off ? `${host} is listed as the official portal` : `${host} is NOT on the official list for ${guide.name}. Look-alike sites charge extra fees.`
			});
		}
		if (!answers.declaration) items.push({
			id: "declaration",
			label: "Declaration understood",
			status: "review",
			detail: "Read “Explain my declaration” before ticking it."
		});
		items.forEach((i) => {
			i.basis = {
				required: "The form marks these questions with *",
				consistency: "Deterministic rules in checks.js, no AI",
				privacy: "Live count from the privacy log",
				fees: guide ? `${guide.feeSource}, checked ${guide.feesCheckedOn}` : "",
				site: guide ? `Official host list for ${guide.name}` : "",
				declaration: "Declaration box not ticked yet"
			}[i.id];
		});
		return {
			verdict: items.some((i) => i.status === "block") ? "block" : items.some((i) => i.status === "review") ? "review" : "clear",
			items,
			contradictions: cs
		};
	}
	// src/engine/explain.js
	var SYSTEM = `You are Fieldguide, a calm guide that helps people understand ONE question on an official form.
Rules: Use only the FORM TEXT and GUIDE NOTE given. Do not invent requirements, deadlines or fees.
Never give legal advice or tell the user what to answer. Explain what the question means, why it matters, and one common mistake.
Plain words, short sentences, reading level of a 12 year old. Never ask for or repeat personal data.`;
	function explainPrompt(field, guide) {
		const ctx = maskedFieldContext(field);
		const note = guide?.fields?.[field.key] || {};
		return {
			ctx,
			note,
			prompt: `FORM TEXT: ${JSON.stringify(ctx)}\nGUIDE NOTE: ${JSON.stringify(note)}\nReturn {"plain": one or two sentences explaining the question, "why": why it matters, "mistake": one common mistake, "check": what to look at before answering}.`
		};
	}
	function plainPrompt(field, langName = "English") {
		const ctx = maskedFieldContext(field);
		return `Rewrite one question from an official form in plain ${langName} that a 12 year old understands.
Rules: exactly ONE short sentence, at most 14 words. Keep the exact meaning. Start with the verb "${{
			select: "Choose",
			radio: "Choose",
			checkbox: "Tick"
		}[ctx.type] || "Write"}" (in ${langName}).
No explanation, no advice, no quotes, no preamble. Never invent requirements.
QUESTION: ${JSON.stringify({
			label: ctx.label,
			help: ctx.help
		})}`;
	}
	// apple/engine-entry.js
	if (typeof globalThis.TextEncoder === "undefined") globalThis.TextEncoder = class {
		encode(s) {
			return { length: unescape(encodeURIComponent(s)).length };
		}
	};
	var guide = DEFAULT_GUIDES.sites[0];
	var J = (x) => JSON.stringify(x);
	globalThis.FG = {
		version: DEFAULT_GUIDES.version,
		guide: () => J(guide),
		isSensitiveLabel: (label) => isSensitiveLabel(label),
		maskForDisplay: (v) => maskForDisplay(v),
		scrub: (text) => J(scrubText(text)),
		detect: (text) => J(detect(text)),
		explainRequest: (fieldJSON, lang) => {
			const field = JSON.parse(fieldJSON);
			const { ctx, note, prompt } = explainPrompt(field, field.key in guide.fields ? guide : null);
			return J({
				ctx,
				note,
				prompt: `${SYSTEM}${lang && lang !== "English" ? `\nWrite every value in ${lang}.` : ""}\n\n${prompt}\nReply with JSON only.`
			});
		},
		plainRequest: (fieldJSON, lang) => J({ prompt: `${plainPrompt(JSON.parse(fieldJSON), lang || "English")}\n${(lang || "English").toUpperCase()} SENTENCE:` }),
		assertClean: (payload, rawJSON) => J(assertClean(payload, JSON.parse(rawJSON || "[]"))),
		contradictions: (answersJSON) => J(contradictions(JSON.parse(answersJSON), guide)),
		audit: (argsJSON) => {
			return J(audit({
				...JSON.parse(argsJSON),
				guide,
				host: "paper form"
			}));
		},
		rules: () => J(RULES.map((r) => ({
			id: r.id,
			fields: r.fields,
			severity: r.severity,
			title: r.title
		})))
	};
})();
