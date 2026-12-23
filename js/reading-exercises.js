window.renderReadingExercises=(parent,item,read,write,esc)=>{
 const ex=item.exercises;
 const values=read("readingProgress",{})[item.id]?.answers||{};
 const root=document.createElement("section");
 root.className="study-after imported-test";
 root.lang="es";
 const open=(n,t)=>`<label class="import-q">${n}. ${esc(t)}<textarea rows="${n===10?6:3}" data-part="q${n}">${esc(values["q"+n])}</textarea></label>`;
 const choice=(key,t,options)=>`<label class="import-q">${esc(t)}<select data-part="${key}"><option value="">—</option>${options.map((x,i)=>`<option value="${i}" ${String(values[key])===String(i)?"selected":""}>${esc(x)}</option>`).join("")}</select></label>`;
 if(ex.questions){
  root.classList.add("imported-generic");
  root.innerHTML=`<h2>${esc(item.exerciseTitle)}</h2><p lang="zh">未导入参考答案，仅保存作答，不自动评分。</p><p data-progress role="status"></p>`+
   ex.questions.map((q,i)=>{
    const heading=(q.label||(i+1)+".")+" "+q.title;
    if(q.type==="text")return `<label class="import-q">${esc(heading)}<textarea rows="4" data-part="q${i+1}">${esc(values["q"+(i+1)])}</textarea></label>`;
    const options=q.type==="tf"?["Verdadero","Falso"]:q.options.map((v,k)=>String.fromCharCode(65+k)+". "+v);
    const definitions=q.type==="match"?'<ol type="A">'+q.options.map(v=>"<li>"+esc(v)+"</li>").join("")+"</ol>":"";
    return "<h3>"+esc(heading)+"</h3>"+definitions+q.items.map((v,j)=>choice("q"+(i+1)+"_"+j,(j+1)+". "+v,options)).join("");
   }).join("")+'<button data-back>回到原文</button>';
 }else{
 const defs=ex.choices.map((t,i)=>"ABCDE"[i]+". "+t);
 root.innerHTML=`<h2>${esc(ex.title)}</h2><p data-progress role="status"></p>
 ${ex.short.map((t,i)=>open(i+1,t)).join("")}
 <h3>8. ${esc(ex.tf)}</h3>
 ${ex.statements.map((t,i)=>choice("tf"+i,"abcd"[i]+". "+t,["Verdadero","Falso"])).join("")}
 <h3>9. ${esc(ex.match)}</h3>
 <ol type="A">${ex.choices.map(t=>"<li>"+esc(t)+"</li>").join("")}</ol>
 ${ex.terms.map((t,i)=>choice("m"+i,(i+1)+". "+t,defs)).join("")}
 <button data-check>核对判断与配对</button><div data-result hidden></div>
 ${open(10,ex.essay)}<button data-back>回到原文</button>`;
 }
 parent.querySelector(".doc-content").append(root);
 const jump=document.createElement("button");
 jump.textContent="练习 "+(ex.questions?.length??10)+" 题";
 parent.querySelector(".doc-bar [data-complete-module]").before(jump);
 jump.onclick=()=>root.scrollIntoView();
 root.querySelector("[data-back]").onclick=()=>parent.querySelector(".doc-sheet").scrollIntoView();
 const fields=[...root.querySelectorAll("[data-part]")];
 const result=root.querySelector("[data-result]");
 const progress=()=>root.querySelector("[data-progress]").textContent="已答 "+fields.filter(x=>x.value.trim()).length+" / "+fields.length+" 项 · 自动保存在本机浏览器";
 progress();
 root.oninput=e=>{
  const key=e.target.dataset.part;if(!key)return;
  const map=read("readingProgress",{});
  map[item.id]??={};map[item.id].answers??={};map[item.id].answers[key]=e.target.value;
  write("readingProgress",map);progress();
  if(result&&e.target.tagName==="SELECT")result.hidden=true;
 };
 if(!result)return;
 root.querySelector("[data-check]").onclick=()=>{
  if(!result.hidden){result.hidden=true;return}
  let score=0;
  const rows=item.exercises.key.map((x,i)=>{
   const field=root.querySelector('[data-part="'+(i<4?"tf"+i:"m"+(i-4))+'"]');
   const ok=field.value===String(x);
   if(ok)score++;
   const mark=ok?"✓":field.value===""?"未答":"✗";
   return "<li>"+(i<4?"8"+"abcd"[i]:"9."+(i-3))+"　"+mark+"　"+esc(field.options[x+1].text)+"</li>";
  });
  result.innerHTML="<p>参考答案 · 答对 "+score+" / 9 项</p><small>根据文章和词义整理，原文未附答案。简答与观点题不计分。</small><ul>"+rows.join("")+"</ul>";
  result.hidden=false;
 };
};
