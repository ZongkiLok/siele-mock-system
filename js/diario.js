(()=>{
const {read,save,esc,day,events,labels,words}=workshop
const $=s=>document.querySelector(s)
function download(name,text,type='text/plain'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download='西班牙语高阶训练中心-'+day()+'-'+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
function preview(obj,info=''){
 if(!obj||Array.isArray(obj)||typeof obj!=='object')throw Error('无效备份')
 let n=0,same=0
 for(const [k,v] of Object.entries(obj)){
 if(!/^(spanishAdvanced|sieleMockB2):.+/.test(k)||typeof v!=='string')throw Error('记录格式错误')
 const x=JSON.parse(v)
 if(k.endsWith(':cardsV3')&&(!Array.isArray(x)||!x.every(r=>r&&typeof r.term==='string'&&Array.isArray(r.contexts)&&Number.isFinite(r.due))))throw Error('生词格式错误')
 if(k.endsWith(':grammarRun')&&!workshop.validRun(x))throw Error('语法练习进度与当前版本不匹配')
 if(k.endsWith(':eventsV3')&&!Array.isArray(x))throw Error('训练记录格式错误')
 if(k.endsWith(':goalV3')&&(!Number.isInteger(x.minutes)||x.minutes<5||x.minutes>480))throw Error('计划时间不正确')
 if(k.endsWith(':errorsV3')&&Object.keys(x).some(i=>!workshop.question(i)))throw Error('错题编号不匹配')
 const old=localStorage.getItem(k);if(old===null)n++;else if(old===v)same++
 }
 return confirm(info+'新增 '+n+' 项，替换 '+(Object.keys(obj).length-n-same)+' 项，相同 '+same+' 项。将先下载当前文字记录备份，再恢复。继续？')
}
function restore(obj){
 download('恢复前.json',JSON.stringify(SpanishTrainingCenter.exportRecords()),'application/json')
 const changes=[]
 try{for(const [k,v] of Object.entries(obj)){const old=localStorage.getItem(k);if(v===old)continue;localStorage.setItem(k,v);changes.push([k,old])}}
 catch(e){for(const [k,v] of changes.reverse())if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v);throw e}
}
function editor(pane){
 const bar=document.createElement('div');bar.className='actions diacritics'
 const first=pane.querySelector('[data-first-draft]'),second=pane.querySelector('[data-second-draft]')
 let active=first
 for(const a of [first,second])a.onfocus=()=>active=a
 for(const ch of 'áéíóúüñ¿¡'){const b=document.createElement('button');b.textContent=ch;b.onclick=()=>{active.setRangeText(ch,active.selectionStart,active.selectionEnd,'end');active.focus();active.dispatchEvent(new Event('input'))};bar.append(b)}
 const id=pane.closest('main').querySelector('[data-writing-id].active')?.dataset.writingId||'current'
 const key='versions:'+id,versions=read(key,[])
 const history=document.createElement('details'),keep=document.createElement('button')
 function draw(){history.innerHTML='<summary>写作存档（'+versions.length+'）</summary>'+versions.map(v=>'<article>'+esc(v.date)+'<p>'+esc(v.first)+'</p><p>'+esc(v.second)+'</p></article>').join('')}
 keep.textContent='保存此版本';keep.onclick=()=>{versions.unshift({date:new Date().toLocaleString(),first:first.value,second:second.value});save(key,versions);draw()}
 draw();bar.append(keep,history);pane.querySelector('.draft-grid').prepend(bar)
}
function records(c,days=7){
 const d=new Date();d.setDate(d.getDate()-days+1);const from=day(d),ev=events().filter(e=>e.date>=from),g=ev.filter(e=>e.type==='grammar'),a={}
 for(const [date,row] of Object.entries(read('activeV3')))if(date>=from)for(const [k,v] of Object.entries(row))a[k]=(a[k]||0)+v
 const stats=Object.entries(a).sort((x,y)=>y[1]-x[1]),sum=stats.reduce((n,x)=>n+x[1],0)
 const report=['# 西班牙语高阶训练中心',from+' 至 '+day(),'前台活跃约 '+Math.round(sum/60)+' 分钟',...stats.map(([k,v])=>(labels[k]||k)+' '+v+' 秒'),'语法答对 '+g.filter(x=>x.ok).length+' / '+g.length,'生词复习 '+ev.filter(e=>e.type==='review').length+' 次','仅统计新版最近 3000 次答题与生词复习记录。未据此推算 CEFR 等级。']
 c.shell(`<div class="work"><div class="kicker">DIARIO　/　${from} — ${day()}</div><h1>学习记录</h1><div class="actions">${[1,7,30].map(n=>`<button data-range="${n}" aria-pressed="${n===days}">${n===1?'今天':'近 '+n+' 天'}</button>`).join('')}<button id="md">导出报告</button></div><h2>${report[2]}</h2>${stats.map(([k,v])=>`<div class="lesson"><span>${esc(labels[k])}</span><progress max="${sum}" value="${v}"></progress><span>${v} 秒</span></div>`).join('')}<p>切到后台或停止操作超过 90 秒后暂停计时，前台播放精听音频时继续。</p><h2>${report.at(-3)}　·　${report.at(-2)}</h2><p>${report.at(-1)}</p><h2>数据与显示</h2><div class="actions"><button data-route="materials">文字备份与恢复</button><button id="csv">导出生词 CSV</button><button id="mistakes">导出语法错题</button><button id="notes">导出阅读笔记</button><button id="auto">外观跟随系统</button></div><p>文字备份不含录音或本机导入的文章文件。请保留原浏览器和本机资料。</p></div>`)
 document.querySelectorAll('[data-range]').forEach(b=>b.onclick=()=>records(c,+b.dataset.range))
 $('#md').onclick=()=>download('报告.md',report.join('\n\n'))
 $('#auto').onclick=()=>{save('settings',{...read('settings'),theme:'auto'});workshop.theme();$('#auto').textContent='已跟随系统'}
 const csv=v=>'"'+String(v??'').replace(/^([=+@-])/,"'$1").replaceAll('"','""')+'"'
 $('#csv').onclick=()=>download('生词.csv','\ufeff单词,释义,语境,遗忘次数\r\n'+words().map(w=>[w.term,w.meaning,w.contexts.join(' / '),w.fails].map(csv).join(',')).join('\r\n'),'text/csv')
 $('#mistakes').onclick=()=>download('错题.md',Object.entries(read('errorsV3')).map(([i,e])=>'## '+workshop.question(i)[0]+'\n\n'+workshop.question(i)[1]+'\n\n误选 '+e.answer+' → '+workshop.question(i)[2]+'\n\n'+workshop.question(i)[5]).join('\n\n'))
 $('#notes').onclick=()=>download('阅读.md',Object.entries(read('readingProgress')).map(([id,r])=>'## '+id+'\n\n'+[...(r.underlines||[]),...(r.notes||[])].map(n=>typeof n==='string'?n:Object.values(n).filter(x=>typeof x==='string').join(' · ')).join('\n\n')).join('\n\n'))
}
Object.assign(workshop,{records,preview,restore,editor})
})()
