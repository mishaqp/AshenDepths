'use strict'
const fs=require('node:fs'),path=require('node:path'),http=require('node:http')
const {connect,Rule}=require('./arena')
function build(dbfile){
 const arena=connect(dbfile)
 const pages={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],'/gate.svg':['gate.svg','image/svg+xml']}
 const server=http.createServer(async(req,res)=>{
  function send(code,obj,mime='application/json'){
   res.writeHead(code,{'Content-Type':mime+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"})
   res.end(Buffer.isBuffer(obj)?obj:JSON.stringify(obj))
  }
  try{
   const host=req.headers.host
   if(!['127.0.0.1:'+server.address().port,'localhost:'+server.address().port].includes(host)||(req.headers.origin&&req.headers.origin!=='http://'+host))return send(403,{error:'Только локальный доступ'})
   if(req.method==='GET'&&Object.hasOwn(pages,req.url)){
    const [name,mime]=pages[req.url]
    return send(200,fs.readFileSync(path.join(__dirname,'web',name)),mime)
   }
   if(req.method!=='POST'||!/^\/api\/[a-z]+$/.test(req.url))return send(404,{error:'Нет маршрута'})
   if(req.headers['content-type']?.split(';')[0]!=='application/json')return send(415,{error:'Нужен JSON'})
   let n=0,parts=[]
   for await(const buf of req){n+=buf.length;if(n>4096)return send(413,{error:'Слишком большой запрос'});parts.push(buf)}
   const body=JSON.parse(Buffer.concat(parts).toString())
   if(!body||typeof body!=='object'||Array.isArray(body))throw new Rule('Неверные данные')
   const auth=req.headers.authorization||''
   const token=auth.startsWith('Bearer ')?auth.slice(7):''
   send(200,arena.play(req.url.slice(5),body,token))
  } catch(e){
    if(e instanceof Rule)return send(e.message==='Профиль не найден'?401:409,{error:e.message})
    if(e instanceof SyntaxError)return send(400,{error:'Ошибка JSON'})
    console.error('Ошибка хранилища',e.code);send(500,{error:'Ошибка хранилища'})
  }
 })
 server.on('close',()=>arena.close())
 return server
}
if(require.main===module){
 process.umask(0o077)
 const port=Number(process.env.PORT||8096)
 if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('Проверьте порт')
 const dir=process.env.ASHEN_DATA||path.join(__dirname,'local-data')
 fs.mkdirSync(dir,{recursive:true})
 build(path.join(dir,'guilds.sqlite')).listen(port,'127.0.0.1',()=>console.log('Ashen Depths · http://127.0.0.1:'+port))
}
module.exports=build
