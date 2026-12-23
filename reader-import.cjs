const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {execFile}=require("node:child_process");
const {promisify}=require("node:util");
const run=promisify(execFile);
const ROOT=__dirname, STORE=path.join(ROOT,"data/reading-imports-local.json"), LIMIT=20*1024*1024;
function reply(res,status,body){
 res.writeHead(status,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"});
 res.end(JSON.stringify(body));
}
function localRequest(req){
 const host=String(req.headers.host||"").toLowerCase();
 if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)||req.headers["sec-fetch-site"]==="cross-site")return false;
 return !req.headers.origin||req.headers.origin==="http://"+host;
}
function records(){
 try{const rows=JSON.parse(fs.readFileSync(STORE,"utf8"));if(!Array.isArray(rows))throw Error();return rows}
 catch(e){if(e.code==="ENOENT")return [];throw e}
}
function digest(text){
 return require("node:crypto").createHash("sha256").update(text).digest("hex").slice(0,18);
}
function persist(article,res){
 const current=records(),base=article.id;
 const versions=current.filter(row=>(row.baseId||row.id)===base);
 const content=row=>JSON.stringify([row.title,row.subtitle,row.text,row.exerciseTitle,row.exercises]);
 const signature=content(article);
 const existing=versions.find(row=>content(row)===signature);
 if(existing)return reply(res,200,{article:existing,duplicate:true});
 if(versions.length){
  article.baseId=base;
  article.revision=versions.length+1;
  article.id=base+"-"+digest(signature);
  article.theme+=" · 版本 "+article.revision;
 }
 if(current.some(row=>row.id===article.id))throw Error("文章标识冲突");
 const payload=JSON.stringify([article,...current]);
 if(Buffer.byteLength(payload)>64*1024*1024)return reply(res,507,{error:"本地导入库达到 64 MB 上限，原内容保留"});
 const tmp=STORE+"."+process.pid+".tmp";
 try{fs.writeFileSync(tmp,payload,{mode:0o600});fs.renameSync(tmp,STORE)}finally{fs.rmSync(tmp,{force:true})}
 return reply(res,201,{article});
}
function importText(bytes,name,res){
 if(bytes.length>1*1024*1024)return reply(res,413,{error:"文本文件不能超过 1 MB"});
 let raw;
 try{raw=new TextDecoder("utf-8",{fatal:true}).decode(bytes).normalize().trim()}
 catch{return reply(res,422,{error:"请将文本另存为 UTF-8"})}
 if(!raw||/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(raw))return reply(res,422,{error:"文本为空或包含无效字符"});
 const lines=raw.split(/\r\n?|\n/).map(x=>x.trim()).filter(Boolean);
 const md=/\.(md|markdown)$/i.test(name);
 const heading=md&&/^#\s+/.test(lines[0])&&lines.length>1;
 const title=(heading?lines.shift().slice(2).trim():name.replace(/\.[^.]+$/,"")).slice(0,300)||"未命名";
 const text=lines.join("\n\n"),words=(text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)||[]).length;
 if(!words)return reply(res,422,{error:"未识别到正文"});
 return persist({id:"txt-"+digest(title+"\n"+text),title,text,words,sourceName:name,level:md?"Markdown 导入":"文本导入",theme:"本地文档"},res);
}
module.exports=async(req,res)=>{
 if(!localRequest(req))return reply(res,403,{error:"仅接受本机请求"});
 if(req.method==="GET"){try{return reply(res,200,{rows:records()})}catch{return reply(res,500,{error:"无法读取本机导入库"})}}
 if(req.method!=="POST")return reply(res,405,{error:"不支持的请求方式"});
 const type=String(req.headers["content-type"]||"").split(";")[0];
 if(!["application/vnd.openxmlformats-officedocument.wordprocessingml.document","application/octet-stream","text/plain","text/markdown"].includes(type))return reply(res,415,{error:"请选择 Word、TXT 或 Markdown 文件"});
 let name;
 try{name=decodeURIComponent(String(req.headers["x-file-name"]||""))}
 catch{return reply(res,400,{error:"文件名无效"})}
 name=path.basename(name.replace(/[\\/]/g,"_")).normalize("NFC").slice(0,180);
 if(!/\.(docx|txt|md|markdown)$/i.test(name))return reply(res,415,{error:"仅支持 DOCX、TXT、Markdown"});
 const declared=Number(req.headers["content-length"]||0);
 if(declared>LIMIT){req.resume();return reply(res,413,{error:"单个文件不能超过 20 MB"})}
 const chunks=[];let size=0,oversize=false;
 try{
  for await(const chunk of req){
   size+=chunk.length;
   if(size>LIMIT){oversize=true;chunks.length=0}
   else if(!oversize)chunks.push(chunk);
  }
  if(oversize)return reply(res,413,{error:"单个文件不能超过 20 MB"});
  const docx=Buffer.concat(chunks);
  if(!/\.docx$/i.test(name))return importText(docx,name,res);
  if(docx.length<4||docx[0]!==0x50||docx[1]!==0x4b)return reply(res,400,{error:"文件内容不是有效的 Word 文档"});
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"siele-reading-")),file=path.join(dir,"input.docx");
  try{
   fs.writeFileSync(file,docx,{flag:"wx",mode:0o600});
   let stdout;
   try{
    ({stdout}=await run(process.platform==="win32"?"python":"python3",[path.join(ROOT,"scripts/import_reading_docx.py"),file],{timeout:15000,maxBuffer:5*1024*1024}));
   }catch(error){
    let detail;try{detail=JSON.parse(error.stdout)}catch{}
    return reply(res,422,{error:detail?.error||"Word 解析失败，请检查文件是否损坏"});
   }
   let article;
   try{article=JSON.parse(stdout)}catch{return reply(res,422,{error:"Word 解析结果无效"})}
   if(article.error||!article.title||!article.text)return reply(res,422,{error:article.error||"未识别到文章正文"});
   article.sourceName=name;
   return persist(article,res);
  }finally{fs.rmSync(dir,{recursive:true,force:true})}
 }catch(error){
  if(!res.headersSent)reply(res,500,{error:"本机导入失败，请重试"});
 }
};
