/* Neuro Quiz — spaced repetition on the schematic book. Typed answers only.
   Progress is stored on this phone under its own key (does not touch the vessel quiz). */
const KEY = 'neuroquiz_v1', VERSION = '2.7.1';
const DAY0 = 4;                                    // the day starts at 04:00
const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4 - DAY0 * 36e5) / 864e5);
const S = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch (e) { return {} } })();
S.cards = S.cards || {}; S.goal = S.goal || 30; S.newDay = S.newDay || {}; S.hist = S.hist || {}; S.override = S.override || {}; S.vacLog = S.vacLog || {}; if (S.vac === undefined) S.vac = null;
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
// one-time repair (1.8): ease used to drop on every miss while a card was still being learnt; cards that never lapsed get their ease back
if (!S.mig18) { for (const x of Object.values(S.cards)) if (!x.lapses && x.ease < 2.5) x.ease = 2.5; S.mig18 = 1; save(); }
const $ = s => document.querySelector(s), app = $('#app');

/* ---------------- answer checking ---------------- */
const ROMAN = ['', 'i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii', 'ix', 'x', 'xi', 'xii'];
function norm(s) {
  s = s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  s = s.replace(/[→–—\-\/,:;.()'’"|+]/g, ' ').replace(/\s+/g, ' ').trim();
  s = s.replace(/\bfibers\b/g, 'fibres').replace(/\bfiber\b/g, 'fibre').replace(/\bgray\b/g, 'grey').replace(/\bcenter\b/g, 'centre')
       .replace(/\bnuclei\b/g, 'nucleus').replace(/\bventricles\b/g, 'ventricle').replace(/\bhorns\b/g, 'horn').replace(/\btrigone\b/g, 'atrium').replace(/\bnu\b/g, 'nucleus').replace(/\bthe\b/g, '').replace(/\bcn (\d{1,2})\b/g, (m, d) => 'cn ' + (ROMAN[+d] || d))
       .replace(/\bcranial nerve\b/g, 'cn').replace(/\bof\b/g, ' ');
  s = s.split(/\s+/).map(w => ABBR[w] || w).join(' ');       // abbreviations → full words (on both the answer and what you type)
  for (const [re, to] of ALT) s = s.replace(re, to);         // other wordings of the same structure
  return s.replace(/\s+/g, ' ').trim();
}
// unambiguous abbreviations only (VA = visceral afferent in the book, so it is left out)
const ABBR = { a: 'artery', art: 'artery', aa: 'arteries', v: 'v', pca: 'posterior cerebral artery', aca: 'anterior cerebral artery', mca: 'middle cerebral artery',
  ica: 'internal carotid artery', ba: 'basilar artery', pica: 'posterior inferior cerebellar artery', aica: 'anterior inferior cerebellar artery',
  sca: 'superior cerebellar artery', pcom: 'posterior communicating artery', pcomm: 'posterior communicating artery', pcoa: 'posterior communicating artery',
  acom: 'anterior communicating artery', acomm: 'anterior communicating artery', acoa: 'anterior communicating artery', acha: 'anterior choroidal artery', achoa: 'anterior choroidal artery',
  mlf: 'medial longitudinal fasciculus', vpl: 'ventral posterolateral nucleus', vpm: 'ventral posteromedial nucleus', lgn: 'lateral geniculate nucleus', lgb: 'lateral geniculate nucleus',
  mgn: 'medial geniculate nucleus', mgb: 'medial geniculate nucleus', sn: 'substantia nigra', stn: 'subthalamic nucleus', plic: 'posterior limb internal capsule',
  alic: 'anterior limb internal capsule', pprf: 'pprf', csf: 'csf', nts: 'solitary nucleus', cst: 'corticospinal tract', dcml: 'dorsal column medial lemniscus',
  gse: 'general somatic efferent', gsa: 'general somatic afferent', gve: 'general visceral efferent', gva: 'general visceral afferent',
  sss: 'superior sagittal sinus', iss: 'inferior sagittal sinus', icv: 'internal cerebral vein', vog: 'great cerebral vein', ew: 'ew' };
const ALT = [[/\binsular (cortex|lobe)\b/g, 'insula'], [/\binsula cortex\b/g, 'insula'], [/\bfalx cerebri\b/g, 'falx'], [/\b(great |median )?longitudinal fissure\b/g, 'interhemispheric fissure'], [/\bdorsal column\b/g, 'dorsal columns'], [/\bbasilar trunk\b/g, 'basilar artery'], [/\bspinothalamic( tract)?\b/g, 'anterolateral system'],
  [/\b(great )?vein galen\b/g, 'great cerebral vein'], [/\bgalen vein\b/g, 'great cerebral vein'],
  [/\bnucleus solitarius\b/g, 'solitary nucleus'], [/\bnucleus tractus solitarius\b/g, 'solitary nucleus'],
  [/\bsylvian aqueduct\b/g, 'cerebral aqueduct'], [/\b(sylvian|lateral) fissure\b/g, 'sylvian sulcus'], [/\brolandic (sulcus|fissure)\b/g, 'sulcus rolando'], [/\bfissure rolando\b/g, 'sulcus rolando'], [/\baqueduct sylvius\b/g, 'cerebral aqueduct'],
  [/\bedinger westphal\b/g, 'ew'], [/\bpontine paramedian reticular formation\b/g, 'pprf'], [/\bparamedian pontine reticular formation\b/g, 'pprf'],
  [/\bcerebrospinal fluid\b/g, 'csf'], [/\bfourth ventricle\b/g, '4th ventricle'], [/\bthird ventricle\b/g, '3rd ventricle'], [/\bcaudate nucleus\b/g, 'caudate'], [/\bchoroid plexus\b/g, 'plexus']];
// a bracket that is simply another name for the structure counts as a full answer ("falx", "torcular", "restiform body"…);
// brackets that only describe it ("roof", "cut", "body") do not
const SYN = /^(falx|torcular|calvaria|trigone|interventricular|infundibulum|adenohypophysis|neurohypophysis|dorsal columns|restiform body|basis pontis|cerebral peduncle|crus|spinothalamic tract|spinothalamic|trigeminal lemniscus|forceps minor|forceps major|interthalamic adhesion|median aperture|coccygeal ligament|precentral gyrus|postcentral gyrus|pial plexus|posterior interposed|anterior interposed|medial striate|brachium conjunctivum|brachium pontis|lateral aperture|striate cortex|calcarine cortex)$/i;
function alts(label) {
  const A = new Set([label]);
  (label.match(/\(([^)]*)\)/g) || []).forEach(p => { p = p.slice(1, -1).trim(); if (SYN.test(p)) A.add(p); });
  const base = label.replace(/\s*\([^)]*\)/g, '').trim(); A.add(base);
  (label.match(/\(([^)]*)\)/g) || []).forEach(p => { p = p.slice(1, -1).trim(); if (/^[A-Z0-9][A-Z0-9 ]{1,9}$/.test(p) || /^CN [IVX]+$/.test(p)) A.add(p); });
  // "Lateral (Sylvian) sulcus" → "Sylvian sulcus": a bracket inside the label is another name for the word before it
  const mid = label.match(/^(.*?)(\S+)\s*\(([^)]+)\)\s+(\S.*)$/);
  if (mid && !/^[A-Z0-9][A-Z0-9 ]{1,9}$/.test(mid[3]) && !/^[IVX]+$/.test(mid[3])) A.add(mid[1] + mid[3] + ' ' + mid[4]);
  // "Basal vein (Rosenthal)" → "vein of Rosenthal", "Rosenthal vein"
  const epo = label.match(/^(.*?)(\S+)\s*\((?:of )?([A-Z][a-zé]+)\)\s*$/);
  if (epo) { A.add(epo[2] + ' of ' + epo[3]); A.add(epo[3] + ' ' + epo[2]); A.add(epo[3]); }
  const part = partOf(label);
  if (part) part.full.forEach(x => A.add(x));                                       // "Crus cerebri: corticospinal fibres" → the fibres are the answer
  else if (label.includes(':')) { const h = label.split(':')[0]; A.add(h); A.add(h.replace(/\s*\([^)]*\)?/g, '')); }                        // "Abducens nerve (VI): exits anteriorly" → the nerve is the answer
  const dsc = base.match(/^(.*) — (upper limb|lower limb|alar plate|basal plate|preolivary exit|postolivary exit|internal surface)$/i);
  if (dsc) A.add(dsc[1]);                                                            // the part after the dash only describes it
  if (base.includes('→')) A.add(base.split('→')[0]);
  if (base.includes(' / ')) base.split(' / ').forEach(x => A.add(x));
  if (base.includes(' — ')) A.add(base.replace(' — ', ' '));
  // the slice only shows the front end of the thalamus; the tubercle itself isn't drawn, so "thalamus" is a full answer (as on the other slice cards)
  if (/^thalamus — anterior tubercle$/i.test(base)) { A.add('Thalamus'); A.add('anterior thalamus'); A.add('anterior tubercle of thalamus'); }
  if (/ side$/i.test(base)) { const b = base.replace(/ side$/i, ''); A.add(b); if (b.includes(' — ')) A.add(b.replace(' — ', ' ')); }
  if (/ nucleus$/i.test(base)) A.add(base.replace(/ nucleus$/i, ''));
  if (/ (tract|artery)$/i.test(base)) A.add(base.replace(/ (tract|artery)$/i, ''));   // "corticospinal", "basilar"
  if (base.includes(', ')) A.add(base.split(', ').reverse().join(' '));                  // "Internal capsule, posterior limb" = "posterior limb of internal capsule"
  return [...A].map(norm).filter(x => x.length);
}
/* "Group: member" labels — the member is the answer, the group alone is not ("Spinal cord: GSE", "Vestibular nuclei: lateral") */
const GROUP = /^(crus cerebri|inferior colliculus|lateral motor cell columns|plexus|solitary nucleus and tract|spinal cord|spinal trigeminal nucleus|vestibular nuclei|corticospinal somatotopy)$/i;
const NEAR = /^(crus cerebri|inferior colliculus|solitary nucleus and tract|spinal trigeminal nucleus|vestibular nuclei|facial nerve)$/i;   // group alone = "almost"
const BARE = /^(lateral|medial|superior|inferior|spinal|spinal \/ inferior)$/i;      // too short to stand alone
function partOf(label) {
  const i = label.indexOf(':'); if (i < 0) return null;
  const head = label.slice(0, i).replace(/\s*\([^)]*\)/g, '').trim();
  const tail = label.slice(i + 1).replace(/\s*\([^)]*\)/g, '').trim();
  if (!GROUP.test(head) && !(/^facial nerve$/i.test(head) && /^internal genu/i.test(tail))) return null;
  const full = new Set();
  for (const t of tail.split(' / ')) { if (!BARE.test(t)) full.add(t); full.add(t + ' ' + head); full.add(head + ' ' + t); full.add(t + ' of ' + head); }
  return { head, full: [...full] };
}
function softAlts(label) {                                   // half-answers that should prompt "almost", never count as right on their own
  const base = label.replace(/\s*\([^)]*\)/g, '').trim(), A = new Set();
  const part = partOf(label); if (part && NEAR.test(part.head)) A.add(part.head);
  if (base.includes(' — ')) base.split(' — ').forEach(x => A.add(x));
  if (base.includes(' → ')) A.add(base.split(' → ')[1]);
  const mid = label.match(/^(.*?)(\S+)\s*\(([^)]+)\)\s+(\S.*)$/);
  if (mid && mid[1].includes(' — ')) A.add(mid[1].split(' — ')[1] + mid[3] + ' ' + mid[4]);   // "temporal horn"

  return [...A].map(norm).filter(x => x.length > 3);
}
function lev(a, b) {
  const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
  let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[n];
}
const sim = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length);
const sorted = s => s.split(' ').sort().join(' ');
// opposite words are never a typo: "posterior" for "anterior", "superior" for "inferior"…; segment numbers (A1/P1, C4/C5) must match exactly
const OPP = [['anterior', 'posterior'], ['superior', 'inferior'], ['medial', 'lateral'], ['dorsal', 'ventral'], ['left', 'right'], ['internal', 'external'],
  ['rostral', 'caudal'], ['ascending', 'descending'], ['afferent', 'efferent'], ['cervical', 'cerebral'], ['anterolateral', 'posterolateral'],
  ['anteromedial', 'posteromedial'], ['ventromedial', 'ventrolateral'], ['dorsomedial', 'dorsolateral'], ['posterolateral', 'posteromedial'],
  ['anterolateral', 'anteromedial'], ['crossed', 'uncrossed'], ['ipsilateral', 'contralateral'], ['sensory', 'motor'], ['upper', 'lower'],
  ['greater', 'lesser'], ['major', 'minor'], ['deep', 'superficial'], ['anterior', 'inferior'], ['posterior', 'superior'], ['inferior', 'posterior'], ['superior', 'anterior'],
  ['lateral', 'ventral'], ['medial', 'dorsal'], ['central', 'lateral'], ['frontal', 'occipital'], ['frontal', 'temporal'], ['occipital', 'temporal'],
  ['genu', 'splenium'], ['rostrum', 'splenium'], ['head', 'body'], ['head', 'tail'], ['body', 'tail']];
