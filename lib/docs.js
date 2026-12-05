/* PDF-документы товаров (паспорт безопасности, техкарта, сертификаты). Подключается из lib/auth.js.
   POST   /api/admin/product-docs/:productId          {title,data:'data:application/pdf;base64,...'} — загрузить
   PUT    /api/admin/product-docs/:productId/:docId  {title} — переименовать
   DELETE /api/admin/product-docs/:productId/:docId  — удалить
   GET    /docs/doc-....pdf — публичная ссылка на файл.
   Список документов хранится в product.docs и приходит в /api/products. Файлы лежат в data/uploads/docs. */
const http=require('http'),fs=require('fs'),path=require('path');
const ADM=/^\/api\/admin\/product-docs\/(\d+)(?:\/(\d+))?$/;
const PUB=/^\/docs\/(doc-[a-z0-9-]+\.pdf)$/;
const MAX=15*1024*1024,MAXN=10;
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>25e6)throw new Error('Файл слишком большой');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function dir(){const d=path.join(require('./store').UPLOADS,'docs');fs.mkdirSync(d,{recursive:true});return d}
function title(t,fb){const s=String(t||'').replace(/\.pdf$/i,'').trim().slice(0,120);return s||fb}
function nextId(a){return a.length?Math.max(...a.map(x=>x.id))+1:1}
function pubFile(res,name){
  const f=path.join(dir(),name);
  if(!fs.existsSync(f)){res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Not found');return}
  const b=fs.readFileSync(f);
  res.writeHead(200,{'Content-Type':'application/pdf','Content-Length':b.length,'Content-Disposition':'inline; filename="document.pdf"','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'});res.end(b)}
async function admin(req,res,m){
  const meth=req.method,hasDoc=!!m[2];
  if(!((meth==='POST'&&!hasDoc)||((meth==='PUT'||meth==='DELETE')&&hasDoc)))return false;
  const store=require('./store'),auth=require('./auth');
  if(!auth.requireAdmin(req)){send(res,401,{error:'unauthorized'});return true}
  const db=store.read(),pr=(db.products||[]).find(x=>x.id===+m[1]);
  if(!pr){send(res,404,{error:'Товар не найден'});return true}
  pr.docs=Array.isArray(pr.docs)?pr.docs:[];
  if(meth==='POST'){
    const b=await readBody(req);
    const mm=/^data:[^,]*;base64,([\s\S]+)$/.exec(String(b.data||''));
    if(!mm){send(res,400,{error:'Загрузите файл в формате PDF'});return true}
    if(pr.docs.length>=MAXN){send(res,400,{error:'Максимум '+MAXN+' документов на товар. Удалите лишний.'});return true}
    const buf=Buffer.from(mm[1],'base64');
    if(buf.length<8||buf.slice(0,5).toString('latin1')!=='%PDF-'){send(res,400,{error:'Файл не похож на PDF'});return true}
    if(buf.length>MAX){send(res,400,{error:'Файл больше 15 МБ'});return true}
    const file='doc-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.pdf';
    fs.writeFileSync(path.join(dir(),file),buf);
    const d={id:nextId(pr.docs),title:title(b.title,'Документ '+(pr.docs.length+1)),file:'/docs/'+file,size:buf.length,at:new Date().toISOString()};
    pr.docs.push(d);store.write(db);send(res,201,d);return true}
  const i=pr.docs.findIndex(x=>x.id===+m[2]);
  if(i<0){send(res,404,{error:'Документ не найден'});return true}
  if(meth==='PUT'){const b=await readBody(req);pr.docs[i].title=title(b.title,pr.docs[i].title);store.write(db);send(res,200,pr.docs[i]);return true}
  const d=pr.docs.splice(i,1)[0];store.write(db);
  const fn=path.basename(String(d.file||''));
  if(PUB.test('/docs/'+fn)&&!db.products.some(x=>(x.docs||[]).some(y=>y.file===d.file))){try{fs.unlinkSync(path.join(dir(),fn))}catch(e){}}
  send(res,200,{ok:true});return true}
const orig=http.createServer;
http.createServer=function(...args){
  const k=args.findIndex(a=>typeof a==='function');
  if(k>=0){const h=args[k];
    args[k]=function(req,res){
      const self=this;let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
      let m;
      if(req.method==='GET'&&(m=PUB.exec(p))){try{return pubFile(res,m[1])}catch(e){console.error('docs:',e.message);res.statusCode=500;return res.end('error')}}
      if((m=ADM.exec(p))&&(req.method==='POST'||req.method==='PUT'||req.method==='DELETE')){
        return admin(req,res,m).then(done=>{if(!done)return h.call(self,req,res)}).catch(e=>{console.error('docs:',e.message);send(res,500,{error:e.message||'server error'})})}
      return h.apply(self,arguments)};}
  return orig.apply(this,args)};
