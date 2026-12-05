/* Регистрация и вход покупателей. Подключается из lib/notify.js (который подключается из lib/auth.js).
   POST /api/register {login,password,email,phone,telegram} — все поля обязательны → {token,customer}
   POST /api/login    {login (логин или почта),password}     → {token,customer}
   POST /api/logout, GET /api/me — заголовок X-Customer-Token
   Заказ (POST /api/orders) и предзаказ (POST /api/preorders) принимаются только от вошедшего покупателя.
   Покупатели хранятся в db.customers, пароль — хеш scrypt с солью, сессии — в db.customerSessions (хранится хеш токена).
   Перехват идёт на уровне события 'request' сервера, поэтому работает раньше остальных обработчиков. */
const http=require('http'),crypto=require('crypto');
const store=()=>require('./store');
const LOGIN=/^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/,EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const normPhone=p=>{const d=String(p||'').replace(/\D/g,'');return d.length>=10?d.slice(-10):d};
function normTg(v){let s=String(v||'').trim().replace(/^https?:\/\/(t\.me|telegram\.me)\//i,'').replace(/^@/,'').replace(/[\/?#].*$/,'');if(/^[A-Za-z0-9_]{5,32}$/.test(s))return '@'+s;const d=String(v||'').replace(/\D/g,'');return d.length>=10&&d.length<=15?'+'+d:''}
const nextId=a=>a.length?Math.max(...a.map(x=>x.id))+1:1;
const maxId=a=>Array.isArray(a)&&a.length?Math.max(...a.map(x=>+x.id||0)):0;
const sha=t=>crypto.createHash('sha256').update(String(t)).digest('hex');
function hashPw(p){const salt=crypto.randomBytes(16).toString('hex');return salt+':'+crypto.scryptSync(String(p),salt,64).toString('hex')}
function checkPw(p,stored){const parts=String(stored||'').split(':');if(parts.length!==2)return false;const x=crypto.scryptSync(String(p),parts[0],64),y=Buffer.from(parts[1],'hex');return x.length===y.length&&crypto.timingSafeEqual(x,y)}
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>2e4)throw new Error('big');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
const hits=new Map();
function ip(req){return String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||(req.socket&&req.socket.remoteAddress)||''}
function limited(k){const now=Date.now(),a=(hits.get(k)||[]).filter(t=>now-t<600000);if(a.length>=20){hits.set(k,a);return true}a.push(now);hits.set(k,a);if(hits.size>3000)hits.clear();return false}
const pub=c=>({id:c.id,login:c.login,email:c.email,phone:c.phone,telegram:c.telegram});
function who(req){const t=String(req.headers['x-customer-token']||'').trim();if(!t)return null;const db=store().read(),s=(db.customerSessions||{})[sha(t)];if(!s)return null;return (db.customers||[]).find(c=>c.id===s.id)||null}
function newSession(db,id){
  const t=crypto.randomBytes(24).toString('hex'),now=Date.now();
  db.customerSessions=db.customerSessions||{};
  for(const k of Object.keys(db.customerSessions)){if(now-(db.customerSessions[k].at||0)>90*864e5)delete db.customerSessions[k]}
  db.customerSessions[sha(t)]={id,at:now};return t}
async function register(req,res){
  if(limited(ip(req)))return send(res,429,{error:'Слишком много попыток. Попробуйте позже.'});
  const b=await readBody(req);
  const login=str(b.login,32),password=String(b.password||''),email=str(b.email,120).toLowerCase(),phone=str(b.phone,40),tg=normTg(str(b.telegram,80));
  if(!LOGIN.test(login))return send(res,400,{error:'Логин: 3–32 символа, латиница, цифры, точка, дефис, подчёркивание'});
  if(password.length<8||password.length>100)return send(res,400,{error:'Пароль не короче 8 символов'});
  if(!EMAIL.test(email))return send(res,400,{error:'Проверьте адрес почты'});
  if(normPhone(phone).length<10)return send(res,400,{error:'Укажите телефон полностью'});
  if(!tg)return send(res,400,{error:'Укажите Telegram: @ник, ссылку t.me/ник или номер'});
  const s=store(),db=s.read();db.customers=Array.isArray(db.customers)?db.customers:[];
  if(db.customers.some(c=>c.login.toLowerCase()===login.toLowerCase()))return send(res,400,{error:'Этот логин уже занят'});
  if(db.customers.some(c=>c.email===email))return send(res,400,{error:'Эта почта уже зарегистрирована. Войдите.'});
  const c={id:nextId(db.customers),login,email,phone,telegram:tg,passHash:hashPw(password),createdAt:new Date().toISOString()};
  db.customers.push(c);
  db.clients=Array.isArray(db.clients)?db.clients:[];
  if(!db.clients.some(x=>normPhone(x.phone)===normPhone(phone))){db.clients.push({id:nextId(db.clients),name:login,phone,tg,tgChatId:'',company:'',region:'',city:'',address:'',note:'Email: '+email,createdAt:c.createdAt,source:'register'})}
  const t=newSession(db,c.id);s.write(db);send(res,201,{token:t,customer:pub(c)})}
async function login(req,res){
  if(limited(ip(req)))return send(res,429,{error:'Слишком много попыток. Попробуйте позже.'});
  const b=await readBody(req),id=str(b.login,120).toLowerCase(),pw=String(b.password||'');
  const s=store(),db=s.read(),c=(db.customers||[]).find(x=>x.login.toLowerCase()===id||x.email===id);
  if(!c||!checkPw(pw,c.passHash))return send(res,401,{error:'Неверный логин или пароль'});
  const t=newSession(db,c.id);s.write(db);send(res,200,{token:t,customer:pub(c)})}
function logout(req,res){
  const t=String(req.headers['x-customer-token']||'').trim();
  if(t){const s=store(),db=s.read();if(db.customerSessions&&db.customerSessions[sha(t)]){delete db.customerSessions[sha(t)];s.write(db)}}
  send(res,200,{ok:true})}
function me(req,res){const c=who(req);if(!c)return send(res,401,{error:'unauthorized'});send(res,200,pub(c))}
function attach(cid,lg,mo,mp){
  const s=store(),db=s.read();let ch=false;
  for(const o of (db.orders||[])){if(o.id>mo&&!o.customerId){o.customerId=cid;o.customerLogin=lg;ch=true}}
  for(const o of (db.preorders||[])){if(o.id>mp&&!o.customerId){o.customerId=cid;o.customerLogin=lg;ch=true}}
  if(ch)s.write(db)}
function run(req,res,fn){fn(req,res).catch(e=>{console.error('customers:',e.message);if(!res.headersSent)send(res,400,{error:'Некорректный запрос'})})}
function route(req,res){
  let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  const m=req.method;
  if(p==='/api/register'&&m==='POST'){run(req,res,register);return true}
  if(p==='/api/login'&&m==='POST'){run(req,res,login);return true}
  if(p==='/api/logout'&&m==='POST'){logout(req,res);return true}
  if(p==='/api/me'&&m==='GET'){me(req,res);return true}
  if(m==='POST'&&(p==='/api/orders'||p==='/api/preorders')){
    const c=who(req);
    if(!c){send(res,401,{error:'Для оформления заказа войдите или зарегистрируйтесь',auth:true});return true}
    const db=store().read(),mo=maxId(db.orders),mp=maxId(db.preorders);
    res.on('finish',()=>{if(res.statusCode===201)setImmediate(()=>{try{attach(c.id,c.login,mo,mp)}catch(e){console.error('customers:',e.message)}})});
    return false}
  return false}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){try{if(route(req,res))return true}catch(e){console.error('customers:',e.message)}}
  return oe.apply(this,arguments)};
