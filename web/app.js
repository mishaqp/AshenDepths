'use strict'
const $=q=>document.querySelector(q), screenEl=$('#screen')
const store='ashendepths.local.v1',roles=['Страж','Следопыт','Чародей']
let slots=JSON.parse(localStorage.getItem(store)||'[]'), key=sessionStorage.getItem(store)||'', tab=0, role=1, snap, price=15, item=0, busy=false, signature='', offset=0, delay, online=false
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const symbol=i=>'<svg class="badge" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="'+[
'M20 3L34 9V21L30 29L20 37L10 29L6 21V9ZM20 4V36M8 13L20 19L33 13M14 11L20 8L26 11',
'M4 5L35 36M6 17L4 5L16 7M7 32Q28 29 32 7Q15 9 7 32ZM11 12L19 19M23 27L23 34L31 36L29 29L36 31L34 23L27 23',
'M20 3L23 16L36 20L23 23L20 37L16 23L3 20L16 16ZM11 11L8 7M29 11L32 7M11 29L8 33M29 29L32 33'
][i]+'"/></svg>'
function toast(s){clearTimeout(delay);$('#toast').textContent=s;$('#toast').hidden=false;delay=setTimeout(()=>$('#toast').hidden=true,2400)}
function gate(tag,title){return '<div class="gate"><div class="kicker">'+escapeHTML(tag)+'</div><h1>'+escapeHTML(title)+'</h1></div>'}
function button(label,act,id='',cls='thin'){return '<button type="button" class="'+cls+'" data-act="'+act+'" data-id="'+id+'">'+label+'</button>'}
function login(){
 slots=JSON.parse(localStorage.getItem(store)||'[]')
 $('#switch').hidden=true
 screenEl.innerHTML=gate('Совместный рейд','Зал гильдий')+'<section><p class="center">Соберите отряд и одолейте стража глубин.</p>'+
 (slots.length?'<div class="list">'+slots.map((p,i)=>button(escapeHTML(p.name)+' · '+roles[p.role]+'　→','login',i,'wide')).join('')+'</div><h3>Ещё один герой</h3>':'')+
 '<form id="register"><label>Имя героя<input id="name" name="name" placeholder="Например, Ива" minlength="2" maxlength="18" required autocomplete="off"></label><label>Класс героя</label><div class="picks">'+
 roles.map((r,i)=>button(symbol(i)+r+'<small>'+['14 урона','Быстрый удар','Сильная магия'][i]+'</small>','role',i,'pick'+(role===i?' selected':''))).join('')+
 '</div><button class="primary wide">Создать героя</button></form><p class="center note">Профили доступны в этом браузере. Для игры вдвоём можно создать второго героя и переключаться между ними.</p></section>'
}
function log(){
 return '<h3>Летопись</h3>'+(snap.events.length?snap.events.slice(0,12).map(e=>'<div class="event"><time>'+new Date(e.time).toLocaleTimeString('ru',{hour:'2-digit',minute:'2-digit'})+'</time>'+escapeHTML(e.text)+'</div>').join(''):'<p>Здесь появятся события мира.</p>')
}
function noGuild(){
 return gate('Гильдии','Соберите отряд')+'<section><p class="center">До восьми героев. Один босс и общая летопись.</p>'+
 '<form id="create" class="panel"><label>Название гильдии<input name="name" placeholder="Хранители углей" maxlength="18" minlength="2" required></label><button class="wide primary">Основать гильдию</button></form>'+
 '<h3>Открытые отряды</h3>'+(snap.guilds.map(g=>'<div class="row"><span>'+escapeHTML(g.name)+'<br><small>'+g.count+'/8 героев · Глубина '+g.stage+'</small></span>'+button('Вступить','join',g.id)+'</div>').join('')||'<p>Пока нет гильдий. Создайте первую.</p>')+'</section>'
}
function members(){
 return snap.members.map(m=>'<div class="row"><span>'+escapeHTML(m.name)+' <small> · '+roles[m.role]+'</small></span><strong>'+m.damage+' урона</strong></div>').join('')
}
function raid(){
 const b=snap.guild.raid,p=snap.me
 return gate('Глубина '+b.stage+' · '+snap.guild.name,b.boss)+
 '<section><div class="row"><span class="red">Здоровье</span><strong>'+b.hp+' / '+b.max+'</strong></div>'+
 '<div class="hp"><i style="width:'+100*b.hp/b.max+'%"></i></div><div class="flex"><button id="hit" class="primary" data-act="hit">Удар</button><button id="special" data-act="skill">Разряд · '+p.charge+'/3</button></div>'+
 '<p class="center note" id="combo">Атакуйте по очереди с интервалом до 6 сек. для +8 к урону.</p>'+
 '<div class="panel"><h3>Участники рейда</h3>'+members()+'<p class="note">Каждому бойцу за победу достанется материал и 18 монет. Если урон нанесли хотя бы двое, каждый получит 30 монет и материал.</p></div>'+log()+'</section>'
}
function guild(){
 return '<section><h2>'+escapeHTML(snap.guild.name)+'</h2><p>'+snap.members.length+' / 8 героев · Глубина '+snap.guild.raid.stage+'</p>'+members()+
 '<form id="say" class="panel"><label>Сообщение гильдии<input name="text" placeholder="Кто идёт в рейд?" maxlength="120" required></label><button class="wide">Отправить</button></form>'+log()+
 '<button id="leave" data-act="leave" class="danger wide">Покинуть гильдию</button></section>'
}
function shop(){
 const p=snap.me
 return '<section><h2>Сумка героя</h2><p>Победы · '+p.wins+'　 Усиление оружия · +'+(p.power*2)+'</p><div class="panel">'+
 snap.goods.map((s,i)=>'<div class="row"><span>'+s+'</span><b class="gold">× '+p.bag[i]+'</b></div>').join('')+
 '<p>По одному материалу каждого вида за +2 к урону навсегда.</p>'+button('Усилить оружие','forge','','wide')+'</div>'+
 '<form id="sell"><h3>Выставить на торги</h3><label>Одна единица материала<select name="item">'+snap.goods.map((g,i)=>'<option value="'+i+'" '+(item===i?'selected':'')+'>'+g+'</option>').join('')+'</select></label>'+
 '<label>Цена в монетах</label><div class="flex"><input type="number" id="price" name="price" required min="1" max="999" value="'+price+'"><button class="primary">Выставить</button></div></form>'+
 '<h3>Торги</h3>'+(snap.lots.map(l=>'<div class="row"><span>'+snap.goods[l.item]+'<br><small>'+escapeHTML(l.seller)+'</small></span>'+button((l.owner===p.id?'Снять':'Купить')+' · '+l.price,l.owner===p.id?'cancel':'buy',l.id)+'</div>').join('')||'<p>Открытых лотов нет.</p>')+log()+'</section>'
}
function render(){
 if(!snap)return login()
 $('#switch').hidden=false
 const p=snap.me
 screenEl.innerHTML='<div class="stats"><span><i class="dot"></i><b>'+escapeHTML(p.name)+'</b> <small>'+roles[p.role]+'</small></span><strong class="gold">◈ '+p.coins+'</strong></div><nav>'+
 ['Рейд','Гильдия','Рынок'].map((l,i)=>button(l,'tab',i,tab===i?'on':'')).join('')+'</nav>'+
 (tab===2?shop():!snap.guild?noGuild():tab===0?raid():guild())
 tick()
}
function tick(){
 if(!$('#hit')||!snap?.guild)return
 const b=snap.guild.raid,p=snap.me,t=Date.now()+offset,left=Math.max(p.cd,b.ready)-t
 $('#hit').disabled=busy||left>0
 $('#hit').textContent=left>0?(b.ready>t?'Отдых · ':'Удар · ')+(left/1000).toFixed(1)+' с':'Удар'
 $('#special').disabled=busy||left>0||p.charge<3
 $('#combo').textContent=b.last&&b.last!==p.id&&t-b.stamp<=6000?'Связка! Ударьте сейчас для +8 к урону.':'Ударьте за 6 сек. после союзника для +8 к урону.'
}
function switchProfile(){if(busy)return;key='';sessionStorage.removeItem(store);signature='';snap=null;tab=0;login();window.scrollTo(0,0)}
async function call(action,data={},silent=false){
 if(busy)return
 busy=true;tick()
 try{
  const c=new AbortController(),timer=setTimeout(()=>c.abort(),4500)
  const res=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},body:JSON.stringify(data),signal:c.signal})
  clearTimeout(timer)
  const state=await res.json()
  if(res.status===401){busy=false;slots=slots.filter(x=>x.key!==key);localStorage.setItem(store,JSON.stringify(slots));switchProfile()}
  if(!res.ok){toast(state.error);return}
  if(state.token){
   key=state.token;delete state.token
   slots=JSON.parse(localStorage.getItem(store)||'[]')
   slots.push({key,name:state.me.name,role:state.me.role});localStorage.setItem(store,JSON.stringify(slots))
  }
  sessionStorage.setItem(store,key)
  offset=state.now-Date.now()
  const next=JSON.stringify({...state,now:0,message:''})
  const typing=document.activeElement?.matches('input,select')
  if(!(silent&&typing)){
   snap=state
   if(!silent||signature!==next||!online)render()
   signature=next
  }
  online=true
  if(state.message)toast(state.message)
 } catch(e){if(!silent||online)toast('Нет связи с локальным сервером');online=false}
 finally{busy=false;tick()}
}
$('#switch').onclick=switchProfile
screenEl.onclick=e=>{
 const b=e.target.closest('button[data-act]')
 if(!b)return
 const a=b.dataset.act,id=Number(b.dataset.id)
 if(a==='role'){role=id;document.querySelectorAll('.pick').forEach((el,i)=>el.classList.toggle('selected',role===i));return}
 if(busy)return
 if(a==='login'){key=slots[id].key;return call('state')}
 if(a==='tab'){tab=id;render();return}
 if(a==='leave'&&!confirm('Покинуть гильдию? Пустая гильдия будет распущена.'))return
 if(a==='hit'||a==='skill')return call('hit',{stage:snap.guild.raid.stage,skill:a==='skill'})
 call(a,{id})
}
screenEl.onsubmit=e=>{
 e.preventDefault()
 const form=e.target,data=Object.fromEntries(new FormData(form))
 if(form.id==='register')data.role=role
 if(form.id==='sell'){price=data.price=Number(data.price);item=data.item=Number(data.item)}
 call(form.id,data)
}
setInterval(tick,120)
setInterval(()=>{if(key&&!busy&&!document.hidden)call('state',{},true)},1300)
if(key)call('state');else login()
