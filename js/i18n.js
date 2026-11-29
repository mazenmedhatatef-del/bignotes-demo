// Arabic / English. New screens call t("English text"); older screens are translated on the fly
// (exact text matches + a few patterns) so the whole app follows the chosen language.
const LANG_KEY = "bignotes-app.lang";
export const lang = () => localStorage.getItem(LANG_KEY) || "ar";
export const isAr = () => lang() === "ar";
export function setLang(l) {
  localStorage.setItem(LANG_KEY, l);
  location.reload();
}

export const AR = {
  // navigation
  Study: "مذاكرة", Today: "النهارده", Library: "الدروس", Notes: "الملخصات", Practice: "تدريب",
  "Question bank": "بنك الأسئلة", Qbank: "الأسئلة", Flashcards: "الكروت", Cards: "الكروت",
  "Step-by-step problems": "مسائل خطوة بخطوة", Problems: "المسائل", "Match game": "لعبة التوصيل",
  Tools: "أدوات", "Focus timer": "مؤقت التركيز", Exams: "الامتحانات", Leaderboard: "الأوائل",
  Dashboard: "لوحة التحكم", Students: "الطلاب", Lessons: "الدروس", Classes: "المجموعات",
  "Sign out": "تسجيل خروج", "Sign in": "تسجيل دخول", Account: "الحساب", Teacher: "المدرس",
  "Live demo": "عرض تجريبي", Overview: "نظرة عامة",
  // today
  "Up next": "اللي عليك دلوقتي", "Start review": "ابدأ المراجعة", "Daily goal": "هدف اليوم",
  "Goal smashed.": "خلّصت هدفك!", "Practice now": "اتدرب دلوقتي", "All caught up": "خلّصت كل حاجة",
  "Generate more": "ولّد أكتر", Focus: "تركيز", "Let's set you up": "يلا نبدأ",
  "Try the sample quiz": "جرّب امتحان العينة", "See the lessons": "شوف الدروس", "Get this for your center": "عايزه لسنترك",
  "Fix your weak spots": "صلّح نقط ضعفك", "Nothing due. Nice.": "مفيش حاجة مستنياك. عاش!",
  Subjects: "المواد", "Your subjects": "موادك", "This week": "الأسبوع ده", Streak: "أيام متتالية",
  Accuracy: "نسبة الصح", Studied: "وقت المذاكرة", Questions: "أسئلة", Cases: "مسائل",
  // qbank / quiz
  Subject: "المادة", Lesson: "الدرس", "All subjects": "كل المواد", "All lessons": "كل الدروس",
  "Smart mix": "خليط ذكي", Unseen: "لسه متحلتش", Incorrect: "غلطت فيها", Flagged: "متعلّم عليها", All: "الكل",
  "How many": "كام سؤال", Mode: "الطريقة", Tutor: "تعليمي", "Timed exam": "امتحان بوقت", Max: "الكل",
  Browse: "تصفّح", Next: "التالي", Previous: "السابق", Finish: "إنهاء", Correct: "صح", Incorrect_: "غلط",
  "Why the other options are wrong": "ليه باقي الاختيارات غلط", "Explain more": "اشرح أكتر",
  Formulas: "القوانين", "Formulas & constants": "القوانين والثوابت", "Flag question": "علّم على السؤال",
  "Review mistakes": "راجع أخطاءك", "New quiz": "امتحان جديد", "Back to Qbank": "رجوع لبنك الأسئلة",
  // cards
  "Tap or press": "دوس أو اضغط", "to reveal": "عشان تشوف الإجابة", Again: "تاني", Hard: "صعب", Good: "كويس", Easy: "سهل",
  "Review cards": "راجع الكروت", "New cards": "كروت جديدة", Due: "مستحق", Learning: "بتتعلم", Mature: "ثابتة",
  // cases
  Problem: "مسألة", "Final answer": "الإجابة النهائية", "Exam tips": "نصايح الامتحان", "show all": "اعرض الكل",
  // notes / library
  "High-yield": "أهم النقاط", Lessons_: "الدروس", "Open PDF": "افتح الـPDF", "New subject": "مادة جديدة",
  "Generate for all lessons": "ولّد لكل الدروس", "No questions yet": "لسه مفيش أسئلة", "No notes yet": "لسه مفيش ملخصات",
  // focus
  Start: "ابدأ", Pause: "إيقاف مؤقت", Reset: "إعادة", Break: "استراحة",
  // generic
  Save: "حفظ", Cancel: "إلغاء", Delete: "حذف", Edit: "تعديل", Close: "إغلاق", Back: "رجوع", Done: "تم",
  Add: "إضافة", Print: "طباعة", Publish: "نشر", Unpublish: "إلغاء النشر", Published: "منشور", Draft: "مسودة",
  Approve: "اعتماد", Approved: "معتمد", "Approve all": "اعتمد الكل", Search: "بحث", Name: "الاسم",
  easy: "سهل", medium: "متوسط", hard: "صعب",
  // collected from the student screens
  "Study OS · demo": "عرض تجريبي", "Short sessions, every day. That's how top scorers do it.": "شوية كل يوم، كده الأوائل بيذاكروا.",
  "Ten questions a day beat a hundred the night before.": "عشر أسئلة كل يوم أحسن من مية ليلة الامتحان.",
  "Read it, test it, review it. That's the whole secret.": "اقرا، امتحن نفسك، راجع. ده كل السر.",
  "Every mistake today is a mark saved in the exam.": "كل غلطة النهارده درجة محفوظة في الامتحان.",
  "Your teacher explains it once. The app keeps it fresh.": "المدرس بيشرح مرة، والتطبيق بيفكّرك على طول.",
  "One lesson today. Tomorrow you'll thank yourself.": "درس واحد النهارده، وبكرة هتشكر نفسك.",
  "Bubble sheet ready? Practise like it's the real exam.": "جاهز للبابل شيت؟ اتدرب كأنه الامتحان الحقيقي.",
  ready: "مستنيينك", "Cards due today": "كروت النهارده", "Questions in bank": "أسئلة في البنك", "Overall accuracy": "نسبة الصح الكلية",
  Consistency: "الاستمرارية", "last 22 weeks": "آخر ٢٢ أسبوع", Less: "أقل", More: "أكتر", days: "يوم", "Subject mastery": "إتقان المواد",
  "Weakest topics": "أضعف الأجزاء", "Answer a few questions and your weak topics will show up here.": "حل كام سؤال وهتظهر هنا الأجزاء اللي محتاجة مراجعة.",
  "High-yield summaries written from your lessons — read before you quiz.": "ملخصات من دروسك، اقراها قبل ما تمتحن نفسك.",
  "Tutor: see the answer and explanation right after each question.": "تعليمي: بتشوف الإجابة والشرح بعد كل سؤال.",
  "Timed: answers at the end, like the real exam.": "بوقت: الإجابات في الآخر زي الامتحان الحقيقي.",
  "Practice · FSRS spaced repetition": "تدريب · مراجعة متباعدة ذكية", Match: "توصيل", "Review forecast": "مراجعات الأيام الجاية",
  "Problems built from your lessons — work through them step by step.": "مسائل من دروسك، حلها خطوة بخطوة.",
  new: "جديد", Game: "لعبة", "Tap a question, then its answer. Wrong pairs add 1 second.": "دوس على سؤال وبعدين إجابته. كل غلطة بثانية زيادة.",
  "Focus · 25m": "تركيز · ٢٥ د", "Break · 5m": "استراحة · ٥ د", "Deep work": "تركيز عميق",
  "Tip: put the iPad in Do Not Disturb. The screen stays awake while the timer runs.": "نصيحة: اقفل الإشعارات. الشاشة هتفضل منوّرة طول ما المؤقت شغال.",
  "Ask AI tutor": "اسأل المساعد", Generate: "ولّد", "AI study builder": "مساعد الذكاء الاصطناعي", "Generate from pages": "ولّد من الصفحات",
  Pages: "الصفحات", "This page": "الصفحة دي", Make: "اعمل", MCQs: "أسئلة", Depth: "العمق", Light: "خفيف", Standard: "عادي", Deep: "عميق",
  "From this lesson": "من الدرس ده", "Quiz this lesson": "امتحن نفسك في الدرس", New: "جديد", Space: "مسافة", "Show answer": "اعرض الإجابة",
  "Exam in": "الامتحان بعد", "Search questions or topics": "دوّر في الأسئلة", "Switch light or dark": "فاتح أو غامق",
  "Live AI writing is switched on during the presentation.": "الذكاء الاصطناعي بيكتب لايف من حساب المدرس.",
  "Welcome to": "أهلًا بيك في", "Hi,": "أهلًا", "Hi": "أهلًا", "Let's begin": "يلا نبدأ", "Every lesson,": "كل درس،", "exam-ready": "جاهز للامتحان",
  "Your lessons become questions, flashcards & step-by-step problems.": "دروسك بتتحول لأسئلة وكروت ومسائل خطوة بخطوة.",
  "PDF → MCQs": "PDF ← أسئلة", "Smart flashcards": "كروت ذكية", "AI tutor": "مساعد ذكي", "Arabic & English": "عربي وإنجليزي",
  "Your PDFs → exam practice,": "مذكراتك ← تدريب امتحانات،", "in seconds": "في ثواني", "Prepared for": "متجهّز لـ",
  "Lesson": "الدرس", Champion: "يا بطل", "Answer": "الإجابة", "Lessons": "الدروس",
  "Two sample lessons are loaded: Physics in English and Biology in Arabic. Students upload your lesson PDFs and the AI writes bubble-sheet MCQs with explanations, flashcards that repeat at the right time, step-by-step problems and a revision sheet.": "فيه درسين عينة: فيزياء بالإنجليزي وأحياء بالعربي. المدرس يرفع مذكرته والذكاء الاصطناعي يكتب أسئلة بابل شيت بشرحها، وكروت بتتكرر في الوقت الصح، ومسائل خطوة بخطوة، وورقة مراجعة.",
  // quiz results, cards, misc
  "See results": "شوف النتيجة", "Quiz complete": "خلصت", "Excellent.": "ممتاز!", "Solid work.": "شغل جامد.", "Getting there.": "قربت.",
  "Good — now you know what to review.": "كويس، كده عرفت تراجع إيه.", "Back to bank": "رجوع لبنك الأسئلة", "By topic": "حسب الجزء",
  "Tip:": "نصيحة:", Keys: "أزرار", "Timed exam: 72 seconds per question, answers revealed at the end.": "امتحان بوقت: ٧٢ ثانية لكل سؤال، والإجابات في الآخر.",
  "End quiz": "إنهاء", "End review": "إنهاء المراجعة", "Answer options": "الاختيارات", "Tap to show answer": "دوس عشان تشوف الإجابة",
  "Answer shown": "الإجابة ظاهرة", "Reset timer": "إعادة المؤقت", "Skip to next phase": "المرحلة اللي بعدها",
  "Tip: turn on Do Not Disturb. The screen stays awake while the timer runs.": "نصيحة: شغّل «عدم الإزعاج». الشاشة هتفضل منوّرة طول ما المؤقت شغال.",
  "all material seen": "شفت كل الدروس", "Study activity over the last 22 weeks": "مذاكرتك آخر ٢٢ أسبوع", Main: "القائمة",
  "Tap an answer": "اختار إجابة", "Delete sheet": "حذف الملخص", "Edit card": "تعديل الكارت", "Delete card": "حذف الكارت", "Suspend card": "إيقاف الكارت",
};


