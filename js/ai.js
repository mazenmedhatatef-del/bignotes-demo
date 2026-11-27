// Google Gemini (free tier) — turns lecture PDF pages into MCQs, flashcards and clinical cases.
// Key is stored only on this device (localStorage) and sent straight to Google.

import { settings } from "./db.js";
import { pageText, pageImage } from "./pdf.js";

const API = "https://generativelanguage.googleapis.com/v1beta";

const SYSTEM = `You are an expert medical educator writing exam material for a SECOND-YEAR medical student (preclinical: anatomy, physiology, biochemistry, histology, pathology, pharmacology, microbiology, immunology, embryology).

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

async function call(model, body, { signal, onWait } = {}) {
  const { apiKey } = settings.get();
  if (!apiKey) throw new AIError("Add your free Gemini API key in Settings first.", "nokey");
  for (let attempt = 0; attempt < 4; attempt++) {
    let res;
    // hard timeout so a stuck request can never hang the UI
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort("timeout"), 120000);
    const onAbort = () => ctl.abort(signal.reason);
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      res = await fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(body),
        signal: ctl.signal,
      });
    } catch (e) {
      if (signal?.aborted) throw e;
      if (ctl.signal.aborted) {
        if (attempt < 1) continue; // retry once after a timeout
        throw new AIError("Gemini took too long. Try fewer pages or a lighter depth.", "timeout");
      }
      throw new AIError("Network error — check your internet connection.", "network");
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
    if (res.ok) return res.json();

    let err = {};
    try {
      err = (await res.json()).error || {};
    } catch {}
    if (res.status === 429 || res.status === 503 || res.status === 500) {
      // honour RetryInfo if present
      const retry = (err.details || []).find((d) => String(d["@type"]).includes("RetryInfo"));
      const secs = retry ? parseFloat(retry.retryDelay) || 20 : 8 * (attempt + 1);
      if (attempt < 3) {
        onWait?.(Math.ceil(secs));
        await sleep(secs * 1000 + 500);
        continue;
      }
      throw new AIError(
        res.status === 429
          ? "Free-tier limit reached for now. Wait a minute (or try a lighter model in Settings)."
          : "Gemini is busy right now. Try again in a moment.",
        "rate"
      );
    }
    if (res.status === 400 && /API key/i.test(err.message || ""))
      throw new AIError("That API key isn't valid. Re-check it in Settings.", "badkey");
    if (res.status === 403) throw new AIError("API key not allowed for this model. Check Settings.", "badkey");
    if (res.status === 404) throw new AIError(`Model "${model}" not found. Pick another in Settings.`, "model");
    throw new AIError(err.message || `Gemini error ${res.status}`, "api");
  }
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
  const NAMES = { mcqs: "MCQs", flashcards: "flashcards", cases: "clinical case(s)", notes: "high-yield notes sheet" };
  for (const k of ["notes", "mcqs", "flashcards", "cases"]) {
    if (want[k] > 0) {
      props[k] = SCHEMAS[k];
      asks.push(`${k === "notes" ? 1 : want[k]} ${NAMES[k]}`);
    }
  }
  if (!asks.length) return { mcqs: [], flashcards: [], cases: [], notes: [] };

  const instruction =
    `Lecture: "${docName}" — pages ${chunk.pages[0]}–${chunk.pages[chunk.pages.length - 1]}.\n` +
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
      ? "Explain in simple Egyptian Arabic (عامية مصرية), keeping medical terms in English."
      : "Explain in simple, clear English.";
  const prompt = `A second-year medical student got this question and wants a deeper explanation. ${langLine}
Teach the underlying concept step by step (mechanism first), say why the correct answer is right and why the most tempting wrong option is wrong, then give a short memory hook. Max ~180 words. Use short paragraphs or bullets. No markdown headings.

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
  const sys = `You are a friendly, precise medical tutor for a second-year medical student studying the lecture "${docName}".
Answer using the lecture pages below as your primary source and cite pages like (p.4). If the lecture doesn't cover something, say so briefly, then give a short, standard textbook answer marked "Beyond the lecture:".
Be concise: short paragraphs or bullets, ~150 words unless asked for more. Explain mechanisms, not just facts. Offer a memory hook when useful.
${lang === "ar" ? "Reply in simple Egyptian Arabic (عامية مصرية) but keep all medical terms in English." : "Reply in clear English unless the student writes in Arabic — then reply in Egyptian Arabic with English medical terms."}

LECTURE PAGES:
${src}`;
  const contents = [...history.slice(-10).map((m) => ({ role: m.role, parts: [{ text: m.text }] })), { role: "user", parts: [{ text: question }] }];
  const resp = await call(model, { systemInstruction: { parts: [{ text: sys }] }, contents, generationConfig: { temperature: 0.4 } }, { signal });
  return textOf(resp).trim();
}
