"use strict";
/* Everything is kept in this browser (localStorage "fit"). There is no server and no network request. */
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"], KEY = "fit";
const BLANK = { v: 1, setup: null, days: {}, workouts: [], mine: {}, imported: null, week: null, done: {}, feel: {}, lifts: {}, food: [], targets: {}, showWeight: false, example: false };
let S = load(), open = null, night = 28;
function load() { try { return { ...structuredClone(BLANK), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { return structuredClone(BLANK); } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { toast("Couldn't save. This browser may be in private mode or out of space."); return false; } }

/* ---------- helpers ---------- */
const $ = q => document.querySelector(q), ok = x => typeof x === "number" && isFinite(x);
const n = x => ok(x) ? Math.round(x).toLocaleString("en-AU") : "–", hm = m => { m = Math.round(m); return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`; };
const D = iso => new Date(iso + "T00:00:00Z"), shift = (iso, d) => { const x = D(iso); x.setUTCDate(x.getUTCDate() + d); return x.toISOString().slice(0, 10); };
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const wd = iso => (D(iso).getUTCDay() + 6) % 7, monday = iso => shift(iso, -wd(iso)), nice = iso => D(iso).toLocaleDateString("en-AU", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" });
const quant = (a, q) => { const s = [...a].sort((x, y) => x - y), i = (s.length - 1) * q, f = Math.floor(i); return s[f] + (s[Math.ceil(i)] - s[f]) * (i - f); };
const mean = a => a.reduce((x, y) => x + y, 0) / a.length, last = (k, end = today()) => Array.from({ length: k }, (_, i) => shift(end, i - k + 1));
// What she typed always beats what the watch recorded.
const day = d => ({ ...S.days[d], ...S.mine[d] }), series = (key, dates) => dates.map(d => { const v = day(d)[key]; return ok(v) ? v : null; });
const SVG = new Set(["svg", "g", "rect", "path", "circle", "line"]);
function el(tag, attrs, ...kids) {   // text nodes only, so typed names can never run as code
  const e = SVG.has(tag) ? document.createElementNS("http://www.w3.org/2000/svg", tag) : document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) { if (v == null || (v === false && !k.startsWith("aria-"))) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (k === "value") e.value = v; else e.setAttribute(k, v === true && !k.startsWith("aria-") ? "" : v); }
  e.append(...kids.flat(9).filter(x => x != null && x !== false && x !== "")); return e;
}
const p = (...k) => el("p", null, ...k), small = (...k) => el("p", { class: "small" }, ...k), btn = (t, fn, a) => el("button", { type: "button", onclick: fn, ...a }, t);
const card = (title, ...k) => el("section", { class: "card stack" }, title && el("h2", null, title), ...k), set = fn => { fn(); save(); render(); };
const link = (url, text) => el("a", { href: url, target: "_blank", rel: "noreferrer" }, text);
function toast(msg, label, fn) { const t = $("#toast"); t.replaceChildren(msg, ...(label ? [btn(label, () => { t.hidden = true; fn(); })] : [])); t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, label ? 7000 : 4500); }
const seg = (opts, value, fn, name) => el("div", { class: "seg", role: "group", "aria-label": name }, opts.map(([v, t]) => btn(t, () => fn(v), { "aria-pressed": v === value })));
const choose = (label, opts, value, fn) => el("fieldset", null, el("legend", null, label), seg(opts, value, fn));
const icon = (...kids) => el("svg", { class: "icon", viewBox: "0 0 24 24", "aria-hidden": "true" }, kids.map(([d, fill]) => el("path", { d, class: fill ? "in" : null })));
const parts = m => [String(Math.floor(m / 60)), el("small", null, "h"), String(Math.round(m) % 60).padStart(2, "0"), el("small", null, "m")];

/* ---------- charts ---------- */
// Tap or drag across a chart to read any day. The reading sits under it.
function chart(dates, vals, { line, goal, band, h = 60, show = n, say, label }) {
  const W = 300, k = vals.length, step = W / k, real = vals.filter(ok); if (!real.length) return null;
  const top = Math.max(...real, goal || 0, band ? band[1] : 0), bot = line ? Math.min(...real, band ? band[0] : 1e9) : 0, y = v => h - 2 - (v - bot) / ((top - bot) || 1) * (h - 6);
  const svg = el("svg", { class: "chart", viewBox: `0 0 ${W} ${h}`, role: "img", "aria-label": label }), bits = [];
  if (band) svg.append(el("rect", { class: "band", x: 0, width: W, y: y(band[1]), height: Math.max(2, y(band[0]) - y(band[1])), rx: 3 }));
  if (line) { let d = "", pen = false; vals.forEach((v, i) => { if (ok(v)) { d += `${pen ? "L" : "M"}${(i + .5) * step} ${y(v)}`; pen = true; } }); svg.append(el("path", { class: "ln", d })); vals.forEach((v, i) => bits.push(ok(v) ? el("circle", { class: "dot", cx: (i + .5) * step, cy: y(v), r: i === vals.findLastIndex(ok) ? 4 : k > 40 ? 0 : 1.6 }) : null)); }
  else vals.forEach((v, i) => bits.push(el("rect", { class: ok(v) ? (goal && v < goal ? "dim" : "bar") : "none", x: i * step + step * .1, width: step * .8, y: ok(v) ? Math.min(y(v), h - 3) : h - 2, height: ok(v) ? Math.max(3, h - y(v)) : 2, rx: Math.min(3, step * .3) })));
  svg.append(...bits.filter(Boolean)); if (goal) svg.append(el("line", { class: "goal", x1: 0, x2: W, y1: y(goal), y2: y(goal) }));
  if (!say) return svg;
  const out = small(say), pick = e => { const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(k - 1, Math.floor((e.clientX - r.left) / r.width * k))); bits.forEach((b, j) => b?.classList.toggle("on", i === j)); out.textContent = `${dates[i].length === 10 ? nice(dates[i]) : dates[i]}: ${ok(vals[i]) ? show(vals[i]) : "nothing recorded"}`; };
  svg.addEventListener("pointerdown", pick); svg.addEventListener("pointermove", e => { if (e.buttons || e.pointerType === "mouse") pick(e); });
  return el("div", null, svg, out);
}

/* ---------- plan ---------- */
const RUN = /^(Running|TrackRunning)$/, GYM = /Strength|CrossTraining|HighIntensity/, KIND = {
  run: ["Easy run", "Run", RUN], long: ["Long run", "Run", RUN], a: ["Strength A", "Lift", GYM], b: ["Strength B", "Lift", GYM], walk: ["Walk", "Walk", /Walking|Hiking/],
  flow: ["Yoga or Pilates", "Yoga", /Yoga|Pilates|MindAndBody|Flexibility/], other: ["Class or sport", "Class", /./], rest: ["Rest day", "Rest", null] };
const START = { fit: { 2: "a run", 3: "a run b", 4: "a run b walk", 5: "a run b walk run", 6: "a run flow b walk run" }, strong: { 2: "a b", 3: "a b a", 4: "a b walk a", 5: "a walk b run a", 6: "a walk b flow a run" }, run: { 2: "run long", 3: "run a long", 4: "run a run long", 5: "run a run b long", 6: "run a run b flow long" } };
const SLOT = { 2: [1, 5], 3: [0, 2, 5], 4: [0, 2, 4, 5], 5: [0, 1, 3, 4, 6], 6: [0, 1, 2, 3, 4, 6] };
const starter = q => { const w = Array(7).fill("rest"); START[q.goal][q.days].split(" ").forEach((k, i) => w[SLOT[q.days][i]] = k); return w; };
const LIFTS = {
  gym: { a: [["Goblet squat", "3 × 8–12"], ["Dumbbell bench press", "3 × 8–12"], ["Seated cable row", "3 × 8–12"], ["Romanian deadlift", "3 × 8–12", "Push your hips back, flat back."], ["Plank", "3 × 30–45 s", null, 1]],
    b: [["Leg press", "3 × 10–12"], ["Lat pulldown", "3 × 8–12"], ["Dumbbell shoulder press", "3 × 8–12"], ["Hip thrust", "3 × 8–12", "Pause for 1 second at the top."], ["Dead bug", "3 × 8 each side", "Lower back flat to the floor.", 1]] },
  home: { a: [["Squat", "3 × 10–15", "Hold a backpack to make it harder."], ["Push-up", "3 × 6–12", "Hands on a bench or wall to make it easier.", 1], ["Backpack row", "3 × 10–12 each side"], ["Glute bridge", "3 × 12–15", "Pause for 1 second at the top.", 1], ["Plank", "3 × 30–45 s", null, 1]],
    b: [["Reverse lunge", "3 × 8–10 each leg", "Hold a chair if you need balance."], ["Backpack shoulder press", "3 × 8–12"], ["Backpack deadlift", "3 × 10–12", "Push your hips back, flat back."], ["Side plank", "3 × 20–30 s each side", null, 1], ["Dead bug", "3 × 8 each side", "Lower back flat to the floor.", 1]] } };
const PL = "https://open.spotify.com/playlist/", MUSIC = { run: ["The Easy Run, by Runna", "4lwg1FaEJ0243HYjEnplvQ"], long: ["The Long Run, by Runna", "75VuUeDoJxY4MzEocqeSqR"], a: ["Beast Mode Hip-Hop", "37i9dQZF1DX9oh43oAzkyx"], b: ["Beast Mode Hip-Hop", "37i9dQZF1DX9oh43oAzkyx"] };
const did = d => S.workouts.filter(w => w.date === d), matches = (k, w) => KIND[k][2]?.test(w.type);
const isDone = (d, k) => k !== "rest" && (S.done[d] || did(d).some(w => matches(k, w)));

function runSize(kind) {   // from the last 28 days only, and never more than 10% past the longest recent run
  const from = shift(today(), -28), kms = S.workouts.filter(w => RUN.test(w.type) && w.date >= from && w.km >= 1).map(w => w.km); if (kms.length < 2) return null;
  const top = Math.max(...kms), half = x => Math.max(1, Math.floor(x * 2) / 2); return kind === "long" ? half(top * 1.1) : half(Math.min(quant(kms, .5), top));
}
function workout(kind, ease) {
  const where = S.setup.place, km = /run|long/.test(kind) && runSize(kind);
  if (kind === "a" || kind === "b") return [p(ease ? "Do 2 sets of each instead of 3." : "Pick a weight where you could do 2 more reps at the end of each set. When every set hits the top number, go up a little."), el("ul", { class: "list" }, LIFTS[where][kind].map(([name, sets, tip, noKg]) => el("li", null, el("div", null, el("b", null, name), el("p", { class: "mute" }, ease ? sets.replace("3 ×", "2 ×") : sets), tip && small(tip)),
    !noKg && el("input", { class: "kg", inputmode: "decimal", placeholder: "kg", "aria-label": `${name}, weight in kg`, value: S.lifts[name] ?? "", onchange: e => { const v = parseFloat(e.target.value); if (v > 0 && v < 500) S.lifts[name] = v; else { delete S.lifts[name]; e.target.value = ""; } save(); } }))))];
  if (kind === "run" || kind === "long") return el("dl", { class: "steps" }, [["Start", "Walk for 5 minutes, then start slower than feels natural."],
    ["Main part", km ? `About ${ease ? Math.max(1, Math.round(km * .7 * 2) / 2) : km} km, at a pace where you can talk in full sentences. Walk breaks are fine.` : kind === "long" ? "30 minutes: jog 1 minute, walk 2 minutes. Jog for longer when that feels easy." : "20 minutes: jog 1 minute, walk 2 minutes. Jog for longer when that feels easy."], ["Finish", "Walk for 5 minutes."]].map(([a, b]) => [el("dt", null, a), el("dd", null, b)]));
  return p({ walk: "30–45 minutes at a comfortable pace.", flow: "20–45 minutes. Move gently and don't push into pain.", other: ease ? "Go, but take it easier than usual." : "Enjoy it. Leave a little in the tank.", rest: "No training needed. A walk is fine if you feel like moving." }[kind]);
}
function usual(key, days = 60) { const v = series(key, last(days, shift(today(), -1))).filter(ok); return v.length >= 14 ? [quant(v, .1), quant(v, .9), quant(v, .5)] : null; }
function advice() {   // the same simple rules every day, all shown on screen
  const t = day(today()), out = [], rhr = usual("rhr", 28), hrv = usual("hrv"), slept = ok(t.sleep) && t.sleep + (t.nap || 0);
  if (S.feel[today()] === "flat") out.push([1, "You said you feel flat."]);
  if (slept) { if (slept < 300) out.push([2, `You slept ${hm(slept)}.`]); else if (slept < 390) out.push([1, `You slept ${hm(slept)}.`]); }
  if (rhr && ok(t.rhr) && t.rhr - rhr[2] >= 5) out.push([t.rhr - rhr[2] >= 8 ? 2 : 1, `Resting heart rate is ${n(t.rhr - rhr[2])} above your usual.`]);
  if (hrv && ok(t.hrv) && t.hrv < hrv[0]) out.push([1, "HRV is below your usual range."]);
  return { sick: S.feel[today()] === "sick", ease: out.reduce((s, x) => s + x[0], 0) >= 2, why: out.map(x => x[1]), known: slept || ok(t.rhr) || ok(t.hrv) };
}
function week() {
  const t = today(), m = monday(t), sel = open && monday(open) === m ? open : t, k = S.week[wd(sel)], a = advice(), now = sel === t, done = isDone(sel, k), acts = did(sel), skip = now && a.sick && k !== "rest";
  return el("section", { class: "card stack" }, el("div", { class: "strip" }, S.week.map((key, i) => { const d = shift(m, i), fin = isDone(d, key); return btn([el("span", null, DAYS[i]), el("i", { class: `pip${key === "rest" ? " rest" : ""}${fin ? " on" : ""}` }, fin ? "✓" : ""), el("span", null, KIND[key][1])], () => { open = d; render(); }, { "aria-pressed": d === sel, class: d === t ? "now" : null, "aria-label": `${nice(d)}, ${KIND[key][0]}${fin ? ", done" : ""}` }); })),
    el("div", { class: "between" }, el("h2", null, KIND[k][0]), el("span", { class: "mute" }, now ? "Today" : nice(sel))),
    acts.map(w => p(`${label(w.type)}: ${detail(w)}`)),
    skip ? p("Skip it today and rest. If you're unwell, in pain or it isn't settling, see a health professional.") : done ? !acts.length && p("Done.") : sel < t ? !acts.length && p(k === "rest" ? "Rest day." : "Not recorded. No need to make it up.")
      : [now && a.ease && k !== "rest" && el("div", { class: "note" }, `Take it easier today. ${a.why.join(" ")}`), workout(k, now && a.ease), MUSIC[k] && small("Music: ", link(PL + MUSIC[k][1], MUSIC[k][0]), " on Spotify")],
    sel <= t && k !== "rest" && !skip && !acts.some(w => matches(k, w)) && btn(S.done[sel] ? "✓ Done" : "Mark as done", () => set(() => S.done[sel] ? delete S.done[sel] : S.done[sel] = 1), { class: S.done[sel] ? "wideb" : "main wideb" }),
    now && choose("How do you feel?", [["good", "Good"], ["flat", "Flat"], ["sick", "Sore or sick"]], S.feel[t], v => set(() => S.feel[t] === v ? delete S.feel[t] : S.feel[t] = v)));
}
const label = t => ({ Running: "Run", Walking: "Walk", TraditionalStrengthTraining: "Strength", FunctionalStrengthTraining: "Strength", HighIntensityIntervalTraining: "HIIT", MindAndBody: "Mind and body" })[t] || t.replace(/([a-z])([A-Z])/g, (_, a, b) => `${a} ${b.toLowerCase()}`);
const detail = w => [w.km && `${w.km.toFixed(1)} km`, `${n(w.min)} min`, w.hr && `${n(w.hr)} bpm`].filter(Boolean).join(" · ");

/* ---------- screens ---------- */
function newest(key) { const t = today(); for (let i = 0; i < 14; i++) { const d = shift(t, -i), v = day(d)[key]; if (ok(v)) return [d, v]; } return [null, null]; }
function tile(name, cls, key, unit, opt, go) {
  const [d, v] = newest(key), dates = last(21), u = opt.line && usual(key), old = d && d !== today();
  return btn([el("h3", null, name), ok(v) ? el("span", { class: "big" }, key === "sleep" ? parts(v) : [opt.dp ? v.toFixed(1) : n(v), el("small", null, unit)]) : el("span", { class: "mute" }, "No data yet"),
    ok(v) && small(old ? (d === shift(today(), -1) ? "Yesterday" : nice(d)) : key === "sleep" && day(d).nap ? `Plus a ${hm(day(d).nap)} nap` : u ? (v < u[0] ? "Below your usual" : v > u[1] ? "Above your usual" : "In your usual range") : opt.sub || (key === "sleep" ? "Last night" : "Today")),
    chart(dates, series(key, dates), { ...opt, band: u, h: 54, label: `${name}, last 21 days` })], () => location.hash = go, { class: `tile half ${cls}` });
}
function todayScreen() {
  const t = today(), k = S.week[wd(t)], a = advice(), done = isDone(t, k);
  const title = a.sick && k !== "rest" ? "Rest up today" : done ? "Today's training is done" : k === "rest" ? "Rest day" : `${a.ease ? "Easier " + KIND[k][0].replace(/^[A-Z]/, c => c.toLowerCase()) : KIND[k][0]} today`;
  return [example(), el("div", { class: "stack hero" }, el("p", { class: "mute" }, D(t).toLocaleDateString("en-AU", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" })), el("h1", null, title), !S.imported && !S.example && p("Add your Apple Watch data to see your sleep, heart and training here.")),
    !S.imported && !S.example && importCard(), rings(), week(), !a.known && quickSleep(),
    tile("Sleep", "sleep", "sleep", "", { goal: 420 }, "sleep"), tile("Steps", "train", "steps", "", { sub: "At last import" }, "train"),
    tile("HRV", "heart", "hrv", "ms", { line: 1 }, "sleep"), tile("Resting heart rate", "heart", "rhr", "bpm", { line: 1 }, "sleep"), S.setup.food && foodCard(true), S.showWeight && weightCard(),
    S.imported && small(`Apple Health data is up to ${nice(S.imported)}. `, el("a", { href: "#you" }, "Update it"))];
}
function rings() {   // training done against the plan, and sleep against 7 hours
  const m = monday(today()), plan = S.week.filter(k => k !== "rest").length, done = S.week.filter((k, i) => isDone(shift(m, i), k)).length, t = day(today()), slept = ok(t.sleep) ? t.sleep + (t.nap || 0) : null; if (!plan) return null;
  const ring = (cls, rad, share) => { const c = 2 * Math.PI * rad; return el("g", { class: cls }, el("circle", { class: "track", cx: 64, cy: 64, r: rad }), share > 0 && el("circle", { cx: 64, cy: 64, r: rad, "stroke-dasharray": `${c * Math.min(1, share)} ${c}` })); };
  return el("section", { class: "card rings" }, el("svg", { viewBox: "0 0 128 128", "aria-hidden": "true" }, ring("train", 55, done / plan), ring("sleep", 37, (slept || 0) / 420)),
    el("dl", null, el("div", { class: "train" }, el("dt", null, "Training this week"), el("dd", null, `${done} `, el("span", null, `of ${plan} done`))), el("div", { class: "sleep" }, el("dt", null, slept && t.nap ? "Sleep, with nap" : "Sleep"), el("dd", null, slept ? hm(slept) : "–", " ", el("span", null, slept ? "of 7h" : "not recorded")))));
}
function quickSleep() { const bed = el("input", { type: "time", value: "22:30" }), up = el("input", { type: "time", value: "06:30" }); return card("Last night's sleep", el("div", { class: "fields" }, el("label", null, "Fell asleep", bed), el("label", null, "Woke up", up), btn("Save", () => { if (!bed.value || !up.value) return toast("Add both times."); const m = v => { const [h, x] = v.split(":"); return h * 60 + +x; }, len = (m(up.value) - m(bed.value) + 1440) % 1440; if (len < 60 || len > 960) return toast("Those times don't look right. Check them and try again."); set(() => S.mine[today()] = { ...S.mine[today()], sleep: len, bed: bed.value, wake: up.value }); }))); }
function trainScreen() {
  const m = monday(today()), weeks = Array.from({ length: 12 }, (_, i) => shift(m, (i - 11) * 7)), of = w => S.workouts.filter(x => x.date >= w && x.date < shift(w, 7)), mins = weeks.map(w => of(w).reduce((s, x) => s + x.min, 0)), km = weeks.map(w => of(w).filter(x => RUN.test(x.type)).reduce((s, x) => s + (x.km || 0), 0));
  const names = weeks.map(w => `Week of ${D(w).toLocaleDateString("en-AU", { timeZone: "UTC", day: "numeric", month: "short" })}`), steps = last(28), sv = series("steps", steps), recent = [...S.workouts].reverse().slice(0, 12);
  return [example(), el("h1", null, "Training"), week(),
    S.workouts.length > 0 && el("section", { class: "card stack train" }, el("h2", null, "Active minutes a week"), chart(names, mins, { h: 90, show: v => `${n(v)} min`, say: `This week so far: ${n(mins.at(-1))} min. Tap a bar for any week.`, label: "Workout minutes each week for 12 weeks" })),
    km.some(x => x > 0) && el("section", { class: "card stack train" }, el("h2", null, "Running each week"), chart(names, km, { h: 90, show: v => `${v.toFixed(1)} km`, say: `This week so far: ${km.at(-1).toFixed(1)} km`, label: "Running distance each week for 12 weeks" })),
    sv.some(ok) && el("section", { class: "card stack train" }, el("h2", null, "Steps"), chart(steps, sv, { h: 90, show: v => `${n(v)} steps`, say: `Average ${n(mean(sv.filter(ok)))} a day over 4 weeks`, label: "Steps each day for 28 days" })),
    card("Recent workouts", recent.length ? el("ul", { class: "list" }, recent.map(w => el("li", null, el("div", null, el("b", null, label(w.type)), small(nice(w.date))), el("span", { class: "v" }, detail(w))))) : p("Workouts from your watch will show here.")),
    card("Your week", S.week.map((k, i) => el("label", { class: "pick" }, DAYS[i], el("select", { onchange: e => set(() => S.week[i] = e.target.value) }, Object.entries(KIND).map(([v, x]) => el("option", { value: v, selected: v === k }, x[0]))))))];
}
function sleepScreen() {
  const dates = last(night), v = series("sleep", dates), got = v.filter(ok), beds = dates.map(d => day(d).bed).filter(Boolean).map(b => { const [h, m] = b.split(":"); return (h * 60 + +m + 360) % 1440; }), r = newest("sleep")[0], t = r && day(r);
  const line = (name, key, unit, say) => { const s = series(key, dates), u = usual(key); return s.some(ok) && el("section", { class: "card stack heart" }, el("h2", null, name), chart(dates, s, { line: 1, band: u, h: 90, show: x => `${n(x)} ${unit}`, say: u ? `Shaded: your usual range, ${n(u[0])}–${n(u[1])} ${unit}` : "Your usual range shows after 2 weeks of data.", label: `${name} for ${night} days` }), small(say)); };
  if (!got.length) return [el("h1", null, "Sleep"), card(null, p("Nothing recorded yet. Wear your watch to bed, then update your data."), el("a", { href: "#you" }, "Add your data")), quickSleep()];
  return [example(), el("h1", null, "Sleep"), seg([[14, "2 weeks"], [28, "4 weeks"], [91, "3 months"]], night, k => { night = k; render(); }, "How far back"),
    el("section", { class: "card stack sleep" }, el("h2", null, `You average ${hm(mean(got))} a night`), chart(dates, v, { goal: 420, h: 110, show: hm, say: "The line is 7 hours. Tap a bar for any night.", label: `Sleep for ${night} nights` }),
      p(`${got.filter(x => x >= 420).length} of ${got.length} nights were 7 hours or more.`, beds.length > 2 ? ` You're usually asleep around ${(m => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`)((quant(beds, .5) + 1080) % 1440)}.` : "")),
    el("section", { class: "card stack" }, el("h2", null, r === today() ? "Last night" : `Night to ${nice(r)}`), el("ul", { class: "list" }, [["Asleep", hm(t.sleep)], t.bed && ["Time", `${t.bed} to ${t.wake}`], t.nap && ["Nap", hm(t.nap)], ok(t.deep) && !S.mine[r]?.sleep && ["Deep", hm(t.deep)], ok(t.rem) && !S.mine[r]?.sleep && ["REM", hm(t.rem)]].filter(Boolean).map(([a, b]) => el("li", null, a, el("span", { class: "v" }, b)))), small("Watches estimate deep and REM roughly. Total sleep is the number to trust."),
      S.mine[r]?.sleep && btn("Undo my correction", () => set(() => { const { sleep, bed, wake, ...o } = S.mine[r]; S.mine[r] = o; }), { class: "link" })),
    el("details", null, el("summary", null, "Last night looks wrong"), quickSleep()),
    line("Resting heart rate", "rhr", "bpm", "It often rises with poor sleep, illness, heat, alcohol or hard training."), line("HRV", "hrv", "ms", "Apple takes a few short readings a day, so it jumps around. Look at the trend, not one day.")];
}
function foodCard(compact) {
  const t = today(), list = S.food.filter(f => f.date === t), sum = k => list.reduce((s, f) => s + (f[k] || 0), 0), g = S.targets;
  return el("section", { class: "card stack food" }, el("div", { class: "between" }, el("h2", null, compact ? "Food today" : "Today"), compact && el("a", { href: "#food" }, "Add")), el("div", { class: "row between" }, [["kcal", "kcal"], ["p", "g protein"]].map(([k, u]) => el("div", null, el("span", { class: "big" }, n(sum(k)), el("small", null, u)), g[k] ? small(`of about ${n(g[k])}`) : null))));
}
function foodScreen() {
  const f = {}, inp = (k, l, a) => el("label", null, l, f[k] = el("input", a)), num = { inputmode: "numeric" }, seen = new Set(), regs = [...S.food].reverse().filter(x => !seen.has(x.name.toLowerCase()) && seen.add(x.name.toLowerCase())).slice(0, 8);
  const put = x => { set(() => S.food.push({ id: Date.now() + Math.random(), date: today(), name: x.name, kcal: x.kcal, p: x.p })); toast(`Added ${x.name}.`); }, today_ = S.food.filter(x => x.date === today());
  const target = (k, l) => el("label", null, l, el("input", { inputmode: "numeric", value: S.targets[k] ?? "", placeholder: "Not set", onchange: e => { const v = Math.round(parseFloat(e.target.value)); set(() => v > 0 ? S.targets[k] = v : delete S.targets[k]); } }));
  return [example(), el("h1", null, "Food"), foodCard(), card("Add food", el("form", { class: "stack", onsubmit: e => { e.preventDefault(); const name = f.name.value.trim().slice(0, 80), kcal = parseFloat(f.kcal.value) || 0, pr = parseFloat(f.p.value) || 0; if (!name) return toast("Give it a name."); if (kcal < 0 || kcal > 6000 || pr < 0 || pr > 400) return toast("Check those numbers."); put({ name, kcal: Math.round(kcal), p: Math.round(pr) }); } }, inp("name", "What was it?", { maxlength: 80 }), el("div", { class: "fields" }, inp("kcal", "Calories", num), inp("p", "Protein, g", num)), el("button", { class: "main wideb" }, "Add"))),
    regs.length > 0 && card("Add again", el("div", { class: "row" }, regs.map(x => btn(x.name, () => put(x))))),
    today_.length > 0 && card("Logged today", el("ul", { class: "list" }, today_.map(x => el("li", null, el("div", null, el("b", null, x.name), small(`${n(x.kcal)} kcal · ${n(x.p)} g protein`)), btn("Remove", () => { set(() => S.food = S.food.filter(y => y.id !== x.id)); toast("Removed.", "Undo", () => set(() => S.food.push(x))); }))))),
    card("Targets", small("Optional. Leave them blank to just keep a log."), el("div", { class: "fields" }, target("kcal", "Calories a day"), target("p", "Protein a day, g")))];
}
function weightCard() { const w = el("input", { inputmode: "decimal" }), dates = last(91), v = series("kg", dates), now = v.findLast(ok); return el("section", { class: "card stack body" }, el("h2", null, "Weight"), ok(now) && el("span", { class: "big" }, now.toFixed(1), el("small", null, "kg")), chart(dates, v, { line: 1, h: 70, show: x => `${x.toFixed(1)} kg`, say: "Last 3 months. Day-to-day changes are mostly water.", label: "Weight for 3 months" }), el("div", { class: "fields" }, el("label", null, "Today, kg", w), btn("Save", () => { const x = parseFloat(w.value); if (!(x > 25 && x < 300)) return toast("Check that number."); set(() => S.mine[today()] = { ...S.mine[today()], kg: Math.round(x * 10) / 10 }); }))); }

/* ---------- Apple Health ---------- */
const WRONG = { "not-zip": "That file isn't an Apple Health export. Choose export.zip.", "no-xml": "That zip has no Health data in it. Choose the export.zip made by the Health app.", "not-health": "That file isn't an Apple Health export. Choose export.zip." };
function importCard() {
  const bar = el("progress", { max: 1, value: 0, hidden: true, "aria-label": "Reading your data" }), msg = small(""), file = el("input", { type: "file", accept: ".zip,.xml,application/zip,text/xml", "aria-label": "Choose export.zip", onchange: async () => {
    const f = file.files[0]; if (!f) return; file.disabled = true; bar.hidden = false; msg.textContent = "Reading. Keep this page open. A big file can take a few minutes.";
    try {
      const r = await readHealth(f, x => bar.value = x), got = Object.keys(r.days).sort(); if (!got.length && !r.workouts.length) throw new Error("empty");
      if (S.example) S = { ...structuredClone(BLANK), setup: S.setup, week: S.week, showWeight: S.showWeight };
      S.days = r.days; S.workouts = r.workouts; S.imported = [got.at(-1), r.workouts.at(-1)?.date].filter(Boolean).sort().at(-1);   // a full export replaces the last one; typed entries stay in S.mine
      navigator.storage?.persist?.(); if (save()) { location.hash = "today"; render(); toast(`Done. ${n(got.length)} days and ${n(r.workouts.length)} workouts added.`); }
    } catch (e) { console.error(e); bar.hidden = true; file.disabled = false; file.value = ""; msg.textContent = e.message === "empty" ? "There's nothing from the last year in that file." : WRONG[e.message] || (typeof DecompressionStream === "undefined" ? "This iPhone needs iOS 16.4 or later to read the file." : "That file couldn't be read. Try exporting it again."); }
  } });
  return card("Add your Apple Watch data", el("ol", { class: "how" }, ["Open the Health app on your iPhone.", "Tap your picture, top right, then Export All Health Data. It can take a few minutes.", "Choose Save to Files.", "Come back here and choose that file, export.zip."].map(x => el("li", null, x))), el("label", { class: "file" }, "Choose export.zip", file), bar, msg, small("Your data is read on this phone and stays here. It's never uploaded."));
}
function youScreen() {
  const back = el("input", { type: "file", accept: ".json,application/json", "aria-label": "Choose a backup file", onchange: async () => { try { const x = JSON.parse(await back.files[0].text()); if (x.v !== 1 || !x.setup || !START[x.setup.goal] || !Array.isArray(x.week) || x.week.length !== 7 || !x.week.every(k => KIND[k]) || !Array.isArray(x.food) || !Array.isArray(x.workouts)) throw 0; if (!confirm("Replace everything in the app with this backup?")) return; S = { ...structuredClone(BLANK), ...x }; save(); render(); toast("Backup restored."); } catch { toast("That isn't a backup from this app."); } } });
  const toggle = (l, v, fn) => btn([l, el("i")], () => set(() => fn(!v)), { class: "switch", role: "switch", "aria-checked": !!v });
  return [example(), el("h1", null, "You"), importCard(),
    card("Settings", toggle("Food log", S.setup.food, x => S.setup.food = x), toggle("Weight", S.showWeight, x => S.showWeight = x), choose("Strength training at", [["gym", "Gym"], ["home", "Home"]], S.setup.place, x => set(() => S.setup.place = x)), btn("Redo my plan", () => { setupDraft = { ...S.setup }; render(); })),
    card("Backup", small("Your data lives only on this phone, in this app. Save a backup now and then, and before you change phones."), el("div", { class: "row" }, btn("Save a backup", backup, { class: "main" }), el("label", { class: "file" }, "Restore", back)), small("The backup file holds your health data, so keep it private.")),
    card("How it works", p("Every number comes from your watch or from you. Your usual range is the middle 80% of your last 60 days."), p("It suggests an easier day when two warning signs line up, such as short sleep and a higher resting heart rate. It's a guide, not medical advice. Pain or illness always comes first."), small("Steps use whichever device counted the most, so they can be a little under Apple's total.")),
    btn("Delete everything", () => { if (confirm("Delete all your data from this app? This can't be undone.")) { localStorage.removeItem(KEY); S = load(); setupDraft = null; location.hash = ""; render(); } }, { class: "link" })];
}
async function backup() {
  const f = new File([JSON.stringify(S)], `fitness-backup-${today()}.json`, { type: "application/json" });
  if (navigator.canShare?.({ files: [f] }) && matchMedia("(pointer:coarse)").matches) { try { await navigator.share({ files: [f] }); } catch { /* closed the share sheet */ } return; }
  const a = el("a", { href: URL.createObjectURL(f), download: f.name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

/* ---------- first run ---------- */
let setupDraft = null;
function setupScreen() {
  const q = setupDraft ||= { goal: "fit", days: 3, place: "gym", food: false }, pick = k => v => { q[k] = v; render(); };
  const begin = ex => { S.setup = { ...q }; S.week = starter(q); setupDraft = null; if (ex) exampleData(); save(); location.hash = "today"; render(); scrollTo(0, 0); };
  const standalone = navigator.standalone || matchMedia("(display-mode:standalone)").matches, ios = /iPhone|iPad/.test(navigator.userAgent);
  return [el("div", { class: "stack" }, el("h1", null, S.setup ? "Redo your plan" : "Your fitness, in one place"), p("Sleep, heart, training and a weekly plan from your Apple Watch. Your data stays on this phone.")),
    ios && !standalone && !S.setup && card("First, add it to your Home Screen", p("In Safari, tap Share, then Add to Home Screen. Open it from there and set it up, because the app and Safari keep separate data.")),
    card(null, choose("What do you want most?", [["fit", "Feel fitter"], ["strong", "Get stronger"], ["run", "Run more"]], q.goal, pick("goal")), choose("Days a week to train", [2, 3, 4, 5, 6].map(x => [x, String(x)]), q.days, pick("days")), choose("Strength training at", [["gym", "Gym"], ["home", "Home"]], q.place, pick("place")), choose("Log food?", [[false, "No"], [true, "Yes"]], q.food, pick("food")), small("You can change all of this later.")),
    btn(S.setup ? "Save my plan" : "Start", () => begin(false), { class: "main wideb" }), S.setup ? btn("Cancel", () => { setupDraft = null; render(); }, { class: "wideb" }) : btn("Try it with example data", () => begin(true), { class: "wideb" })];
}
const example = () => S.example && el("div", { class: "example" }, "Example data, not yours", btn("Clear it", () => set(() => { S = { ...structuredClone(BLANK), setup: S.setup, week: S.week }; })));
function exampleData() {   // made up, and labelled on every screen
  let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, b = (a, c) => a + (c - a) * r(); S.example = true;
  last(120).forEach((d, i) => { const late = b(0, 90), sleep = Math.round(b(385, 500) - late * .3), t = (22 * 60 + late) % 1440, w = t + sleep + 25, c = m => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.round(m) % 60).padStart(2, "0")}`; S.days[d] = { steps: Math.round(b(4500, 12500)), sleep, bed: c(t), wake: c(w), deep: Math.round(sleep * b(.12, .2)), rem: Math.round(sleep * b(.18, .26)), rhr: Math.round(b(56, 62)), hrv: Math.round(b(38, 62)) };
    const k = S.week[wd(d)], type = { run: "Running", long: "Running", a: "TraditionalStrengthTraining", b: "TraditionalStrengthTraining", walk: "Walking", flow: "Yoga" }[k]; if (type && d < today() && r() > .15) { const km = type === "Running" ? b(3, 4) + i / 60 : type === "Walking" ? b(3, 5) : 0; S.workouts.push({ date: d, time: "07:00", type, min: Math.round(km ? km * (type === "Running" ? 7 : 11) : b(35, 50)), hr: Math.round(b(115, 150)), ...(km ? { km } : {}) }); } });
}

/* ---------- page ---------- */
const PAGES = { today: ["Today", todayScreen], train: ["Training", trainScreen], sleep: ["Sleep", sleepScreen], food: ["Food", foodScreen], you: ["You", youScreen] };
const ICON = { today: () => icon(["M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z", 1], ["M12 1.8v1.6M12 20.6v1.6M1.8 12h1.6M20.6 12h1.6M4.8 4.8l1.1 1.1M18.1 18.1l1.1 1.1M4.8 19.2l1.1-1.1M18.1 5.9l1.1-1.1"]), train: () => icon(["M7 6.5v11M17 6.5v11M3.5 9.5v5M20.5 9.5v5M7 12h10"]),
  sleep: () => icon(["M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z", 1]), food: () => icon(["M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-8"], ["M17 13c-2 0-3-2-3-5s1-5 3-5z", 1]), you: () => icon(["M12 3.5a4.2 4.2 0 1 0 0 8.4 4.2 4.2 0 0 0 0-8.4zM4 20.5c.6-4 3.8-6 8-6s7.400 2 8 6z", 1]) };
let shown;
function render() {
  const nav = $("#nav"), setup = !S.setup || setupDraft; let h = location.hash.slice(1); if (!Object.hasOwn(PAGES, h) || (h === "food" && !S.setup?.food)) h = "today";
  const tabs = Object.keys(PAGES).filter(k => k !== "food" || S.setup?.food), key = tabs.join();
  if (nav.dataset.tabs !== key) { nav.dataset.tabs = key; nav.replaceChildren(...tabs.map(k => el("a", { href: "#" + k }, ICON[k](), el("span", null, PAGES[k][0])))); nav.style.setProperty("--n", tabs.length); }   // kept between screens so the glass pill can slide
  nav.hidden = !!setup; nav.style.setProperty("--i", tabs.indexOf(h)); [...nav.children].forEach((a, i) => tabs[i] === h ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")); document.body.dataset.page = setup ? "you" : h;
  const y = scrollY, same = shown === h; $("#main").replaceChildren(...(setup ? setupScreen() : PAGES[h][1]()).flat().filter(Boolean)); scrollTo(0, same ? y : 0); if (!same) { const m = $("#main"); m.classList.remove("enter"); void m.offsetWidth; m.classList.add("enter"); } shown = h;
}
addEventListener("hashchange", render); let seen = today(); addEventListener("visibilitychange", () => { if (!document.hidden && seen !== today()) { seen = today(); open = null; render(); } });
render();
