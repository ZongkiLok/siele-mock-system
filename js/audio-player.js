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
      this.limit = Number(item.playLimit ?? 2);
      this.playCount = window.SieleStorage.getAudioPlayCount(item.id);
      this.startedThisRun = false;
      this.render();
    }

    render() {
      this.container.innerHTML = "";
      this.renderFile();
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
      range.disabled = !!this.item.strict;
      range.setAttribute("aria-label","音频进度");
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
        if (!this.item.strict && Number.isFinite(audio.duration) && audio.duration > 0) {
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
        if (!this.destroyed) this.fileError();
      });
      this.updateFile();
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

    fileError() {
      if (this.startedThisRun) {
        this.startedThisRun = false;
        window.SieleStorage.setAudioPlayCount(this.item.id, --this.playCount);
      }
      this.failed = true;
      this.button.disabled = false;
      this.button.textContent = "重试";
      this.note.textContent = "音频无法播放，请检查本地文件。此次不计入播放次数。";
    }

    async toggleFile() {
      if (this.pending || this.destroyed) return;
      if (!this.audio.paused) {
        if (!this.item.strict) this.audio.pause();
        return;
      }
      if (!this.startedThisRun) {
        if (!this.canStartPlayback()) return;
        this.startedThisRun = true;
      }
      this.pending = true;
      this.failed = false;
      this.button.disabled = true;
      try {
        if (this.audio.error) this.audio.load();
        if (this.audio.ended) this.audio.currentTime = 0;
        await this.audio.play();
        this.updateFile();
      } catch {
        if (!this.destroyed) this.fileError();
      } finally {
        this.pending = false;
      }
    }

    updateFile() {
      const audio = this.audio;
      if (!audio || this.failed || this.destroyed) return;
      const duration = audio.duration || 0;
      const current = audio.currentTime || 0;
      this.range.value = duration ? String(Math.floor(current / duration * 1000)) : "0";
      this.time.textContent = `${fmt(current)} / ${fmt(duration)}`;
      const locked = this.item.strict && this.startedThisRun;
      const exhausted = this.limit && this.playCount >= this.limit && !this.startedThisRun;
      this.button.disabled = !!(locked || exhausted);
      this.button.textContent = exhausted ? "已播完" : locked ? "播放中" : audio.paused ? "播放" : "暂停";
      const source = this.item.voiceLabel ? `西班牙西语 · ${this.item.voiceLabel}合成` : this.item.synthetic ? "合成音轨" : "本地录音";
      const hint = exhausted ? "已达播放上限。" : this.item.strict ? "播放期间不可暂停或拖动。" : "可暂停和拖动。";
      this.note.textContent = `${source} · ${this.playCount}/${this.limit || "不限"} 次。${hint}`;
    }

    destroy() {
      this.destroyed = true;
      if (this.audio) {
        this.audio.pause();
        this.audio.removeAttribute("src");
        this.audio.load();
      }
    }
  }

  window.SieleAudioPlayer = SieleAudioPlayer;
})();