/* Horns: the ventricle's frontal/occipital/temporal horns are also called anterior/posterior/inferior; the cord's anterior/posterior
   horns are also called ventral/dorsal. Which pair applies depends on the card, so the swap is made per card, on both sides.
   In ventricle cards "lateral" can be left out once a part is named ("atrium ventricle", "body of the ventricle"). */
const VENT = /ventricle|atrium|trigone|(frontal|occipital|temporal)\b[^,:]*horn/i;
function hornCtx(label) {
  if (VENT.test(label)) return s => { s = s.replace(/\banterior horn\b/g, 'frontal horn').replace(/\bposterior horn\b/g, 'occipital horn').replace(/\binferior horn\b/g, 'temporal horn');
    const d = s.replace(/\blateral ventricle\b/g, 'ventricle').replace(/\s+/g, ' ').trim(); return d === 'ventricle' ? s : d; };
  if (/\bhorn\b/i.test(label)) return s => s.replace(/\bventral horn\b/g, 'anterior horn').replace(/\bdorsal horn\b/g, 'posterior horn');
  return s => s;
}
function clash(u, a) {
  const U = new Set(u.split(' ')), A = new Set(a.split(' '));
  if (OPP.some(([x, y]) => (U.has(x) && !A.has(x) && A.has(y)) || (U.has(y) && !A.has(y) && A.has(x)))) return true;
  return [...U].some(w => /\d/.test(w) && !A.has(w));
}
function check(input, label) {
  const H = hornCtx(label), u = H(norm(input)); if (!u) return 'bad';
  let best = 0;
  for (const a of alts(label).map(H)) {
    if (clash(u, a)) continue;
    if (u === a) return 'ok';
    if (a.length <= 4 || u.length <= 3) continue;            // abbreviations must be exact
    best = Math.max(best, sim(u, a), sim(sorted(u), sorted(a)));
  }
  if (best >= 0.88) return 'ok';
  for (const a of softAlts(label).map(H)) if (!clash(u, a) && sim(u, a) >= 0.85) return 'almost';
  return best >= 0.70 ? 'almost' : 'bad';
}


