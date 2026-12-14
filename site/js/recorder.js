(function () {
  function stamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  }

  class SieleRecorder {
    constructor(container, item, number) {
      this.container = container;
      this.item = item;
      this.number = number;
      this.mediaRecorder = null;
      this.chunks = [];
      this.blob = null;
      this.render();
    }

    render() {
      this.container.innerHTML = `
        <div class="recorder-panel">
          <div class="recorder-tools">
            <button type="button" class="primary" data-action="start">开始录音</button>
            <button type="button" data-action="pause" disabled>暂停录音</button>
            <button type="button" data-action="stop" disabled>停止录音</button>
            <button type="button" data-action="download" disabled>下载录音</button>
          </div>
          <div class="recorder-status" data-role="status">等待麦克风授权。</div>
          <audio controls data-role="playback"></audio>
        </div>
      `;
      this.startBtn = this.container.querySelector('[data-action="start"]');
      this.pauseBtn = this.container.querySelector('[data-action="pause"]');
      this.stopBtn = this.container.querySelector('[data-action="stop"]');
      this.downloadBtn = this.container.querySelector('[data-action="download"]');
      this.status = this.container.querySelector('[data-role="status"]');
      this.playback = this.container.querySelector('[data-role="playback"]');
      this.startBtn.addEventListener("click", () => this.start());
      this.pauseBtn.addEventListener("click", () => this.togglePause());
      this.stopBtn.addEventListener("click", () => this.stop());
      this.downloadBtn.addEventListener("click", () => this.download());
    }

    filename(extension = "webm") {
      return `speaking_task_${String(this.number).padStart(2, "0")}_${stamp()}.${extension}`;
    }

    async start() {
      if (!navigator.mediaDevices || !window.MediaRecorder) {
        this.status.textContent = "当前浏览器不支持 MediaRecorder。请使用 Chrome、Edge 或 Safari 新版本。";
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.chunks = [];
        this.blob = null;
        const mimeType = this.pickMimeType();
        this.currentFilename = this.filename(mimeType.includes("mp4") ? "m4a" : "webm");
        this.mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        this.mediaRecorder.addEventListener("dataavailable", (event) => {
          if (event.data && event.data.size > 0) this.chunks.push(event.data);
        });
        this.mediaRecorder.addEventListener("stop", () => {
          this.blob = new Blob(this.chunks, { type: this.mediaRecorder.mimeType || "audio/webm" });
          stream.getTracks().forEach((track) => track.stop());
          this.playback.src = URL.createObjectURL(this.blob);
          this.downloadBtn.disabled = false;
          this.startBtn.disabled = false;
          this.pauseBtn.disabled = true;
          this.pauseBtn.textContent = "暂停录音";
          this.stopBtn.disabled = true;
          this.status.innerHTML = `录音完成：${this.currentFilename}`;
          window.SieleStorage.addRecording({
            itemId: this.item.id,
            title: this.item.title,
            filename: this.currentFilename,
            createdAt: new Date().toISOString(),
            savedBy: "browser",
          });
        });
        this.mediaRecorder.start();
        this.startBtn.disabled = true;
        this.pauseBtn.disabled = false;
        this.stopBtn.disabled = false;
        this.downloadBtn.disabled = true;
        this.status.innerHTML = '<span class="recording-dot"></span>正在录音...';
      } catch (error) {
        this.status.textContent = `无法启动录音：${error.message}`;
      }
    }

    togglePause() {
      if (!this.mediaRecorder) return;
      if (this.mediaRecorder.state === "recording") {
        this.mediaRecorder.pause();
        this.pauseBtn.textContent = "继续录音";
        this.status.textContent = "录音已暂停。";
      } else if (this.mediaRecorder.state === "paused") {
        this.mediaRecorder.resume();
        this.pauseBtn.textContent = "暂停录音";
        this.status.innerHTML = '<span class="recording-dot"></span>正在录音...';
      }
    }

    pickMimeType() {
      const safari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
      const types = safari ? ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"] : ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"];
      return types.find((type) => MediaRecorder.isTypeSupported(type)) || "";
    }

    stop() {
      if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
        this.pauseBtn.disabled = true;
        this.mediaRecorder.stop();
      }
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
      this.status.textContent = `已触发下载：${link.download}`;
    }

  }

  window.SieleRecorder = SieleRecorder;
})();