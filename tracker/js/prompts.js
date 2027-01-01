'use strict';
// Journal prompts (questions to start writing) and the one-time journal V2 migration.

// ─── Prompts: questions to start writing (invitation beside the clock, strip in the box, library sheet) ─────
const PROMPTS = {
  'Check-in': ['How am I feeling, in one word?', 'What feeling has been in the background all day?', 'Where is my attention right now?', 'What do I need right now?',
    'What is my body telling me?', 'How is my energy, and what drained or filled it?', 'What am I avoiding right now?',
    'Is my mind in the past, the present or the future?', 'What’s taking up the most room in my head today?',
    'If my mood were weather, what would it be?', 'If a friend watched my day, what would they notice?'],
  'Thoughts and worries': ['What’s on my mind that I haven’t said out loud?', 'What am I worried about right now?',
    'What story am I telling myself right now? Is it true?', 'What would I tell a friend in my place?', 'What can I let go of today?',
    'What part of what’s worrying me can I control?', 'What’s one small step I could take on what’s worrying me?',
    'Will what’s worrying me matter in a week? A year?'],
  'Gratitude': ['What made me smile today?', 'What’s one small thing I’d miss if it were gone?', 'Who made my day a little easier?', 'What went better than I expected?'],
  'Kindness': ['What did I do well today, even if it was small?', 'Where was I too hard on myself?', 'What would rest look like for me today?'],
  'People': ['Who have I been thinking about?', 'Who do I want to reach out to?', 'What conversation is still on my mind?', 'Which people give me energy, and which take it?'],
  'Values': ['What mattered most to me today?', 'Did I act like the person I want to be?', 'What am I doing out of habit rather than choice?', 'What do I want more of in my life? Less of?'],
  'Curiosity': ['What did I learn or notice today?', 'What am I curious about lately?', 'What surprised me this week?',
    'What do I understand now that I didn’t before?', 'What question am I still turning over?'],
  'Ideas': ['What idea popped up today, however half-formed?', 'What’s bugging me that nobody has fixed?', 'What do I keep noticing lately?',
    'What would I make if no one would ever see it?', 'Something I’m stuck on: what would it look like if it were easy?',
    'What could I combine that isn’t usually combined?', 'What do I believe that most people don’t?',
    'Pick an idea: what’s the smallest version I could try this week?', 'Pick an idea I’ve had lately: what else does it connect to?'],
  'Thinking': ['Something I keep going back and forth on: what do I actually think?',
    'A decision I’m weighing: what am I assuming, and which of those might be wrong?',
    'A problem I’m working on: what do I know for sure, and what could I build from just that?',
    'Something I’m working towards: what would guarantee it fails? Am I doing any of it?',
    'A choice I’m about to make: and then what happens? And after that?', 'A view I hold strongly: what’s the best case for the opposite?',
    'A question I keep asking myself: what’s the real question underneath it?', 'Something I’m sure about: what would change my mind?'],
  'Writing': ['Freewrite for 10 minutes without stopping.', 'Something I’m trying to explain: say the main point in one sentence, then in one word.',
    'Explain something I’m working on to a 12-year-old. Where do I get stuck?', 'Take the last thing I wrote: rewrite it in plain words, as if to a friend.',
    'Describe something I saw today using only concrete details.', 'Write the opening line of an essay I’d want to read.',
    'A decision I’m unsure about: one paragraph for, one against.'],
  'Looking ahead': ['What am I looking forward to?', 'What would make tomorrow a good day?', 'What’s one thing I want to remember about today?',
    'Imagine it’s a year from now and things went as well as they realistically could. What does it look like?'],
};
// Heavy questions (dwelling on a worry) and the ones that turn it around: once a heavy one is answered,
// ↻ offers a turning question instead of another worry (rumination research: give the writing a way out)
const PR_HEAVY = new Set(['What’s on my mind that I haven’t said out loud?', 'What am I worried about right now?',
  'What story am I telling myself right now? Is it true?']);
const PR_TURN = new Set(['What would I tell a friend in my place?', 'What can I let go of today?', 'What part of what’s worrying me can I control?',
  'What’s one small step I could take on what’s worrying me?', 'Will what’s worrying me matter in a week? A year?']);
