(function () {
  const ADV_PREFIX = "spanishAdvanced:";
  const MODULES = [
    ["home", "今日计划"], ["reading", "长篇阅读"], ["listening", "听力"],
    ["lexicon", "词汇库"], ["verbs", "动词变位"], ["speaking", "口语"], ["writing", "写作"], ["grammar","语法库"], ["review","复习"], ["errors","错题"], ["exams", "SIELE"], ["materials", "资料"], ["records","分析"],
  ];
  const SELF_DIMENSIONS = ["任务完成", "信息完整", "结构清楚", "流利度", "词汇范围", "语法准确", "发音清晰", "连接表达", "停顿控制", "自然度"];
  const PLAN_LABELS = { verbs:"动词变位", exams:"题库", materials:"资料", reading: "阅读", listening: "听力", lexicon: "词汇库", vocabulary: "词汇", speaking: "口语", writing: "写作" };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char]));
  }

  function read(key, fallback) {
    try {
      const raw = localStorage.getItem(ADV_PREFIX + key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      console.warn("advanced storage read failed", key, error);
      return fallback;
    }
  }

  function write(key, value) {
    try {
      localStorage.setItem(ADV_PREFIX + key, JSON.stringify(value));
    } catch (error) {
      alert(`本地保存失败：${error.message}`);
    }
  }

  function download(filename, content, type = "text/plain;charset=utf-8") {
    const url = URL.createObjectURL(new Blob([content], { type }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {
      const area = document.createElement("textarea");
      area.value = text;
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    }
  }

  function today() {
    return workshop.day();
  }

  function wordCount(text) {
    const words = String(text || "").match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+(?:[-'][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+)?/g);
    return words ? words.length : 0;
  }

  function formatTime(seconds) {
    const value = Math.max(0, Number(seconds) || 0);
    return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(Math.floor(value % 60)).padStart(2, "0")}`;
  }

  function normalize(text) {
    return String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zñ0-9]+/g, " ").trim();
  }

  class TrainingCenter {
    constructor(app, examData, engine) {
      this.app = app;
      this.examData = examData;
      this.engine = engine;
      this.advanced = window.SPANISH_ADVANCED_DATA;
      this.page = "home";
      this.timer = null;
      this.recorders = [];
      this.listeningAudio = null;
    }

    start() {
      if (!this.advanced) throw new Error("advanced-content.js 未加载");
      const settings = read("settings", { theme: "light", fontScale: 1, level: "C1" });
      workshop.theme();
      document.documentElement.style.setProperty("--study-scale", settings.fontScale || 1);
      window.SpanishTrainingCenter = this;
      const id=new URLSearchParams(location.search).get("reading");
      if(window.localReadingImports?.some(x=>x.id===id)||window.readingImports?.some(x=>x.id===id))this.show("reading",{tab:"imports",id});
      else if(location.hash==="#grammar")this.show("grammar");
      else this.show("home");
    }

    destroyPage() {
      this.readerCleanup?.(); this.readerCleanup=null;
      this.recorders.forEach(r=>r.stop?.());
      clearInterval(this.timer);
      this.timer = null;
      if (this.listeningAudio) {
        this.listeningAudio.pause();
        this.listeningAudio.saveProgress?.();
        this.listeningAudio = null;
      }
      this.recorders = [];
    }

    show(page, options = {}) {
      this.destroyPage();
      if(page==="vocabulary")page="lexicon";
      this.page = page;
      this.options = options;
      if (!["home", "materials","records","errors"].includes(page)) write("lastActivity", { page, options, at: new Date().toISOString() });
      const renderer = {
        home: () => workshop.home(this), grammar:()=>workshop.grammar(this), errors:()=>workshop.errors(this), review:()=>workshop.review(this), records:()=>workshop.records(this), reading: () => this.renderReading(), listening: () => this.renderListening(),
        exams: () => this.engine.start(), speaking: () => this.renderSpeaking(), writing: () => this.renderWriting(),
        lexicon: () => this.renderLexicon(), verbs: () => window.openVerbs(this,read,write,esc), materials: () => this.renderMaterials(),
      }[page] || (() => this.renderHome());
      renderer();
      window.scrollTo({ top: 0, behavior: "instant" });
    }

    shell(content) {
      const settings = read("settings", { theme: "light", fontScale: 1, level: "C1" });
      this.app.innerHTML = `
        <div class="training-shell">
          <header class="training-topbar">
            <button type="button" class="brand-button" data-route="home" aria-label="返回今日计划">
              <img src="brand/icon.svg" width="34" height="34" alt=""><strong>西班牙语高阶训练中心</strong>
            </button>
            <nav class="training-nav" aria-label="主导航">
              ${MODULES.map(([id, label]) => `<button type="button" data-route="${id}" ${id === this.page ? 'aria-current="page" class="active"' : ""}>${label}</button>`).join("")}
            </nav>
            <div class="display-tools"><button id="findStudy" title="搜索训练内容 ⌘K">搜索</button>
              <button type="button" data-font="down" title="缩小字号">A−</button>
              <button type="button" data-font="up" title="放大字号">A+</button>
              <button type="button" data-theme aria-label="切换深浅模式">${document.documentElement.dataset.theme === "dark" ? "浅色" : "深色"}</button>
            </div>
          </header>
          <main id="training-main" class="training-main" tabindex="-1">${content}</main>
          <footer class="training-footer">©ZongkiLok　学习记录仅保存在当前浏览器。清理缓存前请导出 JSON；录音不会上传。</footer>
        </div>`;
      this.bindShell();
      requestAnimationFrame(() => this.app.querySelector("#training-main")?.focus({ preventScroll: true }));
    }

    bindShell() {
      this.app.querySelector("#findStudy").onclick=()=>workshop.search(this);
      this.app.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => this.show(button.dataset.route)));
      this.app.querySelector("[data-theme]")?.addEventListener("click", () => {
        const settings = read("settings", { theme: "light", fontScale: 1, level: "C1" });
        settings.theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        write("settings", settings);
        workshop.theme();
        this.show(this.page, this.options);
      });
      this.app.querySelectorAll("[data-font]").forEach((button) => button.addEventListener("click", () => {
        const settings = read("settings", { theme: "light", fontScale: 1, level: "C1" });
        settings.fontScale = Math.min(1.25, Math.max(0.9, Number(settings.fontScale || 1) + (button.dataset.font === "up" ? 0.05 : -0.05)));
        write("settings", settings);
        document.documentElement.style.setProperty("--study-scale", settings.fontScale);
      }));
    }

    completedToday() {
      return read("daily", {})[today()] || {};
    }

    setCompleted(module, minutes = 0) {
      const all = read("daily", {});
      const day = all[today()] || {};
      day[module] = { completed: true, minutes, at: new Date().toISOString() };
      all[today()] = day;
      write("daily", all);
    }

    streak() {
      const days = Object.keys(read("daily", {})).sort().reverse();
      let count = 0;
      const cursor = new Date();
      for (;;) {
        const key = cursor.toISOString().slice(0, 10);
        if (!days.includes(key)) break;
        count += 1;
        cursor.setDate(cursor.getDate() - 1);
      }
      return count;
    }

    customPlan() {
      const total = Math.min(480, Math.max(60, Number(read("customMinutes", 180)) || 180));
      const parts = [["reading", 1 / 6], ["listening", 1 / 9], ["vocabulary", 1 / 9], ["speaking", 1 / 3]];
      const plan = parts.map(([module, weight]) => ({ module, minutes: Math.floor(total * weight) }));
      plan.push({ module: "writing", minutes: total - plan.reduce((sum, item) => sum + item.minutes, 0) });
      return plan;
    }

    planFor(mode = read("planMode", "3h")) {
      return mode === "custom" ? this.customPlan() : this.advanced.plans[mode] || this.advanced.plans["3h"];
    }

    weeklyMinutes() {
      const daily = read("daily", {}); const start = new Date(); const day = start.getDay() || 7;
      start.setDate(start.getDate() - day + 1); start.setHours(0, 0, 0, 0);
      return Object.entries(daily).reduce((sum, [date, modules]) => new Date(`${date}T00:00:00`) >= start ? sum + Object.values(modules).reduce((n, item) => n + Number(item.minutes || 0), 0) : sum, 0);
    }

    logError(module, itemId, summary) {
      const errors = read("recentErrors", []);
      errors.unshift({ module, itemId, summary, at: new Date().toISOString() });
      write("recentErrors", errors.slice(0, 30));
    }

    renderHome(){workshop.home(this)}
    planDescription(module) {
      return {
        reading: "完整长文、证据定位和口头复述。", listening: "先盲听，再听写、A-B 循环和对照文字稿。",
        vocabulary: "按级别背诵，复习收藏词。", speaking: "限时构思、第一次录音、自评、重录与批改包。",
        writing: "审题、提纲、一稿、本地规则提示、范文对照与二稿。",
      }[module];
    }

    diagnosisPanel() {
      return `<section class="diagnosis-panel" aria-labelledby="diagnosis-title"><div><p class="eyebrow">OPTIONAL DIAGNOSIS</p><h2 id="diagnosis-title">可跳过的起点设定</h2><p>选择你的当前自评水平，系统只用它调整默认筛选。</p></div><div class="diagnosis-actions"><button data-level="B2">B2</button><button data-level="C1">C1</button><button data-level="C2">C2</button><button data-level="skip">跳过</button></div></section>`;
    }

    bindDiagnosis() {
      this.app.querySelectorAll("[data-level]").forEach((button) => button.addEventListener("click", () => {
        const settings = read("settings", { theme: "light", fontScale: 1 });
        if (button.dataset.level !== "skip") settings.level = button.dataset.level;
        write("settings", settings);
        write("diagnosisDone", true);
        this.show("home");
      }));
    }

    renderReading() { window.openReader(this,read,write); }

    renderListening() {
      const tasks = this.examData.listening?.tasks || [];
      const selected = tasks.find((item) => item.id === this.options.id) || tasks[0];
      const audioItem = selected?.audioItems?.[0] || {};
      const transcript = audioItem.transcript || audioItem.ttsText || "";
      const transcriptVisible = !!this.options.transcript;
      const isSynth = audioItem.cues?.length > 0;
      const rates = [0.75, 0.85, 0.9, 1, 1.1, 1.25, 1.5];
      const preferred = read("listeningRate", 1);
      const speed = rates.includes(preferred) ? preferred : 1;
      this.shell(`
        <header class="module-head"><div><p class="eyebrow">ESCUCHA ACTIVA</p><h1>听力工作台</h1><p>先盲听一遍。听不清的地方可以逐句重听，或用 A–B 循环。</p></div><button data-complete-module="listening">标记今日听力完成</button></header>
        <div class="workspace-grid listening-workspace">
          <aside class="workspace-sidebar"><label class="search-field">搜索<input type="search" data-listening-search></label><div class="item-list compact" data-listening-list>${this.listeningList(tasks, selected.id)}</div></aside>
          <section class="listening-pane">
            <header class="content-title"><div><span class="tag">${esc(selected.level)}</span><span class="tag">${esc(audioItem.voiceLabel ? "西班牙西语 · "+audioItem.voiceLabel+"合成 · 离线" : isSynth ? "离线合成" : "本地音频")}</span><h2>${esc(selected.title)}</h2><p>${esc(selected.instructions)}</p></div></header>
            ${audioItem.audioMode === "file" ? `<div class="audio-lab"><audio preload="metadata" src="${esc(audioItem.audioPath)}" data-lab-audio></audio><div class="audio-main-controls"><button class="primary" data-audio-play>播放</button><input type="range" min="0" max="1000" value="0" data-audio-seek aria-label="音频进度"><span data-audio-time>00:00 / 00:00</span></div><div class="speed-controls" role="group" aria-label="播放倍速">${rates.map((rate) => `<button data-rate="${rate}" class="${rate === speed ? "active" : ""}" aria-pressed="${rate === speed}">${rate}×</button>`).join("")}</div>
              ${isSynth ? `<div class="loop-controls"><button data-restart>回到开头</button><button data-skip="-1">上一句</button><button data-skip="0">重听本句</button><button data-skip="1">下一句</button><button data-single aria-pressed="false">逐句暂停：关</button><span data-cue></span></div>` : ""}

              <p data-audio-error role="status" hidden></p>
              <div class="loop-controls"><button data-set-a>设 A 点</button><button data-set-b>设 B 点</button><button data-loop>AB 循环：关</button><button data-repeat-five>重听前 5 秒</button><span data-ab-status>A — / B —</span></div></div>` : "<p>缺少离线音轨，请重新下载完整安装包。</p>"}
            <section class="dictation-panel"><h3>听写</h3><textarea rows="9" data-dictation aria-label="本题听写输入" placeholder="第一次不看文字稿…">${esc(read("dictations", {})[selected.id] || "")}</textarea><div class="inline-actions"><button data-compare-transcript>对照文字稿</button><button data-clear-dictation>清空本题听写</button><span data-dictation-score role="status"></span></div></section>
            <section class="transcript-panel"><div class="section-heading"><h3>文字稿（首次默认隐藏）</h3><button data-toggle-transcript>${transcriptVisible ? "隐藏" : "显示"}</button></div><div data-text-body ${transcriptVisible ? "" : "hidden"}><label>高亮关键词<input data-transcript-keyword placeholder="p. ej. trabajo"></label><div class="transcript-text" data-transcript-text>${esc(transcript).replace(/\n/g, "<br>")}</div><p><strong>跟读：</strong>选择 2—3 句，暂停后模仿重音与连读。</p><p><strong>听后复述：</strong>不看原文，用 60—90 秒说出人物、变化、原因与结果。</p></div><p data-text-placeholder ${transcriptVisible ? "hidden" : ""}>完成至少一轮盲听和听写后再显示。</p></section>
          </section>
        </div>`);
      this.bindComplete("listening", 20);
      this.bindListening(tasks, selected, audioItem, transcript, transcriptVisible, speed);
    }

    listeningList(tasks, selectedId) {
      return tasks.map((item) => `<button data-listening-id="${item.id}" class="${item.id === selectedId ? "active" : ""}"><strong>${esc(item.title)}</strong><span>Tarea ${item.taskNumber} · ${esc(item.audioItems?.[0]?.voiceLabel || (item.audioItems?.[0]?.cues?.length ? "合成" : "原声"))}</span></button>`).join("");
    }

    bindListening(tasks, selected, audioItem, transcript, transcriptVisible, speed) {
      const bindList = () => this.app.querySelectorAll("[data-listening-id]").forEach((button) => button.addEventListener("click", () => this.show("listening", { id: button.dataset.listeningId })));
      bindList();
      const list = this.app.querySelector("[data-listening-list]");
      const active = list.querySelector(".active");
      if (active) {
        const rect = active.getBoundingClientRect(), box = list.getBoundingClientRect();
        list.scrollTop = rect.top - box.top - (box.height - rect.height) / 2;
        list.scrollLeft = rect.left - box.left - (box.width - rect.width) / 2;
      }
      this.app.querySelector("[data-listening-search]")?.addEventListener("input", (event) => {
        const query = normalize(event.target.value); const rows = tasks.filter((item) => normalize(`${item.title} ${item.instructions}`).includes(query));
        this.app.querySelector("[data-listening-list]").innerHTML = this.listeningList(rows, selected.id); bindList();
      });
      const dictation = this.app.querySelector("[data-dictation]");
      dictation?.addEventListener("input", () => { const all = read("dictations", {}); all[selected.id] = dictation.value; write("dictations", all); });
      const toggle = this.app.querySelector("[data-toggle-transcript]");
      toggle.setAttribute("aria-expanded", transcriptVisible);
      toggle.onclick = () => {
        transcriptVisible = !transcriptVisible;
        toggle.setAttribute("aria-expanded", transcriptVisible);
        toggle.textContent = transcriptVisible ? "隐藏" : "显示";
        this.app.querySelector("[data-text-body]").hidden = !transcriptVisible;
        this.app.querySelector("[data-text-placeholder]").hidden = transcriptVisible;
      };
      this.app.querySelector("[data-compare-transcript]")?.addEventListener("click", () => {
        const spoken = text => text.replace(/^(Laura|Diego|Persona [1-4]|Ana|Periodista):\s*/gm,"");
        const report=workshop.compare(spoken(transcript),spoken(dictation.value));
        this.app.querySelector("[data-dictation-score]").textContent=report;
        if(/(?:漏词|替换|多写|分音符) [1-9]/.test(report))this.logError("listening",selected.id,report.slice(0,140));
      });
      this.app.querySelector("[data-clear-dictation]")?.addEventListener("click", () => { if (confirm("清空本题听写？")) { const all = read("dictations", {}); delete all[selected.id]; write("dictations", all); this.show("listening", { id: selected.id, transcript: transcriptVisible }); } });
      this.app.querySelector("[data-transcript-keyword]")?.addEventListener("input", (event) => {
        const node = this.app.querySelector("[data-transcript-text]"); const query = event.target.value.trim();
        node.innerHTML = query ? esc(transcript).replace(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"), "<mark>$1</mark>").replace(/\n/g, "<br>") : esc(transcript).replace(/\n/g, "<br>");
      });
      if (audioItem.audioMode === "file") this.bindAudioLab(audioItem, speed);
    }

    bindAudioLab(item, speed) {
      const audio = this.app.querySelector("[data-lab-audio]");
      if (!audio) return;
      this.listeningAudio = audio;
      const key="seek:"+item.audioPath;
      audio.addEventListener("loadedmetadata",()=>{const t=read(key,0);if(t>0&&t<audio.duration-1)audio.currentTime=t},{once:true});
      audio.saveProgress = () => write(key, audio.ended ? 0 : audio.currentTime);
      let mark=0;
      audio.addEventListener("timeupdate",()=>{if(Math.abs(mark-audio.currentTime)>2){mark=audio.currentTime;write(key,mark)}});
      audio.onended=()=>write(key,0);
      const play = this.app.querySelector("[data-audio-play]"); const seek = this.app.querySelector("[data-audio-seek]"); const time = this.app.querySelector("[data-audio-time]");
      const cues = item.cues || [];
      let single = false, stopAt = Infinity;
      let a = null; let b = null; let loop = false;
      const get = selector => this.app.querySelector(selector);
      const position = () => Math.max(0, cues.findLastIndex(t => t <= audio.currentTime + 0.01));
      const setBoundary = () => {
        stopAt = single && !loop ? (cues[position() + 1] ?? Infinity) - 0.13 : Infinity;
      };
      const setSpeed = rate => {
        audio.preservesPitch = true;
        audio.defaultPlaybackRate = audio.playbackRate = rate;
        this.app.querySelectorAll("[data-rate]").forEach(button => {
          const active = Number(button.dataset.rate) === rate;
          button.classList.toggle("active", active);
          button.setAttribute("aria-pressed", active);
        });
      };
      setSpeed(speed);
      const warn = msg => {
        const node = get("[data-audio-error]");
        if (node) { node.hidden = false; node.textContent = msg; }
      };
      const start = () => audio.play().catch(e => {
        if (e.name !== "AbortError" && this.listeningAudio === audio) warn("无法播放，请检查本地音频文件。");
      });
      audio.addEventListener("error", () => {
        if (this.listeningAudio !== audio) return;
        warn("音轨无法加载，请检查离线资源是否完整。");
      });
      const setLoop = on => {
        loop = on;
        get("[data-loop]").textContent = on ? "AB 循环：开" : "AB 循环：关";
        setBoundary();
      };
      if (cues.length) {
        get("[data-restart]").onclick = () => {
          setLoop(false);
          audio.currentTime = 0;
          write(key, 0);
          setBoundary();
          start();
        };
        const label = get("[data-cue]");
        const paint = () => {
          const i = position();
          label.textContent = `第 ${i+1} / ${cues.length} 句`;
          get('[data-skip="-1"]').disabled = i === 0;
          get('[data-skip="1"]').disabled = i === cues.length - 1;
        };
        paint();
        audio.addEventListener("seeked", () => { if (audio.isConnected) { setBoundary(); paint(); } });
        audio.addEventListener("timeupdate", () => { if (audio.isConnected) paint(); });
        const tick = () => {
          if (audio.paused || !audio.isConnected) return;
          if (audio.currentTime >= stopAt) {
            audio.pause();
            return;
          }
          frame = requestAnimationFrame(tick);
        };
        let frame;
        audio.addEventListener("play", () => {
          cancelAnimationFrame(frame);
          if (single && audio.currentTime >= stopAt) audio.currentTime = stopAt + 0.13;
          setBoundary();
          tick();
        });
        get("[data-single]").onclick = e => {
          single = !single;
          if (single) setLoop(false);
          e.currentTarget.setAttribute("aria-pressed", single);
          e.currentTarget.textContent = single ? "逐句暂停：开" : "逐句暂停：关";
          setBoundary();
        };
        this.app.querySelectorAll("[data-skip]").forEach(button => button.onclick = () => {
          setLoop(false);
          audio.currentTime = cues[position() + Number(button.dataset.skip)] ?? 0;
          setBoundary();
          paint();
          start();
        });
      }
      const update = () => {
        const duration = Number.isFinite(audio.duration) ? audio.duration : 0; seek.value = duration ? Math.round(audio.currentTime / duration * 1000) : 0; time.textContent = `${formatTime(audio.currentTime)} / ${formatTime(duration)}`;
        if (loop && !audio.paused && audio.currentTime >= b) audio.currentTime = a;
      };
      play.addEventListener("click", () => { if (audio.paused) start(); else audio.pause(); });
      audio.addEventListener("play", () => { play.textContent = "暂停"; }); audio.addEventListener("pause", () => { play.textContent = "播放"; }); audio.addEventListener("timeupdate", update); audio.addEventListener("loadedmetadata", update);
      seek.addEventListener("input", () => { if (Number.isFinite(audio.duration)) audio.currentTime = Number(seek.value) / 1000 * audio.duration; });
      this.app.querySelectorAll("[data-rate]").forEach((button) => button.addEventListener("click", () => { const rate = Number(button.dataset.rate); setSpeed(rate); write("listeningRate", rate); }));
      const status = () => { this.app.querySelector("[data-ab-status]").textContent = `A ${a === null ? "—" : formatTime(a)} / B ${b === null ? "—" : formatTime(b)}`; };
      this.app.querySelector("[data-set-a]").addEventListener("click", () => { a = audio.currentTime; if (b !== null && b <= a) { b = null; setLoop(false); } status(); });
      this.app.querySelector("[data-set-b]").addEventListener("click", () => { if (a === null) return alert("请先设置 A 点。"); if (audio.currentTime <= a) return alert("B 点必须在 A 点之后。"); b = audio.currentTime; status(); });
      this.app.querySelector("[data-loop]").addEventListener("click", (event) => { if (a === null || b === null) return alert("请先设置 A/B 点。"); if (single) get("[data-single]").click(); setLoop(!loop); if (loop) { audio.currentTime = a; start(); } });
      this.app.querySelector("[data-repeat-five]").addEventListener("click", () => { audio.currentTime = Math.max(0, audio.currentTime - 5); setBoundary(); start(); });
    }

    renderLexicon() {
      const words = window.SPANISH_LEXICON;
      const levels = ["全部", "A1", "A2", "B1", "B2", "C1"];
      const saved = read("lexicon", {}) || {};
      const stars = new Set(Array.isArray(saved.stars) ? saved.stars : []);
      const pages = { ...saved.pages };
      let level = levels.includes(saved.level) ? saved.level : "全部";
      let hidden = !!saved.hidden, starred = false, page = 1;
      const fold = s => s.toLowerCase().normalize("NFD").replace(/[\u0301\u0308]/g, "").normalize();
      this.shell(`
        <header class="module-head"><div><p class="eyebrow">VOCABULARIO · A1 – C1</p>
          <h1>词汇库</h1><p>共 ${words.length.toLocaleString()} 条，按列从上往下读。点西语收藏，隐藏中文后点释义格核对。</p></div>
          <button data-complete-module="vocabulary">标记今日词汇完成</button></header>
        <section class="lex" aria-label="分级背诵">
          <div class="lex-tools">
            <div class="plan-switch">${levels.map(l => `<button data-level="${l}">${l}</button>`).join("")}</div>
            <input type="search" placeholder="搜索西语或中文" aria-label="搜索西语或中文">
            <select aria-label="按词性筛选"><option value="">全部词性</option>${[...new Set(words.map(r=>r[2]))].map(p=>`<option>${esc(p)}</option>`).join("")}</select>
            <button data-stars></button><button data-hide></button>
          </div>
          <div class="lex-bar"><span role="status"></span><div class="lex-pages"></div></div>
          <div class="lex-grid"></div>
          <div class="lex-pages"></div>
          <p>阳名、阴名分别指阳性、阴性名词。标“名”的词未细分性别。级别按课程材料和词频估算，仅供安排背诵顺序。</p>
          <small>释义参考中文维基词典贡献者（Kaikki.org，CC BY-SA 4.0），已筛选、简化和修订。详见使用说明。</small>
        </section>`);
      this.bindComplete("vocabulary", 20);
      const root = this.app.querySelector(".lex");
      const get = sel => root.querySelector(sel);
      const search = get("input"), pos = get("select");
      const save = () => write("lexicon", { level, pages, hidden, stars: [...stars] });
      function draw(reset = false) {
        const q = fold(search.value.trim());
        const filtered = q || pos.value || starred;
        const rows = words.filter(([l,w,p,z]) => (level === "全部" || level === l)
          && (!starred || stars.has(w)) && (!pos.value || pos.value === p)
          && (!q || fold(w).includes(q) || z.includes(q)));
        const total = Math.max(1, Math.ceil(rows.length / 30));
        if (reset) page = filtered ? 1 : Number(pages[level]) || 1;
        page = Math.max(1, Math.min(total, Math.floor(page)));
        if (!filtered) pages[level] = page;
        save();
        const offset = 30 * (page - 1);
        const batch = rows.slice(offset, offset + 30);
        root.querySelectorAll("[data-level]").forEach(b => b.setAttribute("aria-pressed", b.dataset.level === level));
        get("[data-stars]").textContent = `★ 收藏 ${stars.size}`;
        get("[data-stars]").setAttribute("aria-pressed", starred);
        get("[data-hide]").textContent = hidden ? "显示中文" : "隐藏中文";
        get("[data-hide]").setAttribute("aria-pressed", hidden);
        get("[role=status]").textContent = batch.length
          ? `${[...new Set(batch.map(r=>r[0]))].join(" / ")}　${offset+1}–${offset+batch.length} / ${rows.length} 条`
          : "没有匹配的词条，请调整筛选或搜索条件。";
        root.querySelectorAll(".lex-pages").forEach(el => {
          el.innerHTML = total === 1 ? "" : `<button data-step="-1" ${page===1?"disabled":""}>上一页</button>
            <label>第 <input aria-label="页码" type="number" min="1" max="${total}" value="${page}"> / ${total} 页</label>
            <button data-step="1" ${page===total?"disabled":""}>下一页</button>`;
        });
        const tables = [];
        const size = Math.ceil(batch.length / 3);
        for (let i=0; i<batch.length; i+=size) {
          const group = batch.slice(i,i+size);
          tables.push(`<table aria-label="第 ${offset+i+1} 至 ${offset+i+group.length} 条">
            <thead><tr><th scope="col">单词 / 短语</th><th scope="col">词性</th><th scope="col">中文意思</th></tr></thead>
            <tbody>${group.map(([l,w,p,z]) => `<tr>
              <td><button data-word="${esc(w)}" lang="es" aria-pressed="${stars.has(w)}" title="${l} · 点击切换收藏">${esc(w)}</button></td>
              <td>${esc(p)}</td><td>${hidden ? `<button data-answer="${esc(z)}">查看</button>` : esc(z)}</td>
            </tr>`).join("")}</tbody></table>`);
        }
        get(".lex-grid").innerHTML = tables.join("");
      }
      search.oninput = pos.onchange = () => draw(true);
      root.addEventListener("click", e => {
        const b = e.target.closest("button");
        if (!b) return;
        const d = b.dataset;
        if (d.answer) {
          b.textContent = b.textContent === "查看" ? d.answer : "查看";
          return;
        }
        if (d.word) {
          if (stars.has(d.word)) stars.delete(d.word); else {stars.add(d.word);window.addStudyWord(d.word,words.find(x=>x[1]===d.word)?.[3],"词汇库");}
          b.setAttribute("aria-pressed", stars.has(d.word));
          get("[data-stars]").textContent = `★ 收藏 ${stars.size}`;
          save();
          if (starred) draw();
          return;
        }
        if (d.level) level = d.level;
        if (b.hasAttribute("data-stars")) starred = !starred;
        if (b.hasAttribute("data-hide")) hidden = !hidden;
        if (d.step) page += Number(d.step);
        draw(!!d.level || b.hasAttribute("data-stars"));
        if (d.step) window.scrollTo(0,0);
      });
      const jump = e => {
        if (e.target.type !== "number" || !e.target.value) return;
        page = Number(e.target.value);
        draw();
        window.scrollTo(0,0);
      };
      root.addEventListener("change", jump);
      root.addEventListener("keydown", e => { if (e.key === "Enter") jump(e); });
      draw(true);
    }

    organizeStudio(kind) {
      const oral=kind==="speaking",pane=this.app.querySelector("."+kind+"-pane");
      const groups=oral?[
        ["构思与录音",".outline-grid,.dual-recording"],["示范与表达",".model-tabs"],["自评与复盘",".self-assessment"]
      ]:[["审题与提纲",".brief-grid,.outline-grid"],["写作与修改",".draft-grid,.rule-feedback"],["参考范文",".model-library"],["自评与复盘",".self-assessment"]];
      const bar=document.createElement("div");bar.className="studio-tabs segments";
      const tabs=groups.map(([title,selector])=>[title,[...pane.querySelectorAll(selector)]]).filter(([,els])=>els.length);
      const activate=i=>tabs.forEach(([,els],n)=>{
        bar.children[n].setAttribute("aria-pressed",i===n);
        els.forEach(el=>el.hidden=i!==n);
      });
      tabs.forEach(([title],i)=>{
        const button=document.createElement("button");button.textContent=title;
        button.onclick=()=>activate(i);bar.append(button);
      });
      pane.querySelector(oral?".prompt-panel":".content-title").after(bar);
      activate(read("studio:"+kind,0)<tabs.length?read("studio:"+kind,0):0);
      bar.addEventListener("click",e=>{if(e.target.tagName==="BUTTON")write("studio:"+kind,[...bar.children].indexOf(e.target))});
      if(!oral)workshop.editor(pane);
      const side=this.app.querySelector(".workspace-sidebar"),list=side.querySelector(".item-list");
      const active=list.querySelector(".active");
      if(active)list.scrollTop=active.offsetTop-list.offsetTop-55;
      const search=side.querySelector("input"),select=side.querySelector("select");
      const filters=this[kind+"Filters"];
      if(filters){
        search.value=filters.query;select.value=filters.value;
        search.dispatchEvent(new Event("input"));
        const row=list.querySelector(".active");
        if(row)list.scrollTop=row.offsetTop-list.offsetTop-55;
      }
      const remember=()=>{this[kind+"Filters"]={query:search.value,value:select.value}};
      search.addEventListener("input",remember);select.addEventListener("change",remember);
    }

    renderSpeaking() {
      const items = this.examData.speaking_study?.items || [];
      const core = this.advanced.speakingCore || []; const coreMap = new Map(core.map((item) => [item.id, item]));
      const selected = items.find((item) => item.id === this.options.id) || items.find((item) => coreMap.has(item.id)) || items[0];
      const saved = read("speakingWorkbench", {})[selected.id] || {};
      const enhancement = coreMap.get(selected.id); const b2Model = enhancement?.b2Model || selected.modelAnswer;
      this.shell(`
        <header class="module-head priority"><div><h1>${ReaderKit.icons.mic} 口语工作台</h1><p>${items.length} 道练习 · 含 AI 参考回答</p></div><div><button data-complete-module="speaking" class="primary">标记今日口语完成</button></div></header>
        <div class="workspace-grid speaking-workspace"><aside class="workspace-sidebar"><label class="search-field">搜索<input type="search" data-speaking-search></label><label>Tarea<select data-speaking-tarea><option value="all">全部</option>${[1,2,3,4,5].map((n) => `<option value="${n}">Tarea ${n}</option>`).join("")}</select></label><div class="item-list compact" data-speaking-list>${this.speakingList(items, selected.id, coreMap)}</div></aside>
        <section class="speaking-pane"><header class="content-title"><div><span class="tag">Tarea ${selected.tarea}</span><span class="tag">${selected.level}</span><span class="tag">准备 ${selected.preparationSeconds || 0}s / 作答 ${selected.responseSeconds || 0}s</span><h2>${esc(selected.title)}</h2></div><div class="timer-box"><strong data-speaking-timer aria-live="polite">${formatTime(selected.preparationSeconds || 60)}</strong><button data-speaking-prep>准备倒计时</button><button data-speaking-answer>作答倒计时</button></div></header>
          <section class="prompt-panel"><h3>题目</h3><p>${esc(selected.prompt)}</p>${selected.imagePath?`<a href="${esc(selected.imagePath)}" target="_blank" rel="noopener"><img class="prompt-photo" src="${esc(selected.imagePath)}" alt="${esc(selected.title)}"></a>`:""}<div class="coverage-grid"><div><strong>必须覆盖</strong><ul>${(selected.themes || ["回应主问题", "理由", "例子"]).map((item) => `<li>${esc(item)}</li>`).join("")}<li>明确结论/个人态度</li></ul></div><div><strong>回答结构</strong><ol>${(enhancement?.structure || ["直接回答", "原因与具体例子", "让步或补充", "自然收束"]).map((item) => `<li>${esc(item)}</li>`).join("")}</ol></div><div><strong>自然替代表达</strong><p>${esc((enhancement?.alternatives || ["Desde mi experiencia…", "Lo que más destacaría es…", "Ahora bien…", "Dicho esto…"]).join(" / "))}</p></div></div></section>
          <section class="outline-grid"><label>关键词提纲<textarea rows="5" data-speaking-outline>${esc(saved.outline || enhancement?.keywords?.join("；") || "")}</textarea></label><label>手工转写稿<textarea rows="5" data-speaking-transcript>${esc(saved.transcript || "")}</textarea></label></section>
          <section class="dual-recording"><article><h3>第一次录音</h3><div data-recorder-one></div></article><article><h3>第二次重录</h3><div data-recorder-two></div></article></section>
          <section class="model-tabs"><details><summary>参考回答（AI 拟答）</summary><p>${esc(b2Model)}</p></details>${enhancement ? `<details><summary>C1 完整示范（【练习拟答】）</summary><p>${esc(enhancement.c1Model)}</p></details>` : `<details><summary>C1 提升路径（非完整范文）</summary><p>在原回答基础上增加具体例子、限制条件、对方立场和自然收束；</p></details>`}<details><summary>常见问题</summary><ul>${(enhancement?.commonErrors || ["只回答结论，没有展开例子", "连接词过度书面化", "为了背范文而忽略题目的具体限定"]).map((item) => `<li>${esc(item)}</li>`).join("")}</ul></details></section>
          <section class="self-assessment"><h3>自评（1—5）</h3><div class="assessment-grid">${SELF_DIMENSIONS.map((label) => `<label>${label}<input type="range" min="1" max="5" value="${saved.assessment?.[label] || 3}" data-assessment="${label}"><output>${saved.assessment?.[label] || 3}</output></label>`).join("")}</div><label>希望重点批改<textarea rows="3" data-speaking-focus>${esc(saved.focus || "请重点检查任务完成、语法准确度和表达自然度。")}</textarea></label><div class="inline-actions"><button data-save-speaking>保存本题复盘</button><button class="primary" data-copy-speaking-pack>复制到 Codex 批改包</button><button data-download-speaking-pack>下载批改包</button></div></section>
        </section></div>`);
      this.bindComplete("speaking", 60);
      this.bindSpeaking(items, selected); this.organizeStudio("speaking");
    }

    speakingList(items, selectedId, coreMap = new Map((this.advanced.speakingCore || []).map((item) => [item.id, item]))) { return items.map((item) => `<button data-speaking-id="${item.id}" class="${item.id === selectedId ? "active" : ""}"><strong>${esc(item.title)}</strong><span>Tarea ${item.tarea} · ${esc((item.themes || [])[0] || "综合")}${coreMap.has(item.id) ? " · B2/C1" : ""}</span></button>`).join(""); }

    speakingPack(selected) {
      const saved = read("speakingWorkbench", {})[selected.id] || {};
      return `# 西班牙语口语批改包\n\n## 题目\n${selected.prompt}\n\n## 任务\nTarea ${selected.tarea}；准备 ${selected.preparationSeconds || 0} 秒；作答 ${selected.responseSeconds || 0} 秒\n\n## 提纲\n${saved.outline || "【未填写】"}\n\n## 手工转写稿\n${saved.transcript || "【未填写；请不要伪造发音评分】"}\n\n## 自评\n${JSON.stringify(saved.assessment || {}, null, 2)}\n\n## 重点\n${saved.focus || "任务完成、语法、自然度"}\n\n## 批改要求\n保留原意；逐处说明语法问题；给出可说出口的自然替代；按 SIELE/CEFR 维度评价；不在未听录音时评判发音。`;
    }

    bindSpeaking(items, selected) {
      const bindList = () => this.app.querySelectorAll("[data-speaking-id]").forEach((button) => button.addEventListener("click", () => this.show("speaking", { id: button.dataset.speakingId })));
      bindList();
      const filter = () => { const q = normalize(this.app.querySelector("[data-speaking-search]").value); const tarea = this.app.querySelector("[data-speaking-tarea]").value; const rows = items.filter((item) => (tarea === "all" || String(item.tarea) === tarea) && normalize(`${item.title} ${item.prompt} ${(item.themes || []).join(" ")}`).includes(q)); this.app.querySelector("[data-speaking-list]").innerHTML = this.speakingList(rows, selected.id); bindList(); };
      this.app.querySelector("[data-speaking-search]").addEventListener("input", filter); this.app.querySelector("[data-speaking-tarea]").addEventListener("change", filter);
      this.bindCountdown("[data-speaking-prep]", "[data-speaking-timer]", selected.preparationSeconds || 60); this.app.querySelector("[data-speaking-answer]").addEventListener("click", () => this.startCountdown(this.app.querySelector("[data-speaking-timer]"), selected.responseSeconds || 120));
      if (window.SieleRecorder) { this.recorders = [new window.SieleRecorder(this.app.querySelector("[data-recorder-one]"), selected, 1), new window.SieleRecorder(this.app.querySelector("[data-recorder-two]"), selected, 2)]; }
      this.app.querySelectorAll("[data-assessment]").forEach((input) => input.addEventListener("input", () => { input.nextElementSibling.value = input.value; }));
      const save = () => { const all = read("speakingWorkbench", {}); const assessment = {}; this.app.querySelectorAll("[data-assessment]").forEach((input) => { assessment[input.dataset.assessment] = Number(input.value); }); all[selected.id] = { outline: this.app.querySelector("[data-speaking-outline]").value, transcript: this.app.querySelector("[data-speaking-transcript]").value, focus: this.app.querySelector("[data-speaking-focus]").value, assessment, updatedAt: new Date().toISOString() }; write("speakingWorkbench", all); return all[selected.id]; };
      this.app.querySelectorAll("[data-speaking-outline],[data-speaking-transcript],[data-speaking-focus],[data-assessment]").forEach(el=>el.addEventListener("input",save));
      this.app.querySelector("[data-save-speaking]").addEventListener("click", () => { save(); alert("本题复盘已保存到浏览器。"); });
      this.app.querySelector("[data-copy-speaking-pack]").addEventListener("click", async () => { save(); await copyText(this.speakingPack(selected)); alert("口语批改包已复制。"); });
      this.app.querySelector("[data-download-speaking-pack]").addEventListener("click", () => { save(); download(`${selected.id}_codex.md`, this.speakingPack(selected)); });
    }

    renderWriting() {
      const tasks = this.advanced.writing; const selected = tasks.find((item) => item.id === this.options.id) || tasks[0]; const drafts = read("writingDrafts", {}); const saved = drafts[selected.id] || {};
      this.shell(`
        <header class="module-head priority"><div><h1>${ReaderKit.icons["pen-line"]} 写作工作台</h1><p>50 道练习 · 20 道 B2 / C1 双范文</p></div><div><button data-complete-module="writing" class="primary">标记今日写作完成</button></div></header>
        <div class="workspace-grid writing-workspace"><aside class="workspace-sidebar"><label class="search-field">搜索<input type="search" data-writing-search></label><label>文体<select data-writing-genre><option value="all">全部</option>${[...new Set(tasks.map((item) => item.genre))].sort().map((genre) => `<option>${esc(genre)}</option>`).join("")}</select></label><div class="item-list compact" data-writing-list>${this.writingList(tasks, selected.id)}</div></aside>
        <section class="writing-pane"><header class="content-title"><div><span class="tag">${esc(selected.level)}</span><span class="tag">${esc(selected.genre)}</span><span class="tag">${esc(selected.wordRange)} 词</span><h2>${esc(selected.title)}</h2><p>对象：${esc(selected.audience)} · 目的：${esc(selected.purpose)}</p></div><div class="timer-box"><strong data-writing-timer aria-live="polite">${formatTime(selected.minutes * 60)}</strong><button data-writing-timer-toggle>开始计时</button></div></header>
          <section class="brief-grid"><article><h3>必须覆盖</h3><ul>${selected.requirements.map((item, index) => `<li><label><input type="checkbox" data-writing-requirement="${index}" ${saved.requirements?.includes(index) ? "checked" : ""}> ${esc(item)}</label></li>`).join("")}</ul></article><article><h3>审题提示</h3><ul>${selected.analysisHints.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></article><article><h3>段落结构</h3><ol>${selected.structure.map((item) => `<li>${esc(item)}</li>`).join("")}</ol></article></section>
          <section class="outline-grid"><label>写前提纲<textarea rows="5" data-writing-outline>${esc(saved.outline || "")}</textarea></label><div><h3>可用表达</h3><p>${selected.expressions.map(esc).join("<br>")}</p><h3>易错点</h3><p>${selected.commonErrors.map(esc).join(" / ")}</p></div></section>
          <section class="draft-grid"><article><div class="section-heading"><h3>一稿</h3><span><strong data-first-count>${wordCount(saved.first)}</strong> 词</span></div><textarea rows="18" data-first-draft placeholder="Escriba el primer borrador…">${esc(saved.first || "")}</textarea></article><article><div class="section-heading"><h3>二稿</h3><span><strong data-second-count>${wordCount(saved.second)}</strong> 词</span></div><textarea rows="18" data-second-draft placeholder="Revise después de comparar…">${esc(saved.second || "")}</textarea></article></section>
          <section class="rule-feedback"><div class="section-heading"><h3>本地规则提示</h3><button data-run-writing-check>运行检查</button></div><ul data-writing-feedback><li>规则只检查字数、段落、重复词、句长、标点和覆盖勾选，不冒充完整语法批改。</li></ul></section>
          <section class="self-assessment"><h3>修改清单与自评（1—5）</h3><div class="assessment-grid">${selected.rubric.map((label) => `<label>${esc(label)}<input type="range" min="1" max="5" value="${saved.assessment?.[label] || 3}" data-writing-assessment="${esc(label)}"><output>${saved.assessment?.[label] || 3}</output></label>`).join("")}</div><div class="review-checklist"><strong>二稿前逐项检查</strong>${selected.commonErrors.map((item, index) => `<label><input type="checkbox" data-writing-review-check="${index}" ${saved.reviewChecklist?.includes(index) ? "checked" : ""}> ${esc(item)}</label>`).join("")}</div><label>本题复盘<textarea rows="3" data-writing-review placeholder="记录本次最需要复习的错误…">${esc(saved.review || "")}</textarea></label></section>
          ${selected.b2Model ? `<section class="model-library"><details><summary>B2 参考范文（【练习拟答】）</summary><div class="model-text">${esc(selected.b2Model).replace(/\n/g, "<br>")}</div></details><details><summary>C1 参考范文（【练习拟答】）</summary><div class="model-text">${esc(selected.c1Model).replace(/\n/g, "<br>")}</div></details><details><summary>范文结构解析</summary><ul>${selected.modelAnalysis.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></details></section>` : `<p class="source-note">本题提供审题、结构与评分维度；双范文集中在前 20 道精练题。</p>`}
          <section class="writing-actions"><button data-save-writing>立即保存</button><button class="primary" data-copy-writing-pack>复制到 Codex 批改包</button><button data-download-writing-pack>下载批改包</button><span data-save-status role="status">自动保存已开启</span></section>
        </section></div>`);
      this.bindComplete("writing", 50);
      this.bindWriting(tasks, selected); this.organizeStudio("writing");
    }

    writingList(tasks, selectedId) { return tasks.map((item) => `<button data-writing-id="${item.id}" class="${item.id === selectedId ? "active" : ""}"><strong>${esc(item.title)}</strong><span>${esc(item.genre)} · ${esc(item.level)} ${item.b2Model ? "· 双范文" : ""}</span></button>`).join(""); }

    saveWriting(selected) {
      const all = read("writingDrafts", {}); const assessment = {}; this.app.querySelectorAll("[data-writing-assessment]").forEach((input) => { assessment[input.dataset.writingAssessment] = Number(input.value); }); all[selected.id] = { outline: this.app.querySelector("[data-writing-outline]").value, first: this.app.querySelector("[data-first-draft]").value, second: this.app.querySelector("[data-second-draft]").value, requirements: [...this.app.querySelectorAll("[data-writing-requirement]:checked")].map((input) => Number(input.dataset.writingRequirement)), assessment, reviewChecklist: [...this.app.querySelectorAll("[data-writing-review-check]:checked")].map((input) => Number(input.dataset.writingReviewCheck)), review: this.app.querySelector("[data-writing-review]").value, updatedAt: new Date().toISOString() }; write("writingDrafts", all); return all[selected.id];
    }

    writingPack(selected) {
      const saved = read("writingDrafts", {})[selected.id] || {};
      return `# 西班牙语写作批改包\n\n## 任务\n${selected.title}\n文体：${selected.genre}\n对象：${selected.audience}\n目的：${selected.purpose}\n字数：${selected.wordRange}\n\n## 必须覆盖\n${selected.requirements.map((item) => `- ${item}`).join("\n")}\n\n## 提纲\n${saved.outline || "【未填写】"}\n\n## 一稿\n${saved.first || "【未填写】"}\n\n## 二稿\n${saved.second || "【未填写】"}\n\n## 自评与复盘\n${JSON.stringify(saved.assessment || {}, null, 2)}\n${saved.review || "【未填写】"}\n\n## 批改要求\n保留原意；逐处指出语法问题并说明原因；给出自然表达；按 SIELE/CEFR 的任务完成、组织、词汇、语法与语域评价；生成修改稿；对比一稿和二稿；提取本次需复习的错误。`;
    }

    bindWriting(tasks, selected) {
      const bindList = () => this.app.querySelectorAll("[data-writing-id]").forEach((button) => button.addEventListener("click", () => this.show("writing", { id: button.dataset.writingId })));
      bindList();
      const filter = () => { const q = normalize(this.app.querySelector("[data-writing-search]").value); const genre = this.app.querySelector("[data-writing-genre]").value; const rows = tasks.filter((item) => (genre === "all" || item.genre === genre) && normalize(`${item.title} ${item.genre} ${item.theme}`).includes(q)); this.app.querySelector("[data-writing-list]").innerHTML = this.writingList(rows, selected.id); bindList(); };
      this.app.querySelector("[data-writing-search]").addEventListener("input", filter); this.app.querySelector("[data-writing-genre]").addEventListener("change", filter);
      const autosave = () => { this.saveWriting(selected); this.app.querySelector("[data-first-count]").textContent = wordCount(this.app.querySelector("[data-first-draft]").value); this.app.querySelector("[data-second-count]").textContent = wordCount(this.app.querySelector("[data-second-draft]").value); this.app.querySelector("[data-save-status]").textContent = `已保存 ${new Date().toLocaleTimeString()}`; };
      this.app.querySelectorAll("[data-writing-outline], [data-first-draft], [data-second-draft], [data-writing-review], [data-writing-requirement], [data-writing-review-check]").forEach((area) => area.addEventListener("input", autosave));
      this.app.querySelectorAll("[data-writing-assessment]").forEach((input) => input.addEventListener("input", () => { input.nextElementSibling.value = input.value; autosave(); }));
      this.app.querySelector("[data-save-writing]").addEventListener("click", autosave);
      this.app.querySelector("[data-run-writing-check]").addEventListener("click", () => this.runWritingCheck(selected));
      this.app.querySelector("[data-copy-writing-pack]").addEventListener("click", async () => { autosave(); await copyText(this.writingPack(selected)); alert("写作批改包已复制。"); });
      this.app.querySelector("[data-download-writing-pack]").addEventListener("click", () => { autosave(); download(`${selected.id}_codex.md`, this.writingPack(selected)); });
      this.bindCountdown("[data-writing-timer-toggle]", "[data-writing-timer]", selected.minutes * 60);
    }

    runWritingCheck(selected) {
      const text = this.app.querySelector("[data-first-draft]").value.trim(); const count = wordCount(text); const [min, max] = selected.wordRange.split("-").map(Number); const paragraphs = text.split(/\n\s*\n/).filter(Boolean); const sentences = text.split(/[.!?]+/).map((item) => wordCount(item)).filter(Boolean); const long = sentences.filter((n) => n > 40).length; const short = sentences.filter((n) => n < 5).length;
      const words = normalize(text).split(" ").filter((word) => word.length > 5); const freq = {}; words.forEach((word) => { freq[word] = (freq[word] || 0) + 1; }); const repeated = Object.entries(freq).filter(([, value]) => value >= 5).sort((a, b) => b[1] - a[1]).slice(0, 6);
      const checked = [...this.app.querySelectorAll("[data-writing-requirement]")].filter((item) => item.checked).length;
      const notes = [count < min ? `字数 ${count}，低于建议下限 ${min}。` : count > max ? `字数 ${count}，高于建议上限 ${max}。` : `字数 ${count}，在建议范围内。`, `段落 ${paragraphs.length}；40 词以上长句 ${long}；5 词以下短句 ${short}。`, `已勾选覆盖点 ${checked}/${selected.requirements.length}（需人工核对正文是否真正完成）。`, repeated.length ? `疑似高频重复词：${repeated.map(([word, n]) => `${word}(${n})`).join("、")}。` : "未发现明显高频重复词。", /\s[,.;:!?]/.test(text) ? "标点前可能有多余空格。" : "未发现标点前多余空格。", "重音符号、大小写和语法需结合上下文人工/Codex 复核。"];
      this.app.querySelector("[data-writing-feedback]").innerHTML = notes.map((note) => `<li>${esc(note)}</li>`).join("");
      if (count < min || count > max || checked < selected.requirements.length || long || repeated.length || /\s[,.;:!?]/.test(text)) this.logError("writing", selected.id, notes.slice(0, 3).join(" "));
    }

    renderMaterials() {
      const files=[
        ["使用说明","README.md","本地启动与备份"],
        ["SIELE","https://siele.org/","考试官网 · 联网"],
        ["Instituto Cervantes","https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/indice.htm","课程大纲 · 联网"],
        ["Diccionario de la lengua española","https://dle.rae.es/","西语词典 · 联网"]
      ];
      this.shell(`<section class="shelf"><header class="module-head"><div><h1>${ReaderKit.icons.library} 学习资料</h1><p>使用说明、参考网站与学习记录</p></div><button class="primary" data-open-exams>进入题库</button></header>
      <section class="material-grid shelf-links">${files.map(([title,url,label])=>`<a href="${url}" target="_blank" rel="noopener">${ReaderKit.icons[url.endsWith("/")?"folder-open":"notebook-text"]}<div><strong>${title}</strong><small>${label}</small></div>${ReaderKit.icons["external-link"]}</a>`).join("")}</section>
        <section class="records-panel"><h2>学习记录导出/恢复</h2><p>JSON 包含本项目的 localStorage 记录；不包含录音 Blob、API Key 或密码。</p><div class="inline-actions"><button data-export-records>导出 JSON</button><label class="file-button">从 JSON 恢复<input type="file" accept="application/json" data-import-records></label><button class="danger" data-clear-records>清空学习记录</button></div><pre data-record-status role="status"></pre></section>
        </section>`);
      this.app.querySelector("[data-open-exams]").onclick=()=>this.show("exams");
      this.bindRecords();centroRescue.mount();
    }

    exportRecords() {
      const values = {};
      for (let i = 0; i < localStorage.length; i += 1) {
        const key = localStorage.key(i);
        if (key.startsWith(ADV_PREFIX) || key.startsWith("sieleMockB2:")) values[key] = localStorage.getItem(key);
      }
      return { schema: "spanish-advanced-training-backup-v1", exportedAt: new Date().toISOString(), values };
    }

    bindRecords() {
      const status = this.app.querySelector("[data-record-status]");
      this.app.querySelector("[data-export-records]").addEventListener("click", () => { const data = this.exportRecords(); download(`spanish_training_backup_${today()}.json`, JSON.stringify(data, null, 2), "application/json;charset=utf-8"); status.textContent = `已导出 ${Object.keys(data.values).length} 个本地记录项。`; });
      this.app.querySelector("[data-import-records]").addEventListener("change", async (event) => { const file = event.target.files[0]; if (!file) return; try { const data = JSON.parse(await file.text()); if (data.schema !== "spanish-advanced-training-backup-v1" || !data.values || typeof data.values !== "object") throw new Error("备份格式不匹配"); if(!workshop.preview(data.values))return; workshop.restore(data.values); status.textContent = "恢复完成，刷新页面后生效。"; } catch (error) { status.textContent = `恢复失败：${error.message}`; } });
      this.app.querySelector("[data-clear-records]").addEventListener("click", () => { if (!confirm("第一次确认：清空本项目全部学习记录？建议先导出 JSON。")) return; if (!confirm("第二次确认：清空后无法从浏览器恢复，是否继续？")) return; const keys = []; for (let i = 0; i < localStorage.length; i += 1) { const key = localStorage.key(i); if (key.startsWith(ADV_PREFIX) || key.startsWith("sieleMockB2:")) keys.push(key); } keys.forEach((key) => localStorage.removeItem(key)); status.textContent = `已清空 ${keys.length} 个记录项。`; });
    }

    bindComplete(module, minutes) {
      this.app.querySelector(`[data-complete-module="${module}"]`)?.addEventListener("click", () => { const planned = this.planFor().find((item) => item.module === module)?.minutes || minutes; this.setCompleted(module==="vocabulary"?"lexicon":module, planned); alert(`已标记今日${PLAN_LABELS[module]}完成。`); });
    }

    bindCountdown(buttonSelector, displaySelector, seconds) {
      this.app.querySelector(buttonSelector)?.addEventListener("click", () => this.startCountdown(this.app.querySelector(displaySelector), seconds));
    }

    startCountdown(display, seconds) {
      clearInterval(this.timer); let left = Number(seconds) || 0; display.textContent = formatTime(left);
      this.timer = setInterval(() => { left -= 1; display.textContent = formatTime(left); if (left <= 0) { clearInterval(this.timer); this.timer = null; display.textContent = "时间到"; } }, 1000);
    }
  }

  window.SpanishAdvancedTrainingCenter = TrainingCenter;
})();
