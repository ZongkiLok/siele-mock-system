const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
test('A1–C1 grammar lessons, generated forms and legacy links',()=>{
  const ctx=vm.createContext({workshop:{esc:String}})
  ctx.window=ctx
  for(const file of ['js/conjugate-esp.min.js','data/taller.js','js/gramatica-datos.js','js/gramatica.js']){
    vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),ctx)
  }
  const bank=ctx.workshop.grammarQuestions
  const sentences=new Set()
  for(const [id,row] of bank){
    const [,text,answer,other]=row
    assert.ok(row.slice(0,7).every(x=>typeof x==='string'&&x.trim()),id)
    assert.equal(text.split('___').length,2,id)
    assert.notEqual(answer.toLowerCase(),other.toLowerCase(),id)
    assert.doesNotMatch(text+answer+other,/undefined|[\[\]@]/,id)
    assert.ok(ctx.workshop.lessonLink(id),id)
    sentences.add(text.replace('___',answer))
  }
  assert.equal(sentences.size,bank.size)
  assert.equal(ctx.taller.length,24)
  assert.equal(bank.get('0')[2],'llegue')
  assert.equal(bank.get('mid25-c0')[7],'enviases')
  assert.equal(new Set(ctx.gramaticaDatos.map(l=>l.id)).size,ctx.gramaticaDatos.length)
  for(const level of ['A1','A2','B1','B2','C1']){
    const lessons=ctx.gramaticaDatos.filter(l=>l.level===level)
    assert.ok(lessons.length>=20)
    for(const l of lessons){
      assert.ok(l.examples.length>=6&&l.logic&&l.form&&l.bridge,l.id)
      assert.ok(l.keys.every(k=>bank.has(k)),l.id)
    }
  }
})
