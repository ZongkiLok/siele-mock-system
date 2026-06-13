(function () {
  const TABS = [
    ["tarea1", "Tarea 1"],
    ["tarea2", "Tarea 2 看图"],
    ["tarea3", "Tarea 3"],
    ["tarea4", "Tarea 4"],
    ["tarea5", "Tarea 5"],
    ["phrases", "表达库"],
    ["templates", "模板库"],
    ["themes", "主题库"],
    ["recordings", "我的录音"],
    ["review", "复盘建议"],
  ];

  function escapeHtml(value) {
    return String(value || "").replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    }[ch]));
  }

  function fmtTime(seconds) {
    const total = Math.max(0, Math.floor(seconds || 0));
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function stamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  }

  function list(items, className = "compact-list") {
    return `<ul class="${className}">${(items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }

  function sourceLabel(source) {
    if (source === "original_md") return "原始 MD";
    if (source === "original_prompt_ai_completed_model") return "原题 AI 补全范文";
    if (source === "exam_set_imported_ai_completed_model") return "套题导入 AI 复盘";
    if (source === "ai_generated_full") return "AI 生成完整练习";
    return source || "未标记";
  }

  function taskLabel(tarea) {
    return {
      1: "个人问答",
      2: "看图说话",
      3: "情境互动",
      4: "观点追问",
      5: "综合表达",
    }[Number(tarea)] || "口语任务";
  }

  function safeId(value) {
    return String(value || "item").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 120);
  }

  function practiceBox(config) {
    return window.SielePracticeBox ? window.SielePracticeBox.render(config) : "";
  }

  class SpeakingStudyRecorder {
    constructor(container, item) {
      this.container = container;
      this.item = item;
      this.mediaRecorder = null;
      this.stream = null;
      this.chunks = [];
      this.blob = null;
      this.blobUrl = "";
      this.startedAt = 0;
      this.durationTimer = null;
      this.countdownTimer = null;
      this.durationSeconds = 0;
      this.render();
    }

    render() {
      this.container.innerHTML = `
        <section class="speaking-recorder">
          <div class="recorder-head">
            <h3>录音练习区</h3>
            <span class="tag">Tarea ${Number(this.item.tarea || 0)}</span>
          </div>
          <div class="recorder-timers">
            <button type="button" data-prep>开始准备</button>
            <button type="button" data-response>开始作答计时</button>
            <span>倒计时：<strong data-countdown>--:--</strong></span>
            <span>录音：<strong data-duration>00:00</strong></span>
          </div>
          <div class="recorder-tools">
            <button type="button" class="primary" data-start>开始录音</button>
            <button type="button" data-pause disabled>暂停录音</button>
            <button type="button" data-resume disabled>继续录音</button>
            <button type="button" data-stop disabled>停止录音</button>
            <button type="button" data-download disabled>下载录音</button>
            <button type="button" data-server disabled>保存到 recordings/</button>
            <button type="button" class="danger" data-delete disabled>删除录音</button>
          </div>
          <p class="recorder-status" data-status>等待麦克风授权。</p>
          <audio controls data-playback></audio>
        </section>
      `;
      this.nodes = {
        prep: this.container.querySelector("[data-prep]"),
        response: this.container.querySelector("[data-response]"),
        countdown: this.container.querySelector("[data-countdown]"),
        duration: this.container.querySelector("[data-duration]"),
        start: this.container.querySelector("[data-start]"),
        pause: this.container.querySelector("[data-pause]"),
        resume: this.container.querySelector("[data-resume]"),
        stop: this.container.querySelector("[data-stop]"),
        download: this.container.querySelector("[data-download]"),
        server: this.container.querySelector("[data-server]"),
        delete: this.container.querySelector("[data-delete]"),
        status: this.container.querySelector("[data-status]"),
        playback: this.container.querySelector("[data-playback]"),
      };
      this.nodes.prep.addEventListener("click", () => this.startCountdown(this.item.preparationSeconds || 60));
      this.nodes.response.addEventListener("click", () => this.startCountdown(this.item.responseSeconds || 120));
      this.nodes.start.addEventListener("click", () => this.start());
      this.nodes.pause.addEventListener("click", () => this.pause());
      this.nodes.resume.addEventListener("click", () => this.resume());
      this.nodes.stop.addEventListener("click", () => this.stop());
      this.nodes.download.addEventListener("click", () => this.download());
      this.nodes.server.addEventListener("click", () => this.saveToServer());
      this.nodes.delete.addEventListener("click", () => this.delete());
    }

    filename() {
      return `speaking_study_tarea${Number(this.item.tarea || 0)}_${this.item.id}_${stamp()}.webm`;
    }

    pickMimeType() {
      const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
      return types.find((type) => window.MediaRecorder?.isTypeSupported?.(type)) || "";
    }

    startCountdown(seconds) {
      if (this.countdownTimer) clearInterval(this.countdownTimer);
      const end = Date.now() + Number(seconds || 0) * 1000;
      const update = () => {
        const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        this.nodes.countdown.textContent = fmtTime(left);
        if (left <= 0) clearInterval(this.countdownTimer);
      };
      update();
      this.countdownTimer = setInterval(update, 250);
    }

    async start() {
      if (!navigator.mediaDevices || !window.MediaRecorder) {
        this.nodes.status.textContent = "当前浏览器不支持 MediaRecorder。请使用 Chrome、Edge 或 Safari 新版本。";
        return;
      }
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.chunks = [];
        this.blob = null;
        this.blobUrl = "";
        this.currentFilename = this.filename();
        this.mediaRecorder = new MediaRecorder(this.stream, { mimeType: this.pickMimeType() });
        this.mediaRecorder.addEventListener("dataavailable", (event) => {
          if (event.data && event.data.size > 0) this.chunks.push(event.data);
        });
        this.mediaRecorder.addEventListener("stop", () => this.finishRecording());
        this.mediaRecorder.start();
        this.startedAt = Date.now();
        this.durationSeconds = 0;
        this.durationTimer = setInterval(() => {
          this.durationSeconds = Math.floor((Date.now() - this.startedAt) / 1000);
          this.nodes.duration.textContent = fmtTime(this.durationSeconds);
        }, 500);
        this.nodes.start.disabled = true;
        this.nodes.pause.disabled = typeof this.mediaRecorder.pause !== "function";
        this.nodes.resume.disabled = true;
        this.nodes.stop.disabled = false;
        this.nodes.download.disabled = true;
        this.nodes.server.disabled = true;
        this.nodes.delete.disabled = true;
        this.nodes.status.innerHTML = '<span class="recording-dot"></span>正在录音...';
      } catch (error) {
        this.nodes.status.textContent = `无法启动录音：${error.message}`;
      }
    }

    pause() {
      if (this.mediaRecorder?.state === "recording" && typeof this.mediaRecorder.pause === "function") {
        this.mediaRecorder.pause();
        this.nodes.pause.disabled = true;
        this.nodes.resume.disabled = false;
        this.nodes.status.textContent = "录音已暂停。";
      }
    }

    resume() {
      if (this.mediaRecorder?.state === "paused" && typeof this.mediaRecorder.resume === "function") {
        this.mediaRecorder.resume();
        this.nodes.pause.disabled = false;
        this.nodes.resume.disabled = true;
        this.nodes.status.innerHTML = '<span class="recording-dot"></span>继续录音...';
      }
    }

    stop() {
      if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") this.mediaRecorder.stop();
    }

    finishRecording() {
      if (this.durationTimer) clearInterval(this.durationTimer);
      this.blob = new Blob(this.chunks, { type: this.mediaRecorder?.mimeType || "audio/webm" });
      this.stream?.getTracks().forEach((track) => track.stop());
      this.blobUrl = URL.createObjectURL(this.blob);
      this.nodes.playback.src = this.blobUrl;
      this.nodes.start.disabled = false;
      this.nodes.pause.disabled = true;
      this.nodes.resume.disabled = true;
      this.nodes.stop.disabled = true;
      this.nodes.download.disabled = false;
      this.nodes.server.disabled = false;
      this.nodes.delete.disabled = false;
      const entry = window.SieleStorage?.addSpeakingStudyRecording?.({
        sourceItemId: this.item.id,
        tarea: Number(this.item.tarea || 0),
        title: this.item.title,
        fileName: this.currentFilename,
        blobUrl: this.blobUrl,
        durationSeconds: this.durationSeconds,
        savedBy: "browser",
      });
      this.currentRecordingId = entry?.recordingId || "";
      this.nodes.status.textContent = `录音完成：${this.currentFilename}`;
    }

    download() {
      if (!this.blob) return;
      const url = URL.createObjectURL(this.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = this.currentFilename || this.filename();
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      this.nodes.status.textContent = `已触发下载：${link.download}`;
    }

    async saveToServer() {
      if (!this.blob) return;
      if (location.protocol === "file:") {
        this.nodes.status.textContent = "直接打开 HTML 时不能自动写入项目目录。请下载后放入 recordings/，或运行 node server.js。";
        return;
      }
      try {
        const filename = this.currentFilename || this.filename();
        const response = await fetch(`/api/recordings?filename=${encodeURIComponent(filename)}`, {
          method: "POST",
          headers: { "Content-Type": this.blob.type || "audio/webm" },
          body: this.blob,
        });
        if (!response.ok) throw new Error(await response.text());
        const result = await response.json();
        window.SieleStorage?.addSpeakingStudyRecording?.({
          sourceItemId: this.item.id,
          tarea: Number(this.item.tarea || 0),
          title: this.item.title,
          fileName: result.filename,
          path: result.path,
          durationSeconds: this.durationSeconds,
          savedBy: "server",
        });
        this.nodes.status.textContent = `已保存到 ${result.path}`;
      } catch (error) {
        this.nodes.status.textContent = `服务器保存失败：${error.message}`;
      }
    }

    delete() {
      if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
      if (this.currentRecordingId) window.SieleStorage?.deleteSpeakingStudyRecording?.(this.currentRecordingId);
      this.blob = null;
      this.blobUrl = "";
      this.nodes.playback.removeAttribute("src");
      this.nodes.download.disabled = true;
      this.nodes.server.disabled = true;
      this.nodes.delete.disabled = true;
      this.nodes.status.textContent = "已删除当前录音记录。";
    }
  }

  class SpeakingStudyCenter {
    constructor(app, data, options = {}) {
      this.app = app;
      this.data = data;
      this.onHome = options.onHome || (() => {});
      this.activeTab = options.tab || "tarea1";
      this.selectedItemId = options.itemId || "";
      this.phraseCategory = "all";
      this.recorders = [];
    }

    get items() {
      return this.data.speaking_study?.items || [];
    }

    get phrases() {
      return this.data.speaking_phrase_bank?.phrases || [];
    }

    get templates() {
      return this.data.speaking_templates?.templates || [];
    }

    get themes() {
      return this.data.speaking_themes?.themes || [];
    }

    get analyses() {
      return this.data.speaking_sentence_analysis?.analyses || [];
    }

    get models() {
      return this.data.speaking_models?.models || [];
    }

    render(options = {}) {
      if (options.tab) this.activeTab = options.tab;
      if (options.itemId) this.selectedItemId = options.itemId;
      this.app.innerHTML = `
        <main class="study-page speaking-study-page">
          <header class="study-hero speaking-hero">
            <div>
              <div class="system-mark">SPEAKING STUDY</div>
              <h1>口语学习中心 / Speaking Study Center</h1>
              <p>真题分类、看图说话、高分答案、逐句拆解、表达积累、抄写默写和录音复盘集中练习。</p>
            </div>
            <div class="home-actions">
              <button type="button" data-speaking-home>返回首页</button>
              <button type="button" class="primary" data-speaking-tab="tarea2">练看图说话</button>
            </div>
          </header>
          <nav class="study-tabs speaking-top-tabs">
            ${TABS.map(([id, label]) => `<button type="button" class="${id === this.activeTab ? "active" : ""}" data-speaking-tab="${id}">${label}</button>`).join("")}
          </nav>
          <section class="study-body" data-speaking-body></section>
        </main>
      `;
      this.app.querySelector("[data-speaking-home]").addEventListener("click", () => this.onHome());
      this.app.querySelectorAll("[data-speaking-tab]").forEach((button) => {
        button.addEventListener("click", () => {
          this.activeTab = button.getAttribute("data-speaking-tab");
          this.selectedItemId = "";
          this.render();
        });
      });
      this.renderActiveTab();
    }

    renderActiveTab() {
      const body = this.app.querySelector("[data-speaking-body]");
      const renderers = {
        tarea1: () => this.renderTarea(1),
        tarea2: () => this.renderTarea(2),
        tarea3: () => this.renderTarea(3),
        tarea4: () => this.renderTarea(4),
        tarea5: () => this.renderTarea(5),
        phrases: () => this.renderPhrases(),
        templates: () => this.renderTemplates(),
        themes: () => this.renderThemes(),
        recordings: () => this.renderRecordings(),
        review: () => this.renderReviewTips(),
      };
      body.innerHTML = (renderers[this.activeTab] || renderers.tarea1)();
      this.bindActiveTab(body);
      window.SielePracticeBox?.bindAll(body);
      this.bindRecorders(body);
    }

    renderTarea(tarea) {
      const items = this.items.filter((item) => Number(item.tarea) === Number(tarea));
      const selected = items.find((item) => item.id === this.selectedItemId) || items[0];
      return `
        <section class="speaking-tarea-panel">
          <div class="speaking-current-bar">
            <div>
              <h2>当前：Tarea ${tarea} ${escapeHtml(taskLabel(tarea))}</h2>
              <p class="meta">${items.length} 道学习题。题目横向滚动选择，主体区域集中显示题目、图片、参考答案和逐句拆解。</p>
            </div>
            <span class="tag ${selected?.source === "original_md" ? "ok" : "warn"}">${escapeHtml(sourceLabel(selected?.source))}</span>
          </div>
          <div class="speaking-task-carousel" aria-label="Tarea ${tarea} 题目选择">
            ${items.map((item, idx) => this.renderTaskPill(item, idx, selected?.id)).join("")}
          </div>
          ${selected ? this.renderItemDetail(selected) : "<p class='meta'>暂无题目。</p>"}
        </section>
      `;
    }

    renderTaskPill(item, idx, selectedId) {
      const theme = (item.themes || [])[0] || taskLabel(item.tarea);
      const short = String(item.title || `Tarea ${item.tarea}`).replace(/^SIELE B2 模拟套题 \d+\s*-\s*/i, "");
      return `
        <button type="button" class="speaking-task-pill ${item.id === selectedId ? "active" : ""}" data-speaking-item="${escapeHtml(item.id)}">
          <strong>${idx + 1}. ${escapeHtml(short)}</strong>
          <span>${escapeHtml(theme)}</span>
          <small>${item.imagePath ? "有图" : "无图"} · ${item.source === "original_md" ? "原始 MD" : "复盘/补全"}</small>
        </button>
      `;
    }

    renderItemDetail(item) {
      const analyses = this.getAnalyses(item);
      const phraseRows = this.getPhrasesFor(item);
      const replaceableTemplates = analyses
        .map((row) => row.replaceableTemplate)
        .filter(Boolean)
        .filter((value, idx, arr) => arr.indexOf(value) === idx)
        .slice(0, 8);
      return `
        <div class="speaking-main-layout">
          <article class="speaking-content-main">
            <section class="study-card speaking-hero-card">
              <div class="study-card-head">
                <div>
                  <h2>${escapeHtml(item.title)}</h2>
                  <p class="meta">Tarea ${Number(item.tarea)} / ${escapeHtml(taskLabel(item.tarea))}</p>
                </div>
                <span class="tag ${item.generatedByAI ? "warn" : "ok"}">${escapeHtml(sourceLabel(item.source))}</span>
              </div>
              <div class="status-strip">
                <span class="tag">准备 ${Number(item.preparationSeconds || 0)} 秒</span>
                <span class="tag">作答 ${Number(item.responseSeconds || 0)} 秒</span>
                ${(item.themes || []).map((theme) => `<span class="tag">${escapeHtml(theme)}</span>`).join("")}
              </div>
              <section class="study-section">
                <h3>题目要求</h3>
                <p>${escapeHtml(item.prompt)}</p>
              </section>
            </section>

            ${item.imagePath ? `
              <section class="study-card speaking-image-card">
                <h2>Tarea 2 图片材料</h2>
                <figure class="speaking-image-wrap">
                  <img src="${escapeHtml(item.imagePath)}" alt="${escapeHtml(item.title)}" class="speaking-image" data-image-open="${escapeHtml(item.imagePath)}">
                  <figcaption>点击图片可放大查看。</figcaption>
                </figure>
              </section>
            ` : item.imageMissing ? `
              <section class="study-card speaking-image-card">
                <p class="tag warn">图片缺失，已保留题目待补图。</p>
              </section>
            ` : ""}

            <section class="study-card speaking-model-answer-card" data-practice-source-view="${item.id}">
              <div class="study-card-head">
                <div>
                  <h2>高分参考答案</h2>
                  <p class="meta">西语原文为训练参考，不是官方满分答案。</p>
                </div>
                <button type="button" data-fill-practice="${escapeHtml(item.id)}">加入抄写区</button>
              </div>
              <div class="practice-hideable">
                <div class="model-essay speaking-model-essay">${escapeHtml(item.modelAnswer)}</div>
                <details class="speaking-meaning">
                  <summary>显示中文提示</summary>
                  <p>${escapeHtml(item.chineseMeaning)}</p>
                </details>
              </div>
            </section>

            <section class="study-card speaking-analysis-card">
              <div class="study-card-head">
                <div>
                  <h2>逐句拆解</h2>
                  <p class="meta">默认展开第一句，其余句子折叠，背诵时逐句打开即可。</p>
                </div>
                <span class="tag">${analyses.length} 句</span>
              </div>
              <div class="analysis-list speaking-sentence-analysis-list">
                ${analyses.slice(0, 18).map((row, idx) => this.renderSentenceAnalysis(row, idx)).join("")}
                ${analyses.length > 18 ? `<p class="meta">已显示前 18 句，共 ${analyses.length} 句。完整数据保存在 JSON 中。</p>` : ""}
              </div>
            </section>

            <section class="study-card speaking-phrase-summary-card">
              <div class="study-card-head">
                <h2>高频表达与模板</h2>
                <span class="tag">${phraseRows.length} 条表达</span>
              </div>
              <section class="study-section">
                <h3>好词好句</h3>
                <div class="phrase-chips speaking-phrase-chip-list">${phraseRows.map((phrase) => `<button type="button" data-copy="${escapeHtml(phrase.expression)}">${escapeHtml(phrase.expression)}</button>`).join("") || "<span class='meta'>暂无表达标签。</span>"}</div>
              </section>
              <section class="study-section">
                <h3>可替换模板</h3>
                <div class="template-chip-list">${replaceableTemplates.map((template) => `<span>${escapeHtml(template)}</span>`).join("") || "<span class='meta'>暂无模板。</span>"}</div>
              </section>
            </section>
          </article>

          <aside class="speaking-practice-sidebar">
            <div class="speaking-recorder-compact" data-speaking-recorder="${escapeHtml(item.id)}"></div>
            <div class="speaking-copy-memory-panel">
              ${practiceBox({
                module: "speaking_study",
                sourceItemId: item.id,
                title: "抄写记忆区 / Copy & Memory",
                sourceTitle: item.title,
                referenceText: item.modelAnswer,
                compareText: item.modelAnswer,
                chinesePrompt: item.chineseMeaning,
                keywordHint: (phraseRows.map((phrase) => phrase.expression).join(" / ") || (item.themes || []).join(" / ")),
                modes: ["copy", "memory", "imitation", "template_speaking", "oral_outline"],
                defaultMode: "copy",
                sourceTargetId: item.id,
                placeholder: "请在这里抄写、默写或仿写当前口语答案。练完后可以直接录音复盘。",
              })}
            </div>
          </aside>
        </div>
      `;
    }

    renderSentenceAnalysis(row, idx) {
      return `
        <details class="analysis-card speaking-sentence-card" ${idx === 0 ? "open" : ""}>
          <summary><span>句子 ${idx + 1}</span>${escapeHtml(row.sentence)}</summary>
          <div class="analysis-content">
            <p><strong>中文意思：</strong>${escapeHtml(row.chineseMeaning)}</p>
            <p><strong>句子功能：</strong>${escapeHtml(row.functionInAnswer)}</p>
            <p><strong>口语用法：</strong>${escapeHtml(row.speakingUse)}</p>
            <p><strong>语法点：</strong>${escapeHtml((row.grammarPoints || []).join(" / "))}</p>
            <p><strong>搭配：</strong>${escapeHtml((row.collocations || []).map((item) => item.phrase).join(" / "))}</p>
            <p><strong>可替换模板：</strong>${escapeHtml(row.replaceableTemplate)}</p>
            <p><strong>仿写句：</strong>${escapeHtml(row.imitationSentence)}</p>
            <div class="phrase-chips">
              ${(row.fixedExpressions || []).map((item) => `<span class="tag">${escapeHtml(item.expression)}：${escapeHtml(item.meaning)}</span>`).join("")}
            </div>
          </div>
        </details>
      `;
    }

    renderPhrases() {
      const categories = Array.from(new Set(this.phrases.map((item) => item.category))).sort();
      const rows = this.phraseCategory === "all" ? this.phrases : this.phrases.filter((item) => item.category === this.phraseCategory);
      return `
        <div class="study-card">
          <div class="study-card-head">
            <div>
              <h2>高频表达与搭配</h2>
              <p class="meta">按 Tarea、看图、观点、请求、连接词和填充句分类。每条表达都有独立造句练习。</p>
            </div>
            <select data-phrase-category>
              <option value="all">全部分类</option>
              ${categories.map((cat) => `<option value="${escapeHtml(cat)}" ${cat === this.phraseCategory ? "selected" : ""}>${escapeHtml(cat)}</option>`).join("")}
            </select>
          </div>
          <div class="study-grid two">
            ${rows.map((phrase) => `
              <article class="phrase-card practice-mini-card">
                <h3>${escapeHtml(phrase.expression)}</h3>
                <p><strong>中文：</strong>${escapeHtml(phrase.meaning)}</p>
                <p><strong>例句：</strong>${escapeHtml(phrase.example)}</p>
                <p><strong>模板：</strong>${escapeHtml(phrase.replaceablePattern)}</p>
                <p class="meta">${escapeHtml(phrase.category)} / ${escapeHtml(phrase.memoryTip)}</p>
                ${practiceBox({
                  module: "speaking_phrase_bank",
                  sourceItemId: phrase.id,
                  title: "表达造句",
                  sourceTitle: phrase.expression,
                  referenceText: phrase.example,
                  compareText: phrase.example,
                  chinesePrompt: phrase.meaning,
                  keywordHint: phrase.replaceablePattern,
                  modes: ["sentence_making", "memory", "copy"],
                  defaultMode: "sentence_making",
                  compact: true,
                  placeholder: "请使用这个表达造一个 SIELE B2 口语句子。",
                })}
              </article>
            `).join("")}
          </div>
        </div>
      `;
    }

    renderTemplates() {
      return `
        <div class="study-grid one">
          ${this.templates.map((template) => `
            <article class="study-card practice-split">
              <div class="practice-source-pane" data-practice-source-view="${template.id}">
                <div class="study-card-head">
                  <h2>${escapeHtml(template.templateName)}</h2>
                  <span class="tag">Tarea ${Number(template.tarea)}</span>
                </div>
                <div class="practice-hideable">
                  <h3>结构</h3>
                  <div class="structure-line">${(template.structure || []).map((part) => `<span>${escapeHtml(part.part)}：${escapeHtml(part.template)}</span>`).join("")}</div>
                  <h3>完整模板</h3>
                  <div class="model-essay">${escapeHtml(template.fullTemplate)}</div>
                  <p><strong>适用：</strong>${escapeHtml(template.whenToUse)}</p>
                  <p><strong>避免：</strong>${escapeHtml(template.avoid)}</p>
                </div>
              </div>
              <aside class="practice-side">
                ${practiceBox({
                  module: "speaking_templates",
                  sourceItemId: template.id,
                  title: "模板套说练习",
                  sourceTitle: template.templateName,
                  referenceText: template.fullTemplate,
                  compareText: template.fullTemplate,
                  chinesePrompt: template.whenToUse,
                  keywordHint: (template.structure || []).map((part) => part.part).join(" / "),
                  modes: ["template_speaking", "memory", "copy"],
                  defaultMode: "template_speaking",
                  sourceTargetId: template.id,
                  placeholder: "请把模板替换成自己的回答提纲，整理成可以说出口的版本。",
                })}
              </aside>
            </article>
          `).join("")}
        </div>
      `;
    }

    renderThemes() {
      return `
        <div class="study-grid two">
          ${this.themes.map((theme) => `
            <article class="study-card practice-mini-card">
              <div class="study-card-head">
                <h2>${escapeHtml(theme.chineseName)}</h2>
                <span class="tag">${escapeHtml(theme.theme)}</span>
              </div>
              <h3>可用观点</h3>
              ${list(theme.usefulIdeas)}
              <h3>词汇</h3>
              <div class="phrase-chips">${(theme.usefulVocabulary || []).map((item) => `<span class="tag">${escapeHtml(item)}</span>`).join("")}</div>
              <h3>可背句</h3>
              ${list(theme.usefulSentences)}
              <h3>可能题目</h3>
              ${list(theme.possibleQuestions)}
              ${practiceBox({
                module: "speaking_themes",
                sourceItemId: theme.id,
                title: "主题口头提纲",
                sourceTitle: theme.chineseName,
                referenceText: (theme.usefulSentences || []).join(" "),
                compareText: (theme.usefulSentences || []).join(" "),
                chinesePrompt: `${theme.chineseName}：请准备 60-90 秒口头回答。`,
                keywordHint: (theme.usefulVocabulary || []).join(" / "),
                modes: ["oral_outline", "sentence_making", "copy"],
                defaultMode: "oral_outline",
                compact: true,
                placeholder: "请用本主题的词汇和观点写出口头提纲，再到题目页录音练习。",
              })}
            </article>
          `).join("")}
        </div>
      `;
    }

    renderRecordings() {
      const records = window.SieleStorage?.getSpeakingStudyRecordings?.() || [];
      return `
        <div class="study-card">
          <div class="study-card-head">
            <div>
              <h2>我的录音记录</h2>
              <p class="meta">浏览器刷新后仍会保留记录索引；Blob 回放链接只在当前浏览器会话内稳定，长期保存请下载或保存到 recordings/。</p>
            </div>
            <span class="tag">${records.length} 条</span>
          </div>
          ${records.length ? records.map((record) => `
            <article class="review-card recording-history-card">
              <div class="review-head">
                <strong>${escapeHtml(record.title || record.sourceItemId)}</strong>
                <span class="tag">Tarea ${Number(record.tarea || 0)}</span>
              </div>
              <p class="meta">${escapeHtml(record.fileName || record.filename || "")} / ${escapeHtml(record.createdAt || "")} / ${fmtTime(record.durationSeconds || 0)}</p>
              ${record.blobUrl ? `<audio controls src="${escapeHtml(record.blobUrl)}"></audio>` : `<p class="meta">${record.path ? `已保存到 ${escapeHtml(record.path)}` : "如需回放，请打开下载的录音文件。"}</p>`}
              <textarea class="note-box small" data-recording-note="${escapeHtml(record.recordingId)}" placeholder="复盘笔记：发音、流利度、语法、词汇...">${escapeHtml(record.notes || "")}</textarea>
              <button type="button" class="danger" data-delete-recording="${escapeHtml(record.recordingId)}">删除记录</button>
            </article>
          `).join("") : "<p class='meta'>暂无口语学习中心录音。进入任意 Tarea 题目即可录音。</p>"}
        </div>
      `;
    }

    renderReviewTips() {
      return `
        <div class="study-grid two">
          <article class="study-card">
            <h2>复盘与改进建议</h2>
            ${list([
              "先听自己的录音，标记停顿过长的位置。",
              "检查是否每个回答都有开头、理由、例子和收束。",
              "Tarea 2 复盘时确认是否说到了人物、地点、动作、物品、情绪和评价。",
              "Tarea 3/4/5 复盘时确认是否使用了礼貌表达、连接词和明确立场。",
              "把不会说的中文意思转成 2-3 个可背西语模板句，放进 PracticeBox 反复默写。",
            ])}
          </article>
          <article class="study-card">
            <h2>与模拟考试联动</h2>
            <p>模拟考试中的口语作答界面不会显示参考答案。提交后进入复盘页，可以看到对应学习中心参考答案、表达和“再练一次”入口。</p>
            <button type="button" class="primary" data-speaking-tab="tarea1">从 Tarea 1 开始复习</button>
          </article>
        </div>
      `;
    }

    bindActiveTab(root) {
      root.querySelectorAll("[data-speaking-item]").forEach((button) => {
        button.addEventListener("click", () => {
          this.selectedItemId = button.getAttribute("data-speaking-item");
          this.render();
        });
      });
      root.querySelectorAll("[data-copy]").forEach((button) => {
        button.addEventListener("click", () => {
          navigator.clipboard?.writeText?.(button.getAttribute("data-copy") || "").catch(() => {});
          button.classList.add("copied");
          setTimeout(() => button.classList.remove("copied"), 700);
        });
      });
      root.querySelectorAll("[data-fill-practice]").forEach((button) => {
        button.addEventListener("click", () => {
          const item = this.items.find((row) => row.id === button.getAttribute("data-fill-practice"));
          const input = root.querySelector(".speaking-copy-memory-panel [data-practice-input]");
          if (!item || !input) return;
          if (input.value.trim() && !confirm("抄写区已有内容，是否用高分参考答案覆盖？")) return;
          input.value = item.modelAnswer || "";
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.focus();
        });
      });
      root.querySelectorAll("[data-image-open]").forEach((image) => {
        image.addEventListener("click", () => this.openImage(image.getAttribute("data-image-open"), image.alt));
      });
      const select = root.querySelector("[data-phrase-category]");
      if (select) {
        select.addEventListener("change", () => {
          this.phraseCategory = select.value;
          this.renderActiveTab();
        });
      }
      root.querySelectorAll("[data-recording-note]").forEach((textarea) => {
        textarea.addEventListener("input", () => {
          window.SieleStorage?.setSpeakingStudyRecordingNotes?.(textarea.getAttribute("data-recording-note"), textarea.value);
        });
      });
      root.querySelectorAll("[data-delete-recording]").forEach((button) => {
        button.addEventListener("click", () => {
          if (!confirm("删除这条录音记录吗？")) return;
          window.SieleStorage?.deleteSpeakingStudyRecording?.(button.getAttribute("data-delete-recording"));
          this.renderActiveTab();
        });
      });
    }

    bindRecorders(root) {
      this.recorders = [];
      root.querySelectorAll("[data-speaking-recorder]").forEach((node) => {
        const item = this.items.find((row) => row.id === node.getAttribute("data-speaking-recorder"));
        if (item) this.recorders.push(new SpeakingStudyRecorder(node, item));
      });
    }

    openImage(src, alt) {
      const overlay = document.createElement("div");
      overlay.className = "image-modal";
      overlay.innerHTML = `
        <button type="button" class="image-modal-close" aria-label="关闭图片">×</button>
        <img src="${escapeHtml(src)}" alt="${escapeHtml(alt || "Tarea 2 image")}">
      `;
      overlay.addEventListener("click", (event) => {
        if (event.target === overlay || event.target.classList.contains("image-modal-close")) overlay.remove();
      });
      document.body.appendChild(overlay);
    }

    structureFor(item) {
      if (Number(item.tarea) === 2) return ["总述", "人物关系", "位置动作", "物品环境", "情绪推测", "总体评价"];
      if (Number(item.tarea) === 3) return ["问候", "说明情况", "解释原因", "提出请求/方案", "礼貌收尾"];
      if (Number(item.tarea) === 4) return ["总观点", "回答追问 1", "个人经验", "建议或假设"];
      if (Number(item.tarea) === 5) return ["立场", "论点一", "论点二", "例子", "结论"];
      return ["直接回答", "补充原因", "举例或感受"];
    }

    getAnalyses(item) {
      const ids = new Set(item.sentenceAnalysisIds || []);
      return this.analyses.filter((row) => ids.has(row.id) || row.sourceItemId === item.id);
    }

    getPhrasesFor(item) {
      const ids = new Set(item.phraseIds || []);
      const direct = this.phrases.filter((phrase) => ids.has(phrase.id));
      if (direct.length) return direct;
      return this.phrases.filter((phrase) => phrase.category.includes(`Tarea ${item.tarea}`)).slice(0, 6);
    }
  }

  window.SieleSpeakingStudy = SpeakingStudyCenter;
})();
