(function () {
  function fmt(seconds) {
    if (!Number.isFinite(seconds)) return "00:00";
    const min = Math.floor(seconds / 60);
    const sec = Math.floor(seconds % 60);
    return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  class SieleAudioPlayer {
    constructor(container, item) {
      this.container = container;
      this.item = item;
      this.mode = item.audioMode || (item.audio ? "file" : "tts");
      this.limit = Number(item.playLimit ?? 2);
      this.playCount = window.SieleStorage.getAudioPlayCount(item.id);
      this.startedThisRun = false;
      this.utterance = null;
      this.ttsState = "idle";
      this.render();
    }

    render() {
      this.container.innerHTML = "";
      if (this.mode === "tts") this.renderTts();
      else this.renderFile();
    }

    renderFile() {
      const wrapper = document.createElement("div");
      wrapper.className = "audio-player";
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "播放";
      button.className = "primary";
      const range = document.createElement("input");
      range.type = "range";
      range.min = "0";
      range.max = "1000";
      range.value = "0";
      const time = document.createElement("div");
      time.className = "audio-time";
      time.textContent = "00:00 / 00:00";
      const note = document.createElement("div");
      note.className = "audio-note";
      const audio = document.createElement("audio");
      audio.preload = "metadata";
      audio.src = this.item.audio || this.item.audioPath || this.item.audioPrompt;
      this.audio = audio;
      this.button = button;
      this.range = range;
      this.time = time;
      this.note = note;

      wrapper.append(button, range, time, note, audio);
      this.container.appendChild(wrapper);

      button.addEventListener("click", () => this.toggleFile());
      range.addEventListener("input", () => {
        if (Number.isFinite(audio.duration) && audio.duration > 0) {
          audio.currentTime = (Number(range.value) / 1000) * audio.duration;
        }
      });
      audio.addEventListener("timeupdate", () => this.updateFile());
      audio.addEventListener("loadedmetadata", () => this.updateFile());
      audio.addEventListener("pause", () => {
        if (!audio.ended) button.textContent = "播放";
      });
      audio.addEventListener("ended", () => {
        this.startedThisRun = false;
        button.textContent = "播放";
        this.updateFile();
      });
      audio.addEventListener("error", () => {
        note.textContent = "音频无法播放。若是 WMA 文件，请查看 README 中的兼容性说明。";
      });
      this.updateFile();
    }

    renderTts() {
      const wrapper = document.createElement("div");
      wrapper.className = "tts-player";
      wrapper.innerHTML = `
        <div class="tts-head">
          <strong>本题使用机器朗读</strong>
          <span class="tag">语言 ${this.item.ttsLang || "es-ES"}</span>
        </div>
        <div class="tts-controls">
          <button type="button" class="primary" data-tts="play">播放朗读</button>
          <button type="button" data-tts="pause">暂停朗读</button>
          <button type="button" data-tts="resume">继续朗读</button>
          <button type="button" data-tts="stop">停止朗读</button>
          <button type="button" data-tts="replay">重新播放</button>
        </div>
        <div class="audio-note" data-role="tts-note"></div>
      `;
      this.container.appendChild(wrapper);
      this.note = wrapper.querySelector("[data-role='tts-note']");
      wrapper.querySelector("[data-tts='play']").addEventListener("click", () => this.playTts(false));
      wrapper.querySelector("[data-tts='pause']").addEventListener("click", () => this.pauseTts());
      wrapper.querySelector("[data-tts='resume']").addEventListener("click", () => this.resumeTts());
      wrapper.querySelector("[data-tts='stop']").addEventListener("click", () => this.stopTts(false));
      wrapper.querySelector("[data-tts='replay']").addEventListener("click", () => this.playTts(true));
      this.updateTtsNote();
    }

    canStartPlayback() {
      if (this.limit && this.playCount >= this.limit) {
        this.note.textContent = `已达到播放次数限制 ${this.limit}/${this.limit}。`;
        return false;
      }
      this.playCount += 1;
      window.SieleStorage.setAudioPlayCount(this.item.id, this.playCount);
      return true;
    }

    toggleFile() {
      if (!this.audio) return;
      if (!this.audio.paused) {
        this.audio.pause();
        return;
      }
      if (!this.startedThisRun) {
        if (!this.canStartPlayback()) return;
        this.startedThisRun = true;
      }
      this.audio.play().then(() => {
        this.button.textContent = "暂停";
        this.updateFile();
      }).catch((error) => {
        this.note.textContent = `播放被浏览器阻止或音频格式不支持：${error.message}`;
      });
    }

    updateFile() {
      const audio = this.audio;
      if (!audio) return;
      const duration = audio.duration || 0;
      const current = audio.currentTime || 0;
      this.range.value = duration ? String(Math.floor((current / duration) * 1000)) : "0";
      this.time.textContent = `${fmt(current)} / ${fmt(duration)}`;
      this.note.textContent = `真实音频。播放次数 ${this.playCount}/${this.limit || "不限"}。${this.limit && this.playCount >= this.limit && audio.paused ? "已达到本题播放上限。" : "可暂停继续，重新开始会计入次数。"}`;
    }

    pickSpanishVoice() {
      const synth = window.speechSynthesis;
      if (!synth) return null;
      const voices = synth.getVoices ? synth.getVoices().filter(v=>v.localService) : [];
      const preferred = [this.item.ttsLang || "es-ES", "es-ES", "es-MX", "es-US"];
      for (const lang of preferred) {
        const exact = voices.find((voice) => voice.lang === lang);
        if (exact) return exact;
      }
      return voices.find((voice) => String(voice.lang || "").toLowerCase().startsWith("es")) || null;
    }

    playTts(forceReplay) {
      if (!("speechSynthesis" in window) || !window.SpeechSynthesisUtterance) {
        this.note.textContent = "当前浏览器不支持 Web Speech API。请使用 Chrome、Edge 或 Safari 新版本。";
        return;
      }
      if (!this.item.ttsText) {
        this.note.textContent = "缺少 TTS 文本，无法朗读。";
        return;
      }
      if (!forceReplay && this.ttsState === "playing") return;
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending || window.speechSynthesis.paused) {
        window.speechSynthesis.cancel();
      }
      if (!this.canStartPlayback()) return;

      const utterance = new SpeechSynthesisUtterance(this.item.ttsText.replace(/^(Laura|Diego|Persona [1-4]|Ana|Periodista): /gm,""));
      utterance.lang = this.item.ttsLang || "es-ES";
      utterance.rate = 0.92;
      utterance.pitch = 1;
      const voice = this.pickSpanishVoice();
      if (!voice) {this.note.textContent="请先安装系统西语语音后再播放。";return;}
      utterance.voice = voice;
      utterance.onstart = () => {
        this.ttsState = "playing";
        this.updateTtsNote("正在机器朗读。");
      };
      utterance.onpause = () => {
        this.ttsState = "paused";
        this.updateTtsNote("已暂停朗读。");
      };
      utterance.onresume = () => {
        this.ttsState = "playing";
        this.updateTtsNote("继续朗读中。");
      };
      utterance.onend = () => {
        this.ttsState = "ended";
        this.utterance = null;
        this.updateTtsNote("朗读结束。");
      };
      utterance.onerror = (event) => {
        this.ttsState = "idle";
        this.updateTtsNote(`机器朗读失败：${event.error || "unknown"}`);
      };
      this.utterance = utterance;
      window.speechSynthesis.speak(utterance);
      this.updateTtsNote("准备朗读。");
    }

    pauseTts() {
      if (window.speechSynthesis && window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
      }
    }

    resumeTts() {
      if (window.speechSynthesis && window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }
    }

    stopTts(silent) {
      if (window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      this.ttsState = "stopped";
      this.utterance = null;
      if (!silent) this.updateTtsNote("已停止朗读。");
    }

    updateTtsNote(prefix) {
      if (!this.note) return;
      const lang = this.item.ttsLang || "es-ES";
      const state = prefix || "可播放机器朗读。";
      this.note.textContent = `${state} 语言 ${lang}。播放次数 ${this.playCount}/${this.limit || "不限"}。`;
    }

    destroy() {
      if (this.audio) {
        this.audio.pause();
        this.audio.src = "";
      }
      if (this.mode === "tts") this.stopTts(true);
    }
  }

  window.SieleAudioPlayer = SieleAudioPlayer;
})();
