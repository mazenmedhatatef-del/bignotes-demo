// Google Gemini (free tier) — turns lecture PDF pages into MCQs, flashcards and clinical cases.
// Key is stored only on this device (localStorage) and sent straight to Google.

import { settings } from "./db.js";
import { PROFILE, isPhysio, isSchool } from "./profile.js";
import { pageText, pageImage } from "./pdf.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./cloud-config.js";
import { cloudReady, role, accessToken } from "./cloud.js";

const API = "https://generativelanguage.googleapis.com/v1beta";

const MED_SYSTEM = `You are an expert medical educator writing exam material for a SECOND-YEAR medical student (preclinical: anatomy, physiology, biochemistry, histology, pathology, pharmacology, microbiology, immunology, embryology).

Rules:
- Use ONLY facts contained in the provided lecture pages. Never invent numbers, drugs or facts not supported by the source. If the source is thin, produce fewer items rather than padding.
- Every item must include the source page number it came from (the "page" field).
- Write in clear, precise medical English using standard terminology.
- Test understanding (mechanisms, relations, comparisons, applications) — not trivia like slide titles, lecturer names or page layout.

MCQs ("single best answer", like university and USMLE Step 1 style):
- Prefer a short clinical or experimental vignette when the content allows it; otherwise a direct, well-formed question.
- 5 options (A–E), exactly one correct. Distractors must be plausible, homogeneous (same category), similar length, and drawn from related concepts in the lecture.
- No "all of the above"/"none of the above", no negatively-phrased stems unless written in CAPITALS (e.g. EXCEPT).
- For EVERY option write a 1–2 sentence explanation of why it is right or wrong.
- "pearl": one high-yield take-home sentence.
- difficulty: easy | medium | hard.

Flashcards:
- Atomic: one fact or concept per card. Front is a precise question (not a single word). Back is concise (≤ 40 words), may use short bullet lines.
- Favour high-yield facts: mechanisms, causes, key features, classic associations, drugs of choice, normal values, comparisons.

Clinical cases (keep within preclinical depth, linking the lecture to a patient):
- A realistic presentation (age, sex, complaint, brief history), optional vitals/labs, then 2–4 sequential steps. Each step reveals new information and asks one single-best-answer question (4–5 options with explanations) — e.g. underlying mechanism, most likely structure involved, next investigation, interpretation of a lab finding.
- End with the diagnosis and 2–4 teaching points that connect back to the lecture content.

High-yield notes (one sheet covering the given pages):
- "summary": 2–3 sentences on what these pages are about and why they matter.
- "sections": the lecture's logical sub-topics in order; each with a short heading and 3–7 terse bullet points (exam-style phrasing, keep key numbers, drug names, causes/effects, use arrows like ↑ ↓ → where natural).
- "highYield": the 3–6 facts most likely to be examined.
- "mnemonics": only include genuinely useful, well-known mnemonics or ones you construct that are accurate; otherwise return an empty list.
- "comparison": optional table when the content compares 2+ things (headers + rows); otherwise omit it.`;