/* ---------------- days off: weekends + Moroccan public holidays ----------------
   Fixed holidays per decree 2.77.169 as amended (Yennayer since 2024, Fête de l'Unité since 2026).
   Religious holidays from the tabular Hijri calendar, which matched Morocco's announced dates for 2025–2026;
   moon sighting can still shift one by a day — use the "mark today" button on the home screen. */
const FIXED = [[1, 1, 'Nouvel An'], [1, 11, 'Manifeste de l\'Indépendance'], [1, 14, 'Nouvel An amazigh'], [5, 1, 'Fête du Travail'],
  [7, 30, 'Fête du Trône'], [8, 14, 'Oued Ed-Dahab'], [8, 20, 'Révolution du Roi et du Peuple'], [8, 21, 'Fête de la Jeunesse'],
  [10, 31, 'Fête de l\'Unité'], [11, 6, 'Marche Verte'], [11, 18, 'Fête de l\'Indépendance']];
const RELIG = [[10, 1, 'Aïd al-Fitr'], [10, 2, 'Aïd al-Fitr (2e jour)'], [12, 10, 'Aïd al-Adha'], [12, 11, 'Aïd al-Adha (2e jour)'],
  [1, 1, '1er Moharram'], [3, 12, 'Aïd al-Mawlid'], [3, 13, 'Aïd al-Mawlid (2e jour)']];
const hijriToDay = (y, m, d) => d + Math.ceil(29.5 * (m - 1)) + (y - 1) * 354 + Math.floor((3 + 11 * y) / 30) + 1948439.5 - 1 - 2440587.5;
const HOL = {};
function holidaysOf(gy) {
  if (HOL[gy]) return HOL[gy];
  const H = {};
  for (const [m, d, n] of FIXED) { if (m === 10 && d === 31 && gy < 2026) continue; H[Math.round(Date.UTC(gy, m - 1, d) / 864e5)] = n; }
  const hy0 = Math.floor((gy - 622) * 33 / 32);
  for (let hy = hy0 - 1; hy <= hy0 + 2; hy++) for (const [m, d, n] of RELIG) {
    const day = Math.round(hijriToDay(hy, m, d));
    if (new Date(day * 864e5).getUTCFullYear() === gy) H[day] = n;
  }
  return HOL[gy] = H;
}
function offReason(d) {
  if (d in S.override) return S.override[d] ? 'marked as a day off' : null;
  const dt = new Date(d * 864e5), wd = dt.getUTCDay();
  if (wd === 6) return 'Saturday'; if (wd === 0) return 'Sunday';
  return holidaysOf(dt.getUTCFullYear())[d] || null;
}
const isOff = d => !!offReason(d);
const nextWork = d => { let k = 0; while (isOff(d) && k++ < 30) d++; return d; };
// n study days after d (weekends and holidays skipped), so the day after a weekend doesn't get the weekend's cards;
// gaps of 3+ days get ±10% jitter so cards learnt the same day don't keep coming back together
function plusStudy(d, n) { if (n >= 3) n = Math.max(1, Math.round(n * (0.9 + 0.2 * Math.random()))); let k = 0; while (k < n) { d++; if (!isOff(d)) k++; } return d; }
const fmt = d => new Date(d * 864e5).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
function upcomingHolidays(n) {
  const out = [], d0 = today();
  for (let d = d0 + 1; out.length < n && d < d0 + 400; d++) { const dt = new Date(d * 864e5), wd = dt.getUTCDay(); const h = holidaysOf(dt.getUTCFullYear())[d]; if (h && wd !== 0 && wd !== 6) out.push(`${fmt(d)} — ${h}`); }
  return out;
}
/* A day switched off (or back on) is removed from (or put back into) the count: every card due on or after it slides one
   study day, so the day before is followed directly by the next study day and the gaps between reviews stay the same.
   Cards answered on or after that day (x.last) were already scheduled with the right calendar and are left alone. */
