(async function () {
  const app = document.getElementById("app");
  try {
    const data = await window.SieleDataLoader.load();
    const engine = new window.SieleExamEngine(app, data);
    engine.start();
  } catch (error) {
    app.innerHTML = `
      <main class="error-screen">
        <div class="system-mark">ERROR</div>
        <h1>题库加载失败</h1>
        <p>如果你直接打开 HTML，请先运行转换脚本生成 js/generated-data.js；也可以用 node server.js 从 localhost 打开。</p>
        <pre>${String(error.stack || error.message || error)}</pre>
      </main>
    `;
  }
})();
