'use strict'
const build=require('../server'),path=require('node:path')
const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os')
const home=fs.mkdtempSync(path.join(os.tmpdir(),'ad-godot-'))
const app=build(':memory:')
app.listen(0,'127.0.0.1',()=>{
 const game=process.env.AD_PROJECT||path.resolve(__dirname,'../godot')
 const gd=spawn(process.env.GODOT||'godot',['--headless','--path',game,'-s',path.join(__dirname,'two_clients.gd'),'--',String(app.address().port)],
 {env:{...process.env,GODOT_SILENCE_ROOT_WARNING:'1',HOME:home,XDG_DATA_HOME:home,XDG_CACHE_HOME:home,XDG_CONFIG_HOME:home},timeout:120000})
 let output=''
 for(let s of [gd.stdout,gd.stderr])s.on('data',d=>{process.stdout.write(d);output+=d})
 gd.on('error',e=>console.error(e.message))
 gd.on('close',code=>{
  app.close()
  process.exitCode=code===0&&output.includes('GODOT chat')&&!output.includes('ERROR:')?0:1
  fs.rmSync(home,{recursive:true,force:true})
 })
})
