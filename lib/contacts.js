/* Кнопки связи: круглые кнопки «позвонить / WhatsApp / Telegram / MAX» в правом нижнем углу сайта.
   Публично: GET /api/contact-buttons. Админка: GET/PUT /api/admin/contact-buttons (хранится в db.contactButtons).
   Подключается из lib/store.js, server.js не затрагивает. */
const http=require('http');
const PUB=/^\/api\/contact-buttons$/,ADM=/^\/api\/admin\/contact-buttons$/;
const DEF={phone:'',whatsapp:'',telegram:'',max:'',showPhone:true,showWhatsapp:true,showTelegram:true,showMax:true};
function str(v,n){return typeof v==='string'?v.trim().slice(0,n):''}
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>1e6)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function ru(d){if(d.length===11&&d[0]==='8')d='7'+d.slice(1);if(d.length===10)d='7'+d;return d}
function phoneHref(v){const d=ru(String(v||'').replace(/\D/g,''));return d.length>=11&&d.length<=15?'tel:+'+d:''}
function waHref(v){v=String(v||'').trim();
  if(/^https?:\/\//i.test(v)){try{const h=new URL(v).hostname.replace(/^www\./,'');return /^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com)$/i.test(h)?v:''}catch(e){return ''}}
  const d=ru(v.replace(/\D/g,''));return d.length>=11&&d.length<=15?'https://wa.me/'+d:''}
function tgHref(v){let s=String(v||'').trim();
  const m=/^https?:\/\/(?:www\.)?(?:t\.me|telegram\.me)\/([^?#]+)/i.exec(s);
  if(m)return /^[A-Za-z0-9_+\/]{2,100}$/.test(m[1])?'https://t.me/'+m[1]:'';
  s=s.replace(/^@/,'');if(/^[A-Za-z0-9_]{5,32}$/.test(s))return 'https://t.me/'+s;
  const d=ru(s.replace(/\D/g,''));return d.length>=11&&d.length<=15?'https://t.me/+'+d:''}
function maxHref(v){v=String(v||'').trim();
  if(/^(web\.)?max\.ru\//i.test(v))v='https://'+v;
  if(!/^https?:\/\//i.test(v))return '';
  try{const h=new URL(v).hostname.replace(/^www\./,'').toLowerCase();return h==='max.ru'||h==='web.max.ru'?v:''}catch(e){return ''}}
function config(db){return Object.assign({},DEF,db.contactButtons||{})}
function links(c){return{phone:phoneHref(c.phone),whatsapp:waHref(c.whatsapp),telegram:tgHref(c.telegram),max:maxHref(c.max)}}
async function handle(req,res,p){
  const store=require('./store');
  if(PUB.test(p)){if(req.method!=='GET')return false;const c=config(store.read()),l=links(c);
    send(res,200,{phone:c.showPhone===false?null:l.phone,whatsapp:c.showWhatsapp===false?null:l.whatsapp,telegram:c.showTelegram===false?null:l.telegram,max:c.showMax===false?null:l.max});return true}
  const auth=require('./auth');
  if(!auth.requireAdmin(req)){send(res,401,{error:'unauthorized'});return true}
  const db=store.read();
  if(req.method==='GET'){const c=config(db);send(res,200,{config:c,links:links(c)});return true}
  if(req.method==='PUT'){const b=await readBody(req);
    const c={phone:str(b.phone,80),whatsapp:str(b.whatsapp,200),telegram:str(b.telegram,200),max:str(b.max,200),showPhone:b.showPhone!==false,showWhatsapp:b.showWhatsapp!==false,showTelegram:b.showTelegram!==false,showMax:b.showMax!==false};
    if(c.phone&&!phoneHref(c.phone)){send(res,400,{error:'Проверьте номер телефона'});return true}
    if(c.whatsapp&&!waHref(c.whatsapp)){send(res,400,{error:'Проверьте WhatsApp: нужен номер телефона или ссылка wa.me/…'});return true}
    if(c.telegram&&!tgHref(c.telegram)){send(res,400,{error:'Проверьте Telegram: нужен @ник, ссылка t.me/… или номер'});return true}
    if(c.max&&!maxHref(c.max)){send(res,400,{error:'Проверьте MAX: нужна ссылка вида https://max.ru/… (по номеру телефона ссылку MAX сделать нельзя)'});return true}
    db.contactButtons=c;store.write(db);send(res,200,{config:c,links:links(c)});return true}
  return false}
const orig=http.createServer;
http.createServer=function(...args){
  const k=args.findIndex(a=>typeof a==='function');
  if(k>=0){const h=args[k];
    args[k]=function(req,res){
      const self=this;let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
      if((PUB.test(p)&&req.method==='GET')||(ADM.test(p)&&(req.method==='GET'||req.method==='PUT'))){
        return handle(req,res,p).then(done=>{if(!done)return h.call(self,req,res)}).catch(e=>{console.error(e);send(res,500,{error:e.message||'server error'})})}
      return h.apply(self,arguments);
    };
  }
  return orig.apply(this,args);
};