function slideLater(k, only) { for (const x of Object.values(S.cards)) if (x.due >= k && !(x.last >= k) && (!only || only(x))) { let d = x.due; do d++; while (isOff(d)); x.due = d; } }
function slideEarlier(k) { for (const x of Object.values(S.cards)) if (x.due > k && !(x.last >= k)) { let d = x.due; do d--; while (isOff(d)); x.due = d; } }
function baseOff(d) { const o = S.override[d]; delete S.override[d]; const r = isOff(d); if (o !== undefined) S.override[d] = o; return r; }   // what the calendar says without your own mark
function makeOff(d) { if (isOff(d)) return; if (baseOff(d)) delete S.override[d]; else S.override[d] = true; slideLater(d); save(); }
function makeWork(d) { if (!isOff(d)) return; if (baseOff(d)) S.override[d] = false; else delete S.override[d]; slideEarlier(d); save(); }
// one-time repair (2.1): Friday 4 Dec 2026 was a day off (marked with the old button, or simply missed) — remove it from the count; and a "day off" marked today
// with the old button (which moved no card) now slides the schedule too
if (!S.mig21) {
  const F = Math.round(Date.UTC(2026, 11, 4) / 864e5), t0 = today(), did = d => !!(S.hist[d] && S.hist[d].r);
  if (Object.keys(S.cards).length && t0 >= F) {
    // older saves don't record when each card was last answered: if some were answered since, only move the pile still waiting
    const since = Object.keys(S.hist).some(d => +d > F && did(d));
    const marked = t0 > F && S.override[t0] === true && !baseOff(t0);   // today marked off with the old button
    if (marked) delete S.override[t0];                                  // (put aside so Friday's slide sees today as a study day)
    // Friday either was never marked, or was marked off with the old button, which moved no card: slide the schedule in both cases
    if ((S.override[F] === true || !isOff(F)) && !did(F)) { S.override[F] = true; slideLater(F, since ? (x => x.due <= t0) : null); }
    if (marked) { S.override[t0] = true; slideLater(t0, did(t0) ? (x => x.due <= t0) : null); }
    else if (S.override[t0] === false && !baseOff(t0)) delete S.override[t0];
  }
  S.mig21 = 1; save();
}
/* ---------------- scheduling (SM-2 style) ---------------- */
const st = id => S.cards[id];
// one-time repair (2.0): new cards missed then right on the same day were set to come back the next day; give them their 2 study days
if (!S.mig20) { for (const x of Object.values(S.cards)) if (x.ivl === 1 && x.failedToday === x.seen && !x.back && !x.lapses) x.due = plusStudy(x.seen, 2); S.mig20 = 1; save(); }
const EASY = 1.3;   // Anki's default Easy bonus
// one-time repair (2.5): cards whose current gap came from a right review get the Easy-style gap, counted from the last answer (never earlier than before)
if (!S.mig25) { for (const x of Object.values(S.cards)) if (x.ivl > 7 && !x.back && x.last != null) { x.ivl = Math.round(x.ivl * EASY); let d = x.last, k = 0; while (k < x.ivl) { d++; if (!isOff(d)) k++; } if (d > x.due) x.due = d; } S.mig25 = 1; save(); }
function grade(c, right) {
  const d = today(); let x = S.cards[c.id];
  const isNew = !x;
  if (!x) { x = S.cards[c.id] = { ivl: 0, ease: 2.5, due: d, seen: d, n: 0, lapses: 0 }; S.newDay[d] = (S.newDay[d] || 0) + 1; }
  x.n++;
  if (right) {
    if (isNew) x.ivl = 6;                                   // known on first sight: the Easy gap (~6 study days ≈ 8 calendar days)
    else if (x.failedToday === d) x.ivl = (x.seen === d && !x.back) ? 2 : 1;   // new card missed then right today: 2 study days (like Anki Again → Good); a lapse: tomorrow
    else if (x.back) { x.ivl = x.back; delete x.back; }     // passed the next-day check after a lapse: resume at a fifth of the old gap
    else x.ivl = x.ivl < 3 ? 3 : Math.round(x.ivl * x.ease * EASY);   // 2.5: right answers grow like Anki's Easy (ease × 1.3)
    x.ease = Math.min(3.0, x.ease + (x.failedToday === d ? 0 : 0.05));
  } else {
    if (!isNew && x.ivl >= 1) { x.lapses++; x.back = Math.max(3, Math.round(x.ivl * 0.2)); }
    if (x.ivl >= 3 && x.failedToday !== d) x.ease = Math.max(1.3, x.ease - 0.2);   // only a real lapse costs ease, once a day
    x.ivl = 0; x.failedToday = d;
  }
  x.last = d;
  x.due = x.ivl ? plusStudy(d, x.ivl) : d;               // counted in study days: never due on a weekend or holiday
  const h = S.hist[d] = S.hist[d] || { r: 0, ok: 0 }; h.r++; if (right) h.ok++;
  save();
}
// when each tier will be fully introduced at the current pace, and how many cards are "known" (gap of 15+ study days)
function tierForecast() {
  const left = { 1: 0, 2: 0, 3: 0 }, known = { 1: 0, 2: 0, 3: 0 }, done = {};
  for (const c of CARDS) { const x = st(c.id); if (!x) left[c.t]++; else if (x.ivl >= 15 && !x.back) known[c.t]++; }
  let d = today(), cap = isOff(d) || vacDay(d) ? 0 : Math.max(0, S.goal - (S.newDay[d] || 0));
  for (const t of [1, 2, 3]) {
    let n = left[t], guard = 0;
    while (n > 0 && guard++ < 4000) { if (cap <= 0) { d++; cap = isOff(d) || vacDay(d) ? 0 : S.goal; continue; } const k = Math.min(cap, n); n -= k; cap -= k; }
    done[t] = d;
  }
  return { known, done };
}
function tierStats() {
  const T = { 1: { n: 0, seen: 0 }, 2: { n: 0, seen: 0 }, 3: { n: 0, seen: 0 } };
  for (const c of CARDS) { T[c.t].n++; if (st(c.id)) T[c.t].seen++; }
  let open = 1; while (open < 3 && T[open].seen === T[open].n) open++;
  return { T, open };
}
function dueCards() { const d = today(); return CARDS.filter(c => { const x = st(c.id); return x && x.due <= d; }); }
function newCards(k) {
  const { open } = tierStats(), out = [];
  for (const c of CARDS) { if (out.length >= k) break; if (c.t > open) break; if (!st(c.id)) out.push(c); }
  return out;
}
const goalToday = () => rampOn() ? Math.ceil(S.goal / 2) : S.goal;     // half pace for the 5 study days after a vacation
const newLeft = () => Math.max(0, goalToday() - (S.newDay[today()] || 0));

/* ---------------- vacation mode ----------------
   A long break: weekends and holidays stay off; vacation weekdays become light days — no new cards and a small fixed set,
   picked by how much each card would lose by the first day back (not by how overdue it is). Skipped days don't pile up:
   the set is re-picked every day and unreviewed cards just wait. Answers use the normal ladder.
   After the vacation, everything due by the return day is spread over 5 study days, youngest cards first; new cards at half pace. */
