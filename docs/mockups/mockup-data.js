// Sample data and small helpers shared by the three mockups, so they all show the same figures.
// Today is Wednesday, Nov 25, 2026.

const TODAY = '2026-11-25';

const STAGES = [
  { key: 'new', name: 'New', prob: 5, color: '#06D6A0', tint: '#CDF7EC', open: true },
  { key: 'qualified', name: 'Qualified', prob: 20, color: '#FFC145', tint: '#FFF3DA', open: true },
  { key: 'proposal', name: 'Proposal', prob: 40, color: '#F78C6B', tint: '#FDE8E1', open: true },
  { key: 'negotiation', name: 'Negotiation', prob: 70, color: '#118AB2', tint: '#CFE8F0', open: true },
  { key: 'won', name: 'Won', prob: 100, color: '#073B4C', tint: '#CDD8DB', open: false },
  { key: 'lost', name: 'Lost', prob: 0, color: '#CDD8DB', tint: '#F5F7F8', open: false },
];

// Open deals, plus won and lost deals closed in the last 30 days, in column order.
const DEALS = [
  // New
  ['new', 'Westmere Bank onboarding', 'Westmere Bank', 'Daniel Cho', 64000, '2027-04-02'],
  ['new', 'Oakhurst field service suite', 'Oakhurst Engineering', 'Ben Adeyemi', 52000, '2027-03-18'],
  ['new', 'Saltmarsh warehouse module', 'Saltmarsh Logistics', 'Joel Lindqvist', 46000, '2027-03-24'],
  ['new', 'Calder Freight route analytics', 'Calder Freight', 'Tomás Herrera', 38500, '2027-03-03'],
  ['new', 'Thornbury guest insights', 'Thornbury Hotels', 'Chloe Martin', 31000, '2027-02-26'],
  ['new', 'Bramble Foods quality tracking', 'Bramble Foods', 'Hannah Brooks', 29000, '2027-03-31'],
  ['new', 'Meadowbrook care scheduling', 'Meadowbrook Senior Living', 'Ruth Okafor', 27500, '2027-03-10'],
  ['new', 'Lantern Academy LMS integration', 'Lantern Academy', 'Grace Whitfield', 24000, '2027-02-12'],
  ['new', 'Juniper member analytics', 'Juniper Credit Union', 'Marco Rossi', 23000, '2027-02-09'],
  ['new', 'Ironleaf dealer portal', 'Ironleaf Tools', 'Sam Patel', 22000, '2027-02-05'],
  ['new', 'Granite Ridge inventory sync', 'Granite Ridge Supply', 'Victor Novak', 18000, '2027-01-29'],
  ['new', 'Copperfield revenue reports', 'Copperfield Hotels', 'Lena Fischer', 15500, '2027-01-15'],
  ['new', 'Riverside Dental scheduling', 'Riverside Dental Group', 'Aisha Bello', 12000, '2027-02-19'],
  ['new', 'Elmstead Pharmacy pilot', 'Elmstead Pharmacy', 'Nadia Karimi', 9500, '2027-01-22'],
  // Qualified
  ['qualified', 'Fernhill patient portal', 'Fernhill Health', 'Priya Raman', 72000, '2027-01-28'],
  ['qualified', 'Pinecrest group rollout', 'Pinecrest Hotels', 'Sofia Alvarez', 67000, '2027-02-24'],
  ['qualified', 'Silverbirch broker dashboard', 'Silverbirch Insurance', 'Elena Popescu', 58500, '2027-01-20'],
  ['qualified', 'Orchard Schools district license', 'Orchard Schools', 'Mei Tanaka', 48000, '2027-03-05'],
  ['qualified', 'Wexford student success', 'Wexford College', 'Owen Fischer', 44000, '2027-02-16'],
  ['qualified', 'Redcliff telehealth add-on', 'Redcliff Clinics', 'Arjun Mehta', 41000, '2026-11-10'],
  ['qualified', 'Larkspur loyalty analytics', 'Larkspur Retail', 'Kofi Mensah', 36000, '2026-12-18'],
  ['qualified', 'Kestrel driver app', 'Kestrel Freight', "Liam O'Connor", 33500, '2027-01-13'],
  ['qualified', 'Marlow plant monitoring', 'Marlow Manufacturing', 'Erik Johansson', 28000, '2026-12-22'],
  ['qualified', 'Quarry Point pricing tools', 'Quarry Point Retail', 'Yusuf Demir', 23000, '2027-02-02'],
  ['qualified', 'Harbor & Vale practice suite', 'Harbor & Vale Accountants', 'Megan Doyle', 19500, '2026-12-11'],
  ['qualified', 'Ashby document workflows', 'Ashby Legal', 'Rachel Stein', 16000, '2027-01-07'],
  // Proposal
  ['proposal', 'Cobalt claims analytics', 'Cobalt Insurance', 'Marcus Lee', 96000, '2026-12-16'],
  ['proposal', 'Elmstead Pharmacy rollout', 'Elmstead Pharmacy', 'Nadia Karimi', 85000, '2027-02-03'],
  ['proposal', 'Juniper digital onboarding', 'Juniper Credit Union', 'Marco Rossi', 72500, '2027-01-21'],
  ['proposal', 'Granite Ridge supplier portal', 'Granite Ridge Supply', 'Victor Novak', 61000, '2027-01-06'],
  ['proposal', 'Halden data migration', 'Halden Bank', 'James Whitaker', 54000, '2027-01-14'],
  ['proposal', 'Thornbury channel manager', 'Thornbury Hotels', 'Chloe Martin', 44000, '2026-12-09'],
  ['proposal', 'Copperfield training package', 'Copperfield Hotels', 'Lena Fischer', 39000, '2026-12-21'],
  ['proposal', 'Fernwood client portal', 'Fernwood Partners', 'Isabel Cruz', 38000, '2026-11-20'],
  ['proposal', 'Wexford alumni CRM', 'Wexford College', 'Owen Fischer', 27000, '2026-12-15'],
  ['proposal', 'Sterling Dental practice suite', 'Sterling Dental', 'Olivia Grant', 21500, '2026-12-04'],
  // Negotiation
  ['negotiation', 'Northgate renewal', 'Northgate Logistics', 'Dana Ortiz', 118000, '2026-12-10'],
  ['negotiation', 'Halden treasury module', 'Halden Bank', 'James Whitaker', 74500, '2026-12-17'],
  ['negotiation', 'Larkspur POS integration', 'Larkspur Retail', 'Kofi Mensah', 59000, '2026-12-18'],
  ['negotiation', 'Calder annual subscription', 'Calder Freight', 'Tomás Herrera', 47500, '2026-12-23'],
  ['negotiation', 'Fernhill services retainer', 'Fernhill Health', 'Simone Clarke', 36000, '2026-11-14'],
  ['negotiation', 'Oakhurst seat expansion', 'Oakhurst Engineering', 'Ben Adeyemi', 28500, '2026-12-03'],
  ['negotiation', 'Silverbirch support upgrade', 'Silverbirch Insurance', 'Elena Popescu', 28000, '2026-12-01'],
  // Won in the last 30 days
  ['won', 'Ridgeway platform subscription', 'Ridgeway Health', 'Helen Park', 84000, '2026-11-20'],
  ['won', 'Kestrel onboarding services', 'Kestrel Freight', "Liam O'Connor", 18500, '2026-11-18'],
  ['won', 'Halden annual renewal', 'Halden Bank', 'James Whitaker', 62000, '2026-11-12'],
  ['won', 'Orchard Schools full rollout', 'Orchard Schools', 'Mei Tanaka', 41500, '2026-11-06'],
  ['won', 'Pinecrest reporting add-on', 'Pinecrest Hotels', 'Sofia Alvarez', 20500, '2026-11-03'],
  ['won', 'Marlow integration services', 'Marlow Manufacturing', 'Erik Johansson', 27000, '2026-10-29'],
  // Lost in the last 30 days
  ['lost', 'Quarry Point store analytics', 'Quarry Point Retail', 'Yusuf Demir', 36000, '2026-11-16'],
  ['lost', 'Ashby practice suite', 'Ashby Legal', 'Rachel Stein', 12500, '2026-11-09'],
  ['lost', 'Saltmarsh fleet module', 'Saltmarsh Logistics', 'Joel Lindqvist', 58000, '2026-10-30'],
].map(([stage, name, org, contact, value, close], i) => {
  const s = STAGES.find((x) => x.key === stage);
  return { id: i + 1, stage, name, org, contact, value, close, prob: s.prob, late: s.open && close < TODAY };
});

