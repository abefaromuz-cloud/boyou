/* Смена пароля администратора: POST /api/admin/password {currentPassword,newPassword}. Подключается из lib/auth.js.
   Проверяет текущий пароль (не больше 5 неудачных попыток за 15 минут с одного адреса), требует новый пароль от 8 до 128 символов,
   запрещает совпадение с текущим и очевидные пароли, сохраняет хеш с солью и завершает остальные сессии администратора (текущая остаётся). */
const http=require('http');
const store=()=>require('./store');
const WEAK=['boyou2025','boyou2024','boyou123','12345678','123456789','1234567890','password','password1','qwertyui','qwerty123','admin123','administrator'];
const fails=new Map();
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>1e4)throw new Error('big');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function ipOf(req){return String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||req.socket.remoteAddress||'?'}
function blocked(k){const now=Date.now(),a=(fails.get(k)||[]).filter(t=>now-t<900000);fails.set(k,a);if(fails.size>2000)fails.clear();return a.length>=5}
function fail(k){const a=fails.get(k)||[];a.push(Date.now());fails.set(k,a)}
async function change(req,res){
  const auth=require('./auth');
  if(!auth.requireAdmin(req))return send(res,401,{error:'unauthorized'});
  const k=ipOf(req);
  if(blocked(k))return send(res,429,{error:'Слишком много неверных попыток. Попробуйте через 15 минут.'});
  const b=await readBody(req),cur=String(b.currentPassword||''),nw=String(b.newPassword||'');
  const s=store(),db=s.read(),a=db.admin;
  if(!a||!auth.verify(a.passwordHash,cur)){fail(k);return send(res,400,{error:'Текущий пароль указан неверно'})}
  if(nw.length<8)return send(res,400,{error:'Новый пароль не короче 8 символов'});
  if(nw.length>128)return send(res,400,{error:'Пароль не длиннее 128 символов'});
  if(nw===cur)return send(res,400,{error:'Новый пароль совпадает с текущим'});
  if(WEAK.includes(nw.toLowerCase()))return send(res,400,{error:'Слишком простой пароль. Придумайте другой.'});
  a.passwordHash=auth.hashNew(nw);
  const t=String(req.headers.authorization||'').replace(/^Bearer\s+/,'');
  const keep=db.sessions&&db.sessions[t];
  db.sessions=keep?{[t]:keep}:{};
  s.write(db);fails.delete(k);
  send(res,200,{ok:true})}
function route(req,res){
  let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  if(p==='/api/admin/password'&&req.method==='POST'){change(req,res).catch(e=>{console.error('adminpass:',e.message);if(!res.headersSent)send(res,400,{error:'Некорректный запрос'})});return true}
  return false}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){try{if(route(req,res))return true}catch(e){console.error('adminpass:',e.message)}}
  return oe.apply(this,arguments)};
