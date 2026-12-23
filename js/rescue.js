(()=>{
const request=r=>new Promise((ok,fail)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>fail(r.error)})
async function store(name,table,write,fn){
 const r=indexedDB.open(name,1)
 r.onupgradeneeded=()=>r.result.createObjectStore(table)
 const db=await request(r)
 try{
  const t=db.transaction(table,write?'readwrite':'readonly')
  const done=new Promise((ok,fail)=>{t.oncomplete=ok;t.onabort=()=>fail(t.error||Error('写入中断'))})
  const result=fn(t.objectStore(table))
  return (await Promise.all([result,done]))[0]
 }finally{db.close()}
}
const clips=(write,fn)=>store('sieleLocalClips','clips',write,fn)
const snapshots=(write,fn)=>store('centroRescate','snapshots',write,fn)
async function capture(){
 const values={}
 for(const k of Object.keys(localStorage))if(/^(spanishAdvanced|sieleMockB2):./.test(k))values[k]=localStorage.getItem(k)
 const [keys,files]=await clips(false,s=>Promise.all([request(s.getAllKeys()),request(s.getAll())]))
 return {values,keys,files,at:new Date().toISOString()}
}
async function checkpoint(){
 const old=await snapshots(false,s=>request(s.get('first')))
 if(old)return old
 const data=await capture()
 await snapshots(true,s=>s.put(data,'first'))
 const copy=await snapshots(false,s=>request(s.get('first')))
 if(JSON.stringify(copy.values)!==JSON.stringify(data.values)||copy.files.length!==data.files.length||copy.files.some((f,i)=>f.size!==data.files[i].size))throw Error('未通过回读核对')
 return copy
}
const hash=async blob=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))).map(n=>n.toString(16).padStart(2,'0')).join('')
async function pack(data){
 const {files,...meta}=data
 meta.schema='centro-v3'
 meta.parts=[]
 for(const f of files)meta.parts.push({size:f.size,type:f.type,sha:await hash(f)})
 const header=new Blob([JSON.stringify(meta)])
 return new Blob([String(header.size).padStart(12,'0'),header,...files],{type:'application/octet-stream'})
}
async function unpack(f){
 const n=Number(await f.slice(0,12).text())
 if(!Number.isSafeInteger(n)||n<1||n>64000000)throw Error('文件头无效')
 const data=JSON.parse(await f.slice(12,12+n).text())
 if(data.schema!=='centro-v3'||!Array.isArray(data.parts)||!Array.isArray(data.keys)||!data.keys.every(k=>typeof k==='string')||new Set(data.keys).size!==data.parts.length||data.keys.length!==data.parts.length)throw Error('索引无效')
 let pos=12+n;data.files=[]
 for(const part of data.parts){
  if(!Number.isSafeInteger(part.size)||part.size<1||!/^audio\//.test(part.type))throw Error('录音格式错误')
  const file=f.slice(pos,pos+part.size,part.type);pos+=part.size
  if(await hash(file)!==part.sha)throw Error('录音校验未通过')
  data.files.push(file)
 }
 if(pos!==f.size)throw Error('文件长度不符')
 return data
}
async function restore(data){
 const old=await capture(),add=[]
 for(const [i,k] of data.keys.entries()){
  const j=old.keys.indexOf(k)
  if(j<0)add.push(i)
  else if(await hash(old.files[j])!==await hash(data.files[i]))throw Error('同编号录音内容冲突，未恢复')
 }
 if(!workshop.preview(data.values,'将新增 '+add.length+' 条录音，其余录音保留。'))return false
 await snapshots(true,s=>s.put(old,'before'))
 await clips(true,s=>{for(const i of add)s.add(data.files[i],data.keys[i])})
 try{workshop.restore(data.values)}catch(e){await clips(true,s=>add.forEach(i=>s.delete(data.keys[i])));throw e}
 return true
}
function mount(){
 const panel=document.querySelector('.records-panel')
 if(!panel)return
 const section=document.createElement('section')
 section.className='records-panel'
 section.innerHTML='<h2>浏览器学习档案</h2><p>包含本浏览器的文字记录和本地录音。自行导入的文章保存在项目目录，请另行备份。档案未加密，请妥善保管。</p><div class="actions"><button id="backupAll">保存学习档案到本机</button><label>恢复档案 <input id="restoreAll" type="file" accept=".esbackup"></label><button id="firstCopy">导出升级前快照</button><button id="lastCopy">导出上次恢复前快照</button></div><p role="status" id="backupStatus"></p>'
 panel.before(section)
 const msg=section.querySelector('p[role]')
 const run=fn=>async e=>{e.target.disabled=true;try{await fn(e)}catch(err){msg.textContent='操作失败 · '+err.message}finally{e.target.disabled=false}}
 for(const [id,key] of [['backupAll',''],['firstCopy','first'],['lastCopy','before']]){
  section.querySelector('#'+id).onclick=run(async()=>{
   const data=key?await snapshots(false,s=>request(s.get(key))):await capture()
   if(!data){msg.textContent='尚无该快照';return}
   const file=await pack(data);await unpack(file)
   const a=document.createElement('a');a.href=URL.createObjectURL(file);a.download='西班牙语高阶训练中心-'+data.at.replaceAll(':','-')+'.esbackup';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
   msg.textContent='已校验并请求本机下载 · '+Object.keys(data.values).length+' 项记录 / '+data.files.length+' 条录音'
  })
 }
 section.querySelector('#restoreAll').onchange=run(async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return
  msg.textContent=await restore(await unpack(f))?'恢复完成，刷新后生效':'已取消'
 })
}
const library=(write,fn)=>store('centroLectura','articles',write,fn)
const articles=async()=> (await library(false,s=>request(s.getAll()))).sort((a,b)=>b.created-a.created)
async function importText(file){
 if(!/\.(txt|md|markdown)$/i.test(file.name))throw Error('Word 文档请用源码版导入')
 if(file.size>1048576)throw Error('文本限 1 MB')
 const raw=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
 const text=raw.trim().replace(/\r\n?/g,'\n').replace(/\n+/g,'\n\n')
 if(!text||text.includes('\0'))throw Error('请使用非空的 UTF-8 文本')
 const id='text-'+await hash(new Blob([text]))
 const article={id,title:file.name.replace(/\.[^.]+$/,''),sourceName:file.name,text,level:'本机导入',theme:'个人阅读',created:Date.now()}
 return library(true,async s=>{
   const saved=await request(s.get(id))
   if(saved)return {article:saved,duplicate:true}
   s.add(article,id)
   return {article,duplicate:false}
 })
}
window.centroRescue={articles,importText,checkpoint,mount,capture,pack,unpack}
})()
