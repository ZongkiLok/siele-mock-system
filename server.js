#!/usr/bin/env node
const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 4173);
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".webm": "audio/webm",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".doc": "application/msword",
  ".zip": "application/zip",
  ".rar": "application/vnd.rar",
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function safeJoin(root, requestPath) {
  const decoded = decodeURIComponent(requestPath.split("?")[0]);
  const target = path.normalize(path.join(root, decoded));
  if (!target.startsWith(root)) return null;
  return target;
}

function sanitizeFilename(name) {
  return String(name || "")
    .replace(/[\\/:*?"<>|]/g, "_")
    .replace(/\s+/g, "_")
    .slice(0, 180) || `speaking_task_${Date.now()}.webm`;
}

const server = http.createServer((req, res) => {
  const parsed = new URL(req.url, `http://${req.headers.host}`);

  if (req.method === "POST" && parsed.pathname === "/api/recordings") {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const recordingsDir = path.join(ROOT, "recordings");
      fs.mkdirSync(recordingsDir, { recursive: true });
      const filename = sanitizeFilename(parsed.searchParams.get("filename"));
      const target = path.join(recordingsDir, filename);
      fs.writeFileSync(target, Buffer.concat(chunks));
      send(res, 200, JSON.stringify({ ok: true, filename, path: `recordings/${filename}` }), {
        "Content-Type": "application/json; charset=utf-8",
      });
    });
    req.on("error", (error) => send(res, 500, String(error), { "Content-Type": "text/plain; charset=utf-8" }));
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    send(res, 405, "Method not allowed", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }

  const requestPath = parsed.pathname === "/" ? "/index.html" : parsed.pathname;
  const target = safeJoin(ROOT, requestPath);
  if (!target) {
    send(res, 403, "Forbidden", { "Content-Type": "text/plain; charset=utf-8" });
    return;
  }
  fs.stat(target, (err, stat) => {
    if (err || !stat.isFile()) {
      send(res, 404, "Not found", { "Content-Type": "text/plain; charset=utf-8" });
      return;
    }
    const headers = { "Content-Type": MIME[path.extname(target).toLowerCase()] || "application/octet-stream" };
    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(target).pipe(res);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`SIELE mock system running at http://127.0.0.1:${PORT}`);
});
