import { db } from "../db.js";
import { icon, esc, $$, emptyState, subjectBadge, confirmDialog, toast, plural } from "../ui.js";
import { subjectsMap, docsMap } from "./common.js";
import { go } from "../app.js";

// AI high-yield notes — list of lectures that have notes
export async function render(el) {
  const [{ list: subjects, map: smap }, { map: dmap }, notes] = await Promise.all([subjectsMap(), docsMap(), db.all("notes")]);
  const byDoc = {};
  notes.forEach((n) => (byDoc[n.docId] ||= []).push(n));
  const docIds = Object.keys(byDoc).filter((d) => dmap[d]);

  el.innerHTML = `<div class="page">
    <header class="page-head"><div><div class="eyebrow">Study</div><h1 class="h1" style="margin-top:6px">Notes</h1>
      <p class="small faint" style="margin-top:6px">High-yield summaries written from your lectures — read before you quiz.</p></div></header>
    ${
      !docIds.length
        ? `<div class="card">${emptyState("file", "No notes yet", "Open a lecture and keep <b>Notes</b> switched on when you tap Generate — you'll get a clean high-yield sheet for every few pages.", `<a class="btn primary" href="#/library">${icon("library")} Go to Library</a>`)}</div>`
        : subjects
            .map((s) => {
              const ds = docIds.filter((d) => dmap[d].subjectId === s.id);
              if (!ds.length) return "";
              return `<section class="section" style="margin-top:24px"><div class="section-head"><h2 class="h3 row" style="gap:8px"><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</h2></div>
              <div class="grid grid-auto">${ds
                .map((d) => {
                  const ns = byDoc[d];
                  const hy = ns.flatMap((n) => n.highYield || []).slice(0, 2);
                  return `<a class="card interactive subject-card" href="#/notes/${d}" style="--c:${s.color};min-height:180px">
                  <div class="row between"><div class="subject-glyph">${icon("file", 22)}</div><span class="badge">${plural(ns.length, "sheet")}</span></div>
                  <div><div class="h3" style="font-size:1rem">${esc(dmap[d].name)}</div>
                  ${hy.map((h) => `<div class="xs muted" style="margin-top:6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden">• ${esc(h)}</div>`).join("")}</div></a>`;
                })
                .join("")}</div></section>`;
            })
            .join("")
    }
  </div>`;
}

// Reader for one lecture's notes
export async function renderDocNotes(el, [docId]) {
  const doc = await db.get("docs", docId);
  if (!doc) return go("notes");
  const { map: smap } = await subjectsMap();
  const notes = (await db.by("notes", "docId", docId)).sort((a, b) => a.pageFrom - b.pageFrom);
  const s = smap[doc.subjectId];

  el.innerHTML = `<div class="page" style="max-width:900px">
    <a href="#/notes" class="btn ghost sm" style="margin-left:-12px;margin-bottom:12px">${icon("left", 16)} Notes</a>
    <header class="page-head">
      <div><div class="row wrap" style="gap:6px;margin-bottom:10px">${subjectBadge(s)}<span class="badge">${plural(notes.length, "sheet")}</span></div>
      <h1 class="h1">${esc(doc.name)}</h1></div>
      <div class="actions"><a class="btn" href="#/doc/${docId}">${icon("file", 16)} Open PDF</a></div>
    </header>
    ${
      !notes.length
        ? `<div class="card">${emptyState("file", "No notes for this lecture", "Open the PDF and generate with <b>Notes</b> switched on.", `<a class="btn primary" href="#/doc/${docId}">Open PDF</a>`)}</div>`
        : `${notes.length > 1 ? `<nav class="chips" style="margin-bottom:24px" aria-label="Jump to sheet">${notes.map((n, k) => `<a class="chip" href="#n${k}" data-jump="${k}">p${n.pageFrom}–${n.pageTo}</a>`).join("")}</nav>` : ""}
        <div class="stack" style="gap:28px">${notes.map(sheet).join("")}</div>`
    }
  </div>`;

  $$("[data-jump]", el).forEach(
    (a) =>
      (a.onclick = (e) => {
        e.preventDefault();
        el.querySelector("#n" + a.dataset.jump)?.scrollIntoView({ behavior: "smooth", block: "start" });
      })
  );
  $$("[data-delnote]", el).forEach(
    (b) =>
      (b.onclick = async () => {
        if (await confirmDialog("Delete this notes sheet?", "You can generate it again from the PDF.")) {
          await db.del("notes", b.dataset.delnote);
          toast("Sheet deleted");
          renderDocNotes(el, [docId]);
        }
      })
  );
}

function sheet(n, k) {
  return `<article class="card pad-lg note-sheet" id="n${k}">
    <div class="row between" style="align-items:flex-start;gap:12px">
      <div><div class="eyebrow">Pages ${n.pageFrom}–${n.pageTo}</div><h2 class="h2" style="margin-top:6px;font-size:1.5rem">${esc(n.title)}</h2></div>
      <button class="icon-btn" data-delnote="${n.id}" aria-label="Delete sheet">${icon("trash", 18)}</button>
    </div>
    <p class="muted" style="margin-top:12px;line-height:1.7">${esc(n.summary)}</p>
    ${
      n.highYield?.length
        ? `<div class="hy-box"><div class="eyebrow" style="color:var(--warning);margin-bottom:8px">${icon("zap", 14, 'style="display:inline;vertical-align:-2px"')} High-yield</div>
      <ul>${n.highYield.map((h) => `<li>${esc(h)}</li>`).join("")}</ul></div>`
        : ""
    }
    ${n.sections
      .map(
        (sec) => `<section class="note-sec"><h3>${esc(sec.heading)}${sec.page ? ` <span class="xs faint">p.${sec.page}</span>` : ""}</h3>
      <ul>${sec.points.map((p) => `<li>${esc(p)}</li>`).join("")}</ul></section>`
      )
      .join("")}
    ${
      n.comparison?.headers?.length && n.comparison?.rows?.length
        ? `<div style="overflow-x:auto;margin-top:20px">${n.comparison.title ? `<div class="label" style="margin-bottom:8px">${esc(n.comparison.title)}</div>` : ""}
      <table class="table"><thead><tr>${n.comparison.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${n.comparison.rows.map((r) => `<tr>${r.map((c, i) => `<td ${i === 0 ? 'style="font-weight:600"' : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`
        : ""
    }
    ${
      n.mnemonics?.length
        ? `<div class="grid grid-2" style="margin-top:20px;gap:10px">${n.mnemonics
            .map((m) => `<div class="mnemo"><div class="xs" style="color:var(--violet);font-weight:700;letter-spacing:.06em;text-transform:uppercase">${icon("lightbulb", 13, 'style="display:inline;vertical-align:-2px"')} ${esc(m.title)}</div><div class="small" style="margin-top:6px;white-space:pre-wrap">${esc(m.text)}</div></div>`)
            .join("")}</div>`
        : ""
    }
  </article>`;
}
