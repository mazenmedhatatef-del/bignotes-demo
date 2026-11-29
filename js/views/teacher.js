// Teacher dashboard: overview, lessons (generate → review → publish), students & codes,
// exams (online + paper), leaderboard, parent reports.
import { icon, esc, $, $$, toast, modal, confirmDialog, emptyState, pct, relDays } from "../ui.js";
import { T, me, updateTeacher } from "../cloud.js";
import { db } from "../db.js";
import { isAr } from "../i18n.js";
import { printExam, printCodes } from "../print.js";

const ar = () => isAr();
const L = (a, e) => (ar() ? a : e);
const LETTERS = () => (ar() ? "أبجده" : "ABCDE");
const DAY = 864e5;
const appLink = () => location.origin + location.pathname.replace(/index\.html$/, "");

function head(title, sub = "", actions = "") {
  return `<header class="page-head"><div><div class="eyebrow">${esc(me()?.name || "")}</div>
    <h1 class="h1" style="margin-top:6px">${title}</h1>${sub ? `<p class="small faint" style="margin-top:6px">${sub}</p>` : ""}</div>
    <div class="actions">${actions}</div></header>`;
}
const loading = (el) => (el.innerHTML = `<div class="page"><div class="shimmer" style="height:120px;border-radius:20px"></div></div>`);
function fail(el, e) {
  console.error(e);
  el.innerHTML = `<div class="page"><div class="callout warn">${icon("alert")}<div><b>${L("حصلت مشكلة", "Something went wrong")}</b><br>${esc(e.message)}</div></div></div>`;
}

