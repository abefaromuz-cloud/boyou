/* Два языка (русский / китайский): серверная часть. Подключается из lib/store.js.
   1) во все HTML-страницы добавляет /i18n.js; 2) при cookie lang=zh подставляет китайские тексты в публичный API;
   3) /api/admin/i18n хранит переводы в db.i18n. */
const http=require('http');
const ADM=/^\/api\/admin\/i18n$/;
const PUBAPI=/^\/api\/(products(\/\d+)?|categories|banners|promo-cards)$/;
const KINDS={products:['name','short','description','specs','color','volume','weight','pack'],categories:['name'],banners:['kicker','title','lead','ctas'],promoCards:['title','text','buttonText']};
const LONG={description:6000,specs:4000,lead:1500,text:1500,ctas:600};
const SCRIPT='<script src=/i18n.js></script><script src=/i18n-ui.js></script><script src=/docs-ui.js></script><script src=/auth-ui.js></script><script src=/fab-fix.js></script>';
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>2e6)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
const specsText=a=>(Array.isArray(a)?a:[]).map(r=>r[0]+' | '+r[1]).join('\n');
function parseSpecs(t){return String(t||'').split('\n').map(l=>l.trim()).filter(Boolean).map(l=>{const i=l.indexOf('|');return i<0?null:[l.slice(0,i).trim(),l.slice(i+1).trim()]}).filter(r=>r&&r[0]&&r[1])}
function cookieLang(req){const m=/(?:^|;\s*)lang=(zh|ru)/.exec(req.headers.cookie||'');return m?m[1]:'ru'}
function intercept(res,type,fn){
  const ow=res.write,oe=res.end,owh=res.writeHead;let hd=null;const chunks=[];
  const add=(c,enc)=>{if(c!=null&&c!==''&&typeof c!=='function')chunks.push(Buffer.isBuffer(c)?c:Buffer.from(c,typeof enc==='string'?enc:'utf8'))};
  res.writeHead=function(code,a,b){const h=typeof a==='string'?b:a;hd={code,msg:typeof a==='string'?a:undefined,h};return res};
  res.write=function(c,enc,cb){add(c,enc);const f=typeof enc==='function'?enc:cb;if(typeof f==='function')process.nextTick(f);return true};
  res.end=function(c,enc,cb){
    if(typeof c==='function'){cb=c;c=null}else if(typeof enc==='function'){cb=enc;enc=undefined}
    add(c,enc);res.write=ow;res.end=oe;res.writeHead=owh;
    let body=Buffer.concat(chunks);const code=hd?hd.code:res.statusCode;
    if(hd&&hd.h){if(Array.isArray(hd.h)){for(let i=0;i+1<hd.h.length;i+=2)res.setHeader(hd.h[i],hd.h[i+1])}else{for(const k of Object.keys(hd.h))res.setHeader(k,hd.h[k])}}
    const ct=String(res.getHeader('content-type')||'');
    if(code===200&&ct.indexOf(type)>=0){try{const out=fn(body.toString('utf8'));if(typeof out==='string')body=Buffer.from(out,'utf8')}catch(e){console.error('i18n:',e.message)}}
    if(code!==204&&code!==304){res.removeHeader('Transfer-Encoding');res.setHeader('Content-Length',body.length)}
    res.statusCode=code;if(hd&&hd.msg)res.statusMessage=hd.msg;
    return oe.call(res,body,cb);
  };
}
function applyTo(item,t,kind){
  if(!t)return item;const o=Object.assign({},item);
  for(const k of KINDS[kind]){const v=t[k];if(!v)continue;
    if(k==='specs'){const s=parseSpecs(v);if(s.length)o.specs=s}
    else if(k==='ctas'){const L=String(v).split('\n').map(x=>x.trim());if(Array.isArray(o.ctas))o.ctas=o.ctas.map((c,i)=>L[i]?Object.assign({},c,{label:L[i]}):c)}
    else o[k]=v}
  return o}