const PR_FREEWRITE = 'Freewrite for 10 minutes without stopping.';
// The entry type a question suggests: by category, or for a few questions on their own
const PR_TYPE_CAT = { Ideas: 'idea', Gratitude: 'gratitude' };
const PR_TYPE_Q = {
  'What did I learn or notice today?': 'learning', 'What do I understand now that I didn’t before?': 'insight', 'What surprised me this week?': 'insight',
  'What am I curious about lately?': 'question', 'What question am I still turning over?': 'question',
  'What did I do well today, even if it was small?': 'win',
};
const prType = p => PR_TYPE_Q[p.q] || PR_TYPE_CAT[p.c] || null;
const PR_ALL = Object.entries(PROMPTS).flatMap(([c, qs]) => qs.map(q => ({ c, q })));
// Questions added after the first one live in the text as heading lines ("### What made me smile today?")
const prInline = text => text.split('\n')
  .map((l, i) => ({ i, p: PR_ALL.find(p => p.q === l.match(/^#{1,6}\s+(.+?)\s*$/)?.[1]) }))
  .filter(x => x.p);
const PR_SEEN_KEY = 'dwt_prompt_seen', PR_FAV_KEY = 'dwt_prompt_favs', PR_SHOW_KEY = 'dwt_prompt_invite_on';
const prLoad = k => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
const prStore = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked: not kept */ } };
const prMarkSeen = q => prStore(PR_SEEN_KEY, prLoad(PR_SEEN_KEY).filter(x => x !== q).concat(q).slice(-40));
// The moment picks which categories to ask from: a running timer, then the time of day. Gratitude wears off when
// it's asked too often, so evenings ask it twice a week (Wednesday, Sunday); daytime pools also offer Freewrite.
function prMoment() {
  if (timerState !== 'idle') return { label: 'While you focus', cats: ['Check-in'] };
  const d = new Date(), h = d.getHours();
  if (h < 12) return { label: 'This morning', cats: ['Looking ahead', 'Ideas', 'Check-in'], free: true };
  if (h >= 17) return [0, 3].includes(d.getDay())
    ? { label: 'This evening', cats: ['Gratitude'] }
    : { label: 'This evening', cats: ['Kindness', 'People', 'Looking ahead', 'Thoughts and worries'] };
  return { label: 'This afternoon', cats: ['Check-in', 'Curiosity', 'Thinking', 'Values'], free: true };
}
// A random question from the pool, skipping ones shown lately and any in `not` (the one on screen, ones in the note)
function prPickFrom(pool, not = []) {
  const skip = [].concat(not), whole = pool;
  pool = pool.filter(p => !skip.includes(p.q));
  if (!pool.length) pool = whole;   // all of them already used: repeat rather than offer nothing
  const seen = prLoad(PR_SEEN_KEY);
  const fresh = pool.filter(p => !seen.includes(p.q));
  const from = fresh.length ? fresh : pool;
  const p = from[Math.floor(Math.random() * from.length)];
  prMarkSeen(p.q);
  return p;
}
const PR_FREE_ITEM = { c: 'Writing', q: PR_FREEWRITE };
// From categories; free: Freewrite joins the pool twice, so it comes up a little more often
const prPick = (cats, not, free) => prPickFrom(PR_ALL.filter(p => cats.includes(p.c))
  .concat(free && !cats.includes('Writing') ? [PR_FREE_ITEM, PR_FREE_ITEM] : []), not);
const prPickMoment = not => { const m = prMoment(); return prPick(m.cats, not, m.free); };
const PR_BULB_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 12.5h4M6.5 14.5h3M8 1.5a4.5 4.5 0 0 0-2.5 8.2V11h5V9.7A4.5 4.5 0 0 0 8 1.5z"/></svg>';

const WR_MIC_SVG = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><rect x="5.5" y="1.5" width="5" height="8.5" rx="2.5"/><path d="M3 7.5a5 5 0 0 0 10 0M8 12.5v2"/></svg>';
// The browser's speech recognition (Chrome, Edge, Safari; not Firefox). Read when used, not at load.
const wrSpeech = () => window.SpeechRecognition || window.webkitSpeechRecognition;
// Dictation languages (the picker in the listening bar); the choice is kept on this device
const WR_LANGS = [['en-IN', 'English (India)'], ['hi-IN', 'हिन्दी Hindi'], ['en-US', 'English (US)'], ['en-GB', 'English (UK)']];
const WR_LANG_KEY = 'dwt_dictation_lang';
const wrLang = () => { let l = null; try { l = localStorage.getItem(WR_LANG_KEY); } catch { /* ignore */ } return WR_LANGS.some(([c]) => c === l) ? l : 'en-IN'; };
const wrSetLang = l => { try { localStorage.setItem(WR_LANG_KEY, l); } catch { /* not kept */ } };
// On-device recognition (Chrome 139+): whether a language's pack is 'available' (installed), 'downloadable',
// 'downloading' or 'unavailable', and installing it. The current names take options; early builds used
// availableOnDevice / installOnDevice with the language alone.
async function wrLocal(lang) {
  const SR = wrSpeech();
  try {
    if (SR?.available) return await SR.available({ langs: [lang], processLocally: true });
    if (SR?.availableOnDevice) return await SR.availableOnDevice(lang);
  } catch { /* no on-device recognition */ }
  return 'unavailable';
}
async function wrInstall(lang) {
  const SR = wrSpeech();
  try {
    if (SR?.install) return !!(await SR.install({ langs: [lang], processLocally: true }));
    if (SR?.installOnDevice) return !!(await SR.installOnDevice(lang));
  } catch { /* download failed */ }
  return false;
}
const wrNoLocal = new Set();   // languages the device refused this visit: they use the cloud

const writers = [];
const WR_PH = { quick: 'Capture a thought…', idea: 'What’s the idea?', insight: 'What do you understand now?', learning: 'What did you learn?', question: 'What are you wondering about?',
  pre: 'What will you focus on next?', post: 'How did that session go?', win: 'What went well?', gratitude: 'What are you grateful for?', diary: 'Dear diary, …', todo: 'What needs doing?', meeting: 'What’s the meeting?' };
const WR_X_SVG = n => `<svg width="${n}" height="${n}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>`;
const WR_CLOCK_SVG = '<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 5v3l2 1.5" stroke-linecap="round"/></svg>';
// edit: the box that opens a saved entry full screen; it keeps no draft and doesn't share text with the other boxes
function makeWriter(root, { resting = false, edit = false } = {}) {
  const ta = root.querySelector('.wr-text');
  const hint = root.querySelector('.jr-hint');
  const ctx = root.querySelector('.wr-ctx');
  const rangeBtn = root.querySelector('.wr-range-btn');
  const range = root.querySelector('.wr-range');
  const [from, to] = range.querySelectorAll('input');
  const w = { root, ta, type: 'quick', rich: null };
  // Dims the page behind the open card; a sibling of the box so both share one stacking layer
  const backdrop = Object.assign(document.createElement('div'), { className: 'tp-backdrop', hidden: true });
  // Phones: holds the resting line's place while the box is a sheet, so the page behind doesn't move
  const room = Object.assign(document.createElement('div'), { className: 'wr-room' });
  if (resting) root.after(backdrop, room);
  const hhmm = () => new Date().toTimeString().slice(0, 5);
  w.focus = () => (w.rich ? w.rich.focus() : ta.focus({ preventScroll: true }));
  const saveBtn = root.querySelector('.jr-save');
  const restingPh = ta.placeholder;
  root.querySelector('.wr-more').insertAdjacentHTML('afterbegin', wrToolsHtml());
  // The open box ("Quick capture"): header, type pills, the text, a meta row (session / time range), footer
  const head = Object.assign(document.createElement('div'), { className: 'wr-head' });
  head.innerHTML = `<span class="wr-hic"></span><span class="wr-title">Quick capture</span><span class="wr-sub"></span>
    <button type="button" class="wr-head-btn wr-mic-btn" data-tip="Dictate" aria-label="Dictate" aria-pressed="false">${WR_MIC_SVG}</button>
    <button type="button" class="wr-head-btn wr-prompt-btn" data-tip="Add a question" aria-label="Add a question" aria-pressed="false">${PR_BULB_SVG}</button>
    <button type="button" class="wr-head-btn wr-paper-btn" data-tip="Writing paper" aria-label="Writing paper" aria-haspopup="true" aria-expanded="false"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="3" r="1.3"/><circle cx="8" cy="3" r="1.3"/><circle cx="13" cy="3" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="8" cy="8" r="1.3"/><circle cx="13" cy="8" r="1.3"/><circle cx="3" cy="13" r="1.3"/><circle cx="8" cy="13" r="1.3"/><circle cx="13" cy="13" r="1.3"/></svg></button>
    <div class="wr-paper-menu" role="group" aria-label="Writing paper" hidden><div class="wr-paper-label">Writing paper</div><div class="wr-paper-body"></div></div>
    <button type="button" class="wr-head-btn wr-full-btn" data-tip="Full screen" aria-label="Full screen">⤢</button>
    <button type="button" class="wr-head-btn wr-close-btn" data-tip="Close (Esc)" aria-label="Close">${WR_X_SVG(16)}</button>`;
  const sub = head.querySelector('.wr-sub');
  const types = root.querySelector('.wr-more > .jr-comp-row');
  types.className = 'wr-types';
  types.setAttribute('role', 'radiogroup');
  types.setAttribute('aria-label', 'Entry type');
  types.querySelectorAll('.jr-type').forEach(b => {
    b.setAttribute('role', 'radio');
    b.innerHTML = `${jrIcon(b.dataset.type)}${JR_KIND[b.dataset.type][0]}`;
  });
  root.prepend(head, types);
  // The question being answered sits between the pills and the text, and stays while you write
  const pStrip = Object.assign(document.createElement('div'), { className: 'wr-prompt', hidden: true });
  pStrip.innerHTML = `<div class="wr-pq"><span class="wr-pcat"></span><span class="wr-ptext"></span></div>
    <button type="button" class="wr-pbtn" data-p="browse">Browse</button>
    <button type="button" class="wr-pbtn" data-p="next" title="Another question" aria-label="Another question">↻</button>
    <button type="button" class="wr-pbtn" data-p="x" title="Remove question" aria-label="Remove question">${WR_X_SVG(12)}</button>`;
  ta.before(pStrip);
  const promptBtn = head.querySelector('.wr-prompt-btn');
  w.prompt = null;
  w.ph = () => {
    const ph = w.prompt ? 'Start writing…' : WR_PH[w.type];
    root.style.setProperty('--wr-ph', JSON.stringify(ph));
    if (root.classList.contains('open')) ta.placeholder = ph;
  };
  w.applyPrompt = p => {
    w.prompt = p || null;
    pStrip.hidden = !w.prompt;
    if (w.prompt) {
      pStrip.querySelector('.wr-pcat').textContent = w.prompt.c;
      pStrip.querySelector('.wr-ptext').textContent = w.prompt.q;
    }
    promptBtn.setAttribute('aria-pressed', !!w.prompt);
    promptBtn.dataset.tip = w.prompt ? 'Remove the question' : 'Add a question';
    promptBtn.setAttribute('aria-label', promptBtn.dataset.tip);
    w.ph();
  };
  // A question can choose the type (an Ideas question makes an Idea, …), but only over a plain Note
  w.setPrompt = p => {
    w.applyPrompt(p);
    const t = p && prType(p);
    if (t && w.type === 'quick') { w.setType(t); w.typeFromPrompt = t; }
    share();
  };
  // The question being answered now: the last one added in the text, else the one in the strip
  w.latestPrompt = () => { if (w.rich) ta.value = w.rich.get(); return prInline(ta.value).at(-1)?.p || w.prompt; };
  // Picking a question: an unanswered latest question is swapped; once something is written under it,
  // the new question is added below the writing as a heading, and the caret goes under it
  // Whether anything is written under the latest question
  const latestAnswered = () => {
    if (w.rich) ta.value = w.rich.get();
    const lines = ta.value.split('\n'), last = prInline(ta.value).at(-1);
    return !!(last ? lines.slice(last.i + 1) : lines).join('').trim();
  };
  // Every question already in the note, so ↻ doesn't offer one again
  const noteQs = () => [w.prompt?.q, ...prInline(ta.value).map(x => x.p.q)].filter(Boolean);
  w.pickPrompt = p => {
    const answered = latestAnswered();
    const text = ta.value, lines = text.split('\n'), last = prInline(text).at(-1);
    if (!w.prompt || (!last && !text.trim())) { w.setPrompt(p); return; }
    let next;
    if (last && !answered) next = lines.slice(0, last.i).concat(`### ${p.q}`).join('\n');
    else next = `${text.replace(/\s+$/, '')}\n### ${p.q}`;
    ta.value = w.rich ? next : `${next}\n`;
    w.sync(); share();
    if (w.rich) w.rich.endPara();
    else { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
  };
  promptBtn.addEventListener('click', () => { w.setPrompt(w.prompt ? null : prPickMoment()); w.focus(); });
  pStrip.addEventListener('click', e => {
    const act = e.target.closest('[data-p]')?.dataset.p;
    if (act === 'browse') plOpen(w, e.target.closest('button'));
    else if (act === 'next') {
      // After an answered worry, a question that turns it around; otherwise another from the same category
      const lp = w.latestPrompt();
      const turn = PR_TURN.has(lp.q) || (PR_HEAVY.has(lp.q) && latestAnswered());
      w.pickPrompt(turn ? prPickFrom(PR_ALL.filter(p => PR_TURN.has(p.q)), noteQs()) : prPick([lp.c], noteQs()));
      w.focus();
    }
    else if (act === 'x') { w.setPrompt(null); w.focus(); }
  });
  // Dictation: the mic button listens and puts finished phrases in at the caret; words still being heard show
  // greyed in a bar under the text. It keeps listening through pauses until the button, closing or saving stops it.
  const micBtn = head.querySelector('.wr-mic-btn');
  const dictBar = Object.assign(document.createElement('div'), { className: 'wr-dict', hidden: true });
  dictBar.innerHTML = `<i class="wr-dict-dot"></i><span class="wr-dict-state">Listening…</span>
    <select class="wr-dict-lang" aria-label="Dictation language">${WR_LANGS.map(([c, l]) => `<option value="${c}">${l}</option>`).join('')}</select>
    <span class="wr-dict-mode"></span><em aria-live="polite"></em>`;
  ta.after(dictBar);
  const langSel = dictBar.querySelector('select'), heardEl = dictBar.querySelector('em');
  const stateEl = dictBar.querySelector('.wr-dict-state'), modeEl = dictBar.querySelector('.wr-dict-mode');
  let rec = null, dictOn = false, netTries = 0, retryIn = 0;
  const dictShow = heard => { dictBar.hidden = !dictOn; heardEl.textContent = heard || ''; };
  // On device or in the cloud: "On device" when the language pack is installed; a download button when it can be;
  // nothing when the browser has no on-device recognition for it (or it failed this session)
  const setMode = st => {
    modeEl.dataset.st = st;
    modeEl.innerHTML = st === 'available' ? '<span class="wr-dict-tag" title="Your voice stays on this device">On device</span>'
      : st === 'downloadable' ? '<button type="button" class="wr-dict-dl" title="Download this language to dictate on this device: private, and works offline">Offline · ~60 MB</button>'
      : st === 'downloading' ? '<span class="wr-dict-tag">Downloading…</span>' : '';
  };
  const prepare = async () => {
    const lang = langSel.value;
    const st = wrNoLocal.has(lang) ? 'unavailable' : await wrLocal(lang);
    if (lang !== langSel.value) return;
    if ('processLocally' in rec) rec.processLocally = st === 'available';
    setMode(st);
  };
  const begin = async () => {
    await prepare();
    if (!dictOn) return;
    try { rec.start(); } catch { /* already listening */ }
  };
  modeEl.addEventListener('pointerdown', e => e.preventDefault());   // keeps the caret in the text
  modeEl.addEventListener('click', async e => {
    if (!e.target.closest('.wr-dict-dl')) return;
    const lang = langSel.value;
    setMode('downloading');
    const ok = await wrInstall(lang);
    if (lang !== langSel.value) return;
    if (!ok) { setMode('downloadable'); showToast('🎤', 'Download didn’t finish', 'Dictation keeps using the cloud for now'); return; }
    gaEvent('dictation_install', { lang });
    if (dictOn) { try { rec.stop(); } catch { /* restarts in onend */ } }   // restarts on the device
    else prepare();
  });
  // Switching language mid-note: the phrase in progress lands, then listening restarts in the new language
  // (the editor keeps its caret while the picker has focus, so words still go where they were going)
  langSel.addEventListener('change', () => {
    wrSetLang(langSel.value);
    if (!rec) return;
    rec.lang = langSel.value;
    if (dictOn) { try { rec.stop(); } catch { /* restarts in onend */ } }
  });
  // A space before the words unless the caret follows a space; a capital at the start of a line or after . ! ?
  const dictInsert = raw => {
    let s = raw.trim();
    if (!s) return;
    const before = w.rich ? w.rich.textBefore() : ta.value.slice(0, ta.selectionStart).split('\n').pop();
    const prev = before.replace(/\s+$/, '');
    if (!prev || /[.!?]$/.test(prev)) s = s[0].toUpperCase() + s.slice(1);
    if (before && !/\s$/.test(before)) s = ` ${s}`;
    if (w.rich) w.rich.insertText(s);
    else { ta.setRangeText(s, ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); }
  };
  // stop() lets the last phrase arrive (the mic button); abort() drops it (closing or saving the box)
  w.stopDictation = (drop = true) => {
    if (!dictOn) return;
    dictOn = false;
    try { if (drop) rec?.abort(); else rec?.stop(); } catch { /* not running */ }
    micBtn.setAttribute('aria-pressed', 'false');
    micBtn.dataset.tip = 'Dictate';
    dictShow('');
  };
  const startDictation = () => {
    const SR = wrSpeech();
    if (!SR) return;
    if (!rec) {
      rec = new SR();
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = e => {
        netTries = 0;
        stateEl.textContent = 'Listening…';
        let heard = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) dictInsert(e.results[i][0].transcript);
          else heard += e.results[i][0].transcript;
        }
        if (dictOn) dictShow(heard);
      };
      rec.onerror = e => {
        if (e.error === 'no-speech' || e.error === 'aborted') return;   // silence: keep listening
        // Chrome's cloud recognition drops out now and then: try again twice (after 1.5 s, then 3 s) before giving up
        if (e.error === 'network' && dictOn && netTries < 2) { netTries++; retryIn = netTries * 1500; stateEl.textContent = 'Reconnecting…'; return; }
        // On-device recognition refused the language: use the cloud for it for the rest of this visit
        if (e.error === 'language-not-supported' && rec.processLocally && dictOn) { wrNoLocal.add(rec.lang); return; }
        w.stopDictation();
        if (e.error === 'language-not-supported') showToast('🎤', 'Language not available', 'This browser can’t dictate in that language');
        else if (e.error === 'not-allowed' || e.error === 'service-not-allowed') showToast('🎤', 'Microphone blocked', 'Allow the microphone for this site in the browser’s settings');
        else showToast('🎤', 'Dictation stopped', e.error === 'network' ? 'Couldn’t reach the speech service. Check the connection' : 'Try the mic button again');
      };
      // Browsers stop after a pause (or an error): start again while the mic is on, after the retry wait if there is one
      rec.onend = () => {
        if (!dictOn) return;
        const wait = retryIn;
        retryIn = 0;
        setTimeout(() => { if (dictOn) begin().catch(() => w.stopDictation()); }, wait);
      };
    }
    rec.lang = langSel.value = wrLang();
    dictOn = true;
    netTries = 0;
    stateEl.textContent = 'Listening…';
    micBtn.setAttribute('aria-pressed', 'true');
    micBtn.dataset.tip = 'Stop dictating';
    dictShow('');
    begin();
    gaEvent('dictation_start', { lang: rec.lang });
  };
  micBtn.hidden = !wrSpeech();
  micBtn.addEventListener('pointerdown', e => e.preventDefault());   // keeps the caret where it is in the text
  micBtn.addEventListener('click', () => { if (dictOn) w.stopDictation(false); else startDictation(); });
  const meta = Object.assign(document.createElement('div'), { className: 'wr-meta' });
  range.insertAdjacentHTML('beforeend', `<button type="button" class="wr-range-x" aria-label="Remove time range">${WR_X_SVG(12)}</button>`);
  rangeBtn.type = 'button';
  rangeBtn.innerHTML = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>Time range`;
  // To-dos: "Add a step" puts a checklist line (a step) at the end
  const stepBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'wr-step-btn', innerHTML: WR_STEP_HTML, hidden: true });
  stepBtn.addEventListener('pointerdown', e => e.preventDefault());   // keeps the caret in the text
  stepBtn.addEventListener('click', () => (w.rich ? w.rich.addTask() : wrAddStep(ta)));
  // To-dos and meetings: a day, a time, a repeat (js/when.js). Each keeps its own, so passing Meeting with Tab leaves a to-do as it was.
  const whenBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'wr-step-btn wr-when-btn', hidden: true });
  const whenBox = Object.assign(document.createElement('div'), { className: 'wh', hidden: true });
  w.whens = { todo: null, meeting: null };
  // Priority, for to-dos: kept in w.whens too, so the draft, the other box and Undo carry it
  const priBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'wr-step-btn wr-pri-btn', innerHTML: `${TP_PEN_SVG}Priority`, hidden: true });
  priBtn.addEventListener('pointerdown', e => e.preventDefault());   // keeps the caret in the text
  priBtn.addEventListener('click', () => { w.whens.pri = !w.whens.pri; priLabel(); share(); });
  const priLabel = () => {
    const on = !!w.whens.pri && w.type === 'todo';
    priBtn.classList.toggle('on', on);
    priBtn.setAttribute('aria-pressed', on);
    root.classList.toggle('is-pri', on);
  };
  const whenLabel = () => {
    const v = w.whens[w.type] || (w.type === 'meeting' ? whMeetingNow() : null);
    whenBtn.innerHTML = `${WH_CAL}${v ? whShort(v) : 'Today'}`;
    whenBtn.classList.toggle('on', !!v);
  };
  const whenPick = whPicker(whenBox, v => { w.whens[w.type] = w.type === 'todo' && v.date === todayStr() && !v.at && !v.repeat ? null : v; whenLabel(); share(); });
  w.setWhens = x => { w.whens = { todo: null, meeting: null, ...x }; whenLabel(); priLabel(); if (!whenBox.hidden) whenPick.set(w.whens[w.type], w.type === 'meeting'); };
  const whenShow = on => {
    whenBox.hidden = !on;
    whenBtn.setAttribute('aria-expanded', on);
    if (on) whenPick.set(w.whens[w.type], w.type === 'meeting');
  };
  whenBtn.addEventListener('click', () => whenShow(whenBox.hidden));
  meta.append(ctx, range, rangeBtn, whenBtn, priBtn, stepBtn);
  const foot = Object.assign(document.createElement('div'), { className: 'wr-foot' });
  foot.innerHTML = `<span class="wr-hints"><span><kbd>Tab</kbd> type</span><span><kbd>Esc</kbd> close</span></span>
    <span class="wr-actions"><button type="button" class="wr-cancel">Cancel</button></span>`;
  foot.querySelector('.wr-hints').append(hint);
  foot.querySelector('.wr-actions').append(saveBtn);
  const saveLbl = document.createElement('span');
  saveBtn.firstChild.replaceWith(saveLbl);
  root.querySelector('.wr-more > .jr-comp-row').replaceWith(meta, whenBox, foot);
  head.querySelector('.wr-close-btn').addEventListener('click', () => w.close());
  foot.querySelector('.wr-cancel').addEventListener('click', () => w.close());
  range.querySelector('.wr-range-x').addEventListener('click', () => w.setRange(false));
  wrBindTools(root, ta);
  hlAttach(ta);
  const fullBtn = root.querySelector('.wr-full-btn');
  w.isFull = () => root.classList.contains('full');
  w.setFull = on => {
    root.classList.toggle('full', on);
    document.body.classList.toggle('wr-full-open', on);
    // Full screen: the type pills and the time range (meta row) sit in the footer row
    if (on) foot.prepend(types, meta); else { head.after(types); whenBox.before(meta); }
    fullBtn.textContent = on ? '⤡' : '⤢';
    fullBtn.dataset.tip = on ? 'Exit full screen (Esc)' : 'Full screen';
    fullBtn.setAttribute('aria-label', fullBtn.dataset.tip);
    ta.style.height = '';
    if (!on) w.setQuiet(false);
    w.sync();
    w.focus();
    requestAnimationFrame(() => { w.alignPaper(); w.holdLine(); });
  };
  fullBtn.addEventListener('click', () => w.setFull(!w.isFull()));
  // Full screen with a paper: the page carries the pattern, so line it up with the text and follow its scroll
  w.alignPaper = () => {
    const pm = root.querySelector('.wr-crepe .ProseMirror');
    if (!w.isFull() || !pm) return;
    const r = root.getBoundingClientRect(), p = pm.getBoundingClientRect();
    root.style.setProperty('--pp-x', `${p.left - r.left}px`);
    root.style.setProperty('--pp-y', `${p.top - r.top - pm.scrollTop}px`);
  };
  // Typewriter mode (full screen): the line being typed stays about 40% down and the text scrolls up past it; once
  // it has, the lines above fade (tw-up). The editor's bottom padding (CSS) lets the last line reach that spot.
  w.holdLine = () => {
    const pm = root.querySelector('.wr-crepe .ProseMirror'), sel = getSelection();
    if (!pm || !w.isFull() || !document.documentElement.hasAttribute('data-typewriter')) return;
    if (sel.rangeCount && pm.contains(sel.anchorNode)) {
      let r = sel.getRangeAt(0).getBoundingClientRect();
      if (!r.height) r = (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentElement).getBoundingClientRect();
      const box = pm.getBoundingClientRect();
      pm.scrollTop += r.top - (box.top + box.height * 0.4);
    }
    root.classList.toggle('tw-up', pm.scrollTop > 0);
  };
  root.addEventListener('scroll', e => { if (e.target.classList?.contains('ProseMirror')) root.classList.toggle('tw-up', e.target.scrollTop > 0); }, true);
  new ResizeObserver(() => w.alignPaper()).observe(root);
  root.addEventListener('scroll', w.alignPaper, true);   // the text scrolls inside the editor; scroll doesn't bubble
  // Quiet while typing in full screen: a key that writes fades the controls (pills included) and hides the pointer;
  // moving the pointer brings them back (events with no movement are skipped, as the browser sends those when the
  // text scrolls under the pointer)
  w.setQuiet = on => root.classList.toggle('quiet', on && w.isFull());
  root.addEventListener('keydown', e => {
    if (w.isFull() && !e.metaKey && !e.ctrlKey && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')) w.setQuiet(true);
  }, true);
  root.addEventListener('pointermove', e => { if (e.movementX || e.movementY) w.setQuiet(false); });
  // Paper menu (the same setting as the theme picker's Writing paper); stays open so papers can be compared
  const paperBtn = head.querySelector('.wr-paper-btn');
  const paperMenu = head.querySelector('.wr-paper-menu');
  const paperOpts = paperMenu.querySelector('.wr-paper-body');
  const fillPaper = () => { fillPaperOpts(paperOpts, () => { fillPaper(); paperOpts.querySelector('.on')?.focus(); }); };
  w.setPaperMenu = on => {
    if (on) fillPaper();
    paperMenu.hidden = !on;
    paperBtn.setAttribute('aria-expanded', on);
  };
  paperBtn.addEventListener('click', () => {
    w.setPaperMenu(paperMenu.hidden);
    if (!paperMenu.hidden) paperOpts.querySelector('.on')?.focus();
  });
  paperMenu.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    e.preventDefault(); e.stopPropagation();
    w.setPaperMenu(false);
    paperBtn.focus();
  });
  root.addEventListener('pointerdown', e => {
    if (!paperMenu.hidden && !e.target.closest('.wr-paper-menu, .wr-paper-btn')) w.setPaperMenu(false);
  });

  w.setType = t => {
    w.type = JR_KIND[t] ? t : 'quick';
    root.querySelectorAll('.jr-type').forEach(b => {
      b.classList.toggle('active', b.dataset.type === w.type);
      b.setAttribute('aria-checked', b.dataset.type === w.type);
    });
    const [label, color] = JR_KIND[w.type];
    root.style.setProperty('--wr-tc', color);
    head.querySelector('.wr-hic').innerHTML = jrIcon(w.type);
    root.classList.toggle('is-todo', w.type === 'todo');
    stepBtn.hidden = priBtn.hidden = w.type !== 'todo';
    priLabel();
    whenBtn.hidden = w.type !== 'todo' && w.type !== 'meeting';
    whenLabel();
    whenShow(w.type === 'meeting');   // a meeting is its time, so its picker is open from the start
    w.ph();
    saveLbl.textContent = `Save ${label.toLowerCase()}`;
  };
  // Tab / Shift+Tab steps through the types while the box is open
  const stepType = back => {
    w.typeFromPrompt = null;
    const ks = JR_PICK;
    w.setType(ks[(ks.indexOf(w.type) + (back ? ks.length - 1 : 1)) % ks.length]);
    share();
  };
  const isTypeTab = e => e.key === 'Tab' && !e.metaKey && !e.ctrlKey && !e.altKey && root.classList.contains('open');
  w.sync = () => {
    if (w.rich && w.rich.get() !== ta.value) w.rich.set(ta.value);
    jrAutoGrow(ta);
    ta._hl?.();
    const left = JR_MAX_CHARS - ta.value.length;
    hint.classList.toggle('warn', left <= 500);
    hint.textContent = left < 0 ? `${-left} over` : left <= 500 ? `${left} left` : '';
    saveBtn.classList.toggle('is-empty', !ta.value.trim());
  };
  w.setRange = on => {
    range.hidden = !on;
    if (on) { from.value = to.value = hhmm(); from.focus(); }
    w.ctx();
  };
  w.ctx = () => {
    const live = timerState !== 'idle' && timerStartedAt;
    const label = labelInput.value.trim() || (timerMode === 'pomodoro' ? 'This pomodoro' : 'This session');
    ctx.innerHTML = live ? `${WR_CLOCK_SVG}Linked to current session` : '';
    ctx.title = live ? `${label} · ${Math.floor(currentElapsed() / 60)} min in · saved notes show under this session` : '';
    const today = todaySessions.reduce((t, x) => t + (x.duration || 0), 0) + (live ? currentElapsed() : 0);
    sub.textContent = `· ${live ? 'during focus · ' : ''}${today < 60 ? '0m' : fmtHM(Math.floor(today))} today`;
    if (live && !range.hidden) range.hidden = true;
    rangeBtn.hidden = !!live || !range.hidden;
  };
  // Typing in one box carries over to the other, so a note started beside the clock is there in the Journal tab
  const share = () => {
    if (edit) return;
    try {
      if (ta.value.trim() || w.prompt) localStorage.setItem(JR_DRAFT_KEY, JSON.stringify({ text: ta.value, type: w.type, prompt: w.prompt, whens: w.whens }));
      else localStorage.removeItem(JR_DRAFT_KEY);
    } catch { /* storage full or blocked: the draft just isn't kept */ }
    writers.forEach(o => { if (o !== w) { o.ta.value = ta.value; o.setWhens(w.whens); o.setType(w.type); o.applyPrompt(w.prompt); o.sync(); } });
  };
  w.open = type => {
    if (type) { w.setType(type); share(); }
    if (resting) {
      if (!root.classList.contains('open')) {
        room.hidden = !root.offsetHeight;
        room.style.height = `${root.getBoundingClientRect().height}px`;
        room.style.margin = getComputedStyle(root).margin;
      }
      root.classList.add('open');
      backdrop.hidden = false;
      kbTrack(root, true);
      w.ph();
      w.ctx();
    }
    w.sync();
    w.focus();
    if (!w.rich) w.enhance().then(ok => { if (ok && (!resting || root.classList.contains('open'))) w.focus(); });
  };
  // Swaps the plain box for the rich editor (once). The plain box keeps the text, so drafts, the counter
  // and the other box stay in step whichever one is showing.
  let enhancing = null;
  w.enhance = () => enhancing || (enhancing = (async () => {
    const host = document.createElement('div');
    host.className = 'wr-crepe';
    ta.before(host);
    const rich = await makeRich(host, ta.value, {
      placeholder: ta.placeholder,
      onChange: t => { if (t !== ta.value) { ta.value = t; w.writeStart ||= Date.now(); w.sync(); share(); } },
    });
    if (!rich) { host.remove(); enhancing = null; return false; }
    w.rich = rich;
    root.classList.add('rich');
    if (prInline(ta.value).at(-1)?.i === ta.value.replace(/\s+$/, '').split('\n').length - 1) rich.endPara();   // ends on an added question: write under it
    w.alignPaper();
    host.addEventListener('input', () => requestAnimationFrame(w.holdLine));
    host.addEventListener('keydown', e => {
      if (jrIsSaveKey(e)) { e.preventDefault(); e.stopPropagation(); w.save(); return; }
      const at = getSelection().anchorNode;
      if (isTypeTab(e) && !rich.menuOpen() && !(at?.nodeType === 1 ? at : at?.parentElement)?.closest('li')) {   // in a list, Tab indents
        e.preventDefault(); e.stopPropagation(); stepType(e.shiftKey); return;
      }
      if (e.key === 'Escape' && (w.isFull() || resting) && !rich.menuOpen()) {
        e.preventDefault();
        if (w.isFull()) w.setFull(false); else w.close();
      }
    }, true);
    return true;
  })());
  w.close = () => {
    w.list = null;   // the tab "+ Add…" was pressed in; holds only while the box is open
    w.stopDictation();
    w.setPaperMenu(false);
    if (w.isFull()) w.setFull(false);
    if (!resting || !root.classList.contains('open')) return;
    root.classList.remove('open');
    backdrop.hidden = true;
    kbTrack(root, false);
    ta.placeholder = restingPh;
    if (root.contains(document.activeElement)) document.activeElement.blur();
    ta.style.height = '';
    // A question with nothing written goes with the box: opening it again by hand starts without one
    // (and an Idea type that the question chose goes back to Note)
    if (w.prompt && !(w.rich ? w.rich.get() : ta.value).trim()) {
      w.applyPrompt(null);
      if (w.typeFromPrompt && w.type === w.typeFromPrompt) w.setType('quick');
      share();
    }
    w.typeFromPrompt = null;
  };
  w.save = async () => {
    w.stopDictation();
    if (w.rich) ta.value = w.rich.get();
    const text = ta.value.trim();
    if (!text) return;
    if (text.length > JR_MAX_CHARS) { w.sync(); hint.animate([{ opacity: 0.2 }, { opacity: 1 }], 400); return; }
    if (edit) {
      const id = w.editing, type = w.type, prompt = w.prompt;
      w.close();
      if (id) editJournalEntry(id, text, type, prompt);
      return;
    }
    const rangeOn = !range.hidden;
    let startedAt = rangeOn ? timeInputToMs(from.value) : null;
    let endedAt = rangeOn ? timeInputToMs(to.value) : null;
    if (startedAt && endedAt && startedAt > endedAt) [startedAt, endedAt] = [endedAt, startedAt];
    const whens = w.whens, day = whens[w.type], when = (w.type === 'todo' || w.type === 'meeting') && day && { ...day, date: day.date < todayStr() ? (day.repeat ? whFirst(day.repeat, todayStr()) : todayStr()) : day.date };   // a draft from an earlier day
    const type = w.type, prompt = w.prompt, list = type === 'todo' && !when && w.list !== 'ideas' && w.list || 'today';   // read before w.close clears it
    const sheet = w.isFull() && document.documentElement.hasAttribute('data-typewriter');   // typewriter mode's finished sheet
    const mins = w.writeStart ? Math.round((Date.now() - w.writeStart) / 60000) : 0;
    writers.forEach(o => { o.ta.value = ''; o.writeStart = 0; o.setWhens(null); o.setType('quick'); o.applyPrompt(null); o.setRange(false); o.sync(); });
    try { localStorage.removeItem(JR_DRAFT_KEY); } catch { /* ignore */ }
    if (resting) w.close();
    else { if (w.isFull()) w.setFull(false); w.focus(); }
    const back = () => { writers.forEach(o => { o.ta.value = text; o.setWhens(whens); o.setType(type); o.applyPrompt(prompt); o.sync(); }); share(); w.open(); };
    if (type === 'meeting') {
      const v = when || whMeetingNow(), id = addMeeting(todoTitle(text), v);
      showUndo(`Meeting: ${whShort(v)}`, () => { saveMeeting(id, { gone: true }); back(); });
      return;
    }
    const saved = saveJournalEntry({ when: when || null, pri: !!whens.pri, text, type, isTodo: type === 'todo', startedAt, endedAt, prompt: prompt?.q, promptCat: prompt?.c, list });
    if (!saved) return;
    if (sheet) twSheet(w, saved, mins);
    if (prompt) gaEvent('prompt_answered', { category: prompt.c, count: 1 + prInline(text).length });
    // The invitation moves on once its question is answered (in the strip or added in the text)
    if (prInvite.p && (prompt?.q === prInvite.p.q || prInline(text).some(x => x.p.q === prInvite.p.q))) renderInvite(true);
    // Undo takes the entry back out and puts the text back in the box
    showUndo(when ? `Saved to-do: ${whShort(when)}` : list !== 'today' ? `Saved to ${TP_TABS[list]}` : `Saved ${JR_KIND[type][0].toLowerCase()}`, () => {
      saved.cancelled = true;
      twSheetClose();
      dropJournalEntry(saved.id || '\0');
      if (saved.id) removeJournalEntryFromStore(saved.id);
      back();
    });
  };

  root.querySelectorAll('.jr-type').forEach(b => b.addEventListener('click', () => { w.typeFromPrompt = null; w.setType(b.dataset.type === w.type ? 'quick' : b.dataset.type); share(); w.focus(); }));
  rangeBtn.addEventListener('click', () => w.setRange(range.hidden));
  saveBtn.addEventListener('click', w.save);
  saveBtn.title = `Save (${JR_SAVE_KEYS})`;
  root.querySelector('.wr-savekey').textContent = `${JR_MOD}↵`;
  ta.addEventListener('keydown', e => {
    if (jrIsSaveKey(e)) { e.preventDefault(); w.save(); return; }
    if (e.key === 'Escape' && (w.isFull() || resting)) {   // Esc leaves full screen first, then closes
      e.preventDefault();
      if (w.isFull()) w.setFull(false); else w.close();
      return;
    }
    if (!wrKeydown(ta, e) && isTypeTab(e)) { e.preventDefault(); stepType(e.shiftKey); }
  });
  ta.addEventListener('input', () => { w.writeStart ||= Date.now(); w.sync(); share(); });
  if (resting) ta.addEventListener('focus', () => { if (!root.classList.contains('open')) w.open(); });

  if (edit) {
    // Opens a saved entry: its text, type and question, straight in full screen. The time range stays as it was.
    meta.hidden = true;
    w.edit = e => {
      w.editing = e.id;
      ta.value = e.text;
      w.setType(e.isTodo ? 'todo' : e.type);
      w.applyPrompt(e.prompt ? { q: e.prompt, c: e.promptCat || '' } : null);
      head.querySelector('.wr-title').textContent = 'Edit entry';
      w.open();
      sub.textContent = `· ${jrDayLabel(e.date)}`;
      if (!w.isFull()) w.setFull(true);
    };
    w.ctx(); w.sync();
    return w;
  }
  let d = null;
  try { d = JSON.parse(localStorage.getItem(JR_DRAFT_KEY) || 'null'); } catch { /* ignore */ }
  if (d?.text) { ta.value = d.text; w.setWhens(d.whens); }
  w.setType(d?.text ? d.type : 'quick');
  w.applyPrompt(d?.text && d?.prompt?.q ? d.prompt : null);   // only with something written under it
  w.ctx(); w.sync();
  writers.push(w);
  return w;
}
// Typewriter mode: a new entry saved in full screen shows as a finished sheet until a click. Keep writing opens it in
// the editor (once its save has landed and it has an id), Copy text copies it, New page opens an empty full-screen box.
let twSheetEl = null;
const twSheetClose = () => { if (twSheetEl) twSheetEl.hidden = true; };
function twSheet(w, saved, mins) {
  if (!twSheetEl) {
    twSheetEl = Object.assign(document.createElement('div'), { className: 'tw-sheet', hidden: true });
    twSheetEl.setAttribute('role', 'dialog');
    twSheetEl.setAttribute('aria-modal', 'true');
    twSheetEl.setAttribute('aria-label', 'Saved entry');
    twSheetEl.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); twSheetClose(); } });
    document.body.append(twSheetEl);
  }
  const [label, color] = jrKind(saved);
  const words = saved.text.trim().split(/\s+/).length;
  const date = new Date(saved.ts).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  twSheetEl.innerHTML = `<article class="tw-page" style="--tc:${color}">
      <header><span class="tw-date">${date}</span><span class="tw-kind">${jrIcon(saved.isTodo ? 'todo' : saved.type)}${escHtml(label)}</span></header>
      ${saved.prompt ? `<div class="tw-q">${escHtml(saved.prompt)}</div>` : ''}
      <div class="tw-body jr-text">${jrRichText(saved.text, '')}</div>
      <footer><span>${words} word${words === 1 ? '' : 's'}${mins >= 1 ? ` · ${mins} min` : ''}</span><span>✓ Saved</span></footer>
    </article>
    <div class="tw-acts">
      <button type="button" class="tw-act" data-a="keep">← Keep writing</button>
      <button type="button" class="tw-act" data-a="copy">Copy text</button>
      <button type="button" class="btn btn-primary tw-act" data-a="new">+ New page</button>
    </div>`;
  twSheetEl.onclick = e => {
    const btn = e.target.closest('[data-a]'), a = btn?.dataset.a;
    if (a === 'copy') { navigator.clipboard?.writeText(saved.text).then(() => { btn.textContent = 'Copied'; }, () => { }); return; }
    twSheetClose();
    if (a === 'keep') { const go = n => { if (saved.cancelled) return; if (saved.id) jrEditor.edit(saved); else if (n < 40) setTimeout(() => go(n + 1), 150); }; go(0); }
    else if (a === 'new') { w.open(); w.setFull(true); }
  };
  twSheetEl.hidden = false;
  twSheetEl.querySelector('[data-a="new"]').focus();
}
const wrRefreshCtx = () => { writers.forEach(w => w.ctx()); renderInvite(); };
const jrEditRoot = $('jrComposer').cloneNode(true);
jrEditRoot.id = 'jrEditor';
jrEditRoot.className = 'wr wr-rest wr-edit';
jrEditRoot.querySelector('textarea').removeAttribute('id');
jrEditRoot.querySelector('[data-type=meeting]').remove();   // a saved entry doesn't turn into a meeting
jrEditRoot.querySelector('textarea').setAttribute('aria-label', 'Edit entry');
document.body.append(jrEditRoot);
const jrEditor = makeWriter(jrEditRoot, { resting: true, edit: true });
const tpWriter = makeWriter($('tpWriter'), { resting: true });
const jrWriter = makeWriter($('jrComposer'), { resting: true });

// Invitation beside the clock: one question for the moment; a new one when the moment changes or it's answered
const prInvite = { key: '', p: null };
// Hidden by default: it shows only once turned on (localStorage[dwt_prompt_invite_on] = '1')
function renderInvite(force) {
  let on = false;
  try { on = localStorage.getItem(PR_SHOW_KEY) === '1'; } catch { /* ignore */ }
  $('tpInvite').hidden = !on;
  if (!on) return;
  const m = prMoment();
  if (force || !prInvite.p || prInvite.key !== m.label) { prInvite.key = m.label; prInvite.p = prPick(m.cats, prInvite.p?.q, m.free); }
  $('tpInvLabel').textContent = `${m.label} · ${prInvite.p.c}`;
  $('tpInvQ').textContent = prInvite.p.q;
}
$('tpInvAnswer').addEventListener('click', () => { tpWriter.pickPrompt(prInvite.p); tpWriter.open(); });
$('tpInvNext').addEventListener('click', () => renderInvite(true));
$('tpInvBrowse').addEventListener('click', e => plOpen(tpWriter, e.currentTarget, prInvite.p));
$('tpInvHide').addEventListener('click', () => {
  try { localStorage.removeItem(PR_SHOW_KEY); } catch { /* ignore */ }
  renderInvite();
  showUndo('Prompt hidden', () => {
    try { localStorage.setItem(PR_SHOW_KEY, '1'); } catch { /* ignore */ }
    renderInvite();
  });
});
renderInvite();

// Prompt library: categories (plus Favourites), search across all, pick one and write with it
const pl = { cat: '', sel: null, q: '', w: null, back: null };
function plOpen(w, back, start) {
  pl.w = w; pl.back = back || null; pl.q = ''; $('plSearch').value = '';
  pl.sel = start || w.latestPrompt() || null;
  pl.cat = pl.sel ? pl.sel.c : prMoment().cats[0];
  $('plSheet').hidden = false;
  kbTrack($('plSheet'), true);
  plRender();
  $('plSearch').focus();
  gaEvent('prompt_library_open');
}
function plClose() {
  $('plSheet').hidden = true;
  kbTrack($('plSheet'), false);
  pl.back?.focus();
}
function plUse() {
  if (!pl.sel) return;
  const w = pl.w || tpWriter;
  $('plSheet').hidden = true;
  kbTrack($('plSheet'), false);
  prMarkSeen(pl.sel.q);
  w.pickPrompt(pl.sel);
  w.open();
}
function plRender() {
  const favs = prLoad(PR_FAV_KEY);
  const q = pl.q.toLowerCase();
  $('plCats').innerHTML = ['Favourites', ...Object.keys(PROMPTS)].map(c => {
    const on = !q && c === pl.cat;
    return `<button type="button" class="pl-cat${on ? ' on' : ''}" data-cat="${escHtml(c)}" aria-pressed="${on}"><span>${escHtml(c)}</span><small>${c === 'Favourites' ? favs.length : PROMPTS[c].length}</small></button>`;
  }).join('');
  const list = q ? PR_ALL.filter(p => p.q.toLowerCase().includes(q) || p.c.toLowerCase().includes(q))
    : pl.cat === 'Favourites' ? PR_ALL.filter(p => favs.includes(p.q)) : PR_ALL.filter(p => p.c === pl.cat);
  const showCat = !!q || pl.cat === 'Favourites';
  $('plList').innerHTML = `<div class="pl-h">${escHtml(q ? `${list.length} matching “${pl.q}”` : pl.cat)}</div>`
    + (list.length ? list.map(p => {
      const i = PR_ALL.indexOf(p), on = pl.sel?.q === p.q, fav = favs.includes(p.q);
      return `<div class="pl-row${on ? ' on' : ''}">
        <button type="button" class="pl-q" data-pick="${i}" aria-pressed="${on}">${showCat ? `<small>${escHtml(p.c)}</small>` : ''}${escHtml(p.q)}</button>
        <button type="button" class="pl-fav${fav ? ' on' : ''}" data-fav="${i}" aria-pressed="${fav}" aria-label="${fav ? 'Remove from favourites' : 'Add to favourites'}">${fav ? '★' : '☆'}</button>
      </div>`;
    }).join('')
    : `<div class="pl-empty">${q ? 'No prompts match. Try another word.' : 'Star a question to keep it here.'}</div>`);
  $('plSel').textContent = pl.sel ? `Selected: ${pl.sel.q}` : 'Pick a question';
  $('plGo').disabled = !pl.sel;
}
$('plSheet').addEventListener('click', e => {
  if (e.target.id === 'plSheet') { plClose(); return; }
  const cat = e.target.closest('[data-cat]');
  if (cat) { pl.cat = cat.dataset.cat; pl.q = ''; $('plSearch').value = ''; plRender(); $('plCats').querySelector('.on')?.focus(); return; }
  const fav = e.target.closest('[data-fav]');
  if (fav) {
    const fq = PR_ALL[+fav.dataset.fav].q, favs = prLoad(PR_FAV_KEY);
    prStore(PR_FAV_KEY, favs.includes(fq) ? favs.filter(x => x !== fq) : favs.concat(fq));
    plRender();
    $('plList').querySelector(`[data-fav="${fav.dataset.fav}"]`)?.focus();
    return;
  }
  const pick = e.target.closest('[data-pick]');
  if (pick) { pl.sel = PR_ALL[+pick.dataset.pick]; plRender(); $('plList').querySelector(`[data-pick="${pick.dataset.pick}"]`)?.focus(); }
});
$('plSheet').addEventListener('dblclick', e => { if (e.target.closest('[data-pick]')) plUse(); });
$('plSearch').addEventListener('input', e => { pl.q = e.target.value.trim(); plRender(); });
$('plClose').addEventListener('click', plClose);
$('plGo').addEventListener('click', plUse);
$('plSurprise').addEventListener('click', () => {
  pl.sel = prPick(Object.keys(PROMPTS), pl.sel?.q);
  pl.cat = pl.sel.c; pl.q = ''; $('plSearch').value = '';
  plRender();
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('plSheet').hidden) { e.preventDefault(); e.stopPropagation(); plClose(); }
});

function jrEntryClick(e, inList) {
  const row = e.target.closest('.jr-entry');
  if (!row || e.target.closest('a')) return;
  const id = row.dataset.id;
  if (e.target.closest('.jr-del')) { if (id) deleteJournalEntry(id); return; }
  if (e.target.classList.contains('journal-entry-check')) { if (id) toggleTodoComplete(id, e.target.checked); return; }
  const entry = id && jrFind(id);
  if (entry && !entry.isTodo) { jrEditor.edit(entry); return; }
  if (inList) jrOpenDay(row.dataset.date, id || null);
  else if (id && e.target.closest('.jr-text')) jrStartEdit(row, id);
}

// ─── Journal V2 migration (one-time: adds tags + resolved fields) ────────────
async function runJournalV2Migration() {
  if (localStorage.getItem('dwt_journal_v2_migrated')) return;
  if (uid && db) {
    try {
      const snap = await getDocs(collection(db, 'users', uid, 'journal'));
      const needs = snap.docs.filter(d => {
        const data = d.data();
        return data.tags === undefined || data.resolved === undefined;
      });
      await Promise.all(needs.map(d => {
        const data = d.data();
        return updateDoc(doc(db, 'users', uid, 'journal', d.id), {
          tags: data.tags ?? parseTags(data.text || ''),
          resolved: data.resolved ?? false,
        });
      }));
    } catch { /* non-critical */ }
  }
  localStorage.setItem('dwt_journal_v2_migrated', '1');
}