const CAPOPTS = [5, 10, 15, 20];
const vacDay = d => !!(S.vac && d >= S.vac.start && d <= S.vac.end);
const retDay = () => S.vac ? nextWork(S.vac.end + 1) : null;            // first study day after the last vacation day
const inVacToday = () => vacDay(today()) && !isOff(today());
const Rof = (t, s) => Math.pow(1 + (19 / 81) * Math.max(0, t) / s, -0.5); // FSRS curve: 90% recall when t = stability
const toCal = n => n * 7 / 5;                                           // study days → calendar days
const relearning = x => !x.ivl || !!x.back;                             // missed and not yet through the next-day check
function stab(x) { return relearning(x) ? 1 : Math.max(1, toCal(x.ivl)); }
function nextStab(x) { const n = x.back || (x.ivl < 3 ? 3 : Math.round(x.ivl * x.ease * EASY)); return Math.max(1, toCal(n)); }   // the next rung if answered right today (same rule as grade())
const lastSeen = x => x.last != null ? x.last : x.due - Math.round(stab(x));   // older saves don't record the last answer
function vacValue(x) {
  const T = today(), tn = T - lastSeen(x), tr = Math.max(1, retDay() - T), s = stab(x);
  const now = Rof(tn, s), skip = Rof(tn + tr, s), rev = Rof(tr, nextStab(x));
  return now * Math.max(0, rev - skip);
}
const vacDone = () => S.vacLog[today()] || 0;
function vacPick(n) {
  const ret = retDay(), T = today();
  return CARDS.filter(c => { const x = st(c.id); return x && x.due <= ret && x.last !== T; })
    .map(c => [c, vacValue(st(c.id))]).sort((a, b) => b[1] - a[1]).slice(0, n).map(z => z[0]);
}
function checkVacation() {
  if (!S.vac) return;
  const T = today();
  if (!S.vac.ramped && T > S.vac.end) {                                  // first opening after the last vacation day
    const first = nextWork(Math.max(T, retDay()));
    const pile = CARDS.filter(c => st(c.id) && st(c.id).due <= first).map(c => st(c.id)).sort((a, b) => stab(a) - stab(b) || a.due - b.due);
    const days = [first]; for (let i = 1; i < 5; i++) days.push(plusStudy(days[i - 1], 1));
    const per = Math.max(1, Math.ceil(pile.length / 5));
    pile.forEach((x, i) => { x.due = days[Math.min(4, Math.floor(i / per))]; });
    S.vac.ramped = 1; S.vac.rampEnd = days[4]; S.vac.pile = pile.length; save();
  }
  if (S.vac.ramped && T > S.vac.rampEnd) { S.lastVac = { start: S.vac.start, end: S.vac.end }; S.vac = null; save(); }
}
const rampOn = () => !!(S.vac && S.vac.ramped && today() <= S.vac.rampEnd);
function vacWeekdays(a, b) { let n = 0; for (let d = a; d <= b; d++) if (!isOff(d)) n++; return n; }
const dayOfIso = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
const isoOfDay = d => new Date(d * 864e5).toISOString().slice(0, 10);


