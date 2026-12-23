(()=>{
const engine=new SpanishVerbs.Conjugator();
const verbs=engine.getVerbListSync(),all=new Set(verbs);
const core="tener ser estar haber ir hacer decir poder querer saber conocer ver dar poner venir salir traer oír pedir dormir sentir seguir volver encontrar pensar entender empezar jugar leer escribir abrir hablar comer vivir trabajar estudiar aprender llegar buscar pagar levantarse comunicarse llamarse irse vestirse acostarse despertarse sentirse acordarse".split(" ").filter(x=>all.has(x));
const gloss={ser:"是",estar:"在；处于",haber:"助动词；有",tener:"有；拥有",ir:"去",irse:"离开",comunicarse:"交流；联系",llamarse:"名叫",acostarse:"上床睡觉",sentirse:"感觉",acordarse:"记得",despertarse:"醒来",vestirse:"穿衣服",levantarse:"起床；起身"};
const meaning=v=>gloss[v]||window.ReaderKit.terms[v]?.[1]||"";
const norm=x=>x.trim().toLowerCase().normalize().replace(/\s+/g," ");
const fold=x=>norm(x).replace(/[áéíóúü]/g,c=>"aeiouu"["áéíóúü".indexOf(c)]);
const moods={Indicativo:"陈述式",Subjuntivo:"虚拟式",Imperativo:"命令式",Impersonal:"非人称形式"};
const labels={
Presente:"现在时|Presente",PreteritoImperfecto:"过去未完成时|Pretérito imperfecto",PreteritoIndefinido:"简单过去时|Pretérito indefinido",FuturoImperfecto:"简单将来时|Futuro simple",CondicionalSimple:"简单条件式|Condicional simple",PreteritoPerfecto:"现在完成时|Pretérito perfecto compuesto",PreteritoPluscuamperfecto:"过去完成时|Pluscuamperfecto",PreteritoAnterior:"先过去时|Pretérito anterior",FuturoPerfecto:"将来完成时|Futuro perfecto",CondicionalCompuesto:"复合条件式|Condicional compuesto",Afirmativo:"肯定命令式|Afirmativo",Negativo:"否定命令式|Negativo",Formas:"非人称形式|Formas no personales"};
for(const end of ["Ra","Se"])for(const k of ["PreteritoImperfecto","PreteritoPluscuamperfecto"])labels[k+end]=labels[k].split("|").map(x=>x+" (-"+end.toLowerCase()+")").join("|");
const people=["yo","tú","él / ella / usted","nosotros/as","vosotros/as","ellos / ellas / ustedes"];
const commands=["","tú","usted","nosotros/as","vosotros/as","ustedes"];
const inf=["不定式","副动词","过去分词","复合不定式","复合副动词"];
function tables(v,vos){
 const result=engine.conjugateSync(v),formal=engine.conjugateSync(v,"formal"),local=vos?engine.conjugateSync(v,"voseo"):null;
 const out=new Map();
 function push(m,k,i,a){
  const id=m+"."+k;
  if(!out.has(id))out.set(id,{id,m,k,rows:new Map()});
  if(!a||a==="-")return;
  const rows=out.get(id).rows;
  if(!rows.has(i))rows.set(i,new Set());
  for(const x of a.split("/"))if(x.trim()&&x.trim()!=="-")rows.get(i).add(x.trim());
 }
 result.forEach(({conjugation:c},n)=>{
  for(const m of ["Indicativo","Subjuntivo","Imperativo"])for(const [k,arr] of Object.entries(c[m])){
   const imp=m==="Imperativo",f=(formal[n]||formal[0]).conjugation[m][k];
   arr.forEach((x,i)=>{
    if(imp&&i===0)return;
    if(imp&&i===2)x=f[1];
    if(imp&&i===5)x=f[4];
    if(vos&&i===1)x=(local[n]||local[0]).conjugation[m][k][1];
    push(m,k,i,x);
    if(v==="haber"&&k==="Presente"&&m==="Indicativo"&&i===2)push(m,k,i,"hay");
    if(v==="irse"&&k==="Afirmativo"&&i===4)push(m,k,i,"iros");
    if(["ir","irse"].includes(v)&&k==="Afirmativo"&&i===3)push(m,k,i,v==="ir"?"vamos":"vámonos");
   });
  }
  const a=c.Impersonal,p=a.Participio,ref=v.endsWith("se");
  [a.Infinitivo,a.Gerundio,p,p==="-"?"-":(ref?"haberse ":"haber ")+p,p==="-"?"-":(ref?"habiéndose ":"habiendo ")+p].forEach((x,i)=>push("Impersonal","Formas",i,x));
 });
 return [...out.values()].map(t=>({...t,name:labels[t.k]?.split("|")||[t.k,t.k],rare:t.k==="PreteritoAnterior"||t.m==="Subjuntivo"&&t.k.startsWith("Futuro"),cells:[...t.rows].sort(([a],[b])=>a-b).map(([i,set])=>({i,who:t.m==="Impersonal"?inf[i]:vos&&i===1?"vos":(t.m==="Imperativo"?commands:people)[i],answers:[...set]}))}));
}
window.openVerbs=(center,read,write,esc)=>{
 const state={v:"tener",stars:[],errors:[],correct:0,total:0,vos:false,...read("verbs",{})};
 if(!all.has(state.v))state.v="tener";
 let source="core",mode="table",mood="",scope="",deck=[],current,graded=false;
 const save=()=>write("verbs",state);
 center.shell(`<div class="verbs"><header class="module-head"><div><h1>${ReaderKit.icons.languages} 动词变位</h1><p>${verbs.length.toLocaleString()} 个动词条目 · 西班牙语</p></div><div class="segments" id="vmodes"></div></header>
 <div class="vgrid"><aside><input id="vfind" type="search" placeholder="搜索原形、变位或中文" aria-label="搜索动词">
 <select id="vsource" aria-label="词表"><option value="core">常用动词</option><option value="stars">我的收藏</option><option value="ref">代词式动词</option><option value="all">全部动词</option></select><div id="vlist"></div></aside>
 <section class="vmain"><div id="vtitle"></div><div class="vfilters"><div class="segments" id="vmood"></div><select id="vtense" aria-label="时态"></select></div><div id="vbody"></div></section></div></div>`);
 center.app.querySelector(".training-nav .active")?.scrollIntoView({inline:"center",block:"nearest"});
 const $=id=>center.app.querySelector("#v"+id);
 const tabs=(pairs,key)=>pairs.map(([id,x])=>`<button data-key="${id}" aria-pressed="${id===key}">${x}</button>`).join("");
 let limit=80;
 function list(){
  let q=fold($("find").value);
  const pool=source==="stars"?state.stars:source==="ref"?verbs.filter(x=>x.endsWith("se")):source==="core"&&!q?core:verbs;
  const hit=window.ReaderKit.forms[norm($("find").value)];
  const matches=q?pool.filter(x=>x===hit||fold(x).includes(q)||meaning(x).includes(q)).sort((a,b)=>rank(a)-rank(b)):pool;
  function rank(x){return fold(x)===q?0:x===hit?1:fold(x).startsWith(q)?2:3}
  $("list").innerHTML=matches.slice(0,limit).map(v=>`<button data-verb="${esc(v)}" aria-pressed="${v===state.v}"><strong>${esc(v)}</strong><small>${esc(meaning(v))}</small></button>`).join("")+(matches.length>limit?'<button id="vmore">显示更多</button>':matches.length?"":"<p>没有匹配的动词</p>");
 }
 $("find").oninput=()=>{limit=80;list();$("list").scrollTop=0};
 $("find").onkeydown=e=>{if(e.key==="Enter")$("list").querySelector("[data-verb]")?.click()};
 $("source").onchange=e=>{source=e.target.value;$("find").value="";$("find").oninput()};
 $("list").onclick=e=>{
  const b=e.target.closest("button");if(!b)return;
  if(b.id==="vmore"){limit+=100;list();return}
  state.v=b.dataset.verb;if(mode==="errors")mode="quiz";save();list();render();
 };
 $("modes").onclick=e=>{if(e.target.matches("button")){mode=e.target.dataset.key;render()}};
 $("mood").onclick=e=>{if(e.target.matches("button")){mood=e.target.dataset.key;scope="";render()}};
 $("tense").onchange=e=>{scope=e.target.value;render()};
 function render(){
  const v=state.v,review=mode==="errors";
  $("modes").innerHTML=tabs([["table","变位表"],["hide","遮词背诵"],["quiz","默写"],["errors","错题 "+state.errors.length]],mode);
  $("title").innerHTML=review?"<h2>错题重练</h2>":`<h2 lang="es">${esc(v)}</h2><span>${esc(meaning(v))}</span><button id="vstar" aria-label="收藏动词" title="收藏动词" aria-pressed="${state.stars.includes(v)}">${ReaderKit.icons.bookmark}</button><label><input type="checkbox" id="vvos" ${state.vos?"checked":""}> vos 代替 tú</label>`;
  center.app.querySelector(".vfilters").hidden=review;
  if(!review){
   $("star").onclick=()=>{state.stars=state.stars.includes(v)?state.stars.filter(x=>x!==v):[...state.stars,v];save();list();$("star").setAttribute("aria-pressed",state.stars.includes(v))};
   $("vos").onchange=e=>{state.vos=e.target.checked;save();render()};
  }
  const group=tables(v,state.vos).filter(t=>!mood||t.m===mood);
  $("mood").innerHTML=tabs([["","全部"],...Object.entries(moods)],mood);
  $("tense").innerHTML='<option value="">全部时态</option>'+group.map(t=>`<option value="${t.id}">${moods[t.m]} · ${t.name[0]}</option>`).join("");
  $("tense").value=scope;
  const shown=group.filter(t=>!scope||t.id===scope);
  if(mode==="quiz"||review){
   deck=review?[...state.errors]:shown.flatMap(t=>t.cells.map(c=>[v,state.vos,t.id,c.i]));
   for(let i=deck.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}
   next();return;
  }
  const hidden=mode==="hide";
  $("body").innerHTML=(v==="haber"?"<p>ha 用于复合时态，hay 表示存在。</p>":"")+(engine.conjugateSync(v).some(a=>a.info.defective)?"<p>该动词部分含义只用特定人称，表内合并了不同用法。</p>":"")+Object.entries(moods).map(([m,name])=>{
   const part=shown.filter(t=>t.m===m);if(!part.length)return "";
   return `<h3>${name} <small>${m}</small></h3><div class="vtables">${part.map(t=>`<section><h4>${t.name[0]} ${t.rare?"<em>少用</em>":""}<small>${t.name[1]}</small></h4>${t.cells.map(c=>{
    const a=esc(c.answers.join(" / "));
    return `<div><span>${c.who}</span>${hidden?`<button data-answer="${a}" aria-pressed="false">查看</button>`:`<strong lang="es">${a}</strong>`}</div>`
   }).join("")||"<p>无适用形式</p>"}</section>`).join("")}</div>`;
  }).join("");
 }
 $("body").onclick=e=>{
  const b=e.target.closest("[data-answer]");if(!b)return;
  const show=b.getAttribute("aria-pressed")==="false";b.setAttribute("aria-pressed",show);b.textContent=show?b.dataset.answer:"查看";
 };
 function next(){
  const review=mode==="errors",body=$("body");
  if(!deck.length){body.innerHTML='<p role="status">'+(review&&!state.errors.length?"暂无错题":current?"本轮已完成":"没有适用的变位")+'</p><button id="vagain">重新练习</button>';$("again").onclick=()=>{if(review&&!state.errors.length)mode="quiz";render()};return}
  current=deck.pop();graded=false;
  const [v,vos,id,i]=current,t=tables(v,vos).find(t=>t.id===id),c=t.cells.find(c=>c.i===i);
  body.innerHTML=`<form id="vform"><small>${moods[t.m]} · ${t.name[0]} · 本轮剩余 ${deck.length+1}</small><h3>${esc(v)}　${c.who}</h3><input id="ventry" lang="es" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="默写变位" required><div class="vkeys">${[..."áéíóúüñ"].map(x=>`<button type="button">${x}</button>`).join("")}</div><p id="vfeedback" role="status"></p><button class="primary" id="vsubmit">核对答案</button> <button type="button" id="vpeek">看答案</button><p id="vscore"></p></form>`;
  const input=$("entry"),score=()=>$("score").textContent="累计答对 "+state.correct+" / "+state.total;
  score();input.focus({preventScroll:true});
  center.app.querySelectorAll(".vkeys button").forEach(b=>b.onclick=()=>{if(!graded){input.setRangeText(b.textContent,input.selectionStart,input.selectionEnd,"end");input.focus()}});
  function check(peek){
   if(graded)return;
   const good=!peek&&c.answers.some(x=>norm(x)===norm(input.value));
   graded=true;input.readOnly=true;state.total++;if(good)state.correct++;
   state.errors=state.errors.filter(x=>JSON.stringify(x)!==JSON.stringify(current));
   if(!good)state.errors.push(current);
   save();score();$("modes").lastElementChild.textContent="错题 "+state.errors.length;
   $("feedback").textContent=(good?"正确 · ":peek?"已加入错题 · ":c.answers.some(x=>fold(x)===fold(input.value))?"注意重音或分音符 · ":"再记一次 · ")+c.answers.join(" / ");
   $("feedback").style.color=good?"var(--ok)":"var(--danger)";
   $("peek").hidden=true;$("submit").textContent="下一题";$("submit").focus({preventScroll:true});
  }
  $("peek").onclick=()=>check(true);
  $("form").onsubmit=e=>{e.preventDefault();if(graded)next();else check(false)};
 }
 list();render();
};
})();
