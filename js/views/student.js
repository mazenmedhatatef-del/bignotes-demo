// Student: the teacher's online exams (timed, one submission) and the class leaderboard.
import { icon, esc, $, $$, toast, emptyState, confirmDialog, confetti } from "../ui.js";
import { S, me } from "../cloud.js";
import { isAr } from "../i18n.js";
import { boardHTML } from "./teacher.js";

const L = (a, e) => (isAr() ? a : e);

export async function exams(el) {
  el.innerHTML = `<div class="page"><div class="shimmer" style="height:120px;border-radius:20px"></div></div>`;
  try {
    const [list, mine] = await Promise.all([S.exams(), S.myResults()]);
    const done = Object.fromEntries(mine.map((r) => [r.exam_id, r]));
    el.innerHTML = `<div class="page"><header class="page-head"><div><div class="eyebrow">${esc(me()?.teacher_name || "")}</div><h1 class="h1" style="margin-top:6px">${L("الامتحانات", "Exams")}</h1></div></header>
      ${list.length ? `<div class="grid grid-3">${list.map((x) => {
        const r = done[x.id];
        return `<${r ? "div" : "a"} class="card ${r ? "" : "interactive"} pad" ${r ? "" : `href="#/exam/${x.id}"`}>
          <div class="row between"><span class="badge ${r ? "green" : "amber"}">${r ? L("اتسلّم", "Submitted") : L("متاح", "Open")}</span><span class="xs faint">${x.duration_min} ${L("دقيقة", "min")}</span></div>
          <h3 class="h3" dir="auto" style="margin-top:10px">${esc(x.title)}</h3>
          <div class="small muted" style="margin-top:6px">${x.item_ids.length} ${L("سؤال", "questions")}${r ? ` · ${L("درجتك", "Your score")} <b>${r.score}/${r.total}</b>` : ""}</div></${r ? "div" : "a"}>`;
      }).join("")}</div>` : `<div class="card">${emptyState("target", L("مفيش امتحانات دلوقتي", "No exams right now"), L("لما المدرس يفتح امتحان هيظهر هنا.", "When your teacher opens an exam it shows up here."))}</div>`}</div>`;
  } catch (e) {
    el.innerHTML = `<div class="page"><div class="callout warn">${icon("alert")}<div>${esc(e.message)}</div></div></div>`;
  }
}