// Physiotherapy version: same rules, different audience, focus and case style.
const PHYSIO_SYSTEM = MED_SYSTEM.replace(
  /^You are an expert medical educator[^\n]*\n/,
  "You are an expert physiotherapy educator writing exam material for a SECOND-YEAR physiotherapy (physical therapy) student (anatomy with a musculoskeletal and neuro focus, physiology, kinesiology, biomechanics, exercise therapy, electrotherapy, and the basics of orthopaedic, neurological and cardiopulmonary conditions).\n"
)
  .replace(
    /- Favour high-yield facts:[^\n]*/,
    "- Favour high-yield facts: muscle origin/insertion/action/nerve supply, joint biomechanics and arthrokinematics, normal ROM values, special tests (what they test and a positive sign), exercise parameters, modality indications/contraindications, typical impairments of common conditions."
  )
  .replace(
    /Clinical cases \(keep within preclinical depth[\s\S]*?(?=\n\nHigh-yield notes)/,
    `Patient cases (physiotherapy, kept at second-year depth and linked to the lecture):
- A realistic patient (age, sex, occupation or sport, complaint, brief history) and optional assessment findings in "vitals" (e.g. pain VAS, ROM in degrees, MMT grade, special test result, posture or gait observation), then 2–4 sequential steps. Each step reveals new information and asks one single-best-answer question (4–5 options with explanations): e.g. most likely affected structure, which special test to perform, which muscle is weak, the most appropriate exercise or modality, a contraindication or precaution, how to progress treatment.
- End with the diagnosis or main impairment and 2–4 teaching points that connect back to the lecture content.`
  );

// Secondary-school version (demo for teachers & centers): any subject, Arabic or English.
const SCHOOL_SYSTEM = `You are an expert Egyptian secondary-school teacher writing exam practice for a Thanaweya Amma (Egyptian high-school) student. The lesson can be any subject: physics, chemistry, biology, mathematics, geology, languages, history, geography, philosophy, psychology.

Language (very important):
- Write EVERY item in the SAME language as the lesson. If the lesson is in Arabic, write in clear Modern Standard Arabic as used in the Egyptian Ministry of Education books (keep scientific symbols, units and equations as they appear). If the lesson is in English (languages schools), write in English.

Rules:
- Use ONLY facts contained in the provided lesson pages. Never invent numbers, laws or facts not supported by the source. If the source is thin, produce fewer items rather than padding.
- Every item must include the source page number it came from (the "page" field).
- Test understanding and application (laws, relations, comparisons, "what happens if", graph and calculation questions), not trivia like page titles or the teacher's name.

MCQs (Thanaweya Amma bubble-sheet style):
- 4 options (A–D), exactly one correct. Distractors must be plausible, same category, similar length, built from common student mistakes.
- Mix direct recall, application, and numerical questions with realistic values when the lesson has laws or equations.
- No "all of the above"/"none of the above".
- For EVERY option write a 1–2 sentence explanation of why it is right or wrong. For calculations, show the short working in the correct option's explanation.
- "pearl": one exam tip or common trap (e.g. a unit, a sign, a frequently confused term).
- difficulty: easy | medium | hard.

Flashcards:
- Atomic: one fact per card. Front is a precise question (definition, law, unit, "give reason", comparison point, what happens when…). Back is concise (≤ 40 words).
- Favour what Egyptian exams love: definitions, scientific terms, laws with their units, "give reasons" (علل), comparisons, and results of experiments.

Step-by-step problems (stored as "cases"):
- "title": a short name for the problem. "presentation": a realistic exam problem or scenario from the lesson (a circuit, an experiment, a graph, a passage). "vitals": optional given data as label/value pairs (e.g. R = 10 Ω, V = 12 V).
- 2–4 sequential "steps". Each step may reveal new data and asks one question with 4 options and explanations, walking the student through the solution (choose the law → substitute → compute → interpret).
- "diagnosis": the final answer or conclusion. "teachingPoints": 2–4 exam tips linked to the lesson.

High-yield notes (one revision sheet for the given pages):
- "summary": 2–3 sentences on what these pages are about.
- "sections": the lesson's sub-topics in order; each with a short heading and 3–7 terse bullets (definitions, laws, units, key numbers, arrows like ↑ ↓ → where natural).
- "highYield": the 3–6 points most likely to come in the exam.
- "mnemonics": only genuinely useful ones; otherwise an empty list.
- "comparison": optional table when the lesson compares 2+ things (headers + rows); otherwise omit it.`;
const SYSTEM = isSchool ? SCHOOL_SYSTEM : isPhysio ? PHYSIO_SYSTEM : MED_SYSTEM;

const optionSchema = {
  type: "OBJECT",
  properties: { text: { type: "STRING" }, explanation: { type: "STRING" } },
  required: ["text", "explanation"],
};

const SCHEMAS = {
  mcqs: {
    type: "ARRAY",
    items: {
      type: "OBJECT",
      properties: {
        stem: { type: "STRING" },
        options: { type: "ARRAY", items: optionSchema },
        answerIndex: { type: "INTEGER" },
        topic: { type: "STRING" },
        page: { type: "INTEGER" },
        difficulty: { type: "STRING", enum: ["easy", "medium", "hard"] },
        pearl: { type: "STRING" },
      },
      required: ["stem", "options", "answerIndex", "topic", "page", "difficulty"],
      propertyOrdering: ["stem", "options", "answerIndex", "topic", "page", "difficulty", "pearl"],
    },
  },
  flashcards: {
    type: "ARRAY",
    items: {
      type: "OBJECT",
      properties: {
        front: { type: "STRING" },
        back: { type: "STRING" },
        topic: { type: "STRING" },
        page: { type: "INTEGER" },
      },
      required: ["front", "back", "topic", "page"],
      propertyOrdering: ["front", "back", "topic", "page"],
    },
  },
  cases: {
    type: "ARRAY",
    items: {
      type: "OBJECT",
      properties: {
        title: { type: "STRING" },
        topic: { type: "STRING" },
        presentation: { type: "STRING" },
        vitals: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: { label: { type: "STRING" }, value: { type: "STRING" } },
            required: ["label", "value"],
          },
        },
        steps: {
          type: "ARRAY",
          items: {
            type: "OBJECT",
            properties: {
              reveal: { type: "STRING" },
              prompt: { type: "STRING" },
              options: { type: "ARRAY", items: optionSchema },
              answerIndex: { type: "INTEGER" },
            },
            required: ["prompt", "options", "answerIndex"],
            propertyOrdering: ["reveal", "prompt", "options", "answerIndex"],
          },
        },
        diagnosis: { type: "STRING" },
        teachingPoints: { type: "ARRAY", items: { type: "STRING" } },
        page: { type: "INTEGER" },
      },
      required: ["title", "presentation", "steps", "diagnosis", "teachingPoints", "page"],
      propertyOrdering: ["title", "topic", "presentation", "vitals", "steps", "diagnosis", "teachingPoints", "page"],
    },
  },
};

