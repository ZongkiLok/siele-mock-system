(()=>{
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const pre='spanishAdvanced:',read=(k,d={})=>{try{return JSON.parse(localStorage.getItem(pre+k))??d}catch{return d}},save=(k,v)=>{try{localStorage.setItem(pre+k,JSON.stringify(v))}catch(e){alert('保存失败，请先导出备份并检查空间。');throw e}}
const day=(d=new Date)=>new Date(+d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)
const labels={review:'到期复习',grammar:'语法练习',reading:'长篇阅读',listening:'听力精听',speaking:'口语训练',writing:'写作训练',verbs:'动词变位',lexicon:'词汇库',exams:'模拟考试',errors:'错题重练'}
const words=()=>read('cardsV3',[]),due=()=>words().filter(x=>x.due<=Date.now()).sort((a,b)=>b.fails-a.fails||a.due-b.due)
window.addStudyWord=(w,m,c)=>{
 const list=words(),term=String(w).trim().normalize('NFC');if(!term)return
 let x=list.find(a=>a.term.toLowerCase()===term.toLowerCase())
 if(!x){x={term,meaning:m,contexts:[],created:Date.now(),due:0,fails:0,n:0,e:2.5};list.push(x)}
 if(!x.meaning)x.meaning=m
 if(c&&!x.contexts.includes(c))x.contexts.push(c)
 save('cardsV3',list);return true
}
const events=()=>read('eventsV3',[]),log=o=>save('eventsV3',[{at:Date.now(),date:day(),...o},...events()].slice(0,3000))
const errors=()=>Object.entries(read('errorsV3')).filter(([,e])=>!e.done).sort((a,b)=>b[1].count-a[1].count)
let last=Date.now(),tick=last
for(const n of ['keydown','pointerdown','scroll','input'])document.addEventListener(n,()=>last=Date.now(),true)
function flush(){
 const now=Date.now(),sec=Math.floor((now-tick)/1000);tick=now
 const center=window.SpanishTrainingCenter
 if(!center||document.hidden||sec<=0||sec>12||!labels[center.page]||now-last>90000&&(!center.listeningAudio||center.listeningAudio.paused))return
 const a=read('activeV3'),row=a[day()]??={};row[center.page]=(row[center.page]||0)+sec;save('activeV3',a)
}
setInterval(flush,5000);window.addEventListener('pagehide',flush)
const sys=matchMedia('(prefers-color-scheme:dark)')
function theme(){let t=read('settings').theme;document.documentElement.dataset.theme=!t||t==='auto'?(sys.matches?'dark':'light'):t}
sys.onchange=theme
function plan(){
 const {minutes=30,exam=''}=read('goalV3'),left=exam?Math.round((Date.parse(exam)-Date.parse(day()))/86400000):null
 const history=read('activeV3'),priority=Object.keys(history).sort().reverse()
 const rotation=['reading','listening','writing','speaking','verbs'].sort((a,b)=>(priority.findIndex(d=>history[d][b])+1||Infinity)-(priority.findIndex(d=>history[d][a])+1||Infinity))
 let keys=[due().length?'review':null,errors().length?'grammar':null,left!==null&&left>=0&&left<=7?'exams':null,...rotation.slice(0,1),'grammar',...rotation,'lexicon'].filter(Boolean)
 keys=[...new Set(keys)].slice(0,Math.min(7,Math.ceil(minutes/12)))
 const done=read('daily')[day()]||{}
 if(!due().length)done.review={completed:true}
 const saved=read('agendaV3')
 if(saved.date===day()&&saved.minutes===minutes&&saved.exam===exam&&Array.isArray(saved.keys)&&saved.keys.every(k=>Object.hasOwn(labels,k)))keys=saved.keys
 else save('agendaV3',{date:day(),minutes,exam,keys})
 return {minutes,left,keys,done}
}
const button=(r,l)=>`<button data-route="${r}">${esc(l||labels[r])}</button>`
function home(c){
 const {minutes,left,keys,done}=plan(),goal=read('goalV3'),recent=read('lastActivity'),next=keys.find(k=>!done[k]?.completed&&(k!=='review'||due().length)),miss=errors(),count=due().length
 const why={review:count+' 个词已到期',grammar:miss.length?'上次错在「'+taller[miss[0][0]][0]+'」':'从一个具体语境判断用法',listening:'先盲听，再核对文字稿',reading:'读一段，收藏带原句的生词',speaking:'试录后，回听一次回答',writing:'写初稿，检查任务覆盖点',verbs:'遮住变位，再默写',exams:'考前冲刺 · 可选单项训练'}
 c.shell(`<div class="work"><div class="kicker">HOY　/　${day()}　 ·　${esc(goal.target||'日常学习')}${left>=0&&left!==null?'　距考试 '+left+' 天':''}</div>
 <div class="agenda"><section><h1>${next?'先练'+labels[next]:'今天的计划已完成'}</h1><p>${next?esc(why[next]||'继续练习'):'可以查看记录，或再读一篇文章。'}</p>
 <div class="actions"><button class="primary" id="begin">${next?'开始训练　→':'查看学习记录'}</button>${labels[recent.page]?'<button id="resume">继续'+labels[recent.page]+'</button>':''}</div>
 <h2>今日安排　<small>${keys.filter(k=>done[k]?.completed).length} / ${keys.length}</small></h2>
 ${keys.map((k,i)=>`<div class="lesson"><b>${('0'+(i+1)).slice(-2)}</b>${button(k)}<span>${Math.floor(minutes/keys.length)+(i<minutes%keys.length?1:0)} 分钟</span><button data-check="${k}">${done[k]?.completed?'已完成 ✓':'标记完成'}</button></div>`).join('')}
 </section><aside><h2>今天学多久？</h2><div class="actions">${[15,30,60,90].map(t=>`<button data-min="${t}" aria-pressed="${t===minutes}">${t} 分</button>`).join('')}</div>
 <form id="goal"><label>自定分钟<input type="number" name="minutes" value="${minutes}" min="5" max="480" required></label><label>目标<select name="target">${['日常学习','A1','A2','B1','B2','C1','C2'].map(v=>`<option ${v===(goal.target||'日常学习')?'selected':''}>${v}</option>`).join('')}</select></label><label>考试日期（选填）<input type="date" name="exam" value="${esc(goal.exam)}"></label><button>更新安排</button></form>
 <h2>待复习</h2><div class="actions">${button('review',count+' 个生词')}${button('errors',miss.length+' 道错题')}</div><p>按到期生词、未解决的错题和近期较少练习的项目安排。</p>${button('records','学习分析与备份')}</aside></div></div>`)
 $('#begin').onclick=()=>c.show(next||'records',next==='grammar'&&miss.length?{i:+miss[0][0]}:{})
 if($('#resume'))$('#resume').onclick=()=>c.show(recent.page,recent.options)
 $('#goal').onsubmit=e=>{e.preventDefault();let g=Object.fromEntries(new FormData(e.target));g.minutes=+g.minutes;save('goalV3',g);save('agendaV3',{});home(c)}
 document.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{$('#goal').elements.minutes.value=b.dataset.min;$('#goal').requestSubmit()})
 document.querySelectorAll('[data-check]').forEach(b=>b.onclick=()=>{let a=read('daily'),r=a[day()]??={},k=b.dataset.check;r[k]={...r[k],completed:!r[k]?.completed};save('daily',a);home(c)})
}
function grammar(c){
 const i=c.options.i??(read('cursorV3',0)%taller.length),[title,q,a,b,zh,why,other]=taller[i],start=Date.now()
 c.shell(`<div class="work"><div class="kicker">GRAMÁTICA　/　${i+1} DE ${taller.length}</div><h1>${title}</h1><select aria-label="选知识点" id="topic">${taller.map(([v],j)=>`<option value="${j}" ${j===i?'selected':''}>${j+1} · ${v}</option>`).join('')}</select><div class="prompt" lang="es">${q}</div><div class="actions">${(Math.random()<.5?[a,b]:[b,a]).map(v=>`<button data-pick>${v}</button>`).join('')}</div><div id="explain" aria-live="polite"></div></div>`)
 $('#topic').onchange=e=>c.show('grammar',{i:+e.target.value})
 document.querySelectorAll('[data-pick]').forEach(el=>el.onclick=()=>{
  const answer=el.textContent,ok=answer===a,all=read('errorsV3'),old=all[i]
  document.querySelectorAll('[data-pick]').forEach(b=>b.disabled=true)
  if(!ok||old){all[i]={...old,done:ok,count:(old?.count||0)+Number(!ok),answer:ok?old.answer:answer,at:ok?old.at:Date.now()};save('errorsV3',all)}
  save('cursorV3',(i+1)%taller.length);log({type:'grammar',i,ok,answer,ms:Date.now()-start});c.setCompleted('grammar')
  $('#explain').innerHTML=`<h2>${ok?'答对了':'这里用 '+a}</h2><p lang="es">${q.replace('___',a)}</p><p>${zh}</p><p>${why}</p><h3>换个语境</h3><p>${other}</p><button id="next" class="primary">下一题</button>`
  $('#next').onclick=()=>c.show('grammar')
 })
}
function wrong(c){
 const items=Object.entries(read('errorsV3'))
 c.shell(`<div class="work"><div class="kicker">CORRECCIÓN</div><h1>错题重练</h1><p>语法错题按答题结果更新。${errors().length} 道待重练，重答正确后仍保留原记录。</p>${button('grammar','做一题')}${items.map(([i,x])=>`<article><h2>${taller[i][0]} · ${x.done?'已订正':'错 '+x.count+' 次'}</h2><p>${taller[i][1]}</p><p>上次误选 ${esc(x.answer)}　·　${day(new Date(x.at))}</p><select aria-label="错因" data-cause="${i}">${['待判断','语法','时态','虚拟式','生词','审题','粗心','逻辑'].map(v=>`<option ${x.reason===v?'selected':''}>${v}</option>`).join('')}</select> <button data-retry="${i}">重练</button></article>`).join('')}${read('recentErrors',[]).map(x=>`<article>${esc(x.summary)} · ${esc(x.module)}</article>`).join('')}</div>`)
 document.querySelectorAll('[data-retry]').forEach(b=>b.onclick=()=>c.show('grammar',{i:+b.dataset.retry}))
 document.querySelectorAll('[data-cause]').forEach(b=>b.onchange=()=>{let all=read('errorsV3');all[b.dataset.cause].reason=b.value;save('errorsV3',all)})
}
function review(c){
 const queue=due(),x=queue[0]
 c.shell(`<div class="work"><div class="kicker">REPASO　/　${words().length} 个生词</div><h1>${x?'今天还要复习 '+queue.length+' 个词':'没有到期的生词'}</h1>
 ${x?`<div class="prompt" lang="es">${esc(x.term)}</div><p>${esc(x.contexts.at(-1))}</p><button id="flip">查看释义</button><div id="back" hidden><h2>${esc(x.meaning||'请结合原句回忆')}</h2>${['忘记','困难','记得','简单'].map((v,i)=>`<button data-grade="${i}">${v}</button>`).join(' ')}</div>`:'<p>在词汇库点西语单词，或在阅读时收藏。</p>'+button('lexicon')}
 <h2>全部生词</h2>${words().map(w=>`<details><summary>${esc(w.term)}　·　${w.due?new Date(w.due).toLocaleString():'待复习'}</summary>${esc(w.meaning)}<p>${w.contexts.map(esc).join('<br>')}</p></details>`).join('')}</div>`)
 if(!x)return
 $('#flip').onclick=()=>{$('#flip').hidden=true;$('#back').hidden=false}
 document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>{
 const g=+b.dataset.grade,list=words(),r=list.find(y=>y.term===x.term)
 r.e=Math.min(3,Math.max(1.3,r.e+[-.2,-.15,0,.15][g]))
 r.n=g?r.n+1:0;r.fails+=Number(!g)
 r.days=g?g===1?Math.max(1,Math.round((r.days||0)*1.2)):r.n===1?(g===3?4:1):r.n===2?6:Math.round(r.days*r.e*(g===3?1.3:1)):0
 r.due=Date.now()+(g?r.days*86400000:600000);save('cardsV3',list);log({type:'review',term:r.term,g});if(!due().length)c.setCompleted('review');review(c)
 })
}
window.workshop={home,grammar,errors:wrong,review,theme,read,save,day,events,words,esc,labels,button}
})()
