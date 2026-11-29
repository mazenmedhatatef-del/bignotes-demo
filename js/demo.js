// Lessons that arrive as a file, no server needed:
//   - the public demo (demo/seed.json, two sample lessons)
//   - a teacher's lesson link (?lesson=<slug> → lessons/<slug>.json)
// and the author's export that produces those files.
import { db, uid, dayKey, STORES } from "./db.js";
import { newCardState } from "./fsrs.js";
import { PROFILE, key } from "./profile.js";

const FLAG = key("seeded");
const DAY = 86400000;
const KINDS = [
  ["mcqs", "questions"],
  ["flashcards", "cards"],
  ["cases", "cases"],
  ["notes", "notes"],
];

/** Put a lesson file into this device. keepProgress: an updated file keeps answers and card schedules. */
export async function importPack(seed, { prefix = "p", keepProgress = true, history = false } = {}) {
  const now = Date.now();
  const subj = {};
  const subjects = seed.subjects.map((s, i) => {
    const id = s.id || `${prefix}-s-${s.key}`;
    subj[s.key] = id;
    return { id, name: s.name, glyph: s.glyph || "library", color: s.color || "#5483b3", order: i, createdAt: now - (10 - i) * DAY, examDate: s.examDays ? dayKey(new Date(now + s.examDays * DAY)) : s.examDate || null };
  });
  const old = {};
  if (keepProgress) for (const [, store] of KINDS) for (const x of await db.all(store)) old[x.id] = x;
  const keep = new Set();
  const docs = [];
  const out = { questions: [], cards: [], cases: [], notes: [] };

  for (const [i, d] of seed.docs.entries()) {
    const docId = d.id || `${prefix}-d-${d.key}`;
    const subjectId = subj[d.subject];
    if (d.file) {
      const blob = await (await fetch(d.file)).blob();
      await db.put("blobs", { id: docId, blob: new Blob([blob], { type: "application/pdf" }) });
    }
    const pages = Array.from({ length: d.pages || 1 }, (_, k) => k + 1);
    docs.push({ id: docId, subjectId, name: d.name, pages: d.pages || 1, hasText: true, size: 0, addedAt: now - (9 - i) * DAY, lastPage: 1, generatedPages: pages, cloud: !d.file });
    const base = { docId, subjectId, createdAt: now - 8 * DAY };
    for (const [field, store] of KINDS)
      (d[field] || []).forEach((item, k) => {
        const id = item.id || `${prefix}-${d.key}-${store[0]}${k}`;
        keep.add(id);
        const prev = old[id];
        const row = { ...base, ...item, id };
        if (store === "questions") Object.assign(row, { stats: prev?.stats || { attempts: 0, correct: 0, lastWrong: false, lastAt: 0 }, flagged: prev?.flagged || false });
        if (store === "cards") Object.assign(row, { srs: prev?.srs || newCardState(), suspended: prev?.suspended || false });
        if (store === "cases") Object.assign(row, { attempts: prev?.attempts || 0, best: prev?.best ?? null });
        out[store].push(row);
      });
  }
  // an updated file replaces the old one: items the teacher removed disappear
  if (keepProgress)
    for (const [, store] of KINDS) {
      const ids = (await db.all(store)).filter((x) => !keep.has(x.id)).map((x) => x.id);
      if (ids.length) await db.delMany(store, ids);
    }
  await db.putMany("subjects", subjects);
  await db.putMany("docs", docs);
  for (const [store, list] of Object.entries(out)) if (list.length) await db.putMany(store, list);

  if (history) {
    // a believable week of study, so the streak, heatmap and stats aren't empty (demo only)
    const log = [];
    for (let k = 12; k >= 1; k--) {
      if (k === 9 || k === 5) continue;
      const ts = now - k * DAY;
      const n = 14 + ((k * 7) % 19);
      log.push({ id: uid(), day: dayKey(new Date(ts)), ts, type: "mcq", subjectId: subjects[k % subjects.length].id, count: n, correct: Math.round(n * (0.62 + (k % 4) * 0.07)), seconds: n * 55 });
      log.push({ id: uid(), day: dayKey(new Date(ts)), ts, type: "card", subjectId: subjects[(k + 1) % subjects.length].id, count: 20 + (k % 5) * 6, correct: 18 + (k % 5) * 5, seconds: 900 });
    }
    await db.putMany("log", log);
  }
}