SCHEMAS.notes = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      title: { type: "STRING" },
      summary: { type: "STRING" },
      sections: {
        type: "ARRAY",
        items: {
          type: "OBJECT",
          properties: { heading: { type: "STRING" }, points: { type: "ARRAY", items: { type: "STRING" } }, page: { type: "INTEGER" } },
          required: ["heading", "points"],
        },
      },
      highYield: { type: "ARRAY", items: { type: "STRING" } },
      mnemonics: {
        type: "ARRAY",
        items: { type: "OBJECT", properties: { title: { type: "STRING" }, text: { type: "STRING" } }, required: ["title", "text"] },
      },
      comparison: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING" },
          headers: { type: "ARRAY", items: { type: "STRING" } },
          rows: { type: "ARRAY", items: { type: "ARRAY", items: { type: "STRING" } } },
        },
      },
    },
    required: ["title", "summary", "sections", "highYield"],
    propertyOrdering: ["title", "summary", "sections", "highYield", "mnemonics", "comparison"],
  },
};

export class AIError extends Error {
  constructor(msg, code) {
    super(msg);
    this.code = code;
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Model fallback chain ----------
// Each Gemini model has its OWN free daily quota (e.g. 20 requests/day on some).
// When one is used up, busy or stuck, we switch to the next one instantly instead
// of waiting hours — and remember it's exhausted until Google's reset time.
export const MODEL_CHAIN = [
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-2.5-flash",
];
const EXH = "bignotes.exhausted";
const MAX_WAIT = 60; // never make the student wait longer than this on one model
const TIMEOUT_MS = 60000;

function exhausted() {
  try {
    const m = JSON.parse(localStorage.getItem(EXH) || "{}");
    const now = Date.now();
    for (const k of Object.keys(m)) if (m[k] < now) delete m[k];
    return m;
  } catch {
    return {};
  }
}
function markExhausted(model, secs) {
  const m = exhausted();
  m[model] = Date.now() + Math.min(secs, 26 * 3600) * 1000;
  localStorage.setItem(EXH, JSON.stringify(m));
}
function chainFor(preferred) {
  const ex = exhausted();
  const list = [preferred, ...MODEL_CHAIN].filter((m, i, a) => m && a.indexOf(m) === i);
  const ok = list.filter((m) => !ex[m]);
  return ok.length ? ok : [];
}
export function nextReset() {
  const ex = exhausted();
  const t = Math.min(...Object.values(ex));
  return isFinite(t) ? t : null;
}

async function callOnce(model, body, apiKey, signal) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort("timeout"), TIMEOUT_MS);
  const onAbort = () => ctl.abort(signal.reason);
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    // cloud: the key lives on the server (Supabase function "ai"); apiKey is then "cloud:<session token>"
    const viaCloud = apiKey.startsWith("cloud:");
    const res = viaCloud
      ? await fetch(`${SUPABASE_URL}/functions/v1/ai`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey.slice(6)}`, apikey: SUPABASE_ANON_KEY },
          body: JSON.stringify({ model, body }),
          signal: ctl.signal,
        })
      : await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify(body),
          signal: ctl.signal,
        });
    if (res.ok) return { ok: true, json: await res.json() };
    let err = {};
    try {
      err = (await res.json()).error || {};
    } catch {}
    const det = err.details || [];
    const retry = det.find((d) => String(d["@type"]).includes("RetryInfo"));
    const quota = det.find((d) => String(d["@type"]).includes("QuotaFailure"));
    const daily = (quota?.violations || []).some((v) => /PerDay/i.test(v.quotaId || ""));
    return { ok: false, status: res.status, err, retrySecs: retry ? parseFloat(retry.retryDelay) || 0 : 0, daily };
  } catch (e) {
    if (signal?.aborted) throw e;
    return { ok: false, status: ctl.signal.aborted ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/**
 * Try models in order, but never sit on a slow one: if a request hasn't answered
 * within HEDGE_MS, the next model is started in parallel and the first good
 * answer wins (the others are cancelled). Failures move straight to the next model.
 */
const HEDGE_MS = 20000;
function runChain(chain, body, apiKey, signal, onModel) {
  return new Promise((resolve) => {
    const failures = [];
    const live = new Map(); // model -> AbortController
    let next = 0;
    let settled = false;
    let hedgeTimer;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      clearTimeout(hedgeTimer);
      live.forEach((c) => c.abort("superseded"));
      resolve(val);
    };
    const armHedge = () => {
      clearTimeout(hedgeTimer);
      if (next < chain.length) hedgeTimer = setTimeout(start, HEDGE_MS);
    };
    function start() {
      if (settled || next >= chain.length) return;
      const m = chain[next++];
      const ctl = new AbortController();
      const onAbort = () => ctl.abort(signal.reason);
      signal?.addEventListener("abort", onAbort, { once: true });
      live.set(m, ctl);
      onModel?.(m);
      armHedge();
      callOnce(m, body, apiKey, ctl.signal)
        .then((r) => {
          live.delete(m);
          signal?.removeEventListener("abort", onAbort);
          if (settled) return;
          if (r.ok) return finish({ json: r.json });
          failures.push({ model: m, ...r });
          if (next < chain.length) start(); // failed → go to the next model now
          else if (!live.size) finish({ failures });
        })
        .catch((e) => {
          live.delete(m);
          signal?.removeEventListener("abort", onAbort);
          if (signal?.aborted) return finish({ aborted: e });
          failures.push({ model: m, status: "network" });
          if (next < chain.length) start();
          else if (!live.size) finish({ failures });
        });
    }
    start();
  });
}

async function call(model, body, { signal, onWait, onModel } = {}) {
  let { apiKey } = settings.get();
  if (cloudReady && role()) {
    const tok = await accessToken().catch(() => null);
    if (!tok) throw new AIError("Please sign in again.", "nokey");
    apiKey = "cloud:" + tok;
  }
  if (!apiKey)
    throw new AIError(
      PROFILE.demo
        ? "Live AI writing is on for teachers' accounts. Everything you see here was made by it from the two sample lessons."
        : "Add your free Gemini API key in Settings first.",
      "nokey"
    );
  for (let round = 0; round < 2; round++) {
    const chain = chainFor(model);
    if (!chain.length) break;
    const res = await runChain(chain, body, apiKey, signal, onModel);
    if (res.json) return res.json;
    if (res.aborted) throw res.aborted;
    let shortWait = 0;
    let netFails = 0;
    for (const r of res.failures) {
      if (r.status === "network") netFails++;
      if (r.status === 400 && /API key/i.test(r.err?.message || "")) throw new AIError("That API key isn't valid. Re-check it in Settings.", "badkey");
      if (r.status === 429 && (r.daily || r.retrySecs > MAX_WAIT)) markExhausted(r.model, r.retrySecs || 24 * 3600); // used up today
      else if (r.status === 429) shortWait = shortWait ? Math.min(shortWait, r.retrySecs || 20) : r.retrySecs || 20;
      if (r.status === 404 || r.status === 403) markExhausted(r.model, 24 * 3600); // unavailable for this key
    }
    if (netFails === res.failures.length) throw new AIError("Network error — check your internet connection.", "network");
    if (round === 0 && chainFor(model).length) {
      // every model was briefly busy: one short pause, then one more pass
      const s = Math.min(MAX_WAIT, Math.ceil(shortWait || 8));
      onWait?.(s);
      await sleep(s * 1000 + 500);
      continue;
    }
    break;
  }
  const reset = nextReset();
  if (!chainFor(model).length && reset) {
    const h = Math.max(1, Math.round((reset - Date.now()) / 3600000));
    throw new AIError(`Today's free AI quota is used up on every model. It resets in about ${h}h. Everything you already generated still works.`, "quota");
  }
  throw new AIError("Gemini is busy right now. Try again in a minute.", "busy");
}

