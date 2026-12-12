# Portfolio Build Workflow

## Architecture
```
portfolio.html  ← editable source (gitignored, local only)
     ↓  npm run build
index.html      ← minified + class-obfuscated output (committed to git → GitHub Pages)
```

## After Any Change to portfolio.html

Run this single command:
```bash
npm run build
```

That's it. It will:
1. Replace all 103 CSS class names with Harry Potter spell/character names
2. Minify HTML, inline CSS, and inline JS
3. Output `index.html` with the wizard ASCII art comment at the top

Then commit:
```bash
git add index.html && git commit -m "your message"
```

## What the Build Does (build.js)
- Reads `portfolio.html`
- Obfuscates class names via `CLASS_MAP` (e.g. `hero-title` → `bellatrix`, `loading` → `potter`)
- Passes through `html-minifier-terser` with:
  - `collapseWhitespace`, `removeComments`, `minifyCSS`, `minifyJS` (mangle + compress)
- Prepends the wizard ASCII art HTML comment
- Writes to `index.html`

## Class Name Mapping
Defined in `build.js` → `CLASS_MAP`. If you add a new class to `portfolio.html`:
1. Add it to `CLASS_MAP` in `build.js` with a Harry Potter word
2. Run `npm run build`

## Files
| File | Purpose |
|------|---------|
| `portfolio.html` | Readable source — edit this |
| `index.html` | Build output — never edit directly |
| `build.js` | Build script + class map |
| `package.json` | Defines `npm run build` |
| `.gitignore` | Ignores `portfolio.html` and `node_modules/` |

## Résumé
`resume.html` is standalone (no build step). Its "Download PDF" button serves `images/Pankaj_Kumar_Resume.pdf`.
After any change to `resume.html`, regenerate that PDF with `npm run resume:pdf` (headless Chrome Canary, prints the Paper mode).

## Skills
Skills for Claude live in `skills/<name>/` (`SKILL.md` + `references/`). `.claude/skills` is a link to `skills/`, so Claude loads them from there.
Every session sees each skill's `description`, so that line decides whether a skill gets used. Write it as "what it holds + Use before/when …", naming the files, features and words a task would mention.

How to work with them:
- **Use:** before changing something a skill covers, read its `SKILL.md` and the reference it points to, and follow the decisions there unless the user overrides one.
- **Keep current:** when the user decides something that changes a skill (a decision, a rejected option, a new rule), update that skill in the same task.
- **Grow:** when a task ends in research or decisions worth keeping for an area no skill covers (more than a one-off fix), offer to save them as a new skill. Keep `SKILL.md` short: what it covers, a "task → reference to read" table, and principles. Put details in `references/`.
When you add a skill or a file to one, add it to the `SKILLS` list in `skills/index.html`, the page that shows them all (`/skills/` on the site; it reads each `SKILL.md`'s name and description). Each entry is `{ dir, tags, files }`: give it 2–4 short lowercase `tags` (reuse existing ones where they fit) — they become the library's filter chips.

## Never
- Edit `index.html` directly — it gets overwritten on every build
- Commit `portfolio.html` — it's gitignored intentionally

---

## Tracker App

Source: `tracker/index.html` (markup), `tracker/app.css`, `tracker/js/*.js` (plain scripts sharing one scope, no build step)  
Feature reference: `tracker/FEATURES.md` — one line per feature with the file and names to search for; it also says how the JS files load. Keep it updated whenever features are added or changed.  
Sessions are one Firestore record each, created at START (`tracker/js/sessions.js`). Before changing how sessions start, end or sync, run `node --test tracker/tests/*.test.mjs`; after, also run the click-through (`node tracker/tests/make-e2e.mjs`, then open `/tracker/tests/e2e.html#run`).  
Vendored editor: `tracker/vendor/crepe.js` + `crepe.css` (Milkdown Crepe for the journal's writing box) are prebuilt and committed. Don't edit them; rebuild with `sh tracker/vendor/build-crepe.sh` only when updating Crepe. If you rename or add vendor files, update `SHELL` in `tracker/sw.js` and bump `CACHE`.