// dynamic strings from the older screens
const PATTERNS = [
  [/^(\d+) cards are ready$/, (m) => `${m[1]} كارت مستنيين`],
  [/^(\d+)-day streak$/, (m) => `${m[1]} يوم ورا بعض`],
  [/^Question (\d+) of (\d+)$/, (m) => `سؤال ${m[1]} من ${m[2]}`],
  [/^Step (\d+) of (\d+)$/, (m) => `خطوة ${m[1]} من ${m[2]}`],
  [/^Start (\d+) questions$/, (m) => `ابدأ ${m[1]} سؤال`],
  [/^(\d+)% correct$/, (m) => `${m[1]}% صح`],
  [/^(\d+) to go$/, (m) => `فاضل ${m[1]}`],
  [/^of (\d+)$/, (m) => `من ${m[1]}`],
  [/^(\d+) questions? waiting$/, (m) => `${m[1]} سؤال مستنيك`],
  [/^Good (morning|afternoon|evening),?$/, (m) => ({ morning: "صباح الخير،", afternoon: "نهارك سعيد،", evening: "مساء الخير،" })[m[1]]],
  [/^Pages (\d+)–(\d+)$/, (m) => `صفحات ${m[1]}–${m[2]}`],
  [/^(\d+) cards are$/, (m) => `${m[1]} كارت`],
  [/^(\d+) reviews? due and (\d+) new cards? for today\. Short sessions every day beat long ones\.$/, (m) => `${m[1]} مراجعة و${m[2]} كارت جديد النهارده. شوية كل يوم أحسن من كتير مرة واحدة.`],
  [/^(\d+) cards? · (\d+) questions?$/, (m) => `${m[1]} كارت · ${m[2]} سؤال`],
  [/^(\d+)m studied today$/, (m) => `${m[1]} دقيقة مذاكرة النهارده`],
  [/^(\d+)\/(\d+) mature$/, (m) => `${m[1]}/${m[2]} ثابتة`],
  [/^(\d+) lessons? · (\d+) Qs · (\d+) cards$/, (m) => `${m[1]} درس · ${m[2]} سؤال · ${m[3]} كارت`],
  [/^(\d+) sheets?$/, (m) => `${m[1]} ورقة`],
  [/^(\d+) questions · (\d+)% seen · (\d+)% correct$/, (m) => `${m[1]} سؤال · اتشاف ${m[2]}% · صح ${m[3]}%`],
  [/^(\d+) cards · (\d+) mature · (\d+) new left today$/, (m) => `${m[1]} كارت · ${m[2]} ثابتة · فاضل ${m[3]} جديد النهارده`],
  [/^Review all · (\d+)$/, (m) => `راجع الكل · ${m[1]}`],
  [/^(\d+) reviews · next 14 days$/, (m) => `${m[1]} مراجعة · الـ١٤ يوم الجايين`],
  [/^Study (\d+)$/, (m) => `ذاكر ${m[1]}`],
  [/^(\d+) due$/, (m) => `${m[1]} مستحق`],
  [/^(\d+) new$/, (m) => `${m[1]} جديد`],
  [/^(\d+) steps$/, (m) => `${m[1]} خطوات`],
  [/^exam in (\d+) days$/, (m) => `الامتحان بعد ${m[1]} يوم`],
  [/^(\d+)d$/, (m) => `${m[1]} يوم`],
  [/^Prepared for (.+)$/, (m) => `متجهّز لـ ${m[1]}`],
  [/^focused today · (\d+) rounds? this session$/, (m) => `ركّزت النهارده · ${m[1]} جولة`],
  [/^Correct answer: ([A-E])$/, (m) => `الإجابة الصح: ${m[1]}`],
  [/^(\d+)m · (\d+)s per question$/, (m) => `${m[1]} دقيقة · ${m[2]} ثانية للسؤال`],
  [/^Retry (\d+) wrong$/, (m) => `أعد الـ${m[1]} الغلط`],
  [/^You: ([A-E])\. ([\s\S]+)$/, (m) => `إجابتك: ${m[1]}. ${m[2]}`],
  [/^(\d+) done$/, (m) => `${m[1]} خلصوا`],
  [/^(\d+)\/day$/, (m) => `${m[1]} في اليوم`],
  [/^to cover (\d+) new items$/, (m) => `عشان تخلّص ${m[1]} جديد`],
  [/^([\d\u0660-\u0669]+ [^·]+) · pace$/, (m) => `${m[1]} · المعدل`],
  [/^Tap an answer · (.+)$/, () => "اختار إجابة · × تشطب اختيار"],
];

