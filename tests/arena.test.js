'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {connect}=require('../arena')
const build=require('../server')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
function start(t){
 let time=1000
 const db=connect(':memory:',()=>time)
 t.after(()=>db.close())
 function player(name,role){
  const k=db.play('register',{name,role}).token
  return (act='state',data={})=>db.play(act,data,k)
 }
 return {a:player('Волк',0),b:player('Сова',1),c:player('Ворон',2),add:v=>time+=v,db}
}
test('Профили, авторизация и проверка входных данных',t=>{
 const {db,a}=start(t)
 assert.throws(()=>db.play('state',{},'wrong'),/Профиль/)
 assert.throws(()=>db.play('register',{name:'волк',role:1}),/занято/)
 assert.throws(()=>a('sell',{item:0,price:-2}),/число/)
 assert.throws(()=>a('sell',{item:0,price:0.1}),/число/)
 assert.equal(a().me.bag[0],3)
 assert(!a().me.key&&!a().token)
})
test('Связка, ограничение скорости и награда участникам',t=>{
 const {a,b,c,add}=start(t)
 const id=a('create',{name:'Заря'}).guild.id
 b('join',{id});c('join',{id})
 assert.throws(()=>b('hit',{stage:1,skill:true}),/заряда/)
 a('hit',{stage:1})
 assert.throws(()=>a('hit',{stage:1}),/восстанавливается/)
 assert.equal(b('hit',{stage:1}).guild.raid.hp,87)
 for(let i=0;i<5;i++){add(1600);(i%2?b:a)('hit',{stage:1})}
 assert.equal(a().guild.raid.stage,2)
 assert.equal(a().me.coins,105);assert.equal(b().me.coins,105);assert.equal(c().me.coins,75)
 assert.equal(a().me.bag[1],2);assert.equal(b().me.bag[2],2)
 add(5000);assert.throws(()=>a('hit',{stage:1}),/Стадия/)
})
test('Сильный удар, ковка и личная добыча',t=>{
 const {a,add}=start(t)
 a('create',{name:'Стражи'});a('forge')
 assert.throws(()=>a('forge'),/материалу/)
 for(let i=0;i<3;i++){a('hit',{stage:1});add(1600)}
 assert.equal(a('hit',{stage:1,skill:true}).guild.raid.hp,41)
 for(let i=0;i<3;i++){add(1600);a('hit',{stage:1})}
 assert.equal(a().me.coins,93)
})
test('Состав и чат гильдии, роспуск пустой гильдии',t=>{
 const {a,b,c}=start(t)
 const {id}=a('create',{name:'Отряд'}).guild
 b('join',{id});a('say',{text:'Север'})
 assert(b().events.some(e=>e.text.includes('Север')))
 assert(!c().events.some(e=>e.text.includes('Север')))
 b('leave');assert.equal(a().members.length,1)
 a('leave');assert.equal(c().guilds.length,0)
})
test('Резерв, возврат, продажа, чужой лот и недостаток средств',t=>{
 const {a,b}=start(t)
 const first=a('sell',{item:1,price:90}).lots[0].id
 assert.equal(a().me.bag[1],0)
 assert.throws(()=>b('buy',{id:first}),/Недостаточно/)
 assert.throws(()=>b('cancel',{id:first}),/чужой/)
 assert.throws(()=>a('buy',{id:first}),/ваш лот/)
 a('cancel',{id:first});assert.equal(a().me.bag[1],1)
 const id=a('sell',{item:1,price:10}).lots[0].id
 b('buy',{id})
 assert.equal(a().me.coins,85);assert.equal(b().me.coins,65)
 assert.throws(()=>b('buy',{id}),/закрыт/)
})
test('Состояние и активный лот сохраняются после перезапуска',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ash-test-')),file=path.join(dir,'check.sqlite')
 let db=connect(file)
 const k=db.play('register',{name:'Стриж',role:1}).token
 db.play('sell',{item:2,price:19},k);db.close()
 db=connect(file)
 assert.equal(db.play('state',{},k).lots[0].price,19)
 db.close();fs.rmSync(dir,{recursive:true})
})
test('Два HTTP-клиента одновременно покупают один лот',async t=>{
 const app=build(':memory:');await new Promise(r=>app.listen(0,'127.0.0.1',r));t.after(()=>app.close())
 const call=(op,data={},token='',more={})=>fetch('http://127.0.0.1:'+app.address().port+'/api/'+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...more},body:JSON.stringify(data)})
 assert.equal((await call('state')).status,401)
 assert.equal((await call('state',{},'',{Origin:'http://example.invalid'})).status,403)
 const [a,b,c]=await Promise.all(['Пепел','Лист','Туман'].map(async name=>(await (await call('register',{name,role:0})).json()).token))
 const id=(await (await call('sell',{item:1,price:16},a)).json()).lots[0].id
 const answers=await Promise.all([b,c].map(k=>call('buy',{id},k)))
 assert.deepEqual(answers.map(r=>r.status).sort(),[200,409])
 const ps=await Promise.all([a,b,c].map(async k=>(await (await call('state',{},k)).json()).me))
 assert.equal(ps[0].coins,91)
 assert.equal(ps.reduce((n,p)=>n+p.coins,0),225)
 assert.equal(ps.reduce((n,p)=>n+p.bag[1],0),3)
})
