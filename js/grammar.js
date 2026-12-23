(()=>{
const families=[
 ["comunic-",["comunicar","动词","传达；通知"],["comunicarse","代词式动词","交流；联系"],["comunicación","阴性名词","交流；通信"],["comunicativo","形容词","健谈的；交际的"],["comunicador","名词","传播者"],["incomunicado","形容词","与外界隔绝的"]],
 ["expres-",["expresar","动词","表达"],["expresarse","代词式动词","表达自己"],["expresión","阴性名词","表达；神情"],["expresivo","形容词","富有表现力的"]],
 ["escrib- / escrit-",["escribir","动词","写"],["escrito","名词","书面材料"],["escritura","阴性名词","书写"],["escritor","名词","作家"]],
 ["educ-",["educar","动词","教育"],["educación","阴性名词","教育"],["educativo","形容词","教育的"],["educador","名词","教育工作者"]],
 ["investig-",["investigar","动词","调查；研究"],["investigación","阴性名词","研究"],["investigador","名词","研究者"]],
 ["estudi-",["estudiar","动词","学习"],["estudio","阳性名词","学习；研究"],["estudiante","名词","学生"],["estudioso","形容词","勤学的"]],
 ["le- / lect-",["leer","动词","读"],["lector","名词","读者"],["lectura","阴性名词","阅读"],["releer","动词","重读"]],
 ["levant-",["levantar","动词","举起"],["levantarse","代词式动词","起身；起床"],["levantamiento","阳性名词","举起；起义"]],
 ["trabaj-",["trabajar","动词","工作"],["trabajo","阳性名词","工作"],["trabajador","名词","劳动者"],["trabajoso","形容词","费力的"]],
 ["habl-",["hablar","动词","说话"],["habla","阴性名词","言语"],["hablante","名词","说话者"],["hablador","形容词","健谈的"]]
];
const tips={
comunicar:"comunicarse con alguien 与某人交流。Nos comunicamos por correo. 我们用邮件联系。\ncomunicar algo a alguien 把某事告知某人。",
expresar:"expresar una idea 表达一个想法。expresarse por escrito 用文字表达自己。",
levantar:"levantar la mano 举手。Me levanto a las siete. 我七点起床。",
lavar:"lavar la ropa 洗衣服。Me lavo las manos. 我洗自己的手。这里 me 表示动作涉及自己。",
dar:"dar algo a alguien 给某人某物。darse cuenta de algo 意识到某事。",
decir:"decir algo a alguien 告诉某人某事。Dímelo. 告诉我吧。",
costar:"a alguien le cuesta + 不定式 表示某人做某事有困难。Me cuesta escribir. 我觉得写作很难。",
hacer:"hacer algo 做某事。hacerlo 中的 lo 代指前面提到的事。",
ir:"ir a + 地点 表示前往。ir a + 不定式 表示打算做某事。irse 表示离开。",
quedar:"quedar con alguien 和某人约好。quedarse en casa 留在家里。",
acordar:"acordar algo 商定某事。acordarse de algo 记得某事。",
poner:"poner algo en un lugar 把某物放在某处。ponerse a + 不定式 开始做某事。",
poder:"poder + 不定式 表示能力或可能性。Podemos hablar. 我们可以聊聊。",
tener:"tener que + 不定式 表示必须做某事。tener ganas de 表示想要。",
escribir:"escribir algo a alguien 给某人写某物。escribirse 可以表示互通信件。",
hablar:"hablar con alguien de algo 和某人谈论某事。",
pensar:"pensar en 想到；考虑。pensar + 不定式 打算做某事。",
depender:"depender de + 名词或从句 取决于……",
tan:"tan + 形容词或副词，表示程度。tan … como … 表示和……一样。",
para:"para + 不定式 表目的。para que + 虚拟式 引出目的从句。",
por:"por 可表示原因、途径或经由。por escrito 意为以书面形式。"
};
const {terms,forms}=window.ReaderKit;
function use(t){
 const a=t.a, parts=a.join(" + "),base=t.l;
 if(!parts)return "";
 const attached=t.w.toLowerCase().endsWith(a.join(""))&&/不定式|副动词|命令式/.test(t.f);
 const split=attached?t.w.slice(0,-a.join("").length)+" + "+parts:parts+" + "+t.w;
 const pro=["me","te","se","nos","os"].includes(a[0])&&a.length===1;
 const meaning={me:"我",te:"你",nos:"我们",os:"你们",lo:"他或它／这件事",la:"她或它",los:"他们或它们",las:"她们或它们",le:"给他或她",les:"给他们",se:a.length===2?"代替 le 或 les":"自身、彼此或代词式标记"};
 let note=a.map(x=>x+"（"+meaning[x]+"）").join("、");
 if(pro&&["comunicar","expresar","levantar","lavar","acordar","quedar","ir","sentir","llamar","vestir","despertar","preocupar"].includes(base)){
   note+=" · "+base+"se"+(terms[base+"se"]?" "+terms[base+"se"][1]:"");
   if(base==="comunicar")note+=" 表示交流。若后接明确的信息内容，nos 也可指信息的接收者。";
   if(base==="expresar")note+="。表示表达自己。";
   if(base==="lavar")note+="。自复用法指给自己洗。";
 }
 return split+" · "+note;
}
window.readerGrammar=async(q,esc,tags)=>{
 const res=await fetch("/api/grammar",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(q)});
 if(!res.ok)throw Error();
 const data=await res.json();
 if(data.error)throw Error();
 const lines=(title,txt)=>txt?"<section><small>"+title+"</small><p>"+esc(txt)+"</p></section>":"";
 if(data.token){
   const t=data.token,w=t.w.toLowerCase(),verb=t.p.includes("动词"),k=verb?t.l:terms[w]?w:terms[t.l]?t.l:forms[w]||t.l;
   const family=families.find(g=>g.slice(1).some(x=>x[0]===k));
   const entry=family?.find(x=>x[0]===k);
   const pair=t.a.length===1&&["me","te","se","nos","os"].includes(t.a[0]);
   const context=pair&&k==="comunicar"&&(/expresar\w* y comunicar/i.test(q.text)||/comunica\w* con /i.test(q.text))?"comunicarse · 彼此交流；联系":pair&&k==="expresar"?"expresarse · 表达自己":pair&&k==="levantar"?"levantarse · 起身；起床":"";
   const zh=entry?.[2]||terms[k]?.[1]||terms[w]?.[1]||data.zh||"暂无中文释义";
   const list=family?family.slice(1):data.family.map(x=>[x,tags[terms[x][0]]||terms[x][0],terms[x][1]]);
   const title=family?"词根与词族 · "+family[0]:data.stem?"推测词干 · "+data.stem+"-":"";
   const rows=list.filter(x=>x[0]!==k).map(([x,p,z])=>"<li><strong>"+esc(x)+"</strong> <small>"+esc(p)+"</small> "+esc(z)+"</li>").join("");
   return "<b lang=es>"+esc(t.w)+"</b> <small>"+esc(t.p)+"</small><p>"+esc(context||((k!==w?k+" · ":"")+zh))+"</p>"+
   lines("原句用法",[t.f,t.r,t.h?"关联 "+t.h:"",use(t)].filter(Boolean).join(" · ").replace(" · "+use(t),"\n"+use(t)))+lines("常用搭配",tips[k])+
   (title?"<section><small>"+esc(title)+(rows&&!family?" · 可能相关":"")+"</small><ul>"+rows+"</ul></section>":"");
 }
 if(!data.tokens)throw Error();
 const notes=[];
 if(data.tokens.some(t=>t.f==="不定式"&&t.r==="主语")&&data.tokens.some(t=>t.f==="不定式"&&t.r==="并列成分"&&data.tokens.some(x=>x.w===t.h&&x.r==="主语")))notes.push("两个并列的不定式共同作主语，可以看作一个整体。");
 if(/^si\s/i.test(q.text)&&q.text.includes(","))notes.push("Si 引出条件或前提，后半句给出主句。");
 if(/por qué/i.test(q.text))notes.push("por qué 用于询问原因。");
 if(/\bcuesta\b/i.test(q.text)&&data.tokens.some(t=>t.l==="costar"))notes.push(tips.costar);
 if(/por escrito/i.test(q.text))notes.push("por escrito 表示以书面形式，说明动作的方式。");
 for(const t of data.tokens){
   if(t.a.length)notes.push(use(t));
   if(t.f.includes("虚拟式"))notes.push(t.w+" 使用虚拟式，留意前面的意愿、评价、疑问或目的表达。");
 }
 const rows=data.groups.map(g=>"<li><small>"+esc(g.r)+"</small> "+esc(g.text)+"</li>").join("");
 const detail=data.tokens.map(t=>"<li><strong>"+esc(t.w)+"</strong> "+esc([t.l!==t.w.toLowerCase()&&t.p.includes("动词")?t.l:"",t.p,t.f,t.r,t.h?"→ "+t.h:""].filter(Boolean).join(" · "))+"</li>").join("");
 return lines("中文参考译文 · 本机翻译",data.zh)+"<section><small>句子成分</small><ul class=roles>"+rows+"</ul></section>"+lines("语法与用法",notes.join("\n"))+"<details><summary>逐词语法 · "+data.tokens.length+" 词</summary><ul>"+detail+"</ul></details>";
};
})();