// ───────── stats helpers ─────────
function statsBy(attempts, keyFn) {
  const m = {};
  for (const a of attempts) {
    const k = keyFn(a);
    if (!k) continue;
    const s = (m[k] ||= { n: 0, ok: 0, last: 0 });
    s.n++;
    if (a.correct) s.ok++;
    s.last = Math.max(s.last, Date.parse(a.created_at));
  }
  return m;
}
const egPhone = (p) => {
  const d = String(p || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0") && d.length === 11) return "2" + d;
  if (d.length === 10 && d.startsWith("1")) return "20" + d;
  return d;
};
function reportText(s, st, lastExam, weakest) {
  const t = me();
  const lines = [
    `السلام عليكم، ده تقرير الأسبوع للطالب/ة ${s.name}:`,
    `• حل ${st?.n || 0} سؤال، الصح منهم ${pct(st?.ok || 0, st?.n || 0)}%`,
    lastExam ? `• آخر امتحان (${lastExam.title}): ${lastExam.score} من ${lastExam.total}` : null,
    weakest ? `• محتاج يراجع: ${weakest}` : null,
    s.last_seen ? `• آخر مرة ذاكر على التطبيق: ${new Date(s.last_seen).toLocaleDateString("ar-EG")}` : "• لسه مدخلش التطبيق الأسبوع ده",
    ``,
    `${t?.name || ""}${t?.subject ? ` · ${t.subject}` : ""}`,
  ];
  return lines.filter((x) => x !== null).join("\n");
}
function waLink(phone, text) {
  const p = egPhone(phone);
  return p ? `https://wa.me/${p}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// ═════════ Overview ═════════
export async function home(el) {
  loading(el);
  try {
    const [students, lessons, attempts, exams, results] = await Promise.all([T.students(), T.lessons(), T.attempts(14), T.exams(), T.results()]);
    const now = Date.now();
    const week = attempts.filter((a) => now - Date.parse(a.created_at) < 7 * DAY);
    const active = new Set(week.map((a) => a.student_id));
    const byStudent = statsBy(week, (a) => a.student_id);
    const byItem = statsBy(attempts.filter((a) => a.kind === "mcq"), (a) => a.item_id);
    const hardIds = Object.entries(byItem).filter(([, s]) => s.n >= 3).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n).slice(0, 5);
    const hardItems = hardIds.length ? await T.itemsByIds(hardIds.map(([id]) => id)) : [];
    const itemMap = Object.fromEntries(hardItems.map((i) => [i.id, i]));
    const lessonMap = Object.fromEntries(lessons.map((l) => [l.id, l]));
    const attention = students
      .filter((s) => !s.last_seen || now - Date.parse(s.last_seen) > 5 * DAY || (byStudent[s.id]?.n >= 5 && byStudent[s.id].ok / byStudent[s.id].n < 0.5))
      .slice(0, 8);
    const top = students.map((s) => ({ s, st: byStudent[s.id] || { n: 0, ok: 0 } })).sort((a, b) => b.st.ok * 10 + b.st.n * 2 - (a.st.ok * 10 + a.st.n * 2)).slice(0, 5);
    const kpi = (ic, v, label, sub = "") => `<div class="card pad stat-card"><div class="row" style="gap:10px">${icon(ic, 18)}<span class="small muted">${label}</span></div>
      <div class="stat-value" style="margin-top:8px">${v}</div>${sub ? `<div class="xs faint">${sub}</div>` : ""}</div>`;

    el.innerHTML = `<div class="page">
      ${head(L("لوحة التحكم", "Dashboard"), L("كل اللي بيحصل مع طلابك في مكان واحد.", "Everything happening with your students, in one place."),
        `<a class="btn" href="#/t-students">${icon("plus", 16)} ${L("طلاب", "Students")}</a><button class="btn primary" id="newLesson">${icon("upload", 16)} ${L("درس جديد", "New lesson")}</button>`)}
      ${!students.length || !lessons.length ? onboarding(students.length, lessons.length) : ""}
      <div class="kpis">
        ${kpi("award", `${active.size}<span class="faint" style="font-size:.5em"> / ${students.length}</span>`, L("طلاب ذاكروا الأسبوع ده", "Active this week"))}
        ${kpi("questions", week.length, L("إجابات الأسبوع ده", "Answers this week"))}
        ${kpi("target", `${pct(week.filter((a) => a.correct).length, week.length)}%`, L("نسبة الصح", "Accuracy"))}
        ${kpi("library", lessons.filter((l) => l.published).length, L("دروس منشورة", "Published lessons"), `${exams.length} ${L("امتحان", "exams")} · ${results.length} ${L("نتيجة", "results")}`)}
      </div>
      <div class="grid grid-2" style="margin-top:16px">
        <section class="card pad-lg"><div class="section-head"><h2 class="h3">${L("محتاجين متابعة", "Need follow-up")}</h2><a class="small" href="#/t-students" style="color:var(--primary)">${L("كل الطلاب", "All students")}</a></div>
          ${attention.length ? `<div class="list">${attention.map((s) => {
            const st = byStudent[s.id];
            const why = !s.last_seen ? L("لسه مدخلش", "Never joined") : now - Date.parse(s.last_seen) > 5 * DAY ? L(`غايب ${Math.floor((now - Date.parse(s.last_seen)) / DAY)} يوم`, `Away ${Math.floor((now - Date.parse(s.last_seen)) / DAY)} days`) : L(`صح ${pct(st.ok, st.n)}% بس`, `Only ${pct(st.ok, st.n)}% correct`);
            return `<a class="list-row" href="#/t-student/${s.id}"><span class="avatar">${esc(s.name[0] || "?")}</span><span class="grow">${esc(s.name)}</span><span class="badge amber">${why}</span></a>`;
          }).join("")}</div>` : `<p class="small faint">${L("كله تمام، مفيش حد واقع.", "Everyone's on track.")}</p>`}</section>
        <section class="card pad-lg"><div class="section-head"><h2 class="h3">${L("الأوائل الأسبوع ده", "Top this week")}</h2><a class="small" href="#/t-board" style="color:var(--primary)">${L("الترتيب كامل", "Full board")}</a></div>
          ${top.some((x) => x.st.n) ? `<div class="list">${top.filter((x) => x.st.n).map((x, i) => `<a class="list-row" href="#/t-student/${x.s.id}"><span class="rank r${i + 1}">${i + 1}</span><span class="grow">${esc(x.s.name)}</span><span class="small muted">${x.st.ok}/${x.st.n}</span></a>`).join("")}</div>` : `<p class="small faint">${L("لما الطلبة يبدأوا يحلّوا هيظهروا هنا.", "Students appear here once they start answering.")}</p>`}</section>
      </div>
      <section class="card pad-lg" style="margin-top:16px"><h2 class="h3">${L("أصعب الأسئلة على طلابك", "Hardest questions for your students")}</h2>
        <p class="small faint" style="margin:4px 0 12px">${L("دي الأسئلة اللي أغلب الطلبة غلطوا فيها، تستاهل تشرحها تاني في الحصة.", "Most students got these wrong. Worth going over in class.")}</p>
        ${hardIds.length ? `<div class="list">${hardIds.map(([id, s]) => {
          const it = itemMap[id];
          return it ? `<a class="list-row" href="#/t-lesson/${it.lesson_id}"><span class="badge red">${pct(s.ok, s.n)}%</span><span class="grow" dir="auto">${esc(it.data.stem)}</span><span class="xs faint">${esc(lessonMap[it.lesson_id]?.title || "")}</span></a>` : "";
        }).join("")}</div>` : `<p class="small faint">${L("محتاجين إجابات أكتر الأول.", "Needs a few more answers first.")}</p>`}
      </section>
      <section class="card pad-lg share-card" style="margin-top:16px"><div class="grow"><h2 class="h3">${L("لينك الطلبة", "Link for students")}</h2>
        <p class="small muted" style="margin-top:4px">${L("ابعته في جروب الواتساب. كل طالب يدخل بالكود بتاعه.", "Share it in your WhatsApp group. Each student joins with their own code.")}</p>
        <code class="link-box" dir="ltr">${esc(appLink())}</code></div>
        <div class="row wrap"><button class="btn" id="copyLink">${icon("file", 16)} ${L("انسخ", "Copy")}</button>
        <a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(L(`ادخلوا على التطبيق من هنا واكتبوا الكود بتاعكم:\n${appLink()}`, `Open the app here and enter your code:\n${appLink()}`))}">${icon("heart", 16)} ${L("ابعت على واتساب", "Send on WhatsApp")}</a></div></section>
    </div>`;
    $("#newLesson", el).onclick = () => newLesson();
    $("#copyLink", el).onclick = () => navigator.clipboard.writeText(appLink()).then(() => toast(L("اتنسخ", "Copied"), "success"));
    $$("[data-onb]", el).forEach((b) => (b.onclick = () => (b.dataset.onb === "lesson" ? newLesson() : (location.hash = "#/t-students"))));
  } catch (e) {
    fail(el, e);
  }
}
function onboarding(nStudents, nLessons) {
  const step = (done, n, title, text, btn) => `<div class="onb ${done ? "done" : ""}"><span class="onb-n">${done ? icon("check", 16) : n}</span><div class="grow"><b>${title}</b><div class="small muted">${text}</div></div>${done ? "" : btn}</div>`;
  return `<section class="card pad-lg onb-card"><h2 class="h3">${L("ابدأ في ٣ خطوات", "Get started in 3 steps")}</h2><div class="stack" style="margin-top:12px">
    ${step(nLessons > 0, 1, L("ارفع أول درس", "Upload your first lesson"), L("ارفع المذكرة PDF والذكاء الاصطناعي يكتب الأسئلة.", "Upload your PDF and the AI writes the questions."), `<button class="btn primary sm" data-onb="lesson">${L("ارفع", "Upload")}</button>`)}
    ${step(nStudents > 0, 2, L("ضيف طلابك", "Add your students"), L("الصق الأسامي وكل طالب ياخد كود.", "Paste names and each student gets a code."), `<button class="btn sm" data-onb="students">${L("ضيف", "Add")}</button>`)}
    ${step(false, 3, L("راجع وانشر", "Review & publish"), L("راجع الأسئلة، اعتمدها، وانشر الدرس للطلبة.", "Check the questions, approve them, publish to students."), "")}
  </div></section>`;
}

// ═════════ Lessons ═════════
export async function lessons(el) {
  loading(el);
  try {
    const [list, items, classes] = await Promise.all([T.lessons(), T.allItems(), T.classes()]);
    const cnt = (id, kind) => items.filter((i) => i.lesson_id === id && (!kind || i.kind === kind)).length;
    const appr = (id) => items.filter((i) => i.lesson_id === id && i.approved).length;
    const cls = Object.fromEntries(classes.map((c) => [c.id, c.name]));
    el.innerHTML = `<div class="page">${head(L("الدروس", "Lessons"), L("ارفع المذكرة، راجع الأسئلة، وانشرها لطلابك.", "Upload a PDF, review the questions, publish to your students."), `<button class="btn primary" id="newLesson">${icon("upload", 16)} ${L("درس جديد", "New lesson")}</button>`)}
      ${list.length ? `<div class="grid grid-3">${list.map((l) => `<a class="card interactive pad lesson-card" href="#/t-lesson/${l.id}">
        <div class="row between"><span class="badge ${l.published ? "green" : ""}">${l.published ? L("منشور", "Published") : L("مسودة", "Draft")}</span><span class="xs faint">${esc(l.class_id ? cls[l.class_id] || "" : L("كل الطلاب", "All students"))}</span></div>
        <h3 class="h3" dir="auto" style="margin-top:10px">${esc(l.title)}</h3><div class="xs faint">${esc(l.subject || "")}</div>
        <div class="small muted" style="margin-top:10px">${cnt(l.id, "mcq")} ${L("سؤال", "MCQs")} · ${cnt(l.id, "card")} ${L("كارت", "cards")} · ${cnt(l.id, "case")} ${L("مسألة", "problems")}</div>
        <div class="bar" style="margin-top:10px"><i style="width:${pct(appr(l.id), cnt(l.id))}%"></i></div><div class="xs faint" style="margin-top:4px">${appr(l.id)}/${cnt(l.id)} ${L("معتمد", "approved")}</div></a>`).join("")}</div>`
        : `<div class="card">${emptyState("library", L("لسه مفيش دروس", "No lessons yet"), L("ارفع أول مذكرة PDF وخلّي الذكاء الاصطناعي يكتب الأسئلة، وإنت تراجعها.", "Upload your first PDF; the AI drafts the questions and you review them."), `<button class="btn primary" id="newLesson2">${icon("upload")} ${L("درس جديد", "New lesson")}</button>`)}</div>`}
    </div>`;
    $("#newLesson", el).onclick = () => newLesson();
    $("#newLesson2", el)?.addEventListener("click", () => newLesson());
  } catch (e) {
    fail(el, e);
  }
}

async function newLesson() {
  const classes = await T.classes().catch(() => []);
  const t = me();
  const body = `<div class="stack">
    <div class="field"><label>${L("ملف المذكرة (PDF)", "Lesson file (PDF)")}</label><input class="input" type="file" id="nlFile" accept="application/pdf"></div>
    <div class="field"><label>${L("اسم الدرس", "Lesson title")}</label><input class="input" id="nlTitle" dir="auto" placeholder="${L("مثلًا: قانون أوم", "e.g. Ohm's law")}"></div>
    <div class="grid2"><div class="field"><label>${L("المادة", "Subject")}</label><input class="input" id="nlSubj" dir="auto" value="${esc(t?.subject || "")}"></div>
    <div class="field"><label>${L("لمين", "For")}</label><select class="select" id="nlClass"><option value="">${L("كل الطلاب", "All students")}</option>${classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div></div>
    <div class="field"><label>${L("يطلع كام", "How much to make")}</label><div class="grid4">
      <label class="mini-num">${L("أسئلة", "MCQs")}<input class="input" type="number" id="nlQ" value="15" min="0" max="60"></label>
      <label class="mini-num">${L("كروت", "Cards")}<input class="input" type="number" id="nlC" value="10" min="0" max="60"></label>
      <label class="mini-num">${L("مسائل", "Problems")}<input class="input" type="number" id="nlP" value="2" min="0" max="10"></label>
      <label class="mini-num">${L("ملخص", "Notes")}<input class="input" type="number" id="nlN" value="1" min="0" max="1"></label></div></div>
    <p class="small" id="nlMsg" style="min-height:1.4em;margin:0"></p></div>`;
  await modal({
    title: L("درس جديد", "New lesson"),
    body,
    onMount(root) {
      $("#nlFile", root).onchange = (e) => {
        const f = e.target.files[0];
        if (f && !$("#nlTitle", root).value) $("#nlTitle", root).value = f.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ");
      };
    },
    actions: [
      { label: L("إلغاء", "Cancel"), kind: "ghost", value: () => null },
      {
        label: L("ارفع وولّد الأسئلة", "Upload & generate"),
        kind: "primary",
        value: async (root) => {
          const file = $("#nlFile", root).files[0];
          const title = $("#nlTitle", root).value.trim();
          const msg = $("#nlMsg", root);
          if (!file || !title) {
            msg.style.color = "var(--danger)";
            msg.textContent = L("اختار الملف واكتب اسم الدرس.", "Choose the file and write a title.");
            return false;
          }
          const want = { mcqs: +$("#nlQ", root).value || 0, flashcards: +$("#nlC", root).value || 0, cases: +$("#nlP", root).value || 0, notes: +$("#nlN", root).value || 0 };
          $$("button", root).forEach((b) => (b.disabled = true));
          msg.style.color = "var(--muted)";
          try {
            const { openPdf } = await import("../pdf.js");
            msg.textContent = L("بقرأ الملف…", "Reading the file…");
            const pdf = await openPdf(file);
            const lesson = await T.addLesson({ title, subject: $("#nlSubj", root).value.trim(), class_id: $("#nlClass", root).value || null, pages: pdf.numPages });
            await db.put("blobs", { id: lesson.id, blob: file }); // keep the PDF on the teacher's device for "generate more"
            await generateInto(lesson, pdf, want, (t) => (msg.textContent = t));
            location.hash = "#/t-lesson/" + lesson.id;
            return true;
          } catch (e) {
            console.error(e);
            msg.style.color = "var(--danger)";
            msg.textContent = e.message;
            $$("button", root).forEach((b) => (b.disabled = false));
            return false;
          }
        },
      },
    ],
  });
}

/** Split the request across the PDF's chunks, run the AI, save drafts (not approved). */
async function generateInto(lesson, pdf, want, onStatus) {
  const { buildChunks, generateChunk } = await import("../ai.js");
  onStatus(L("بجهّز الصفحات…", "Preparing pages…"));
  const chunks = await buildChunks(pdf, 1, pdf.numPages, {});
  const share = (n, i) => Math.floor(n / chunks.length) + (i < n % chunks.length ? 1 : 0);
  let made = 0;
  for (const [i, ch] of chunks.entries()) {
    const w = { mcqs: share(want.mcqs, i), flashcards: share(want.flashcards, i), cases: share(want.cases, i), notes: i === 0 ? want.notes : 0 };
    if (want.notes && chunks.length > 1) w.notes = 1;
    if (!w.mcqs && !w.flashcards && !w.cases && !w.notes) continue;
    onStatus(L(`الذكاء الاصطناعي بيكتب… جزء ${i + 1} من ${chunks.length}`, `AI is writing… part ${i + 1} of ${chunks.length}`));
    const out = await generateChunk(ch, w, { docName: lesson.title });
    const list = [
      ...out.mcqs.map((d) => ({ kind: "mcq", data: d })),
      ...out.flashcards.map((d) => ({ kind: "card", data: d })),
      ...out.cases.map((d) => ({ kind: "case", data: d })),
      ...out.notes.map((d) => ({ kind: "notes", data: { ...d, pageFrom: ch.pages[0], pageTo: ch.pages.at(-1) } })),
    ];
    await T.addItems(lesson.id, list);
    made += list.length;
  }
  return made;
}

// ═════════ One lesson: review & publish ═════════
export async function lesson(el, [id, tab = "mcq"]) {
  loading(el);
  try {
    const [l, items, classes] = await Promise.all([T.lesson(id), T.items(id), T.classes()]);
    const by = (k) => items.filter((i) => i.kind === k);
    const tabs = [["mcq", L("أسئلة", "MCQs")], ["card", L("كروت", "Cards")], ["case", L("مسائل", "Problems")], ["notes", L("ملخص", "Notes")]];
    const list = by(tab);
    const approved = items.filter((i) => i.approved).length;
    el.innerHTML = `<div class="page">
      <a class="small faint" href="#/t-lessons">${icon(ar() ? "right" : "left", 14)} ${L("الدروس", "Lessons")}</a>
      ${head(`<span dir="auto">${esc(l.title)}</span>`, `${esc(l.subject || "")} · ${approved}/${items.length} ${L("معتمد", "approved")} · <span class="badge ${l.published ? "green" : ""}">${l.published ? L("منشور للطلبة", "Published") : L("مسودة، الطلبة مش شايفينه", "Draft, students can't see it")}</span>`,
        `<button class="btn" id="more">${icon("sparkles", 16)} ${L("ولّد أكتر", "Generate more")}</button>
         <button class="btn" id="print" ${by("mcq").some((i) => i.approved) ? "" : "disabled"}>${icon("file", 16)} ${L("اطبع امتحان", "Print exam")}</button>
         <button class="btn ${l.published ? "" : "primary"}" id="pub">${icon(l.published ? "eye" : "check", 16)} ${l.published ? L("إلغاء النشر", "Unpublish") : L("انشر للطلبة", "Publish")}</button>`)}
      <div class="row wrap between" style="margin-bottom:14px">
        <div class="seg">${tabs.map(([k, n]) => `<a class="seg-btn ${k === tab ? "on" : ""}" href="#/t-lesson/${id}/${k}">${n} <span class="faint">${by(k).length}</span></a>`).join("")}</div>
        <div class="row wrap"><select class="select sm" id="cls"><option value="">${L("كل الطلاب", "All students")}</option>${classes.map((c) => `<option value="${c.id}" ${c.id === l.class_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
        <button class="btn sm" id="apprAll">${icon("check", 14)} ${L("اعتمد الكل", "Approve all")}</button>
        <button class="btn ghost sm" id="del">${icon("trash", 14)}</button></div>
      </div>
      <p class="small faint" style="margin-bottom:12px">${L("الطالب بيشوف الأسئلة المعتمدة بس. راجع كل سؤال وعدّله لو محتاج قبل ما تعتمده.", "Students only see approved items. Check and edit each one before approving.")}</p>
      <div class="stack" id="items">${list.length ? list.map((it, i) => itemCard(it, i)).join("") : `<div class="card">${emptyState("questions", L("مفيش حاجة هنا", "Nothing here"), L("دوس «ولّد أكتر» عشان الذكاء الاصطناعي يكتب.", "Press “Generate more” to have the AI write some."))}</div>`}</div>
    </div>`;

    $("#pub", el).onclick = async () => {
      if (!l.published && !approved) {
        const ok = await confirmDialog(L("مفيش حاجة معتمدة", "Nothing approved"), L("هنعتمد كل الأسئلة وننشر الدرس. تمام؟", "Approve everything and publish?"), { danger: false, ok: L("اعتمد وانشر", "Approve & publish") });
        if (!ok) return;
        await T.approveAll(id, true);
      }
      await T.updateLesson(id, { published: !l.published });
      toast(l.published ? L("الدرس اتخفى عن الطلبة", "Unpublished") : L("الدرس وصل للطلبة", "Published to students"), "success");
      lesson(el, [id, tab]);
    };
    $("#apprAll", el).onclick = async () => {
      await T.approveAll(id, true);
      lesson(el, [id, tab]);
    };
    $("#cls", el).onchange = async (e) => {
      await T.updateLesson(id, { class_id: e.target.value || null });
      toast(L("اتحفظ", "Saved"), "success");
    };
    $("#del", el).onclick = async () => {
      if (!(await confirmDialog(L("حذف الدرس؟", "Delete lesson?"), L("الدرس وكل أسئلته ونتايج الطلبة فيه هتتمسح.", "The lesson, its questions and students' answers on it will be deleted."), { ok: L("احذف", "Delete") }))) return;
      await T.deleteLesson(id);
      db.del("blobs", id).catch(() => {});
      location.hash = "#/t-lessons";
    };
    $("#print", el).onclick = () => {
      const qs = by("mcq").filter((i) => i.approved).map((i) => i.data);
      printExam({ title: l.title, teacher: me()?.name, subject: l.subject, items: qs, versions: 1 });
    };
    $("#more", el).onclick = () => generateMore(l, () => lesson(el, [id, tab]));
    el.querySelector("#items").onclick = async (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const it = items.find((x) => x.id === b.closest("[data-item]").dataset.item);
      if (b.dataset.act === "approve") {
        it.approved = !it.approved;
        await T.updateItem(it.id, { approved: it.approved });
        b.closest("[data-item]").outerHTML = itemCard(it, list.indexOf(it));
      } else if (b.dataset.act === "delete") {
        await T.deleteItem(it.id);
        b.closest("[data-item]").remove();
      } else if (b.dataset.act === "edit") {
        if (await editItem(it)) lesson(el, [id, tab]);
      }
    };
  } catch (e) {
    fail(el, e);
  }
}

function itemCard(it, i) {
  const d = it.data;
  const acts = `<div class="row" style="gap:6px">
    <button class="btn sm ${it.approved ? "primary" : ""}" data-act="approve">${icon("check", 14)} ${it.approved ? L("معتمد", "Approved") : L("اعتمد", "Approve")}</button>
    ${it.kind !== "notes" ? `<button class="btn ghost sm" data-act="edit">${icon("edit", 14)}</button>` : ""}
    <button class="btn ghost sm" data-act="delete" aria-label="Delete">${icon("trash", 14)}</button></div>`;
  let inner = "";
  if (it.kind === "mcq")
    inner = `<div class="qstem" dir="auto">${i + 1}. ${esc(d.stem)}</div><div class="t-opts" dir="auto">${d.options
      .map((o, k) => `<div class="t-opt ${k === d.answerIndex ? "ok" : ""}"><b>${LETTERS()[k]}</b> ${esc(o.text)}</div>`)
      .join("")}</div>${d.pearl ? `<div class="xs faint" dir="auto" style="margin-top:6px">💡 ${esc(d.pearl)}</div>` : ""}`;
  else if (it.kind === "card") inner = `<div dir="auto"><b>${esc(d.front)}</b></div><div class="small muted" dir="auto" style="white-space:pre-wrap;margin-top:6px">${esc(d.back)}</div>`;
  else if (it.kind === "case") inner = `<div dir="auto"><b>${esc(d.title)}</b></div><div class="small muted" dir="auto" style="margin-top:6px">${esc(d.presentation)}</div><div class="xs faint" style="margin-top:6px">${d.steps?.length || 0} ${L("خطوات", "steps")} · ${L("الإجابة:", "Answer:")} <span dir="auto">${esc(d.diagnosis)}</span></div>`;
  else inner = `<div dir="auto"><b>${esc(d.title)}</b></div><div class="small muted" dir="auto" style="margin-top:6px">${esc(d.summary)}</div><div class="xs faint" style="margin-top:6px">${d.sections?.length || 0} ${L("أجزاء", "sections")}</div>`;
  return `<article class="card pad t-item ${it.approved ? "is-ok" : ""}" data-item="${it.id}"><div class="row between" style="margin-bottom:10px">
    <span class="xs faint">${d.topic ? esc(d.topic) : ""}${d.difficulty ? ` · ${esc(d.difficulty)}` : ""}${d.page ? ` · p.${d.page}` : ""}</span>${acts}</div>${inner}</article>`;
}

async function editItem(it) {
  const d = await editData(it.kind, it.data);
  if (!d) return false;
  await T.updateItem(it.id, { data: d, approved: true });
  toast(L("اتحفظ", "Saved"), "success");
  return true;
}

/** Edit form for one question / card / problem. Returns the edited copy, or null if cancelled. */
export async function editData(kind, data) {
  const it = { kind };
  const d = structuredClone(data);
  let body;
  if (it.kind === "mcq")
    body = `<div class="stack"><div class="field"><label>${L("السؤال", "Question")}</label><textarea class="input" id="eStem" rows="3" dir="auto">${esc(d.stem)}</textarea></div>
      ${d.options.map((o, k) => `<div class="edit-opt"><label class="radio"><input type="radio" name="ok" value="${k}" ${k === d.answerIndex ? "checked" : ""}> ${LETTERS()[k]}</label>
        <div class="grow stack-sm"><input class="input" data-o="${k}" dir="auto" value="${esc(o.text)}"><input class="input sm" data-x="${k}" dir="auto" value="${esc(o.explanation || "")}" placeholder="${L("الشرح", "Explanation")}"></div></div>`).join("")}
      <div class="field"><label>${L("ملحوظة للامتحان", "Exam tip")}</label><input class="input" id="ePearl" dir="auto" value="${esc(d.pearl || "")}"></div></div>`;
  else if (it.kind === "card")
    body = `<div class="stack"><div class="field"><label>${L("الوش", "Front")}</label><textarea class="input" id="eF" rows="2" dir="auto">${esc(d.front)}</textarea></div>
      <div class="field"><label>${L("الضهر", "Back")}</label><textarea class="input" id="eB" rows="4" dir="auto">${esc(d.back)}</textarea></div></div>`;
  else
    body = `<div class="stack"><div class="field"><label>${L("العنوان", "Title")}</label><input class="input" id="eT" dir="auto" value="${esc(d.title)}"></div>
      <div class="field"><label>${L("المسألة", "Problem")}</label><textarea class="input" id="eP" rows="4" dir="auto">${esc(d.presentation)}</textarea></div>
      <div class="field"><label>${L("الإجابة النهائية", "Final answer")}</label><input class="input" id="eD" dir="auto" value="${esc(d.diagnosis)}"></div></div>`;
  const r = await modal({
    title: L("تعديل", "Edit"),
    body,
    wide: true,
    actions: [
      { label: L("إلغاء", "Cancel"), kind: "ghost", value: () => null },
      {
        label: L("حفظ", "Save"),
        kind: "primary",
        value: (root) => {
          if (it.kind === "mcq") {
            d.stem = $("#eStem", root).value.trim();
            d.options = d.options.map((o, k) => ({ text: $(`[data-o="${k}"]`, root).value.trim(), explanation: $(`[data-x="${k}"]`, root).value.trim() }));
            d.answerIndex = +$('input[name="ok"]:checked', root).value;
            d.pearl = $("#ePearl", root).value.trim();
          } else if (it.kind === "card") {
            d.front = $("#eF", root).value.trim();
            d.back = $("#eB", root).value.trim();
          } else {
            d.title = $("#eT", root).value.trim();
            d.presentation = $("#eP", root).value.trim();
            d.diagnosis = $("#eD", root).value.trim();
          }
          return "save";
        },
      },
    ],
  });
  return r === "save" ? d : null;
}

async function generateMore(l, done) {
  let blob = (await db.get("blobs", l.id).catch(() => null))?.blob;
  const body = `<div class="stack">${blob ? "" : `<div class="field"><label>${L("ملف الدرس (PDF) مش على الجهاز ده، اختاره تاني", "The PDF isn't on this device, choose it again")}</label><input class="input" type="file" id="gmFile" accept="application/pdf"></div>`}
    <div class="grid4"><label class="mini-num">${L("أسئلة", "MCQs")}<input class="input" type="number" id="gmQ" value="10"></label>
    <label class="mini-num">${L("كروت", "Cards")}<input class="input" type="number" id="gmC" value="0"></label>
    <label class="mini-num">${L("مسائل", "Problems")}<input class="input" type="number" id="gmP" value="0"></label>
    <label class="mini-num">${L("ملخص", "Notes")}<input class="input" type="number" id="gmN" value="0" max="1"></label></div>
    <div class="field"><label>${L("ركّز على (اختياري)", "Focus on (optional)")}</label><input class="input" id="gmFocus" dir="auto" placeholder="${L("مثلًا: مسائل على التوصيل على التوازي", "e.g. parallel circuits problems")}"></div>
    <p class="small" id="gmMsg" style="min-height:1.4em;margin:0"></p></div>`;
  await modal({
    title: L("ولّد أكتر", "Generate more"),
    body,
    actions: [
      { label: L("إلغاء", "Cancel"), kind: "ghost", value: () => null },
      {
        label: L("ولّد", "Generate"),
        kind: "primary",
        value: async (root) => {
          const msg = $("#gmMsg", root);
          blob = blob || $("#gmFile", root)?.files[0];
          if (!blob) return (msg.textContent = L("اختار الملف.", "Choose the file.")), false;
          $$("button", root).forEach((b) => (b.disabled = true));
          try {
            const { openPdf } = await import("../pdf.js");
            const pdf = await openPdf(blob);
            await db.put("blobs", { id: l.id, blob });
            const { buildChunks, generateChunk } = await import("../ai.js");
            const chunks = await buildChunks(pdf, 1, pdf.numPages, {});
            const want = { mcqs: +$("#gmQ", root).value || 0, flashcards: +$("#gmC", root).value || 0, cases: +$("#gmP", root).value || 0, notes: +$("#gmN", root).value || 0 };
            const existing = new Set((await T.items(l.id)).filter((i) => i.kind === "mcq").map((i) => i.data.stem.trim()));
            for (const [i, ch] of chunks.entries()) {
              const share = (n) => Math.floor(n / chunks.length) + (i < n % chunks.length ? 1 : 0);
              const w = { mcqs: share(want.mcqs), flashcards: share(want.flashcards), cases: share(want.cases), notes: i === 0 ? want.notes : 0 };
              if (!w.mcqs && !w.flashcards && !w.cases && !w.notes) continue;
              msg.textContent = L(`بيكتب… جزء ${i + 1} من ${chunks.length}`, `Writing… part ${i + 1} of ${chunks.length}`);
              const out = await generateChunk(ch, w, { docName: l.title, focus: $("#gmFocus", root).value.trim() });
              await T.addItems(l.id, [
                ...out.mcqs.filter((q) => !existing.has(q.stem.trim())).map((d) => ({ kind: "mcq", data: d })),
                ...out.flashcards.map((d) => ({ kind: "card", data: d })),
                ...out.cases.map((d) => ({ kind: "case", data: d })),
                ...out.notes.map((d) => ({ kind: "notes", data: { ...d, pageFrom: ch.pages[0], pageTo: ch.pages.at(-1) } })),
              ]);
            }
            done();
            return true;
          } catch (e) {
            msg.style.color = "var(--danger)";
            msg.textContent = e.message;
            $$("button", root).forEach((b) => (b.disabled = false));
            return false;
          }
        },
      },
    ],
  });
}

// ═════════ Students ═════════
export async function students(el, [classFilter = ""]) {
  loading(el);
  try {
    const [list, classes, attempts, results, exams, lessonsL] = await Promise.all([T.students(), T.classes(), T.attempts(7), T.results(), T.exams(), T.lessons()]);
    const st = statsBy(attempts, (a) => a.student_id);
    const cls = Object.fromEntries(classes.map((c) => [c.id, c.name]));
    const shown = classFilter ? list.filter((s) => s.class_id === classFilter) : list;
    const now = Date.now();
    el.innerHTML = `<div class="page">${head(L("الطلاب", "Students"), L("كل طالب له كود يدخل بيه. الأرقام دي آخر ٧ أيام.", "Each student joins with a code. Numbers are for the last 7 days."),
      `<button class="btn" id="printCodes" ${shown.length ? "" : "disabled"}>${icon("file", 16)} ${L("اطبع الأكواد", "Print codes")}</button><button class="btn primary" id="add">${icon("plus", 16)} ${L("ضيف طلاب", "Add students")}</button>`)}
      <div class="row wrap" style="gap:8px;margin-bottom:14px">
        <a class="chip ${!classFilter ? "on" : ""}" href="#/t-students">${L("الكل", "All")} <span class="faint">${list.length}</span></a>
        ${classes.map((c) => `<a class="chip ${classFilter === c.id ? "on" : ""}" href="#/t-students/${c.id}">${esc(c.name)} <span class="faint">${list.filter((s) => s.class_id === c.id).length}</span></a>`).join("")}
        <button class="chip" id="newClass">${icon("plus", 12)} ${L("مجموعة جديدة", "New group")}</button>
        ${classFilter ? `<button class="chip" id="delClass">${icon("trash", 12)}</button>` : ""}
      </div>
      ${shown.length ? `<div class="card table-wrap"><table class="table t-table"><thead><tr>
        <th>${L("الطالب", "Student")}</th><th>${L("الكود", "Code")}</th><th>${L("المجموعة", "Group")}</th><th>${L("آخر دخول", "Last seen")}</th><th>${L("حل", "Answered")}</th><th>${L("صح", "Correct")}</th><th></th></tr></thead><tbody>
        ${shown.map((s) => {
          const x = st[s.id] || { n: 0, ok: 0 };
          const seen = s.last_seen ? Math.floor((now - Date.parse(s.last_seen)) / DAY) : null;
          return `<tr data-s="${s.id}"><td><a href="#/t-student/${s.id}" style="font-weight:650">${esc(s.name)}</a>${s.user_id ? "" : `<div class="xs faint">${L("لسه مدخلش", "Not joined yet")}</div>`}</td>
          <td><code class="code" dir="ltr">${esc(s.code)}</code></td><td class="small">${esc(cls[s.class_id] || "—")}</td>
          <td class="small ${seen !== null && seen > 5 ? "warn-text" : ""}">${seen === null ? "—" : seen === 0 ? L("النهارده", "Today") : L(`من ${seen} يوم`, `${seen}d ago`)}</td>
          <td class="tabular">${x.n}</td><td class="tabular"><span class="badge ${x.n ? (x.ok / x.n >= 0.75 ? "green" : x.ok / x.n >= 0.5 ? "amber" : "red") : ""}">${x.n ? pct(x.ok, x.n) + "%" : "—"}</span></td>
          <td><div class="row" style="gap:4px;justify-content:flex-end"><a class="btn ghost sm" data-wa="${s.id}" target="_blank" rel="noopener" title="${L("تقرير لولي الأمر", "Report to parent")}">${icon("heart", 14)}</a><button class="btn ghost sm" data-del="${s.id}">${icon("trash", 14)}</button></div></td></tr>`;
        }).join("")}</tbody></table></div>
        <p class="xs faint" style="margin-top:10px">${icon("heart", 12, 'style="display:inline;vertical-align:-2px"')} ${L("زرار القلب بيفتح واتساب ولي الأمر برسالة تقرير جاهزة.", "The heart button opens WhatsApp to the parent with a ready report.")}</p>`
        : `<div class="card">${emptyState("award", L("لسه مفيش طلاب", "No students yet"), L("الصق أسامي الطلبة (اسم في كل سطر) وكل واحد هياخد كود.", "Paste names, one per line, and each gets a code."), `<button class="btn primary" id="add2">${icon("plus")} ${L("ضيف طلاب", "Add students")}</button>`)}</div>`}
    </div>`;

    // report links
    const examMap = Object.fromEntries(exams.map((e) => [e.id, e]));
    const lessonMap = Object.fromEntries(lessonsL.map((l) => [l.id, l]));
    $$("[data-wa]", el).forEach((a) => {
      const s = list.find((x) => x.id === a.dataset.wa);
      const r = results.filter((x) => x.student_id === s.id).sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at))[0];
      const weak = Object.entries(statsBy(attempts.filter((x) => x.student_id === s.id), (x) => x.lesson_id)).filter(([, v]) => v.n >= 3).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n)[0];
      a.href = waLink(s.parent_phone, reportText(s, st[s.id], r ? { title: examMap[r.exam_id]?.title || "", score: r.score, total: r.total } : null, weak ? lessonMap[weak[0]]?.title : null));
    });
    const addFn = () => addStudents(classes, classFilter, () => students(el, [classFilter]));
    $("#add", el).onclick = addFn;
    $("#add2", el)?.addEventListener("click", addFn);
    $("#printCodes", el).onclick = () => printCodes({ teacher: me()?.name, link: appLink(), students: shown });
    $("#newClass", el).onclick = async () => {
      const name = prompt(L("اسم المجموعة (مثلًا: سبت ٤ العصر)", "Group name (e.g. Saturday 4pm)"));
      if (!name?.trim()) return;
      const c = await T.addClass(name.trim());
      location.hash = "#/t-students/" + c.id;
    };
    $("#delClass", el)?.addEventListener("click", async () => {
      if (!(await confirmDialog(L("حذف المجموعة؟", "Delete group?"), L("الطلبة مش هيتمسحوا، هيبقوا من غير مجموعة.", "Students stay, just without a group."), { ok: L("احذف", "Delete") }))) return;
      await T.deleteClass(classFilter);
      location.hash = "#/t-students";
    });
    $$("[data-del]", el).forEach((b) => (b.onclick = async () => {
      const s = list.find((x) => x.id === b.dataset.del);
      if (!(await confirmDialog(L(`حذف ${s.name}؟`, `Delete ${s.name}?`), L("الكود هيقف ونتايجه هتتمسح.", "Their code stops working and their results are deleted."), { ok: L("احذف", "Delete") }))) return;
      await T.deleteStudent(s.id);
      students(el, [classFilter]);
    }));
  } catch (e) {
    fail(el, e);
  }
}