export async function seedDemo({ force = false } = {}) {
  if (!PROFILE.demo) return false;
  if (!force && localStorage.getItem(FLAG)) return false;
  if (!force && (await db.count("subjects")) > 0) {
    localStorage.setItem(FLAG, "kept");
    return false;
  }
  const seed = await (await fetch("demo/seed.json", { cache: "no-cache" })).json();
  await importPack(seed, { prefix: "demo", keepProgress: false, history: true });
  localStorage.setItem(FLAG, String(seed.version || 1));
  return true;
}

/** ?lesson=<slug>: load (or update) the teacher's lesson file. Returns its info for the banner. */
export async function loadPack() {
  const slug = PROFILE.pack;
  const cached = JSON.parse(localStorage.getItem(key("packMeta")) || "null");
  let seed;
  try {
    const res = await fetch(`lessons/${slug}.json`, { cache: "no-cache" });
    if (!res.ok) throw new Error(res.status === 404 ? "missing" : "HTTP " + res.status);
    seed = await res.json();
  } catch (e) {
    if (cached) return cached; // offline: keep what's on the device
    throw e;
  }
  const meta = { title: seed.title || "", teacher: seed.teacher || "", subject: seed.subject || "", message: seed.message || "", version: seed.version || 1, contact: seed.contact || "" };
  if (!cached || cached.version !== meta.version || !(await db.count("docs"))) {
    await importPack(seed, { prefix: slug, keepProgress: true });
    localStorage.setItem(key("packMeta"), JSON.stringify(meta));
  }
  return meta;
}
export const packMeta = () => JSON.parse(localStorage.getItem(key("packMeta")) || "null");

/** Author: turn subjects on this computer into a lesson file for lessons/<slug>.json. */
export async function exportPack({ subjectIds, title, teacher, subject, message = "", contact = "", version = 1 }) {
  const subjects = (await db.all("subjects")).filter((s) => subjectIds.includes(s.id));
  const docs = (await db.all("docs")).filter((d) => subjectIds.includes(d.subjectId));
  const strip = (x, drop) => Object.fromEntries(Object.entries(x).filter(([k]) => !drop.includes(k)));
  const common = ["docId", "subjectId", "createdAt"];
  const pack = {
    version,
    title,
    teacher,
    subject,
    message,
    contact,
    subjects: subjects.map((s) => ({ key: s.id, id: s.id, name: s.name, glyph: s.glyph, color: s.color, examDate: s.examDate || null })),
    docs: [],
  };
  for (const d of docs) {
    const [qs, cards, cases, notes] = await Promise.all(["questions", "cards", "cases", "notes"].map((st) => db.by(st, "docId", d.id)));
    pack.docs.push({
      key: d.id,
      id: d.id,
      subject: d.subjectId,
      name: d.name,
      pages: d.pages,
      mcqs: qs.map((q) => strip(q, [...common, "stats", "flagged"])),
      flashcards: cards.filter((c) => !c.suspended).map((c) => strip(c, [...common, "srs", "suspended", "introduced"])),
      cases: cases.map((c) => strip(c, [...common, "attempts", "best"])),
      notes: notes.map((n) => strip(n, common)),
    });
  }
  return pack;
}

/** Wipe everything this visitor did and load the fresh sample again (for the next teacher). */
export async function resetDemo() {
  for (const s of STORES) await db.clear(s);
  for (const k of Object.keys(localStorage)) if (k.startsWith(PROFILE.ns + ".") && !/\.(settings|center)$/.test(k)) localStorage.removeItem(k);
  sessionStorage.clear();
  localStorage.removeItem(FLAG);
  await seedDemo({ force: true });
}