function textOf(resp) {
  const cand = resp?.candidates?.[0];
  if (!cand) {
    const block = resp?.promptFeedback?.blockReason;
    throw new AIError(block ? `Blocked by Gemini (${block}).` : "Empty response from Gemini.", "empty");
  }
  return (cand.content?.parts || []).filter((p) => !p.thought).map((p) => p.text || "").join("");
}

/** Build page chunks so each request stays small enough for the free tier. */
export async function buildChunks(doc, from, to, { images = "auto", maxChars = 14000, maxPages = 8, imgW = 1400 } = {}) {
  const chunks = [];
  let cur = { pages: [], parts: [], chars: 0 };
  for (let n = from; n <= to; n++) {
    const txt = await pageText(doc, n);
    const needImg = images === "always" || (images === "auto" && txt.length < 120);
    const parts = [{ text: `\n=== PAGE ${n} ===\n${txt || "(no extractable text — see image)"}` }];
    if (needImg) parts.push({ inline_data: { mime_type: "image/jpeg", data: await pageImage(doc, n, imgW) } });
    const weight = txt.length + (needImg ? 1500 : 0);
    if (cur.pages.length && (cur.chars + weight > maxChars || cur.pages.length >= maxPages)) {
      chunks.push(cur);
      cur = { pages: [], parts: [], chars: 0 };
    }
    cur.pages.push(n);
    cur.parts.push(...parts);
    cur.chars += weight;
  }
  if (cur.pages.length) chunks.push(cur);
  return chunks;
}

