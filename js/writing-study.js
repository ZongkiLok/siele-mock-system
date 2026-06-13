(function () {
  const TABS = [
    ["lessons", "题型学习"],
    ["models", "高分范文库"],
    ["analysis", "范文逐句精析"],
    ["phrases", "高频表达与搭配"],
    ["templates", "写作模板库"],
    ["themes", "主题素材库"],
    ["imitation", "仿写训练"],
    ["practice", "我的作文练习"],
    ["review", "对照复盘"],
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

  function wordCount(text) {
    const words = String(text || "").trim().match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+(?:[-'][A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+)?/g);
    return words ? words.length : 0;
  }

  function list(items, className = "compact-list") {
    return `<ul class="${className}">${(items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
  }

  function modelSourceLabel(source) {
    if (source === "original_model") return "原始范文";
    if (source === "original_prompt_ai_model") return "原题 AI 高分参考";
    if (source === "ai_generated_full") return "AI 生成完整练习";
    return source || "未标记";
  }

  function practiceBox(config) {
    return window.SielePracticeBox ? window.SielePracticeBox.render(config) : "";
  }

  function joinHint(items) {
    return (items || []).filter(Boolean).join(" / ");
  }

  function truncate(value, length = 48) {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    return text.length > length ? `${text.slice(0, length - 1)}...` : text;
  }

  function essayText(value) {
    return escapeHtml(value).replace(/\n{2,}/g, "\n\n");
  }

  class WritingStudyCenter {
    constructor(app, data, options = {}) {
      this.app = app;
      this.data = data;
      this.onHome = options.onHome || (() => {});
      this.activeTab = options.tab || "lessons";
      this.selectedModelId = options.modelId || this.models[0]?.id || "";
      this.selectedLessonId = this.lessons[0]?.taskType || "";
      this.selectedPhraseId = this.phrases[0]?.id || "";
      this.selectedTemplateId = this.templates[0]?.id || "";
      this.selectedThemeId = this.themes[0]?.id || "";
      this.selectedDrillId = this.drills[0]?.id || "";
      this.practicePromptId = this.practicePrompts[0]?.id || "";
      this.phraseCategory = "all";
      this.phraseQuery = "";
    }

    get lessons() {
      return this.data.writing_lessons?.lessons || [];
    }

    get models() {
      return this.data.writing_models?.models || [];
    }

    get phrases() {
      return this.data.writing_phrase_bank?.phrases || [];
    }

    get templates() {
      return this.data.writing_templates?.templates || [];
    }

    get themes() {
      return this.data.writing_themes?.themes || [];
    }

    get analyses() {
      return this.data.writing_sentence_analysis?.analyses || [];
    }

    get drills() {
      return this.data.writing_practice?.imitationDrills || [];
    }

    get practicePrompts() {
      return this.data.writing_practice?.practicePrompts || [];
    }

    render(options = {}) {
      if (options.tab) this.activeTab = options.tab;
      if (options.modelId) this.selectedModelId = options.modelId;
      this.app.innerHTML = `
        <main class="study-page writing-study-page">
          <header class="study-hero writing-hero">
            <div>
              <div class="system-mark">WRITING STUDY</div>
              <h1>作文学习中心 / Writing Study Center</h1>
              <p>背范文、拆句子、抄表达、默写模板和仿写高分结构集中练习。</p>
            </div>
            <div class="home-actions">
              <button type="button" data-study-home>返回首页</button>
              <button type="button" class="primary" data-study-tab="practice">开始写作练习</button>
            </div>
          </header>
          <nav class="study-tabs writing-top-tabs">
            ${TABS.map(([id, label]) => `<button type="button" class="${id === this.activeTab ? "active" : ""}" data-study-tab="${id}">${label}</button>`).join("")}
          </nav>
          <section class="study-body" data-study-body></section>
        </main>
      `;
      this.app.querySelector("[data-study-home]").addEventListener("click", () => this.onHome());
      this.app.querySelectorAll("[data-study-tab]").forEach((button) => {
        button.addEventListener("click", () => {
          this.activeTab = button.getAttribute("data-study-tab");
          this.render();
        });
      });
      this.renderActiveTab();
    }

    renderActiveTab() {
      const body = this.app.querySelector("[data-study-body]");
      const renderers = {
        lessons: () => this.renderLessons(),
        models: () => this.renderModels(),
        analysis: () => this.renderAnalysis(),
        phrases: () => this.renderPhrases(),
        templates: () => this.renderTemplates(),
        themes: () => this.renderThemes(),
        imitation: () => this.renderImitation(),
        practice: () => this.renderPractice(),
        review: () => this.renderContrastReview(),
      };
      body.innerHTML = (renderers[this.activeTab] || renderers.lessons)();
      this.bindActiveTab(body);
      window.SielePracticeBox?.bindAll(body);
    }

    renderShell({ eyebrow = "", title = "", subtitle = "", carousel = "", main = "", sidebar = "" }) {
      return `
        <section class="writing-panel">
          <div class="writing-current-bar">
            <div>
              <p class="meta">${escapeHtml(eyebrow)}</p>
              <h2>${escapeHtml(title)}</h2>
              <p>${escapeHtml(subtitle)}</p>
            </div>
          </div>
          ${carousel}
          <div class="writing-study-layout">
            <div class="writing-content-main">${main}</div>
            <aside class="writing-practice-sidebar">${sidebar}</aside>
          </div>
        </section>
      `;
    }

    renderModelCarousel(selectedId, tab = "models") {
      return `
        <div class="writing-item-carousel" aria-label="范文选择">
          ${this.models.map((model, index) => `
            <button type="button" class="writing-item-pill ${model.id === selectedId ? "active" : ""}" data-select-model="${model.id}" data-target-tab="${tab}">
              <strong>${index + 1}. ${escapeHtml(truncate(model.title, 36))}</strong>
              <span>${escapeHtml(model.taskType || "writing")} · ${escapeHtml(model.wordLimit || "")}</span>
              <small>${escapeHtml((model.themes || []).slice(0, 2).join(" / ") || modelSourceLabel(model.source))}</small>
            </button>
          `).join("")}
        </div>
      `;
    }

    renderPracticeSidebar({ module, sourceItemId, title, sourceTitle, referenceText, compareText, chinesePrompt, keywordHint, modes, defaultMode, placeholder, sourceTargetId, submitHtml = "" }) {
      const history = window.SieleStorage?.getMemoryPracticeHistoryFor?.(module, sourceItemId) || [];
      return `
        <div class="writing-copy-memory-panel">
          ${practiceBox({
            module,
            sourceItemId,
            title,
            sourceTitle,
            referenceText,
            compareText,
            chinesePrompt,
            keywordHint,
            modes,
            defaultMode,
            placeholder,
            sourceTargetId,
          })}
        </div>
        <section class="writing-imitation-panel study-card">
          <h3>仿写练习区 / Imitation Practice</h3>
          <p>${escapeHtml(chinesePrompt || "请把左侧内容改写成自己的版本。")}</p>
          <p class="rationale">${escapeHtml(keywordHint || "保留逻辑框架，替换主题、名词、动词和连接词。")}</p>
          ${submitHtml}
        </section>
        <section class="writing-history-panel study-card">
          <h3>我的练习记录</h3>
          ${history.length ? `
            <ul class="plain-list">
              ${history.slice(0, 4).map((item) => `
                <li>${escapeHtml(item.savedAt || item.updatedAt || "")} / ${escapeHtml(item.mode || "")} / ${Number(item.wordCount || 0)} 词</li>
              `).join("")}
            </ul>
          ` : "<p class='meta'>当前内容还没有手动保存的历史记录。输入会自动保存。</p>"}
        </section>
      `;
    }

    renderLessons() {
      const selected = this.lessons.find((lesson) => lesson.taskType === this.selectedLessonId) || this.lessons[0];
      if (!selected) return `<section class="study-card"><p class="meta">暂无题型学习数据。</p></section>`;
      const carousel = `
        <div class="writing-item-carousel" aria-label="题型选择">
          ${this.lessons.map((lesson, index) => `
            <button type="button" class="writing-item-pill ${lesson.taskType === selected.taskType ? "active" : ""}" data-select-lesson="${escapeHtml(lesson.taskType)}">
              <strong>${index + 1}. ${escapeHtml(lesson.taskType)}</strong>
              <span>${escapeHtml(lesson.spanishName)}</span>
              <small>${escapeHtml(lesson.examUse)}</small>
            </button>
          `).join("")}
        </div>
      `;
      const main = `
        <article class="study-card writing-prompt-card">
          <div class="study-card-head">
            <div>
              <h2>${escapeHtml(selected.taskType)}</h2>
              <p class="meta">${escapeHtml(selected.spanishName)} / ${escapeHtml(selected.examUse)}</p>
            </div>
            <span class="tag ok">B2</span>
          </div>
          <section class="study-section">
            <h3>这个题型考什么</h3>
            ${list(selected.typicalPromptFeatures)}
          </section>
          <section class="study-section">
            <h3>高分结构</h3>
            <div class="structure-line">${(selected.structure || []).map((part) => `<span>${escapeHtml(part)}</span>`).join("")}</div>
          </section>
          <section class="study-section">
            <h3>常见错误</h3>
            ${list(selected.commonMistakes)}
          </section>
          <section class="study-section">
            <h3>高分建议与可背句型</h3>
            ${list([...(selected.highScoreTips || []), ...(selected.usefulSentences || [])])}
          </section>
        </article>
      `;
      const sidebar = this.renderPracticeSidebar({
        module: "writing_lesson",
        sourceItemId: selected.taskType,
        title: "题型结构记忆",
        sourceTitle: selected.taskType,
        referenceText: [...(selected.structure || []), ...(selected.usefulSentences || [])].join("\n"),
        compareText: (selected.usefulSentences || []).join("\n"),
        chinesePrompt: `请默写 ${selected.taskType} 的段落结构，并用其中一个句型仿写。`,
        keywordHint: joinHint(selected.highScoreTips || []),
        modes: ["copy", "memory", "template_rewrite"],
        defaultMode: "copy",
        placeholder: "请在这里抄写、默写或套写当前题型结构。",
      });
      return this.renderShell({
        eyebrow: "题型学习",
        title: selected.taskType,
        subtitle: "先把题型结构记住，再迁移到范文和自己的作文中。",
        carousel,
        main,
        sidebar,
      });
    }

    renderModels() {
      const selected = this.getModel(this.selectedModelId) || this.models[0];
      if (!selected) return `<section class="study-card"><p class="meta">暂无范文。</p></section>`;
      const analysis = this.getAnalysis(selected.id);
      return this.renderShell({
        eyebrow: "高分范文库",
        title: selected.title,
        subtitle: `${selected.wordLimit || ""} / ${modelSourceLabel(selected.source)} / 范文、结构、表达和逐句分析集中学习。`,
        carousel: this.renderModelCarousel(selected.id, "models"),
        main: this.renderModelMain(selected, analysis, { showAnalysis: true }),
        sidebar: this.renderPracticeSidebar({
          module: "writing_model",
          sourceItemId: selected.id,
          title: "抄写记忆区 / Copy & Memory",
          sourceTitle: selected.title,
          referenceText: selected.modelEssay,
          compareText: selected.modelEssay,
          chinesePrompt: selected.prompt,
          keywordHint: joinHint([...(selected.reusableExpressions || []), ...(selected.structureSummary || [])]),
          modes: ["copy", "memory", "imitation"],
          defaultMode: "copy",
          sourceTargetId: selected.id,
          placeholder: "请在这里抄写、默写或仿写当前高分范文。",
        }),
      });
    }

    renderModelMain(model, analysis, options = {}) {
      return `
        <article class="study-card writing-prompt-card" data-practice-source-view="${model.id}">
          <div class="study-card-head">
            <div>
              <h2>${escapeHtml(model.title)}</h2>
              <p class="meta">${escapeHtml(model.scoreNote || "高分参考范文，不是官方满分答案。")}</p>
            </div>
            <span class="tag ok">${escapeHtml(model.level || "B2")}</span>
          </div>
          <div class="status-strip">
            <span class="tag">${escapeHtml(model.taskType)}</span>
            <span class="tag">${escapeHtml(model.wordLimit)}</span>
            <span class="tag">${escapeHtml(model.register)}</span>
            <span class="tag">${escapeHtml(modelSourceLabel(model.source))}</span>
            ${model.generatedByAI ? "<span class='tag warn'>AI 参考</span>" : "<span class='tag ok'>原始范文</span>"}
          </div>
          <section class="study-section">
            <h3>作文题目</h3>
            <p>${escapeHtml(model.prompt)}</p>
          </section>
          <section class="study-section writing-model-answer-card">
            <div class="section-inline-head">
              <h3>高分参考范文</h3>
              <button type="button" class="secondary" data-fill-practice="model" data-fill-id="${model.id}">加入抄写区</button>
            </div>
            <div class="model-essay writing-model-essay practice-hideable">${essayText(model.modelEssay)}</div>
            ${model.chineseMeaning ? `<details class="writing-meaning"><summary>显示中文翻译</summary><p>${escapeHtml(model.chineseMeaning)}</p></details>` : ""}
          </section>
          <section class="study-section">
            <h3>写作结构</h3>
            <div class="structure-line">${(model.structureSummary || []).map((part) => `<span>${escapeHtml(part)}</span>`).join("")}</div>
          </section>
          <section class="study-section">
            <h3>高分表达</h3>
            <div class="writing-phrase-chip-list phrase-chips">
              ${(model.reusableExpressions || []).map((item) => `
                <button type="button" data-copy="${escapeHtml(item)}" data-fill-raw="${escapeHtml(item)}">${escapeHtml(item)}</button>
              `).join("") || "<span class='meta'>暂无提取表达。</span>"}
            </div>
          </section>
          ${options.showAnalysis ? this.renderAnalysisBlock(model, analysis) : ""}
        </article>
      `;
    }

    renderAnalysisBlock(model, analysis) {
      if (!analysis) return "<section class='study-section'><h3>逐句精析</h3><p class='meta'>暂无逐句分析。</p></section>";
      return `
        <section class="study-section writing-analysis-card">
          <div class="section-inline-head">
            <h3>范文逐句精析</h3>
            <button type="button" data-open-analysis="${model.id}">专注查看逐句分析</button>
          </div>
          <div class="writing-sentence-analysis-list analysis-list">
            ${(analysis.sentences || []).map((sentence, idx) => this.renderSentenceAnalysis(sentence, idx, model.id)).join("")}
          </div>
        </section>
      `;
    }

    renderAnalysis() {
      const selected = this.getModel(this.selectedModelId) || this.models[0];
      const analysis = selected ? this.getAnalysis(selected.id) : null;
      if (!selected) return `<section class="study-card"><p class="meta">暂无逐句分析。</p></section>`;
      const firstSentence = analysis?.sentences?.[0];
      return this.renderShell({
        eyebrow: "范文逐句精析",
        title: selected.title,
        subtitle: "逐句拆解中文意思、句子功能、语法点、搭配、模板和仿写句。",
        carousel: this.renderModelCarousel(selected.id, "analysis"),
        main: `
          <article class="study-card writing-model-answer-card">
            <h2>${escapeHtml(selected.title)}</h2>
            <div class="model-essay writing-model-essay">${essayText(selected.modelEssay)}</div>
          </article>
          <article class="study-card writing-analysis-card">
            <h2>逐句精析</h2>
            <div class="writing-sentence-analysis-list analysis-list">
              ${analysis ? (analysis.sentences || []).map((sentence, idx) => this.renderSentenceAnalysis(sentence, idx, selected.id)).join("") : "<p class='meta'>暂无逐句分析。</p>"}
            </div>
          </article>
        `,
        sidebar: this.renderPracticeSidebar({
          module: "writing_sentence",
          sourceItemId: `${selected.id}_sentence_focus`,
          title: "逐句仿写区",
          sourceTitle: selected.title,
          referenceText: firstSentence?.sentence || selected.modelEssay,
          compareText: firstSentence?.imitationSentence || firstSentence?.sentence || selected.modelEssay,
          chinesePrompt: firstSentence?.chineseMeaning || selected.prompt,
          keywordHint: joinHint([firstSentence?.sentencePattern, firstSentence?.replaceableTemplate, firstSentence?.memoryNote]),
          modes: ["imitation", "memory", "copy"],
          defaultMode: "imitation",
          placeholder: "请在这里仿写当前范文的高分句，尝试替换主题和关键词。",
        }),
      });
    }

    renderSentenceAnalysis(item, idx, modelId = this.selectedModelId) {
      const sourceItemId = `${modelId}_sentence_${idx + 1}`;
      return `
        <details class="analysis-card writing-sentence-card" ${idx === 0 ? "open" : ""}>
          <summary><span>句子 ${idx + 1}</span><strong>${escapeHtml(item.sentence)}</strong></summary>
          <div class="analysis-content" data-practice-source-view="${sourceItemId}">
            <p><strong>中文意思：</strong>${escapeHtml(item.chineseMeaning)}</p>
            <p><strong>句子功能：</strong>${escapeHtml(item.functionInEssay)}</p>
            <p><strong>句型模板：</strong>${escapeHtml(item.sentencePattern)}</p>
            <p><strong>可替换模板：</strong>${escapeHtml(item.replaceableTemplate)}</p>
            <p><strong>记忆提示：</strong>${escapeHtml(item.memoryNote)}</p>
            <p><strong>仿写句：</strong>${escapeHtml(item.imitationSentence)}</p>
            <div class="mini-columns">
              <section>
                <h4>语法点</h4>
                ${list(item.grammarPoints)}
              </section>
              <section>
                <h4>关键词</h4>
                ${(item.keyVocabulary || []).map((v) => `<p><strong>${escapeHtml(v.word)}</strong>：${escapeHtml(v.meaning)}<br><span class="meta">${escapeHtml(v.usage)}</span></p>`).join("")}
              </section>
              <section>
                <h4>搭配</h4>
                ${(item.collocations || []).map((v) => `<p><strong>${escapeHtml(v.phrase)}</strong>：${escapeHtml(v.meaning)}<br><span class="meta">${escapeHtml(v.example)}</span></p>`).join("")}
              </section>
              <section>
                <h4>固定表达</h4>
                ${(item.fixedExpressions || []).map((v) => `<p><strong>${escapeHtml(v.expression)}</strong>：${escapeHtml(v.meaning)}<br><span class="meta">${escapeHtml(v.useCase)}</span></p>`).join("")}
              </section>
            </div>
            <div class="writer-tools slim">
              <button type="button" data-copy="${escapeHtml(item.replaceableTemplate)}">复制模板</button>
              <button type="button" data-fill-sentence="${escapeHtml(sourceItemId)}">用这句仿写</button>
            </div>
          </div>
        </details>
      `;
    }

    renderPhrases() {
      const categories = ["all", ...Array.from(new Set(this.phrases.map((phrase) => phrase.category))).sort()];
      const filtered = this.filteredPhrases();
      const selected = filtered.find((phrase) => phrase.id === this.selectedPhraseId) || filtered[0] || this.phrases[0];
      if (selected && selected.id !== this.selectedPhraseId) this.selectedPhraseId = selected.id;
      const carousel = `
        <div class="phrase-toolbar writing-search-row">
          <input type="search" data-phrase-search placeholder="搜索表达、中文、例句或主题" value="${escapeHtml(this.phraseQuery)}">
        </div>
        <div class="writing-item-carousel" aria-label="表达分类选择">
          ${categories.map((category) => `
            <button type="button" class="writing-item-pill ${category === this.phraseCategory ? "active" : ""}" data-phrase-category-pill="${escapeHtml(category)}">
              <strong>${escapeHtml(category === "all" ? "全部分类" : category)}</strong>
              <span>${this.phrases.filter((phrase) => category === "all" || phrase.category === category).length} 条表达</span>
              <small>点击切换分类</small>
            </button>
          `).join("")}
        </div>
      `;
      const main = `
        <article class="study-card writing-phrase-card">
          <div class="study-card-head">
            <div>
              <h2>高频表达与搭配</h2>
              <p class="meta">当前筛选 ${filtered.length}/${this.phrases.length} 条；点击表达卡可同步右侧练习区。</p>
            </div>
            <span class="tag" data-phrase-count>${filtered.length}/${this.phrases.length}</span>
          </div>
          <div class="writing-phrase-list" data-phrase-grid>
            ${filtered.map((phrase) => this.renderPhraseCard(phrase, selected?.id)).join("") || "<p class='meta'>没有匹配表达。</p>"}
          </div>
        </article>
      `;
      const sidebar = selected ? this.renderPracticeSidebar({
        module: "writing_phrase",
        sourceItemId: selected.id,
        title: "表达造句区",
        sourceTitle: selected.expression,
        referenceText: `${selected.expression}\n${selected.example}\n${selected.replaceablePattern}`,
        compareText: selected.example,
        chinesePrompt: `${selected.meaning}。请用这个表达造一个和 SIELE 写作相关的句子。`,
        keywordHint: joinHint([selected.category, selected.register, selected.memoryTip, ...(selected.themes || [])]),
        modes: ["sentence_making", "memory", "copy"],
        defaultMode: "sentence_making",
        placeholder: "请在这里抄写、默写或造句，尝试使用左侧的高频表达。",
      }) : "<section class='study-card'><p class='meta'>请选择一个表达。</p></section>";
      return this.renderShell({
        eyebrow: "高频表达与搭配",
        title: this.phraseCategory === "all" ? "全部分类" : this.phraseCategory,
        subtitle: "表达卡片在左侧，右侧专门用于抄写、默写和造句。",
        carousel,
        main,
        sidebar,
      });
    }

    renderPhraseCard(phrase, selectedId = "") {
      const favorite = window.SieleStorage.isWritingStudyFavorite?.(phrase.id);
      return `
        <article class="phrase-card writing-phrase-item ${phrase.id === selectedId ? "active" : ""}" data-select-phrase="${phrase.id}">
          <div class="review-head">
            <strong>${escapeHtml(phrase.expression)}</strong>
            <button type="button" class="${favorite ? "warning" : ""}" data-favorite="${phrase.id}">${favorite ? "已收藏" : "收藏"}</button>
          </div>
          <p>${escapeHtml(phrase.meaning)}</p>
          <p class="meta">${escapeHtml(phrase.category)} / ${escapeHtml(phrase.register)} / ${escapeHtml(phrase.level)}</p>
          <p><strong>例句：</strong>${escapeHtml(phrase.example)}</p>
          <p><strong>模板：</strong>${escapeHtml(phrase.replaceablePattern)}</p>
          <p class="rationale">${escapeHtml(phrase.memoryTip)}</p>
          <div class="writer-tools slim">
            <button type="button" data-copy="${escapeHtml(phrase.expression)}">复制表达</button>
            <button type="button" data-select-phrase="${phrase.id}">加入抄写区</button>
          </div>
        </article>
      `;
    }

    renderTemplates() {
      const selected = this.templates.find((template) => template.id === this.selectedTemplateId) || this.templates[0];
      if (!selected) return `<section class="study-card"><p class="meta">暂无模板。</p></section>`;
      const carousel = `
        <div class="writing-item-carousel" aria-label="模板选择">
          ${this.templates.map((template, index) => `
            <button type="button" class="writing-item-pill ${template.id === selected.id ? "active" : ""}" data-select-template="${template.id}">
              <strong>${index + 1}. ${escapeHtml(template.templateName)}</strong>
              <span>${escapeHtml(template.taskType)}</span>
              <small>${escapeHtml(truncate(template.whenToUse, 42))}</small>
            </button>
          `).join("")}
        </div>
      `;
      const main = `
        <article class="study-card writing-template-card">
          <div class="study-card-head">
            <div>
              <h2>${escapeHtml(selected.templateName)}</h2>
              <p class="meta">适用：${escapeHtml(selected.whenToUse)}</p>
            </div>
            <span class="tag">${escapeHtml(selected.taskType)}</span>
          </div>
          <section class="study-section">
            <h3>段落结构</h3>
            <div class="template-steps">
              ${(selected.structure || []).map((part) => `
                <section>
                  <strong>${escapeHtml(part.part)}</strong>
                  <p>${escapeHtml(part.template)}</p>
                  <span class="meta">${escapeHtml(part.note)}</span>
                </section>
              `).join("")}
            </div>
          </section>
          <section class="study-section writing-model-answer-card">
            <div class="section-inline-head">
              <h3>完整可替换模板</h3>
              <button type="button" class="secondary" data-fill-practice="template" data-fill-id="${selected.id}">加入套写区</button>
            </div>
            <div class="model-essay writing-model-essay">${essayText(selected.fullTemplate)}</div>
          </section>
          <p class="rationale">避免：${escapeHtml(selected.avoid)}</p>
          <button type="button" data-copy="${escapeHtml(selected.fullTemplate)}">复制模板</button>
        </article>
      `;
      return this.renderShell({
        eyebrow: "写作模板库",
        title: selected.templateName,
        subtitle: "模板按段落拆开，右侧可以直接套写自己的版本。",
        carousel,
        main,
        sidebar: this.renderPracticeSidebar({
          module: "writing_template",
          sourceItemId: selected.id,
          title: "模板套写区",
          sourceTitle: selected.templateName,
          referenceText: selected.fullTemplate,
          chinesePrompt: `适用场景：${selected.whenToUse}`,
          keywordHint: joinHint((selected.structure || []).map((part) => `${part.part}: ${part.note}`)),
          modes: ["template_rewrite", "memory", "copy"],
          defaultMode: "template_rewrite",
          placeholder: "请在这里根据模板写一段自己的版本，替换括号中的内容。",
        }),
      });
    }

    renderThemes() {
      const selected = this.themes.find((theme) => theme.id === this.selectedThemeId) || this.themes[0];
      if (!selected) return `<section class="study-card"><p class="meta">暂无主题素材。</p></section>`;
      const linkedModels = (selected.modelEssayIds || []).map((id) => this.getModel(id)).filter(Boolean).slice(0, 4);
      const carousel = `
        <div class="writing-item-carousel" aria-label="主题选择">
          ${this.themes.map((theme, index) => `
            <button type="button" class="writing-item-pill ${theme.id === selected.id ? "active" : ""}" data-select-theme="${theme.id}">
              <strong>${index + 1}. ${escapeHtml(theme.chineseName)}</strong>
              <span>${escapeHtml(theme.theme)}</span>
              <small>${(theme.modelEssayIds || []).length} 篇关联范文</small>
            </button>
          `).join("")}
        </div>
      `;
      const main = `
        <article class="study-card writing-theme-card">
          <div class="study-card-head">
            <div>
              <h2>${escapeHtml(selected.chineseName)}</h2>
              <p class="meta">${escapeHtml(selected.theme)} / 可用于观点文章、邮件、论坛评论和报告建议。</p>
            </div>
            <span class="tag ok">主题素材</span>
          </div>
          <section class="study-section">
            <h3>常用观点</h3>
            ${list(selected.usefulIdeas)}
          </section>
          <section class="study-section">
            <h3>高频词汇</h3>
            <div class="phrase-chips writing-phrase-chip-list">${(selected.usefulVocabulary || []).map((item) => `<button type="button" data-copy="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join("")}</div>
          </section>
          <section class="study-section">
            <h3>论点句</h3>
            ${list(selected.usefulArguments)}
          </section>
          <section class="study-section">
            <h3>可能题目</h3>
            ${list(selected.possiblePrompts)}
          </section>
          <section class="study-section">
            <h3>相关范文</h3>
            <div class="writing-linked-models">
              ${linkedModels.map((model) => `<button type="button" data-select-model="${model.id}" data-target-tab="models">${escapeHtml(model.title)}</button>`).join("") || "<span class='meta'>暂无关联范文。</span>"}
            </div>
          </section>
        </article>
      `;
      return this.renderShell({
        eyebrow: "主题素材库",
        title: selected.chineseName,
        subtitle: "把主题词汇和论点迁移成自己的 80-120 词短段。",
        carousel,
        main,
        sidebar: this.renderPracticeSidebar({
          module: "writing_theme",
          sourceItemId: selected.id,
          title: "主题段落练习",
          sourceTitle: `${selected.chineseName} / ${selected.theme}`,
          referenceText: [
            `Ideas: ${(selected.usefulIdeas || []).join(" / ")}`,
            `Vocabulario: ${(selected.usefulVocabulary || []).join(" / ")}`,
            `Argumentos: ${(selected.usefulArguments || []).join(" / ")}`,
          ].join("\n"),
          chinesePrompt: `请围绕“${selected.chineseName}”写一个 80-120 词的 B2 段落。`,
          keywordHint: joinHint(selected.usefulVocabulary),
          modes: ["theme_paragraph", "sentence_making", "memory"],
          defaultMode: "theme_paragraph",
          placeholder: "请在这里使用本主题的词汇和论点写一个 80-120 词的 B2 水平短段。",
        }),
      });
    }

    renderImitation() {
      const selected = this.drills.find((drill) => drill.id === this.selectedDrillId) || this.drills[0];
      if (!selected) return `<section class="study-card"><p class="meta">暂无仿写训练。</p></section>`;
      const carousel = `
        <div class="writing-item-carousel" aria-label="仿写题选择">
          ${this.drills.map((drill, index) => `
            <button type="button" class="writing-item-pill ${drill.id === selected.id ? "active" : ""}" data-select-drill="${drill.id}">
              <strong>${index + 1}. ${escapeHtml(truncate(drill.focus, 34))}</strong>
              <span>${escapeHtml(drill.category)}</span>
              <small>${escapeHtml(truncate(drill.chinesePrompt, 42))}</small>
            </button>
          `).join("")}
        </div>
      `;
      const main = `
        <article class="study-card writing-prompt-card">
          <div class="study-card-head">
            <div>
              <h2>${escapeHtml(selected.category)}：${escapeHtml(selected.focus)}</h2>
              <p class="meta">先保留句型，再替换主题内容。</p>
            </div>
            <span class="tag">${escapeHtml(selected.modelEssayId || "")}</span>
          </div>
          <section class="study-section writing-model-answer-card">
            <h3>高分句</h3>
            <div class="model-essay writing-model-essay">${escapeHtml(selected.highScoreSentence)}</div>
          </section>
          <section class="study-section">
            <h3>中文提示</h3>
            <p>${escapeHtml(selected.chinesePrompt)}</p>
          </section>
          <details class="analysis-card">
            <summary>显示参考仿写</summary>
            <p>${escapeHtml(selected.referenceAnswer)}</p>
          </details>
          <button type="button" data-copy="${escapeHtml(selected.highScoreSentence)}">复制高分句</button>
        </article>
      `;
      return this.renderShell({
        eyebrow: "仿写训练",
        title: selected.focus,
        subtitle: "从高分句出发，练习替换主题、对象和动词搭配。",
        carousel,
        main,
        sidebar: this.renderPracticeSidebar({
          module: "writing_imitation",
          sourceItemId: selected.id,
          title: "逐句仿写练习",
          sourceTitle: selected.focus,
          referenceText: selected.highScoreSentence,
          compareText: selected.referenceAnswer,
          chinesePrompt: selected.chinesePrompt,
          keywordHint: selected.focus,
          modes: ["imitation", "memory", "copy"],
          defaultMode: "imitation",
          placeholder: "请在这里仿写当前句子，尽量保留句型并替换主题内容。",
        }),
      });
    }

    renderPractice() {
      const current = this.practicePrompts.find((item) => item.id === this.practicePromptId) || this.practicePrompts[0];
      if (!current) return `<section class="study-card"><p class="meta">暂无作文练习题。</p></section>`;
      const linked = this.getModel(current.modelEssayId);
      const boxId = this.practiceBoxId("writing_practice", current.id);
      const carousel = `
        <div class="writing-item-carousel" aria-label="作文练习题选择">
          ${this.practicePrompts.map((prompt, index) => `
            <button type="button" class="writing-item-pill ${prompt.id === current.id ? "active" : ""}" data-select-practice-prompt="${prompt.id}">
              <strong>${index + 1}. ${escapeHtml(prompt.title || prompt.id)}</strong>
              <span>${escapeHtml(prompt.wordLimit || linked?.wordLimit || "")}</span>
              <small>${escapeHtml(prompt.taskType || linked?.taskType || "writing")}</small>
            </button>
          `).join("")}
        </div>
      `;
      const main = `
        <article class="study-card writing-prompt-card" data-practice-source-view="${current.id}">
          <div class="study-card-head">
            <div>
              <h2>${escapeHtml(current.title || linked?.title || "写作练习")}</h2>
              <p class="meta">${escapeHtml(current.wordLimit || linked?.wordLimit || "")} / ${escapeHtml(current.taskType || linked?.taskType || "")}</p>
            </div>
            <span class="tag ok">考试后复盘</span>
          </div>
          <section class="study-section practice-hideable">
            <h3>题目</h3>
            <p>${escapeHtml(current.prompt || linked?.prompt || "")}</p>
          </section>
          <details class="analysis-card practice-hideable">
            <summary>提交后复盘会看到什么？</summary>
            <p>系统会展示你的作文、高分参考范文、结构提示、可借鉴表达和非评分性质的改进建议。</p>
          </details>
          ${linked ? `
            <section class="study-section">
              <h3>关联高分范文</h3>
              <button type="button" class="secondary" data-select-model="${linked.id}" data-target-tab="models">提交后学习：${escapeHtml(linked.title)}</button>
            </section>
          ` : ""}
        </article>
      `;
      return this.renderShell({
        eyebrow: "我的作文练习",
        title: current.title || linked?.title || "写作练习",
        subtitle: "右侧完成作文并自动保存，提交后进入对照复盘。",
        carousel,
        main,
        sidebar: this.renderPracticeSidebar({
          module: "writing_practice",
          sourceItemId: current.id,
          title: "我的作文练习",
          sourceTitle: current.title || linked?.title || "写作题目",
          referenceText: current.prompt || linked?.prompt || "",
          compareText: linked?.modelEssay || current.prompt || "",
          chinesePrompt: `请完成这道 ${current.wordLimit || linked?.wordLimit || ""} 的 SIELE B2 写作任务。`,
          keywordHint: joinHint(linked?.reusableExpressions || []),
          modes: ["theme_paragraph", "template_rewrite", "memory"],
          defaultMode: "theme_paragraph",
          sourceTargetId: current.id,
          placeholder: "请在这里写一篇完整西语作文，系统会自动保存。",
          submitHtml: `<button type="button" class="primary practice-submit" data-submit-practice="${current.id}" data-submit-practice-box="${boxId}">提交到对照复盘</button>`,
        }),
      });
    }

    renderContrastReview() {
      const submissions = window.SieleStorage.getWritingStudySubmissions?.() || [];
      if (!submissions.length) {
        return `
          <section class="study-card">
            <h2>对照复盘</h2>
            <p class="meta">还没有提交的作文练习。可以先进入“我的作文练习”写一篇。</p>
            <button type="button" class="primary" data-study-tab="practice">去练习</button>
          </section>
        `;
      }
      return `
        <div class="study-grid one">
          ${submissions.map((submission) => this.renderSubmission(submission)).join("")}
        </div>
      `;
    }

    renderSubmission(submission) {
      const model = this.getModel(submission.modelEssayId);
      const analysis = model ? this.getAnalysis(model.id) : null;
      const expressions = model?.reusableExpressions || [];
      return `
        <article class="study-card">
          <div class="study-card-head">
            <div>
              <h2>${escapeHtml(submission.title || model?.title || "作文练习")}</h2>
              <p class="meta">${escapeHtml(submission.submittedAt)} / 我的字数 ${wordCount(submission.text)}</p>
            </div>
            <span class="tag">${escapeHtml(model?.wordLimit || "")}</span>
          </div>
          <section class="study-section">
            <h3>我的作文</h3>
            <div class="model-essay writing-model-essay">${essayText(submission.text)}</div>
          </section>
          ${model ? `
            <section class="study-section">
              <h3>高分参考范文</h3>
              <div class="model-essay writing-model-essay">${essayText(model.modelEssay)}</div>
            </section>
            <section class="study-section">
              <h3>可借鉴表达</h3>
              <div class="phrase-chips">${expressions.map((item) => `<button type="button" data-copy="${escapeHtml(item)}">${escapeHtml(item)}</button>`).join("")}</div>
            </section>
            <section class="study-section">
              <h3>结构参考</h3>
              <div class="structure-line">${(model.structureSummary || []).map((part) => `<span>${escapeHtml(part)}</span>`).join("")}</div>
            </section>
          ` : ""}
          <section class="study-section">
            <h3>非评分性质提示</h3>
            ${list([
              "检查是否回应了题目中的所有要求。",
              "每段只承担一个主要功能：背景、理由、建议或总结。",
              "把重复的 pienso que 替换为 considero que / desde mi punto de vista / me parece fundamental que。",
              "正式邮件注意称呼、礼貌请求和落款。",
            ])}
          </section>
          ${analysis ? `<button type="button" class="secondary" data-open-analysis="${model.id}">查看该范文逐句精析</button>` : ""}
        </article>
      `;
    }

    bindActiveTab(root = this.app) {
      root.querySelectorAll("[data-select-lesson]").forEach((button) => {
        button.addEventListener("click", () => {
          this.selectedLessonId = button.getAttribute("data-select-lesson");
          this.renderActiveTab();
        });
      });
      root.querySelectorAll("[data-select-model]").forEach((button) => {
        button.addEventListener("click", () => {
          this.selectedModelId = button.getAttribute("data-select-model");
          const targetTab = button.getAttribute("data-target-tab");
          if (targetTab) this.activeTab = targetTab;
          this.render();
        });
      });
      root.querySelectorAll("[data-open-analysis]").forEach((button) => {
        button.addEventListener("click", () => {
          this.selectedModelId = button.getAttribute("data-open-analysis");
          this.activeTab = "analysis";
          this.render();
        });
      });
      root.querySelectorAll("[data-phrase-category-pill]").forEach((button) => {
        button.addEventListener("click", () => {
          this.phraseCategory = button.getAttribute("data-phrase-category-pill");
          const first = this.filteredPhrases()[0];
          this.selectedPhraseId = first?.id || "";
          this.renderActiveTab();
        });
      });
      root.querySelectorAll("[data-select-phrase]").forEach((button) => {
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          this.selectedPhraseId = button.getAttribute("data-select-phrase");
          this.renderActiveTab();
        });
      });
      root.querySelectorAll("[data-select-template]").forEach((button) => {
        button.addEventListener("click", () => {
          this.selectedTemplateId = button.getAttribute("data-select-template");
          this.renderActiveTab();
        });
      });
      root.querySelectorAll("[data-select-theme]").forEach((button) => {
        button.addEventListener("click", () => {
          this.selectedThemeId = button.getAttribute("data-select-theme");
          this.renderActiveTab();
        });
      });
      root.querySelectorAll("[data-select-drill]").forEach((button) => {
        button.addEventListener("click", () => {
          this.selectedDrillId = button.getAttribute("data-select-drill");
          this.renderActiveTab();
        });
      });
      root.querySelectorAll("[data-select-practice-prompt]").forEach((button) => {
        button.addEventListener("click", () => {
          this.practicePromptId = button.getAttribute("data-select-practice-prompt");
          this.renderActiveTab();
        });
      });
      root.querySelectorAll("[data-copy]").forEach((button) => {
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          this.copyText(button.getAttribute("data-copy") || "");
        });
      });
      root.querySelectorAll("[data-favorite]").forEach((button) => {
        button.addEventListener("click", (event) => {
          event.stopPropagation();
          window.SieleStorage.toggleWritingStudyFavorite?.(button.getAttribute("data-favorite"));
          this.renderActiveTab();
        });
      });
      const phraseSearch = root.querySelector("[data-phrase-search]");
      if (phraseSearch) {
        phraseSearch.addEventListener("input", () => {
          this.phraseQuery = phraseSearch.value;
          const first = this.filteredPhrases()[0];
          this.selectedPhraseId = first?.id || "";
          this.renderActiveTab();
        });
      }
      root.querySelectorAll("[data-fill-practice]").forEach((button) => {
        button.addEventListener("click", () => this.fillCurrentPractice(button.getAttribute("data-fill-practice"), button.getAttribute("data-fill-id")));
      });
      root.querySelectorAll("[data-fill-sentence]").forEach((button) => {
        button.addEventListener("click", () => this.fillSentencePractice(button.getAttribute("data-fill-sentence")));
      });
      const submit = root.querySelector("[data-submit-practice]");
      if (submit) {
        submit.addEventListener("click", () => {
          const prompt = this.practicePrompts.find((item) => item.id === submit.getAttribute("data-submit-practice"));
          const model = prompt ? this.getModel(prompt.modelEssayId) : null;
          const boxId = submit.getAttribute("data-submit-practice-box");
          const text = window.SielePracticeBox?.getValue(boxId) || "";
          window.SieleStorage.addWritingStudySubmission?.({
            promptId: prompt?.id || "",
            modelEssayId: prompt?.modelEssayId || "",
            title: prompt?.title || model?.title || "作文练习",
            prompt: prompt?.prompt || model?.prompt || "",
            text,
          });
          this.activeTab = "review";
          this.render();
        });
      }
      root.querySelectorAll("[data-study-body] [data-study-tab]").forEach((button) => {
        button.addEventListener("click", () => {
          this.activeTab = button.getAttribute("data-study-tab");
          this.render();
        });
      });
    }

    fillCurrentPractice(type, id) {
      let text = "";
      if (type === "model") text = this.getModel(id)?.modelEssay || "";
      if (type === "template") text = this.templates.find((template) => template.id === id)?.fullTemplate || "";
      if (!text) return;
      const input = this.app.querySelector(".writing-copy-memory-panel [data-practice-input]");
      if (!input) return;
      if (input.value.trim() && !confirm("当前练习区已有内容，是否用左侧内容覆盖？")) return;
      input.value = text;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    }

    fillSentencePractice(sourceItemId) {
      const input = this.app.querySelector(".writing-copy-memory-panel [data-practice-input]");
      const [modelId, sentenceNo] = String(sourceItemId).split("_sentence_");
      const sentence = this.getAnalysis(modelId)?.sentences?.[Number(sentenceNo) - 1];
      if (!input || !sentence) return;
      input.value = sentence.imitationSentence || sentence.replaceableTemplate || sentence.sentence || "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.focus();
    }

    filteredPhrases() {
      const query = this.phraseQuery.trim().toLowerCase();
      return this.phrases.filter((phrase) => {
        const haystack = `${phrase.expression} ${phrase.meaning} ${phrase.example} ${(phrase.themes || []).join(" ")}`.toLowerCase();
        return (this.phraseCategory === "all" || phrase.category === this.phraseCategory) && (!query || haystack.includes(query));
      });
    }

    getModel(id) {
      return this.models.find((model) => model.id === id) || null;
    }

    getAnalysis(modelId) {
      return this.analyses.find((analysis) => analysis.modelEssayId === modelId) || null;
    }

    practiceBoxId(module, sourceItemId) {
      return window.SielePracticeBox?.boxId(module, sourceItemId) || `practice_${module}_${sourceItemId}`;
    }

    copyText(text) {
      if (!text) return;
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).catch(() => {});
    }
  }

  window.SieleWritingStudy = WritingStudyCenter;
})();
