// Bulk generate — e.g. "5 MCQs for each of my 11 lectures" in one go.
import { db, uid } from "../db.js";
import { icon, esc, $, $$, toast, modal, plural, confetti, banner, german } from "../ui.js";
import { openPdf } from "../pdf.js";
import { buildChunks, generateChunk } from "../ai.js";
import { newCardState } from "../fsrs.js";
import { settings } from "../db.js";
import { subjectsMap } from "./common.js";
import { go, session } from "../app.js";

/** Split n items across chunks by weight so the total is exactly n. */
function split(n, weights) {
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (n * w) / total);
  const out = raw.map(Math.floor);
  let left = n - out.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => [r - Math.floor(r), i])
    .sort((a, b) => b[0] - a[0])
    .forEach(([, i]) => {
      if (left > 0) {
        out[i]++;
        left--;
      }
    });
  return out;
}

export async function openBulk(onlySubjectId = "") {
  if (!settings.get().apiKey) {
    toast("Add your free Gemini key in Settings first", "error");
    return go("settings");
  }
  const { list: subjects, map: smap } = await subjectsMap();
  const docs = (await db.all("docs")).filter((d) => !onlySubjectId || d.subjectId === onlySubjectId);
  if (!docs.length) return toast("Upload some lecture PDFs first", "error");
  const qs = await db.all("questions");
  const qCount = (id) => qs.filter((q) => q.docId === id).length;
  const ordered = subjects.flatMap((s) => docs.filter((d) => d.subjectId === s.id).sort((a, b) => a.addedAt - b.addedAt));

  const cfg = await modal({
    title: "Generate for many lectures",
    wide: true,
    body: `<div class="stack">
      <p class="small muted">Pick lectures and how much to make for <b>each one</b>. Questions cover the whole lecture.</p>
      <div class="grid grid-4" style="gap:10px">
        <div class="field"><label for="bq">MCQs each</label><input class="input tabular" id="bq" type="number" inputmode="numeric" min="0" max="40" value="5"></div>
        <div class="field"><label for="bc">Flashcards each</label><input class="input tabular" id="bc" type="number" inputmode="numeric" min="0" max="60" value="0"></div>
        <div class="field"><label for="bk">Cases each</label><input class="input tabular" id="bk" type="number" inputmode="numeric" min="0" max="5" value="0"></div>
        <div class="field"><span class="label">Notes sheet</span><label class="row" style="min-height:44px;gap:10px"><span class="switch"><input type="checkbox" id="bn" aria-label="Notes sheet for each lecture"><span></span></span><span class="small faint">1 per lecture</span></label></div>
      </div>
      <div class="row between"><span class="label">Lectures <span class="faint" id="bsel"></span></span>
        <div class="row" style="gap:6px"><button class="btn ghost sm" id="ball">All</button><button class="btn ghost sm" id="bnew">Only without questions</button><button class="btn ghost sm" id="bnone">None</button></div></div>
      <div class="stack-sm" style="max-height:44dvh;overflow:auto;padding-right:4px">${ordered
        .map(
          (d) => `<label class="doc-row" style="cursor:pointer;padding:12px 14px">
          <input type="checkbox" class="bdoc" value="${d.id}" ${qCount(d.id) ? "" : "checked"} style="width:20px;height:20px;accent-color:var(--primary)">
          <span class="dot" style="background:${smap[d.subjectId]?.color}"></span>
          <span class="grow" style="min-width:0"><b style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</b>
          <span class="xs faint">${esc(smap[d.subjectId]?.name || "")} · ${d.pages} pages · ${qCount(d.id)} MCQs so far</span></span></label>`
        )
        .join("")}</div>
    </div>`,
    onMount(root) {
      const boxes = () => $$(".bdoc", root);
      const count = () => ($("#bsel", root).textContent = `(${boxes().filter((b) => b.checked).length} selected)`);
      boxes().forEach((b) => (b.onchange = count));
      $("#ball", root).onclick = () => (boxes().forEach((b) => (b.checked = true)), count());
      $("#bnone", root).onclick = () => (boxes().forEach((b) => (b.checked = false)), count());
      $("#bnew", root).onclick = () => (boxes().forEach((b) => (b.checked = !qCount(b.value))), count());
      if (!boxes().some((b) => b.checked)) boxes().forEach((b) => (b.checked = true));
      count();
    },
    actions: [
      { label: "Cancel", kind: "ghost", value: () => null },
      {
        label: "Generate",
        kind: "primary",
        value: (root) => {
          const ids = $$(".bdoc", root).filter((b) => b.checked).map((b) => b.value);
          const n = (id, max) => Math.max(0, Math.min(max, parseInt($(id, root).value) || 0));
          const want = { mcqs: n("#bq", 40), flashcards: n("#bc", 60), cases: n("#bk", 5), notes: $("#bn", root).checked ? 1 : 0 };
          if (!ids.length) return toast("Pick at least one lecture", "error"), false;
          if (!(want.mcqs + want.flashcards + want.cases + want.notes)) return toast("Choose something to make", "error"), false;
          return { ids, want };
        },
      },
    ],
  });
  if (cfg) run(cfg, ordered, smap);
}