// Revenue and deals won each month, by close date, for the last 12 months.
const MONTHS = [
  ['Dec', 2025, 182500, 4], ['Jan', 2026, 96000, 2], ['Feb', 2026, 141000, 3], ['Mar', 2026, 208500, 5],
  ['Apr', 2026, 165000, 4], ['May', 2026, 232000, 6], ['Jun', 2026, 188000, 4], ['Jul', 2026, 156500, 3],
  ['Aug', 2026, 214000, 5], ['Sep', 2026, 247500, 6], ['Oct', 2026, 198000, 4], ['Nov', 2026, 226500, 5],
].map(([label, year, revenue, won]) => ({ label, year, revenue, won }));

// Value that reached each stage, for deals created in the last 12 months.
const FUNNEL = [
  { stage: 'new', count: 110, value: 4960000 },
  { stage: 'qualified', count: 84, value: 3890000 },
  { stage: 'proposal', count: 63, value: 3020000 },
  { stage: 'negotiation', count: 49, value: 2410000 },
  { stage: 'won', count: 38, value: 1840000 },
];

// Open follow-ups that are overdue or due in the next 7 days, overdue first.
const FOLLOW_UPS = [
  { text: 'Send the SOC 2 report to Dana', on: 'Northgate renewal', kind: 'deal', due: '2026-11-19' },
  { text: 'Send the revised quote with the 3-year option', on: 'Halden treasury module', kind: 'deal', due: '2026-11-21' },
  { text: 'Email the patient portal case study', on: 'Priya Raman', kind: 'contact', due: '2026-11-24' },
  { text: 'Confirm the pilot scope and success measures', on: 'Marcus Lee', kind: 'contact', due: '2026-11-25' },
  { text: 'Book a demo for the claims team', on: 'Cobalt claims analytics', kind: 'deal', due: '2026-11-27' },
  { text: 'Send the contract for signature', on: 'Sterling Dental practice suite', kind: 'deal', due: '2026-11-30' },
  { text: 'Check in after the kickoff call', on: 'Mei Tanaka', kind: 'contact', due: '2026-12-01' },
  { text: 'Prepare the renewal proposal', on: 'Fernhill services retainer', kind: 'deal', due: '2026-12-02' },
];