async function addStudents(classes, classId, done) {
  await modal({
    title: L("ضيف طلاب", "Add students"),
    body: `<div class="stack"><div class="field"><label>${L("اسم في كل سطر. ممكن تكتب رقم ولي الأمر بعد فاصلة.", "One name per line. Add the parent's number after a comma.")}</label>
      <textarea class="input" id="names" rows="8" dir="auto" placeholder="${L("أحمد محمد, 01012345678\nسارة علي\nيوسف خالد, 01198765432", "Ahmed Mohamed, 01012345678\nSara Ali\nYoussef Khaled, 01198765432")}"></textarea></div>
      <div class="field"><label>${L("المجموعة", "Group")}</label><select class="select" id="cls"><option value="">—</option>${classes.map((c) => `<option value="${c.id}" ${c.id === classId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div></div>`,
    actions: [
      { label: L("إلغاء", "Cancel"), kind: "ghost", value: () => null },
      {
        label: L("ضيف واعمل الأكواد", "Add & make codes"),
        kind: "primary",
        value: async (root) => {
          const rows = $("#names", root).value.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
            const [name, phone = ""] = l.split(/[,،]/).map((x) => x.trim());
            return { name: name.slice(0, 60), parent_phone: phone.replace(/[^\d+]/g, ""), class_id: $("#cls", root).value || null };
          });
          if (!rows.length) return false;
          try {
            await T.addStudents(rows);
            toast(L(`اتضاف ${rows.length} طالب`, `Added ${rows.length} students`), "success");
            done();
            return true;
          } catch (e) {
            toast(e.message, "error", 5000);
            return false;
          }
        },
      },
    ],
  });
}

// ═════════ One student ═════════
export async function student(el, [id]) {
  loading(el);
  try {
    const [list, lessonsL, attempts, results, exams, classes] = await Promise.all([T.students(), T.lessons(), T.attempts(60), T.results(), T.exams(), T.classes()]);
    const s = list.find((x) => x.id === id);
    if (!s) return fail(el, new Error(L("الطالب مش موجود", "Student not found")));
    const mine = attempts.filter((a) => a.student_id === id);
    const week = mine.filter((a) => Date.now() - Date.parse(a.created_at) < 7 * DAY);
    const perLesson = statsBy(mine, (a) => a.lesson_id);
    const examMap = Object.fromEntries(exams.map((e) => [e.id, e]));
    const myRes = results.filter((r) => r.student_id === id).sort((a, b) => Date.parse(b.submitted_at) - Date.parse(a.submitted_at));
    // 14-day activity strip
    const days = Array.from({ length: 14 }, (_, k) => {
      const d = new Date(Date.now() - (13 - k) * DAY).toDateString();
      return mine.filter((a) => new Date(a.created_at).toDateString() === d).length;
    });
    const maxD = Math.max(1, ...days);
    const weekSt = statsBy(week, () => "x").x;
    const weak = Object.entries(perLesson).filter(([, v]) => v.n >= 3).sort((a, b) => a[1].ok / a[1].n - b[1].ok / b[1].n)[0];
    const lessonTitle = (lid) => lessonsL.find((l) => l.id === lid)?.title || "";
    const report = reportText(s, weekSt, myRes[0] ? { title: examMap[myRes[0].exam_id]?.title || "", score: myRes[0].score, total: myRes[0].total } : null, weak ? lessonTitle(weak[0]) : null);

    el.innerHTML = `<div class="page">
      <a class="small faint" href="#/t-students">${icon(ar() ? "right" : "left", 14)} ${L("الطلاب", "Students")}</a>
      ${head(esc(s.name), `${L("الكود", "Code")}: <code class="code" dir="ltr">${esc(s.code)}</code>${s.parent_phone ? ` · ${L("ولي الأمر", "Parent")}: <span dir="ltr">${esc(s.parent_phone)}</span>` : ""}`,
        `<a class="btn primary" target="_blank" rel="noopener" href="${waLink(s.parent_phone, report)}">${icon("heart", 16)} ${L("ابعت تقرير لولي الأمر", "Send report to parent")}</a><button class="btn" id="edit">${icon("edit", 16)} ${L("تعديل", "Edit")}</button>`)}
      <div class="kpis">
        <div class="card pad"><div class="small muted">${L("حل الأسبوع ده", "Answered this week")}</div><div class="stat-value">${week.length}</div></div>
        <div class="card pad"><div class="small muted">${L("نسبة الصح", "Accuracy")}</div><div class="stat-value">${pct(week.filter((a) => a.correct).length, week.length)}%</div></div>
        <div class="card pad"><div class="small muted">${L("امتحانات", "Exams")}</div><div class="stat-value">${myRes.length}</div></div>
        <div class="card pad"><div class="small muted">${L("آخر دخول", "Last seen")}</div><div class="stat-value" style="font-size:1.2rem">${s.last_seen ? new Date(s.last_seen).toLocaleDateString(ar() ? "ar-EG" : "en-GB") : "—"}</div></div>
      </div>
      <section class="card pad-lg" style="margin-top:16px"><h2 class="h3">${L("نشاطه آخر أسبوعين", "Last 14 days")}</h2>
        <div class="spark">${days.map((n) => `<i style="height:${Math.max(4, (n / maxD) * 100)}%" title="${n}"></i>`).join("")}</div></section>
      <div class="grid grid-2" style="margin-top:16px">
        <section class="card pad-lg"><h2 class="h3">${L("مستواه في كل درس", "By lesson")}</h2><div class="stack" style="margin-top:12px">
          ${Object.entries(perLesson).length ? Object.entries(perLesson).map(([lid, v]) => `<div><div class="row between small"><span dir="auto">${esc(lessonTitle(lid))}</span><b>${pct(v.ok, v.n)}%</b></div>
            <div class="bar"><i style="width:${pct(v.ok, v.n)}%;background:${v.ok / v.n >= 0.75 ? "var(--success)" : v.ok / v.n >= 0.5 ? "var(--amber)" : "var(--danger)"}"></i></div></div>`).join("") : `<p class="small faint">${L("لسه محلّش.", "No answers yet.")}</p>`}
        </div></section>
        <section class="card pad-lg"><h2 class="h3">${L("نتايج الامتحانات", "Exam results")}</h2><div class="list" style="margin-top:8px">
          ${myRes.length ? myRes.map((r) => `<div class="list-row"><span class="grow" dir="auto">${esc(examMap[r.exam_id]?.title || "")}</span><b>${r.score}/${r.total}</b><span class="xs faint">${new Date(r.submitted_at).toLocaleDateString(ar() ? "ar-EG" : "en-GB")}</span></div>`).join("") : `<p class="small faint">${L("لسه مدخلش امتحانات.", "No exams yet.")}</p>`}
        </div></section>
      </div>
      <section class="card pad-lg" style="margin-top:16px"><h2 class="h3">${L("التقرير اللي هيتبعت", "The report that will be sent")}</h2><pre class="report" dir="rtl">${esc(report)}</pre></section>
    </div>`;
    $("#edit", el).onclick = async () => {
      const r = await modal({
        title: L("تعديل الطالب", "Edit student"),
        body: `<div class="stack"><div class="field"><label>${L("الاسم", "Name")}</label><input class="input" id="sn" value="${esc(s.name)}"></div>
          <div class="field"><label>${L("رقم ولي الأمر", "Parent's number")}</label><input class="input" id="sp" dir="ltr" value="${esc(s.parent_phone || "")}"></div>
          <div class="field"><label>${L("المجموعة", "Group")}</label><select class="select" id="sc"><option value="">—</option>${classes.map((c) => `<option value="${c.id}" ${c.id === s.class_id ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div>
          <label class="row" style="gap:8px"><input type="checkbox" id="newcode"> <span class="small">${L("اعمل كود جديد (القديم هيقف)", "Make a new code (old one stops working)")}</span></label></div>`,
        actions: [
          { label: L("إلغاء", "Cancel"), kind: "ghost", value: () => null },
          {
            label: L("حفظ", "Save"),
            kind: "primary",
            value: async (root) => {
              const { newCode } = await import("../cloud.js");
              const patch = { name: $("#sn", root).value.trim() || s.name, parent_phone: $("#sp", root).value.trim(), class_id: $("#sc", root).value || null };
              if ($("#newcode", root).checked) Object.assign(patch, { code: newCode(), user_id: null });
              await T.updateStudent(s.id, patch);
              return "ok";
            },
          },
        ],
      });
      if (r === "ok") student(el, [id]);
    };
  } catch (e) {
    fail(el, e);
  }
}

// ═════════ Exams ═════════
export async function exams(el) {
  loading(el);
  try {
    const [list, results, classes, lessonsL, items] = await Promise.all([T.exams(), T.results(), T.classes(), T.lessons(), T.allItems()]);
    const cls = Object.fromEntries(classes.map((c) => [c.id, c.name]));
    el.innerHTML = `<div class="page">${head(L("الامتحانات", "Exams"), L("امتحان أونلاين بوقت، أو اطبعه ورق ببابل شيت ونموذج إجابة.", "Timed online exams, or print on paper with a bubble sheet and answer key."), `<button class="btn primary" id="newExam">${icon("plus", 16)} ${L("امتحان جديد", "New exam")}</button>`)}
      ${list.length ? `<div class="grid grid-3">${list.map((x) => {
        const rs = results.filter((r) => r.exam_id === x.id);
        const avg = rs.length ? Math.round(rs.reduce((a, r) => a + (r.score / r.total) * 100, 0) / rs.length) : null;
        return `<a class="card interactive pad" href="#/t-exam/${x.id}"><div class="row between"><span class="badge ${x.published ? "green" : ""}">${x.published ? L("متاح أونلاين", "Online") : L("مسودة", "Draft")}</span><span class="xs faint">${esc(x.class_id ? cls[x.class_id] || "" : L("كل الطلاب", "All"))}</span></div>
          <h3 class="h3" dir="auto" style="margin-top:10px">${esc(x.title)}</h3><div class="small muted" style="margin-top:6px">${x.item_ids.length} ${L("سؤال", "questions")} · ${x.duration_min} ${L("دقيقة", "min")}</div>
          <div class="small" style="margin-top:8px">${rs.length} ${L("سلّموا", "submitted")}${avg !== null ? ` · ${L("المتوسط", "avg")} ${avg}%` : ""}</div></a>`;
      }).join("")}</div>` : `<div class="card">${emptyState("target", L("لسه مفيش امتحانات", "No exams yet"), L("اعمل امتحان من الأسئلة المعتمدة في دروسك.", "Build an exam from the approved questions in your lessons."))}</div>`}
    </div>`;
    $("#newExam", el).onclick = async () => {
      const approved = items.filter((i) => i.kind === "mcq" && i.approved);
      const r = await modal({
        title: L("امتحان جديد", "New exam"),
        wide: true,
        body: `<div class="stack"><div class="field"><label>${L("اسم الامتحان", "Exam title")}</label><input class="input" id="et" dir="auto" placeholder="${L("امتحان الشهر", "Monthly test")}"></div>
          <div class="grid2"><div class="field"><label>${L("لمين", "For")}</label><select class="select" id="ec"><option value="">${L("كل الطلاب", "All students")}</option>${classes.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></div>
          <div class="field"><label>${L("الوقت (دقايق)", "Time (minutes)")}</label><input class="input" type="number" id="ed" value="30" min="5" max="180"></div></div>
          <div class="field"><label>${L("من أنهي دروس", "From which lessons")}</label><div class="stack-sm">${lessonsL.map((l) => {
            const n = approved.filter((i) => i.lesson_id === l.id).length;
            return `<label class="row" style="gap:8px"><input type="checkbox" data-l="${l.id}" ${n ? "" : "disabled"}> <span dir="auto">${esc(l.title)}</span> <span class="xs faint">${n} ${L("سؤال معتمد", "approved")}</span></label>`;
          }).join("") || `<p class="small faint">${L("اعتمد أسئلة في دروسك الأول.", "Approve questions in your lessons first.")}</p>`}</div></div>
          <div class="field"><label>${L("عدد الأسئلة", "Number of questions")}</label><input class="input" type="number" id="en" value="20" min="1"></div><p class="small" id="em" style="color:var(--danger);min-height:1.2em;margin:0"></p></div>`,
        actions: [
          { label: L("إلغاء", "Cancel"), kind: "ghost", value: () => null },
          {
            label: L("اعمل الامتحان", "Create exam"),
            kind: "primary",
            value: async (root) => {
              const ls = $$("[data-l]:checked", root).map((x) => x.dataset.l);
              const pool = approved.filter((i) => ls.includes(i.lesson_id));
              const title = $("#et", root).value.trim();
              if (!title || !pool.length) return ($("#em", root).textContent = L("اكتب اسم واختار درس واحد على الأقل.", "Add a title and pick at least one lesson.")), false;
              const n = Math.min(pool.length, +$("#en", root).value || 20);
              const pick = pool.map((i) => [Math.random(), i.id]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
              const x = await T.addExam({ title, class_id: $("#ec", root).value || null, duration_min: +$("#ed", root).value || 30, item_ids: pick });
              return x.id;
            },
          },
        ],
      });
      if (r) location.hash = "#/t-exam/" + r;
    };
  } catch (e) {
    fail(el, e);
  }
}

export async function exam(el, [id]) {
  loading(el);
  try {
    const [list, results, students] = await Promise.all([T.exams(), T.results(), T.students()]);
    const x = list.find((e) => e.id === id);
    if (!x) return fail(el, new Error("Not found"));
    const qs = await T.itemsByIds(x.item_ids);
    const ordered = x.item_ids.map((i) => qs.find((q) => q.id === i)).filter(Boolean);
    const rs = results.filter((r) => r.exam_id === id).sort((a, b) => b.score - a.score);
    const sMap = Object.fromEntries(students.map((s) => [s.id, s]));
    const wrong = ordered.map((q, k) => ({ q, k, miss: rs.filter((r) => r.answers?.[q.id] !== undefined && r.answers[q.id] !== q.data.answerIndex).length })).filter((w) => w.miss).sort((a, b) => b.miss - a.miss).slice(0, 5);
    el.innerHTML = `<div class="page">
      <a class="small faint" href="#/t-exams">${icon(ar() ? "right" : "left", 14)} ${L("الامتحانات", "Exams")}</a>
      ${head(`<span dir="auto">${esc(x.title)}</span>`, `${ordered.length} ${L("سؤال", "questions")} · ${x.duration_min} ${L("دقيقة", "min")}`,
        `<button class="btn" id="paper">${icon("file", 16)} ${L("اطبع ورق", "Print paper")}</button>
         <button class="btn ${x.published ? "" : "primary"}" id="pub">${x.published ? L("اقفل الامتحان", "Close exam") : L("افتحه أونلاين", "Open online")}</button>
         <button class="btn ghost" id="del">${icon("trash", 16)}</button>`)}
      <div class="grid grid-2">
        <section class="card pad-lg"><h2 class="h3">${L("النتايج", "Results")} <span class="faint">${rs.length}</span></h2><div class="list" style="margin-top:8px">
          ${rs.length ? rs.map((r, i) => `<a class="list-row" href="#/t-student/${r.student_id}"><span class="rank r${i + 1}">${i + 1}</span><span class="grow">${esc(sMap[r.student_id]?.name || "?")}</span><b>${r.score}/${r.total}</b></a>`).join("") : `<p class="small faint">${L("لسه محدش سلّم.", "No submissions yet.")}</p>`}</div></section>
        <section class="card pad-lg"><h2 class="h3">${L("أكتر أسئلة غلطوا فيها", "Most missed")}</h2><div class="list" style="margin-top:8px">
          ${wrong.length ? wrong.map((w) => `<div class="list-row"><span class="badge red">${w.miss}</span><span class="grow" dir="auto">${w.k + 1}. ${esc(w.q.data.stem)}</span></div>`).join("") : `<p class="small faint">—</p>`}</div></section>
      </div>
      <section class="card pad-lg" style="margin-top:16px"><h2 class="h3">${L("الأسئلة", "Questions")}</h2><div class="stack" style="margin-top:10px">${ordered.map((q, i) => itemCard({ ...q, approved: true }, i).replace(/<div class="row" style="gap:6px">[\s\S]*?<\/div><\/div>/, "</div>")).join("")}</div></section>
    </div>`;
    $("#pub", el).onclick = async () => {
      await T.updateExam(id, { published: !x.published });
      exam(el, [id]);
    };
    $("#del", el).onclick = async () => {
      if (!(await confirmDialog(L("حذف الامتحان؟", "Delete exam?"), L("النتايج هتتمسح كمان.", "Results will be deleted too."), { ok: L("احذف", "Delete") }))) return;
      await T.deleteExam(id);
      location.hash = "#/t-exams";
    };
    $("#paper", el).onclick = async () => {
      const v = await modal({
        title: L("اطبع ورق", "Print paper"),
        body: `<p class="small muted">${L("نموذجين بترتيب مختلف بيقللوا الغش.", "Two versions in a different order reduce copying.")}</p>`,
        actions: [
          { label: L("نموذج واحد", "One version"), value: () => 1 },
          { label: L("نموذجين (أ و ب)", "Two versions (A & B)"), kind: "primary", value: () => 2 },
        ],
      });
      if (v) printExam({ title: x.title, teacher: me()?.name, subject: me()?.subject, minutes: x.duration_min, items: ordered.map((q) => q.data), versions: v });
    };
  } catch (e) {
    fail(el, e);
  }
}

// ═════════ Leaderboard ═════════
export async function board(el, [classId = ""]) {
  loading(el);
  try {
    const [rows, classes] = await Promise.all([T.leaderboard(classId || null), T.classes()]);
    el.innerHTML = `<div class="page">${head(L("الأوائل", "Leaderboard"), L("آخر ٧ أيام: ١٠ نقط لكل إجابة صح، ٢ لكل محاولة، و٥ لكل درجة في امتحان.", "Last 7 days: 10 points per correct answer, 2 per try, 5 per exam mark."))}
      <div class="row wrap" style="gap:8px;margin-bottom:14px"><a class="chip ${!classId ? "on" : ""}" href="#/t-board">${L("الكل", "All")}</a>${classes.map((c) => `<a class="chip ${classId === c.id ? "on" : ""}" href="#/t-board/${c.id}">${esc(c.name)}</a>`).join("")}</div>
      ${boardHTML(rows)}</div>`;
  } catch (e) {
    fail(el, e);
  }
}
export function boardHTML(rows, meId = null) {
  if (!rows.length) return `<div class="card">${emptyState("award", L("لسه مفيش ترتيب", "No ranking yet"), L("أول ما الطلبة يحلوا هيظهروا هنا.", "Students show up once they answer."))}</div>`;
  const pod = rows.slice(0, 3);
  return `<div class="podium">${[1, 0, 2].map((k) => pod[k] ? `<div class="pod p${k + 1}"><div class="avatar lg">${esc(pod[k].name[0] || "?")}</div><b>${esc(pod[k].name)}</b><span class="small muted">${pod[k].points} ${L("نقطة", "pts")}</span><div class="pod-bar">${k + 1}</div></div>` : "").join("")}</div>
    <div class="card"><div class="list">${rows.map((r, i) => `<div class="list-row ${r.student_id === meId ? "me" : ""}"><span class="rank r${i + 1}">${i + 1}</span><span class="grow">${esc(r.name)}</span><span class="small muted">${r.correct}/${r.answered}</span><b class="tabular">${r.points}</b></div>`).join("")}</div></div>`;
}

// ═════════ Account (in a sheet, not a settings page) ═════════
export async function accountSheet() {
  const t = me();
  const r = await modal({
    title: L("حسابك", "Your account"),
    body: `<div class="stack"><div class="field"><label>${L("اسمك", "Your name")}</label><input class="input" id="an" value="${esc(t.name || "")}"></div>
      <div class="grid2"><div class="field"><label>${L("المادة", "Subject")}</label><input class="input" id="as" value="${esc(t.subject || "")}"></div>
      <div class="field"><label>${L("موبايل", "Mobile")}</label><input class="input" id="ap" dir="ltr" value="${esc(t.phone || "")}"></div></div>
      <p class="xs faint">${esc(t.email || "")}</p></div>`,
    actions: [
      { label: L("تسجيل خروج", "Sign out"), kind: "ghost", value: () => "out" },
      { label: L("حفظ", "Save"), kind: "primary", value: async (root) => (await updateTeacher({ name: $("#an", root).value.trim(), subject: $("#as", root).value.trim(), phone: $("#ap", root).value.trim() }), "saved") },
    ],
  });
  if (r === "out") {
    const { signOut } = await import("../cloud.js");
    await signOut();
    location.hash = "#/welcome";
    location.reload();
  } else if (r === "saved") location.reload();
}
