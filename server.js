"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const port = Number(process.env.PORT || 18787);
const origin = "http://127.0.0.1:" + port;
require("./js/voice-tracks.js");
const types = {mp3:"audio/mpeg", html:"text/html", js:"text/javascript", css:"text/css", svg:"image/svg+xml", png:"image/png", md:"text/plain", txt:"text/plain"};
const files = new Set(["/index.html", "/README.md", ...Object.values(SpanishTracks).map(([file])=>"/audio-es/"+file),
  "/data/advanced-content.js", "/data/lexicon.js", "/data/reader-data.js", "/data/taller.js"]);
for (const dir of ["brand", "css", "js"]) {
  for (const name of fs.readdirSync(path.join(__dirname,dir))) {
    if (/^[a-z0-9.-]+\.(js|css|svg|png)$/.test(name)) files.add("/"+dir+"/"+name);
  }
}
const server = http.createServer(async (req,res)=>{
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.setHeader("Referrer-Policy","no-referrer");
  res.setHeader("Content-Security-Policy","default-src 'self'; connect-src 'self'; media-src 'self' blob:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'");
  const fail=(code)=>{res.writeHead(code);res.end()};
  if (!["127.0.0.1:"+port,"localhost:"+port].includes(req.headers.host) ||
      req.headers["sec-fetch-site"]==="cross-site" ||
      (req.headers.origin && req.headers.origin!=="http://"+req.headers.host)) return fail(403);
  try {
    const url = new URL(req.url,origin);
    const route = url.pathname==="/" ? "/index.html" : url.pathname;
    if (route==="/api/reading/imports" && req.method==="GET" || route==="/api/reading/import" && req.method==="POST")
      return await require("./reader-import.cjs")(req,res);
    if (route==="/api/grammar" && req.method==="POST")
      return await require("./reader-grammar.cjs")(req,res);
    if (req.method!=="GET" && req.method!=="HEAD") return fail(405);
    if (route==="/api/reading"){
      let feed;
      try {feed=require("./reader-feed.cjs")}
      catch(e){
        if(e.code!=="MODULE_NOT_FOUND")throw e;
        res.setHeader("Content-Type","application/json");
        return res.end(JSON.stringify({rows:[],setup:true}));
      }
      return await feed(req,res);
    }
    if(!files.has(route))return fail(404);
    const file=path.join(__dirname,route);
    if(fs.realpathSync(file)!==file||!fs.statSync(file).isFile())return fail(404);
    if(route.startsWith("/audio-es/")){
      const size=fs.statSync(file).size;
      res.setHeader("Content-Type",types.mp3);
      res.setHeader("Accept-Ranges","bytes");
      const range=req.method==="GET" && req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
      let start=0,end=size-1;
      if(range && (range[1]||range[2])){
        start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]));
        if(range[1]&&range[2])end=Math.min(end,Number(range[2]));
        if(start>end){
          res.setHeader("Content-Range","bytes */"+size);
          return fail(416);
        }
        res.statusCode=206;
        res.setHeader("Content-Range",`bytes ${start}-${end}/${size}`);
      }
      res.setHeader("Content-Length",end-start+1);
      if(req.method==="HEAD")return res.end();
      return fs.createReadStream(file,{start,end}).on("error",()=>res.destroy()).pipe(res);
    }
    res.setHeader("Content-Type",types[path.extname(file).slice(1)]+"; charset=utf-8");
    if(req.method==="HEAD")return res.end();
    fs.createReadStream(file).on("error",()=>res.destroy()).pipe(res);
  } catch { if(!res.headersSent)fail(500);else res.destroy() }
});
server.listen(port,"127.0.0.1",()=>{
  console.log("西班牙语高阶训练中心  "+origin+"/");
  if(process.argv.includes("--open")&&process.platform==="darwin")
    require("node:child_process").execFile("/usr/bin/open",[origin+"/"]);
});
