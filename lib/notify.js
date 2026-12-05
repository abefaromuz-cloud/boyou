/* Уведомления в Telegram о новых заказах и предзаказах. Подключается из lib/auth.js.
   Настройка — переменные окружения на Railway (Variables):
     TELEGRAM_BOT_TOKEN — токен бота от @BotFather
     TELEGRAM_CHAT_ID   — id чата или группы (несколько — через запятую)
     SITE_URL           — (необязательно) адрес сайта для ссылки на админку
   Если переменные не заданы, ничего не происходит, сайт работает как раньше. Токен в коде и в базе не хранится.
   Перехват идёт на уровне события 'request' сервера, поэтому срабатывает и для предзаказов (их принимает lib/extra.js). */
const http=require('http'),https=require('https');
const TOKEN=()=>String(process.env.TELEGRAM_BOT_TOKEN||'').trim();
const CHATS=()=>String(process.env.TELEGRAM_CHAT_ID||'').split(/[,;\s]+/).filter(Boolean);
const SITE=()=>String(process.env.SITE_URL||'https://boyou.up.railway.app').replace(/\/+$/,'');
const h=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const rub=n=>Number(n||0).toLocaleString('ru-RU')+' ₽';
function when(iso){try{return new Date(iso).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' (МСК)'}catch(e){return String(iso||'')}}
function post(chat,text){return new Promise(res=>{
  const body=JSON.stringify({chat_id:chat,text,parse_mode:'HTML',disable_web_page_preview:true});
  const r=https.request({hostname:'api.telegram.org',path:'/bot'+TOKEN()+'/sendMessage',method:'POST',headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)},timeout:10000},resp=>{let d='';resp.on('data',c=>d+=c);resp.on('end',()=>{if(resp.statusCode!==200)console.error('telegram:',resp.statusCode,d.slice(0,200));res(resp.statusCode===200)})});
  r.on('error',e=>{console.error('telegram:',e.message);res(false)});
  r.on('timeout',()=>r.destroy(new Error('timeout')));
  r.end(body)})}
function send(text){if(!TOKEN()||!CHATS().length)return Promise.resolve(false);return Promise.all(CHATS().map(c=>post(c,text)))}
function acc(o){return o.customerLogin?'\n🔑 Аккаунт: '+h(o.customerLogin):''}
function fmtOrder(o){
  const cu=o.customer||{},items=Array.isArray(o.items)?o.items:[];
  return '🛒 <b>Новый заказ №'+h(o.id)+'</b>\n'+h(when(o.createdAt))+'\n\n👤 '+h(cu.name||'—')+'\n📞 '+h(cu.phone||'—')+'\n📍 '+h(cu.address||'—')+acc(o)+'\n\n'+items.map(i=>'• '+h(i.sku?i.sku+' · ':'')+h(i.name)+' — '+h(i.qty)+' × '+rub(i.price)).join('\n')+'\n\n💰 <b>Итого: '+rub(o.total)+'</b>'+(o.comment?'\n💬 '+h(o.comment):'')+'\n\n<a href="'+h(SITE())+'/admin.html">Открыть в админке</a>'}
function fmtPre(o){
  const cu=o.customer||{};
  return '⏳ <b>Новый предзаказ №'+h(o.id)+'</b>\n'+h(when(o.createdAt))+'\n\n📦 '+h(o.sku?o.sku+' · ':'')+h(o.productName)+' — '+h(o.qty)+' × '+rub(o.price)+'\n\n👤 '+h(cu.name||'—')+'\n📞 '+h(cu.phone||'—')+'\n✈️ '+h(cu.telegram||'—')+(cu.email?'\n✉️ '+h(cu.email):'')+'\n📍 '+h(cu.address||'—')+acc(o)+(o.comment?'\n💬 '+h(o.comment):'')+'\n\n<a href="'+h(SITE())+'/admin.html">Открыть в админке</a>'}
const last={orders:0,pre:0};
const maxId=a=>Array.isArray(a)&&a.length?Math.max(...a.map(x=>+x.id||0)):0;
try{const db=require('./store').read();last.orders=maxId(db.orders);last.pre=maxId(db.preorders)}catch(e){}
async function check(){
  const db=require('./store').read();
  const no=(db.orders||[]).filter(o=>o.id>last.orders).sort((a,b)=>a.id-b.id),np=(db.preorders||[]).filter(o=>o.id>last.pre).sort((a,b)=>a.id-b.id);
  last.orders=Math.max(last.orders,maxId(db.orders));last.pre=Math.max(last.pre,maxId(db.preorders));
  if(!TOKEN()||!CHATS().length)return;
  for(const o of no)await send(fmtOrder(o));
  for(const o of np)await send(fmtPre(o))}
if(TOKEN()&&CHATS().length){setTimeout(()=>{send('✅ Уведомления о заказах BOYOU подключены. Сюда будут приходить новые заказы и предзаказы с сайта.').catch(()=>{})},3000)}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res&&req.method==='POST'){
    let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
    if(p==='/api/orders'||p==='/api/preorders')res.on('finish',()=>{if(res.statusCode===201)setTimeout(()=>check().catch(e=>console.error('notify:',e.message)),300)})}
  return oe.apply(this,arguments)};
/* Регистрация и вход покупателей (см. lib/customers.js) */
try{require('./customers')}catch(e){console.error('customers.js:',e.message)}
