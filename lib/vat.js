/* Цена с НДС (только для показа на сайте). Подключается из lib/auth.js.
   1) PUT /api/admin/product-vat {id, priceVat} — сохраняет в товаре поле priceVat (пустое или 0 — поле удаляется).
      Публичный API товаров отдаёт priceVat автоматически. Заказы всегда считаются по обычной цене.
   2) В HTML-страницы сайта перед </body> добавляется /vat-ui.js (показ «с НДС»), в admin.html — /admin-vat.js (поле в карточке товара). */
const http=require('http');
const RE=/^\/api\/admin\/product-vat$/;
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>1e5)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
async function handle(req,res){
  if(!require('./auth').requireAdmin(req)){send(res,401,{error:'unauthorized'});return}
  const store=require('./store'),db=store.read();
  const b=await readBody(req),id=Math.floor(Number(b.id));
  const x=(db.products||[]).find(p=>p.id===id);
  if(!x){send(res,404,{error:'Товар не найден'});return}
  const v=Number(String(b.priceVat==null?'':b.priceVat).replace(/\s/g,'').replace(',','.'));
  if(Number.isFinite(v)&&v>0&&v<1e9)x.priceVat=Math.round(v*100)/100;else delete x.priceVat;
  store.write(db);send(res,200,{ok:true,priceVat:x.priceVat||null})}
function wrapHtml(res,admin){
  const end=res.end,tag=admin?'<script src="/admin-vat.js"></script>':'<script src="/vat-ui.js"></script>';
  res.end=function(chunk,enc,cb){
    res.end=end;
    try{
      if(res.statusCode===200&&chunk!=null&&!res.headersSent&&/text\/html/.test(String(res.getHeader('content-type')||''))){
        let h=Buffer.isBuffer(chunk)?chunk.toString('utf8'):String(chunk);
        if(h.indexOf(tag)<0){
          h=/<\/body>/i.test(h)?h.replace(/<\/body>/i,()=>tag+'</body>'):h+tag;
          chunk=Buffer.from(h,'utf8');res.setHeader('Content-Length',chunk.length)}}
    }catch(e){console.error('vat:',e.message)}
    return end.call(res,chunk,enc,cb)}}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){
    let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
    if(req.method==='PUT'&&RE.test(p)){handle(req,res).catch(e=>{console.error('vat:',e.message);send(res,500,{error:'Ошибка сервера'})});return true}
    if(req.method==='GET'&&(p==='/'||/\.html$/i.test(p)))wrapHtml(res,p==='/admin.html')}
  return oe.apply(this,arguments)};
