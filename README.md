# BigNotes — Med Study OS (iPad)

A study app for a 2nd-year medical student. Upload lecture PDFs and Google Gemini (free tier) turns them into:

- **MCQs** (single best answer, USMLE-style vignettes) with an explanation for *every* option, a "Pearl", and "Explain more" (English or Egyptian Arabic)
- **Flashcards** scheduled with **FSRS** (the algorithm modern Anki uses)
- **Clinical cases**: a step-by-step patient case, ending with the diagnosis and teaching points

Also: **AI Notes** (high-yield summary sheets for each lecture, with tables and mnemonics), **Match game** (timed tap-to-pair from your cards), **Review forecast** (14 days), and **Exam pace** (items per day you need to finish before the exam).

Themes: **Ocean** (default, palette #021024 · #052659 · #5483B3 · #7DA0CA · #C1E8FF), **Ocean Light**, **Midnight Scrubs** (the original OLED teal), and **Auto**.
Fonts: **Surgena** SemiBold for headings and numbers (the free personal-use version, see `assets/fonts/README.txt`), and **Sora** for body text.

Also included: a Today dashboard (daily goal, streak, heatmap, exam countdowns, weak topics), Question bank (Smart mix / incorrect / flagged, Tutor or Timed exam mode), Focus timer, Midnight/Day themes, backup and restore. It works offline once installed.

No server and no build step. Plain HTML/CSS/JS (ES modules). All data stays on the iPad (IndexedDB).

## Run locally
```
python -m http.server 5173
```
Then open http://localhost:5173

## Put it on the iPad
It has to be served over **HTTPS** (any static host works: GitHub Pages, Netlify, Cloudflare Pages).
1. Upload this whole folder to the host.
2. On the iPad, open the link in **Safari**, tap **Share**, then **Add to Home Screen**.
3. Open the private **setup link** once on the iPad: `https://<site>/#setup=<GEMINI_KEY>`. It saves the key on the device. The key is never in this public repo. You can also paste a key in Settings.

## طريقة التشغيل على الآيباد (بالعربي)
1. ارفع الفولدر ده على أي استضافة مجانية بـHTTPS (GitHub Pages أو Netlify).
2. افتح اللينك من **Safari** على الآيباد، ودوس **Share** وبعدين **Add to Home Screen**.
3. افتح **لينك الإعداد** مرة واحدة على الآيباد (`#setup=` + المفتاح)، والمفتاح بيتحفظ على الجهاز. المفتاح مش موجود في الكود العام خالص.
4. من **Library** اعمل المواد، وارفع ملازم الـPDF، وافتح أي ملزمة ودوس **Generate**.

## Files
- `js/ai.js`: Gemini prompts and JSON schemas (edit `SYSTEM` to tune question style)
- `js/fsrs.js`: spaced-repetition scheduler
- `js/pdf.js`: pdf.js loading, rendering, text extraction
- `js/views/*`: screens
- `css/app.css`: design system and themes (tokens at the top)
- `js/views/notes.js`, `js/views/match.js`: AI notes and the Match game
- `sw.js`: offline cache (bump `VERSION` after big changes)
