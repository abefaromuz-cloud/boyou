/* Редактируемые блоки главной страницы. Подключается из lib/auth.js.
   GET /api/home — публичные настройки ({order,blocks}); GET/PUT /api/admin/home — для админки.
   Хранятся в db.home. Стандартные тексты лежат в public/home-defaults.js: если блок не сохранён, показывается стандартный. */
const http=require('http');
const store=()=>require('./store');
const IDS=['perks','head','about','uses','b2b','steps'],MOV=['about','uses','b2b','steps'];
const KEY=/^[a-z]{2,12}$/;
const cleanUrl=u=>/^(\/(?!\/)|https?:\/\/|tel:|mailto:|#)/i.test(u)?u:'';
function lang(o){const r={};if(o&&typeof o==='object'&&!Array.isArray(o)){for(const k of Object.keys(o).slice(0,20)){if(!KEY.test(k))continue;let v=typeof o[k]==='string'?o[k].replace(/\r/g,'').trim().slice(0,3000):'';if(k==='url')v=cleanUrl(v);r[k]=v}}return r}
function clean(b){
  const order=[];
  for(const id of (Array.isArray(b.order)?b.order:[]).concat(MOV)){if(MOV.includes(id)&&!order.includes(id))order.push(id)}
  const blocks={},src=b.blocks&&typeof b.blocks==='object'?b.blocks:{};
  for(const id of IDS){const s=src[id];if(s&&typeof s==='object')blocks[id]={visible:s.visible!==false,ru:lang(s.ru),zh:lang(s.zh)}}
  return{order,blocks}}
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>3e5)throw new Error('big');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
async function admin(req,res){
  const auth=require('./auth');
  if(!auth.requireAdmin(req))return send(res,401,{error:'unauthorized'});
  const s=store(),db=s.read();
  if(req.method==='GET')return send(res,200,db.home||{order:MOV,blocks:{}});
  const b=await readBody(req);db.home=clean(b);s.write(db);send(res,200,db.home)}
function route(req,res){
  let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  if(p==='/api/home'&&req.method==='GET'){const db=store().read();send(res,200,db.home||{order:MOV,blocks:{}});return true}
  if(p==='/api/admin/home'&&(req.method==='GET'||req.method==='PUT')){admin(req,res).catch(e=>{console.error('home:',e.message);if(!res.headersSent)send(res,400,{error:'Некорректный запрос'})});return true}
  return false}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){try{if(route(req,res))return true}catch(e){console.error('home:',e.message)}}
  return oe.apply(this,arguments)};
