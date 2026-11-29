// Author mode (?author=1): after reviewing a lesson here, export it as lessons/<slug>.json.
// Pushing that file to the site makes the link …/?lesson=<slug> work for every student, no server.
import { db } from "../db.js";
import { esc, $, $$, modal, toast } from "../ui.js";
import { isAr } from "../i18n.js";
import { exportPack } from "../demo.js";

const L = (a, e) => (isAr() ? a : e);
const base = () => location.origin + location.pathname.replace(/index\.html$/, "");

export async function exportDialog() {
  const subjects = await db.all("subjects");
  const counts = {};
  for (const q of await db.all("questions")) counts[q.subjectId] = (counts[q.subjectId] || 0) + 1;
  const last = JSON.parse(localStorage.getItem("bignotes-author.lastExport") || "{}");
  await modal({
    title: L("طلّع لينك الدرس", "Export lesson link"),
    wide: true,
    body: `<div class="stack">
      <p class="small muted">${L("راجع الأسئلة الأول (امسح الغلط وعدّل من بنك الأسئلة والكروت). اللي هيطلع هو اللي على الجهاز ده دلوقتي.", "Review first (delete or edit in the Question bank and Flashcards). What's on this computer now is what gets exported.")}</p>
      <div class="field"><label>${L("المواد اللي هتدخل في اللينك", "Subjects to include")}</label><div class="stack-sm">${subjects
        .map((s) => `<label class="row" style="gap:8px"><input type="checkbox" data-s="${s.id}" ${(last.subjectIds || []).includes(s.id) ? "checked" : ""}> <span dir="auto">${esc(s.name)}</span> <span class="xs faint">${counts[s.id] || 0} ${L("سؤال", "questions")}</span></label>`)
        .join("") || `<p class="small faint">${L("ارفع درس الأول من الدروس.", "Add a lesson in the Library first.")}</p>`}</div></div>
      <div class="grid2"><div class="field"><label>${L("اسم المدرس", "Teacher's name")}</label><input class="input" id="xT" dir="auto" value="${esc(last.teacher || "")}" placeholder="${L("مستر أحمد علي", "Mr Ahmed Ali")}"></div>
      <div class="field"><label>${L("المادة", "Subject")}</label><input class="input" id="xS" dir="auto" value="${esc(last.subject || "")}"></div></div>
      <div class="field"><label>${L("عنوان اللينك", "Title")}</label><input class="input" id="xTi" dir="auto" value="${esc(last.title || "")}" placeholder="${L("فيزياء تالتة ثانوي · الفصل الأول", "Physics · Unit 1")}"></div>
      <div class="field"><label>${L("رسالة للطلبة (اختياري)", "Message to students (optional)")}</label><input class="input" id="xM" dir="auto" value="${esc(last.message || "")}"></div>
      <div class="grid2"><div class="field"><label>${L("اسم اللينك (إنجليزي وأرقام وشرطة)", "Link name (a-z, 0-9, -)")}</label><input class="input" id="xSlug" dir="ltr" value="${esc(last.slug || "")}" placeholder="ahmed-physics-u1"></div>
      <div class="field"><label>${L("واتساب للتواصل (اختياري)", "WhatsApp contact (optional)")}</label><input class="input" id="xC" dir="ltr" value="${esc(last.contact || "")}" placeholder="2010…"></div></div>
      <p class="small" id="xMsg" style="min-height:1.4em;margin:0"></p></div>`,
    actions: [
      { label: L("إلغاء", "Cancel"), kind: "ghost", value: () => null },
      {
        label: L("نزّل ملف الدرس", "Download lesson file"),
        kind: "primary",
        value: async (root) => {
          const msg = $("#xMsg", root);
          const subjectIds = $$("[data-s]:checked", root).map((x) => x.dataset.s);
          const slug = $("#xSlug", root).value.trim().toLowerCase();
          if (!subjectIds.length || !/^[a-z0-9-]{2,60}$/.test(slug)) {
            msg.style.color = "var(--danger)";
            msg.textContent = L("اختار مادة واكتب اسم لينك بالإنجليزي (حروف صغيرة وأرقام وشرطة).", "Pick a subject and a link name (lowercase letters, digits, dashes).");
            return false;
          }
          const info = { subjectIds, slug, teacher: $("#xT", root).value.trim(), subject: $("#xS", root).value.trim(), title: $("#xTi", root).value.trim(), message: $("#xM", root).value.trim(), contact: $("#xC", root).value.replace(/\D/g, "") };
          localStorage.setItem("bignotes-author.lastExport", JSON.stringify(info));
          const pack = await exportPack({ ...info, version: Date.now() });
          const blob = new Blob([JSON.stringify(pack, null, 1)], { type: "application/json" });
          const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `${slug}.json` });
          document.body.appendChild(a);
          a.click();
          a.remove();
          const link = `${base()}?lesson=${slug}`;
          msg.style.color = "var(--text)";
          msg.innerHTML = `${L("نزل الملف", "Downloaded")} <b dir="ltr">${esc(slug)}.json</b>. ${L("حطه في فولدر", "Put it in the")} <code>lessons/</code> ${L("وارفعه، وبعدها اللينك ده هيشتغل:", "folder and push; then this link works:")}<br><code class="link-box" dir="ltr">${esc(link)}</code>`;
          navigator.clipboard?.writeText(link).then(() => toast(L("اللينك اتنسخ", "Link copied"), "success")).catch(() => {});
          return false; // keep open so the link stays visible
        },
      },
    ],
  });
}
