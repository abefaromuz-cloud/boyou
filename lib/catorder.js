/* Порядок категорий: PUT /api/admin/categories/order  {ids:[…]} — переставляет db.categories (сайт отдаёт категории в этом порядке).
   Категории, не вошедшие в список, остаются в конце; лишние и повторы игнорируются. Подключается из lib/auth.js. */
const http=require('http');
const RE=/^\/api\/admin\/categories\/order$/;
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>1e6)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
async function handle(req,res){
  if(!require('./auth').requireAdmin(req)){send(res,401,{error:'unauthorized'});return}
  const store=require('./store'),db=store.read();
  const b=await readBody(req),ids=Array.isArray(b.ids)?b.ids.map(Number):[];
  const cur=Array.isArray(db.categories)?db.categories:[],byId=new Map(cur.map(c=>[c.id,c])),seen=new Set(),out=[];
  ids.forEach(id=>{const c=byId.get(id);if(c&&!seen.has(id)){seen.add(id);out.push(c)}});
  cur.forEach(c=>{if(!seen.has(c.id))out.push(c)});
  db.categories=out;store.write(db);
  send(res,200,{ok:true,ids:out.map(c=>c.id)})}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res&&req.method==='PUT'){
    let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
    if(RE.test(p)){handle(req,res).catch(e=>{console.error('catorder:',e.message);send(res,500,{error:'Ошибка сервера'})});return true}}
  return oe.apply(this,arguments)};