// The 10 newest timeline entries.
const ACTIVITY = [
  { type: 'stage', at: '2026-11-25T10:42', on: 'Cobalt claims analytics', from: 'Qualified', to: 'Proposal' },
  { type: 'call', at: '2026-11-25T09:15', on: 'Northgate renewal', who: 'Dana Ortiz', text: 'Went through the security questionnaire. She needs our SOC 2 report before legal signs off.' },
  { type: 'email', at: '2026-11-24T16:30', on: 'Priya Raman', who: 'Priya Raman', text: 'Sent pricing for 120 seats and the implementation timeline.' },
  { type: 'note', at: '2026-11-24T14:05', on: 'Sterling Dental practice suite', who: 'Olivia Grant', text: 'Budget approved for January. Olivia wants to start before the busy season.' },
  { type: 'stage', at: '2026-11-23T11:20', on: 'Halden treasury module', from: 'Proposal', to: 'Negotiation' },
  { type: 'stage', at: '2026-11-20T15:00', on: 'Ridgeway platform subscription', from: 'Negotiation', to: 'Won' },
  { type: 'call', at: '2026-11-20T13:30', on: 'Marcus Lee', who: 'Marcus Lee', text: 'Agreed to a two-week pilot with the claims team.' },
  { type: 'email', at: '2026-11-19T10:00', on: 'Fernwood client portal', who: 'Isabel Cruz', text: "Asked for an update on the board's decision." },
  { type: 'stage', at: '2026-11-18T16:45', on: 'Kestrel onboarding services', from: 'Negotiation', to: 'Won' },
  { type: 'stage', at: '2026-11-16T09:30', on: 'Quarry Point store analytics', from: 'Proposal', to: 'Lost' },
];

// ---------- Figures worked out from the data ----------

function stageOf(key) {
  return STAGES.find((s) => s.key === key);
}

function stageTotals(key) {
  const deals = DEALS.filter((d) => d.stage === key);
  const value = deals.reduce((sum, d) => sum + d.value, 0);
  const expected = deals.reduce((sum, d) => sum + (d.value * d.prob) / 100, 0);
  return { deals, count: deals.length, value, expected, late: deals.filter((d) => d.late).length };
}

function boardTotals() {
  const open = DEALS.filter((d) => stageOf(d.stage).open);
  return {
    count: open.length,
    value: open.reduce((s, d) => s + d.value, 0),
    expected: open.reduce((s, d) => s + (d.value * d.prob) / 100, 0),
    late: open.filter((d) => d.late).length,
  };
}

const THIS_MONTH = MONTHS[MONTHS.length - 1];
const LAST_MONTH = MONTHS[MONTHS.length - 2];

