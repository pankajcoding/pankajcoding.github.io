# Voice dictation

Code: `wrSpeech()`, `WR_LANGS`, `wrLang` / `wrSetLang` (`dwt_dictation_lang`), `wrLocal`, `wrInstall`, `wrNoLocal`, and the dictation block inside `makeWriter` (mic button, listening bar, `dictInsert`, `stopDictation`).

## Options considered

1. **Device dictation** (Fn Fn on Mac, keyboard mic on phones): works already, nothing shows it exists.
2. **Browser Web Speech API** — **chosen**: live words at the caret, free, no key. Chrome/Edge/Safari; hidden in Firefox. Chrome adds little punctuation.
3. **Whisper in the browser**: private and punctuated, but a 40–150 MB download and not live.
- **Gemini via Firebase AI Logic**: record-then-transcribe gives clean punctuation in every browser; Live API is preview, 15-min sessions, too much work. Free-tier inputs may be used to improve Google's products — check terms before sending journal text. Possible later: a "Tidy up" step sending *text* (not audio) to Gemini.
- **Wispr Flow**: a dictation app with a free plan (weekly word cap), works in any text field; no public free developer API found. Good personal option, no code needed.

## Languages

English (India) `en-IN` default (best for Hinglish in Roman letters), Hindi `hi-IN` (Devanagari), English US, English UK. No Hinglish code exists; mixed speech is hard for all recognisers (vendor comparison: 27–70% error on the same Hinglish audio — [Deepgram](https://deepgram.com/learn/hinglish-voice-ai-speech-recognition)). Switching language mid-note restarts listening in the new one.

## Limits and failure modes (from bug trackers and docs)

- No published quota; Chrome sends audio to Google, no promise attached.
- Random `network` errors in Chrome, sometimes after a 30 s – 2 min hang ([Chromium 41229480](https://issues.chromium.org/issues/41229480), [435768577](https://issues.chromium.org/issues/435768577)) → **retry twice (1.5 s, 3 s), "Reconnecting…", then stop with a message.**
- Stops after silence or ~1 min → auto-restart while the mic is on.
- Only real Chrome works; Electron/NW.js expose it but fail.
- iPhone Safari is shakiest; reportedly unavailable in Home Screen web apps ([WebKit 225298](https://bugs.webkit.org/show_bug.cgi?id=225298), unconfirmed whether fixed). Not built: a "use the keyboard mic" message there.

## On-device mode (Chrome 139+)

`processLocally = true`; `SpeechRecognition.available({langs, processLocally})` / `install(...)` (older names `availableOnDevice` / `installOnDevice` — check both). ~60 MB language pack. Private, offline, no throttling ([MDN](https://developer.mozilla.org/docs/Web/API/SpeechRecognition/processLocally)). The app shows a green **On device** tag, or an **Offline · ~60 MB** download button; a language the device refuses uses the cloud for the rest of the visit. Real on-device path is untested (the preview browser reports every language unavailable).