function transform(path,text){
  let kind=null;
  if(/^\/api\/products(\/\d+)?$/.test(path))kind='products';else if(path==='/api/categories')kind='categories';else if(path==='/api/banners')kind='banners';else if(path==='/api/promo-cards')kind='promoCards';
  if(!kind)return null;
  const db=require('./store').read();const map=(db.i18n&&db.i18n[kind])||{};
  if(!Object.keys(map).length)return null;
  const data=JSON.parse(text);const one=x=>x&&typeof x==='object'?applyTo(x,map[String(x.id)],kind):x;
  return JSON.stringify(Array.isArray(data)?data.map(one):one(data))}
function srcLists(db){
  const A=x=>Array.isArray(x)?x:[];
  return{
    products:A(db.products).map(p=>({id:p.id,sku:p.sku||'',name:p.name||'',short:p.short||'',description:p.description||'',color:p.color||'',volume:p.volume||'',weight:p.weight||'',pack:p.pack||'',specs:specsText(p.specs)})),
    categories:A(db.categories).map(c=>({id:c.id,name:c.name||''})),
    banners:A(db.banners).map(b=>({id:b.id,title:b.title||'',kicker:b.kicker||'',lead:b.lead||'',ctas:A(b.ctas).map(c=>(c&&c.label)||'').join('\n')})),
    promoCards:A(db.promoCards).map(c=>({id:c.id,title:c.title||'',text:c.text||'',buttonText:c.buttonText||''}))}}
async function handle(req,res){
  const store=require('./store'),auth=require('./auth');
  if(!auth.requireAdmin(req)){send(res,401,{error:'unauthorized'});return true}
  const db=store.read();
  if(req.method==='GET'){send(res,200,{tr:db.i18n||{},src:srcLists(db)});return true}
  if(req.method==='PUT'){
    const b=await readBody(req);const kind=String(b.kind||''),idn=Math.floor(Number(b.id));
    if(!KINDS[kind]||!(idn>0)){send(res,400,{error:'Неверные данные'});return true}
    const clean={};for(const k of KINDS[kind]){const v=b.data&&typeof b.data[k]==='string'?b.data[k].trim().slice(0,LONG[k]||300):'';if(v)clean[k]=v}
    db.i18n=db.i18n||{};db.i18n[kind]=db.i18n[kind]||{};
    if(Object.keys(clean).length)db.i18n[kind][String(idn)]=clean;else delete db.i18n[kind][String(idn)];
    store.write(db);send(res,200,{ok:true,data:clean});return true}
  return false}
if(!http.__i18nPatched){
  http.__i18nPatched=true;
  const orig=http.createServer;
  http.createServer=function(...args){
    const k=args.findIndex(a=>typeof a==='function');
    if(k>=0){const h=args[k];
      args[k]=function(req,res){
        const self=this;let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
        if(ADM.test(p)&&(req.method==='GET'||req.method==='PUT')){
          return handle(req,res).then(done=>{if(!done)return h.call(self,req,res)}).catch(e=>{console.error(e);send(res,500,{error:e.message||'server error'})})}
        if(req.method==='GET'){
          if(p==='/'||/\.html$/i.test(p)){
            delete req.headers['if-none-match'];delete req.headers['if-modified-since'];
            intercept(res,'text/html',html=>{if(html.indexOf('/i18n.js')>=0)return html;return /<meta charset="utf-8">/i.test(html)?html.replace(/<meta charset="utf-8">/i,m=>m+SCRIPT):html.replace(/<head>/i,m=>m+SCRIPT)})}
          else if(PUBAPI.test(p)){
            res.setHeader('Vary','Cookie');
            if(cookieLang(req)==='zh'&&!req.headers.authorization&&!/\/admin/i.test(req.headers.referer||''))intercept(res,'json',text=>transform(p,text))}}
        return h.apply(self,arguments)};}
    return orig.apply(this,args)}}