/** Generate items for one chunk. want = { mcqs: n, flashcards: n, cases: n } */
export async function generateChunk(chunk, want, opts = {}) {
  // One request per type, in parallel: a single combined schema can make Gemini
  // run for minutes, while separate small requests return in ~3–10 s each.
  const types = ["notes", "mcqs", "flashcards", "cases"].filter((k) => want[k] > 0);
  if (types.length > 1) {
    const parts = await Promise.all(types.map((k) => generateChunk(chunk, { [k]: want[k] }, opts)));
    const merged = { mcqs: [], flashcards: [], cases: [], notes: [] };
    parts.forEach((p) => Object.keys(merged).forEach((k) => merged[k].push(...(p[k] || []))));
    return merged;
  }
  return generateOne(chunk, want, opts);
}

async function generateOne(chunk, want, { focus = "", docName = "", signal, onWait } = {}) {
  const { model } = settings.get();
  const props = {};
  const asks = [];
  const NAMES = { mcqs: "MCQs", flashcards: "flashcards", cases: isSchool ? "step-by-step problem(s)" : "clinical case(s)", notes: "high-yield notes sheet" };
  for (const k of ["notes", "mcqs", "flashcards", "cases"]) {
    if (want[k] > 0) {
      props[k] = SCHEMAS[k];
      asks.push(`${k === "notes" ? 1 : want[k]} ${NAMES[k]}`);
    }
  }
  if (!asks.length) return { mcqs: [], flashcards: [], cases: [], notes: [] };

  const instruction =
    `${isSchool ? "Lesson" : "Lecture"}: "${docName}" — pages ${chunk.pages[0]}–${chunk.pages[chunk.pages.length - 1]}.\n` +
    `Create up to: ${asks.join(", ")}. Spread them across the important topics of these pages.` +
    (focus ? `\nStudent's focus request: ${focus}` : "") +
    `\nReturn JSON only.`;

  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: instruction }, ...chunk.parts] }],
    generationConfig: {
      temperature: 0.5,
      responseMimeType: "application/json",
      responseSchema: { type: "OBJECT", properties: props, required: Object.keys(props) },
    },
  };
  const resp = await call(model, body, { signal, onWait });
  let json;
  try {
    json = JSON.parse(textOf(resp));
  } catch {
    throw new AIError("Gemini returned malformed data. Try again.", "parse");
  }
  return {
    mcqs: (json.mcqs || []).map(cleanMcq).filter(Boolean),
    flashcards: (json.flashcards || []).filter((c) => c.front && c.back),
    cases: (json.cases || []).map(cleanCase).filter(Boolean),
    notes: (json.notes || []).filter((n) => n?.sections?.length).slice(0, 1),
  };
}

