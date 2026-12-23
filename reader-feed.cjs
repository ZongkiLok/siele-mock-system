const fs=require('node:fs'),path=require('node:path'),{execFile}=require('node:child_process')
const {XMLParser,XMLValidator}=require('fast-xml-parser')
const {Parser}=require('htmlparser2')
const file=path.join(__dirname,'data/reader-cache.js')
function spanish(row){
 const t=row.body.map(x=>x[1]).join(' ').toLowerCase()
 return (t.match(/\b(el|las|los|que|del|una|por|con|para|como|en|es)\b/g)||[]).length>Math.max(10,(t.match(/\b(the|of|and|that|for|with|is|are|in)\b/g)||[]).length)
}
function parse(xml){
 if(!xml.includes('<feed ')||/<!DOCTYPE/i.test(xml)||XMLValidator.validate(xml)!==true)throw Error('Invalid feed')
 const feed=new XMLParser({ignoreAttributes:false,attributeNamePrefix:'$',parseTagValue:false}).parse(xml).feed
 const rows=[]
 for(const item of feed.entry){
  const url=[item.link].flat().find(x=>x.$rel==='alternate')?.$href
  if(!url?.startsWith('https://theconversation.com/')||!item.title)continue
  let block='',tag='',skip=0
  const body=[],ignored=['script','style','figure','aside','figcaption','footer','iframe','noscript']
  const parser=new Parser({
   onopentag(k){if(ignored.includes(k))skip++;if(!skip&&['p','h2','h3','li'].includes(k)){block='';tag=k}},
   ontext(t){if(tag&&!skip)block+=t},
   onclosetag(k){
    if(ignored.includes(k))skip--
    if(k===tag&&!skip){
     const value=block.replace(/\s+/g,' ').trim()
     if(value&&!/^(Leer más|Lea también|Read more|Este artículo fue publicado|Suscríbase|Este artículo ha sido publicado)/i.test(value))body.push([tag.startsWith('h')?'h3':'p',value])
     tag=''
    }
   }
  })
  parser.end(item.content?.['#text']||'')
  const words=body.map(b=>b[1]).join(' ').match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)?.length||0
  const id='tc'+url.match(/-(\d+)\/?$/)?.[1]
  if(words<500||!/^tc\d+$/.test(id)||body.length<5)continue
  rows.push({id,url,title:String(item.title),author:[item.author].flat().map(a=>a?.name).filter(Boolean).join(' · '),date:item.published.slice(0,10),body,words})
 }
 if(!rows.some(spanish))throw Error('No articles')
 return rows
}
let cache=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8').slice('window.ReaderCache='.length)):null
function save(xml){
 const latest=parse(xml)
 const rows=[...new Map([...latest,...(cache?.rows||[]).filter(x=>!latest.some(y=>y.id===x.id))].map(x=>[x.id,x])).values()].filter(spanish).slice(0,150)
 const next={time:Date.now(),rows}
 fs.writeFileSync(file+'.tmp','window.ReaderCache='+JSON.stringify(next))
 fs.renameSync(file+'.tmp',file)
 cache=next
 return next
}
let pending,last=0,offline=false
module.exports=async function(req,res){
 const force=req.url.includes('fresh=1')
 if(!pending&&Date.now()-last>15000&&(force||offline||!cache||Date.now()-cache.time>=900000)){
  last=Date.now()
  pending=new Promise(resolve=>execFile('curl',['-q','-fsSL','--proto','=https','--max-time','16','https://theconversation.com/es/articles.atom'],{maxBuffer:5*1024*1024},(err,xml)=>{
   try{if(err)throw err;save(xml);offline=false}catch{offline=true}
   resolve()
  })).finally(()=>pending=null)
 }
 await pending
 res.writeHead(cache?200:503,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
 res.end(JSON.stringify({...cache,offline}))
}
if(require.main===module){
 const {rows}=save(fs.readFileSync(process.argv[2],'utf8'))
 console.log(rows.length,rows.slice(0,3).map(x=>[x.words,x.title,x.author.slice(0,36)]))
}
