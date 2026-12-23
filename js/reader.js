(() => {
  const {terms, forms, icons}=window.ReaderKit;
  Object.assign(terms,{
    herramienta:["阴名","工具；手段"],herramientas:["阴名","工具；手段（复数）"],
    digitalización:["阴名","数字化"],educativa:["形","教育的（阴性）"],educativo:["形","教育的"],
    pantallas:["阴名","屏幕（复数）"],aulas:["阴名","教室（复数）"],sistemas:["阳名","系统（复数）"],
    capaces:["形","有能力的（复数），capaces de + 不定式"],textos:["阳名","文本；文章（复数）"],
    operaciones:["阴名","操作；运算（复数）"],mentales:["形","思维的；心理的（复数）"],
    concepto:["阳名","概念；观念"],maneras:["阴名","方式；方法（复数）"],
    tecnología:["阴名","技术；科技"],tutor:["阳名","导师；辅导教师；监护人"],
    ni:["连","也不；既不…也不…"],u:["连","或（用于以 o 音开头的词前）"],españa:["专有名词","西班牙"],ia:["缩写","人工智能"],microbiota:["阴名","微生物群"],energía:["阴名","能量；能源；精力"],incluso:["副","甚至；包括…在内"],material:["名 / 形容词","材料；物质的"],gran:["形","大的；伟大的（grande 的短尾形式）"],ante:["介","在…面前；面对"],humano:["形容词 / 名词","人类的；人"],consultoría:["阴名","咨询服务；咨询公司"],humanos:["形容词 / 名词","人类的；人类"],materiales:["名词 / 形容词","材料；物质的"],"derechos humanos":["名词短语","人权"],"inteligencia artificial":["名词短语","人工智能"],"a menudo":["副词短语","经常；常常"]
  });
  const icon=k=>icons[k]||"";
  const esc=s=>String(s??"").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const tags={名:"名词",阴名:"阴性名词",阳名:"阳性名词",动:"动词",形:"形容词",副:"副词",介:"介词",连:"连词",冠:"冠词",代:"代词",限定:"限定词",叹:"感叹词",数:"数词"};
  const lookup=w=>{
    const keys=Object.hasOwn(terms,w)?[w]:[forms[w]];
    return [...new Set(keys)].filter(k=>k&&Object.hasOwn(terms,k)).map(k=>{
      const [p,z]=terms[k];
      return `<div><b lang="es">${esc(k)}</b> <small>${esc(tags[p]||p)}</small><p>${esc(z)}</p></div>`;
    }).join("")||`<div>${esc(w)} · 暂未收录</div>`;
  };
  function translations(text){
    const w=text.trim().normalize().toLowerCase().replace(/\s+/g," ").replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"");
    if(Object.hasOwn(terms,w))return lookup(w);
    const words=[...new Set(w.match(/\p{L}+/gu)||[])];
    return (words.length>1?"<small>逐词释义</small>":"")+words.slice(0,16).map(lookup).join("")+(words.length>16?"<small>仅显示前 16 个不同词</small>":"");
  }
  function bindLookup(paper,box,articleId,read,write){
    const source=paper.textContent;
    const marks=()=>read("readingProgress",{})[articleId]?.underlines||[];
    function locate(mark){
      if(source.startsWith(mark.text,mark.start))return mark.start;
      const i=source.indexOf(mark.text);
      return i>=0&&source.lastIndexOf(mark.text)===i?i:-1;
    }
    const notes=()=>read("readingProgress",{})[articleId]?.notes||[];
    const menu=document.createElement("button");
    menu.className="notes-menu";
    paper.closest(".doc-area").querySelector("[data-complete-module]").before(menu);
    const dialog=document.createElement("dialog");
    dialog.className="reader-notes";
    dialog.setAttribute("aria-label","本篇笔记");
    paper.after(dialog);
    function openNotes(note){
      serial++;clearTimeout(paper.delay);box.hidden=true;getSelection().removeAllRanges();
      dialog.innerHTML='<header><strong></strong><button aria-label="关闭笔记">'+icon("x")+'</button></header>';
      dialog.querySelector("strong").textContent=note?"随文笔记":"本篇笔记";
      dialog.querySelector("button").onclick=()=>dialog.close();
      if(!note){
        if(!notes().length)dialog.insertAdjacentHTML("beforeend","<p>选中原文，点击「记笔记」即可添加。</p>");
        for(const n of notes().sort((a,b)=>locate(a)-locate(b))){
          const btn=document.createElement("button");
          btn.className="note-entry";
          btn.innerHTML="<q>"+esc(n.text)+"</q><span>"+esc(n.body)+"</span>";
          btn.onclick=()=>openNotes(n);
          dialog.append(btn);
        }
        const lines=marks().sort((a,b)=>locate(a)-locate(b));
        for(const m of lines){
          const btn=document.createElement("button");
          btn.className="note-entry";btn.textContent="划线 · "+m.text;
          const el=paper.querySelector('[data-line="'+locate(m)+'"]');
          btn.disabled=!el;
          btn.onclick=()=>{dialog.close();el.scrollIntoView({block:"center"})};
          dialog.append(btn);
        }
        if(lines.length||notes().length){
          const save=document.createElement("button");
          save.textContent="导出 Markdown";
          save.onclick=()=>{
            const title=paper.querySelector("h2").textContent;
            const quoted=t=>"> "+t.replace(/\n/g,"\n> ");
            const content=["# "+title,"## 笔记",...notes().map(n=>quoted(n.text)+"\n\n"+n.body),"## 划线",...lines.map(m=>quoted(m.text))].join("\n\n");
            const a=document.createElement("a");
            a.download=title.slice(0,60).replace(/[\\/:*?"<>|]/g,"_")+".md";
            a.href=URL.createObjectURL(new Blob([content],{type:"text/markdown;charset=utf-8"}));
            a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
          };
          dialog.append(save);
        }
      }else{
        dialog.insertAdjacentHTML("beforeend",`<blockquote lang="es">${esc(note.text)}</blockquote>
          <textarea rows="6" aria-label="笔记内容" placeholder="写下词义、语法或你的理解…"></textarea>
          <small role="status"></small><footer><button data-delete-note class="danger">删除笔记</button><button data-jump-note>定位原文</button><button class="primary">完成</button></footer>`);
        const input=dialog.querySelector("textarea"),del=dialog.querySelector("[data-delete-note]"),status=dialog.querySelector("small");
        input.value=note.body;del.hidden=!note.body;
        status.textContent=note.body?"已保存在本机":"输入后自动保存到本机";
        function save(remove){
          const data=read("readingProgress",{}),row=data[articleId]??={};
          row.notes=(row.notes||[]).filter(n=>n.id!==note.id);
          if(!remove)row.notes.push({...note,body:input.value});
          write("readingProgress",data);
          paint();
          const saved=notes().find(n=>n.id===note.id);
          del.hidden=!saved;
          status.textContent=saved?.body===input.value?"已保存在本机":"未保存";
        }
        input.oninput=()=>{
          if(input.value.trim())save(false);
          else status.textContent="空白内容不会覆盖已有笔记，移除请点「删除笔记」";
        };
        del.onclick=()=>{if(confirm("删除这条笔记？原文和划线会保留。")){save(true);dialog.close()}};
        dialog.querySelector(".primary").onclick=()=>dialog.close();
        const jump=dialog.querySelector("[data-jump-note]");
        jump.disabled=locate(note)<0;
        jump.onclick=()=>{
          dialog.close();
          const target=[...paper.querySelectorAll("[data-note]")].find(el=>el.dataset.note.split(" ").includes(note.id));
          if(target){target.scrollIntoView({block:"center"});target.animate([{backgroundColor:"#ffaf31"},{backgroundColor:"transparent"}],900)}
        };
      }
      if(!dialog.open)dialog.showModal();
      dialog.querySelector("textarea")?.focus();
    }
    menu.onclick=()=>openNotes();
    function paint(){
      menu.textContent="笔记 "+notes().length+" · 划线 "+marks().length;
      paper.querySelectorAll("[data-line],[data-note]").forEach(u=>u.replaceWith(...u.childNodes));
      paper.normalize();
      const walker=document.createTreeWalker(paper,NodeFilter.SHOW_TEXT);
      let pos=0,node;
      const parts=[];
      while((node=walker.nextNode())){
        parts.push({node,start:pos,end:pos+node.length});
        pos+=node.length;
      }
      const ranges=[...marks(),...notes()].map(m=>({...m,start:locate(m)})).filter(m=>m.start>=0);
      const seen=new Set();
      for(const p of parts){
        const hits=ranges.filter(m=>m.start<p.end&&m.start+m.text.length>p.start);
        if(!hits.length)continue;
        const cuts=[...new Set([p.start,p.end,...hits.flatMap(m=>[Math.max(p.start,m.start),Math.min(p.end,m.start+m.text.length)])])].sort((a,b)=>a-b);
        const frag=document.createDocumentFragment();
        for(let j=1;j<cuts.length;j++){
          const a=cuts[j-1],str=p.node.data.slice(a-p.start,cuts[j]-p.start);
          const active=hits.filter(m=>m.start<=a&&m.start+m.text.length>a);
          if(!active.length||!str.trim()){frag.append(str);continue}
          const line=active.find(m=>!m.id),ids=active.filter(m=>m.id).map(m=>m.id);
          const el=document.createElement(line?"u":"span");el.textContent=str;
          if(line){el.dataset.line=line.start;el.title="点击查看划线操作"}
          if(ids.length){
            el.dataset.note=ids.join(" ");el.title="点击查看笔记";
            if(ids.some(id=>!seen.has(id)))el.className="note-start";
            ids.forEach(id=>seen.add(id));
          }
          frag.append(el);
        }
        p.node.replaceWith(frag);
      }
    }
    function saveLine(start,end,remove){
      const data=read("readingProgress",{});
      const row=data[articleId]??={};
      const keep=[];
      for(const m of row.underlines||[]){
        const a=locate(m),b=a+m.text.length;
        if(a<0||b<=start||a>=end){keep.push(m);continue}
        if(remove){
          if(a<start)keep.push({start:a,text:source.slice(a,start)});
          if(b>end)keep.push({start:end,text:source.slice(end,b)});
        }else{start=Math.min(a,start);end=Math.max(b,end)}
      }
      if(!remove)keep.push({start,text:source.slice(start,end)});
      row.underlines=keep;
      write("readingProgress",data);
      serial++;clearTimeout(paper.delay);box.hidden=true;getSelection().removeAllRanges();paint();
    }
    paint();
    let serial=0;
    async function show(){
      if(dialog.open)return;
      clearTimeout(paper.delay);if(!paper.isConnected)return;
      const s=getSelection();
      if(!s.rangeCount||s.isCollapsed||!paper.contains(s.anchorNode)||!paper.contains(s.focusNode))return;
      const text=s.toString().trim();
      if(!text)return;
      const selected=s.getRangeAt(0),before=document.createRange();
      before.selectNodeContents(paper);before.setEnd(selected.startContainer,selected.startOffset);
      const raw=selected.toString();
      const start=before.toString().length+raw.length-raw.trimStart().length,end=start+raw.trim().length;
      const remove=marks().some(m=>{const i=locate(m);return i>=0&&i<=start&&i+m.text.length>=end});
      const rect=s.getRangeAt(0).getBoundingClientRect();
      const id=++serial;
      const word=text.match(/\p{L}+/gu)?.length===1;
      const q={text};
      if(word){
        const range=s.getRangeAt(0),node=range.startContainer;
        const block=node.parentElement.closest("p,h2,h3")||node.parentElement;
        const pre=document.createRange();pre.selectNodeContents(block);pre.setEnd(node,range.startOffset);
        const offset=pre.toString().length+s.toString().search(/\p{L}/u);
        const segment=new Intl.Segmenter("es",{granularity:"sentence"}).segment(block.textContent).containing(offset);
        if(segment&&segment.segment.length<=1500){q.text=segment.segment;q.at=[...q.text.slice(0,offset-segment.index)].length}
        else q.at=0;
      }
      const existing=notes().find(n=>locate(n)===start&&n.text.length===end-start);
      box.innerHTML=`<header class="line-actions"><button data-underline>${remove?"取消划线":"划线"}</button><button data-add-note>${icon("pen-line")}${existing?"编辑笔记":"记笔记"}</button><button data-review-word hidden>加入复习</button><button title="关闭释义" aria-label="关闭释义">${icon("x")}</button></header><div data-definition></div>`;
      const review=box.querySelector("[data-review-word]");
      box.querySelector(".line-actions").style.flexWrap="wrap";
      const key=text.toLowerCase().normalize().trim().replace(/\s+/g," ").replace(/^[^\p{L}]+|[^\p{L}]+$/gu,"");
      if(key&&key.length<=120&&typeof window.addStudyWord==="function"){
        review.hidden=false;
        review.onclick=async()=>{
          const lemma=Object.hasOwn(terms,key)?key:Object.hasOwn(forms,key)?forms[key]:key;
          const entry=Object.hasOwn(terms,lemma)?terms[lemma]:null;
          const meaning=entry?entry[1]:prompt("请为「"+text+"」补充中文释义");
          if(!meaning?.trim())return;
          const context=word?q.text:(selected.startContainer.parentElement.closest("p,h2,h3")?.textContent||text);
          review.disabled=true;
          try{
            const result=await window.addStudyWord(lemma,meaning.trim(),paper.querySelector("h2").textContent+" · "+context);
            if(result===false)throw Error();
            review.textContent="已加入";
          }catch{review.disabled=false;review.textContent="重试收藏"}
        };
      }
      box.querySelector("[data-add-note]").onclick=()=>openNotes(existing||{id:crypto.randomUUID(),start,text:source.slice(start,end),body:""});
      box.querySelector("[data-underline]").onclick=()=>saveLine(start,end,remove);
      box.querySelector("[aria-label]").onclick=()=>{serial++;clearTimeout(paper.delay);box.hidden=true};
      const render=html=>{
        if(id!==serial||!paper.isConnected)return;
        box.classList.toggle("sentence",!word);
        box.querySelector("[data-definition]").innerHTML=html;
        box.hidden=false;box.scrollTop=0;
        box.style.left=Math.max(8,Math.min(rect.left,innerWidth-box.offsetWidth-14))+"px";
        const below=innerHeight-rect.bottom,above=rect.top;
        const y=below>=box.offsetHeight+16||below>=above?rect.bottom+8:rect.top-box.offsetHeight-8;
        box.style.top=Math.max(8,Math.min(y,innerHeight-box.offsetHeight-8))+"px";

      };
      if(text.length>1500)return render("选段过长，请选取 1500 字符以内的句子。");
      const fallback=translations(text);
      if(!window.centroLocal)return render(word?fallback:fallback+"<small>完整解析需本地服务和语法模型</small>");
      const known=Object.hasOwn(terms,text.toLowerCase());
      const quick=word||known?fallback.replace(/<div>[^<]*暂未收录<\/div>/g,""):"";
      render(quick+"<small>正在本机分析…</small>");
      try{const result=await window.readerGrammar(q,esc,tags);render((known&&!word?quick:"")+result)}
      catch{render(fallback+"<small>完整解析需要本地语法模型，当前仅显示离线词典结果</small>")}
    }
    paper.onpointerup=e=>{
      const line=e.target.closest("u[data-line]"),marked=e.target.closest("[data-note]");
      setTimeout(()=>{
        if(!paper.isConnected)return;
        if(marked&&marked.isConnected&&getSelection().isCollapsed){
          const n=notes().find(x=>marked.dataset.note.split(" ").includes(x.id));
          if(n)return openNotes(n);
        }
        if(line&&getSelection().isCollapsed&&line.isConnected){
          const nodes=paper.querySelectorAll('u[data-line="'+line.dataset.line+'"]');
          const first=nodes[0],last=nodes[nodes.length-1];
          getSelection().setBaseAndExtent(first.firstChild,0,last.lastChild,last.lastChild.length);
        }
        show();
      },5);
    };
    paper.ondblclick=()=>setTimeout(show,5);
    paper.onkeyup=e=>{if(e.key!=="Escape")show()};
    const ac=new AbortController();
    const hide=e=>{if(!box.contains(e.target)){serial++;clearTimeout(paper.delay);box.hidden=true}};
    document.addEventListener("pointerdown",hide,{signal:ac.signal});
    document.addEventListener("selectionchange",()=>{if(!getSelection().isCollapsed&&paper.contains(getSelection().anchorNode)){clearTimeout(paper.delay);paper.delay=setTimeout(show,300)}},{signal:ac.signal});
    window.addEventListener("scroll",hide,{signal:ac.signal});
    window.addEventListener("keydown",e=>{if(e.key==="Escape"&&!dialog.open){serial++;clearTimeout(paper.delay);box.hidden=true;document.body.classList.remove("doc-focus")}},{signal:ac.signal});
    const body=paper.querySelector("[data-long-text]");
    const bar=menu.parentElement;
    const positions=()=>read("readingPositions",{});
    const previous=positions()[articleId];
    if(previous){
      const target=body.children[previous.index];
      if(target&&target.textContent.startsWith(previous.snippet)){
        const resume=document.createElement("button");
        resume.className="resume-reading";
        resume.textContent="上次读到第 "+(previous.index+1)+" 段";
        resume.title=previous.snippet;
        resume.onclick=()=>{
          window.scrollBy({top:target.getBoundingClientRect().top-bar.getBoundingClientRect().bottom-16,behavior:"instant"});
          resume.remove();
        };
        menu.before(resume);
      }
    }
    let timer;
    function remember(){
      clearTimeout(timer);
      if(!body.isConnected)return;
      const y=bar.getBoundingClientRect().bottom+24;
      if(body.getBoundingClientRect().top>y)return;
      const blocks=body.children;
      if(!blocks.length)return;
      let a=0,b=blocks.length-1;
      while(a<b){
        const mid=(a+b)>>1;
        if(blocks[mid].getBoundingClientRect().bottom<=y)a=mid+1;
        else b=mid;
      }
      const map=positions();
      if(map[articleId]?.index===a)return;
      map[articleId]={index:a,snippet:blocks[a].textContent.slice(0,64)};
      write("readingPositions",map);
    }
    window.addEventListener("scroll",()=>{clearTimeout(timer);timer=setTimeout(remember,450)},{signal:ac.signal,passive:true});
    window.addEventListener("pagehide",remember,{signal:ac.signal});
    return ()=>{remember();ac.abort();clearTimeout(paper.delay)};
  }
  const fmt=t=>new Date(t).toLocaleString("zh-CN",{month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit"});
  let cache=window.ReaderCache||{rows:[]};
  const button=(id,key,title)=>`<button data-tool="${id}" title="${title}" aria-label="${title}">${icon(key)}</button>`;
  window.openReader=(center,read,write)=>{
    const old=center.advanced.reading;let imports=[...(window.localReadingImports||[]),...(window.readingImports||[])];
    const state=read("readingProgress",{});
    const opt=center.options;
    let tab=opt.tab||(old.some(x=>x.id===opt.id)||!cache.rows.length?"study":"news");
    const pool=()=>tab==="imports"?imports:tab==="study"?old:tab==="saved"?[...imports,...cache.rows,...old].filter(x=>state[x.id]?.favorite):cache.rows;
    let item=pool().find(x=>x.id===opt.id)||pool()[0];
    const count=x=>x.words??(x.text.match(/[\p{L}\p{N}]+(?:[-’'][\p{L}\p{N}]+)*/gu)||[]).length;
    const parent=center.app;
    const $=s=>parent.querySelector(s);
    center.shell(`<div class="reader-layout">
      <aside class="reader-index">
        <h1>${icon("book-open")} 长篇阅读</h1>
        <div class="segments">${[["news","新文章"],["imports","我的导入"],["study","精读练习"],["saved","收藏"]].map(([k,l])=>`<button data-tab="${k}" aria-pressed="${tab===k}">${l}</button>`).join("")}</div>
        <input type="search" aria-label="检索文章" placeholder="搜索文章、作者或主题" value="${esc(opt.search)}">
        <div class="reader-import-panel" data-import-panel hidden><label>拖入文档，或点击选择<input data-reading-docx type="file" accept=".docx,.txt,.md,.markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document" multiple></label><small>Word (.docx) 限 20 MB，UTF-8 文本及 Markdown 限 1 MB。仅在本机解析。</small><small data-import-status style="max-height:6em;overflow:auto;white-space:pre-line" role="status"></small></div>
        <div class="reader-sync"><small role="status"></small>${button("sync","refresh-cw","立即更新")}</div>
        <div class="reader-list" data-reading-list></div>
      </aside>
      <section class="doc-area">
        <div class="doc-bar">
          <span data-stats></span>
          ${button("save","bookmark","收藏文章")}${button("focus","book-open","切换聚焦阅读")}${button("print","printer","打印或存为 PDF")}
          <button data-complete-module="reading">完成阅读</button>
        </div>
        <div class="doc-content"></div>
      </section>
      <aside class="word-tip" role="dialog" aria-label="西中释义" hidden></aside>
    </div>`);
    const search=$(".reader-index input"),list=$(".reader-list"),status=$(".reader-sync small"),importPanel=$("[data-import-panel]"),importStatus=$("[data-import-status]"),docx=$("[data-reading-docx]");
    if(window.centroDesktop){
      docx.accept=".txt,.md,.markdown";
      importPanel.querySelector("small").textContent="UTF-8 文本或 Markdown，限 1 MB。文章保存在本机浏览器中，请保留原文件。";
    }
    importPanel.hidden=tab!=="imports";
    if(!window.localReadingImports){docx.disabled=true;importStatus.textContent="导入文档需通过本地服务打开，详见使用说明。"}
    else importStatus.textContent=opt.importMessage||"";
    const options=id=>({tab,id,search:search.value});
    function draw(){
      const q=search.value.trim().toLowerCase();
      const rows=pool().filter(x=>[x.title,x.author,x.theme,x.level].join(" ").toLowerCase().includes(q));
      list.innerHTML=rows.map(x=>`<button data-reading-id="${esc(x.id)}" aria-pressed="${x.id===item?.id}"><span>${esc(x.date||x.level)} · ${count(x)} 词${x.revision?" · 版本 "+esc(x.revision):""} ${state[x.id]?.favorite?"★":""}</span><strong lang="es">${esc(x.title)}</strong></button>`).join("")||"<p>暂无匹配文章</p>";
      const active=list.querySelector('[aria-pressed=true]');
      if(active&&list.scrollWidth>list.clientWidth+1)list.scrollLeft=active.offsetLeft-list.firstChild.offsetLeft;
      else if(active)list.scrollTop+=active.getBoundingClientRect().top-list.getBoundingClientRect().top-60;
    }
    draw();
    search.oninput=draw;
    list.onclick=e=>{const b=e.target.closest("button");if(b)center.show("reading",options(b.dataset.readingId))};
    parent.querySelectorAll("[data-tab]").forEach(b=>b.onclick=()=>center.show("reading",{tab:b.dataset.tab}));
    docx.onchange=()=>importFiles([...docx.files]);
    if(tab==="imports"){
      const layout=$(".reader-layout");
      layout.ondragover=e=>{
        if(!e.dataTransfer.types.includes("Files"))return;
        e.preventDefault();
        e.dataTransfer.dropEffect=docx.disabled?"none":"copy";
        importPanel.classList.toggle("drop-active",!docx.disabled);
      };
      layout.ondragleave=e=>{
        if(!layout.contains(e.relatedTarget))importPanel.classList.remove("drop-active");
      };
      layout.ondrop=e=>{
        importPanel.classList.remove("drop-active");
        if(!e.dataTransfer.types.includes("Files"))return;
        e.preventDefault();
        importFiles([...e.dataTransfer.files]);
      };
    }
    async function importFiles(files){
      if(docx.disabled)return;
      if(!files.length)return;
      docx.disabled=true;
      const errors=[];
      let last,added=0,duplicates=0;
      for(const [i,file] of files.entries()){
        importStatus.textContent="正在本机解析 "+(i+1)+"/"+files.length+" · "+file.name;
        try{
          if(!/\.(docx|txt|md|markdown)$/i.test(file.name))throw Error("格式不支持");
          const limit=/\.docx$/i.test(file.name)?20:1;
          if(file.size>limit*1024*1024)throw Error("超过 "+limit+" MB");
          let result;
          if(window.centroDesktop) result=await centroRescue.importText(file);
          else {
          const response=await fetch("/api/reading/import",{method:"POST",headers:{"Content-Type":"application/octet-stream","X-File-Name":encodeURIComponent(file.name)},body:file});
          result=await response.json();
          if(!response.ok||!result.article)throw Error(result.error||"导入失败");
          }
          last=result.article;
          window.localReadingImports=[last,...window.localReadingImports.filter(x=>x.id!==last.id)];
          if(result.duplicate)duplicates++;else added++;
        }catch(error){errors.push(file.name+" · "+error.message)}
      }
      docx.disabled=false;docx.value="";
      const summary=["新增 "+added+" · 重复 "+duplicates+" · 失败 "+errors.length,...errors].join("\n");
      if(!docx.isConnected)return;
      if(last)center.show("reading",{tab:"imports",id:last.id,importMessage:summary});
      else importStatus.textContent=summary;
    }
    const tool=id=>$('[data-tool="'+id+'"]');
    const online=window.centroLocal;
    const describe=()=>tab==="study"?old.length+" 篇原创精读":tab==="imports"?`${imports.length} 篇 · 本地文档`:`${pool().length} 篇 · ${online&&read("newsAuto",false)?"更新":"本地缓存"} ${cache.time?fmt(cache.time):""}`;
    status.textContent=describe();
    let busy=false;
    async function update(manual){
      if(!online){status.textContent="离线阅读 · 通过本地服务启动可更新";return}
      if(busy)return;
      busy=true;tool("sync").disabled=true;
      if(manual)status.textContent="正在更新…";
      try{
        const res=await fetch("/api/reading"+(manual?"?fresh=1":""),{cache:"no-store"});
        const next=await res.json();
        if(next.setup){status.textContent="更新新闻需安装可选依赖，详见使用说明";return}
        if(!res.ok||!next.rows?.length)throw Error();
        const delta=next.rows.filter(x=>!cache.rows.some(y=>y.id===x.id)).length;
        if(!status.isConnected)return;
        cache=next;
        draw();
        status.textContent=next.offline?"网络不可用 · "+describe():delta?"新增 "+delta+" 篇 · "+fmt(cache.time):describe();
        if(!item&&tab==="news")center.show("reading",{tab:"news"});
      }catch{status.textContent="更新失败 · 已保留本地文章"}
      finally{busy=false;if(status.isConnected)tool("sync").disabled=false}
    }
    tool("sync").onclick=()=>update(true);
    if(!online){
      tool("sync").hidden=true;
      if(tab==="news")status.textContent="新闻更新需使用 Node.js 源码版";
    }else if(tab!=="news")tool("sync").hidden=true;
    else{
      const label=document.createElement("label");
      label.style.flex="none";
      label.innerHTML='<input type="checkbox" style="width:auto"> 自动更新';
      const input=label.firstChild;
      input.checked=read("newsAuto",false);
      input.onchange=()=>{
        write("newsAuto",input.checked);
        center.show("reading",options(item?.id));
      };
      tool("sync").before(label);
      if(online&&input.checked)update(false);
    }
    const poll=online&&tab==="news"&&read("newsAuto",false)?setInterval(()=>update(false),900000):null;
    let release;
    center.readerCleanup=()=>{clearInterval(poll);release?.();document.body.classList.remove("doc-focus")};
    center.bindComplete("reading",30);
    if(!item){$(".doc-bar").hidden=true;$(".doc-content").textContent="暂无文章，请选择精读练习或导入本机文档。";return}
    const news=!!item.body, id=item.id, words=count(item);
    if(window.centroLocal){
      const url=new URL(location.href);
      if(tab==="imports")url.searchParams.set("reading",id);
      else url.searchParams.delete("reading");
      history.replaceState(history.state,"",url);
    }
    const minutes=Math.ceil(words/160);
    $("[data-stats]").textContent=`${words.toLocaleString()} 词 · 约 ${minutes} 分钟`;
    const article=news?item.body.map(([k,t])=>k==="h3"?`<h3>${esc(t)}</h3>`:`<p>${esc(t)}</p>`).join(""):item.text.split(/\n\n+/).map(t=>`<p>${esc(t)}</p>`).join("");
    $(".doc-content").innerHTML=`<article class="doc-sheet" lang="es" tabindex="0">
      <header><div class="byline">${news?`<a target="_blank" rel="noopener noreferrer" href="${esc(item.url)}">The Conversation España ${icon("external-link")}</a> · ${esc(item.date)}`:esc(item.level+" · "+item.theme)}</div>
      <h2>${esc(item.title)}</h2><p>${esc(item.subtitle?item.subtitle:item.sourceName?"本机文件 · "+item.sourceName:news?item.author:item.sourceType)}</p></header>
      <section data-long-text>${article}</section>
      ${news?`<small class="print-source">${esc(item.url)}</small>`:""}</article>`;
    release=bindLookup($(".doc-sheet"),$(".word-tip"),id,read,write);
    const sheet=$(".doc-sheet"),prefs=read("readerType",{});
    const type=document.createElement("details");
    type.style.position="relative";
    type.innerHTML=`<summary style="cursor:pointer;padding:7px;font-weight:600">排版</summary>
      <div style="position:absolute;right:0;width:180px;background:var(--panel);color:var(--ink);border:1px solid var(--line);padding:15px;display:grid;gap:12px;z-index:6">
      <label>字体 <select aria-label="正文字体"><option value="Georgia">Georgia</option><option value="system-ui">系统字体</option><option value="Palatino">Palatino</option></select></label>
      <label>字号 <output></output><input aria-label="正文字号" style="width:100%" type="range" min="14" max="32"></label>
      <label>行距 <output></output><input aria-label="正文行距" style="width:100%" type="range" min="1.3" max="2.5" step=".1"></label></div>`;
    tool("print").after(type);
    const [font,size,leading]=type.querySelectorAll("select,input");
    font.value=prefs.font||"Georgia";
    size.value=prefs.size||Math.round(parseFloat(getComputedStyle(sheet).fontSize));
    leading.value=prefs.leading||1.8;
    function typography(){
      sheet.style.fontFamily=font.value+",serif";
      sheet.style.fontSize=size.value+"px";sheet.style.lineHeight=leading.value;
      const outputs=type.querySelectorAll("output");
      outputs[0].textContent=size.value+" px";outputs[1].textContent=leading.value;
    }
    if(prefs.size)typography();
    type.ontoggle=()=>{if(type.open)typography()};
    type.oninput=()=>{typography();write("readerType",{font:font.value,size:size.value,leading:leading.value})};
    type.onfocusout=e=>{if(!type.contains(e.relatedTarget))type.open=false};
    tool("print").onclick=()=>window.print();
    tool("focus").onclick=()=>document.body.classList.toggle("doc-focus");
    tool("save").setAttribute("aria-pressed",!!state[id]?.favorite);
    tool("save").onclick=()=>{
      const all=read("readingProgress",{});
      state[id]={...all[id],favorite:!all[id]?.favorite};
      write("readingProgress",{...all,[id]:state[id]});
      tool("save").setAttribute("aria-pressed",state[id].favorite);
      if(tab==="saved"&&!state[id].favorite)center.show("reading",{tab});else draw();
    };
    if(item.exercises){window.renderReadingExercises(parent,item,read,write,esc);return}
    if(item.sourceName)return;
    if(!news){
      const visible=!!opt.answers;
      $(".doc-content").insertAdjacentHTML("beforeend",`<div class="study-after">
      <div class="inline-actions"><strong data-reading-timer>${item.readingMinutes}:00</strong><button data-reading-timer-toggle>开始限时</button></div>
      <h3>内容复述</h3><p>${esc(item.summary)}</p><p>${esc(item.oralTask)}</p><p>${esc(item.writingTask)}</p>
      <h3>理解与证据</h3>${item.questions.map((q,i)=>`<article class="question-block"><p>${i+1}. ${esc(q.prompt)}</p><textarea rows="3" data-reading-answer="${i}">${esc(state[id]?.answers?.[i]||"")}</textarea>${visible?`<div class="answer-evidence">${esc(q.answer)}<p>${esc(q.evidence)}</p></div>`:""}</article>`).join("")}
      <button class="primary" data-show-reading-answers>${visible?"隐藏答案":"显示答案与证据"}</button><h3>句法分析</h3><ul>${item.syntax.map(t=>`<li>${esc(t)}</li>`).join("")}</ul></div>`);
      parent.querySelectorAll("[data-reading-answer]").forEach(a=>a.oninput=()=>{
        const map=read("readingProgress",{});map[id]??={};map[id].answers??={};map[id].answers[a.dataset.readingAnswer]=a.value;write("readingProgress",map);
      });
      $("[data-show-reading-answers]").onclick=()=>{const y=scrollY;center.show("reading",{...options(id),answers:!visible});window.scrollTo(0,y)};
      center.bindCountdown("[data-reading-timer-toggle]","[data-reading-timer]",item.readingMinutes*60);
    }
  };
})();
