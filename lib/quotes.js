/* Заявки на коммерческое предложение (несколько товаров одной заявкой). Подключается из lib/auth.js.
   POST /api/quotes {items:[{id,qty}],company,comment} — нужен вход покупателя (заголовок X-Customer-Token) → {id}
   GET /api/admin/quotes, PUT /api/admin/quotes/:id {status,note}, DELETE /api/admin/quotes/:id — для админки.
   Уведомление в Telegram — теми же переменными TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID, что и для заказов. Заявки хранятся в db.quotes. */
const http=require('http'),https=require('https'),crypto=require('crypto');
const store=()=>require('./store');
const ADM=/^\/api\/admin\/quotes(?:\/(\d+))?$/;
const STAT=['new','processing','sent','done','cancelled'];
const str=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const nextId=a=>a.length?Math.max(...a.map(x=>x.id))+1:1;
const sha=t=>crypto.createHash('sha256').update(String(t)).digest('hex');
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>2e5)throw new Error('big');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function who(req){const t=String(req.headers['x-customer-token']||'').trim();if(!t)return null;const db=store().read(),s=(db.customerSessions||{})[sha(t)];if(!s)return null;return (db.customers||[]).find(c=>c.id===s.id)||null}
const hits=new Map();
function limited(k){const now=Date.now(),a=(hits.get(k)||[]).filter(t=>now-t<3600000);if(a.length>=10){hits.set(k,a);return true}a.push(now);hits.set(k,a);if(hits.size>3000)hits.clear();return false}
function unit(p,q){let u=+p.price||0;for(const t of (Array.isArray(p.tiers)?p.tiers:[])){if(q>=t.min)u=t.price}return u}
const TOKEN=()=>String(process.env.TELEGRAM_BOT_TOKEN||'').trim();
const CHATS=()=>String(process.env.TELEGRAM_CHAT_ID||'').split(/[,;\s]+/).filter(Boolean);
const SITE=()=>String(process.env.SITE_URL||'https://boyou.up.railway.app').replace(/\/+$/,'');
const h=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const rub=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
function post(chat,text){return new Promise(res=>{
  const body=JSON.stringify({chat_id:chat,text,parse_mode:'HTML',disable_web_page_preview:true});
  const r=https.request({hostname:'api.telegram.org',path:'/bot'+TOKEN()+'/sendMessage',method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)},timeout:10000},resp=>{let d='';resp.on('data',c=>d+=c);resp.on('end',()=>{if(resp.statusCode!==200)console.error('telegram:',resp.statusCode,d.slice(0,200));res(resp.statusCode===200)})});
  r.on('error',e=>{console.error('telegram:',e.message);res(false)});
  r.on('timeout',()=>r.destroy(new Error('timeout')));
  r.end(body)})}
function tg(text){if(!TOKEN()||!CHATS().length)return Promise.resolve(false);return Promise.all(CHATS().map(c=>post(c,text)))}
function fmt(q){
  const cu=q.customer||{};
  let when=q.createdAt;try{when=new Date(q.createdAt).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' (МСК)'}catch(e){}
  return '📝 <b>Новая заявка на КП №'+h(q.id)+'</b>\n'+h(when)+'\n\n'+(q.company?'🏢 '+h(q.company)+'\n':'')+'👤 '+h(cu.login||'—')+'\n📞 '+h(cu.phone||'—')+'\n✈️ '+h(cu.telegram||'—')+'\n✉️ '+h(cu.email||'—')+'\n\n'+q.items.map(i=>'• '+h(i.sku?i.sku+' · ':'')+h(i.name)+' — '+h(i.qty)+' × '+rub(i.price)).join('\n')+'\n\n💰 <b>Ориентировочно: '+rub(q.total)+'</b>'+(q.comment?'\n💬 '+h(q.comment):'')+'\n\n<a href="'+h(SITE())+'/admin.html">Открыть в админке</a>'}
async function create(req,res){
  const c=who(req);
  if(!c)return send(res,401,{error:'Для заявки на коммерческое предложение войдите или зарегистрируйтесь',auth:true});
  if(limited('c'+c.id))return send(res,429,{error:'Слишком много заявок. Попробуйте позже или позвоните нам.'});
  const b=await readBody(req),s=store(),db=s.read();
  const merged=new Map();
  for(const it of (Array.isArray(b.items)?b.items.slice(0,50):[])){
    const p=(db.products||[]).find(x=>x.id===+it.id&&x.active);if(!p)continue;
    const qty=Math.max(1,Math.min(100000,Math.floor(+it.qty||1)));
    merged.set(p.id,{p,qty:Math.min(100000,(merged.has(p.id)?merged.get(p.id).qty:0)+qty)})}
  const lines=[...merged.values()].map(({p,qty})=>({id:p.id,sku:p.sku||'',name:p.name,qty,price:unit(p,qty)}));
  if(!lines.length)return send(res,400,{error:'Выберите товары для заявки'});
  db.quotes=Array.isArray(db.quotes)?db.quotes:[];
  const q={id:nextId(db.quotes),createdAt:new Date().toISOString(),status:'new',items:lines,total:lines.reduce((t,i)=>t+i.qty*i.price,0),company:str(b.company,120),comment:str(b.comment,1500),customer:{login:c.login,email:c.email,phone:c.phone,telegram:c.telegram},customerId:c.id,note:'',history:[]};
  db.quotes.push(q);s.write(db);send(res,201,{id:q.id});
  setImmediate(()=>tg(fmt(q)).catch(()=>{}))}
async function admin(req,res,m){
  const auth=require('./auth');
  if(!auth.requireAdmin(req))return send(res,401,{error:'unauthorized'});
  const s=store(),db=s.read();db.quotes=Array.isArray(db.quotes)?db.quotes:[];
  if(req.method==='GET'&&!m[1])return send(res,200,db.quotes.slice().reverse());
  if(!m[1])return send(res,405,{error:'method'});
  const i=db.quotes.findIndex(x=>x.id===+m[1]);
  if(i<0)return send(res,404,{error:'not found'});
  if(req.method==='DELETE'){db.quotes.splice(i,1);s.write(db);return send(res,200,{ok:true})}
  if(req.method==='PUT'){
    const b=await readBody(req),q=db.quotes[i],st=str(b.status,20);
    if(st){if(!STAT.includes(st))return send(res,400,{error:'Недопустимый статус'});if(st!==q.status){q.status=st;q.history=(Array.isArray(q.history)?q.history:[]).concat({status:st,at:new Date().toISOString()}).slice(-50)}}
    if(b.note!==undefined)q.note=str(b.note,1000);
    s.write(db);return send(res,200,q)}
  send(res,405,{error:'method'})}
function run(req,res,fn,m){fn(req,res,m).catch(e=>{console.error('quotes:',e.message);if(!res.headersSent)send(res,400,{error:'Некорректный запрос'})})}
function route(req,res){
  let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  if(p==='/api/quotes'&&req.method==='POST'){run(req,res,create);return true}
  const m=ADM.exec(p);
  if(m&&(req.method==='GET'||req.method==='PUT'||req.method==='DELETE')){run(req,res,admin,m);return true}
  return false}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){try{if(route(req,res))return true}catch(e){console.error('quotes:',e.message)}}
  return oe.apply(this,arguments)};
