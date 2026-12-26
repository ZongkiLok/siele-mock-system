(()=>{
 const {esc,read,save}=workshop
 const norm=s=>s.toLocaleLowerCase('es').normalize('NFC')
 const tokens=s=>norm(s).match(/[a-záéíóúüñ]+|\d+/gu)||[]
 const flat=s=>s.normalize('NFD').replace(/[\u0301\u0308]/g,'')
 function compare(text,answer){
  const a=tokens(text.replace(/^(?:Laura|Diego|Persona [1-4]|Ana|Periodista):\s*/gm,'')),b=tokens(answer)
  if(!a.length||!b.length)return '请先确认有文字稿，并输入听到的内容。'
  if(a.length>1800||b.length>1800)return '一次最多比对 1800 词，请缩短听写内容。'
  const aa=a.map(flat),bb=b.map(flat),cost=(i,j)=>a[i]===b[j]?0:aa[i]===bb[j]?1:2
  const d=Array.from({length:a.length+1},()=>new Uint16Array(b.length+1))
  for(let j=1;j<=b.length;j++)d[0][j]=2*j
  for(let i=1;i<=a.length;i++){
   d[i][0]=2*i
   for(let j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+2,d[i][j-1]+2,d[i-1][j-1]+cost(i-1,j-1))
  }
  let i=a.length,j=b.length,notes=[],counts=[0,0,0,0],same=0
  function issue(k,msg){counts[k]++;notes.push(msg)}
  while(i||j){
   if(i&&j&&a[i-1]===b[j-1]){same++;i--;j--;continue}
   if(i&&j&&d[i][j]===d[i-1][j-1]+cost(i-1,j-1)){
    const x=a[--i],y=b[--j];issue(flat(x)===flat(y)?0:1,y+' → '+x)
   }else if(i&&d[i][j]===d[i-1][j]+2)issue(2,'漏 '+a[--i])
   else issue(3,'多 '+b[--j])
  }
  return '全文逐词核对 · 一致 '+same+'/'+a.length+'，重音或分音符 '+counts[0]+'，替换 '+counts[1]+'，漏词 '+counts[2]+'，多写 '+counts[3]+(notes.length?'。'+notes.reverse().slice(0,16).join(' · ')+(notes.length>16?' …':''):'')
 }
 function checkSound(root,oral){
  const box=document.createElement('section')
  box.className='precheck'
  box.innerHTML='<h2>考前试音</h2><p>此时未开始计时。先听三个提示音。'+(oral?'再说一句西语，回听音量。试录最长 5 秒，离开后丢弃。':'确认左右耳都能听清，再开始。')+'</p><button id="soundTest">播放提示音</button> '+(oral?'<button id="voiceTest">试录 5 秒</button><audio controls hidden></audio>':'')+'<p role="status"></p>'
  const begin=root.querySelector('[data-begin]')
  begin.before(box)
  const hint=box.querySelector('[role=status]'),voice=box.querySelector('#voiceTest'),audio=box.querySelector('audio')
  let ctx,rec,stream,url,timer,dead=false
  function stop(){if(rec?.state==='recording')rec.stop();stream?.getTracks().forEach(t=>t.stop());clearTimeout(timer)}
  function leave(){dead=true;stop();ctx?.close().catch(()=>{});if(audio)audio.pause();if(url)URL.revokeObjectURL(url);window.removeEventListener('pagehide',leave);watch.disconnect()}
  const watch=new MutationObserver(()=>{if(!box.isConnected)leave()})
  watch.observe(root,{childList:true,subtree:true});window.addEventListener('pagehide',leave)
  box.querySelector('#soundTest').onclick=async()=>{
   try{
    ctx??=new AudioContext();await ctx.resume()
    if(dead)return
    for(let k=0;k<3;k++){
     const tone=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime+k*.35
     tone.frequency.value=[392,494,587][k];tone.connect(g).connect(ctx.destination)
     g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.09,t+.02);g.gain.linearRampToValueAtTime(0,t+.24);tone.start(t);tone.stop(t+.25)
    }
    hint.textContent='如果听不到，请检查输出设备和音量。'
   }catch{hint.textContent='无法播放，请检查浏览器的音频权限。'}
  }
  if(voice)voice.onclick=async()=>{
   voice.disabled=true;audio.pause();audio.hidden=true;hint.textContent='正在连接麦克风…'
   try{
    stream=await navigator.mediaDevices.getUserMedia({audio:true})
    if(dead){stop();return}
    rec=new MediaRecorder(stream);const parts=[]
    rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
    rec.onstop=()=>{
     stream.getTracks().forEach(t=>t.stop());if(dead)return
     voice.disabled=false
     if(!parts.length){hint.textContent='没有录到声音，请重新试录。';return}
     if(url)URL.revokeObjectURL(url)
     audio.src=url=URL.createObjectURL(new Blob(parts,{type:rec.mimeType}));audio.hidden=false
     hint.textContent='请播放试录，确认语音清楚。'
    }
    rec.start();hint.textContent='正在试录，请说一句西语。';timer=setTimeout(stop,5000)
   }catch{stop();voice.disabled=false;hint.textContent='未能试录，请检查麦克风和浏览器权限。'}
  }
 }
 Object.assign(workshop,{compare,checkSound})
})()
;(()=>{
 const {esc}=workshop
 function search(c){
  if(!document.querySelector('.training-topbar')||document.querySelector('#busca[open]'))return
  document.querySelector('#busca')?.remove()
  const dlg=document.createElement('dialog');dlg.id='busca'
  dlg.innerHTML='<form method="dialog"><button style="float:right">关闭</button><h2>搜索训练内容</h2></form><input type="search" aria-label="搜索训练内容" placeholder="西语、中文、语法或任务名称"><div id="matches"></div>'
  document.body.append(dlg)
  const input=dlg.querySelector('input'),list=dlg.querySelector('#matches')
  const entries=[...Array.from(document.querySelectorAll('nav [data-route]'),b=>[b.textContent,b.dataset.route,{}]),...workshop.lessonSearch(),...taller.map(([t,q],i)=>[t+' · '+q,'grammar',{i}]),...c.advanced.writing.map(x=>['写作 · '+x.title,'writing',{id:x.id}]),...c.examData.listening.tasks.map(x=>['听力 · '+x.title,'listening',{id:x.id}]),...[...(window.localReadingImports||[]),...(window.readingImports||[])].map(x=>['导入 · '+x.title,'reading',{tab:'imports',id:x.id}]),...SPANISH_LEXICON.map(([l,w,p,z])=>[w+' · '+p+' · '+z+' · '+l,'lexicon',{word:w}])]
  const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0301\u0308]/g,'')
  input.oninput=()=>{
   const q=norm(input.value.trim())
   const rank=([s,,opt])=>!q?0:opt.lesson&&norm(s).split(' · ').some(part=>part.startsWith(q))?3:norm(s).startsWith(q)?2:opt.lesson?1:0
   const found=entries.filter(([s])=>norm(s).includes(q)).sort((a,b)=>rank(b)-rank(a)).slice(0,24)
   list.replaceChildren()
   if(!found.length)list.textContent='没有匹配项，请换个关键词。'
   for(const [name,page,opts] of found){
    const el=document.createElement('button');el.textContent=name
    el.onclick=()=>{dlg.close();dlg.remove();c.show(page,opts);if(opts.word){const f=document.querySelector('.lex input');f.value=opts.word;f.dispatchEvent(new Event('input'))}}
    list.append(el)
   }
  }
  input.onkeydown=e=>{if(e.key==='Enter')list.querySelector('button')?.click()}
  dlg.onclose=()=>dlg.remove();input.oninput();dlg.showModal();input.focus()
 }
 document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&document.querySelector('.training-topbar')){e.preventDefault();search(SpanishTrainingCenter)}})
 workshop.search=search
})()
