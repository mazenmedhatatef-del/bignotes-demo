// Teachers' demo: fills an empty app with two ready lessons (English physics + Arabic biology)
// so a visitor sees real questions, cards, problems and notes without any AI key.
import { db, uid, dayKey, STORES } from "./db.js";
import { newCardState } from "./fsrs.js";
import { PROFILE, key } from "./profile.js";

const FLAG = key("seeded");

export async function seedDemo({ force = false } = {}) {
  if (!PROFILE.demo) return false;
  if (!force && localStorage.getItem(FLAG)) return false;
  if (!force && (await db.count("subjects")) > 0) {
    localStorage.setItem(FLAG, "kept");
    return false;
  }
  const seed = await (await fetch("demo/seed.json", { cache: "no-cache" })).json();
  const now = Date.now();
  const DAY = 86400000;
  const subj = {};
  const subjects = seed.subjects.map((s, i) => {
    const row = { id: uid(), name: s.name, glyph: s.glyph, color: s.color, order: i, createdAt: now - (10 - i) * DAY,
      examDate: s.examDays ? dayKey(new Date(now + s.examDays * DAY)) : null };
    subj[s.key] = row.id;
    return row;
  });
  await db.putMany("subjects", subjects);

  for (const [i, d] of seed.docs.entries()) {
    const docId = uid();
    const subjectId = subj[d.subject];
    const blob = await (await fetch(d.file)).blob();
    await db.put("blobs", { id: docId, blob: new Blob([blob], { type: "application/pdf" }) });
    const pages = Array.from({ length: d.pages }, (_, k) => k + 1);
    await db.put("docs", { id: docId, subjectId, name: d.name, pages: d.pages, hasText: true, size: blob.size,
      addedAt: now - (9 - i) * DAY, lastPage: 1, generatedPages: pages });
    const base = { docId, subjectId, createdAt: now - 8 * DAY };
    await db.putMany("questions", d.mcqs.map((q) => ({ ...base, id: uid(), ...q, stats: { attempts: 0, correct: 0, lastWrong: false, lastAt: 0 }, flagged: false })));
    await db.putMany("cards", d.flashcards.map((c) => ({ ...base, id: uid(), ...c, srs: newCardState(), suspended: false })));
    await db.putMany("cases", d.cases.map((c) => ({ ...base, id: uid(), ...c, attempts: 0, best: null })));
    await db.putMany("notes", d.notes.map((n) => ({ ...base, id: uid(), ...n })));
  }

  // a believable week of study, so the streak, heatmap and stats aren't empty
  const log = [];
  for (let k = 12; k >= 1; k--) {
    if (k === 9 || k === 5) continue;
    const ts = now - k * DAY;
    const n = 14 + ((k * 7) % 19);
    log.push({ id: uid(), day: dayKey(new Date(ts)), ts, type: "mcq", subjectId: subjects[k % 2].id, count: n, correct: Math.round(n * (0.62 + (k % 4) * 0.07)), seconds: n * 55 });
    log.push({ id: uid(), day: dayKey(new Date(ts)), ts, type: "card", subjectId: subjects[(k + 1) % 2].id, count: 20 + (k % 5) * 6, correct: 18 + (k % 5) * 5, seconds: 900 });
  }
  await db.putMany("log", log);
  localStorage.setItem(FLAG, String(seed.version || 1));
  return true;
}

/** Wipe everything this visitor did and load the fresh sample again (for the next teacher). */
export async function resetDemo() {
  for (const s of STORES) await db.clear(s);
  for (const k of Object.keys(localStorage)) if (k.startsWith(PROFILE.ns + ".") && !/\.(settings|center)$/.test(k)) localStorage.removeItem(k);
  sessionStorage.clear();
  localStorage.removeItem(FLAG);
  await seedDemo({ force: true });
}