// ---------- Formatting ----------

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
function money(v) {
  return usd.format(v);
}
function moneyShort(v) {
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(v >= 1e7 ? 1 : 2).replace(/\.?0+$/, '') + 'M';
  if (v >= 1e3) return '$' + (v / 1e3).toFixed(v >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'K';
  return '$' + v;
}
function pct(v) {
  return Math.round(v) + '%';
}
const dateFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });
function fmtDate(iso) {
  return dateFmt.format(new Date(iso.length === 10 ? iso + 'T12:00' : iso));
}
function fmtDateTime(iso) {
  const d = new Date(iso);
  return dateFmt.format(d) + ', ' + timeFmt.format(d);
}
function fmtTime(iso) {
  return timeFmt.format(new Date(iso));
}
function initials(name) {
  return name.split(' ').map((p) => p[0]).slice(0, 2).join('');
}
function dueLabel(iso) {
  if (iso < TODAY) return 'Overdue';
  if (iso === TODAY) return 'Today';
  return '';
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// ---------- Icons (24px, stroked in the current colour) ----------

const ICON_PATHS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  organizations: '<path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/><path d="M16 9h2a2 2 0 0 1 2 2v10"/><path d="M2.5 21h19"/><path d="M8 7.5h4M8 11.5h4M8 15.5h4"/>',
  contacts: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8"/><path d="M18.2 14.4A6.5 6.5 0 0 1 21.5 20"/>',
  deals: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5.5A2.5 2.5 0 0 1 11 3h2a2.5 2.5 0 0 1 2.5 2.5V7"/><path d="M3 13h18"/>',
  pipeline: '<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="11" rx="1.5"/><rect x="17" y="4" width="4" height="7" rx="1.5"/>',
  note: '<path d="M6 3h8.5L19 7.5V21H6z"/><path d="M14 3v5h5"/><path d="M9 13h7M9 17h4.5"/>',
  call: '<path d="M5.5 3.5h3.2l1.8 4.6-2.2 1.4a11 11 0 0 0 6.2 6.2l1.4-2.2 4.6 1.8v3.2a2 2 0 0 1-2.2 2A17 17 0 0 1 3.5 5.7a2 2 0 0 1 2-2.2z"/>',
  email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  stage: '<path d="M4 12h15"/><path d="m13 6 6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  up: '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>',
  grip: '<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>',
};
function icon(name, size = 18) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;
}

// ---------- Navigation between the two screens ----------

const SECTIONS = [
  ['dashboard', 'Dashboard'], ['organizations', 'Organizations'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['pipeline', 'Pipeline'],
];
function navLinks() {
  return SECTIONS.map(([key, label]) => {
    const live = key === 'dashboard' || key === 'pipeline';
    return `<a href="${live ? '#' + key : '#'}" data-screen="${key}"${live ? '' : ' aria-disabled="true"'}>${icon(key, 20)}<span>${label}</span></a>`;
  }).join('');
}
function initScreens(renderers) {
  const rendered = {};
  function show() {
    const key = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
    document.querySelectorAll('.screen').forEach((el) => (el.hidden = el.id !== key));
    document.querySelectorAll('[data-screen]').forEach((a) => {
      a.classList.toggle('active', a.dataset.screen === key);
      if (a.dataset.screen === key) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    if (!rendered[key]) {
      renderers[key]();
      rendered[key] = true;
    }
    document.title = document.title.replace(/ · .*$/, '') + ' · ' + (key === 'pipeline' ? 'Pipeline' : 'Dashboard');
  }
  window.addEventListener('hashchange', show);
  show();
}

// ---------- Charts: shared plumbing ----------

const SVGNS = 'http://www.w3.org/2000/svg';
function svg(tag, attrs = {}, parent) {
  const el = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (parent) parent.appendChild(el);
  return el;
}
// The smallest round axis (at most 5 steps) with a little room above the largest value.
function niceMax(max, maxSteps = 5) {
  const target = max * 1.08;
  const mag = Math.pow(10, Math.floor(Math.log10(target / maxSteps)));
  for (const m of [1, 2, 2.5, 5, 10, 20]) {
    const step = m * mag;
    const steps = Math.ceil(target / step);
    if (steps <= maxSteps) return { max: steps * step, step };
  }
}
// A column with a 4px rounded top and a square base.
function topRoundedBar(x, y, w, h, r = 4) {
  r = Math.min(r, h, w / 2);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
// A bar growing to the right with a 4px rounded end and a square base.
function rightRoundedBar(x, y, w, h, r = 4) {
  r = Math.min(r, w, h / 2);
  return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
}

// One tooltip for the whole page.
let tipEl;
function tip(target, html) {
  if (!tipEl) {
    tipEl = document.createElement('div');
    tipEl.className = 'tip';
    tipEl.setAttribute('role', 'tooltip');
    document.body.appendChild(tipEl);
  }
  const showTip = (e) => {
    tipEl.innerHTML = html;
    tipEl.style.opacity = '1';
    const r = target.getBoundingClientRect();
    const x = e && e.clientX ? e.clientX : r.left + r.width / 2;
    const y = e && e.clientY ? e.clientY : r.top;
    tipEl.style.left = Math.min(x + 14, window.innerWidth - tipEl.offsetWidth - 8) + 'px';
    tipEl.style.top = Math.max(8, y - tipEl.offsetHeight - 12) + 'px';
  };
  const hide = () => (tipEl.style.opacity = '0');
  target.addEventListener('mousemove', showTip);
  target.addEventListener('mouseleave', hide);
  target.addEventListener('focus', () => showTip());
  target.addEventListener('blur', hide);
}
