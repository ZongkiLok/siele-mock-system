const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.resolve(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const context=vm.createContext({window:{}});
for(const file of ["js/generated-data.js","data/advanced-content.js","data/lexicon.js","data/taller.js","data/reader-data.js"]){
  const src=read(file);
  assert.doesNotMatch(src,/\/Users\/|wxid_|set_0[12]\b|set_0[12]_|original_full|original_material|original_md|sourceFiles|sourcePath|sourceAssets|data:audio|<local-obsidian/i);
  vm.runInContext(src,context);
}
const {SIELE_DATA:d,SPANISH_ADVANCED_DATA:a,SPANISH_LEXICON:v,taller,ReaderKit}=context.window;
test("public practice sets and answer keys",()=>{
  const sets=d.exam_sets.examSets;
  assert.equal(new Set(sets.map(s=>s.id)).size,13);
  const ids=new Set();
  for(const set of sets){
    assert.match(set.id,/^set_(0[3-9]|1[0-5])$/);
    for(const [module,n] of Object.entries({reading:5,listening:6,writing:2,speaking:5})){
      const tasks=d[module].tasks.filter(t=>t.examSetId===set.id);
      assert.equal(tasks.length,n);
      assert.deepEqual(tasks.map(t=>t.id),set[module+"TaskIds"]);
      let count=0;
      for(const t of tasks){
        assert.equal(t.origin,"ai_generated_full");
        assert.equal(t.generatedByAI,true);
        assert.ok(!ids.has(t.id));ids.add(t.id);
        for(const q of t.questions||[]){
          count++;
          assert.ok(q.question && q.rationale && !ids.has(q.id));ids.add(q.id);
          assert.equal(q.origin,t.origin);
          for(const answer of [q.answer].flat())assert.ok(q.options.some(o=>o.label===answer));
        }
        if(module==="listening"){
          assert.ok(t.audioItems.length>0);
          for(const x of t.audioItems)assert.ok(x.audioMode==="tts"&&!x.audioPath&&x.transcript&&x.ttsText);
        }
        if(module==="speaking")assert.ok(d.speaking_study.items.some(x=>x.id===t.id&&x.prompt===t.prompt&&x.modelAnswer));
        if(module==="writing")assert.ok(d.writing_models.models.some(x=>x.id===t.modelEssayId&&x.prompt===t.prompt&&x.modelEssay));
      }
      if(count)assert.equal(count,set.questionCounts[module]);
    }
  }
  for(const m of ["reading","listening","writing","speaking"])assert.ok(d[m].tasks.every(t=>ids.has(t.id)));
});
test("learning resources and distinct templates",()=>{
  assert.equal(a.reading.length,8);
  assert.equal(a.writing.length,50);
  assert.ok([...a.reading,...a.writing].every(x=>x.sourceType==="【原创练习】"));
  assert.equal(new Set(v.map(x=>x[1])).size,6150);
  assert.equal(ReaderKit.forms.tengo,"tener");
  assert.equal(taller.length,24);
  for(const [module,expected] of [["reading",[494,30,62]],["listening",[416,32,32]]]){
    const q=d[module].tasks.flatMap(t=>t.questions);
    assert.deepEqual([q.length,new Set(q.map(x=>x.question)).size,new Set(q.map(x=>JSON.stringify([x.question,x.options]))).size],expected);
  }
});
test("entry assets exist and recording stays local",()=>{
  for(const [,file] of read("index.html").matchAll(/(?:src|href)="([^"#]+)"/g)){
    assert.ok(fs.lstatSync(path.join(root,file)).isFile(),file);
  }
  assert.doesNotMatch(read("js/recorder.js"),/fetch\(|XMLHttpRequest|sendBeacon|\/api\/recordings/);
});
test("offline listening: every public script maps to one time-coded MP3",()=>{
  const {createHash}=require("node:crypto");
  const box={};
  vm.runInNewContext(read("js/voice-tracks.js"),box);
  const tracks=box.SpanishTracks, names=new Set();
  assert.equal(Object.keys(tracks).length,78);
  assert.doesNotMatch(read("index.html"),/mespeak|spanish-voice/i);
  for(const task of d.listening.tasks){
    assert.equal(task.audioItems.length,1);
    const [name,cues,speakers]=tracks[task.id];
    const script=task.audioItems[0].transcript;
    const hash=createHash("sha256").update(script).digest("hex").slice(0,12);
    assert.equal(name,"es-"+hash+".mp3");
    names.add(name);
    assert.equal(cues.length,script.trim().split(/(?<=[.!?])\s+/).length);
    assert.equal(cues[0],0);
    assert.ok(cues.every((v,i)=>Number.isFinite(v)&&(!i||v>cues[i-1])));
    assert.equal(speakers,["男女声","男女声","男女声","男女声","男声","女声"][task.taskNumber-1]);
    const file=path.join(root,"audio-es",name);
    assert.ok(fs.lstatSync(file).isFile());
    assert.ok(fs.statSync(file).size>cues.at(-1)*10000);
  }
  assert.equal(names.size,66);
  assert.deepEqual(fs.readdirSync(path.join(root,"audio-es")).filter(f=>!f.startsWith(".")).sort(),[...names].sort());
});
