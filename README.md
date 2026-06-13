# SIELE Mock System

A **local-first** SIELE B2 mock exam and study platform for reading, listening, writing, and speaking practice — runs entirely in your browser.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Made with JavaScript](https://img.shields.io/badge/Made%20with-JavaScript-F7DF1E.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

> **Disclaimer**: This is an unofficial project. It is not affiliated with, endorsed by, or connected to SIELE, Instituto Cervantes, or any official examination body. No official exam materials are distributed in this repository.

---

## ✨ Why This Project Exists

Preparing for SIELE B2 can be expensive and frustrating. Official prep materials are limited, mock exam platforms are often paid, and most tools don't help you actually *practice* writing and speaking — they only test you.

This platform combines a **complete mock exam engine** with dedicated **writing and speaking study centers** so you can test yourself AND improve your skills in one place. Everything runs locally in your browser — no account required, no data sent anywhere.

## 📸 Screenshots

> Add screenshots here after running the app locally.

<!--
![Home](assets/screenshots/home.png)
![Mock Exam - Reading](assets/screenshots/mock-exam-reading.png)
![Mock Exam - Listening](assets/screenshots/mock-exam-listening.png)
![Writing Study Center](assets/screenshots/writing-study.png)
![Speaking Study Center](assets/screenshots/speaking-study.png)
![Exam Results](assets/screenshots/results.png)
-->

## 🚀 Core Features

### 📝 Mock Exam Engine
- **15 full mock exam sets** with unified structure:
  - Reading (Comprensión de lectura): 38 questions × 15 sets
  - Listening (Comprensión auditiva): 32 questions × 15 sets
  - Writing (Expresión e interacción escritas): 2 tasks × 15 sets
  - Speaking (Expresión e interacción orales): 5 tasks × 15 sets
- **Full exam flow**: Reading → Listening → Writing → Speaking → Results → Review
- **Strict timed mode** (optional) that mimics real exam conditions
- **Answer review** with correct answers, explanations, and source attribution
- **Single-module practice**: practice any section independently

### 🔊 Listening System
- **Dual audio modes**:
  - `file` mode: play real audio files (requires local setup)
  - `tts` mode: browser-based Spanish TTS via Web Speech API
- Configurable play count per listening section
- Play, pause, resume, stop, and replay controls

### ✍️ Writing Study Center
- **30 high-scoring model essays** with B2-level reference answers
- **Sentence-by-sentence analysis**: Chinese translation, grammar points, key vocabulary, collocations, and imitation prompts
- **60 common expressions and collocations** — searchable, bookmarkable, copyable
- **10 writing templates** for formal emails, complaint letters, opinion essays, forum comments, reports, and more
- **18 topic banks**: education, work, technology, social media, environment, urban life, travel, health, consumer issues
- **Imitation practice**: show a model sentence, hide it, write your own, then compare
- **Essay practice area**: choose a prompt, write, auto-save, submit for review

### 🎤 Speaking Study Center
- **319 speaking practice items** across Tarea 1–5
- **Tarea 1**: Personal questions (short/long answers) — 104 items
- **Tarea 2**: Image description with 17 reference images
- **Tarea 3**: Opinion expression and situational interaction — 62 items
- **Tarea 4**: Follow-up response and opinion expansion — 55 items
- **Tarea 5**: Comprehensive expression on social/abstract topics — 66 items
- **Built-in recorder** using MediaRecorder API: record, pause, resume, playback, download
- **Per-item recording storage** with preparation and response timers
- **Model answers** with sentence-level analysis

### 📚 Memory Training (Practice Box)
Integrated into both Writing and Speaking study centers:
- **Copy mode**: read and transcribe
- **Memory mode**: hide original, write from memory
- **Imitation mode**: view a model, write your own version
- **Template rewrite mode**: apply templates to new scenarios
- **Theme paragraph mode**: write 80–120 word paragraphs on given topics
- **Auto-save** to browser localStorage
- **Diff comparison**: highlights matched, missing, and extra content

### 🔒 Privacy & Data
- **100% local-first**: all data stays in your browser (localStorage)
- No accounts, no servers, no tracking
- Recordings are saved locally via browser download or a local Node.js server
- You control your data — nothing leaves your machine

---

## 🏃 Quick Start

### Option 1: Open directly (recommended for quick use)

```bash
# Just open index.html in your browser
open index.html
```

Works for reading, writing, and TTS-based listening. Recording download works. Note: auto-saving recordings to the `recordings/` folder requires Option 2.

### Option 2: Run with local server (recommended for full features)

```bash
# Start the local server
node server.js

# Open in browser
open http://127.0.0.1:4173
```

The local server enables auto-saving recordings to the `recordings/` directory and serving audio files from `assets/audio/`.

### Option 3: GitHub Pages

This project is ready for GitHub Pages deployment:

1. Go to your repository **Settings → Pages**
2. Set **Source** to `main` branch, root directory
3. Click **Save**
4. Access at `https://<your-username>.github.io/siele-mock-system/`

> **Note**: GitHub Pages serves static files only. The recording auto-save feature (`/api/recordings`) won't work on Pages. Download recordings manually instead. TTS listening works fine.

---

## 📁 Project Structure

```
siele-mock-system/
├── index.html                 # Main entry point
├── server.js                  # Local Node.js server for recording save
├── css/
│   └── style.css              # All styles
├── js/
│   ├── app.js                 # App initialization and navigation
│   ├── exam-engine.js         # Mock exam flow, set selection, results
│   ├── data-loader.js         # Data loading from JSON/generated-data
│   ├── audio-player.js        # Audio playback (file + TTS)
│   ├── recorder.js            # MediaRecorder for speaking practice
│   ├── storage.js             # localStorage read/write
│   ├── practice-box.js        # Copy/memory/imitation practice component
│   ├── writing-study.js       # Writing Study Center UI
│   ├── speaking-study.js      # Speaking Study Center UI
│   └── generated-data.js      # Inline data for direct HTML open
├── data/
│   ├── exam_sets.json         # 15 exam set definitions
│   ├── reading.json           # Reading tasks (75 tareas, 570 questions)
│   ├── listening.json         # Listening tasks (90 tareas, 480 questions)
│   ├── writing.json           # Writing tasks (30 tasks)
│   ├── speaking.json          # Speaking tasks (75 tasks)
│   ├── writing_models.json    # 30 model essays
│   ├── writing_lessons.json   # Writing lesson types
│   ├── writing_phrase_bank.json   # 60 expressions & collocations
│   ├── writing_templates.json     # 10 writing templates
│   ├── writing_themes.json        # 18 topic banks
│   ├── writing_sentence_analysis.json  # Sentence-level essay analysis
│   ├── writing_practice.json     # Imitation & essay practice data
│   ├── speaking_study.json       # 319 speaking practice items
│   ├── speaking_models.json      # Speaking model answers
│   ├── speaking_sentence_analysis.json  # 2346 sentence analyses
│   ├── speaking_phrase_bank.json  # Speaking expressions
│   ├── speaking_templates.json    # 5 speaking templates
│   ├── speaking_themes.json       # 19 speaking topics
│   ├── audio_sources.json     # Audio file/TTS mapping
│   ├── manifest.json          # Data manifest
│   ├── *.md                   # Quality reports
│   └── *_pending_review.json  # Materials pending review
├── assets/
│   ├── images/                # UI and exam images
│   └── speaking/images/       # Tarea 2 reference images (17 images)
├── recordings/                # User recordings (gitignored)
├── scripts/
│   ├── build_data.py          # Main data build script
│   ├── build_15_sets.py       # 15-set exam generator
│   ├── build_writing_study.py # Writing study data builder
│   ├── build_speaking_study.py # Speaking study data builder
│   ├── build_tarea_data.py    # Tarea-specific data builder
│   └── sanitize_for_public.py # Pre-release sanitization script
├── .gitignore
├── LICENSE
├── README.md
└── FIX_REPORT.md
```

---

## 🎯 How to Import Your Own Materials

This project comes with AI-generated sample questions for all 15 exam sets. The writing and speaking study centers also contain model answers, expressions, and templates. **No official SIELE exam materials are distributed in this repository.**

### Add your own audio files

Place your audio files in `assets/audio/`. They will be ignored by git (already in `.gitignore`).

### Add your own exam data

Edit the JSON files in `data/` or use the build scripts:

```bash
cd scripts
python3 build_data.py
```

### Import your own study materials

For writing and speaking study centers:
1. Prepare your content in Markdown or structured text
2. Modify `scripts/build_writing_study.py` or `scripts/build_speaking_study.py`
3. Run the build script to regenerate data

---

## ⚙️ How Features Work

### Listening TTS

When a listening task has no local audio file, the system falls back to browser TTS:

```json
{
  "audioMode": "tts",
  "ttsText": "Texto completo del audio en español...",
  "ttsLang": "es-ES"
}
```

The Web Speech API is used with `es-ES` by default. The browser will select the best available Spanish voice. Play count limits still apply.

### Speaking Recorder

Uses the browser's `MediaRecorder API`. Each speaking task has:
- Preparation countdown timer
- Response countdown timer
- Start / Pause / Resume / Stop controls
- Playback and download as `.webm`
- Auto-save to `recordings/` when running `server.js`

### Writing Study Center Workflow

1. **Browse** model essays, expressions, templates, and topic banks
2. **Practice** using the built-in Practice Box (copy, memory, imitation modes)
3. **Write** essays on practice prompts with auto-save
4. **Review** with side-by-side comparison against model answers
5. All practice history saved in localStorage

### Speaking Study Center Workflow

1. **Select** a Tarea and speaking item from the horizontal carousel
2. **Study** the question, reference image (Tarea 2), and model answer
3. **Analyze** sentence-by-sentence breakdowns with grammar and expression notes
4. **Record** your response with preparation/response timers
5. **Practice** with copy, memory, and imitation modes
6. **Review** recordings and track progress

---

## 🛡️ Data Privacy

- **No data collection**: This app does not collect, transmit, or store any user data on external servers.
- **Browser-only storage**: All practice history, answers, drafts, and settings are stored in your browser's `localStorage`.
- **Local recordings**: Speaking recordings are saved to your local `recordings/` directory (when using the Node.js server) or downloaded to your computer.
- **No analytics, no cookies, no tracking**.

---

## 📜 License & Copyright

### Source Code

The source code in this repository is licensed under the [MIT License](LICENSE).

### Content Disclaimer

- The exam questions, model answers, expressions, templates, and study materials in `data/` are **AI-generated** or adapted from publicly available language-learning resources. They are meant for educational practice and do not represent official SIELE exam content.
- **No official SIELE, DELE, or Instituto Cervantes exam materials are distributed in this repository.**
- User-imported exam materials, audio files, images, and third-party content are **not** covered by the MIT License. Users are responsible for ensuring their imported materials comply with applicable copyright laws.
- This project does not provide official scoring or certification.

### Third-Party Content

If you believe any content in this repository infringes your copyright, please open an issue for prompt removal.

---

## 🗺️ Roadmap

- [ ] Add dark mode support
- [ ] Add Spanish-English bilingual interface toggle
- [ ] Export practice history and results
- [ ] Add more Tarea 2 images
- [ ] Performance score tracking and visualization
- [ ] Add vocabulary flashcards with spaced repetition
- [ ] Mobile-optimized responsive layout
- [ ] PWA support for offline use
- [ ] Community-contributed question sets

---

## 🤝 Contributing

Contributions are welcome! This project is especially suited for:

- **Spanish learners**: Report bugs, suggest improvements, contribute practice questions
- **Language teachers**: Add pedagogical insights to sentence analyses, improve model answers
- **Developers**: Improve UI/UX, add features, optimize performance

Please open an issue first to discuss your ideas. See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines (coming soon).

---

## ⭐ Support This Project

If this project helps you prepare for SIELE or build your own language-learning tools, consider giving it a star ⭐ — it helps others discover it too!

---

## 🏷️ Suggested GitHub Topics

`siele` `spanish-learning` `language-learning` `exam-prep` `mock-exam` `javascript` `tts` `speaking-practice` `writing-practice` `local-first` `b2` `spanish` `web-speech-api` `mediarecorder` `html`

---

## 📋 FAQ

**Q: Is this an official SIELE platform?**
A: No. This is an unofficial, community-built study tool. It is not affiliated with SIELE, Instituto Cervantes, or any examination authority.

**Q: Does it score my exam automatically?**
A: The system auto-scores reading and listening (multiple choice). Writing and speaking require self-assessment. No official scoring is provided.

**Q: Can I use this without internet?**
A: Yes! Once loaded, the entire app works offline. Only TTS voice downloads may require an initial internet connection.

**Q: Where are the audio files?**
A: Audio files are not included in this repository (they are copyrighted exam materials). The system uses browser TTS for listening practice. You can add your own audio files locally — see [How to Import Your Own Materials](#-how-to-import-your-own-materials).

**Q: Does this work on mobile?**
A: Basic functionality works on mobile browsers. Full optimization for mobile is on the roadmap.
