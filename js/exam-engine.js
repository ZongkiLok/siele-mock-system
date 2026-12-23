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
    if (status === "file") return "音频文件";
    if (status === "tts") return "机器朗读";
    if (status === "mixed") return "混合";
    return status || "未标记";
  }

  function modelSourceLabel(source) {
    if (source === "original_model") return "原始范文";
    if (source === "original_prompt_ai_model") return "模拟题 AI 练习参考";
    if (source === "ai_generated_full") return "AI 生成完整练习";
    return source || "未标记";
  }

  function sourceLabelForReview(source) {
    if (source === "original_md") return "原始 MD";
    if (source === "original_prompt_ai_completed_model") return "模拟题 AI 模拟范文";
    if (source === "exam_set_imported_ai_completed_model") return "套题导入 AI 复盘";
    if (source === "ai_generated_full") return "AI 生成完整练习";
    return source || "未标记";
  }

  const variants = {Global:MODULE_ORDER,S1:["reading","listening"],S2:["reading","writing"],S3:["listening","speaking"],S4:["speaking"],S5:["writing","speaking"],CL:["reading"],CA:["listening"],EIE:["writing"]};
  const units = q => Array.isArray(q.answer) ? q.answer.length : 1;
  const size = task => task.questions?.reduce((n,q)=>n+units(q),0) || 1;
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
      if (this.session?.sequence && !this.session.sequence.includes(module)) return [];
      if (!examSet) return all;
      const ids = new Set(examSet[setTaskKey(module)] || []);
      return all.filter(task => ids.has(task.id));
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
      const setCards = examSets.map(set=>`
        <section class="exam-line" data-kind="mock">
          <b>${set.id.slice(-2)}</b>
          <div><h3>${escapeHtml(set.title)}</h3><small>AI 模拟练习 · 本机合成语音</small></div>
          <span>阅读 ${set.questionCounts.reading} 题　听力 ${set.questionCounts.listening} 题　写作 ${set.taskCounts.writing}　口语 ${set.taskCounts.speaking}</span>
          <button data-start-set="${set.id}">开始练习</button>
        </section>`).join("");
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
              <div class="metric"><strong>${questionCount || aiCount}</strong><span>${questionCount ? "题目记录" : "AI 模拟任务"}</span></div>
            </div>
            <button type="button" class="secondary" data-start-module="${module}">单项训练</button>
          </section>
        `;
      }).join("");

      this.app.innerHTML = `
        <main class="home exam-hub">
          <header class="module-head"><div><h1>${ReaderKit.icons["clipboard-list"]} 题库</h1><p>${examSets.length} 组模拟练习 · 题干和选项重复较多，适合熟悉流程。答案尚未逐一审校</p></div>
          <div><button data-training-center>返回训练中心</button><button data-results>查看结果</button><button class="primary" data-resume ${this.session?"":"disabled"}>继续上次进度</button></div></header>
          <div class="segments exam-switch"><button data-view="all">全部套题</button><button data-view="single">单项训练</button></div>
          <p><label>模拟组合 <select data-variant>${Object.entries(variants).map(([key,list])=>`<option value="${key}">${key} · ${list.map(m=>MODULE_LABELS[m].slice(0,2)).join("＋")}</option>`).join("")}</select></label>　CL、CA、EIE 单项为自定训练。时间和播放次数为练习设置，与官方考试有差异。</p>
          <section class="exam-lines">${setCards}</section>
          <section class="module-grid" hidden>${cards}</section>
          <div class="inline-actions"><button data-writing-study>作文学习中心</button><button data-speaking-study>口语学习中心</button></div>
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
              <h2>设置</h2><button type="button" class="danger" data-reset>清空记录</button>
              <div class="settings-list">
                <label><input type="checkbox" data-setting="showTimer" ${settings.showTimer ? "checked" : ""}> 显示计时器</label>
                <label><input type="checkbox" data-setting="showAnswersInPractice" ${settings.showAnswersInPractice ? "checked" : ""}> 训练模式允许复盘答案</label>
                <label><input type="checkbox" data-setting="strictExamMode" ${settings.strictExamMode ? "checked" : ""}> 限时练习（锁定已完成任务，每条听力最多两次）</label>
                <label>听力播放次数 <input type="number" min="0" max="5" data-setting-number="listeningPlayLimit" value="${Number(settings.listeningPlayLimit ?? 2)}"></label>
              </div>
            </article>
          </section>
        </main>
      `;

      const filters=this.app.querySelectorAll("[data-view]");
      filters.forEach(b=>b.onclick=()=>{
        const v=b.dataset.view;
        filters.forEach(x=>x.setAttribute("aria-pressed",x===b));
        this.app.querySelector(".exam-lines").hidden=v==="single";
        this.app.querySelector(".module-grid").hidden=v!=="single";
        this.app.querySelectorAll(".exam-line").forEach(el=>el.hidden=v!=="all"&&v!==el.dataset.kind);
      });
      filters[0].click();
      this.app.querySelector("[data-results]").addEventListener("click", () => this.renderResults());
      this.app.querySelector("[data-training-center]").addEventListener("click", () => window.SpanishTrainingCenter?.show("home"));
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
        button.addEventListener("click", () => this.startExamSet(button.dataset.startSet, this.app.querySelector("[data-variant]").value));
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

    renderWritingStudy() { window.SpanishTrainingCenter.show("writing"); }
    renderSpeakingStudy(options={}) { window.SpanishTrainingCenter.show("speaking",{id:options.itemId}); }

    startExamSet(setId, variant="Global") {
      if(this.session && !confirm("开始新卷将替换当前续考入口，旧作答保留在本机。继续吗？"))return;
      const strict = !!window.SieleStorage.getSettings().strictExamMode;
      const sequence=variants[variant];
      const examSet = this.getExamSet(setId);
      if (!examSet) return;
      const first = sequence.find((module) => (examSet[setTaskKey(module)] || []).length);
      this.session = {
        mode: "set",
        examSetId: setId,
        setTitle: examSet.title+" · "+variant,
        sequence, strict, attempt:crypto.randomUUID(), intro:true,
        module: first || "reading",
        index: 0,
        startedAt: new Date().toISOString(),
        deadlines: {},
        completedModules: [],
      };

      this.saveSession();
      this.renderExam();
    }

    startFull() {
      this.startExamSet(this.getExamSets()[0]?.id);
    }

    startModule(module, mode) {
      if(this.session && !confirm("替换当前续考入口并开始单项练习？"))return;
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
      const minutes = this.session.strict&&module==="speaking"?15:Number(this.data[module]?.timeLimitMinutes || 30);
      if (!this.session.deadlines[module]) {
        this.session.deadlines[module] = Date.now() + minutes * 60 * 1000;
      }
    }

    key(id) { return this.session?.attempt ? this.session.attempt+"_"+id : id; }
    locked() { return this.session.strict && this.session.module!=="writing"; }
    missing(task) {
      if(!task.questions?.length)return this.isTaskAnswered(task)?0:1;
      return task.questions.reduce((sum,q)=>{
        const value=window.SieleStorage.getAnswer(this.key(task.id),q.id);
        return sum+Math.max(0,units(q)-(Array.isArray(value)?value.length:Number(!!value)));
      },0);
    }
    introduction(tasks){
      this.destroyRuntime();
      const m=this.session.module;
      const strict=this.session.strict;
      this.app.innerHTML=`<main class="home exam-hub" style="max-width:760px;margin:8vh auto">
        <p>${escapeHtml(this.session.setTitle)} · ${strict?"限时练习":"自由练习"}</p>
        <h1>${MODULE_LABELS[m]}</h1>
        <h2>${tasks.length} tareas · ${tasks.reduce((n,t)=>n+size(t),0)} 项 · ${strict&&m==="speaking"?15:this.data[m].timeLimitMinutes} 分钟</h2>
        <p>${this.locked()?"点击下一任务后不能返回。":"可在任务之间切换。"}开始后计时，刷新不会重置时间。</p>
        <p>${({reading:"对照左侧材料作答。题号可定位到当前任务内的问题。",listening:strict?"每条音轨最多播放两次，不支持暂停或拖动。刷新会中断本次播放。":"可查看文字稿、暂停或重新播放。",writing:"两篇共用考试时间，草稿保存在本机。",speaking:"口语采用本地练习节奏。请先确认麦克风可用，录音只保存在本机。"})[m]}</p>
        ${m==="writing"&&this.session.completedModules.includes("listening")?"<p>可先休息 15 分钟。点击开始后才计算写作时间。</p>":""}
        <p>个人练习 · 题目待复核，成绩仅作参考。</p>
        <button data-home>返回题库</button> <button data-begin class="primary">开始 · Empezar</button></main>`;
      this.app.querySelector("[data-home]").onclick=()=>this.renderHome();
      if(m==="listening"||m==="speaking")workshop.checkSound(this.app,m==="speaking");
      this.app.querySelector("[data-begin]").onclick=()=>{
        this.session.intro=false;
        this.startTimerForModule(m);
        this.renderExam();
      };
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
      if(this.session.intro)return this.introduction(tasks);
      this.session.index = Math.max(0, Math.min(this.session.index || 0, tasks.length - 1));
      this.saveSession();
      this.destroyRuntime();

      const task = this.getCurrentTask();
      const settings = window.SieleStorage.getSettings();
      const progress = Math.round(((this.session.index + 1) / tasks.length) * 100);
      const setLine = this.session.setTitle ? `${this.session.setTitle} / ` : "";
      this.app.innerHTML = `
        <style>
          @media(min-width:1025px) and (min-height:590px){
            .exam{height:100dvh;min-height:0}
            .exam :is(.question-nav,[data-role="workspace"]){min-height:0;min-width:0;overflow:auto}
            .exam .workspace{height:100%}
            .exam .pane{overscroll-behavior:contain}
            .exam .question-block{scroll-margin-top:120px}
          }
          .exam :is(.pane-header,.exam-bottombar){background:var(--panel);color:var(--ink)}
          .exam .writer-tools{flex-wrap:wrap}
          .exam .writer-tools button{padding:6px 10px}
          .exam .material-text{line-height:1.75}
          .exam .nav-cell.answered:not(.active){box-shadow:inset 0 -3px 0 #30795c}
          .exam .audio-player input{min-width:0}
        </style>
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
              <button type="button" class="${window.SieleStorage.isMarked(this.key(task.id)) ? "warning" : ""}" data-mark>标记 Tarea</button>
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
      if(this.session.module==="writing"){
        this.app.querySelector(".writer-tools").prepend(el("span",{text:"建议 "+task.minWords+"–"+task.maxWords+" 词"}));
      }
      const updateProgress=()=>{
        this.app.querySelectorAll("[data-scroll-q]").forEach(b=>{
          const answer=window.SieleStorage.getAnswer(this.key(task.id),b.dataset.scrollQ);
          b.classList.toggle("answered",Array.isArray(answer)?answer.length>0:!!answer);
        });
      };
      this.app.querySelector(".exam-main").addEventListener("change",updateProgress);
      updateProgress();
      window.scrollTo(0,0);
      if(this.locked()){
        this.app.querySelector("[data-prev]").disabled=true;
        this.app.querySelectorAll("[data-jump]").forEach(b=>b.disabled=true);
      }
      if(this.session.strict) this.app.querySelectorAll(".source-actions,.status-strip,.transcript-box,[data-mark],[data-export-writing]").forEach(n=>n.remove());
      this.startTicking();
    }

    navCell(task, idx) {
      const answered = this.isTaskAnswered(task) ? "answered" : "";
      const marked = window.SieleStorage.isMarked(this.key(task.id)) ? "marked" : "";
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
        window.SieleStorage.toggleMark(this.key(this.getCurrentTask().id));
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
      if(this.locked() && (step!==1 || !confirm("本任务还剩 "+this.missing(this.getCurrentTask())+" 项未作答。继续后无法返回，确认继续？")))return;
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
          if (!this.session.strict && audioItem.transcript) {
            const details = el("details", { class: "transcript-box" });
            details.innerHTML = `<summary>查看听力原文</summary><pre>${escapeHtml(audioItem.transcript)}</pre>`;
            block.appendChild(details);
          }
          host.appendChild(block);
          if (audioItem.audioPath) {
            setTimeout(() => {
              if(!audioHost.isConnected)return;
              const settings = window.SieleStorage.getSettings();
              const playerItem = {
                id: this.key(task.id)+"_"+audioItem.id,
                strict:this.session.strict, synthetic:!!audioItem.cues?.length,
                audioMode: audioItem.audioMode || (audioItem.audioPath ? "file" : "tts"),
                audio: audioItem.audioPath,
                audioPath: audioItem.audioPath,
                ttsText: audioItem.ttsText || audioItem.transcript || "",
                ttsLang: audioItem.ttsLang || "es-ES",
                playLimit: this.session.strict ? 2 : Number(settings.listeningPlayLimit ?? audioItem.playLimit ?? 2),
              };
              this.audioPlayers.push(new window.SieleAudioPlayer(audioHost, playerItem));
            }, 0);
          } else {
            setTimeout(() => {
              if(!audioHost.isConnected)return;
              const settings = window.SieleStorage.getSettings();
              const playerItem = {
                id: this.key(task.id)+"_"+audioItem.id,
                strict:this.session.strict, synthetic:!!audioItem.cues?.length,
                audioMode: "tts",
                ttsText: audioItem.ttsText || audioItem.transcript || "",
                ttsLang: audioItem.ttsLang || "es-ES",
                playLimit: this.session.strict ? 2 : Number(settings.listeningPlayLimit ?? audioItem.playLimit ?? 2),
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
            <span class="tag">AI 模拟练习</span>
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
        block.innerHTML = `<h3>练习记录</h3><textarea class="note-box" placeholder="可在这里记录练习笔记。">${escapeHtml(window.SieleStorage.getAnswer(this.key(task.id), "open_note") || "")}</textarea>`;
        const note = block.querySelector("textarea");
        note.addEventListener("input", () => window.SieleStorage.setAnswer(this.key(task.id), "open_note", note.value));
        list.appendChild(block);
        return list;
      }
      questions.forEach((q, idx) => list.appendChild(this.renderQuestion(task, q, idx)));
      return list;
    }

    renderQuestion(task, q, idx) {
      const block = el("div", { class: "question-block", id: q.id });
      block.appendChild(el("h3", { text: `${idx + 1}. ${q.question || "Seleccione la respuesta correcta."}` }));
      const saved = window.SieleStorage.getAnswer(this.key(task.id), q.id);
      if (q.type === "single_choice" || q.type === "matching") {
        const options = el("div", { class: "options" });
        (q.options || []).forEach((option) => {
          const labelValue = optionLabel(option);
          const id = `${task.id}_${q.id}_${labelValue}`;
          const label = el("label", { class: "option", for: id });
          const input = el("input", { id, type: "radio", name: `${task.id}_${q.id}`, value: labelValue });
          if (normalizeAnswer(saved) === normalizeAnswer(labelValue)) input.checked = true;
          input.addEventListener("change", () => window.SieleStorage.setAnswer(this.key(task.id), q.id, labelValue));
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
            if(next.length>units(q)){input.checked=false;return}
            window.SieleStorage.setAnswer(this.key(task.id), q.id, next);
          });
          label.append(input, el("span", { text: `${labelValue}. ${optionText(option)}` }));
          options.appendChild(label);
        });
        block.appendChild(options);
      } else {
        const input = el("textarea", { class: "answer-input" });
        input.value = saved || "";
        input.addEventListener("input", () => window.SieleStorage.setAnswer(this.key(task.id), q.id, input.value));
        block.appendChild(input);
      }
      return block;
    }

    renderWriting(task) {
      const wrapper = el("div", { class: "workspace single" });
      const pane = el("article", { class: "pane" });
      const draft = window.SieleStorage.getWriting(this.key(task.id));
      pane.innerHTML = `
        <div class="pane-header">
          <h2>${escapeHtml(task.title)}</h2>
          <div class="status-strip">
            <span class="tag">建议 ${task.minWords || 0}-${task.maxWords || 0} 词</span>
            <span class="tag">建议 ${task.timeLimitMinutes || 30} 分钟</span>
            ${task.generatedByAI ? "<span class='tag warn'>AI 模拟</span>" : "<span class='tag ok'>原始提取</span>"}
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
      textarea.spellcheck=!this.session.strict;
      for(const ch of "áéíóúüñ¿¡"){
        const b=el("button",{type:"button",text:ch});
        b.onclick=()=>{textarea.setRangeText(ch,textarea.selectionStart,textarea.selectionEnd,"end");textarea.focus();textarea.dispatchEvent(new Event("input"))};
        pane.querySelector(".writer-tools").append(b);
      }
      textarea.addEventListener("input", () => {
        window.SieleStorage.setWriting(this.key(task.id), textarea.value);
        counter.textContent = wordCount(textarea.value);
        counter.style.color=+counter.textContent<task.minWords||+counter.textContent>task.maxWords?"var(--accent)":"inherit";
      });
      pane.querySelector("[data-export-writing]").addEventListener("click", () => {
        this.downloadText(`${task.id}.txt`, textarea.value || "");
      });
      wrapper.appendChild(pane);
      return wrapper;
    }

    renderSpeaking(task) {
      task={...task,attempt:this.session.attempt,preparationSeconds:({2:90,5:120})[task.taskNumber]||task.preparationSeconds};
      const wrapper = el("div", { class: "workspace" });
      const left = el("article", { class: "pane" });
      left.innerHTML = `
        <div class="pane-header">
          <h2>${escapeHtml(task.title)}</h2>
          <div class="status-strip">
            <span class="tag">准备 ${task.preparationSeconds || 60} 秒</span>
            <span class="tag">作答 ${task.responseSeconds || 120} 秒</span>
            ${task.generatedByAI ? "<span class='tag warn'>AI 模拟</span>" : "<span class='tag ok'>原始提取</span>"}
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
        if(!right.isConnected)return;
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
      if(this.session?.module==="speaking")return window.SieleStorage.getRecordings().some(r=>r.itemId===task.id&&r.attempt===this.session.attempt);
      if (this.session?.module === "writing") return !!window.SieleStorage.getWriting(this.key(task.id)).trim();
      const answers = window.SieleStorage.getAnswers()[this.key(task.id)] || {};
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
        if(window.SieleStorage.getSettings().showTimer)node.textContent = fmtTime(left);
        if (left <= 0) {
          clearInterval(this.tick);
          this.finishModule(true);
        }
      };
      this.tick = setInterval(update, 500);
      update();
    }

    async finishModule(auto = false) {
      if (!this.session) return;
      const missing=this.getTasks(this.session.module).reduce((n,t)=>n+this.missing(t),0);
      if (!auto && !confirm("还有 "+missing+" 项未作答，确认提交并结束当前模块吗？")) return;
      if(this.recorder?.finished){
        clearInterval(this.tick);
        this.recorder.stop();
        this.app.querySelectorAll("button").forEach(button=>button.disabled=true);
        await this.recorder.finished;
      }
      this.session.elapsed ||= {};
      const current=this.session.module;
      const limit=(this.session.strict&&current==="speaking"?15:this.data[current].timeLimitMinutes)*60000;
      this.session.elapsed[current]=Math.min(limit,limit+Date.now()-this.session.deadlines[current]);
      const module = this.session.module;
      if (!this.session.completedModules.includes(module)) this.session.completedModules.push(module);
      if (this.session.mode === "full" || this.session.mode === "set") {
        const pos = this.session.sequence.indexOf(module);
        const next = this.session.sequence.slice(pos + 1).find((candidate) => this.getTasks(candidate).length);
        if (next) {
          this.session.module = next;
          this.session.index = 0;
          this.session.intro=true;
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
      const writing = Object.fromEntries(taskIds.writing.filter(id=>allWriting[this.key(id)]).map(id=>[id,allWriting[this.key(id)]]));
      const recordings = allRecordings.filter((recording) => taskIdSet.has(recording.itemId) && (!this.session?.attempt || recording.attempt===this.session.attempt));
      const review = { reading: [], listening: [] };
      ["reading", "listening"].forEach((module) => {
        let correct = 0;
        let total = 0;
        let unanswered = 0;
        this.getTasks(module).forEach((task) => {
          (task.questions || []).forEach((q) => {
            if (q.answer === undefined || q.answer === null || q.answer === "") return;
            total += units(q);
            const got = answers[this.key(task.id)]?.[q.id];
            const picks=Array.isArray(got)?[...new Set(got)] : got?[got]:[];
            unanswered += Math.max(0,units(q)-picks.length);
            const isCorrect = normalizeAnswer(got) === normalizeAnswer(q.answer);
            const points=picks.length>units(q)?0:picks.filter(v=>answerIncludes(q.answer,v)).length;
            correct+=points;
            review[module].push({
              module,
              taskId: task.id,
              taskTitle: task.title,
              questionId: q.id,
              question: q.question,
              options: q.options || [],
              answer: q.answer,
              myAnswer: got,
              isCorrect,points,units:units(q),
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
        taskIds,elapsed:this.session?.elapsed,
        scores,
        review,
        writing,
        recordings,
      };
    }

    renderResults(existing) {
      this.destroyRuntime();
      const results = existing || window.SieleStorage.getLastResults();
      if(!results){alert("暂无已提交的考试。");return}
      const scoreBox = (module) => {
        const score = results.scores?.[module] || { correct: 0, total: 0, unanswered: 0, percent: null };
        if(!score.total)return "";
        const rows=results.review[module];
        const breakdown=results.taskIds[module].map((id,i)=>{
          const group=rows.filter(r=>r.taskId===id);
          return "T"+(i+1)+"　"+group.reduce((n,r)=>n+(r.points??Number(r.isCorrect)),0)+"/"+group.reduce((n,r)=>n+(r.units||1),0);
        }).join("　 ·　");
        const pct = score.percent === null ? "无标准答案" : `${score.percent}%`;
        return `
          <section class="result-panel">
            <h2>${MODULE_LABELS[module]}</h2><p>${breakdown}</p>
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
          <div class="system-mark">RESULTADOS</div><p>本次按答对项统计，多选按命中项计。仅供练习，不折算官方成绩或等级。</p>
          <p>${Object.entries(results.elapsed||{}).map(([m,v])=>MODULE_LABELS[m]?.slice(0,2)+" "+fmtTime(v)).join("　")}</p>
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
                  <span>AI 模拟练习</span>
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
          <p class="meta">参考回答在提交后显示；考试作答过程中不会出现。</p>
          ${ids.map((taskId, idx) => {
            const task = speakingTasks.get(taskId) || {};
            const link = task.speakingStudyLinks || {};
            const studyItem = this.getSpeakingStudyItem(link.studyItemId);
            const model = studyItem?.modelAnswer ? {...studyItem, generatedByAI:true,source:"ai_generated_full"} : null;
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
                  ${taskRecordings.length ? `<ul class="plain-list">${taskRecordings.map((recording) => `<li>${escapeHtml(recording.filename || recording.fileName || "")} ${recording.path ? `(${escapeHtml(recording.path)})` : ""}</li>`).join("")}</ul>` : "<p class='meta'>本题暂无录音记录。可以前往口语专项再录一次。</p>"}
                </section>
                ${model ? `
                  <section class="study-section">
                    <h3>练习参考答案</h3>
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
                  <button type="button" class="secondary" data-speaking-tarea="${escapeHtml(studyItem?.tarea || task.taskNumber || 1)}" data-open-speaking-study="${escapeHtml(studyItem?.id || "")}">前往口语专项再练一次</button>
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
                    <h3>练习参考范文</h3>
                    <div class="status-strip">
                      <span class="tag">${escapeHtml(model.wordLimit || "")}</span>
                      <span class="tag">${escapeHtml(modelSourceLabel(model.source))}</span>
                      ${model.generatedByAI ? "<span class='tag warn'>AI 练习参考</span>" : "<span class='tag ok'>原始范文</span>"}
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
                    <button type="button" class="secondary" data-open-writing-study="${model.id}">前往写作专项</button>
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
      this.recorder?.stop(); this.recorder=null;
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
