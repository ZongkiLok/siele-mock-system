(function () {
  const MODES = {
    copy: "看着抄写",
    memory: "隐藏原文默写",
    imitation: "逐句仿写",
    sentence_making: "表达造句",
    template_rewrite: "模板套写",
    theme_paragraph: "主题段落练习",
    template_speaking: "模板套说",
    oral_outline: "主题口头提纲",
  };

  const PLACEHOLDERS = {
    copy: "请在这里抄写或默写这段内容。你可以先看着抄，再隐藏原文默写。",
    memory: "当前为默写模式。请凭记忆写出原文、表达或结构。",
    imitation: "请在这里仿写当前句子，尝试替换主题、动词、名词和连接词。",
    sentence_making: "请在这里抄写、默写或造句，尝试使用左侧的高频表达。",
    template_rewrite: "请在这里根据模板写一段自己的版本，替换括号中的内容。",
    theme_paragraph: "请在这里使用本主题的词汇和论点写一个 80-120 词的 B2 水平短段。",
    template_speaking: "请在这里把口语模板改成自己的版本，整理成可以开口说的提纲。",
    oral_outline: "请在这里用本主题的词汇和论点写出口头回答提纲，然后录音练习。",
  };

  const configs = new Map();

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

  function charCount(text) {
    return String(text || "").length;
  }

  function safeId(value) {
    return String(value || "item").replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 120);
  }

  function boxId(module, sourceItemId) {
    return `practice_${safeId(module)}_${safeId(sourceItemId)}`;
  }

  function practiceId(config, mode) {
    return `${config.module}:${config.sourceItemId}:${mode}`;
  }

  function normalizeConfig(config) {
    const modes = (config.modes || ["copy", "memory"]).filter((mode) => MODES[mode]);
    return {
      module: config.module || "writing_study",
      sourceItemId: config.sourceItemId || "item",
      title: config.title || "记忆练习区",
      sourceTitle: config.sourceTitle || "原文",
      referenceText: config.referenceText || "",
      compareText: config.compareText || config.referenceText || "",
      chinesePrompt: config.chinesePrompt || "",
      keywordHint: Array.isArray(config.keywordHint) ? config.keywordHint.join(" / ") : (config.keywordHint || ""),
      placeholder: config.placeholder || "",
      modes: modes.length ? modes : ["copy"],
      defaultMode: modes.includes(config.defaultMode) ? config.defaultMode : (modes[0] || "copy"),
      sourceTargetId: config.sourceTargetId || "",
      compact: !!config.compact,
    };
  }

  function render(configInput) {
    const config = normalizeConfig(configInput || {});
    const id = boxId(config.module, config.sourceItemId);
    configs.set(id, config);
    const current = window.SieleStorage?.getMemoryPracticeRecord?.(practiceId(config, config.defaultMode));
    const text = current?.userInput || "";
    const history = window.SieleStorage?.getMemoryPracticeHistoryFor?.(config.module, config.sourceItemId) || [];
    const modeButtons = config.modes.map((mode) => `
      <button type="button" class="${mode === config.defaultMode ? "active" : ""}" data-practice-mode="${mode}">${MODES[mode]}</button>
    `).join("");

    return `
      <section class="practice-box ${config.compact ? "compact" : ""}" data-practice-box="${id}" data-practice-mode-current="${config.defaultMode}">
        <div class="practice-box-head">
          <div>
            <h3>${escapeHtml(config.title)}</h3>
            <p class="meta">${escapeHtml(config.sourceTitle)}</p>
          </div>
          <span class="tag ok" data-practice-status>已准备</span>
        </div>
        <div class="practice-modes">${modeButtons}</div>
        <div class="practice-mode-note" data-practice-mode-note ${config.defaultMode === "memory" ? "" : "hidden"}>当前为默写模式，原文已隐藏。</div>
        <div class="practice-reference-panel" data-practice-reference-panel>
          <div class="practice-reference-head">
            <strong>原文 / 提示</strong>
            <span class="meta">${escapeHtml(MODES[config.defaultMode])}</span>
          </div>
          <div class="practice-reference" data-practice-reference>${escapeHtml(config.referenceText || config.chinesePrompt || config.keywordHint)}</div>
        </div>
        <textarea class="practice-input" data-practice-input placeholder="${escapeHtml(config.placeholder || PLACEHOLDERS[config.defaultMode])}">${escapeHtml(text)}</textarea>
        <div class="practice-stats">
          <span>字数：<strong data-practice-word-count>${wordCount(text)}</strong></span>
          <span>字符：<strong data-practice-char-count>${charCount(text)}</strong></span>
          <span class="meta" data-practice-updated>${current?.updatedAt ? `上次保存：${escapeHtml(current.updatedAt)}` : "尚未输入"}</span>
        </div>
        <div class="practice-actions">
          <button type="button" data-practice-toggle-source>隐藏原文</button>
          <button type="button" data-practice-chinese>显示中文提示</button>
          <button type="button" data-practice-keywords>显示关键词提示</button>
          <button type="button" data-practice-restore>恢复全部内容</button>
          <button type="button" data-practice-compare>对照原文</button>
          <button type="button" data-practice-save>保存</button>
          <button type="button" data-practice-copy>复制我的内容</button>
          <button type="button" class="danger" data-practice-clear>清空</button>
        </div>
        <div class="practice-hint" data-practice-hint hidden></div>
        <div class="practice-compare" data-practice-compare-panel hidden></div>
        <details class="practice-history">
          <summary>历史练习记录 (${history.length})</summary>
          ${history.length ? `<ul class="plain-list">${history.slice(0, 5).map((item) => `
            <li><strong>${escapeHtml(MODES[item.mode] || item.mode)}</strong> ${escapeHtml(item.savedAt || item.updatedAt || "")} / ${Number(item.wordCount || 0)} 词</li>
          `).join("")}</ul>` : "<p class='meta'>暂无手动保存记录。输入会自动保存，点击“保存”会生成历史快照。</p>"}
        </details>
      </section>
    `;
  }

  function bindAll(root = document) {
    root.querySelectorAll("[data-practice-box]").forEach((box) => bind(box));
  }

  function bind(box) {
    if (box.dataset.practiceBound === "true") return;
    box.dataset.practiceBound = "true";
    const id = box.getAttribute("data-practice-box");
    const config = configs.get(id);
    if (!config) return;
    const input = box.querySelector("[data-practice-input]");
    const wordNode = box.querySelector("[data-practice-word-count]");
    const charNode = box.querySelector("[data-practice-char-count]");
    const status = box.querySelector("[data-practice-status]");
    const updated = box.querySelector("[data-practice-updated]");
    const reference = box.querySelector("[data-practice-reference]");
    const modeNote = box.querySelector("[data-practice-mode-note]");
    const toggleSource = box.querySelector("[data-practice-toggle-source]");
    let currentMode = box.getAttribute("data-practice-mode-current") || config.defaultMode;
    let sourceHidden = currentMode === "memory";

    function currentPracticeId() {
      return practiceId(config, currentMode);
    }

    function updateCounts() {
      wordNode.textContent = wordCount(input.value);
      charNode.textContent = charCount(input.value);
    }

    function setStatus(text, ok = true) {
      status.textContent = text;
      status.classList.toggle("ok", ok);
      status.classList.toggle("warn", !ok);
    }

    function makeRecord() {
      return {
        practiceId: currentPracticeId(),
        module: config.module,
        sourceItemId: config.sourceItemId,
        mode: currentMode,
        userInput: input.value,
        wordCount: wordCount(input.value),
        charCount: charCount(input.value),
      };
    }

    function save(auto = true) {
      const saved = window.SieleStorage?.setMemoryPracticeRecord?.(makeRecord());
      if (!saved) return;
      updated.textContent = `上次保存：${saved.updatedAt}`;
      setStatus(auto ? "已自动保存" : "已保存");
    }

    function setSourceHidden(hidden) {
      sourceHidden = hidden;
      const panel = box.querySelector("[data-practice-reference-panel]");
      panel.classList.toggle("hidden-source", hidden);
      reference.textContent = hidden ? (config.chinesePrompt || config.keywordHint || "原文已隐藏，请凭记忆完成。") : (config.referenceText || config.chinesePrompt || config.keywordHint);
      toggleSource.textContent = hidden ? "显示原文" : "隐藏原文";
      modeNote.hidden = !hidden;
      if (config.sourceTargetId) {
        document.querySelectorAll(`[data-practice-source-view="${CSS.escape(config.sourceTargetId)}"]`).forEach((target) => {
          target.classList.toggle("practice-source-hidden", hidden);
        });
      }
    }

    function loadMode(mode) {
      currentMode = mode;
      box.setAttribute("data-practice-mode-current", mode);
      box.querySelectorAll("[data-practice-mode]").forEach((button) => button.classList.toggle("active", button.getAttribute("data-practice-mode") === mode));
      const record = window.SieleStorage?.getMemoryPracticeRecord?.(currentPracticeId());
      input.value = record?.userInput || "";
      input.placeholder = config.placeholder || PLACEHOLDERS[mode] || PLACEHOLDERS.copy;
      updateCounts();
      setStatus(record ? "已读取上次练习" : "已切换模式");
      updated.textContent = record?.updatedAt ? `上次保存：${record.updatedAt}` : "尚未输入";
      setSourceHidden(mode === "memory");
      hideCompare(box);
    }

    input.addEventListener("input", () => {
      updateCounts();
      save(true);
    });

    box.querySelectorAll("[data-practice-mode]").forEach((button) => {
      button.addEventListener("click", () => loadMode(button.getAttribute("data-practice-mode")));
    });

    toggleSource.addEventListener("click", () => setSourceHidden(!sourceHidden));

    box.querySelector("[data-practice-chinese]").addEventListener("click", () => {
      box.querySelector("[data-practice-hint]").hidden = false;
      box.querySelector("[data-practice-hint]").innerHTML = `<strong>中文提示：</strong>${escapeHtml(config.chinesePrompt || "暂无中文提示。")}`;
      setSourceHidden(true);
    });

    box.querySelector("[data-practice-keywords]").addEventListener("click", () => {
      box.querySelector("[data-practice-hint]").hidden = false;
      box.querySelector("[data-practice-hint]").innerHTML = `<strong>关键词提示：</strong>${escapeHtml(config.keywordHint || "暂无关键词提示。")}`;
      setSourceHidden(true);
    });

    box.querySelector("[data-practice-restore]").addEventListener("click", () => {
      box.querySelector("[data-practice-hint]").hidden = true;
      setSourceHidden(false);
    });

    box.querySelector("[data-practice-save]").addEventListener("click", () => {
      const record = window.SieleStorage?.setMemoryPracticeRecord?.(makeRecord());
      if (record) window.SieleStorage?.addMemoryPracticeHistory?.(record);
      setStatus("已保存历史");
      refreshHistory(box, config);
    });

    box.querySelector("[data-practice-copy]").addEventListener("click", () => {
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(input.value || "").catch(() => {});
      setStatus("已复制");
    });

    box.querySelector("[data-practice-clear]").addEventListener("click", () => {
      if (!confirm("清空当前练习内容吗？")) return;
      input.value = "";
      window.SieleStorage?.clearMemoryPracticeRecord?.(currentPracticeId());
      updateCounts();
      setStatus("已清空", false);
      updated.textContent = "尚未输入";
      hideCompare(box);
    });

    box.querySelector("[data-practice-compare]").addEventListener("click", () => {
      const panel = box.querySelector("[data-practice-compare-panel]");
      panel.hidden = false;
      panel.innerHTML = renderComparison(config.compareText || config.referenceText, input.value);
      setStatus("已生成对照");
    });

    updateCounts();
    setSourceHidden(sourceHidden);
  }

  function hideCompare(box) {
    const panel = box.querySelector("[data-practice-compare-panel]");
    if (panel) {
      panel.hidden = true;
      panel.innerHTML = "";
    }
  }

  function refreshHistory(box, config) {
    const history = window.SieleStorage?.getMemoryPracticeHistoryFor?.(config.module, config.sourceItemId) || [];
    const details = box.querySelector(".practice-history");
    if (!details) return;
    details.innerHTML = `
      <summary>历史练习记录 (${history.length})</summary>
      ${history.length ? `<ul class="plain-list">${history.slice(0, 5).map((item) => `
        <li><strong>${escapeHtml(MODES[item.mode] || item.mode)}</strong> ${escapeHtml(item.savedAt || item.updatedAt || "")} / ${Number(item.wordCount || 0)} 词</li>
      `).join("")}</ul>` : "<p class='meta'>暂无手动保存记录。输入会自动保存，点击“保存”会生成历史快照。</p>"}
    `;
  }

  function tokenize(text) {
    return String(text || "").match(/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9]+|[^\s]/g) || [];
  }

  function lcs(a, b) {
    const dp = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i -= 1) {
      for (let j = b.length - 1; j >= 0; j -= 1) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const pairs = new Set();
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) {
        pairs.add(`r${i}`);
        pairs.add(`u${j}`);
        i += 1;
        j += 1;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        i += 1;
      } else {
        j += 1;
      }
    }
    return pairs;
  }

  function renderTokenList(tokens, pairs, prefix, missClass) {
    return tokens.map((token, idx) => {
      const same = pairs.has(`${prefix}${idx}`);
      return `<span class="diff-token ${same ? "same" : missClass}">${escapeHtml(token)}</span>`;
    }).join(" ");
  }

  function renderComparison(referenceText, userInput) {
    const refTokens = tokenize(referenceText);
    const userTokens = tokenize(userInput);
    const pairs = lcs(refTokens, userTokens);
    return `
      <div class="compare-grid">
        <section>
          <h4>原文</h4>
          <div class="diff-text">${renderTokenList(refTokens, pairs, "r", "missing") || "<span class='meta'>无原文。</span>"}</div>
        </section>
        <section>
          <h4>我的输入</h4>
          <div class="diff-text">${renderTokenList(userTokens, pairs, "u", "extra") || "<span class='meta'>暂无输入。</span>"}</div>
        </section>
      </div>
      <p class="meta">绿色为顺序匹配；黄色为原文中缺失；蓝色为多写或可能需要检查的部分。</p>
    `;
  }

  function getValue(id) {
    return document.querySelector(`[data-practice-box="${CSS.escape(id)}"] [data-practice-input]`)?.value || "";
  }

  window.SielePracticeBox = {
    render,
    bindAll,
    boxId,
    getValue,
    modes: MODES,
  };
})();
