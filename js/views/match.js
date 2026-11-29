// Match — timed tap-to-pair game built from your flashcards (inspired by Quizlet's Match).
import { db, logActivity } from "../db.js";
import { icon, esc, $, $$, emptyState, haptic, confetti, german } from "../ui.js";
import { PROFILE } from "../profile.js";
import { subjectsMap, shuffle } from "./common.js";

const PAIRS = 6;
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

export async function render(el, [subjectId = ""]) {
  const [{ list: subjects, map: smap }, all] = await Promise.all([subjectsMap(), db.all("cards")]);
  const pool = all.filter((c) => !c.suspended && (!subjectId || c.subjectId === subjectId) && c.back.length <= 140);
  const bestKey = PROFILE.ns + ".match.best." + (subjectId || "all");

  if (pool.length < 3) {
    el.innerHTML = `<div class="page"><div class="card">${emptyState("cards", "Not enough cards", "Match needs at least 3 flashcards with short answers. Generate some from a lecture first.", `<a class="btn primary" href="#/cards">Back to flashcards</a>`)}</div></div>`;
    return;
  }

  let timer, started, matched, picked, tiles, penalty;

  function setup() {
    const chosen = shuffle(pool).slice(0, Math.min(PAIRS, pool.length));
    tiles = shuffle(
      chosen.flatMap((c) => [
        { id: c.id, side: "f", text: clip(c.front, 110) },
        { id: c.id, side: "b", text: clip(c.back, 110) },
      ])
    );
    matched = 0;
    picked = null;
    penalty = 0;
    started = 0;
    draw();
  }

  function elapsed() {
    return started ? (Date.now() - started) / 1000 + penalty : 0;
  }

  function draw() {
    const best = parseFloat(localStorage.getItem(bestKey) || "0");
    el.innerHTML = `<div class="page">
      <header class="page-head">
        <div><div class="eyebrow">Game</div><h1 class="h1" style="margin-top:6px">Match</h1>
        <p class="small faint" style="margin-top:6px">Tap a question, then its answer. Wrong pairs add 1 second.${best ? ` Best: <b>${best.toFixed(1)}s</b>` : ""}</p></div>
        <div class="actions">
          <select class="select" id="ms" style="width:auto" aria-label="Subject"><option value="">All subjects</option>${subjects
            .map((s) => `<option value="${s.id}" ${s.id === subjectId ? "selected" : ""}>${esc(s.name)}</option>`)
            .join("")}</select>
          <div class="badge teal tabular" style="min-height:44px;padding:0 18px;font-size:1.1rem" id="clock">0.0s</div>
        </div>
      </header>
      <div class="match-grid">${tiles
        .map((t, i) => `<button class="tile ${t.side === "b" ? "back-side" : ""}" data-i="${i}">${esc(t.text)}</button>`)
        .join("")}</div>
    </div>`;
    $("#ms", el).onchange = (e) => (location.hash = "#/match/" + e.target.value);
    $$("[data-i]", el).forEach((b) => (b.onclick = () => tap(+b.dataset.i, b)));
  }

  function tap(i, btn) {
    if (!started) {
      started = Date.now();
      timer = setInterval(() => {
        const c = $("#clock", el);
        if (c) c.textContent = elapsed().toFixed(1) + "s";
      }, 100);
    }
    if (picked === null) {
      picked = i;
      btn.classList.add("sel");
      haptic(5);
      return;
    }
    if (picked === i) {
      btn.classList.remove("sel");
      picked = null;
      return;
    }
    const a = tiles[picked];
    const b = tiles[i];
    const aBtn = el.querySelector(`[data-i="${picked}"]`);
    if (a.id === b.id && a.side !== b.side) {
      aBtn.classList.add("gone");
      btn.classList.add("gone");
      matched++;
      haptic(10);
      if (matched === tiles.length / 2) win();
    } else {
      penalty += 1;
      haptic([20, 30, 20]);
      [aBtn, btn].forEach((x) => {
        x.classList.remove("sel");
        x.classList.add("bad");
        setTimeout(() => x.classList.remove("bad"), 400);
      });
    }
    aBtn.classList.remove("sel");
    picked = null;
  }

  async function win() {
    clearInterval(timer);
    const t = elapsed();
    const prev = parseFloat(localStorage.getItem(bestKey) || "0");
    const record = !prev || t < prev;
    if (record) {
      localStorage.setItem(bestKey, t.toFixed(2));
      setTimeout(() => confetti(), 380);
    }
    await logActivity({ type: "card", subjectId: subjectId || null, count: tiles.length / 2, correct: tiles.length / 2, seconds: Math.round(t) });
    setTimeout(() => {
      el.innerHTML = `<div class="page"><div class="card card-hero pad-lg" style="max-width:560px;margin:40px auto;text-align:center">
        <div style="margin:0 auto 16px;width:72px;height:72px;border-radius:24px;background:var(--primary-soft);color:var(--primary);display:grid;place-items:center">${icon("award", 34)}</div>
        <h1 class="display" style="font-size:3.2rem">${t.toFixed(1)}s</h1>
        <p class="muted" style="margin-top:8px">${record ? (german() ? "Neuer Rekord! New personal best" : "New personal best!") : `Best: ${prev.toFixed(1)}s`}${subjectId ? ` · ${esc(smap[subjectId]?.name || "")}` : ""}</p>
        <div class="row" style="justify-content:center;margin-top:24px"><button class="btn primary lg" id="again">${icon("reset", 18)} Play again</button><a class="btn lg" href="#/cards">Done</a></div>
      </div></div>`;
      $("#again", el).onclick = setup;
    }, 350);
  }

  setup();
  return () => clearInterval(timer);
}
