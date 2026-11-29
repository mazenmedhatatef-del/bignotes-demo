// Student side: copy the teacher's published lessons into this device (works offline afterwards).
// Local ids = cloud ids, so every answer can be reported back against the right question.
import { db } from "./db.js";
import { newCardState } from "./fsrs.js";
import { S, flushAttempts } from "./cloud.js";
import { key } from "./profile.js";

const COLORS = ["#5483b3", "#3fb98f", "#e0a84b", "#c26bd6", "#e5674f", "#4fb6d6"];
const LAST = key("lastSync");
const KIND = { mcq: "questions", card: "cards", case: "cases", notes: "notes" };

export async function syncStudent({ force = false } = {}) {
  if (!navigator.onLine) return false;
  if (!force && Date.now() - Number(localStorage.getItem(LAST) || 0) < 60_000) return false;
  const [lessons, items] = await Promise.all([S.lessons(), S.items()]);
  S.touch();
  flushAttempts();

  // subjects = the lesson's subject (or "Lessons")
  const subjNames = [...new Set(lessons.map((l) => l.subject?.trim() || "Lessons"))];
  const subjects = subjNames.map((name, i) => ({ id: "subj-" + name, name, glyph: "library", color: COLORS[i % COLORS.length], order: i, examDate: null, createdAt: 0 }));
  const docs = lessons.map((l) => {
    const pages = Array.from({ length: l.pages || 0 }, (_, k) => k + 1);
    return { id: l.id, subjectId: "subj-" + (l.subject?.trim() || "Lessons"), name: l.title, pages: l.pages || 0, hasText: true, size: 0, addedAt: Date.parse(l.created_at), lastPage: 1, generatedPages: pages, cloud: true };
  });
  const docSubject = Object.fromEntries(docs.map((d) => [d.id, d.subjectId]));

  // keep what the student already did (stats, spaced-repetition state)
  const [oldQ, oldC, oldK, oldN] = await Promise.all(["questions", "cards", "cases", "notes"].map((s) => db.all(s)));
  const old = Object.fromEntries([...oldQ, ...oldC, ...oldK, ...oldN].map((x) => [x.id, x]));
  const out = { questions: [], cards: [], cases: [], notes: [] };
  for (const it of items) {
    if (!docSubject[it.lesson_id]) continue;
    const base = { ...it.data, id: it.id, docId: it.lesson_id, subjectId: docSubject[it.lesson_id], createdAt: 0 };
    const prev = old[it.id];
    if (it.kind === "mcq") out.questions.push({ ...base, stats: prev?.stats || { attempts: 0, correct: 0, lastWrong: false, lastAt: 0 }, flagged: prev?.flagged || false });
    else if (it.kind === "card") out.cards.push({ ...base, srs: prev?.srs || newCardState(), suspended: prev?.suspended || false });
    else if (it.kind === "case") out.cases.push({ ...base, attempts: prev?.attempts || 0, best: prev?.best ?? null });
    else if (it.kind === "notes") out.notes.push({ ...base, pageFrom: it.data.pageFrom || 1, pageTo: it.data.pageTo || 1 });
  }

  // replace, so unpublished lessons disappear
  const keepIds = new Set(items.map((i) => i.id));
  for (const [store, list] of Object.entries(out)) {
    const stale = (await db.all(store)).filter((x) => !keepIds.has(x.id)).map((x) => x.id);
    if (stale.length) await db.delMany(store, stale);
    if (list.length) await db.putMany(store, list);
  }
  const docIds = new Set(docs.map((d) => d.id));
  const staleDocs = (await db.all("docs")).filter((d) => !docIds.has(d.id)).map((d) => d.id);
  if (staleDocs.length) await db.delMany("docs", staleDocs);
  if (docs.length) await db.putMany("docs", docs);
  const subjIds = new Set(subjects.map((s) => s.id));
  const staleSubj = (await db.all("subjects")).filter((s) => !subjIds.has(s.id)).map((s) => s.id);
  if (staleSubj.length) await db.delMany("subjects", staleSubj);
  if (subjects.length) await db.putMany("subjects", subjects);

  localStorage.setItem(LAST, String(Date.now()));
  return true;
}

export { KIND };