async function run({ ids, want }, ordered, smap) {
  const list = ordered.filter((d) => ids.includes(d.id));
  const started = Date.now();
  const abort = new AbortController();
  const status = Object.fromEntries(list.map((d) => [d.id, { s: "wait", n: 0 }]));
  const totals = { mcqs: 0, flashcards: 0, cases: 0, notes: 0 };

  const host = document.createElement("div");
  host.className = "modal-backdrop";
  host.innerHTML = `<div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="btitle"><div class="modal-head"><div>
      <div class="eyebrow" style="color:var(--primary)">${icon("sparkles", 14, 'style="display:inline;vertical-align:-2px"')} Working</div>
      <h2 class="h2" id="btitle" style="margin-top:4px">Building your question bank</h2>
      <p class="xs faint" style="margin-top:4px">Keep the app open. Free-tier pauses are handled automatically.</p></div></div>
    <div class="bar"><i id="bbar" style="width:2%"></i></div>
    <p class="small tabular" id="btot" style="margin:10px 0 14px"></p>
    <div class="stack-sm" id="blist" style="max-height:46dvh;overflow:auto"></div>
    <div class="modal-foot" id="bfoot"><button class="btn ghost" id="bstop">Stop</button></div></div>`;
  document.body.appendChild(host);
  $("#bstop", host).onclick = () => abort.abort();

  const paint = (msg = "") => {
    const done = list.filter((d) => ["done", "err"].includes(status[d.id].s)).length;
    $("#bbar", host).style.width = `${Math.max(2, (done / list.length) * 100)}%`;
    $("#btot", host).innerHTML = `<b>${done}/${list.length}</b> lectures · ${totals.mcqs} MCQs${totals.flashcards ? ` · ${totals.flashcards} cards` : ""}${totals.cases ? ` · ${totals.cases} cases` : ""}${totals.notes ? ` · ${totals.notes} notes` : ""}${msg ? ` · <span style="color:var(--warning)">${esc(msg)}</span>` : ""}`;
    $("#blist", host).innerHTML = list
      .map((d) => {
        const st = status[d.id];
        const ic =
          st.s === "done"
            ? icon("check", 18, 'style="color:var(--success)"')
            : st.s === "err"
              ? icon("alert", 18, 'style="color:var(--danger)"')
              : st.s === "work"
                ? icon("reset", 18, 'class="spin" style="color:var(--primary)"')
                : `<span class="dot" style="background:var(--surface-3);width:14px;height:14px"></span>`;
        return `<div class="row" style="gap:12px;padding:8px 4px">${ic}<span class="grow small" style="min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</span>
          <span class="xs ${st.s === "err" ? "" : "faint"}" style="${st.s === "err" ? "color:var(--danger)" : ""}">${st.s === "done" ? `${st.n} items` : st.s === "err" ? esc(st.msg) : st.s === "work" ? esc(st.msg || "writing…") : "waiting"}</span></div>`;
      })
      .join("");
  };
  paint();

  for (const d of list) {
    if (abort.signal.aborted) break;
    status[d.id] = { s: "work", n: 0, msg: "reading PDF…" };
    paint();
    let pdf;
    try {
      const blobRow = await db.get("blobs", d.id);
      pdf = await openPdf(blobRow.blob);
      // whole lecture in as few requests as possible (Flash has a huge context window)
      const chunks = await buildChunks(pdf, 1, pdf.numPages, { maxChars: 120000, maxPages: 120, imgW: 1000 });
      const w = chunks.map((c) => c.chars);
      const per = {
        mcqs: split(want.mcqs, w),
        flashcards: split(want.flashcards, w),
        cases: split(want.cases, w),
        notes: split(want.notes ? chunks.length : 0, w),
      };
      const existing = new Set((await db.by("questions", "docId", d.id)).map((q) => q.stem.trim().toLowerCase()));
      for (let i = 0; i < chunks.length; i++) {
        const ch = chunks[i];
        const wc = { mcqs: per.mcqs[i], flashcards: per.flashcards[i], cases: per.cases[i], notes: per.notes[i] };
        if (!(wc.mcqs + wc.flashcards + wc.cases + wc.notes)) continue;
        status[d.id].msg = chunks.length > 1 ? `writing part ${i + 1}/${chunks.length}…` : "writing…";
        paint();
        const out = await generateChunk(ch, wc, {
          docName: d.name,
          signal: abort.signal,
          onWait: (s) => {
            status[d.id].msg = `free-tier pause ${s}s`;
            paint(`pausing ${s}s for the free tier`);
          },
        });
        const base = { docId: d.id, subjectId: d.subjectId, createdAt: Date.now() };
        const fixPage = (p) => (ch.pages.includes(p) ? p : ch.pages[0]);
        const qn = out.mcqs
          .filter((q) => !existing.has(q.stem.trim().toLowerCase()))
          .slice(0, wc.mcqs)
          .map((q) => ({ ...base, id: uid(), ...q, page: fixPage(q.page), stats: { attempts: 0, correct: 0, lastWrong: false, lastAt: 0 }, flagged: false }));
        const cn = out.flashcards.slice(0, wc.flashcards).map((c) => ({ ...base, id: uid(), ...c, page: fixPage(c.page), srs: newCardState(), suspended: false }));
        const kn = out.cases.slice(0, wc.cases).map((c) => ({ ...base, id: uid(), ...c, page: fixPage(c.page), attempts: 0, best: null }));
        const nn = out.notes.map((n) => ({ ...base, id: uid(), ...n, pageFrom: ch.pages[0], pageTo: ch.pages.at(-1) }));
        if (qn.length) await db.putMany("questions", qn);
        if (cn.length) await db.putMany("cards", cn);
        if (kn.length) await db.putMany("cases", kn);
        if (nn.length) await db.putMany("notes", nn);
        totals.mcqs += qn.length;
        totals.flashcards += cn.length;
        totals.cases += kn.length;
        totals.notes += nn.length;
        status[d.id].n += qn.length + cn.length + kn.length + nn.length;
        const gp = new Set(d.generatedPages || []);
        ch.pages.forEach((p) => gp.add(p));
        d.generatedPages = [...gp].sort((a, b) => a - b);
        await db.put("docs", d);
      }
      status[d.id].s = "done";
    } catch (e) {
      if (e.name === "AbortError") {
        status[d.id] = { s: "err", msg: "stopped" };
        break;
      }
      console.error(e);
      status[d.id] = { s: "err", msg: e.message?.slice(0, 80) || "failed" };
      // a bad key or exhausted daily quota won't fix itself — stop early
      if (["nokey", "badkey"].includes(e.code)) break;
    } finally {
      pdf?.destroy?.();
    }
    paint();
  }
  paint();

  const ok = list.filter((d) => status[d.id].s === "done").length;
  $("#btitle", host).textContent = ok === list.length ? "All done" : `Finished ${ok} of ${list.length}`;
  host.querySelector(".eyebrow").innerHTML = `${icon("check", 14, 'style="display:inline;vertical-align:-2px"')} ${ok === list.length ? "Complete" : "Partly complete"}`;
  $("#bfoot", host).innerHTML = `<button class="btn ghost" id="bclose">Close</button>${totals.mcqs ? `<button class="btn primary" id="bquiz">${icon("play", 16)} Quiz all ${totals.mcqs} now</button>` : ""}`;
  $("#bclose", host).onclick = () => {
    host.remove();
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  const bq = $("#bquiz", host);
  if (bq)
    bq.onclick = () => {
      host.remove();
      session.quiz = { mode: "tutor", filter: "all", count: 0, since: started };
      go("quiz/" + Date.now());
    };
  if (totals.mcqs + totals.flashcards) {
    confetti();
    banner(german() ? "Fertig!" : "Done!", `${plural(ok, "lecture")} ready`);
  }
}
