(async function () {
  const app = document.getElementById("app");
  try {
    const data = window.SIELE_DATA;
    window.centroLocal = location.protocol === "http:" && ["127.0.0.1","localhost"].includes(location.hostname);
    const engine = new window.SieleExamEngine(app, data);
    const center = new window.SpanishAdvancedTrainingCenter(app, data, engine);
    if(window.centroLocal){
      try{const response=await fetch("/api/reading/imports",{cache:"no-store"});if(response.ok)window.localReadingImports=(await response.json()).rows||[]}catch{ /* 本地导入服务不可用时仍可阅读内置文章 */ }
    }
    if(window.centroLocal){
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
