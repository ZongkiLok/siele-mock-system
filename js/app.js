(async function () {
  const app = document.getElementById("app");
  try {
    const data = window.SIELE_DATA;
    window.centroDesktop = document.documentElement.hasAttribute("data-desktop");
    window.centroLocal = !window.centroDesktop && location.protocol === "http:" && ["127.0.0.1","localhost"].includes(location.hostname);
    for (const task of data.listening.tasks) {
      const track = window.SpanishTracks?.[task.id];
      const item = task.audioItems?.[0];
      if (!track || !item || task.origin !== "ai_generated_full") continue;
      const [file, cues, voiceLabel] = track;
      Object.assign(item, {audioMode:"file", audioPath:"audio-es/"+file,
        cues, voiceLabel, originalPath:null, textOnly:false});
    }
    const engine = new window.SieleExamEngine(app, data);
    const center = new window.SpanishAdvancedTrainingCenter(app, data, engine);
    if(window.centroLocal){
      try{const response=await fetch("/api/reading/imports",{cache:"no-store"});if(response.ok)window.localReadingImports=(await response.json()).rows||[]}catch{ /* 本地导入服务不可用时仍可阅读内置文章 */ }
    }
    if(window.centroDesktop){
      setInterval(()=>fetch("/alive",{cache:"no-store"}).catch(()=>{}),120000);
      try{window.localReadingImports=await centroRescue.articles()}catch{console.warn("本机文章库不可用")}
    }
    if(window.centroLocal||window.centroDesktop){
      try{await centroRescue.checkpoint()}catch(e){console.warn("本机快照失败",e);alert("未保存升级快照，请在资料页手动备份。")}
    }
    center.start();
  } catch (error) {
    app.innerHTML = `
      <main class="error-screen">
        <div class="system-mark">ERROR</div>
        <h1>训练中心加载失败</h1>
        <p>请确认 js/generated-data.js 与 data/advanced-content.js 存在；录音训练建议双击“启动学习.command”。</p>
        <pre>${String(error.stack || error.message || error)}</pre>
      </main>
    `;
  }
})();