// Shuffle options so the correct answer isn't always "B".
function shuffleOptions(options, answerIndex) {
  const idx = options.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  return { options: idx.map((i) => options[i]), answerIndex: idx.indexOf(answerIndex) };
}
function cleanMcq(q) {
  if (!q?.stem || !Array.isArray(q.options) || q.options.length < 3) return null;
  if (!(q.answerIndex >= 0 && q.answerIndex < q.options.length)) return null;
  const opts = q.options.map((o) => ({ text: String(o.text).replace(/^\s*[A-Ea-e][).:-]\s+/, ""), explanation: o.explanation || "" }));
  return { ...q, ...shuffleOptions(opts, q.answerIndex) };
}
function cleanCase(c) {
  if (!c?.presentation || !Array.isArray(c.steps) || !c.steps.length) return null;
  const steps = c.steps
    .filter((s) => s.prompt && Array.isArray(s.options) && s.answerIndex >= 0 && s.answerIndex < s.options.length)
    .map((s) => {
      const opts = s.options.map((o) => ({ text: String(o.text).replace(/^\s*[A-Ea-e][).:-]\s+/, ""), explanation: o.explanation || "" }));
      return { ...s, ...shuffleOptions(opts, s.answerIndex) };
    });
  return steps.length ? { ...c, steps, vitals: c.vitals || [], teachingPoints: c.teachingPoints || [] } : null;
}

