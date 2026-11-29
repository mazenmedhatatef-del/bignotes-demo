// School wording for the teachers' demo: the views were written for university
// ("lecture", "patient", "diagnosis"), so on the school profile we swap the words on screen.
const SWAPS = [
  [/\bLectures\b/g, "Lessons"],
  [/\blectures\b/g, "lessons"],
  [/\bLecture\b/g, "Lesson"],
  [/\blecture\b/g, "lesson"],
  [/\bPatients built from your lessons\b/g, "Problems built from your lessons"],
  [/\bpatient scenarios\b/g, "step-by-step problems"],
  [/\bPatients\b/g, "Problems"],
  [/\bPatient\b/g, "Problem"],
  [/\bClinical cases\b/g, "Step-by-step problems"],
  [/\bclinical cases\b/g, "step-by-step problems"],
  [/\bClinical case\b/g, "Problem"],
  [/\bNo cases yet\b/g, "No problems yet"],
  [/\bDiagnosis\b/g, "Final answer"],
  [/\bTeaching points\b/g, "Exam tips"],
];
const ATTRS = ["placeholder", "aria-label", "title"];
const test = /lecture|Lecture|atient|linical|Diagnosis|Teaching points|No cases yet/;

function fix(str) {
  if (!str || !test.test(str)) return str;
  for (const [re, to] of SWAPS) str = str.replace(re, to);
  return str;
}

function walk(root) {
  if (root.nodeType === 3) {
    const v = fix(root.nodeValue);
    if (v !== root.nodeValue) root.nodeValue = v;
    return;
  }
  if (root.nodeType !== 1 || root.closest?.("[data-raw]")) return;
  for (const a of ATTRS) {
    const v = root.getAttribute?.(a);
    if (v && test.test(v)) root.setAttribute(a, fix(v));
  }
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n;
  while ((n = tw.nextNode())) {
    if (n.nodeType === 3) {
      if (test.test(n.nodeValue)) n.nodeValue = fix(n.nodeValue);
    } else for (const a of ATTRS) {
      const v = n.getAttribute(a);
      if (v && test.test(v)) n.setAttribute(a, fix(v));
    }
  }
}

// Arabic lists and tables: bullets and columns should run right-to-left too
const firstStrong = /[A-Za-z؀-ۿ]/;
function rtl(root) {
  if (root.nodeType !== 1) return;
  const els = root.matches?.("ul,ol,table,.options,.vitals") ? [root] : [];
  els.push(...(root.querySelectorAll?.("#main ul, #main ol, #main table, #main .options, #main .vitals, .modal ul, .modal table") || []));
  for (const el of els) {
    if (el.hasAttribute("dir") && !el.dataset.autoDir) continue;
    // first real letter, ignoring the A/B/C/D keys, badges and hidden labels
    let ch = "";
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t; !ch && (t = tw.nextNode()); ) {
      if (t.parentElement?.closest(".key, .badge, .strike-btn, .sr-only, kbd")) continue;
      ch = (t.nodeValue.match(firstStrong) || [""])[0];
    }
    const d = /[؀-ۿ]/.test(ch) ? "rtl" : "ltr";
    if (el.getAttribute("dir") !== d) {
      el.setAttribute("dir", d);
      el.dataset.autoDir = "1";
    }
  }
}

export function startSchoolWording() {
  walk(document.body);
  rtl(document.body);
  new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") walk(m.target);
      else
        m.addedNodes.forEach((n) => {
          walk(n);
          rtl(n.nodeType === 1 ? n : n.parentElement || document.body);
        });
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}
