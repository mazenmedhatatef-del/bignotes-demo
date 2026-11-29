// First screen for accounts: "I'm a teacher" (email) or "I'm a student" (code from the teacher).
import { icon, esc, $, toast } from "../ui.js";
import { cloudReady, teacherSignIn, teacherSignUp, redeem } from "../cloud.js";
import { t, isAr, setLang } from "../i18n.js";

export async function render(el, params) {
  const mode = params[0] || "";
  const ar = isAr();
  const L = (a, e) => (ar ? a : e);

  if (!cloudReady) {
    el.innerHTML = `<div class="page narrow"><div class="callout warn">${icon("alert")}<div>${L("السيرفر لسه متوصلش. ده عرض تجريبي بس.", "The server isn't connected yet. This is the demo only.")}</div></div></div>`;
    return;
  }

  const shell = (inner) => `<div class="page welcome">
    <div class="welcome-card card pad-lg">
      <div class="row between" style="margin-bottom:18px">
        <div class="brand-mini"><span class="brand-mark">${icon("pulse", 18)}</span><b>BigNotes</b></div>
        <button class="btn ghost sm" id="lang">${ar ? "English" : "عربي"}</button>
      </div>${inner}</div></div>`;

  if (!mode) {
    el.innerHTML = shell(`
      <h1 class="h1">${L("أهلًا بيك", "Welcome")}</h1>
      <p class="muted" style="margin:6px 0 22px">${L("اختار إنت مين عشان نكمّل.", "Tell us who you are to continue.")}</p>
      <div class="role-grid">
        <a class="role card interactive" href="#/welcome/student"><span class="role-ic">${icon("award", 26)}</span>
          <b>${L("أنا طالب", "I'm a student")}</b><span class="small muted">${L("معايا كود من المدرس", "I have a code from my teacher")}</span></a>
        <a class="role card interactive" href="#/welcome/teacher"><span class="role-ic">${icon("library", 26)}</span>
          <b>${L("أنا مدرس", "I'm a teacher")}</b><span class="small muted">${L("دخول أو حساب جديد", "Sign in or create an account")}</span></a>
      </div>
      <p class="small faint" style="margin-top:20px;text-align:center"><a href="#/today" style="color:var(--primary)">${L("جرّب العرض التجريبي الأول", "Try the demo first")}</a></p>`);
  } else if (mode === "student") {
    el.innerHTML = shell(`
      <a class="small faint" href="#/welcome">${icon(ar ? "right" : "left", 14)} ${t("Back")}</a>
      <h1 class="h1" style="margin-top:10px">${L("اكتب الكود بتاعك", "Enter your code")}</h1>
      <p class="muted" style="margin:6px 0 18px">${L("الكود اللي المدرس اداهولك، زي ABCD-2345.", "The code your teacher gave you, like ABCD-2345.")}</p>
      <input class="input code-input" id="code" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-2345" dir="ltr">
      <p class="small" id="msg" style="color:var(--danger);min-height:1.4em;margin:8px 0"></p>
      <button class="btn primary lg block" id="go">${L("دخول", "Join")}</button>`);
    const inp = $("#code", el);
    inp.oninput = () => {
      let v = inp.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
      if (v.length > 4) v = v.slice(0, 4) + "-" + v.slice(4);
      inp.value = v;
    };
    const go = async () => {
      if (inp.value.length < 9) return ($("#msg", el).textContent = L("الكود ٨ حروف وأرقام.", "The code has 8 letters and numbers."));
      $("#go", el).disabled = true;
      try {
        const r = await redeem(inp.value);
        toast(L(`أهلًا ${r.name}!`, `Welcome, ${r.name}!`), "success");
        localStorage.setItem("bignotes-app.justJoined", "1");
        location.hash = "#/today";
        location.reload();
      } catch (e) {
        $("#msg", el).textContent = ar && /code isn't right/.test(e.message) ? "الكود ده مش صح. اتأكد منه مع المدرس." : e.message;
        $("#go", el).disabled = false;
      }
    };
    $("#go", el).onclick = go;
    inp.onkeydown = (e) => e.key === "Enter" && go();
  } else {
    const signup = mode === "teacher-new";
    el.innerHTML = shell(`
      <a class="small faint" href="#/welcome">${icon(ar ? "right" : "left", 14)} ${t("Back")}</a>
      <h1 class="h1" style="margin-top:10px">${signup ? L("حساب مدرس جديد", "New teacher account") : L("دخول المدرس", "Teacher sign in")}</h1>
      <form id="f" class="stack" style="margin-top:16px">
        ${signup ? `<div class="field"><label>${L("اسمك زي ما الطلبة بيعرفوك", "Your name as students know you")}</label><input class="input" name="name" required placeholder="${L("مستر أحمد علي", "Mr Ahmed Ali")}"></div>
        <div class="grid2"><div class="field"><label>${L("المادة", "Subject")}</label><input class="input" name="subject" placeholder="${L("فيزياء", "Physics")}"></div>
        <div class="field"><label>${L("رقم الموبايل", "Mobile")}</label><input class="input" name="phone" inputmode="tel" dir="ltr" placeholder="01xxxxxxxxx"></div></div>` : ""}
        <div class="field"><label>${L("الإيميل", "Email")}</label><input class="input" name="email" type="email" required autocomplete="email" dir="ltr"></div>
        <div class="field"><label>${L("كلمة السر", "Password")}</label><input class="input" name="password" type="password" required minlength="6" autocomplete="${signup ? "new-password" : "current-password"}" dir="ltr"></div>
        <p class="small" id="msg" style="color:var(--danger);min-height:1.4em;margin:0"></p>
        <button class="btn primary lg block">${signup ? L("اعمل الحساب", "Create account") : L("دخول", "Sign in")}</button>
      </form>
      <p class="small muted" style="margin-top:16px;text-align:center">${signup
        ? `${L("عندك حساب؟", "Have an account?")} <a href="#/welcome/teacher" style="color:var(--primary)">${L("ادخل", "Sign in")}</a>`
        : `${L("أول مرة؟", "First time?")} <a href="#/welcome/teacher-new" style="color:var(--primary)">${L("اعمل حساب مدرس", "Create a teacher account")}</a>`}</p>`);
    $("#f", el).onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const btn = e.target.querySelector("button");
      btn.disabled = true;
      $("#msg", el).textContent = "";
      try {
        if (signup) {
          const r = await teacherSignUp(f);
          if (r.confirm) {
            $("#msg", el).style.color = "var(--primary)";
            $("#msg", el).textContent = L("بعتنالك إيميل تأكيد. أكّده وبعدين ادخل.", "We sent you a confirmation email. Confirm it, then sign in.");
            btn.disabled = false;
            return;
          }
        } else await teacherSignIn(f);
        location.hash = "#/t";
        location.reload();
      } catch (err) {
        $("#msg", el).textContent = err.message;
        btn.disabled = false;
      }
    };
  }
  $("#lang", el).onclick = () => setLang(ar ? "en" : "ar");
}