/** Ask Gemini to explain a question further (optionally in Egyptian Arabic). */
export async function explainMore(q, { lang = "en", signal } = {}) {
  const { model } = settings.get();
  const correct = q.options[q.answerIndex]?.text;
  const langLine =
    lang === "ar"
      ? `Explain in simple Egyptian Arabic (عامية مصرية), keeping ${isSchool ? "scientific terms, symbols and units as written in the question" : "medical terms in English"}.`
      : "Explain in simple, clear English.";
  const prompt = `A ${PROFILE.student} got this question and wants a deeper explanation. ${langLine}
Teach the underlying concept step by step (${isSchool ? "law or idea first, with the short working for calculations" : "mechanism first"}), say why the correct answer is right and why the most tempting wrong option is wrong, then give a short memory hook. Max ~180 words. Use short paragraphs or bullets. No markdown headings.

Question: ${q.stem}
Options:
${q.options.map((o, i) => `${"ABCDE"[i]}. ${o.text}`).join("\n")}
Correct: ${correct}`;
  const resp = await call(model, { contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4 } }, { signal });
  return textOf(resp).trim();
}

/** Quick key check + list of models usable with generateContent. */
export async function listModels(apiKey) {
  const res = await fetch(`${API}/models?pageSize=100`, { headers: { "x-goog-api-key": apiKey } });
  if (!res.ok) {
    let msg = `Error ${res.status}`;
    try {
      msg = (await res.json()).error?.message || msg;
    } catch {}
    throw new AIError(msg, "badkey");
  }
  const json = await res.json();
  return (json.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent") && /gemini/i.test(m.name) && !/embedding|image|tts|live|audio/i.test(m.name))
    .map((m) => ({ id: m.name.replace(/^models\//, ""), label: m.displayName || m.name }));
}

/**
 * AI tutor grounded in the lecture (like StudyFetch / NotebookLM).
 * context: [{page, text}] · history: [{role:"user"|"model", text}]
 */
export async function askLecture({ docName, context, history, question, lang = "en", signal }) {
  const { model } = settings.get();
  const src = context.map((p) => `=== PAGE ${p.page} ===\n${p.text}`).join("\n");
  const sys = `You are a friendly, precise ${isSchool ? "school" : isPhysio ? "physiotherapy" : "medical"} tutor for a ${PROFILE.student} studying the lecture "${docName}".
Answer using the lecture pages below as your primary source and cite pages like (p.4). If the lecture doesn't cover something, say so briefly, then give a short, standard textbook answer marked "Beyond the lecture:".
Be concise: short paragraphs or bullets, ~150 words unless asked for more. Explain mechanisms, not just facts. Offer a memory hook when useful.
${isSchool
  ? lang === "ar"
    ? "Reply in simple Egyptian Arabic (عامية مصرية), keeping scientific terms, symbols and units as written in the lesson."
    : "Reply in the language the student writes in (Egyptian Arabic or English), keeping scientific terms as written in the lesson."
  : lang === "ar"
    ? "Reply in simple Egyptian Arabic (عامية مصرية) but keep all medical terms in English."
    : "Reply in clear English unless the student writes in Arabic — then reply in Egyptian Arabic with English medical terms."}

LECTURE PAGES:
${src}`;
  const contents = [...history.slice(-10).map((m) => ({ role: m.role, parts: [{ text: m.text }] })), { role: "user", parts: [{ text: question }] }];
  const resp = await call(model, { systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.4 } }, { signal });
  return textOf(resp).trim();
}
