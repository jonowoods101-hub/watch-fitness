// node test.mjs — checks the Apple Health reader on a small made-up export, plus speed on a big one.
import "./health.js"; import assert from "node:assert/strict"; import { deflateRawSync, crc32 } from "node:zlib";
const T = new Date("2026-12-28T10:00:00Z"), S = 'sourceVersion="1" device="&lt;&lt;HKDevice: 0x1&gt;, name:Apple Watch&gt;" creationDate="2026-12-28 07:00:00 +1000"';
const rec = (type, v, a, b = a, unit = "count", src = "Watch") => ` <Record type="${type}" sourceName="${src}" ${S} unit="${unit}" startDate="${a} +1000" endDate="${b} +1000" value="${v}"/>\n`;
const q = t => "HKQuantityTypeIdentifier" + t, slp = (k, a, b, s) => rec("HKCategoryTypeIdentifierSleepAnalysis", "HKCategoryValueSleepAnalysis" + k, a, b, "", s);
const body = [
  rec(q("StepCount"), 3000, "2026-12-28 08:00:00"), rec(q("StepCount"), 1200, "2026-12-28 09:00:00"), rec(q("StepCount"), 3900, "2026-12-28 08:00:00", undefined, "count", "iPhone"),
  rec(q("StepCount"), 999, "2020-01-01 08:00:00"),
  slp("InBed", "2026-12-28 00:00:00", "2026-12-28 09:00:00", "iPhone"), slp("AsleepCore", "2026-12-28 00:30:00", "2026-12-28 03:00:00"), slp("AsleepDeep", "2026-12-28 03:00:00", "2026-12-28 04:00:00"),
  slp("Awake", "2026-12-28 04:00:00", "2026-12-28 04:30:00"), slp("AsleepREM", "2026-12-28 04:30:00", "2026-12-28 07:00:00"), slp("AsleepCore", "2026-12-28 13:00:00", "2026-12-28 15:00:00"),
  slp("AsleepUnspecified", "2026-12-26 22:00:00", "2026-12-27 06:00:00", "App"), slp("AsleepUnspecified", "2026-12-26 23:00:00", "2026-12-27 05:00:00", "App"),
  rec(q("RestingHeartRate"), 55, "2026-12-28 00:00:00"), rec(q("BodyMass"), 143.3, "2026-12-28 07:00:00", undefined, "lb"), rec(q("ActiveEnergyBurned"), 418.4, "2026-12-28 07:00:00", undefined, "kJ"),
  ` <Record type="${q("HeartRateVariabilitySDNN")}" sourceName="Watch" ${S} unit="ms" startDate="2026-12-28 02:00:00 +1000" endDate="2026-12-28 02:01:00 +1000" value="41.6">\n  <HeartRateVariabilityMetadataList>\n   <InstantaneousBeatsPerMinute bpm="60" time="2:00"/>\n  </HeartRateVariabilityMetadataList>\n </Record>\n`,
  ` <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30.4" durationUnit="min" sourceName="Watch" startDate="2026-12-27 06:00:00 +1000" endDate="2026-12-27 06:30:00 +1000">\n  <WorkoutStatistics type="${q("DistanceWalkingRunning")}" sum="3.1" unit="mi"/>\n  <WorkoutStatistics type="${q("HeartRate")}" average="150.4" minimum="90" maximum="170" unit="count/min"/>\n </Workout>\n`,
  ` <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30" durationUnit="min" sourceName="Strava" startDate="2026-12-27 06:01:00 +1000" endDate="2026-12-27 06:30:00 +1000"/>\n`,
  ` <Workout workoutActivityType="HKWorkoutActivityTypeYoga" duration="45" durationUnit="min" sourceName="Watch" startDate="2026-12-27 18:00:00 +1000" endDate="2026-12-27 18:45:00 +1000"/>\n`].join("");
