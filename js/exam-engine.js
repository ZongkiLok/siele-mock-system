(function () {
  const MODULE_ORDER = ["reading", "listening", "writing", "speaking"];
  const MODULE_LABELS = {
    reading: "阅读 Comprensión de lectura",
    listening: "听力 Comprensión auditiva",
    writing: "写作 Expresión e interacción escritas",
    speaking: "口语 Expresión e interacción orales",
  };

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([key, value]) => {
      if (value === undefined || value === null) return;
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key === "html") node.innerHTML = value;
      else node.setAttribute(key, value);
    });
    children.forEach((child) => node.appendChild(typeof child === "string" ? document.createTextNode(child) : child));
    return node;
  }

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    }[ch]));
  }

  function fmtTime(ms) {
    const total = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0
      ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function normalizeAnswer(value) {
    if (Array.isArray(value)) return value.map(normalizeAnswer).sort().join("|");
    return String(value || "").trim().toUpperCase().replace(/\s+/g, "");
  }

  function answerIncludes(answer, label) {
    if (Array.isArray(answer)) return answer.map(normalizeAnswer).includes(normalizeAnswer(label));
    return normalizeAnswer(answer) === normalizeAnswer(label);
  }

  function wordCount(text) {
    const words = String(text || "").trim().match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+(?:[-'][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+)?/g);
    return words ? words.length : 0;
  }

  function optionLabel(option) {
    return typeof option === "string" ? option : option.label;
  }

  function optionText(option) {
    return typeof option === "string" ? option : option.text;
  }

  function setTaskKey(module) {
    return `${module}TaskIds`;
  }

  function pct(value) {
    return `${Math.round(Number(value || 0) * 100)}%`;
  }

  function audioStatusLabel(status) {
    if (status === "file") return "真实音频";
    if (status === "tts") return "机器朗读";
    if (status === "mixed") return "混合";
    return status || "未标记";
  }

  function modelSourceLabel(source) {
    if (source === "original_model") return "原始范文";
    if (source === "original_prompt_ai_model") return "原题 AI 高分参考";
    if (source === "ai_generated_full") return "AI 生成完整练习";
    return source || "未标记";
  }

  function sourceLabelForReview(source) {
    if (source === "original_md") return "原始 MD";
    if (source === "original_prompt_ai_completed_model") return "原题 AI 补全范文";
    if (source === "exam_set_imported_ai_completed_model") return "套题导入 AI 复盘";
    if (source === "ai_generated_full") return "AI 生成完整练习";
    return source || "未标记";
  }

  class ExamEngine {
    constructor(app, data) {
      this.app = app;
      this.data = data;
      this.audioPlayers = [];
      this.recorder = null;
      this.tick = null;
      this.localTimers = {};
    }

    start() {
      const session = window.SieleStorage.getSession();
      if (session && session.module && this.getTasks(session.module).length) {
        this.session = session;
      }
      this.renderHome();
    }

    getAllTasks(module) {
      const moduleData = this.data[module] || {};
      return moduleData.tasks || moduleData.items || [];
    }

    getExamSets() {
      return this.data.exam_sets?.examSets || [];
    }

    getExamSet(setId) {
      return this.getExamSets().find((item) => item.id === setId) || null;
    }

    getTasks(module) {
      const all = this.getAllTasks(module);
      const examSet = this.session?.examSetId ? this.getExamSet(this.session.examSetId) : null;
      if (!examSet) return all;
      const ids = new Set(examSet[setTaskKey(module)] || []);
      return all.filter((task) => ids.has(task.id));
    }

    getCurrentTask() {
      const tasks = this.getTasks(this.session.module);
      return tasks[this.session.index] || tasks[0];
    }

    saveSession() {
      window.SieleStorage.setSession(this.session);
    }

    renderHome() {
      this.destroyRuntime();
      const manifest = this.data.manifest || {};
      const examSets = this.getExamSets();
      const history = window.SieleStorage.getHistory();
      const settings = window.SieleStorage.getSettings();
      const writingStudyStats = {
        models: this.data.writing_models?.models?.length || 0,
        lessons: this.data.writing_lessons?.lessons?.length || 0,
        phrases: this.data.writing_phrase_bank?.phrases?.length || 0,
        templates: this.data.writing_templates?.templates?.length || 0,
        themes: this.data.writing_themes?.themes?.length || 0,
      };
      const speakingStudyStats = {
        items: this.data.speaking_study?.items?.length || 0,
        models: this.data.speaking_models?.models?.length || 0,
        analyses: this.data.speaking_sentence_analysis?.analyses?.length || 0,
        phrases: this.data.speaking_phrase_bank?.phrases?.length || 0,
        images: (this.data.speaking_study?.items || []).filter((item) => item.imagePath).length,
      };
      const setCards = examSets.map((examSet) => `
        <section class="exam-set-card">
          <div class="set-card-head">
            <div>
              <h2>${escapeHtml(examSet.title)}</h2>
              <p class="meta">${escapeHtml(examSet.description || "")}</p>
            </div>
            <span class="tag ok">${escapeHtml(examSet.level || "B2")}</span>
          </div>
          <div class="status-strip">
            <span class="tag ${examSet.complete ? "ok" : "warn"}">${examSet.complete ? "完整" : "未完整"}</span>
            <span class="tag">音频：${audioStatusLabel(examSet.audioStatus)}</span>
            <span class="tag">${examSet.hasAnswers ? "有答案" : "无答案"}</span>
          </div>
          <div class="metric-row four">
            <div class="metric"><strong>${examSet.questionCounts?.reading || 0}</strong><span>阅读题</span></div>
            <div class="metric"><strong>${examSet.questionCounts?.listening || 0}</strong><span>听力题</span></div>
            <div class="metric"><strong>${examSet.taskCounts?.writing || 0}</strong><span>写作题</span></div>
            <div class="metric"><strong>${examSet.taskCounts?.speaking || 0}</strong><span>口语题</span></div>
          </div>
          <div class="set-ratio">
            <span>原始资料 ${pct(examSet.sourceRatio?.fromOriginalMaterials)}</span>
            <span>AI 补全 ${pct(examSet.sourceRatio?.generatedOrCompleted)}</span>
          </div>
          <button type="button" class="primary" data-start-set="${examSet.id}">进入这套模拟</button>
        </section>
      `).join("");
      const cards = MODULE_ORDER.map((module) => {
        const moduleData = this.data[module] || {};
        const tasks = this.getAllTasks(module);
        const questionCount = tasks.reduce((sum, task) => sum + (task.questions || []).length, 0);
        const aiCount = tasks.filter((task) => task.generatedByAI).length;
        return `
          <section class="module-card">
            <div>
              <h2>${MODULE_LABELS[module]}</h2>
              <p class="meta">${escapeHtml(moduleData.title || "")}</p>
            </div>
            <div class="metric-row">
              <div class="metric"><strong>${tasks.length}</strong><span>Tarea</span></div>
              <div class="metric"><strong>${questionCount || aiCount}</strong><span>${questionCount ? "有效题" : "AI 补全任务"}</span></div>
            </div>
            <button type="button" class="secondary" data-start-module="${module}">单项训练</button>
          </section>
        `;
      }).join("");

      this.app.innerHTML = `
        <main class="home">
          <header class="home-header">
            <div>
              <div class="system-mark">SIELE B2</div>
              <h1>15 套本地机考模拟系统</h1>
              <p>请选择一套完整模拟题，按阅读、听力、写作、口语完成；也可以进入单项训练。</p>
            </div>
            <div class="home-actions">
              <button type="button" data-resume ${this.session ? "" : "disabled"}>继续上次进度</button>
              <button type="button" data-results>查看结果</button>
              <button type="button" class="danger" data-reset>清空记录</button>
            </div>
          </header>
          <section class="info-panel">
            <h2>题库质量摘要</h2>
            <div class="status-strip">
              <span class="tag ok">阅读 ${manifest.questionCounts?.reading || 0} 题</span>
              <span class="tag ok">听力 ${manifest.questionCounts?.listening || 0} 题</span>
              <span class="tag ok">套题 ${manifest.examSetCount || examSets.length} 套</span>
              <span class="tag">未匹配音频 ${manifest.unmatchedAudioCount || 0}</span>
              <span class="tag">待审核材料 ${manifest.unmatchedItemCount || 0}</span>
            </div>
          </section>
          <section class="home-section study-entry-panel">
            <div>
              <h2>作文学习中心 / Writing Study Center</h2>
              <p class="meta">学习 SIELE B2 写作题型、高分范文、逐句精析、表达搭配、模板、主题素材和仿写训练。</p>
              <div class="metric-row five">
                <div class="metric"><strong>${writingStudyStats.lessons}</strong><span>题型讲解</span></div>
                <div class="metric"><strong>${writingStudyStats.models}</strong><span>高分范文</span></div>
                <div class="metric"><strong>${writingStudyStats.phrases}</strong><span>表达搭配</span></div>
                <div class="metric"><strong>${writingStudyStats.templates}</strong><span>写作模板</span></div>
                <div class="metric"><strong>${writingStudyStats.themes}</strong><span>主题素材</span></div>
              </div>
            </div>
            <button type="button" class="primary" data-writing-study>进入作文学习中心</button>
          </section>
          <section class="home-section study-entry-panel speaking-entry-panel">
            <div>
              <h2>口语学习中心 / Speaking Study Center</h2>
              <p class="meta">整理 Obsidian 口语真题，覆盖 Tarea 1-5、看图说话、逐句拆解、表达模板、抄写默写和录音复盘。</p>
              <div class="metric-row five">
                <div class="metric"><strong>${speakingStudyStats.items}</strong><span>口语题</span></div>
                <div class="metric"><strong>${speakingStudyStats.models}</strong><span>参考答案</span></div>
                <div class="metric"><strong>${speakingStudyStats.analyses}</strong><span>逐句分析</span></div>
                <div class="metric"><strong>${speakingStudyStats.phrases}</strong><span>表达搭配</span></div>
                <div class="metric"><strong>${speakingStudyStats.images}</strong><span>看图素材</span></div>
              </div>
            </div>
            <button type="button" class="primary" data-speaking-study>进入口语学习中心</button>
          </section>
          <section class="home-section">
            <div class="section-title">
              <h2>套题模拟 / Full Mock Exam Sets</h2>
              <p class="meta">每套题固定为阅读 38 题、听力 32 题、写作 2 题、口语 5 题。真实音频优先播放；无音频套题使用本机机器朗读。</p>
            </div>
            <div class="exam-set-grid">${setCards}</div>
          </section>
          <section class="home-section">
            <div class="section-title">
              <h2>单项训练</h2>
              <p class="meta">从 15 套题库中按模块训练，进入后可用左侧 Tarea 导航选择题型。</p>
            </div>
            <div class="module-grid">${cards}</div>
          </section>
          <section class="home-section home-two-col">
            <article class="info-panel">
              <h2>历史记录</h2>
              ${history.length ? `<ul class="plain-list">${history.slice(0, 8).map((item) => `
                <li>
                  <strong>${escapeHtml(item.setTitle || item.mode || "练习")}</strong>
                  <span class="meta">${escapeHtml(item.completedAt || "")} / 阅读 ${item.scores?.reading?.percent ?? "NA"}% / 听力 ${item.scores?.listening?.percent ?? "NA"}%</span>
                </li>
              `).join("")}</ul>` : "<p class='meta'>暂无完成记录。</p>"}
            </article>
            <article class="info-panel">
              <h2>设置</h2>
              <div class="settings-list">
                <label><input type="checkbox" data-setting="showTimer" ${settings.showTimer ? "checked" : ""}> 显示计时器</label>
                <label><input type="checkbox" data-setting="showAnswersInPractice" ${settings.showAnswersInPractice ? "checked" : ""}> 训练模式允许复盘答案</label>
                <label><input type="checkbox" data-setting="strictExamMode" ${settings.strictExamMode ? "checked" : ""}> 严格考试模式</label>
                <label>听力播放次数 <input type="number" min="0" max="5" data-setting-number="listeningPlayLimit" value="${Number(settings.listeningPlayLimit ?? 2)}"></label>
              </div>
            </article>
          </section>
        </main>
      `;

      this.app.querySelector("[data-results]").addEventListener("click", () => this.renderResults());
      this.app.querySelector("[data-writing-study]").addEventListener("click", () => this.renderWritingStudy());
      this.app.querySelector("[data-speaking-study]").addEventListener("click", () => this.renderSpeakingStudy());
      this.app.querySelector("[data-reset]").addEventListener("click", () => {
        if (confirm("确认清空本地答题记录、草稿、播放次数和录音列表吗？")) {
          window.SieleStorage.resetAll();
          this.session = null;
          this.renderHome();
        }
      });
      this.app.querySelector("[data-resume]").addEventListener("click", () => this.renderExam());
      this.app.querySelectorAll("[data-start-module]").forEach((button) => {
        button.addEventListener("click", () => this.startModule(button.getAttribute("data-start-module"), "practice"));
      });
      this.app.querySelectorAll("[data-start-set]").forEach((button) => {
        button.addEventListener("click", () => this.startExamSet(button.getAttribute("data-start-set")));
      });
      this.app.querySelectorAll("[data-setting]").forEach((input) => {
        input.addEventListener("change", () => {
          const next = window.SieleStorage.getSettings();
          next[input.getAttribute("data-setting")] = input.checked;
          window.SieleStorage.setSettings(next);
        });
      });
      this.app.querySelectorAll("[data-setting-number]").forEach((input) => {
        input.addEventListener("input", () => {
          const next = window.SieleStorage.getSettings();
          next[input.getAttribute("data-setting-number")] = Number(input.value || 0);
          window.SieleStorage.setSettings(next);
        });
      });
    }

    renderWritingStudy(options = {}) {
      this.destroyRuntime();
      if (!window.SieleWritingStudy) {
        this.app.innerHTML = `
          <main class="error-screen">
            <div class="system-mark">ERROR</div>
            <h1>作文学习中心加载失败</h1>
            <p>请确认 js/writing-study.js 已正确加载。</p>
            <button type="button" data-home>返回首页</button>
          </main>
        `;
        this.app.querySelector("[data-home]").addEventListener("click", () => this.renderHome());
        return;
      }
      const study = new window.SieleWritingStudy(this.app, this.data, {
        onHome: () => this.renderHome(),
        ...options,
      });
      study.render(options);
    }

    renderSpeakingStudy(options = {}) {
      this.destroyRuntime();
      if (!window.SieleSpeakingStudy) {
        this.app.innerHTML = `
          <main class="error-screen">
            <div class="system-mark">ERROR</div>
            <h1>口语学习中心加载失败</h1>
            <p>请确认 js/speaking-study.js 已正确加载。</p>
            <button type="button" data-home>返回首页</button>
          </main>
        `;
        this.app.querySelector("[data-home]").addEventListener("click", () => this.renderHome());
        return;
      }
      const study = new window.SieleSpeakingStudy(this.app, this.data, {
        onHome: () => this.renderHome(),
        ...options,
      });
      study.render(options);
    }

    startExamSet(setId) {
      const examSet = this.getExamSet(setId);
      if (!examSet) return;
      const first = MODULE_ORDER.find((module) => (examSet[setTaskKey(module)] || []).length);
      this.session = {
        mode: "set",
        examSetId: setId,
        setTitle: examSet.title,
        sequence: MODULE_ORDER,
        module: first || "reading",
        index: 0,
        startedAt: new Date().toISOString(),
        deadlines: {},
        completedModules: [],
      };
      this.startTimerForModule(this.session.module);
      this.saveSession();
      this.renderExam();
    }

    startFull() {
      this.startExamSet(this.getExamSets()[0]?.id || "set_01");
    }

    startModule(module, mode) {
      this.session = {
        mode,
        sequence: [module],
        module,
        index: 0,
        startedAt: new Date().toISOString(),
        deadlines: {},
        completedModules: [],
      };
      this.startTimerForModule(module);
      this.saveSession();
      this.renderExam();
    }

    startTimerForModule(module) {
      const minutes = Number(this.data[module]?.timeLimitMinutes || 30);
      if (!this.session.deadlines[module]) {
        this.session.deadlines[module] = Date.now() + minutes * 60 * 1000;
      }
    }

    renderExam() {
      if (!this.session) {
        this.renderHome();
        return;
      }
      const tasks = this.getTasks(this.session.module);
      if (!tasks.length) {
        this.finishModule(true);
        return;
      }
      this.session.index = Math.max(0, Math.min(this.session.index || 0, tasks.length - 1));
      this.saveSession();
      this.destroyRuntime();

      const task = this.getCurrentTask();
      const settings = window.SieleStorage.getSettings();
      const progress = Math.round(((this.session.index + 1) / tasks.length) * 100);
      const setLine = this.session.setTitle ? `${this.session.setTitle} / ` : "";
      this.app.innerHTML = `
        <main class="exam">
          <header class="exam-topbar">
            <div class="top-title">
              <strong>${MODULE_LABELS[this.session.module]}</strong>
              <span>${escapeHtml(setLine)}${escapeHtml(task.title || `Tarea ${this.session.index + 1}`)}</span>
            </div>
            <div class="top-stat"><span>当前 Tarea</span><strong>${this.session.index + 1}/${tasks.length}</strong></div>
            <div class="top-stat"><span>剩余时间</span><strong data-role="time-left">${settings.showTimer ? "--:--" : "已隐藏"}</strong></div>
            <div class="top-stat"><span>进度</span><div class="progress-track"><div class="progress-fill" style="width:${progress}%"></div></div></div>
          </header>
          <section class="exam-main">
            <aside class="question-nav">
              <h3>Tarea 导航</h3>
              <div class="nav-grid task-nav-grid">${tasks.map((navTask, idx) => this.navCell(navTask, idx)).join("")}</div>
              <h3 class="sub-nav-title">本 Tarea 题号</h3>
              <div class="nav-grid">${(task.questions || []).map((q, idx) => `<button type="button" class="nav-cell mini" data-scroll-q="${q.id}">${idx + 1}</button>`).join("") || "<p class='meta'>无选择题</p>"}</div>
            </aside>
            <section data-role="workspace"></section>
          </section>
          <footer class="exam-bottombar">
            <div class="bar-group">
              <button type="button" data-prev ${this.session.index === 0 ? "disabled" : ""}>上一 Tarea</button>
              <button type="button" data-next ${this.session.index >= tasks.length - 1 ? "disabled" : ""}>下一 Tarea</button>
              <button type="button" class="${window.SieleStorage.isMarked(task.id) ? "warning" : ""}" data-mark>标记 Tarea</button>
            </div>
            <div class="bar-group">
              <button type="button" data-home>返回首页</button>
              <button type="button" class="primary" data-submit>提交/结束模块</button>
            </div>
          </footer>
        </main>
      `;
      this.app.querySelector("[data-role='workspace']").appendChild(this.renderTask(task));
      this.bindExamControls();
      if (settings.showTimer) this.startTicking();
    }

    navCell(task, idx) {
      const answered = this.isTaskAnswered(task) ? "answered" : "";
      const marked = window.SieleStorage.isMarked(task.id) ? "marked" : "";
      const active = idx === this.session.index ? "active" : "";
      const label = task.taskNumber ? `T${task.taskNumber}` : String(idx + 1);
      return `<button type="button" class="nav-cell ${answered} ${marked} ${active}" data-jump="${idx}">${label}</button>`;
    }

    bindExamControls() {
      this.app.querySelector("[data-prev]").addEventListener("click", () => this.move(-1));
      this.app.querySelector("[data-next]").addEventListener("click", () => this.move(1));
      this.app.querySelector("[data-home]").addEventListener("click", () => this.renderHome());
      this.app.querySelector("[data-submit]").addEventListener("click", () => this.finishModule());
      this.app.querySelector("[data-mark]").addEventListener("click", () => {
        window.SieleStorage.toggleMark(this.getCurrentTask().id);
        this.renderExam();
      });
      this.app.querySelectorAll("[data-jump]").forEach((button) => {
        button.addEventListener("click", () => {
          this.session.index = Number(button.getAttribute("data-jump"));
          this.saveSession();
          this.renderExam();
        });
      });
      this.app.querySelectorAll("[data-scroll-q]").forEach((button) => {
        button.addEventListener("click", () => {
          const target = this.app.querySelector(`#${CSS.escape(button.getAttribute("data-scroll-q"))}`);
          if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        });
      });
    }

    move(step) {
      const tasks = this.getTasks(this.session.module);
      this.session.index = Math.max(0, Math.min(tasks.length - 1, this.session.index + step));
      this.saveSession();
      this.renderExam();
    }

    renderTask(task) {
      if (this.session.module === "writing") return this.renderWriting(task);
      if (this.session.module === "speaking") return this.renderSpeaking(task);
      return this.renderComprehension(task);
    }

    sourceActions(task) {
      const links = [];
      (task.sourceAssets || []).forEach((asset, idx) => {
        links.push(`<a href="${encodeURI(asset)}" target="_blank">查看原始材料 ${idx + 1}</a>`);
      });
      (task.sourceFiles || []).forEach((file) => links.push(`<span class="tag">${escapeHtml(file)}</span>`));
      return `<div class="source-actions">${links.join("")}</div>`;
    }

    renderMaterials(task) {
      const host = el("div", { class: "text-content" });
      const instruction = el("section", { class: "material-block" });
      instruction.innerHTML = `<h3>Instrucciones</h3><p>${escapeHtml(task.instructions || "")}</p>`;
      host.appendChild(instruction);
      if (task.audioItems && task.audioItems.length) {
        task.audioItems.forEach((audioItem, idx) => {
          const block = el("section", { class: "material-block" });
          block.innerHTML = `<h3>${escapeHtml(audioItem.title || `Audio ${idx + 1}`)}</h3>`;
          const audioHost = el("div");
          block.appendChild(audioHost);
          if (audioItem.transcript) {
            const details = el("details", { class: "transcript-box" });
            details.innerHTML = `<summary>查看听力原文</summary><pre>${escapeHtml(audioItem.transcript)}</pre>`;
            block.appendChild(details);
          }
          host.appendChild(block);
          if (audioItem.audioPath) {
            setTimeout(() => {
              const settings = window.SieleStorage.getSettings();
              const playerItem = {
                id: `${task.id}_${audioItem.id}`,
                audioMode: audioItem.audioMode || (audioItem.audioPath ? "file" : "tts"),
                audio: audioItem.audioPath,
                audioPath: audioItem.audioPath,
                ttsText: audioItem.ttsText || audioItem.transcript || "",
                ttsLang: audioItem.ttsLang || "es-ES",
                playLimit: Number(settings.listeningPlayLimit ?? audioItem.playLimit ?? 2),
              };
              this.audioPlayers.push(new window.SieleAudioPlayer(audioHost, playerItem));
            }, 0);
          } else {
            setTimeout(() => {
              const settings = window.SieleStorage.getSettings();
              const playerItem = {
                id: `${task.id}_${audioItem.id}`,
                audioMode: "tts",
                ttsText: audioItem.ttsText || audioItem.transcript || "",
                ttsLang: audioItem.ttsLang || "es-ES",
                playLimit: Number(settings.listeningPlayLimit ?? audioItem.playLimit ?? 2),
              };
              this.audioPlayers.push(new window.SieleAudioPlayer(audioHost, playerItem));
            }, 0);
          }
        });
      }
      (task.materials || []).forEach((material) => {
        if (material.type === "prompt") return;
        const block = el("section", { class: "material-block" });
        block.appendChild(el("h3", { text: material.title || "Material" }));
        if (Array.isArray(material.content)) {
          const list = el("div", { class: "option-bank" });
          material.content.forEach((option) => {
            list.appendChild(el("div", { class: "option-chip", text: `${option.label}. ${option.text}` }));
          });
          block.appendChild(list);
        } else {
          block.appendChild(el("div", { class: "material-text", text: material.content || "" }));
        }
        host.appendChild(block);
      });
      return host;
    }

    renderComprehension(task) {
      const wrapper = el("div", { class: "workspace" });
      const left = el("article", { class: "pane" });
      left.innerHTML = `
        <div class="pane-header">
          <h2>${escapeHtml(task.title)}</h2>
          <div class="status-strip">
            <span class="tag ok">${escapeHtml(task.taskType || "")}</span>
            <span class="tag">置信度 ${escapeHtml(task.sourceConfidence || "medium")}</span>
          </div>
          ${this.sourceActions(task)}
        </div>
      `;
      left.appendChild(this.renderMaterials(task));
      const right = el("article", { class: "pane" });
      right.appendChild(el("div", { class: "pane-header", html: `<h2>答题区</h2><p class="meta">本 Tarea 共 ${(task.questions || []).length} 题。</p>` }));
      right.appendChild(this.renderQuestions(task));
      wrapper.append(left, right);
      return wrapper;
    }

    renderQuestions(task) {
      const questions = task.questions || [];
      const list = el("div", { class: "question-list" });
      if (!questions.length) {
        const block = el("div", { class: "question-block" });
        block.innerHTML = `<h3>练习记录</h3><textarea class="note-box" placeholder="可在这里记录练习笔记。">${escapeHtml(window.SieleStorage.getAnswer(task.id, "open_note") || "")}</textarea>`;
        const note = block.querySelector("textarea");
        note.addEventListener("input", () => window.SieleStorage.setAnswer(task.id, "open_note", note.value));
        list.appendChild(block);
        return list;
      }
      questions.forEach((q, idx) => list.appendChild(this.renderQuestion(task, q, idx)));
      return list;
    }

    renderQuestion(task, q, idx) {
      const block = el("div", { class: "question-block", id: q.id });
      block.appendChild(el("h3", { text: `${idx + 1}. ${q.question || "Seleccione la respuesta correcta."}` }));
      const saved = window.SieleStorage.getAnswer(task.id, q.id);
      if (q.type === "single_choice" || q.type === "matching") {
        const options = el("div", { class: "options" });
        (q.options || []).forEach((option) => {
          const labelValue = optionLabel(option);
          const id = `${task.id}_${q.id}_${labelValue}`;
          const label = el("label", { class: "option", for: id });
          const input = el("input", { id, type: "radio", name: `${task.id}_${q.id}`, value: labelValue });
          if (normalizeAnswer(saved) === normalizeAnswer(labelValue)) input.checked = true;
          input.addEventListener("change", () => window.SieleStorage.setAnswer(task.id, q.id, labelValue));
          label.append(input, el("span", { text: `${labelValue}. ${optionText(option)}` }));
          options.appendChild(label);
        });
        block.appendChild(options);
      } else if (q.type === "multiple_choice") {
        const current = Array.isArray(saved) ? saved : [];
        const options = el("div", { class: "options" });
        (q.options || []).forEach((option) => {
          const labelValue = optionLabel(option);
          const id = `${task.id}_${q.id}_${labelValue}`;
          const label = el("label", { class: "option", for: id });
          const input = el("input", { id, type: "checkbox", value: labelValue });
          input.checked = current.includes(labelValue);
          input.addEventListener("change", () => {
            const next = Array.from(options.querySelectorAll("input:checked")).map((box) => box.value);
            window.SieleStorage.setAnswer(task.id, q.id, next);
          });
          label.append(input, el("span", { text: `${labelValue}. ${optionText(option)}` }));
          options.appendChild(label);
        });
        block.appendChild(options);
      } else {
        const input = el("textarea", { class: "answer-input" });
        input.value = saved || "";
        input.addEventListener("input", () => window.SieleStorage.setAnswer(task.id, q.id, input.value));
        block.appendChild(input);
      }
      return block;
    }

    renderWriting(task) {
      const wrapper = el("div", { class: "workspace single" });
      const pane = el("article", { class: "pane" });
      const draft = window.SieleStorage.getWriting(task.id);
      pane.innerHTML = `
        <div class="pane-header">
          <h2>${escapeHtml(task.title)}</h2>
          <div class="status-strip">
            <span class="tag">建议 ${task.minWords || 0}-${task.maxWords || 0} 词</span>
            <span class="tag">建议 ${task.timeLimitMinutes || 30} 分钟</span>
            ${task.generatedByAI ? "<span class='tag warn'>AI 补全</span>" : "<span class='tag ok'>原始提取</span>"}
          </div>
          ${this.sourceActions(task)}
        </div>
        <div class="text-content">
          <section class="material-block">
            <h3>Instrucciones</h3>
            <p>${escapeHtml(task.instructions || "")}</p>
          </section>
          <section class="material-block">
            <h3>Prompt</h3>
            <div class="material-text">${escapeHtml(task.prompt || "")}</div>
          </section>
        </div>
        <div class="writer-tools">
          <span>字数：<strong class="counter" data-role="word-count">${wordCount(draft)}</strong></span>
          <span class="tag ok">自动保存草稿</span>
          <button type="button" data-export-writing>导出本文</button>
        </div>
        <div class="question-list">
          <textarea class="essay-box" data-role="essay" placeholder="在这里输入西语作文...">${escapeHtml(draft)}</textarea>
        </div>
      `;
      const textarea = pane.querySelector("[data-role='essay']");
      const counter = pane.querySelector("[data-role='word-count']");
      textarea.addEventListener("input", () => {
        window.SieleStorage.setWriting(task.id, textarea.value);
        counter.textContent = wordCount(textarea.value);
      });
      pane.querySelector("[data-export-writing]").addEventListener("click", () => {
        this.downloadText(`${task.id}.txt`, textarea.value || "");
      });
      wrapper.appendChild(pane);
      return wrapper;
    }

    renderSpeaking(task) {
      const wrapper = el("div", { class: "workspace" });
      const left = el("article", { class: "pane" });
      left.innerHTML = `
        <div class="pane-header">
          <h2>${escapeHtml(task.title)}</h2>
          <div class="status-strip">
            <span class="tag">准备 ${task.preparationSeconds || 60} 秒</span>
            <span class="tag">作答 ${task.responseSeconds || 120} 秒</span>
            ${task.generatedByAI ? "<span class='tag warn'>AI 补全</span>" : "<span class='tag ok'>原始提取</span>"}
          </div>
          ${this.sourceActions(task)}
        </div>
        <div class="text-content">
          <section class="material-block"><h3>Instrucciones</h3><p>${escapeHtml(task.instructions || "")}</p></section>
          <section class="material-block"><h3>Prompt</h3><div class="material-text">${escapeHtml(task.prompt || "")}</div></section>
        </div>
      `;
      const right = el("article", { class: "pane" });
      right.innerHTML = `
        <div class="pane-header">
          <h2>录音区</h2>
          <div class="timer-tools">
            <button type="button" data-prep>开始准备</button>
            <button type="button" data-response>开始作答计时</button>
            <span>计时：<strong class="counter" data-role="local-timer">--:--</strong></span>
          </div>
        </div>
        <div data-role="recorder"></div>
      `;
      const timer = right.querySelector("[data-role='local-timer']");
      right.querySelector("[data-prep]").addEventListener("click", () => this.startLocalCountdown(task.preparationSeconds || 60, timer));
      right.querySelector("[data-response]").addEventListener("click", () => this.startLocalCountdown(task.responseSeconds || 120, timer));
      setTimeout(() => {
        this.recorder = new window.SieleRecorder(right.querySelector("[data-role='recorder']"), task, this.session.index + 1);
      }, 0);
      wrapper.append(left, right);
      return wrapper;
    }

    startLocalCountdown(seconds, target) {
      if (this.localTimers.speaking) clearInterval(this.localTimers.speaking);
      const end = Date.now() + seconds * 1000;
      const update = () => {
        const left = end - Date.now();
        target.textContent = fmtTime(left);
        if (left <= 0) {
          clearInterval(this.localTimers.speaking);
          target.textContent = "00:00";
        }
      };
      update();
      this.localTimers.speaking = setInterval(update, 250);
    }

    isTaskAnswered(task) {
      if (this.session?.module === "writing") return !!window.SieleStorage.getWriting(task.id).trim();
      const answers = window.SieleStorage.getAnswers()[task.id] || {};
      return Object.values(answers).some((value) => Array.isArray(value) ? value.length : String(value || "").trim());
    }

    startTicking() {
      if (this.tick) clearInterval(this.tick);
      const node = this.app.querySelector("[data-role='time-left']");
      const update = () => {
        if (!this.session || !node) return;
        const deadline = this.session.deadlines?.[this.session.module];
        if (!deadline) return;
        const left = deadline - Date.now();
        node.textContent = fmtTime(left);
        if (left <= 0) {
          clearInterval(this.tick);
          this.finishModule(true);
        }
      };
      update();
      this.tick = setInterval(update, 1000);
    }

    finishModule(auto = false) {
      if (!this.session) return;
      if (!auto && !confirm("确认提交并结束当前模块吗？")) return;
      const module = this.session.module;
      if (!this.session.completedModules.includes(module)) this.session.completedModules.push(module);
      if (this.session.mode === "full" || this.session.mode === "set") {
        const pos = this.session.sequence.indexOf(module);
        const next = this.session.sequence.slice(pos + 1).find((candidate) => this.getTasks(candidate).length);
        if (next) {
          this.session.module = next;
          this.session.index = 0;
          this.startTimerForModule(next);
          this.saveSession();
          this.renderExam();
          return;
        }
      }
      const results = this.computeResults();
      window.SieleStorage.setLastResults(results);
      window.SieleStorage.addHistory({
        setId: results.setId,
        setTitle: results.setTitle,
        mode: results.mode,
        completedAt: results.generatedAt,
        scores: results.scores,
      });
      window.SieleStorage.clearSession();
      this.session = null;
      this.renderResults(results);
    }

    computeResults() {
      const answers = window.SieleStorage.getAnswers();
      const allWriting = window.SieleStorage.getAllWriting();
      const allRecordings = window.SieleStorage.getRecordings();
      const scores = {};
      const taskIds = {};
      const taskIdSet = new Set();
      MODULE_ORDER.forEach((module) => {
        taskIds[module] = this.getTasks(module).map((task) => task.id);
        taskIds[module].forEach((id) => taskIdSet.add(id));
      });
      const writing = Object.fromEntries(Object.entries(allWriting).filter(([id]) => !taskIdSet.size || taskIdSet.has(id)));
      const recordings = allRecordings.filter((recording) => !taskIdSet.size || taskIdSet.has(recording.itemId));
      const review = { reading: [], listening: [] };
      ["reading", "listening"].forEach((module) => {
        let correct = 0;
        let total = 0;
        let unanswered = 0;
        this.getTasks(module).forEach((task) => {
          (task.questions || []).forEach((q) => {
            if (q.answer === undefined || q.answer === null || q.answer === "") return;
            total += 1;
            const got = answers[task.id] ? answers[task.id][q.id] : undefined;
            if (got === undefined || got === "" || (Array.isArray(got) && !got.length)) unanswered += 1;
            const isCorrect = normalizeAnswer(got) === normalizeAnswer(q.answer);
            if (isCorrect) correct += 1;
            review[module].push({
              module,
              taskId: task.id,
              taskTitle: task.title,
              questionId: q.id,
              question: q.question,
              options: q.options || [],
              answer: q.answer,
              myAnswer: got,
              isCorrect,
              rationale: q.rationale || "",
              origin: q.origin || task.origin || "",
              generatedByAI: !!q.generatedByAI,
              sourceFiles: q.sourceFiles || task.sourceFiles || [],
              linkedAudio: q.linkedAudio || "",
            });
          });
        });
        scores[module] = {
          correct,
          total,
          unanswered,
          percent: total ? Math.round((correct / total) * 100) : null,
        };
      });
      return {
        generatedAt: new Date().toISOString(),
        mode: this.session?.mode || "practice",
        setId: this.session?.examSetId || null,
        setTitle: this.session?.setTitle || null,
        taskIds,
        scores,
        review,
        writing,
        recordings,
      };
    }

    renderResults(existing) {
      this.destroyRuntime();
      const results = existing || window.SieleStorage.getLastResults() || this.computeResults();
      const scoreBox = (module) => {
        const score = results.scores?.[module] || { correct: 0, total: 0, unanswered: 0, percent: null };
        const pct = score.percent === null ? "无标准答案" : `${score.percent}%`;
        return `
          <section class="result-panel">
            <h2>${MODULE_LABELS[module]}</h2>
            <div class="metric-row">
              <div class="metric"><strong>${pct}</strong><span>正确率</span></div>
              <div class="metric"><strong>${score.correct}/${score.total}</strong><span>正确题数</span></div>
            </div>
            <p class="meta">${score.total ? `未作答 ${score.unanswered} 题。` : "资料中未识别到标准答案，保留答案但不评分。"}</p>
          </section>
        `;
      };
      const writingItems = Object.entries(results.writing || {});
      const recordings = results.recordings || [];
      this.app.innerHTML = `
        <main class="result-page">
          <div class="system-mark">RESULTADOS</div>
          <h1>${escapeHtml(results.setTitle || "答题结果")}</h1>
          <div class="home-actions">
            <button type="button" data-home>返回首页</button>
            <button type="button" data-review>查看答案与解析</button>
            <button type="button" class="primary" data-export-results>导出结果 JSON</button>
          </div>
          <div class="result-grid">
            ${scoreBox("reading")}
            ${scoreBox("listening")}
            <section class="result-panel">
              <h2>写作文本</h2>
              ${writingItems.length ? `<ul class="plain-list">${writingItems.map(([id, item]) => `<li>${escapeHtml(id)}：${wordCount(item.text)} 词</li>`).join("")}</ul>` : "<p class='meta'>暂无写作草稿。</p>"}
              <button type="button" data-export-writing-all>导出全部写作</button>
            </section>
            <section class="result-panel">
              <h2>口语录音列表</h2>
              ${recordings.length ? `<ul class="plain-list">${recordings.slice(0, 30).map((r) => `<li>${escapeHtml(r.filename || "")} ${r.path ? `(${escapeHtml(r.path)})` : ""}</li>`).join("")}</ul>` : "<p class='meta'>暂无录音记录。</p>"}
            </section>
          </div>
        </main>
      `;
      this.app.querySelector("[data-home]").addEventListener("click", () => this.renderHome());
      this.app.querySelector("[data-review]").addEventListener("click", () => this.renderReview(results));
      this.app.querySelector("[data-export-results]").addEventListener("click", () => this.downloadText("siele_results.json", JSON.stringify(results, null, 2)));
      this.app.querySelector("[data-export-writing-all]").addEventListener("click", () => {
        const text = writingItems.map(([id, item]) => `# ${id}\n\n${item.text || ""}`).join("\n\n");
        this.downloadText("siele_writing_export.txt", text);
      });
    }

    renderReview(results) {
      this.destroyRuntime();
      const rows = ["reading", "listening"].map((module) => {
        const items = results.review?.[module] || [];
        if (!items.length) return `<section class="result-panel"><h2>${MODULE_LABELS[module]}</h2><p class="meta">暂无可复盘题目。</p></section>`;
        return `
          <section class="review-section">
            <h2>${MODULE_LABELS[module]}</h2>
            ${items.map((item, idx) => `
              <article class="review-card">
                <div class="review-head">
                  <strong>${idx + 1}. ${escapeHtml(item.question)}</strong>
                  <span class="tag ${item.isCorrect ? "ok" : "warn"}">${item.isCorrect ? "正确" : "需复盘"}</span>
                </div>
                <p class="meta">${escapeHtml(item.taskTitle || item.taskId)}</p>
                <div class="review-options">
                  ${(item.options || []).map((option) => {
                    const label = optionLabel(option);
                    const text = optionText(option);
                    const cls = answerIncludes(item.answer, label) ? "correct" : "";
                    return `<div class="review-option ${cls}">${escapeHtml(label)}. ${escapeHtml(text)}</div>`;
                  }).join("")}
                </div>
                <div class="review-meta">
                  <span>我的答案：<strong>${escapeHtml(Array.isArray(item.myAnswer) ? item.myAnswer.join(", ") : item.myAnswer || "未作答")}</strong></span>
                  <span>正确答案：<strong>${escapeHtml(Array.isArray(item.answer) ? item.answer.join(", ") : item.answer)}</strong></span>
                  <span>来源：${escapeHtml(item.origin || "")}${item.generatedByAI ? " / AI 生成或补全" : " / 原始资料"}</span>
                </div>
                ${item.rationale ? `<p class="rationale">${escapeHtml(item.rationale)}</p>` : ""}
              </article>
            `).join("")}
          </section>
        `;
      }).join("");
      const writingReview = this.renderWritingReview(results);
      const speakingReview = this.renderSpeakingReview(results);
      this.app.innerHTML = `
        <main class="result-page review-page">
          <div class="system-mark">REVISIÓN</div>
          <h1>${escapeHtml(results.setTitle || "答案与解析")}</h1>
          <div class="home-actions">
            <button type="button" data-results-back>返回结果页</button>
            <button type="button" data-home>返回首页</button>
          </div>
          ${rows}
          ${writingReview}
          ${speakingReview}
        </main>
      `;
      this.app.querySelector("[data-results-back]").addEventListener("click", () => this.renderResults(results));
      this.app.querySelector("[data-home]").addEventListener("click", () => this.renderHome());
      this.app.querySelectorAll("[data-open-writing-study]").forEach((button) => {
        button.addEventListener("click", () => this.renderWritingStudy({
          tab: "analysis",
          modelId: button.getAttribute("data-open-writing-study"),
        }));
      });
      this.app.querySelectorAll("[data-open-speaking-study]").forEach((button) => {
        button.addEventListener("click", () => this.renderSpeakingStudy({
          tab: `tarea${button.getAttribute("data-speaking-tarea") || 1}`,
          itemId: button.getAttribute("data-open-speaking-study"),
        }));
      });
    }

    renderSpeakingReview(results) {
      const speakingTaskIds = results.taskIds?.speaking || [];
      const speakingTasks = new Map(this.getAllTasks("speaking").map((task) => [task.id, task]));
      const ids = speakingTaskIds.length ? speakingTaskIds : Array.from(speakingTasks.keys()).slice(0, 5);
      if (!ids.length) {
        return `<section class="result-panel"><h2>${MODULE_LABELS.speaking}</h2><p class="meta">暂无口语任务可复盘。</p></section>`;
      }
      const recordings = results.recordings || [];
      return `
        <section class="review-section speaking-review-section">
          <h2>${MODULE_LABELS.speaking}</h2>
          <p class="meta">参考答案、表达和逐句分析只在提交后的复盘页显示；考试作答过程中不会出现。</p>
          ${ids.map((taskId, idx) => {
            const task = speakingTasks.get(taskId) || {};
            const link = task.speakingStudyLinks || {};
            const studyItem = this.getSpeakingStudyItem(link.studyItemId);
            const model = this.getSpeakingModel(link.modelAnswerId || studyItem?.modelAnswerId);
            const phrases = studyItem ? this.getSpeakingPhrases(studyItem).slice(0, 6) : [];
            const taskRecordings = recordings.filter((recording) => recording.itemId === taskId || recording.sourceItemId === taskId);
            return `
              <article class="review-card speaking-review-card">
                <div class="review-head">
                  <strong>${idx + 1}. ${escapeHtml(task.title || taskId)}</strong>
                  <span class="tag">Tarea ${escapeHtml(task.taskNumber || studyItem?.tarea || "")}</span>
                </div>
                <section class="study-section">
                  <h3>考试题目</h3>
                  <div class="material-text">${escapeHtml(task.prompt || "")}</div>
                </section>
                <section class="study-section">
                  <h3>我的录音</h3>
                  ${taskRecordings.length ? `<ul class="plain-list">${taskRecordings.map((recording) => `<li>${escapeHtml(recording.filename || recording.fileName || "")} ${recording.path ? `(${escapeHtml(recording.path)})` : ""}</li>`).join("")}</ul>` : "<p class='meta'>本题暂无录音记录。可以进入口语学习中心再录一次。</p>"}
                </section>
                ${model ? `
                  <section class="study-section">
                    <h3>高分参考答案</h3>
                    <div class="status-strip">
                      <span class="tag">${escapeHtml(sourceLabelForReview(model.source))}</span>
                      ${model.generatedByAI ? "<span class='tag warn'>AI 参考</span>" : "<span class='tag ok'>原始资料</span>"}
                    </div>
                    <div class="model-essay">${escapeHtml(model.modelAnswer)}</div>
                  </section>
                  <section class="study-section">
                    <h3>可背表达</h3>
                    <div class="phrase-chips">${phrases.map((phrase) => `<span class="tag">${escapeHtml(phrase.expression)}：${escapeHtml(phrase.meaning)}</span>`).join("") || "<span class='meta'>暂无表达标签。</span>"}</div>
                  </section>
                  <button type="button" class="secondary" data-speaking-tarea="${escapeHtml(studyItem?.tarea || task.taskNumber || 1)}" data-open-speaking-study="${escapeHtml(studyItem?.id || "")}">进入口语学习中心再练一次</button>
                ` : "<p class='meta'>此口语任务暂未关联口语学习中心参考答案。</p>"}
              </article>
            `;
          }).join("")}
        </section>
      `;
    }

    renderWritingReview(results) {
      const writingTaskIds = results.taskIds?.writing || [];
      const writingTasks = new Map(this.getAllTasks("writing").map((task) => [task.id, task]));
      const ids = writingTaskIds.length ? writingTaskIds : Object.keys(results.writing || {});
      if (!ids.length) {
        return `<section class="result-panel"><h2>${MODULE_LABELS.writing}</h2><p class="meta">暂无写作任务可复盘。</p></section>`;
      }
      return `
        <section class="review-section writing-review-section">
          <h2>${MODULE_LABELS.writing}</h2>
          <p class="meta">以下范文与逐句分析只在提交后的复盘页显示，考试作答过程中不会出现。</p>
          ${ids.map((taskId, idx) => {
            const task = writingTasks.get(taskId) || {};
            const draft = results.writing?.[taskId]?.text || "";
            const model = this.getWritingModel(task.modelEssayId || task.writingStudyLinks?.modelEssayId);
            const analysis = model ? this.getWritingAnalysis(model.id) : null;
            return `
              <article class="review-card writing-review-card">
                <div class="review-head">
                  <strong>${idx + 1}. ${escapeHtml(task.title || taskId)}</strong>
                  <span class="tag">${wordCount(draft)} 词</span>
                </div>
                <section class="study-section">
                  <h3>我的作文</h3>
                  <div class="model-essay">${escapeHtml(draft || "未提交写作文本。")}</div>
                </section>
                ${model ? `
                  <section class="study-section">
                    <h3>高分参考范文</h3>
                    <div class="status-strip">
                      <span class="tag">${escapeHtml(model.wordLimit || "")}</span>
                      <span class="tag">${escapeHtml(modelSourceLabel(model.source))}</span>
                      ${model.generatedByAI ? "<span class='tag warn'>AI 高分参考</span>" : "<span class='tag ok'>原始范文</span>"}
                    </div>
                    <div class="model-essay">${escapeHtml(model.modelEssay)}</div>
                  </section>
                  <section class="study-section">
                    <h3>范文结构</h3>
                    <div class="structure-line">${(model.structureSummary || []).map((part) => `<span>${escapeHtml(part)}</span>`).join("")}</div>
                  </section>
                  <section class="study-section">
                    <h3>可借鉴表达</h3>
                    <div class="phrase-chips">${(model.reusableExpressions || []).map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join("")}</div>
                  </section>
                  ${analysis ? `
                    <details class="analysis-card">
                      <summary>查看首句精析示例</summary>
                      ${this.renderReviewSentenceAnalysis(analysis.sentences?.[0])}
                    </details>
                    <button type="button" class="secondary" data-open-writing-study="${model.id}">进入作文学习中心查看完整逐句分析</button>
                  ` : ""}
                ` : "<p class='meta'>此写作任务暂未关联参考范文。</p>"}
              </article>
            `;
          }).join("")}
        </section>
      `;
    }

    renderReviewSentenceAnalysis(item) {
      if (!item) return "<p class='meta'>暂无句子分析。</p>";
      return `
        <div class="analysis-content">
          <p><strong>句子：</strong>${escapeHtml(item.sentence)}</p>
          <p><strong>中文意思：</strong>${escapeHtml(item.chineseMeaning)}</p>
          <p><strong>句子功能：</strong>${escapeHtml(item.functionInEssay)}</p>
          <p><strong>可替换模板：</strong>${escapeHtml(item.replaceableTemplate)}</p>
          <p><strong>仿写句：</strong>${escapeHtml(item.imitationSentence)}</p>
        </div>
      `;
    }

    getWritingModel(modelId) {
      return (this.data.writing_models?.models || []).find((model) => model.id === modelId) || null;
    }

    getWritingAnalysis(modelId) {
      return (this.data.writing_sentence_analysis?.analyses || []).find((analysis) => analysis.modelEssayId === modelId) || null;
    }

    getSpeakingStudyItem(itemId) {
      return (this.data.speaking_study?.items || []).find((item) => item.id === itemId) || null;
    }

    getSpeakingModel(modelId) {
      return (this.data.speaking_models?.models || []).find((model) => model.id === modelId) || null;
    }

    getSpeakingPhrases(item) {
      const ids = new Set(item?.phraseIds || []);
      const all = this.data.speaking_phrase_bank?.phrases || [];
      const direct = all.filter((phrase) => ids.has(phrase.id));
      if (direct.length) return direct;
      return all.filter((phrase) => String(phrase.category || "").includes(`Tarea ${item?.tarea}`));
    }

    downloadText(filename, text) {
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = el("a", { href: url, download: filename });
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    }

    destroyRuntime() {
      this.audioPlayers.forEach((player) => player.destroy());
      this.audioPlayers = [];
      if (this.tick) {
        clearInterval(this.tick);
        this.tick = null;
      }
      Object.values(this.localTimers).forEach(clearInterval);
      this.localTimers = {};
    }
  }

  window.SieleExamEngine = ExamEngine;
})();
