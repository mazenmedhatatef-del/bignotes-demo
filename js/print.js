// Paper exams: questions + bubble sheet + answer key, and student code cards.
// Opens a print-ready page; the teacher prints or saves it as PDF.
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const L = "ABCDE";
const AR_L = "أبجده";
const hasAr = (s) => /[؀-ۿ]/.test(s);

function open(title, body, css) {
  const w = window.open("", "_blank");
  if (!w) return alert("Allow pop-ups to print.");
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
  @page{size:A4;margin:14mm}
  *{box-sizing:border-box}
  body{font-family:"Cairo","Segoe UI",Arial,sans-serif;color:#111;margin:0;font-size:12pt;line-height:1.5}
  .sheet{page-break-after:always}.sheet:last-child{page-break-after:auto}
  header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2.5px solid #111;padding-bottom:8px;margin-bottom:12px;gap:12px}
  header h1{font-size:18pt;margin:0}header .meta{font-size:10pt;text-align:end}
  .fields{display:flex;gap:18px;margin:6px 0 14px;font-size:11pt}.fields span{flex:1;border-bottom:1px solid #555;padding-bottom:2px}
  .bar{position:fixed;top:0;left:0;right:0;background:#021024;color:#fff;padding:10px 16px;display:flex;gap:10px;align-items:center;font-family:system-ui}
  .bar button{font:inherit;padding:8px 16px;border-radius:8px;border:0;background:#c1e8ff;color:#021024;font-weight:700;cursor:pointer}
  @media print{.bar{display:none}body{margin:0}}
  @media screen{body{padding:64px 24px 24px;background:#e9edf2}.sheet{background:#fff;max-width:210mm;margin:0 auto 18px;padding:14mm;box-shadow:0 2px 12px rgba(0,0,0,.12)}}
  ${css || ""}
  </style></head><body><div class="bar"><button onclick="print()">Print / Save as PDF</button><span>${esc(title)}</span></div>${body}</body></html>`);
  w.document.close();
}

/**
 * items: [{stem, options:[{text}], answerIndex}]
 * versions: how many shuffled versions (A, B…) to reduce copying
 */
export function printExam({ title, teacher = "", subject = "", minutes = 0, items, versions = 1 }) {
  const ar = items.some((q) => hasAr(q.stem));
  const letters = ar ? AR_L : L;
  const dir = ar ? "rtl" : "ltr";
  const T = ar
    ? { name: "الاسم", cls: "المجموعة", code: "الكود", date: "التاريخ", qs: "سؤال", min: "دقيقة", sheet: "ورقة الإجابة (ظلّل دائرة واحدة)", key: "نموذج الإجابة", version: "نموذج", score: "الدرجة" }
    : { name: "Name", cls: "Class", code: "Code", date: "Date", qs: "questions", min: "min", sheet: "Answer sheet (fill one bubble)", key: "Answer key", version: "Version", score: "Score" };

  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const make = (v) => {
    if (v === 0) return items;
    const r = rng(97 + v * 31);
    const order = items.map((q, i) => [r(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    return order.map((i) => {
      const q = items[i];
      const ord = q.options.map((o, k) => [r(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
      return { ...q, options: ord.map((k) => q.options[k]), answerIndex: ord.indexOf(q.answerIndex) };
    });
  };

  let body = "";
  const keys = [];
  for (let v = 0; v < versions; v++) {
    const qs = make(v);
    const ver = versions > 1 ? ` · ${T.version} ${"ABCD"[v]}` : "";
    keys.push({ ver: "ABCD"[v], qs });
    const head = `<header><div><h1>${esc(title)}${ver}</h1><div>${esc(subject)}</div></div>
      <div class="meta">${esc(teacher)}<br>${qs.length} ${T.qs}${minutes ? ` · ${minutes} ${T.min}` : ""}</div></header>
      <div class="fields"><span>${T.name}:</span><span>${T.cls}:</span><span>${T.code}:</span><span>${T.score}: ……/${qs.length}</span></div>`;
    body += `<section class="sheet" dir="${dir}">${head}<ol class="qs">${qs
      .map(
        (q) => `<li><div class="stem">${esc(q.stem)}</div><div class="opts">${q.options
          .map((o, k) => `<span><b>${letters[k]})</b> ${esc(o.text)}</span>`)
          .join("")}</div></li>`
      )
      .join("")}</ol></section>`;
    body += `<section class="sheet" dir="${dir}">${head}<h2 class="st">${T.sheet}</h2><div class="bubbles">${qs
      .map(
        (q, i) => `<div class="brow"><b>${i + 1}</b>${q.options.map((_, k) => `<i>${letters[k]}</i>`).join("")}</div>`
      )
      .join("")}</div></section>`;
  }
  body += `<section class="sheet" dir="${dir}"><header><div><h1>${T.key}</h1><div>${esc(title)}</div></div><div class="meta">${esc(teacher)}</div></header>${keys
    .map(
      (k) => `${versions > 1 ? `<h2 class="st">${T.version} ${k.ver}</h2>` : ""}<div class="key">${k.qs
        .map((q, i) => `<span><b>${i + 1}</b> ${letters[q.answerIndex]}</span>`)
        .join("")}</div>`
    )
    .join("")}</section>`;

  open(title, body, `
  ol.qs{padding-inline-start:1.4em;margin:0}ol.qs li{margin:0 0 12px;break-inside:avoid}
  .stem{font-weight:600;margin-bottom:4px}.opts{display:grid;grid-template-columns:1fr 1fr;gap:2px 18px}
  h2.st{font-size:13pt;margin:4px 0 12px}
  .bubbles{columns:3;column-gap:22px}.brow{display:flex;align-items:center;gap:7px;margin:0 0 7px;break-inside:avoid}
  .brow b{width:24px;text-align:center}.brow i{width:22px;height:22px;border:1.6px solid #222;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:9pt}
  .key{display:grid;grid-template-columns:repeat(6,1fr);gap:6px 10px;margin-bottom:16px}.key span{border:1px solid #bbb;border-radius:6px;padding:4px 8px}`);
}

/** Cards with each student's join code, to cut out and hand over. */
export function printCodes({ teacher, link, students }) {
  const body = `<section class="sheet" dir="rtl"><header><div><h1>أكواد الطلاب</h1><div>${esc(teacher)}</div></div><div class="meta">${esc(link)}</div></header>
  <div class="codes">${students
    .map(
      (s) => `<div class="cc"><div class="n">${esc(s.name)}</div><div class="c">${esc(s.code)}</div>
      <div class="h">ادخل على <b>${esc(link)}</b><br>واختار «أنا طالب» واكتب الكود</div></div>`
    )
    .join("")}</div></section>`;
  open("Student codes", body, `.codes{display:grid;grid-template-columns:1fr 1fr;gap:10px}
  .cc{border:1.5px dashed #555;border-radius:10px;padding:12px;break-inside:avoid;text-align:center}
  .cc .n{font-weight:700;font-size:13pt}.cc .c{font-family:Consolas,monospace;font-size:20pt;letter-spacing:.12em;margin:6px 0;direction:ltr}
  .cc .h{font-size:9.5pt;color:#444}.cc .h b{direction:ltr;unicode-bidi:embed}`);
}
