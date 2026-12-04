/* Доп. маршруты (подключается из lib/store.js до создания сервера, остальной server.js не затрагивает):
   заказы:     PUT /api/admin/orders/:id/delivery (статус, отправка, вручение), DELETE /api/admin/orders/:id
   клиенты:    GET/POST /api/admin/clients, POST /api/admin/clients/import (из заказов), PUT/DELETE /api/admin/clients/:id
   предзаказы:  POST /api/preorders (публичный, с сайта), GET /api/admin/preorders, PUT/DELETE /api/admin/preorders/:id */
const http=require('http');
const ORD=/^\/api\/admin\/orders\/(\d+)(\/delivery)?$/;
const CLI=/^\/api\/admin\/clients(?:\/(\d+|import))?$/;
const PRE=/^\/api\/preorders$/;
const APRE=/^\/api\/admin\/preorders(?:\/(\d+))?$/;
const STATUSES=['new','processing','shipped','pickup','done'];
const PSTAT=['new','processing','notified','done','cancelled'];
const FIELDS={name:120,phone:40,tg:80,company:120,region:120,city:120,address:300,note:1000};
const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function str(v,n){return typeof v==='string'?v.trim().slice(0,n):''}
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>1e6)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function normPhone(p){const d=String(p||'').replace(/\D/g,'');return d.length>=10?d.slice(-10):d}
function normTg(v){let s=String(v||'').trim().replace(/^https?:\/\/(t\.me|telegram\.me)\//i,'').replace(/^@/,'').replace(/[\/?#].*$/,'');if(/^[A-Za-z0-9_]{5,32}$/.test(s))return '@'+s;const d=String(v||'').replace(/\D/g,'');return d.length>=10&&d.length<=15?'+'+d:''}
function nextId(a){return a.length?Math.max(...a.map(x=>x.id))+1:1}
const TG_ERR='Укажите Telegram: @ник, ссылку t.me/ник или номер, к которому привязан Telegram';

async function orders(req,res,m){
  const isDelivery=!!m[2];
  if(!((req.method==='DELETE'&&!isDelivery)||(req.method==='PUT'&&isDelivery)))return false;
  const auth=require('./auth'),store=require('./store');
  const user=auth.requireAdmin(req);
  if(!user){send(res,401,{error:'unauthorized'});return true}
  const db=store.read(),id=+m[1];
  const idx=db.orders.findIndex(o=>o.id===id);
  if(idx<0){send(res,404,{error:'not found'});return true}
  if(req.method==='DELETE'){db.orders.splice(idx,1);store.write(db);send(res,200,{ok:true});return true}
  const o=db.orders[idx],b=await readBody(req);
  const st=str(b.status,20);
  if(st){
    if(!STATUSES.includes(st)){send(res,400,{error:'Недопустимый статус'});return true}
    if(o.status==='cancelled'){send(res,400,{error:'Отменённый заказ нельзя вернуть в работу: товар уже возвращён на склад'});return true}
  }
  const target=st||o.status;
  if(b.shipping&&typeof b.shipping==='object'){o.shipping={carrier:str(b.shipping.carrier,80),track:str(b.shipping.track,80),destination:str(b.shipping.destination,300),sentAt:str(b.shipping.sentAt,40)}}
  if(b.pickup&&typeof b.pickup==='object'){o.pickup={at:str(b.pickup.at,40),note:str(b.pickup.note,300)}}
  if(target==='shipped'&&!(o.shipping&&o.shipping.destination)){send(res,400,{error:'Укажите, куда отправлен заказ'});return true}
  if(target==='pickup'&&!(o.pickup&&o.pickup.at)){send(res,400,{error:'Укажите, когда клиент придёт за заказом'});return true}
  o.status=target;
  o.history=(Array.isArray(o.history)?o.history:[]).concat({status:target,at:new Date().toISOString(),by:user.email||''}).slice(-50);
  store.write(db);send(res,200,o);return true;
}

async function clients(req,res,m){
  const seg=m[1],meth=req.method;
  const ok=(meth==='GET'&&!seg)||(meth==='POST'&&(!seg||seg==='import'))||((meth==='PUT'||meth==='DELETE')&&/^\d+$/.test(seg||''));
  if(!ok)return false;
  const auth=require('./auth'),store=require('./store');
  if(!auth.requireAdmin(req)){send(res,401,{error:'unauthorized'});return true}
  const db=store.read();db.clients=Array.isArray(db.clients)?db.clients:[];
  if(meth==='GET'){send(res,200,db.clients);return true}
  if(meth==='POST'&&seg==='import'){
    const have=new Set(db.clients.map(c=>normPhone(c.phone)).filter(Boolean));let added=0;
    for(const o of (db.orders||[])){const cu=o.customer||{};const ph=normPhone(cu.phone);if(!ph||have.has(ph))continue;have.add(ph);
      db.clients.push({id:nextId(db.clients),name:str(cu.name,120),phone:str(cu.phone,40),tg:'',tgChatId:'',company:'',region:'',city:'',address:str(cu.address,300),note:'',createdAt:o.createdAt||new Date().toISOString(),source:'order'});added++}
    if(added)store.write(db);send(res,200,{added,total:db.clients.length});return true}
  if(meth==='POST'){
    const b=await readBody(req),c={};for(const k in FIELDS)c[k]=str(b[k],FIELDS[k]);
    if(!c.name&&!c.phone){send(res,400,{error:'Укажите имя или телефон'});return true}
    const ph=normPhone(c.phone);
    if(ph&&db.clients.some(x=>normPhone(x.phone)===ph)){send(res,400,{error:'Клиент с таким телефоном уже есть в базе'});return true}
    Object.assign(c,{id:nextId(db.clients),tgChatId:'',createdAt:new Date().toISOString(),source:'manual'});
    db.clients.push(c);store.write(db);send(res,201,c);return true}
  const id=+seg,idx=db.clients.findIndex(x=>x.id===id);
  if(idx<0){send(res,404,{error:'not found'});return true}
  if(meth==='DELETE'){db.clients.splice(idx,1);store.write(db);send(res,200,{ok:true});return true}
  const b=await readBody(req),cur=db.clients[idx];
  for(const k in FIELDS){if(b[k]!==undefined)cur[k]=str(b[k],FIELDS[k])}
  if(!cur.name&&!cur.phone){send(res,400,{error:'Укажите имя или телефон'});return true}
  const ph=normPhone(cur.phone);
  if(ph&&db.clients.some((x,i)=>i!==idx&&normPhone(x.phone)===ph)){send(res,400,{error:'Клиент с таким телефоном уже есть в базе'});return true}
  store.write(db);send(res,200,cur);return true;
}

const hits=new Map();
function limited(ip){const now=Date.now(),a=(hits.get(ip)||[]).filter(t=>now-t<600000);if(a.length>=5){hits.set(ip,a);return true}a.push(now);hits.set(ip,a);if(hits.size>2000)hits.clear();return false}
async function preorderPublic(req,res){
  if(req.method!=='POST')return false;
  const ip=String(req.headers['x-forwarded-for']||'').split(',')[0].trim()||(req.socket&&req.socket.remoteAddress)||'';
  if(limited(ip)){send(res,429,{error:'Слишком много заявок. Попробуйте позже или позвоните нам.'});return true}
  const b=await readBody(req);
  if(str(b.website,50)){send(res,201,{id:0});return true}
  const store=require('./store'),db=store.read();
  const pr=(db.products||[]).find(x=>x.id===+b.productId&&x.active);
  if(!pr){send(res,400,{error:'Товар больше недоступен'});return true}
  const cu=b.customer&&typeof b.customer==='object'?b.customer:{};
  const name=str(cu.name,120),phone=str(cu.phone,40),email=str(cu.email,120),address=str(cu.address,300),telegram=normTg(cu.telegram);
  if(name.length<2){send(res,400,{error:'Укажите ФИО'});return true}
  if(normPhone(phone).length<10){send(res,400,{error:'Укажите телефон полностью'});return true}
  if(!telegram){send(res,400,{error:TG_ERR});return true}
  if(address.length<5){send(res,400,{error:'Укажите адрес доставки'});return true}
  if(email&&!EMAIL.test(email)){send(res,400,{error:'Проверьте адрес почты'});return true}
  const qty=Math.max(1,Math.min(100000,Math.floor(+b.qty||1)));
  db.preorders=Array.isArray(db.preorders)?db.preorders:[];
  const o={id:nextId(db.preorders),createdAt:new Date().toISOString(),status:'new',productId:pr.id,productName:pr.name,sku:pr.sku||'',price:pr.price,qty,customer:{name,phone,telegram,email,address},comment:str(b.comment,1000),note:'',history:[]};
  db.preorders.push(o);store.write(db);send(res,201,{id:o.id});return true;
}
async function preordersAdmin(req,res,m){
  const seg=m[1],meth=req.method;
  const ok=(meth==='GET'&&!seg)||((meth==='PUT'||meth==='DELETE')&&!!seg);
  if(!ok)return false;
  const auth=require('./auth'),store=require('./store');
  const user=auth.requireAdmin(req);
  if(!user){send(res,401,{error:'unauthorized'});return true}
  const db=store.read();db.preorders=Array.isArray(db.preorders)?db.preorders:[];
  if(meth==='GET'){send(res,200,db.preorders.slice().reverse());return true}
  const id=+seg,idx=db.preorders.findIndex(x=>x.id===id);
  if(idx<0){send(res,404,{error:'not found'});return true}
  if(meth==='DELETE'){db.preorders.splice(idx,1);store.write(db);send(res,200,{ok:true});return true}
  const o=db.preorders[idx],b=await readBody(req),st=str(b.status,20);
  if(st){
    if(!PSTAT.includes(st)){send(res,400,{error:'Недопустимый статус'});return true}
    if(st!==o.status){o.status=st;o.history=(Array.isArray(o.history)?o.history:[]).concat({status:st,at:new Date().toISOString(),by:user.email||''}).slice(-50)}
  }
  if(b.note!==undefined)o.note=str(b.note,1000);
  if(b.comment!==undefined)o.comment=str(b.comment,1000);
  if(b.qty!==undefined){const q=Math.floor(+b.qty);if(!(q>=1&&q<=100000)){send(res,400,{error:'Количество от 1 до 100000'});return true}o.qty=q}
  if(b.customer&&typeof b.customer==='object'){
    const c=b.customer,cu=o.customer=o.customer||{};
    if(c.name!==undefined){const v=str(c.name,120);if(v.length<2){send(res,400,{error:'Укажите ФИО'});return true}cu.name=v}
    if(c.phone!==undefined){const v=str(c.phone,40);if(normPhone(v).length<10){send(res,400,{error:'Укажите телефон полностью'});return true}cu.phone=v}
    if(c.telegram!==undefined){const v=normTg(c.telegram);if(!v){send(res,400,{error:TG_ERR});return true}cu.telegram=v}
    if(c.address!==undefined){const v=str(c.address,300);if(v.length<5){send(res,400,{error:'Укажите адрес доставки'});return true}cu.address=v}
    if(c.email!==undefined){const v=str(c.email,120);if(v&&!EMAIL.test(v)){send(res,400,{error:'Проверьте адрес почты'});return true}cu.email=v}
  }
  store.write(db);send(res,200,o);return true;
}

async function handle(req,res){
  let p;try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  try{
    let m;
    if((m=ORD.exec(p)))return await orders(req,res,m);
    if((m=CLI.exec(p)))return await clients(req,res,m);
    if(PRE.test(p))return await preorderPublic(req,res);
    if((m=APRE.exec(p)))return await preordersAdmin(req,res,m);
    return false;
  }catch(e){console.error(e);send(res,500,{error:e.message||'server error'});return true}
}
const orig=http.createServer;
http.createServer=function(...args){
  const k=args.findIndex(a=>typeof a==='function');
  if(k>=0){const h=args[k];
    args[k]=function(req,res){
      const self=this;let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
      if((ORD.test(p)||CLI.test(p)||PRE.test(p)||APRE.test(p))&&['GET','POST','PUT','DELETE'].includes(req.method)){return handle(req,res).then(done=>{if(!done)return h.call(self,req,res)})}
      return h.apply(self,arguments);
    };
  }
  return orig.apply(this,args);
};
