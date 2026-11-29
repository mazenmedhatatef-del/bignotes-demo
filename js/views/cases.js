import { db, logActivity } from "../db.js";
import { icon, esc, $, $$, emptyState, subjectBadge, confirmDialog, haptic, pct, ring } from "../ui.js";
import { subjectsMap, docsMap } from "./common.js";
import { go } from "../app.js";
import { openLabs, refLabel } from "../labs.js";
import { PROFILE } from "../profile.js";
import { recordAttempt } from "../cloud.js";

const L = "ABCDEFGH";

export async function render(el, [docId = ""]) {
  const [{ list: subjects, map: smap }, { map: dmap }, all] = await Promise.all([subjectsMap(), docsMap(), db.all("cases")]);
  let subj = "";
  const draw = () => {
    const list = all
      .filter((c) => (!docId || c.docId === docId) && (!subj || c.subjectId === subj))
      .sort((a, b) => (a.attempts ? 1 : 0) - (b.attempts ? 1 : 0) || b.createdAt - a.createdAt);
    el.innerHTML = `<div class="page">
      <header class="page-head">
        <div><div class="eyebrow">Practice</div><h1 class="h1" style="margin-top:6px">${esc(PROFILE.casesLabel)}</h1>
        <p class="small faint" style="margin-top:6px">${docId && dmap[docId] ? `From ${esc(dmap[docId].name)} · <a href="#/cases" style="color:var(--primary)">show all</a>` : "Patients built from your lectures — work through them step by step."}</p></div>
        ${all.length ? `<div class="actions"><select class="select" id="sf" style="width:auto"><option value="">All subjects</option>${subjects.map((s) => `<option value="${s.id}" ${s.id === subj ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></div>` : ""}
      </header>
      ${
        !list.length
          ? `<div class="card">${emptyState("case", "No cases yet", "When you generate from a lecture, keep <b>Cases</b> switched on to get patient scenarios tied to that content.", `<a class="btn primary" href="#/library">${icon("library")} Go to Library</a>`)}</div>`
          : `<div class="grid grid-auto">${list
              .map(
                (c, n) => `<div class="card interactive subject-card" data-open="${c.id}" role="button" tabindex="0" style="--c:${smap[c.subjectId]?.color || "var(--primary)"}">
              <div class="row between"><div class="subject-glyph">${icon("case", 22)}</div>
                ${c.attempts ? `<span class="badge ${c.best >= 70 ? "green" : "amber"}">best ${c.best}%</span>` : `<span class="badge blue">new</span>`}</div>
              <div><div class="row wrap" style="gap:6px;margin-bottom:8px">${subjectBadge(smap[c.subjectId])}<span class="badge">${c.steps.length} steps</span></div>
              <div class="small muted" style="display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(c.presentation)}</div>
              ${c.attempts ? `<div class="xs faint" style="margin-top:6px">${esc(c.title)}</div>` : ""}</div>
              </div>`
              )
              .join("")}</div>`
      }
    </div>`;
    const sf = $("#sf", el);
    if (sf) sf.onchange = (e) => ((subj = e.target.value), draw());
    $$("[data-open]", el).forEach((b) => {
      b.onclick = () => go("case/" + b.dataset.open);
      b.onkeydown = (e) => e.key === "Enter" && go("case/" + b.dataset.open);
    });
  };
  draw();
}

export async function renderCase(el, [id]) {
  const c = await db.get("cases", id);
  if (!c) return go("cases");
  const [{ map: smap }, { map: dmap }] = await Promise.all([subjectsMap(), docsMap()]);
  const answers = [];
  let step = 0; // index of the active step
  let done = false;

  function draw() {
    const steps = c.steps.slice(0, step + 1);
    const finishedAll = answers.length === c.steps.length;
    const correct = answers.filter((a, k) => a === c.steps[k].answerIndex).length;
    el.innerHTML = `<div class="page"><div class="quiz">
      <div class="quiz-top">
        <a class="icon-btn" href="#/cases" aria-label="Close case">${icon("x")}</a>
        <div class="grow"><div class="row between xs faint" style="margin-bottom:6px"><span>Clinical case</span><span class="tabular">Step ${Math.min(step + 1, c.steps.length)} of ${c.steps.length}</span></div>
        <div class="bar"><i style="width:${(answers.length / c.steps.length) * 100}%;background:var(--violet)"></i></div></div>
        <button class="btn ghost sm" id="labs" aria-label="${refLabel}">${icon("flask", 16)}<span class="hide-sm">${refLabel}</span></button>
      </div>

      <div class="card card-hero pad-lg">
        <div class="row wrap" style="gap:6px;margin-bottom:14px">${subjectBadge(smap[c.subjectId])}<span class="badge violet">${icon("case", 12)} Patient</span></div>
        <p class="qstem">${esc(c.presentation)}</p>
        ${c.vitals?.length ? `<div class="vitals" style="margin-top:18px">${c.vitals.map((v) => `<div class="vital"><span class="xs faint">${esc(v.label)}</span><b>${esc(v.value)}</b></div>`).join("")}</div>` : ""}
      </div>

      <div class="case-timeline" style="margin-top:24px">
        ${steps
          .map((s, k) => {
            const a = answers[k];
            const answered = a !== undefined;
            return `<div class="case-step ${answered ? "done" : ""}">
            <div class="card">
              ${s.reveal ? `<div class="small" style="padding:12px 14px;border-radius:12px;background:var(--surface-2);margin-bottom:14px;white-space:pre-wrap">${icon("eye", 14, 'style="display:inline;vertical-align:-2px;color:var(--violet)"')} ${esc(s.reveal)}</div>` : ""}
              <div style="font-weight:600;font-size:1.05rem;line-height:1.55">${esc(s.prompt)}</div>
              <div class="options" style="margin-top:14px">${s.options
                .map((o, j) => {
                  let cls = "";
                  if (answered) cls = j === s.answerIndex ? "correct" : j === a ? "wrong" : "dimmed";
                  return `<button class="option ${cls}" data-step="${k}" data-o="${j}" ${answered ? "disabled" : ""}><span class="key">${L[j]}</span>
                  <span class="grow">${esc(o.text)}${answered && (j === s.answerIndex || j === a) ? `<span class="opt-exp">${esc(o.explanation)}</span>` : ""}</span></button>`;
                })
                .join("")}</div>
            </div></div>`;
          })
          .join("")}
      </div>

      ${
        answers.length === step + 1 && !finishedAll
          ? `<div class="quiz-nav"><div class="grow"></div><button class="btn primary lg" id="cont">Continue ${icon("right", 16)}</button></div>`
          : ""
      }
      ${
        finishedAll
          ? `<div class="card pad-lg" style="margin-top:24px;border-color:color-mix(in srgb,var(--violet) 40%,transparent)">
          <div class="row" style="gap:24px;flex-wrap:wrap">
            <div style="position:relative">${ring(correct / c.steps.length, { size: 110, stroke: 10, color: "var(--violet)" })}
              <div style="position:absolute;inset:0;display:grid;place-items:center" class="stat-value">${correct}/${c.steps.length}</div></div>
            <div class="grow stack-sm"><div class="eyebrow">Diagnosis</div><h2 class="h1" style="font-size:2rem">${esc(c.diagnosis)}</h2>
            <div class="xs faint">${esc(c.title)} · ${esc(dmap[c.docId]?.name || "")} p.${c.page}</div></div>
          </div>
          <div class="divider"></div>
          <div class="eyebrow" style="margin-bottom:10px">Teaching points</div>
          <ul class="stack-sm" style="padding-left:1.2em;margin:0">${c.teachingPoints.map((t) => `<li class="small">${esc(t)}</li>`).join("")}</ul>
          <div class="row" style="margin-top:20px"><a class="btn primary" href="#/cases">More cases</a><button class="btn" id="again">${icon("reset", 16)} Redo</button></div>
        </div>`
          : ""
      }
    </div></div>`;

    $$("[data-o]", el).forEach((b) => (b.onclick = () => answer(+b.dataset.step, +b.dataset.o)));
    $("#labs", el).onclick = openLabs;
    const ct = $("#cont", el);
    if (ct)
      ct.onclick = () => {
        step++;
        draw();
        requestAnimationFrame(() => el.querySelectorAll(".case-step")[step]?.scrollIntoView({ behavior: "smooth", block: "start" }));
      };
    const ag = $("#again", el);
    if (ag) ag.onclick = () => go("case/" + id + "/" + Date.now());
  }

  async function answer(k, j) {
    if (answers[k] !== undefined || k !== step) return;
    answers[k] = j;
    haptic(j === c.steps[k].answerIndex ? 10 : 25);
    if (answers.length === c.steps.length && !done) {
      done = true;
      const correct = answers.filter((a, n) => a === c.steps[n].answerIndex).length;
      const score = pct(correct, c.steps.length);
      c.attempts = (c.attempts || 0) + 1;
      c.best = Math.max(c.best ?? 0, score);
      await db.put("cases", c);
      await logActivity({ type: "case", subjectId: c.subjectId, count: c.steps.length, correct });
      recordAttempt({ item_id: c.id, lesson_id: c.docId, kind: "case", correct: correct === c.steps.length, seconds: 0 });
    }
    draw();
  }
  draw();
}