export function t(s) {
  if (!isAr()) return s;
  return AR[s] ?? s;
}

function tr(text) {
  const raw = text.trim();
  if (!raw || raw.length > 400) return null;
  let out = AR[raw];
  if (out === undefined)
    for (const [re, fn] of PATTERNS) {
      const m = raw.match(re);
      if (m) {
        out = fn(m);
        break;
      }
    }
  return out === undefined ? null : text.replace(raw, out);
}

const ATTRS = ["placeholder", "aria-label", "title"];
export function translateTree(root) {
  if (!isAr() || !root) return;
  if (root.nodeType === 3) {
    const v = tr(root.nodeValue);
    if (v !== null) root.nodeValue = v;
    return;
  }
  if (root.nodeType !== 1 || root.closest?.("[data-raw], .qstem, .option .grow, .fc-text, .notes-body")) return;
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = root; n; n = tw.nextNode()) {
    if (n.nodeType === 3) {
      if (n.parentElement?.closest("[data-raw], .qstem, .fc-text")) continue;
      const v = tr(n.nodeValue);
      if (v !== null) n.nodeValue = v;
    } else
      for (const a of ATTRS) {
        const v = n.getAttribute?.(a);
        if (v) {
          const x = tr(v);
          if (x !== null) n.setAttribute(a, x);
        }
      }
  }
}

export function startI18n() {
  const ar = isAr();
  document.documentElement.lang = ar ? "ar" : "en";
  document.documentElement.dir = ar ? "rtl" : "ltr";
  if (!ar) return;
  const l = document.createElement("link");
  l.rel = "stylesheet";
  l.href = "https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap";
  document.head.appendChild(l);
  translateTree(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") translateTree(m.target);
      else m.addedNodes.forEach(translateTree);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
