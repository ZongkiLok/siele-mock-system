(function () {
  function stamp() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  }

  function localClip(key,blob) {
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open("sieleLocalClips",1);
      request.onupgradeneeded=()=>request.result.createObjectStore("clips");
      request.onerror=()=>reject(request.error);
      request.onsuccess=()=>{
        const db=request.result, tx=db.transaction("clips",blob?"readwrite":"readonly"),store=tx.objectStore("clips");
        const op=blob?store.put(blob,key):store.get(key);
        tx.oncomplete=()=>{db.close();resolve(op.result)};
        tx.onabort=()=>{db.close();reject(tx.error)};
      };
    });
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
            <button type="button" data-action="server">历史录音</button>
          </div>
          <div class="recorder-status" data-role="status">等待麦克风授权。</div>
          <audio controls data-role="playback"></audio>
        </div>
      `;
      this.startBtn = this.container.querySelector('[data-action="start"]');
      this.pauseBtn = this.container.querySelector('[data-action="pause"]');
      this.stopBtn = this.container.querySelector('[data-action="stop"]');
      this.downloadBtn = this.container.querySelector('[data-action="download"]');
      this.serverBtn = this.container.querySelector('[data-action="server"]');
      this.status = this.container.querySelector('[data-role="status"]');
      this.playback = this.container.querySelector('[data-role="playback"]');
      this.startBtn.addEventListener("click", () => this.start());
      this.pauseBtn.addEventListener("click", () => this.togglePause());
      this.stopBtn.addEventListener("click", () => this.stop());
      this.downloadBtn.addEventListener("click", () => this.download());
      this.history=document.createElement("div");
      this.container.append(this.history);
      this.serverBtn.addEventListener("click", () => this.toggleHistory());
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
        this.startBtn.disabled=true;
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if(!this.container.isConnected){stream.getTracks().forEach(t=>t.stop());return}
        this.stream=stream;
        this.startedAt=Date.now();
        this.pauseMs=0;
        this.currentKey=crypto.randomUUID();
        if(window.AudioContext){
          try{
            const ctx=this.ctx=new AudioContext(),meter=ctx.createAnalyser(),buffer=new Uint8Array(meter.fftSize);
            ctx.createMediaStreamSource(stream).connect(meter);
            this.level=setInterval(()=>{
              if(this.mediaRecorder?.state!=="recording")return;
              meter.getByteTimeDomainData(buffer);
              const elapsed=Math.floor((Date.now()-this.startedAt-this.pauseMs)/1000);
              const peak=buffer.reduce((m,v)=>Math.max(m,Math.abs(v-128)),0);
              this.status.textContent="录音中 · "+elapsed+" 秒 · 峰值 "+Math.round(peak/128*100)+"%";
            },180);
          }catch{}
        }
        this.chunks = [];
        this.blob = null;
        const mimeType = this.pickMimeType();
        this.currentFilename = this.filename(mimeType.includes("mp4") ? "m4a" : "webm");
        this.mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
        this.mediaRecorder.addEventListener("dataavailable", (event) => {
          if (event.data && event.data.size > 0) this.chunks.push(event.data);
        });
        this.finished=new Promise(resolve=>this.resolveStop=resolve);
        this.mediaRecorder.addEventListener("stop", async () => {
          clearInterval(this.level);
          this.ctx?.close().catch(()=>{});
          clearTimeout(this.autoStop);
          this.blob = new Blob(this.chunks, { type: this.mediaRecorder.mimeType || "audio/webm" });
          stream.getTracks().forEach((track) => track.stop());
          if(this.playback.src)URL.revokeObjectURL(this.playback.src);
          if(this.container.isConnected)this.playback.src = URL.createObjectURL(this.blob);
          try{
            if(!this.blob.size)throw Error();
            await localClip(this.currentKey,this.blob);
            window.SieleStorage.addRecording({
              itemId:this.item.id,attempt:this.item.attempt,clip:this.currentKey,
              filename:this.currentFilename,title:this.item.title,createdAt:new Date().toISOString(),
              seconds:Math.round((Date.now()-this.startedAt-this.pauseMs)/1000),savedBy:"indexedDB"
            });
            this.status.textContent="已保存在本机 · "+this.currentFilename;
          }catch{this.status.textContent="本机保存失败，请立即下载录音。"}
          this.resolveStop();
          this.downloadBtn.disabled = false;
          this.serverBtn.disabled = false;
          this.startBtn.disabled = false;
          this.pauseBtn.disabled = true;
          this.pauseBtn.textContent = "暂停录音";
          this.stopBtn.disabled = true;
        });
        if(this.item.attempt){
          this.pauseBtn.hidden=true;
          this.autoStop=setTimeout(()=>this.stop(),(this.item.responseSeconds||120)*1000);
        }
        this.mediaRecorder.start();
        this.startBtn.disabled = true;
        this.pauseBtn.disabled = false;
        this.stopBtn.disabled = false;
        this.downloadBtn.disabled = true;
        this.serverBtn.disabled = true;
        this.status.innerHTML = '<span class="recording-dot"></span>正在录音...';
      } catch (error) {
        this.startBtn.disabled=false;
        this.stream?.getTracks().forEach(t=>t.stop());
        this.ctx?.close().catch(()=>{});
        clearInterval(this.level);clearTimeout(this.autoStop);this.resolveStop?.();
        this.status.textContent = `无法启动录音：${error.message}`;
      }
    }

    togglePause() {
      if (!this.mediaRecorder) return;
      if (this.mediaRecorder.state === "recording") {
        this.pauseStart=Date.now();this.mediaRecorder.pause();
        this.pauseBtn.textContent = "继续录音";
        this.status.textContent = "录音已暂停。";
      } else if (this.mediaRecorder.state === "paused") {
        this.pauseMs+=Date.now()-this.pauseStart; this.mediaRecorder.resume();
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

    async toggleHistory() {
      if(this.history.childElementCount){
        this.history.querySelectorAll("audio").forEach(a=>URL.revokeObjectURL(a.src));
        this.history.replaceChildren();return;
      }
      const records=window.SieleStorage.getRecordings().filter(r=>r.itemId===this.item.id&&r.clip);
      if(!records.length){this.status.textContent="本题还没有保存的录音。";return}
      for(const r of records.slice(0,12)){
        const row=document.createElement("p");
        row.textContent=new Date(r.createdAt).toLocaleString()+" · "+r.seconds+" 秒 ";
        const load=document.createElement("button");
        load.textContent="试听";
        load.onclick=async()=>{
          try{
            const blob=await localClip(r.clip);
            const audio=document.createElement("audio"),link=document.createElement("a");
            audio.controls=true;
            link.href=audio.src=URL.createObjectURL(blob);
            link.download=r.filename;link.textContent="下载";
            load.replaceWith(audio,link);
          }catch{load.textContent="无法读取录音"}
        };
        row.append(load);this.history.append(row);
      }
    }
  }
  window.SieleRecorder=SieleRecorder;
})();