export async function take(el, [id]) {
  const list = await S.exams();
  const x = list.find((e) => e.id === id);
  if (!x) return (location.hash = "#/exams");
  const mine = await S.myResults();
  if (mine.some((r) => r.exam_id === id)) return (location.hash = "#/exams");
  const all = await (await import("../cloud.js")).supa().then((c) => c.from("items").select("id,data").in("id", x.item_ids));
  const qs = x.item_ids.map((i) => all.data?.find((q) => q.id === i)).filter(Boolean);
  const started = Number(sessionStorage.getItem("exam." + id) || Date.now());
  sessionStorage.setItem("exam." + id, String(started));
  const answers = JSON.parse(sessionStorage.getItem("examAns." + id) || "{}");
  const letters = qs.some((q) => /[؀-ۿ]/.test(q.data.stem)) ? "أبجده" : "ABCDE";

  el.innerHTML = `<div class="page narrow">
    <div class="exam-top card"><div class="grow"><b dir="auto">${esc(x.title)}</b><div class="xs faint"><span id="answered">0</span>/${qs.length} ${L("متجاوب", "answered")}</div></div>
      <div class="exam-timer" id="timer">--:--</div><button class="btn primary" id="submit">${L("سلّم", "Submit")}</button></div>
    <div class="stack" style="margin-top:16px">${qs.map((q, i) => `<section class="card pad-lg" data-q="${q.id}"><div class="qstem" dir="auto">${i + 1}. ${esc(q.data.stem)}</div>
      <div class="options" dir="auto">${q.data.options.map((o, k) => `<button class="option ${answers[q.id] === k ? "picked" : ""}" data-k="${k}"><span class="key">${letters[k]}</span><span class="grow">${esc(o.text)}</span></button>`).join("")}</div></section>`).join("")}</div>
  </div>`;
  const count = () => ($("#answered", el).textContent = Object.keys(answers).length);
  count();
  el.onclick = (e) => {
    const b = e.target.closest(".option");
    if (!b) return;
    const sec = b.closest("[data-q]");
    answers[sec.dataset.q] = +b.dataset.k;
    sessionStorage.setItem("examAns." + id, JSON.stringify(answers));
    $$(".option", sec).forEach((o) => o.classList.toggle("picked", o === b));
    count();
  };
  let sent = false;
  const submit = async (auto = false) => {
    if (sent) return;
    if (!auto && Object.keys(answers).length < qs.length && !(await confirmDialog(L("تسلّم دلوقتي؟", "Submit now?"), L(`فيه ${qs.length - Object.keys(answers).length} سؤال لسه مجاوبتش عليهم.`, `${qs.length - Object.keys(answers).length} questions are unanswered.`), { danger: false, ok: L("سلّم", "Submit") }))) return;
    sent = true;
    clearInterval(tick);
    const score = qs.filter((q) => answers[q.id] === q.data.answerIndex).length;
    try {
      await S.submitExam({ exam_id: id, score, total: qs.length, answers });
      sessionStorage.removeItem("exam." + id);
      sessionStorage.removeItem("examAns." + id);
    } catch (e) {
      sent = false;
      return toast(e.message, "error", 5000);
    }
    if (score / qs.length >= 0.75) confetti();
    // review
    el.innerHTML = `<div class="page narrow"><section class="card pad-lg" style="text-align:center"><div class="eyebrow">${L("درجتك", "Your score")}</div>
      <div class="display" style="font-size:3.4rem">${score}<span class="faint">/${qs.length}</span></div><p class="muted">${esc(x.title)}</p></section>
      <div class="stack" style="margin-top:16px">${qs.map((q, i) => {
        const a = answers[q.id];
        return `<section class="card pad"><div class="qstem" dir="auto">${i + 1}. ${esc(q.data.stem)}</div><div class="options" dir="auto">${q.data.options.map((o, k) => `<div class="option ${k === q.data.answerIndex ? "correct" : k === a ? "wrong" : "dimmed"}"><span class="key">${letters[k]}</span><span class="grow">${esc(o.text)}${k === q.data.answerIndex && o.explanation ? `<span class="opt-exp">${esc(o.explanation)}</span>` : ""}</span></div>`).join("")}</div></section>`;
      }).join("")}</div><a class="btn primary lg block" href="#/exams" style="margin-top:16px">${L("رجوع", "Back")}</a></div>`;
  };
  $("#submit", el).onclick = () => submit(false);
  const end = started + x.duration_min * 60000;
  const tick = setInterval(() => {
    const left = Math.max(0, end - Date.now());
    const t = $("#timer", el);
    if (!t) return clearInterval(tick);
    t.textContent = `${String(Math.floor(left / 60000)).padStart(2, "0")}:${String(Math.floor((left % 60000) / 1000)).padStart(2, "0")}`;
    t.classList.toggle("low", left < 60000);
    if (!left) {
      toast(L("الوقت خلص، اتسلّم لوحده", "Time's up, submitted"), "info");
      submit(true);
    }
  }, 500);
  return () => clearInterval(tick);
}

export async function board(el) {
  el.innerHTML = `<div class="page"><div class="shimmer" style="height:120px;border-radius:20px"></div></div>`;
  try {
    const rows = await S.leaderboard();
    el.innerHTML = `<div class="page"><header class="page-head"><div><div class="eyebrow">${L("آخر ٧ أيام", "Last 7 days")}</div><h1 class="h1" style="margin-top:6px">${L("الأوائل", "Leaderboard")}</h1>
      <p class="small faint" style="margin-top:6px">${L("كل إجابة صح = ١٠ نقط. كل درجة في امتحان = ٥ نقط.", "Each correct answer = 10 points. Each exam mark = 5 points.")}</p></div></header>${boardHTML(rows, me()?.student_id)}</div>`;
  } catch (e) {
    el.innerHTML = `<div class="page"><div class="callout warn">${icon("alert")}<div>${esc(e.message)}</div></div></div>`;
  }
}
