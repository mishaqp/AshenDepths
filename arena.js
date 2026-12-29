'use strict'
const { DatabaseSync } = require('node:sqlite')
const { createHash, randomBytes } = require('node:crypto')
const digest = s => createHash('sha256').update(s).digest('hex')
const ROLES = ['Страж','Следопыт','Чародей']
const GOODS = ['Янтарь','Лунный шёлк','Жар-руда']
const BOSSES = ['Зольный страж','Ловец теней','Владыка горна']
class Rule extends Error { }
function need(value,message) {if(!value) throw new Rule(message)}
function number(n,lo=1,hi=1000000) {
  need(Number.isSafeInteger(n)&&n>=lo&&n<=hi,'Проверьте число')
  return n
}
function name(s) {
  need(typeof s==='string','Укажите имя')
  s=s.normalize('NFC').trim().replace(/ +/g,' ')
  need(/^[а-яёa-z0-9][а-яёa-z0-9 _-]{1,17}$/iu.test(s),'Имя от 2 до 18 букв или цифр')
  return s
}
const at = (a,id) => a.find(v=>v.id===id)
const health = n=>120+24*(n-1)
function spawn(stage=1) {
  return {stage,boss:BOSSES[(stage-1)%BOSSES.length],hp:health(stage),max:health(stage),damage:{},last:0,stamp:0,ready:0}
}
function connect(file,clock=Date.now) {
  const db=new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS world(id INTEGER PRIMARY KEY, body TEXT NOT NULL)')
  const load=db.prepare('SELECT body FROM world WHERE id=1')
  const save=db.prepare('INSERT OR REPLACE INTO world VALUES (1,?)')
  function play(action,body={},token='') {
    const now=clock()
    db.exec('BEGIN IMMEDIATE')
    try {
      const row=load.get()
      const w=row?JSON.parse(row.body):{players:[],guilds:[],lots:[],next:1,events:[]}
      const event=(text,guild=0)=>{
        w.events.unshift({text,guild,time:now})
        w.events.length=Math.min(100,w.events.length)
      }
      let fresh
      if(action==='register'){
        const nick=name(body.name),role=number(body.role,0,2)
        need(w.players.length<128,'Сервер заполнен')
        need(!w.players.some(p=>p.name.toLowerCase()===nick.toLowerCase()),'Имя уже занято')
        fresh=token=randomBytes(32).toString('hex')
        const bag=[1,1,1];bag[role]+=2
        w.players.push({id:w.next++,key:digest(token),name:nick,role,bag,coins:75,power:0,guild:0,cd:0,charge:0,wins:0})
      }
      const p=w.players.find(x=>x.key===digest(token))
      need(p,'Профиль не найден')
      let g=at(w.guilds,p.guild),message=''
      switch(action){
        case 'state': case 'register':break
        case 'create': {
          need(!g,'Сначала покиньте гильдию')
          const title=name(body.name)
          need(!w.guilds.some(v=>v.name.toLowerCase()===title.toLowerCase()),'Такое название уже занято')
          g={id:w.next++,name:title,raid:spawn()}
          w.guilds.push(g);p.guild=g.id
          event(p.name+' основал гильдию «'+title+'»',g.id)
          break
        }
        case 'join': {
          need(!g,'Вы уже в гильдии')
          g=at(w.guilds,number(body.id))
          need(g,'Гильдия уже распущена')
          need(w.players.filter(x=>x.guild===g.id).length<8,'В отряде нет мест')
          p.guild=g.id;event(p.name+' вступил в отряд',g.id);break
        }
        case 'leave': {
          need(g,'Нет гильдии')
          p.guild=0
          event(p.name+' покинул отряд',g.id)
          if(!w.players.some(x=>x.guild===g.id)) w.guilds.splice(w.guilds.indexOf(g),1)
          g=null; break
        }
        case 'say':{
          need(g,'Вступите в гильдию')
          need(typeof body.text==='string' && body.text.trim() && body.text.length<=120,'Сообщение от 1 до 120 символов')
          event(p.name+'  ·  '+body.text.replace(/[\u0000-\u001f]/g,' ').trim(),g.id); break
        }
        case 'hit': {
          need(g,'Вступите в гильдию')
          const b=g.raid
          need(now>=b.ready,'Следующий противник ещё в пути')
          need(body.stage===b.stage,'Стадия рейда изменилась')
          need(now>=p.cd,'Удар восстанавливается')
          const chain=b.last!==0&&b.last!==p.id&&now-b.stamp<=6000
          const special=body.skill===true
          need(!special||p.charge>=3,'Накопите три заряда')
          const base=[14,11,9][p.role]+2*p.power
          const dmg=Math.min(b.hp,(special?base+[15,23,35][p.role]:base)+(chain?8:0))
          p.charge=special?0:Math.min(p.charge+1,3)
          p.cd=now+[1500,1000,1200][p.role]
          b.hp-=dmg;b.last=p.id;b.stamp=now
          b.damage[p.id]=(b.damage[p.id]||0)+dmg
          message=(special?'Сильный удар':'Удар')+' −'+dmg+(chain?' · связка +8':'')
          event(p.name+'  ·  '+message,g.id)
          if(b.hp===0){
            const team=w.players.filter(x=>x.guild===g.id&&b.damage[x.id]>0)
            const prize=team.length>1?30:18
            for(const x of team){x.coins+=prize;x.bag[(x.role+b.stage)%3]++;x.wins++;x.charge=0}
            message=b.boss+' повержен! +'+prize+' монет и материал каждому участнику'
            event(message,g.id); g.raid=spawn(b.stage+1);g.raid.ready=now+3500
          }
          break
        }
        case 'forge':{
          need(p.bag.every(x=>x>=1),'Нужно по одному материалу каждого вида')
          p.bag=p.bag.map(x=>x-1);p.power++;message='Оружие усилено · +2 к урону';break
        }
        case 'sell':{
          const item=number(body.item,0,2),price=number(body.price,1,999)
          need(p.bag[item]>0,'Нет материала в сумке')
          need(w.lots.filter(l=>l.owner===p.id).length<10,'Максимум 10 лотов')
          p.bag[item]--;w.lots.unshift({id:w.next++,owner:p.id,seller:p.name,item,price})
          message='Лот выставлен';break
        }
        case 'buy':case 'cancel':{
          const lot=at(w.lots,number(body.id))
          need(lot,'Лот уже закрыт')
          if(action==='buy'){
            need(lot.owner!==p.id,'Это ваш лот')
            need(p.coins>=lot.price,'Недостаточно монет')
            const seller=at(w.players,lot.owner)
            p.coins-=lot.price;seller.coins+=lot.price
            event(p.name+' купил «'+GOODS[lot.item]+'» у '+seller.name+' за '+lot.price)
            message='Покупка в сумке'
          } else {
            need(lot.owner===p.id,'Это чужой лот');message='Материал возвращён'
          }
          p.bag[lot.item]++; w.lots.splice(w.lots.indexOf(lot),1);break
        }
        default:throw new Rule('Нет такой команды')
      }
      const {key,...me}=p
      const members=g?w.players.filter(x=>x.guild===g.id).map(x=>({id:x.id,name:x.name,role:x.role,damage:g.raid.damage[x.id]||0})):[]
      const answer={now,me,roles:ROLES,goods:GOODS,guild:g||null,members,message,
        guilds:w.guilds.map(v=>({id:v.id,name:v.name,count:w.players.filter(x=>x.guild===v.id).length,stage:v.raid.stage})),
        lots:w.lots,events:w.events.filter(e=>!e.guild||e.guild===p.guild).slice(0,20)}
      if(fresh) answer.token=fresh
      if(action!=='state')save.run(JSON.stringify(w))
      db.exec('COMMIT')
      return answer
    } catch(e){db.exec('ROLLBACK');throw e}
  }
  return {play,close:()=>db.close()}
}
module.exports={connect,Rule}
