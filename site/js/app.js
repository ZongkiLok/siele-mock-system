(() => {
  const app = document.getElementById("app");
  const data = window.SIELE_DATA;
  const engine = new window.SieleExamEngine(app, data);
  const center = new window.SpanishAdvancedTrainingCenter(app, data, engine);
  center.start();
})();

// Let the local process exit when all study tabs have been closed.
if (location.hostname === "127.0.0.1" && location.port === "18786") {
  setInterval(() => fetch("/alive").catch(() => {}), 60000);
}