/* ---------------- figure rendering ---------------- */
const NS = 'http://www.w3.org/2000/svg';
function vivid(c) {                                // a saturated colour (structure), as opposed to white/greys/beige context
  if (!c || c[0] !== '#' || (c.length !== 7 && c.length !== 4)) return false;
  if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16), mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return mx > 0 && ((mx - mn) / mx > 0.10 || mx < 200);      // any tint, or a dark fill (e.g. dark grey zones)
}
const WATER_NAME = /ventricle|aqueduct|cistern|\bCSF\b|subarachnoid|central canal|\batrium\b|(frontal|anterior|posterior|inferior|temporal|occipital) horn (of|→)|^(anterior|posterior|inferior) horn of the lateral|\brecess\b|foramen of (monro|magendie|luschka)|interventricular foramen/i;
const WATER_NOT = /plexus|nucleus|wall|floor|roof|grey|gray|artery|vein|tapetum|calcar|hippocamp|internal surface|→ venous/i;
const WATER_FILL = /^#(4fc3f7|81d4fa|b3e5fc|29b6f6|0288d1|0277bd)$/i, WATER = '#6fa8c9';
function isWater(el, f) { const n = el.getAttribute('data-n') || ''; return (WATER_NAME.test(n) && !WATER_NOT.test(n)) || (WATER_FILL.test(f || '') && !WATER_NOT.test(n)); }
function muted(c) {                               // the structure's own colour, toned down towards the grey of the page
  if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  const G = [228, 224, 218], t = 0.6, v = [1, 3, 5].map((i, j) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - t) + G[j] * t));
  return '#' + v.map(x => x.toString(16).padStart(2, '0')).join('');
}
function centreOf(svg, el) {                      // centre of an element in the figure's own coordinates (handles group shifts)
  const bb = el.getBBox(), p = svg.createSVGPoint(); p.x = bb.x + bb.width / 2; p.y = bb.y + bb.height / 2;
  const q = p.matrixTransform(svg.getScreenCTM().inverse().multiply(el.getScreenCTM())); return { x: q.x, y: q.y, w: bb.width, h: bb.height };
}
function drawFig(c, reveal, zoom) {
  const F = FIGS[c.f], box = $('#fig');
  box.innerHTML = F.svg + '<span class="hint">' + (zoom ? 'tap: whole figure' : 'tap: zoom on it') + '</span>';
  const svg = box.querySelector('svg'), showAll = reveal && box.dataset.all === '1';
  // 1. labels and leader lines: hidden while asking; after the answer only the target's own label (or all, on request)
  svg.querySelectorAll('text[data-k]').forEach(t => {
    const mine = +t.dataset.k === c.k;
    if (mine && reveal && (showAll || !c.lead)) { t.setAttribute('fill', reveal === 'ok' ? '#2e7d32' : '#c62828'); t.setAttribute('font-weight', '700'); }
    else if (!showAll) t.style.display = 'none';
  });
  const near = (a, b) => Math.abs(a[0] - b[0]) < 1.5 && Math.abs(a[1] - b[1]) < 1.5;
  svg.querySelectorAll('polyline[stroke="#9aa5ab"]').forEach(l => {
    const p0 = l.getAttribute('points').trim().split(/\s+/)[0].split(',').map(Number);
    const mine = c.lead && near(p0, [c.x, c.y]);
    if (!showAll) l.style.display = 'none';
  });
  svg.querySelectorAll('circle[r="2.6"][fill="#37474f"]').forEach(d => {
    const mine = c.lead && near([+d.getAttribute('cx'), +d.getAttribute('cy')], [c.x, c.y]);
    if (!showAll) d.style.display = 'none';
  });
  // 2. the structure to name keeps its colour with a red outline; the other named areas are toned down (CSF in blue), lines and dots go grey
  let T = [];
  svg.querySelectorAll('[data-n]').forEach(el => { if (el.getAttribute('data-n') === c.a) T.push(el); });
  // a disc names one level, but the two spine-root figures tag every disc with that name: keep only the level the label points to (both sides)
  if (/\bdisc$/i.test(c.a) && T.length > 2) {
    const C = T.map(el => centreOf(svg, el)), k = C.reduce((b, q, i) => Math.hypot(q.x - c.x, q.y - c.y) < Math.hypot(C[b].x - c.x, C[b].y - c.y) ? i : b, 0);
    T = T.filter((el, i) => Math.abs(C[i].y - C[k].y) < 10);
  }
  if (!showAll) svg.querySelectorAll('polygon, polyline, path, circle, ellipse, line, rect').forEach(el => {
    if (T.includes(el) || el.closest('clipPath')) return;            // everything coloured that is not the target turns grey
    const f = el.getAttribute('fill'), st = el.getAttribute('stroke');
    const named = el.hasAttribute('data-n');
    if (el.tagName === 'polygon' && named && isWater(el, f)) { el.setAttribute('fill', WATER); el.setAttribute('fill-opacity', '1'); el.setAttribute('stroke', '#ffffff'); el.setAttribute('stroke-width', '1.5'); }   // CSF reads as water on every card
    else if (vivid(f)) {
      if (el.tagName === 'polygon' && named) { el.setAttribute('fill', muted(f)); el.setAttribute('stroke', '#ffffff'); el.setAttribute('stroke-width', '1.5'); }   // neighbours keep a toned-down colour, so the anatomy stays readable
      else { el.setAttribute('fill', el.tagName === 'polygon' ? '#e4e0da' : '#b8bfc4'); if (el.tagName === 'polygon') { el.setAttribute('stroke', '#d3ccc3'); el.setAttribute('stroke-width', '1'); } }
    }
    if (vivid(st) && !/^#(a89886|9e9488)$/i.test(st)) el.setAttribute('stroke', '#b8bfc4');
  });
  let ax = c.x, ay = c.y, small = true;
  const OUT = [];
  if (T.length) {
    T.forEach(el => {
      const tag = el.tagName, under = el.cloneNode();
      under.removeAttribute('data-n');
      if (tag === 'polygon') {                             // an area: it stays in its own layer (bringing it to the front hid whatever lies inside or on it,
        el.setAttribute('fill-opacity', '1');               // e.g. the thecal sac inside the epidural space); a red outline is drawn over the whole figure instead
        const o = el.cloneNode(); o.removeAttribute('data-n'); o.setAttribute('fill', 'none'); o.setAttribute('stroke', '#e53935'); o.setAttribute('stroke-width', '4');
        o.setAttribute('pointer-events', 'none'); o.setAttribute('class', 'hlo');
        const m = svg.getScreenCTM().inverse().multiply(el.getScreenCTM());
        o.setAttribute('transform', `matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e} ${m.f})`); OUT.push(o); return;
      }
      else if (tag === 'circle') { under.setAttribute('r', +el.getAttribute('r') + 5); under.setAttribute('fill', '#e53935'); under.setAttribute('stroke', 'none'); el.parentNode.insertBefore(under, el); }
      else { under.setAttribute('stroke', '#e53935'); under.setAttribute('stroke-width', (+el.getAttribute('stroke-width') || 3) + 7); under.removeAttribute('stroke-dasharray'); el.parentNode.insertBefore(under, el); }
      el.parentNode.appendChild(el);                       // lines and dots: bring to front (thin, they hide nothing)
    });
    OUT.forEach(o => svg.appendChild(o));
    // centre: the copy nearest the label's anchor (the labelled side)
    let best = null;
    T.forEach(el => { const q = centreOf(svg, el), d = Math.hypot(q.x - c.x, q.y - c.y); if (!best || d < best.d) best = { ...q, d }; });
    ax = best.x; ay = best.y; small = Math.max(best.w, best.h) < 45;
  }
  if (small || !T.length) for (const cls of ['ring2']) {      // tiny structures: a pulsing ring so they are easy to find
    const r = document.createElementNS(NS, 'circle'); r.setAttribute('cx', ax); r.setAttribute('cy', ay); r.setAttribute('r', 14); r.setAttribute('class', cls);
    svg.appendChild(r);
  }
  // crop to the drawing itself (labels are hidden, so the label column and page margins are dead space)
  if (!showAll) {
    const B = contentBox(svg), pad = 14;
    let x = B.x0 - pad, y = B.y0 - pad, w = B.x1 - B.x0 + 2 * pad, h = B.y1 - B.y0 + 2 * pad;
    if (zoom) {                                           // zoom: a window half the size of the drawing, centred on the target
      const zw = Math.max(w / 2, 260), zh = Math.max(h / 2, 260);
      x = Math.min(Math.max(ax - zw / 2, x), x + w - zw); y = Math.min(Math.max(ay - zh / 2, y), y + h - zh); w = zw; h = zh;
    }
    svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
    box.style.maxHeight = '62vh'; svg.style.maxHeight = '62vh';
  }
}
function contentBox(svg) {                       // union of every drawn shape except the page background, leaders and legend
  const inv = svg.getScreenCTM().inverse(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  svg.querySelectorAll('polygon, polyline, path, circle, ellipse').forEach(el => {
    if (el.style.display === 'none' || el.closest('clipPath') || el.closest('defs')) return;
    const bb = el.getBBox(); if (!bb.width && !bb.height) return;
    const m = inv.multiply(el.getScreenCTM());
    for (const [px, py] of [[bb.x, bb.y], [bb.x + bb.width, bb.y + bb.height], [bb.x, bb.y + bb.height], [bb.x + bb.width, bb.y]]) {
      const p = svg.createSVGPoint(); p.x = px; p.y = py; const q = p.matrixTransform(m);
      x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
    }
  });
  return { x0, y0, x1, y1 };
}

/* ---------------- screens ---------------- */
let Q = [], cur = null, done = 0, total = 0, zoom = false, answered = null, vacSess = false, counted = new Set();
function home() {
  $('#htitle').textContent = 'Neuro Quiz'; $('#hprog').textContent = ''; $('#hbtn').hidden = true;
  checkVacation();
  const off = offReason(today()), vac = inVacToday(), vacOff = !!off && vacDay(today());
  const { T, open } = tierStats(), due = off ? 0 : dueCards().length, nl = off ? 0 : Math.min(newLeft(), newCards(newLeft()).length);
  const h = S.hist[today()] || { r: 0, ok: 0 };
  let top;
  if (vac) {
    const left = Math.max(0, S.vac.cap - vacDone()), pick = left ? vacPick(left).length : 0;
    top = `<div class="card" style="background:#fff8e1;border:1px solid #f3dc9c"><b>🏖 Vacation mode — until ${fmt(S.vac.end)}</b>
      <div class="muted" style="margin-top:4px">No new cards. ${S.vac.cap} cards a weekday, chosen as the ones you'd lose most by ${fmt(retDay())}. Skipping a day costs nothing — it doesn't pile up.</div>
      ${pick ? `<button class="btn" id="vgo" style="background:#ef8f00">Today's ${pick} card${pick === 1 ? '' : 's'}<br><small style="font-weight:400">about ${Math.max(2, Math.round(pick * 0.5))} minutes · ${vacDone()} done today</small></button>`
        : `<button class="btn" disabled style="opacity:1;background:#2e7d32">Done for today ✓<br><small style="font-weight:400">${vacDone()} done today. Enjoy the vacation.</small></button>`}
      <button class="btn alt" id="vend" style="font-size:14px;padding:10px">I'm back — end vacation now<br><small style="font-weight:400">what waited is spread over your next 5 study days</small></button></div>`;
  }
  app.innerHTML = (vac ? top : `
  <div class="card"><div class="row">
    <div class="stat"><div class="big">${due}</div><small>reviews due</small></div>
    <div class="stat"><div class="big">${nl}</div><small>new today</small></div>
    <div class="stat"><div class="big">${h.r}</div><small>answered today</small></div></div>
    <button class="btn" id="go" ${due + nl ? '' : 'disabled'}>${off ? 'Day off — ' + off + (vacOff ? ' (vacation)' : '') : due + nl ? 'Start session' : 'All done for today'}</button>
    ${vacOff ? '' : `<button class="btn alt" id="ovd" style="font-size:14px;padding:10px">${off ? 'Study today after all — make today a working day' : `Make today a day off<br><small style="font-weight:400">${dueCards().length} reviews move to ${fmt(nextWork(today() + 1))} · everything after slides one study day</small>`}</button>`}</div>
  ${rampOn() ? `<div class="card" style="background:#fff8e1;border:1px solid #f3dc9c"><b>Back from vacation</b><div class="muted" style="margin-top:4px">The ${S.vac.pile} cards that waited are spread until ${fmt(S.vac.rampEnd)}; new cards at half pace (${goalToday()} a day) until then.</div></div>` : ''}`) + `
  <div class="card"><b>Next holidays</b> <span class="muted">— weekends are always off; religious dates are expected dates</span>
    <div class="muted" style="margin-top:6px;line-height:1.6">${upcomingHolidays(4).join('<br>')}</div></div>
  <div class="card"><b>Tiers</b> <span class="muted">— a tier opens once every card of the tier before has been seen</span>
    ${(() => { const F = tierForecast(); return [1, 2, 3].map(t => `<div style="margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span><b>Tier ${t}</b> ${t > open ? '🔒' : ''}</span><span class="muted">${T[t].seen} / ${T[t].n} seen · ${F.known[t]} known</span></div>
      <div class="bar" style="position:relative"><i style="width:${100 * T[t].seen / T[t].n}%;background:#b2dfdb"></i><i style="position:absolute;left:0;top:0;width:${100 * F.known[t] / T[t].n}%"></i></div>
      <div class="muted">${T[t].seen === T[t].n ? 'All cards seen ✓' : `At ${S.goal} new a study day: all seen around <b>${fmt(F.done[t])}</b>`}</div></div>`).join('') })()}
    <div class="muted" style="margin-top:8px">Dark = known (next review 3+ weeks away) · light = seen. Dates skip weekends, holidays, days off and vacation.</div></div>
  <div class="card"><b>New cards per day</b><div class="seg">${[15, 30, 40, 50].map(g => `<button data-g="${g}" class="${S.goal === g ? 'on' : ''}">${g}</button>`).join('')}</div>
    <div class="muted" style="margin-top:6px">Each session = today's new cards + every review that is due.</div>
    <details style="margin-top:14px"><summary style="font-weight:700">🏖 Vacation mode${S.vac ? (S.vac.ramped ? ' · back, spreading the pile' : ` · ${fmt(S.vac.start)} → ${fmt(S.vac.end)}`) : ''}</summary>
      <div class="muted" style="margin:6px 0">For a long break: weekdays become light days (no new cards, a small set picked by how much you'd lose by the time you're back); weekends and holidays stay off. When it ends, what waited is spread over 5 study days.</div>
      ${S.vac && S.vac.ramped ? '' : `<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:6px"><label>From <input type="date" id="vs" value="${S.vac ? isoOfDay(S.vac.start) : ''}"></label>
        <label>To (last day) <input type="date" id="ve" value="${S.vac ? isoOfDay(S.vac.end) : ''}"></label></div>
      <div style="margin-top:8px">Cards per vacation weekday</div><div class="seg" id="vcap">${CAPOPTS.map(n => `<button data-c="${n}" class="${n === (S.vac ? S.vac.cap : 10) ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="muted" id="vinfo" style="margin-top:6px"></div>
      <div class="two"><button class="btn" id="vsave">${S.vac ? 'Update' : 'Set vacation'}</button>${S.vac ? '<button class="btn alt" id="vdel">Cancel it</button>' : ''}</div>`}
    </details></div>
  <div class="card"><b>Backup</b><div class="muted">Progress is stored only on this phone. Export now and then.</div>
    <div class="two"><button class="btn alt" id="exp">Export</button><button class="btn alt" id="imp">Import</button></div>
    <input type="file" id="file" accept=".json,application/json" hidden>
    <button class="btn alt" id="rst" style="margin-top:14px;color:#c62828">Reset all progress</button>
    <div class="muted" style="margin-top:8px">${CARDS.length} cards · ${FIGS.length} figures · v${VERSION}</div></div>`;
  if ($('#go')) $('#go').onclick = () => start();
  if ($('#vgo')) $('#vgo').onclick = () => start(true);
  if ($('#vend')) $('#vend').onclick = () => { if (!confirm('End the vacation now? Today becomes a normal study day, and what waited is spread over 5 study days starting today.')) return;
    S.vac.end = today() - 1; if (S.vac.end < S.vac.start) S.vac.start = S.vac.end; save(); home(); };
  if ($('#vsave')) {
    let cap = S.vac ? S.vac.cap : 10;
    const vinfo = () => { const a = $('#vs').value, b = $('#ve').value; if (!a || !b || b < a) return $('#vinfo').textContent = '';
      const n = vacWeekdays(dayOfIso(a), dayOfIso(b)); $('#vinfo').textContent = `${n} weekday${n === 1 ? '' : 's'} · ~${n * cap} cards in all`; };
    $('#vs').onchange = $('#ve').onchange = vinfo; vinfo();
    app.querySelectorAll('#vcap button').forEach(b => b.onclick = () => { cap = +b.dataset.c; app.querySelectorAll('#vcap button').forEach(x => x.classList.toggle('on', x === b)); vinfo(); });
    $('#vsave').onclick = () => { const a = $('#vs').value, b = $('#ve').value;
      if (!a || !b || b < a) return alert('Pick the first and last day of the vacation.');
      const s = dayOfIso(a), e = dayOfIso(b); if (e < today()) return alert('That vacation is already over.');
      S.vac = { start: s, end: e, cap }; save(); home(); };
    if ($('#vdel')) $('#vdel').onclick = () => { if (confirm('Cancel the vacation? Cards will be due as normal.')) { S.vac = null; save(); home(); } };
  }
  if ($('#ovd')) $('#ovd').onclick = e => { const d = today(), b = e.currentTarget;
    if (off) makeWork(d);
    else if (!b.dataset.sure) { b.dataset.sure = 1; b.style.background = '#fff3e0'; b.innerHTML = 'Tap again to confirm the day off'; return; }
    else makeOff(d);
    home(); };
  app.querySelectorAll('.seg button').forEach(b => b.onclick = () => { S.goal = +b.dataset.g; save(); home(); });
  $('#exp').onclick = () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(S)], { type: 'application/json' }));
    a.download = `neuroquiz-backup-${new Date().toISOString().slice(0, 10)}.json`; a.click();
  };
  $('#imp').onclick = () => $('#file').click();
  $('#file').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => { try { const o = JSON.parse(t); if (!o.cards) throw 0; if (!confirm('Replace progress on this phone with the backup?')) return;
      localStorage.setItem(KEY, t); location.reload(); } catch (err) { alert('Not a Neuro Quiz backup file.'); } });
  };
  $('#rst').onclick = () => { if (confirm('Erase ALL progress on this phone?') && confirm('Really? This cannot be undone.')) { localStorage.removeItem(KEY); location.reload(); } };
}
function start(vacation) {
  vacSess = !!vacation; counted = new Set();
  if (vacSess) { Q = vacPick(Math.max(0, S.vac.cap - vacDone())); shuffle(Q); done = 0; total = Q.length; return next(); }
  const due = dueCards(); shuffle(due);
  const nw = newCards(newLeft());
  Q = [...interleave(due, nw)]; done = 0; total = Q.length; next();
}
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } }
function* interleave(rev, nw) { let i = 0, j = 0; while (i < rev.length || j < nw.length) { if (i < rev.length) yield rev[i++]; if (i < rev.length) yield rev[i++]; if (j < nw.length) yield nw[j++]; } }
function next() {
  if (!Q.length) return finish();
  cur = Q.shift(); answered = null; zoom = false;
  $('#hbtn').hidden = false; $('#hbtn').onclick = () => { if (confirm('End the session? Answers so far are saved.')) home(); };
  $('#hprog').textContent = `${done} / ${total}`;
  const F = FIGS[cur.f], isNew = !st(cur.id);
  $('#htitle').textContent = `Tier ${cur.t} · ${F.sec}`;
  app.innerHTML = `<div class="meta">${isNew ? '<b style="color:#00897b">NEW</b> · ' : ''}${esc(F.sub)}</div>
    <div id="fig"></div>
    <input id="ans" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Name the highlighted structure">
    <div class="two"><button class="btn alt" id="idk">Don't know</button><button class="btn" id="chk">Check</button></div>
    <div id="out"></div>`;
  drawFig(cur, null, zoom);
  $('#fig').onclick = () => { zoom = !zoom; drawFig(cur, answered, zoom); };
  $('#ans').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); answered ? $('#nx').click() : submit(); } };
  $('#chk').onclick = () => submit(false); $('#idk').onclick = () => { $('#ans').value = ''; submit(true); };
  setTimeout(() => $('#ans').focus(), 50);
}
function submit(gaveUp) {
  if (answered) return;
  const r = gaveUp ? 'bad' : check($('#ans').value, cur.a);
  answered = r; $('#ans').disabled = true; $('#chk').parentNode.remove();
  const F = FIGS[cur.f];
  const msg = { ok: 'Correct', almost: 'Almost — accept it?', bad: gaveUp ? 'Answer' : 'Wrong' }[r];
  $('#out').innerHTML = `<div class="fb ${r}">${msg}<b>${esc(cur.a)}</b><div class="muted" style="margin-top:4px">${esc(F.title)} · Haines p.${F.page}</div></div>
    <div class="two">${r === 'ok' ? '<button class="btn alt" id="ovr">Mark wrong</button><button class="btn" id="nx">Next</button>'
      : r === 'almost' ? '<button class="btn warn" id="ovr">No, wrong</button><button class="btn" id="nx">Yes, accept</button>'
      : '<button class="btn alt" id="ovr">I was right</button><button class="btn" id="nx">Next</button>'}</div>
    <button class="btn alt" id="all">Show all labels</button>`;
  let right = r !== 'bad';
  $('#ovr').onclick = () => { right = r === 'bad'; finishCard(right); };
  $('#nx').onclick = () => finishCard(right);
  $('#all').onclick = () => { const b = $('#fig'); b.dataset.all = b.dataset.all === '1' ? '0' : '1'; drawFig(cur, answered === 'bad' ? 'bad' : 'ok', zoom); };
  drawFig(cur, r === 'bad' ? 'bad' : 'ok', zoom);
  $('#nx').focus();
}
function finishCard(right) {
  if (vacSess && !counted.has(cur.id)) { counted.add(cur.id); S.vacLog[today()] = vacDone() + 1; }   // retries of a miss don't count toward the cap
  grade(cur, right);
  if (right) done++; else Q.splice(Math.min(5, Q.length), 0, cur);   // missed cards come back a few cards later
  next();
}
function finish() {
  $('#hbtn').hidden = true; $('#hprog').textContent = '';
  const h = S.hist[today()] || { r: 0, ok: 0 };
  vacSess = false;
  app.innerHTML = `<div class="card"><div class="big">Done</div><p>${h.r} answers today, ${h.r ? Math.round(100 * h.ok / h.r) : 0}% right first time or after retry.</p>
    <button class="btn" id="hm">Home</button></div>`;
  $('#hm').onclick = home;
}
const esc = s => s.replace(/[&<>"]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
home();