const xml = b => `<?xml version="1.0"?>\n<!DOCTYPE HealthData [\n<!ELEMENT HealthData (Record*)>\n]>\n<HealthData locale="en_AU">\n <ExportDate value="x"/>\n${b}</HealthData>\n`;
function zip(files, z64) {
  const parts = [], dir = []; let at = 0;
  for (const [name, text] of files) {
    const raw = Buffer.from(text), d = deflateRawSync(raw, { level: 1 }), n = Buffer.from(name), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(8, 8); h.writeUInt16LE(n.length, 26);
    const x = z64 ? Buffer.alloc(28) : Buffer.alloc(0); if (z64) { x.writeUInt16LE(1); x.writeUInt16LE(24, 2); x.writeBigUInt64LE(BigInt(raw.length), 4); x.writeBigUInt64LE(BigInt(d.length), 12); x.writeBigUInt64LE(BigInt(at), 20); }
    const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(8, 10); c.writeUInt32LE(crc32(raw), 16); c.writeUInt32LE(z64 ? 0xffffffff : d.length, 20); c.writeUInt32LE(z64 ? 0xffffffff : raw.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt16LE(x.length, 30); c.writeUInt32LE(z64 ? 0xffffffff : at, 42);
    parts.push(h, n, d); dir.push(c, n, x); at += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(dir), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50); let extra = Buffer.alloc(0);
  if (z64) { extra = Buffer.alloc(76); extra.writeUInt32LE(0x06064b50); extra.writeBigUInt64LE(BigInt(cd.length), 40); extra.writeBigUInt64LE(BigInt(at), 48); extra.writeUInt32LE(0x07064b50, 56); extra.writeBigUInt64LE(BigInt(at + cd.length), 64); }
  end.writeUInt16LE(z64 ? 0xffff : files.length, 10); end.writeUInt32LE(z64 ? 0xffffffff : cd.length, 12); end.writeUInt32LE(z64 ? 0xffffffff : at, 16);
  return new Blob([...parts, cd, extra, end]);
}
function check(r) {
  assert.deepEqual(r.days["2026-12-28"], { steps: 4200, active: 100, sleep: 360, bed: "00:30", wake: "07:00", nap: 120, deep: 60, rem: 150, light: 150, rhr: 55, hrv: 42, kg: 65 });
  assert.deepEqual(r.days["2026-12-27"], { sleep: 480, bed: "22:00", wake: "06:00" });   // overlapping entries count once
  assert.equal(r.days["2020-01-01"], undefined);
  assert.deepEqual(r.workouts, [{ date: "2026-12-27", type: "Running", min: 30, km: 4.99, hr: 150, time: "06:00" }, { date: "2026-12-27", type: "Yoga", min: 45, time: "18:00" }]);
}
const files = [["apple_health_export/export_cda.xml", "x".repeat(99999)], ["apple_health_export/export.xml", xml(body)]];
check(await readHealth(new Blob([xml(body)]), undefined, T)); check(await readHealth(zip(files), undefined, T)); check(await readHealth(zip(files, true), undefined, T));
// Tiny chunks, so tags are cut in every possible place.
const b = new Blob([xml(body)]), slow = { size: b.size, slice: (...a) => b.slice(...a), stream: () => { let i = 0; return new ReadableStream({ async pull(c) { if (i >= b.size) return c.close(); c.enqueue(new Uint8Array(await b.slice(i, i += 7).arrayBuffer())); } }); } };
check(await readHealth(slow, undefined, T));
await assert.rejects(readHealth(new Blob(["hello there"])), /not-health/); await assert.rejects(readHealth(zip([["a.txt", "hi"]])), /no-xml/);
const big = xml(rec(q("HeartRate"), 70, "2026-12-20 08:00:00").repeat(700000) + body), z = zip([["export.xml", big]]), t0 = Date.now();
check(await readHealth(z, undefined, T)); console.log(`All good. ${(big.length / 1e6).toFixed(0)} MB read in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
