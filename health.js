// Reads an Apple Health export (export.zip or export.xml) inside the browser. Nothing is uploaded.
// readHealth(file, onProgress) -> { days: {iso: {...}}, workouts: [...] }
(root => {
  const DAYS_KEPT = 400, Q = "HKQuantityTypeIdentifier";
  const attr = (tag, name) => { const a = tag.indexOf(` ${name}="`); if (a < 0) return null; const s = a + name.length + 3; return tag.slice(s, tag.indexOf('"', s)); };
  // Apple writes local wall-clock time plus an offset. The wall clock is what "last night" means, so the offset is ignored.
  const minute = t => Date.parse(t.slice(0, 10) + "T" + t.slice(11, 19) + "Z") / 6e4;
  const iso = m => new Date(m * 6e4).toISOString().slice(0, 10), clock = m => new Date(m * 6e4).toISOString().slice(11, 16);
  const median = a => { const s = [...a].sort((x, y) => x - y), i = s.length >> 1; return s.length % 2 ? s[i] : (s[i - 1] + s[i]) / 2; };
  const kj = u => /^kj$/i.test(u) ? 1 / 4.184 : 1, km = u => ({ mi: 1.609344, m: .001 })[u] || 1, kg = u => ({ lb: .45359237, g: .001, st: 6.35029 })[u] || 1;
  const STAGE = { AsleepDeep: "deep", AsleepREM: "rem", AsleepCore: "light" };

  function collector(cutoff) {
    const days = {}, workouts = []; let open = null;
    const day = d => days[d] ||= { steps: {}, active: {}, sleep: {}, hrv: [] };
    const add = (o, src, v) => o[src] = (o[src] || 0) + v;
    function tag(t) {
      if (t.startsWith("Record ")) {
        const start = attr(t, "startDate"); if (!start || start < cutoff) return;
        const type = attr(t, "type") || "", src = attr(t, "sourceName") || "";
        if (type === "HKCategoryTypeIdentifierSleepAnalysis") {
          const kind = (attr(t, "value") || "").replace("HKCategoryValueSleepAnalysis", ""), a = minute(start), b = minute(attr(t, "endDate"));
          if (kind.startsWith("Asleep") && b > a) (day(iso(a + 360)).sleep[src] ||= []).push([a, b, STAGE[kind]]);   // a night runs 6 pm to 6 pm
          return;
        }
        if (!type.startsWith(Q)) return;
        const v = parseFloat(attr(t, "value")), u = attr(t, "unit") || "", d = start.slice(0, 10); if (!isFinite(v)) return;
        switch (type.slice(Q.length)) {
          case "StepCount": add(day(d).steps, src, v); break;
          case "ActiveEnergyBurned": add(day(d).active, src, v * kj(u)); break;
          case "RestingHeartRate": day(d).rhr = v; break;
          case "HeartRateVariabilitySDNN": day(d).hrv.push(v); break;
          case "VO2Max": day(d).vo2 = v; break;
          case "BodyMass": day(d).kg = v * kg(u); break;
        }
      } else if (t.startsWith("Workout ")) {
        const start = attr(t, "startDate"); if (!start || start < cutoff) return;
        const mins = parseFloat(attr(t, "duration")) * ({ s: 1 / 60, hr: 60 }[attr(t, "durationUnit")] || 1), dist = parseFloat(attr(t, "totalDistance"));
        open = { date: start.slice(0, 10), at: minute(start), type: (attr(t, "workoutActivityType") || "").replace("HKWorkoutActivityType", ""), min: Math.round(mins) || 0 };
        if (dist > 0) open.km = dist * km(attr(t, "totalDistanceUnit"));
        if (t.trimEnd().endsWith("/>")) { workouts.push(open); open = null; }
      } else if (open && t.startsWith("WorkoutStatistics ")) {
        const type = attr(t, "type") || "", u = attr(t, "unit") || "";
        if (/Distance(WalkingRunning|Cycling|Swimming)$/.test(type)) open.km = parseFloat(attr(t, "sum")) * km(u) || open.km;
        else if (type === Q + "HeartRate") open.hr = Math.round(parseFloat(attr(t, "average"))) || undefined;
      } else if (open && t.startsWith("/Workout>")) { workouts.push(open); open = null; }
    }
    return { tag, finish: () => finish(days, workouts) };
  }

  // The watch and phone both count, so their totals overlap. Use the device that recorded the most, never the sum.
  const best = o => { const v = Object.values(o); return v.length ? Math.round(Math.max(...v)) : undefined; };

  function night(sources) {
    const total = l => { let end = -1, sum = 0; for (const [a, b] of l) { sum += Math.max(0, b - Math.max(a, end)); end = Math.max(end, b); } return sum; };
    const list = Object.values(sources).map(l => l.sort((x, y) => x[0] - y[0])).sort((x, y) => (y.some(i => i[2]) - x.some(i => i[2])) || total(y) - total(x))[0];
    if (!list) return {};
    const blocks = [];
    for (const i of list) { const b = blocks.at(-1); if (b && i[0] - b.end <= 90) { b.items.push(i); b.end = Math.max(b.end, i[1]); } else blocks.push({ start: i[0], end: i[1], items: [i] }); }
    const main = blocks.reduce((a, b) => total(b.items) > total(a.items) ? b : a);
    const isNap = b => { const h = b.start / 60 % 24; return b !== main && h >= 9 && h < 18; };
    const nights = blocks.filter(b => !isNap(b)), items = nights.flatMap(b => b.items), out = { sleep: Math.round(total(items)), bed: clock(nights[0].start), wake: clock(nights.at(-1).end) };
    const nap = Math.round(blocks.filter(isNap).reduce((s, b) => s + total(b.items), 0)); if (nap >= 5) out.nap = nap;
    if (items.some(i => i[2])) for (const k of ["deep", "rem", "light"]) out[k] = Math.round(total(items.filter(i => i[2] === k)));
    return out;
  }

  function finish(raw, workouts) {
    const days = {}, r1 = x => Math.round(x * 10) / 10;
    for (const [d, x] of Object.entries(raw)) {
      const o = { steps: best(x.steps), active: best(x.active), ...night(x.sleep), rhr: x.rhr && Math.round(x.rhr), hrv: x.hrv.length ? Math.round(median(x.hrv)) : undefined, vo2: x.vo2 && r1(x.vo2), kg: x.kg && r1(x.kg) };
      for (const k in o) if (o[k] == null) delete o[k];
      if (Object.keys(o).length) days[d] = o;
    }
    // The same session can arrive from the watch and from an app such as Strava. Keep the fuller copy.
    const kept = [], rich = w => (w.km ? 1 : 0) + (w.hr ? 1 : 0);
    for (const w of workouts.sort((a, b) => a.at - b.at)) {
      const i = kept.findIndex(k => k.type === w.type && w.at < k.at + k.min / 2 && k.at < w.at + Math.max(1, w.min / 2));
      if (i < 0) kept.push(w); else if (rich(w) > rich(kept[i])) kept[i] = w;
    }
    return { days, workouts: kept.map(({ at, ...w }) => ({ ...w, time: clock(at), ...(w.km ? { km: Math.round(w.km * 100) / 100 } : {}) })) };
  }

  // Finds export.xml from the zip's directory, so the big file is only ever read as a stream.
  async function unzip(file) {
    const tail = new DataView(await file.slice(Math.max(0, file.size - 66000)).arrayBuffer()), off = file.size - tail.byteLength;
    let e = tail.byteLength - 22; while (e >= 0 && tail.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error("not-zip");
    let size = tail.getUint32(e + 12, true), at = tail.getUint32(e + 16, true);
    if (at === 0xffffffff || size === 0xffffffff || tail.getUint16(e + 10, true) === 0xffff) {
      const z = Number(tail.getBigUint64(e - 20 + 8, true)) - off;
      size = Number(tail.getBigUint64(z + 40, true)); at = Number(tail.getBigUint64(z + 48, true));
    }
    const dir = new DataView(await file.slice(at, at + size).arrayBuffer()); let pick = null;
    for (let i = 0; i + 46 <= dir.byteLength && dir.getUint32(i, true) === 0x02014b50;) {
      const nl = dir.getUint16(i + 28, true), xl = dir.getUint16(i + 30, true), cl = dir.getUint16(i + 32, true);
      const f = { method: dir.getUint16(i + 10, true), csize: dir.getUint32(i + 20, true), usize: dir.getUint32(i + 24, true), at: dir.getUint32(i + 42, true), name: new TextDecoder().decode(new Uint8Array(dir.buffer, i + 46, nl)) };
      for (let x = i + 46 + nl; x + 4 <= i + 46 + nl + xl; x += 4 + dir.getUint16(x + 2, true)) if (dir.getUint16(x, true) === 1) {
        let q = x + 4; for (const k of ["usize", "csize", "at"]) if (f[k] === 0xffffffff) { f[k] = Number(dir.getBigUint64(q, true)); q += 8; }
      }
      // The file name is translated on non-English phones, so take the biggest XML that isn't the clinical copy.
      if (/\.xml$/i.test(f.name) && !/cda/i.test(f.name) && (!pick || f.usize > pick.usize)) pick = f;
      i += 46 + nl + xl + cl;
    }
    if (!pick) throw new Error("no-xml");
    const head = new DataView(await file.slice(pick.at, pick.at + 30).arrayBuffer()), start = pick.at + 30 + head.getUint16(26, true) + head.getUint16(28, true);
    return { blob: file.slice(start, start + pick.csize), packed: pick.method === 8 };
  }

  async function readHealth(file, onProgress = () => {}, today = new Date()) {
    const magic = new Uint8Array(await file.slice(0, 2).arrayBuffer()), zip = magic[0] === 0x50 && magic[1] === 0x4b;
    const { blob, packed } = zip ? await unzip(file) : { blob: file, packed: false };
    const cutoff = new Date(today - DAYS_KEPT * 864e5).toISOString().slice(0, 10), c = collector(cutoff);
    let seen = 0, rest = "", found = false;
    const count = new TransformStream({ transform(chunk, ctl) { seen += chunk.byteLength; ctl.enqueue(chunk); } });
    let stream = blob.stream().pipeThrough(count); if (packed) stream = stream.pipeThrough(new DecompressionStream("deflate-raw"));
    const reader = stream.pipeThrough(new TextDecoderStream()).getReader();
    let last = 0;
    for (;;) {
      const { value, done } = await reader.read(); if (done) break;
      // "<" can't appear inside XML attributes, so it safely separates tags even when a chunk ends mid-tag.
      const text = rest + value; let a = text.indexOf("<"), b;
      if (!found && text.includes("<HealthData")) found = true;
      while (a >= 0 && (b = text.indexOf("<", a + 1)) >= 0) { const ch = text.charCodeAt(a + 1); if (ch === 82 || ch === 87 || ch === 47) c.tag(text.slice(a + 1, b)); a = b; }   // R, W or /
      rest = a < 0 ? "" : text.slice(a);
      if (Date.now() - last > 120) { last = Date.now(); onProgress(seen / blob.size); await new Promise(r => setTimeout(r)); }
    }
    if (rest) c.tag(rest.slice(1));
    if (!found) throw new Error("not-health");
    onProgress(1); return c.finish();
  }
  root.readHealth = readHealth;
})(globalThis);
