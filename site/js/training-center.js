(function () {
  const ADV_PREFIX = "spanishAdvanced:";
  const MODULES = [
    ["home", "今日计划"], ["reading", "长篇阅读"], ["listening", "听力"],
    ["lexicon", "词汇库"], ["vocabulary", "复习词卡"], ["speaking", "口语"], ["writing", "写作"], ["materials", "资料/题库"],
  ];
  const SELF_DIMENSIONS = ["任务完成", "信息完整", "结构清楚", "流利度", "词汇范围", "语法准确", "发音清晰", "连接表达", "停顿控制", "自然度"];
  const PLAN_LABELS = { reading: "阅读", listening: "听力", lexicon: "词汇库", vocabulary: "词汇", speaking: "口语", writing: "写作" };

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
    return new Date().toISOString().slice(0, 10);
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
      document.documentElement.dataset.theme = settings.theme;
      document.documentElement.style.setProperty("--study-scale", settings.fontScale || 1);
      window.SpanishTrainingCenter = this;
      this.show("home");
    }

    destroyPage() {
      clearInterval(this.timer);
      this.timer = null;
      if (this.listeningAudio) {
        this.listeningAudio.pause();
        this.listeningAudio = null;
      }
      this.recorders.forEach(r=>r.stop());
      this.recorders = [];
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    }

    show(page, options = {}) {
      this.destroyPage();
      this.page = page;
      this.options = options;
      if (!["home", "materials"].includes(page)) write("lastActivity", { page, options, at: new Date().toISOString() });
      const renderer = {
        home: () => this.renderHome(), reading: () => this.renderReading(), listening: () => this.renderListening(),
        vocabulary: () => this.renderVocabulary(), speaking: () => this.renderSpeaking(), writing: () => this.renderWriting(),
        lexicon: () => this.renderLexicon(), materials: () => this.renderMaterials(),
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
              <span class="system-mark">B2 → C1/C2</span><strong>西班牙语高阶训练中心</strong>
            </button>
            <nav class="training-nav" aria-label="主导航">
              ${MODULES.map(([id, label]) => `<button type="button" data-route="${id}" ${id === this.page ? 'aria-current="page" class="active"' : ""}>${label}</button>`).join("")}
            </nav>
            <div class="display-tools">
              <button type="button" data-font="down" title="缩小字号">A−</button>
              <button type="button" data-font="up" title="放大字号">A+</button>
              <button type="button" data-theme aria-label="切换深浅模式">${settings.theme === "dark" ? "浅色" : "深色"}</button>
            </div>
          </header>
          <main id="training-main" class="training-main" tabindex="-1">${content}</main>
          <footer class="training-footer">学习记录仅保存在当前浏览器。清理缓存前请导出 JSON；录音不会上传。</footer>
        </div>`;
      this.bindShell();
      requestAnimationFrame(() => this.app.querySelector("#training-main")?.focus({ preventScroll: true }));
    }

    bindShell() {
      this.app.querySelectorAll("[data-route]").forEach((button) => button.addEventListener("click", () => this.show(button.dataset.route)));
      this.app.querySelector("[data-theme]")?.addEventListener("click", () => {
        const settings = read("settings", { theme: "light", fontScale: 1, level: "C1" });
        settings.theme = settings.theme === "dark" ? "light" : "dark";
        write("settings", settings);
        document.documentElement.dataset.theme = settings.theme;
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

    renderHome() {
      const mode = read("planMode", "3h");
      const plan = this.planFor(mode);
      const done = this.completedToday();
      const completedMinutes = plan.reduce((sum, item) => sum + (done[item.module]?.completed ? item.minutes : 0), 0);
      const total = plan.reduce((sum, item) => sum + item.minutes, 0);
      const q = this.advanced.quality;
      const recentErrors = read("recentErrors", []).slice(0, 3);
      const lastActivity = read("lastActivity", null);
      const weeklyGoal = Number(read("weeklyGoal", 900)) || 900;
      const weeklyMinutes = this.weeklyMinutes();
      this.shell(`
        <section class="dashboard-head">
          <div>
            <p class="eyebrow">HOY · ${today()}</p>
            <h1>今天学什么</h1>
            <p>口语和写作是主训模块；页面评分只是练习反馈，不是正式 CEFR 认证。</p>
          </div>
          <div class="plan-switch" role="group" aria-label="每日计划">
            <button type="button" data-plan="3h" class="${mode === "3h" ? "active" : ""}">3 小时核心</button>
            <button type="button" data-plan="5h" class="${mode === "5h" ? "active" : ""}">5 小时强化</button>
            <button type="button" data-plan="custom" class="${mode === "custom" ? "active" : ""}">自定义</button>
            <input type="number" min="60" max="480" step="15" value="${read("customMinutes", 180)}" data-custom-minutes aria-label="自定义每日分钟数">
            <button type="button" data-apply-custom>应用</button>
          </div>
        </section>
        <section class="progress-overview" aria-label="今日进度">
          <div><strong>${completedMinutes}</strong><span>已完成分钟</span></div>
          <div><strong>${Math.max(0, total - completedMinutes)}</strong><span>剩余分钟</span></div>
          <div><strong>${this.streak()}</strong><span>连续学习天</span></div>
          <div><strong>${Object.keys(done).length}/5</strong><span>模块完成</span></div>
        </section>
        <section class="daily-grid">
          ${plan.map((item) => `<article class="daily-task ${done[item.module]?.completed ? "done" : ""}">
            <div><span class="task-index">${String(plan.indexOf(item) + 1).padStart(2, "0")}</span><h2>${PLAN_LABELS[item.module]}</h2></div>
            <p>${this.planDescription(item.module)}</p>
            <footer><strong>${item.minutes} 分钟</strong><button type="button" class="${["speaking", "writing"].includes(item.module) ? "primary" : ""}" data-start-today="${item.module}">${done[item.module]?.completed ? "继续训练" : "开始"}</button></footer>
          </article>`).join("")}
        </section>
        <section class="priority-panel">
          <div><p class="eyebrow">PRIORIDAD</p><h2>口语 + 写作</h2><p>${this.examData.speaking_study?.items?.length || 0} 道口语题与 ${q.writingCount} 道高阶写作题，包含双录音、双稿、自评和 Codex 批改包。</p></div>
          <div class="priority-actions"><button class="primary" data-start-today="speaking">进入口语工作台</button><button class="secondary" data-start-today="writing">进入写作工作台</button></div>
        </section>
        <section class="library-summary">
          <h2>当前内容</h2>
          <div class="summary-row"><span>${q.readingCount} 篇长文 / 平均 ${q.averageReadingWords} 词</span><span>${this.examData.listening?.tasks?.length || 0} 组听力</span><span>${window.SPANISH_LEXICON.length} 词条 · ${q.vocabularyCount} 张复习词卡</span><span>写作 ${q.writingWithDualModels} 道双示范</span></div>
        </section>
        <section class="material-grid home-insights">
          <article><h2>继续学习</h2>${lastActivity ? `<p>上次：${esc(PLAN_LABELS[lastActivity.page] || lastActivity.page)} · ${esc(String(lastActivity.at).slice(0, 16).replace("T", " "))}</p><button data-continue-last>一键继续</button>` : "<p>完成一次模块训练后，这里会保存入口。</p>"}</article>
          <article><h2>最近错误</h2>${recentErrors.length ? `<ul>${recentErrors.map((item) => `<li>${esc(PLAN_LABELS[item.module] || item.module)}：${esc(item.summary)}</li>`).join("")}</ul>` : "<p>尚无自动记录；低听写覆盖、拼写错误和写作规则问题会出现在这里。</p>"}</article>
          <article><h2>本周目标</h2><p><strong>${weeklyMinutes}</strong> / ${weeklyGoal} 分钟</p><label>目标分钟<input type="number" min="60" max="3000" step="30" value="${weeklyGoal}" data-weekly-goal></label><button data-save-weekly-goal>保存目标</button></article>
        </section>
        ${read("diagnosisDone", false) ? "" : this.diagnosisPanel()}
      `);
      this.app.querySelectorAll("[data-plan]").forEach((button) => button.addEventListener("click", () => { write("planMode", button.dataset.plan); this.show("home"); }));
      this.app.querySelector("[data-apply-custom]").addEventListener("click", () => { const minutes = Math.min(480, Math.max(60, Number(this.app.querySelector("[data-custom-minutes]").value) || 180)); write("customMinutes", minutes); write("planMode", "custom"); this.show("home"); });
      this.app.querySelectorAll("[data-start-today]").forEach((button) => button.addEventListener("click", () => this.show(button.dataset.startToday)));
      this.app.querySelector("[data-continue-last]")?.addEventListener("click", () => this.show(lastActivity.page, lastActivity.options || {}));
      this.app.querySelector("[data-save-weekly-goal]").addEventListener("click", () => { write("weeklyGoal", Math.min(3000, Math.max(60, Number(this.app.querySelector("[data-weekly-goal]").value) || 900))); this.show("home"); });
      this.bindDiagnosis();
    }

    planDescription(module) {
      return {
        reading: "完整长文、证据定位和口头复述。", listening: "先盲听，再听写、逐句重听和对照文字稿。",
        vocabulary: "优先复习到期卡片，再学新词和搭配。", speaking: "限时构思、第一次录音、自评、重录与批改包。",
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

    renderReading() {
      const units = this.advanced.reading;
      const selected = units.find((item) => item.id === this.options.id) || units[0];
      const progress = read("readingProgress", {});
      const answersVisible = !!this.options.answers;
      this.shell(`
        <header class="module-head"><div><p class="eyebrow">LECTURA LARGA</p><h1>长篇阅读</h1><p>20 个完整单元；答案与证据在提交/显示后出现。</p></div><button data-complete-module="reading">标记今日阅读完成</button></header>
        <div class="workspace-grid reading-workspace">
          <aside class="workspace-sidebar">
            <label class="search-field">搜索<input type="search" data-reading-search placeholder="标题、主题、等级"></label>
            <div class="item-list" data-reading-list>${this.readingList(units, selected.id, progress)}</div>
          </aside>
          <article class="reading-pane">
            <header class="content-title"><div><span class="tag">${esc(selected.level)}</span><span class="tag">${selected.wordCount} palabras</span><span class="tag">${selected.readingMinutes} min</span><h2>${esc(selected.title)}</h2><p>${esc(selected.theme)} · ${esc(selected.sourceType)}</p></div><div class="timer-box"><strong data-reading-timer aria-live="polite">${formatTime(selected.readingMinutes * 60)}</strong><button data-reading-timer-toggle>开始限时</button></div></header>
            <section class="reading-tools"><button data-reading-mode="focus">阅读聚焦</button><button data-reading-favorite="${selected.id}">${progress[selected.id]?.favorite ? "取消收藏" : "收藏"}</button><button data-add-word>标记选中生词</button></section>
            <div class="source-note"><strong>来源：</strong>${esc(selected.source)}<br>${esc(selected.sourceNote)}</div>
            <section class="long-text" data-long-text>${esc(selected.text).split(/\n\n+/).map((paragraph) => `<p>${esc(paragraph)}</p>`).join("")}</section>
            <section class="reading-summary"><h3>内容复述</h3><p>${esc(selected.summary)}</p><p><strong>口语延伸：</strong>${esc(selected.oralTask)}</p><p><strong>写作延伸：</strong>${esc(selected.writingTask)}</p></section>
            <section class="reading-questions"><h3>理解与证据</h3>${selected.questions.map((q, index) => `<article class="question-block"><span class="tag">${esc(q.type)}</span><p><strong>${index + 1}. ${esc(q.prompt)}</strong></p><textarea rows="3" data-reading-answer="${index}" placeholder="Responda en español…">${esc(progress[selected.id]?.answers?.[index] || "")}</textarea>${answersVisible ? `<div class="answer-evidence"><p><strong>【练习拟答】</strong> ${esc(q.answer)}</p><p><strong>证据：</strong>${esc(q.evidence)}</p></div>` : ""}</article>`).join("")}
              <button class="primary" data-show-reading-answers>${answersVisible ? "已显示答案与证据" : "提交并显示答案/证据"}</button>
            </section>
            <section class="syntax-panel"><h3>句法分析</h3><ul>${selected.syntax.map((item) => `<li>${esc(item)}</li>`).join("")}</ul></section>
          </article>
        </div>`);
      this.bindComplete("reading", 30);
      this.app.querySelectorAll("[data-reading-id]").forEach((button) => button.addEventListener("click", () => this.show("reading", { id: button.dataset.readingId })));
      this.app.querySelector("[data-reading-search]")?.addEventListener("input", (event) => {
        const query = normalize(event.target.value);
        const filtered = units.filter((item) => normalize(`${item.title} ${item.theme} ${item.level}`).includes(query));
        this.app.querySelector("[data-reading-list]").innerHTML = this.readingList(filtered, selected.id, progress);
        this.app.querySelectorAll("[data-reading-id]").forEach((button) => button.addEventListener("click", () => this.show("reading", { id: button.dataset.readingId })));
      });
      this.bindReading(selected, progress, answersVisible);
    }

    readingList(units, selectedId, progress) {
      return units.map((item) => `<button type="button" data-reading-id="${item.id}" class="${item.id === selectedId ? "active" : ""}"><strong>${esc(item.title)}</strong><span>${esc(item.level)} · ${item.wordCount} 词 ${progress[item.id]?.favorite ? "★" : ""}</span></button>`).join("") || "<p>无匹配文章。</p>";
    }

    bindReading(selected, progress, answersVisible) {
      const saveAnswers = () => {
        const next = read("readingProgress", {});
        next[selected.id] = next[selected.id] || {};
        next[selected.id].answers = {};
        this.app.querySelectorAll("[data-reading-answer]").forEach((area) => { next[selected.id].answers[area.dataset.readingAnswer] = area.value; });
        next[selected.id].updatedAt = new Date().toISOString();
        write("readingProgress", next);
      };
      this.app.querySelectorAll("[data-reading-answer]").forEach((area) => area.addEventListener("input", saveAnswers));
      this.app.querySelector("[data-show-reading-answers]")?.addEventListener("click", () => { saveAnswers(); this.show("reading", { id: selected.id, answers: true }); });
      this.app.querySelector("[data-reading-favorite]")?.addEventListener("click", () => {
        const next = read("readingProgress", {}); next[selected.id] = next[selected.id] || {}; next[selected.id].favorite = !next[selected.id].favorite; write("readingProgress", next); this.show("reading", { id: selected.id, answers: answersVisible });
      });
      this.app.querySelector("[data-reading-mode]")?.addEventListener("click", () => document.body.classList.toggle("reading-focus"));
      this.app.querySelector("[data-add-word]")?.addEventListener("click", () => {
        const selection = window.getSelection().toString().trim();
        if (!selection || selection.length > 80) return alert("请先在正文中选中一个词或短语。");
        const custom = read("customWords", []); if (!custom.some((item) => normalize(item.term) === normalize(selection))) custom.push({ term: selection, source: selected.title, addedAt: new Date().toISOString() }); write("customWords", custom); alert(`已标记：${selection}`);
      });
      this.bindCountdown("[data-reading-timer-toggle]", "[data-reading-timer]", selected.readingMinutes * 60);
    }

    renderListening() {
      const tasks = this.examData.listening?.tasks || [];
      const selected = tasks.find((item) => item.id === this.options.id) || tasks[0];
      const audioItem = selected?.audioItems?.[0] || {};
      const transcript = audioItem.transcript || audioItem.ttsText || "";
      const transcriptVisible = !!this.options.transcript;
      const speed = read("listeningRate", 0.9);
      this.shell(`
        <header class="module-head"><div><p class="eyebrow">ESCUCHA ACTIVA</p><h1>听力工作台</h1><p>盲听 → 听写 → 逐句重听 → 文字稿核对 → 复述。</p></div><button data-complete-module="listening">标记今日听力完成</button></header>
        <div class="workspace-grid listening-workspace">
          <aside class="workspace-sidebar"><label class="search-field">搜索<input type="search" data-listening-search></label><div class="item-list compact" data-listening-list>${this.listeningList(tasks, selected.id)}</div></aside>
          <section class="listening-pane">
            <header class="content-title"><div><span class="tag">${esc(selected.level)}</span><span class="tag">${esc("本机西语朗读")}</span><h2>${esc(selected.title)}</h2><p>${esc(selected.instructions)}</p></div></header>
            <div class="audio-lab">
              <div class="loop-controls">
                <button data-say="play" class="primary">播放</button><button data-say="stop">停止</button>
                <button data-say="prev">上一句</button><button data-say="repeat">重听本句</button>
                <button data-say="next">下一句</button>
                <label><input type="checkbox" data-single>逐句暂停</label>
              </div>
              <div class="speed-controls">${[0.75,0.85,0.9,1,1.1,1.25].map(r=>`<button data-rate="${r}" aria-pressed="${r===speed}" class="${r===speed?'active':''}">${r}×</button>`).join("")}</div>
              <p role="status" data-current></p>
              <p class="meta">使用系统已安装的西语语音。可在系统设置中下载西班牙语朗读声音。</p>
            </div>
            <section class="dictation-panel"><h3>听写</h3><textarea rows="9" data-dictation aria-label="本题听写输入" placeholder="第一次不看文字稿…">${esc(read("dictations", {})[selected.id] || "")}</textarea><div class="inline-actions"><button data-compare-transcript>对照文字稿</button><button data-clear-dictation>清空本题听写</button><span data-dictation-score role="status"></span></div></section>
            <section class="transcript-panel"><div class="section-heading"><h3>文字稿（首次默认隐藏）</h3><button data-toggle-transcript>${transcriptVisible ? "隐藏" : "显示"}</button></div>${transcriptVisible ? `<label>高亮关键词<input data-transcript-keyword placeholder="p. ej. trabajo"></label><div class="transcript-text" data-transcript-text>${esc(transcript).replace(/\n/g, "<br>")}</div><p><strong>跟读：</strong>选择 2—3 句，暂停后模仿重音与连读。</p><p><strong>听后复述：</strong>不看原文，用 60—90 秒说出人物、变化、原因与结果。</p>` : "<p class='hidden-transcript'>完成至少一轮盲听和听写后再显示。</p>"}</section>
          </section>
        </div>`);
      this.bindComplete("listening", 20);
      this.bindListening(tasks, selected, audioItem, transcript, transcriptVisible, speed);
    }

    listeningList(tasks, selectedId) {
      return tasks.map((item) => `<button data-listening-id="${item.id}" class="${item.id === selectedId ? "active" : ""}"><strong>${esc(item.title)}</strong><span>Tarea ${item.taskNumber} · ${item.audioItems?.[0]?.cues?.length ? "西语合成" : "西语朗读"}</span></button>`).join("");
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
      this.app.querySelector("[data-toggle-transcript]")?.addEventListener("click", () => this.show("listening", { id: selected.id, transcript: !transcriptVisible }));
      this.app.querySelector("[data-compare-transcript]")?.addEventListener("click", () => {
        const source = new Set(normalize(transcript.replace(/^(Laura|Diego|Persona [1-4]|Ana|Periodista): /gm, "")).split(" ").filter(Boolean)); const attempt = normalize(dictation.value).split(" ").filter(Boolean); const matches = attempt.filter((word) => source.has(word)).length;
        const score = attempt.length ? Math.round(matches / Math.max(source.size, attempt.length) * 100) : 0;
        this.app.querySelector("[data-dictation-score]").textContent = attempt.length ? `词形覆盖粗略值 ${score}%（只是本地字符匹配，非语义评分）` : "请先听写。";
        if (attempt.length && score < 60) this.logError("listening", selected.id, `听写词形覆盖粗略值 ${score}%`);
      });
      this.app.querySelector("[data-clear-dictation]")?.addEventListener("click", () => { if (confirm("清空本题听写？")) { const all = read("dictations", {}); delete all[selected.id]; write("dictations", all); this.show("listening", { id: selected.id, transcript: transcriptVisible }); } });
      this.app.querySelector("[data-transcript-keyword]")?.addEventListener("input", (event) => {
        const node = this.app.querySelector("[data-transcript-text]"); const query = event.target.value.trim();
        node.innerHTML = query ? esc(transcript).replace(new RegExp(`(${query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi"), "<mark>$1</mark>").replace(/\n/g, "<br>") : esc(transcript).replace(/\n/g, "<br>");
      });
      this.bindTtsLab(transcript,speed);
    }

    bindTtsLab(text,rate) {
      const synth=window.speechSynthesis;
      const get=sel=>this.app.querySelector(sel);
      const status=get("[data-current]");
      const play=get('[data-say="play"]');
      const single=get("[data-single]");
      const lines=[];
      for (const line of text.split("\n")) {
        const m=line.match(/^(Laura|Diego|Persona [1-4]|Ana|Periodista): (.+)$/);
        const speaker={"Laura":0,"Ana":0,"Diego":1,"Periodista":1,"Persona 1":0,"Persona 2":1,"Persona 3":2,"Persona 4":3}[m?.[1]] || 0;
        for(const sentence of (m?m[2]:line).split(/(?<=[.?!])\s+/)) {
          if(sentence.trim()) lines.push({sentence,speaker});
        }
      }
      let i=0, seq=0, running=false, ended=false;
      const paint=()=>{
        status.textContent=`第 ${i+1} / ${lines.length} 句`;
        play.textContent=running?"暂停":ended?"重新播放":"播放";
        get('[data-say="prev"]').disabled=i===0;
        get('[data-say="next"]').disabled=i===lines.length-1;
      };
      function stop(){
        seq++;
        running=false;
        synth?.cancel();
        paint();
      }
      function speak(n){
        stop();
        const voices=synth?.getVoices().filter(v=>v.localService && /^es[-_]/i.test(v.lang))||[];
        if(!voices.length){status.textContent="没有可用的本机西语声音。请安装后重新打开页面，或等语音列表加载后再试。";return;}
        i=Math.max(0,Math.min(n,lines.length-1));
        const item=lines[i], token=seq;
        const u=new SpeechSynthesisUtterance(item.sentence);
        u.voice=voices[item.speaker%voices.length];u.lang=u.voice.lang;u.rate=rate;
        running=true;ended=false;paint();
        u.onend=()=>{
          if(token!==seq||!status.isConnected)return;
          ended=true;running=false;paint();
          if(i+1<lines.length){
            play.textContent="播放下一句";
            if(!single.checked)setTimeout(()=>{if(token===seq&&status.isConnected&&!single.checked)speak(i+1)},400);
          }
        };
        u.onerror=()=>{if(token===seq&&status.isConnected){running=false;paint();status.textContent="朗读失败，请检查系统西语语音。"}};
        synth.speak(u);
      }
      const actions={play:()=>running?stop():speak(ended?(i+1)%lines.length:i),stop:()=>{i=0;ended=false;stop()},prev:()=>speak(i-1),next:()=>speak(i+1),repeat:()=>speak(i)};
      this.app.querySelectorAll("[data-say]").forEach(b=>b.onclick=actions[b.dataset.say]);
      this.app.querySelectorAll("[data-rate]").forEach(b=>b.onclick=()=>{
        rate=Number(b.dataset.rate);write("listeningRate",rate);
        this.app.querySelectorAll("[data-rate]").forEach(x=>{x.classList.toggle("active",x===b);x.setAttribute("aria-pressed",x===b)});
        if(running)speak(i);
      });
      synth?.getVoices();
      paint();
    }

    vocabState() { return read("vocabularyState", {}); }

    isDue(item, state) {
      const record = state[item.id];
      return !record || !record.nextReview || record.nextReview <= today();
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
          <small>释义参考中文维基词典贡献者（Kaikki.org，CC BY-SA 4.0），已筛选、简化和修订。详见 README。</small>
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
          if (stars.has(d.word)) stars.delete(d.word); else stars.add(d.word);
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

    renderVocabulary() {
      const custom = read("customWords", []).map((item, index) => ({ id: `custom_${index}`, term: item.term, pos: "", zh: "待补充", definition: "用阅读上下文补充定义。", collocations: [], synonyms: [], antonyms: [], sourceExample: item.source, ownExample: "", source: "阅读中手动标记", level: "待判定", theme: "自定义" }));
      const words = [...this.advanced.vocabulary, ...custom]; const state = this.vocabState();
      const due = words.filter((item) => this.isDue(item, state)); const selected = words.find((item) => item.id === this.options.id) || due[0] || words[0]; const flipped = !!this.options.flipped;
      this.shell(`
        <header class="module-head"><div><p class="eyebrow">REPETICIÓN ESPACIADA</p><h1>词汇记忆</h1><p>不会 1 天、模糊 3 天、熟悉 7 天、掌握 21 天；回答会更新下次复习日期。</p></div><button data-complete-module="vocabulary">标记今日词汇完成</button></header>
        <section class="vocab-stats"><span>总词条 <strong>${words.length}</strong></span><span>今日到期 <strong>${due.length}</strong></span><span>困难词 <strong>${Object.values(state).filter((item) => item.rating === "again").length}</strong></span><span>收藏 <strong>${Object.values(state).filter((item) => item.favorite).length}</strong></span></section>
        <div class="workspace-grid vocab-workspace"><aside class="workspace-sidebar"><label class="search-field">搜索<input type="search" data-vocab-search></label><label>筛选<select data-vocab-filter><option value="due">今日到期</option><option value="all">全部</option><option value="hard">困难</option><option value="favorite">收藏</option></select></label><div class="item-list compact" data-vocab-list>${this.vocabList(due, selected.id)}</div></aside>
        <section class="vocab-main"><button class="flashcard ${flipped ? "flipped" : ""}" data-flip-card aria-label="翻转词卡"><div class="flash-front"><span>${esc(selected.level)} · ${esc(selected.pos)}</span><strong>${esc(selected.term)}</strong><small>点击查看释义</small></div><div class="flash-back"><strong>${esc(selected.zh)}</strong><p>${esc(selected.definition)}</p><p>${esc((selected.collocations || []).join(" / "))}</p></div></button>
          <div class="recall-panel"><label>拼写回忆<input data-spelling placeholder="输入词或表达"></label><button data-check-spelling>检查</button><span data-spelling-result></span></div>
          <article class="vocab-detail"><h2>迁移练习</h2><dl><dt>西语定义</dt><dd>${esc(selected.definition)}</dd><dt>搭配</dt><dd>${esc((selected.collocations || []).join(" / ") || "—")}</dd><dt>近义/反义</dt><dd>${esc([...(selected.synonyms || []), ...(selected.antonyms || [])].join(" / ") || "—")}</dd><dt>原文例句</dt><dd>${esc(selected.sourceExample)}</dd><dt>自建例句</dt><dd><textarea rows="3" data-own-example placeholder="Escriba una frase propia…">${esc(state[selected.id]?.ownExample || selected.ownExample || "")}</textarea></dd><dt>来源</dt><dd>${esc(selected.source)}</dd></dl></article>
          <div class="rating-row" role="group" aria-label="词汇掌握度"><button data-vocab-rate="again">不会 · 1天</button><button data-vocab-rate="hard">模糊 · 3天</button><button data-vocab-rate="good">熟悉 · 7天</button><button data-vocab-rate="easy" class="primary">掌握 · 21天</button><button data-vocab-favorite>${state[selected.id]?.favorite ? "★ 已收藏" : "☆ 收藏"}</button></div>
        </section></div>`);
      this.bindComplete("vocabulary", 20);
      this.bindVocabulary(words, selected, state);
    }

    vocabList(words, selectedId) { return words.slice(0, 160).map((item) => `<button data-vocab-id="${item.id}" class="${item.id === selectedId ? "active" : ""}"><strong>${esc(item.term)}</strong><span>${esc(item.level)} · ${esc(item.theme)}</span></button>`).join("") || "<p>今日没有到期卡片。可切换到“全部”继续学习。</p>"; }

    bindVocabulary(words, selected, state) {
      const bindList = () => this.app.querySelectorAll("[data-vocab-id]").forEach((button) => button.addEventListener("click", () => this.show("vocabulary", { id: button.dataset.vocabId })));
      bindList();
      const filterRows = () => {
        const query = normalize(this.app.querySelector("[data-vocab-search]").value); const filter = this.app.querySelector("[data-vocab-filter]").value; const nextState = this.vocabState();
        const rows = words.filter((item) => normalize(`${item.term} ${item.zh} ${item.theme}`).includes(query)).filter((item) => filter === "all" || (filter === "due" && this.isDue(item, nextState)) || (filter === "hard" && nextState[item.id]?.rating === "again") || (filter === "favorite" && nextState[item.id]?.favorite));
        this.app.querySelector("[data-vocab-list]").innerHTML = this.vocabList(rows, selected.id); bindList();
      };
      this.app.querySelector("[data-vocab-search]").addEventListener("input", filterRows); this.app.querySelector("[data-vocab-filter]").addEventListener("change", filterRows);
      this.app.querySelector("[data-flip-card]").addEventListener("click", () => this.show("vocabulary", { id: selected.id, flipped: !this.options.flipped }));
      this.app.querySelector("[data-check-spelling]").addEventListener("click", () => { const value = this.app.querySelector("[data-spelling]").value; const correct = normalize(value) === normalize(selected.term); this.app.querySelector("[data-spelling-result]").textContent = correct ? "✓ 正确" : `再试一次；答案是 ${selected.term}`; if (!correct) this.logError("vocabulary", selected.id, `拼写：${selected.term}`); });
      this.app.querySelector("[data-own-example]").addEventListener("input", (event) => { const next = this.vocabState(); next[selected.id] = next[selected.id] || {}; next[selected.id].ownExample = event.target.value; write("vocabularyState", next); });
      this.app.querySelectorAll("[data-vocab-rate]").forEach((button) => button.addEventListener("click", () => { const days = { again: 1, hard: 3, good: 7, easy: 21 }[button.dataset.vocabRate]; const date = new Date(); date.setDate(date.getDate() + days); const next = this.vocabState(); next[selected.id] = { ...(next[selected.id] || {}), rating: button.dataset.vocabRate, nextReview: date.toISOString().slice(0, 10), reviewedAt: new Date().toISOString() }; write("vocabularyState", next); this.show("vocabulary"); }));
      this.app.querySelector("[data-vocab-favorite]").addEventListener("click", () => { const next = this.vocabState(); next[selected.id] = next[selected.id] || {}; next[selected.id].favorite = !next[selected.id].favorite; write("vocabularyState", next); this.show("vocabulary", { id: selected.id }); });
    }

    renderSpeaking() {
      const items = this.examData.speaking_study?.items || [];
      const core = this.advanced.speakingCore || []; const coreMap = new Map(core.map((item) => [item.id, item]));
      const selected = items.find((item) => item.id === this.options.id) || items.find((item) => coreMap.has(item.id)) || items[0];
      const saved = read("speakingWorkbench", {})[selected.id] || {};
      const enhancement = coreMap.get(selected.id); const b2Model = enhancement?.b2Model || selected.modelAnswer;
      this.shell(`
        <header class="module-head priority"><div><p class="eyebrow">EXPRESIÓN ORAL · PRIORIDAD ALTA</p><h1>口语工作台</h1><p>${items.length} 道模拟题。完成一录、自评、二录和 Codex 批改包；不伪造发音分数。</p></div><div><button data-complete-module="speaking" class="primary">标记今日口语完成</button></div></header>
        <div class="workspace-grid speaking-workspace"><aside class="workspace-sidebar"><label class="search-field">搜索<input type="search" data-speaking-search></label><label>Tarea<select data-speaking-tarea><option value="all">全部</option>${[1,2,3,4,5].map((n) => `<option value="${n}">Tarea ${n}</option>`).join("")}</select></label><div class="item-list compact" data-speaking-list>${this.speakingList(items, selected.id, coreMap)}</div></aside>
        <section class="speaking-pane"><header class="content-title"><div><span class="tag">Tarea ${selected.tarea}</span><span class="tag">${selected.level}</span><span class="tag">准备 ${selected.preparationSeconds || 0}s / 作答 ${selected.responseSeconds || 0}s</span><h2>${esc(selected.title)}</h2></div><div class="timer-box"><strong data-speaking-timer aria-live="polite">${formatTime(selected.preparationSeconds || 60)}</strong><button data-speaking-prep>准备倒计时</button><button data-speaking-answer>作答倒计时</button></div></header>
          <section class="prompt-panel"><h3>题目</h3><p>${esc(selected.prompt)}</p><div class="coverage-grid"><div><strong>必须覆盖</strong><ul>${(selected.themes || ["回应主问题", "理由", "例子"]).map((item) => `<li>${esc(item)}</li>`).join("")}<li>明确结论/个人态度</li></ul></div><div><strong>回答结构</strong><ol>${(enhancement?.structure || ["直接回答", "原因与具体例子", "让步或补充", "自然收束"]).map((item) => `<li>${esc(item)}</li>`).join("")}</ol></div><div><strong>自然替代表达</strong><p>${esc((enhancement?.alternatives || ["Desde mi experiencia…", "Lo que más destacaría es…", "Ahora bien…", "Dicho esto…"]).join(" / "))}</p></div></div></section>
          <section class="outline-grid"><label>关键词提纲<textarea rows="5" data-speaking-outline>${esc(saved.outline || enhancement?.keywords?.join("；") || "")}</textarea></label><label>手工转写稿<textarea rows="5" data-speaking-transcript>${esc(saved.transcript || "")}</textarea></label></section>
          <section class="dual-recording"><article><h3>第一次录音</h3><div data-recorder-one></div></article><article><h3>第二次重录</h3><div data-recorder-two></div></article></section>
          <section class="model-tabs"><details><summary>口语展开提示</summary><p>先直接回应题目，再用具体例子说明原因，补充限制条件或替代方案，最后总结立场。</p></details><details><summary>常见问题</summary><ul>${(enhancement?.commonErrors || ["只回答结论，没有展开例子", "连接词过度书面化", "为了背范文而忽略题目的具体限定"]).map((item) => `<li>${esc(item)}</li>`).join("")}</ul></details></section>
          <section class="self-assessment"><h3>自评（1—5）</h3><div class="assessment-grid">${SELF_DIMENSIONS.map((label) => `<label>${label}<input type="range" min="1" max="5" value="${saved.assessment?.[label] || 3}" data-assessment="${label}"><output>${saved.assessment?.[label] || 3}</output></label>`).join("")}</div><label>希望重点批改<textarea rows="3" data-speaking-focus>${esc(saved.focus || "请重点检查任务完成、语法准确度和表达自然度。")}</textarea></label><div class="inline-actions"><button data-save-speaking>保存本题复盘</button><button class="primary" data-copy-speaking-pack>复制到 Codex 批改包</button><button data-download-speaking-pack>下载批改包</button></div></section>
        </section></div>`);
      this.bindComplete("speaking", 60);
      this.bindSpeaking(items, selected);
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
      this.app.querySelector("[data-save-speaking]").addEventListener("click", () => { save(); alert("本题复盘已保存到浏览器。"); });
      this.app.querySelector("[data-copy-speaking-pack]").addEventListener("click", async () => { save(); await copyText(this.speakingPack(selected)); alert("口语批改包已复制。"); });
      this.app.querySelector("[data-download-speaking-pack]").addEventListener("click", () => { save(); download(`${selected.id}_codex.md`, this.speakingPack(selected)); });
    }

    renderWriting() {
      const tasks = this.advanced.writing; const selected = tasks.find((item) => item.id === this.options.id) || tasks[0]; const drafts = read("writingDrafts", {}); const saved = drafts[selected.id] || {};
      this.shell(`
        <header class="module-head priority"><div><p class="eyebrow">EXPRESIÓN ESCRITA · PRIORIDAD ALTA</p><h1>写作工作台</h1><p>50 道真正不同的任务；前 20 道带 B2/C1 双范文与结构解析。</p></div><div><button data-complete-module="writing" class="primary">标记今日写作完成</button></div></header>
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
      this.bindWriting(tasks, selected);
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
      const summary = this.advanced.quality;
      this.shell(`
        <header class="module-head"><div><p class="eyebrow">PRÁCTICA</p><h1>模拟题库与学习记录</h1><p>同学分享版 · 仅含模拟练习，沿用原编号 03 至 15。</p></div></header>
        <section class="material-grid">
        <article><h2>现有完整题库</h2><p>13 套本地机考模拟；阅读 ${this.examData.manifest?.questionCounts?.reading || 0} 题；听力 ${this.examData.manifest?.questionCounts?.listening || 0} 题。</p><button class="primary" data-open-exams>进入模拟题库</button></article>
        <article><h2>专项练习</h2><p>8 篇原创长文、65 道口语任务、50 道写作任务及 6,150 条词汇。听力请安装系统西语语音。</p></article></section>
        <section class="records-panel"><h2>学习记录导出/恢复</h2><p>JSON 包含本项目的 localStorage 记录；不包含录音 Blob、API Key 或密码。</p><div class="inline-actions"><button data-export-records>导出 JSON</button><label class="file-button">从 JSON 恢复<input type="file" accept="application/json" data-import-records></label><button class="danger" data-clear-records>清空学习记录</button></div><pre data-record-status role="status"></pre></section>
        <section class="review-cycle"><h2>阶段复习</h2><div><article><strong>每 7 天</strong><p>到期词汇 + 1 篇长文 + 1 道限时口语 + 1 道限时写作 + 错题回收。</p></article><article><strong>每 30 天</strong><p>进入 13 套模拟题库完成综合模拟，导出记录对比词汇、口语和写作二稿。</p></article></div></section>`);
      this.app.querySelector("[data-open-exams]").addEventListener("click", () => this.engine.renderHome());
      this.bindRecords();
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
      this.app.querySelector("[data-import-records]").addEventListener("change", async (event) => { const file = event.target.files[0]; if (!file) return; try { const data = JSON.parse(await file.text()); if (data.schema !== "spanish-advanced-training-backup-v1" || !data.values || typeof data.values !== "object") throw new Error("备份格式不匹配"); if (!confirm(`将恢复 ${Object.keys(data.values).length} 个记录项，同名项会被覆盖。继续？`)) return; Object.entries(data.values).forEach(([key, value]) => { if (key.startsWith(ADV_PREFIX) || key.startsWith("sieleMockB2:")) localStorage.setItem(key, value); }); status.textContent = "恢复完成，刷新页面后生效。"; } catch (error) { status.textContent = `恢复失败：${error.message}`; } });
      this.app.querySelector("[data-clear-records]").addEventListener("click", () => { if (!confirm("第一次确认：清空本项目全部学习记录？建议先导出 JSON。")) return; if (!confirm("第二次确认：清空后无法从浏览器恢复，是否继续？")) return; const keys = []; for (let i = 0; i < localStorage.length; i += 1) { const key = localStorage.key(i); if (key.startsWith(ADV_PREFIX) || key.startsWith("sieleMockB2:")) keys.push(key); } keys.forEach((key) => localStorage.removeItem(key)); status.textContent = `已清空 ${keys.length} 个记录项。`; });
    }

    bindComplete(module, minutes) {
      this.app.querySelector(`[data-complete-module="${module}"]`)?.addEventListener("click", () => { const planned = this.planFor().find((item) => item.module === module)?.minutes || minutes; this.setCompleted(module, planned); alert(`已标记今日${PLAN_LABELS[module]}完成。`); });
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
