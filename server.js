const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const store=require('./lib/store'),auth=require('./lib/auth');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),UP=store.UPLOADS;
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};
function send(res,status,body,type='application/json; charset=utf-8'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)}
function json(res,status,obj){send(res,status,JSON.stringify(obj))}
async function body(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>25e6){throw new Error('Payload too large')}c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function static(res,root,url){let p=path.join(root,decodeURIComponent(url));if(!p.startsWith(root))return send(res,403,'Forbidden','text/plain');if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');if(!fs.existsSync(p))return send(res,404,'Not found','text/plain');send(res,200,fs.readFileSync(p),MIME[path.extname(p).toLowerCase()]||'application/octet-stream')}
const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://x');const p=u.pathname,m=req.method;
if(p.startsWith('/uploads/'))return static(res,UP,p.replace('/uploads/','/'));
if(!p.startsWith('/api/'))return static(res,PUB,p==='/'?'/index.html':p);
if(m==='OPTIONS')return send(res,204,'');
const db=store.read();
if(p==='/api/products'&&m==='GET')return json(res,200,db.products.filter(x=>x.active));
if(p.startsWith('/api/products/')&&m==='GET'){const id=+p.split('/')[3];const x=db.products.find(x=>x.id===id&&x.active);return x?json(res,200,x):json(res,404,{error:'not found'})}
if(p==='/api/categories'&&m==='GET')return json(res,200,db.categories);
if(p==='/api/banners'&&m==='GET')return json(res,200,db.banners.filter(x=>x.active).sort((a,b)=>a.order-b.order));
if(p==='/api/promo-cards'&&m==='GET')return json(res,200,db.promoCards.filter(x=>x.active));
if(p==='/api/orders'&&m==='POST'){const b=await body(req);if(!b.items?.length||!b.customer?.name||!b.customer?.phone)return json(res,400,{error:'Заполните данные заказа'});const o={id:db.orders.length?Math.max(...db.orders.map(x=>x.id))+1:1,createdAt:new Date().toISOString(),status:'new',items:b.items,total:b.total,customer:b.customer,comment:b.comment||''};db.orders.push(o);store.write(db);return json(res,201,o)}
if(p==='/api/admin/login'&&m==='POST'){const b=await body(req);const token=auth.login(b.email,b.password);return token?json(res,200,{token}):json(res,401,{error:'Неверный логин или пароль'})}
if(p==='/api/admin/me'&&m==='GET'){const u=auth.requireAdmin(req);return u?json(res,200,u):json(res,401,{error:'unauthorized'})}
if(p==='/api/admin/logout'&&m==='POST'){const t=(req.headers.authorization||'').replace('Bearer ','');auth.logout(t);return json(res,200,{ok:true})}
if(p.startsWith('/api/admin/')){const user=auth.requireAdmin(req);if(!user)return json(res,401,{error:'unauthorized'});
if(p==='/api/admin/products'&&m==='GET')return json(res,200,db.products);
if(p==='/api/admin/products'&&m==='POST'){const b=await body(req);const id=db.products.length?Math.max(...db.products.map(x=>x.id))+1:1;const img=store.saveImage(b.imageDataUrl,'product');const x={id,categoryId:+b.categoryId||1,name:b.name||'Новый товар',sku:b.sku||'',price:+b.price||0,oldPrice:b.oldPrice?+b.oldPrice:null,stock:+b.stock||0,weight:b.weight||'',color:b.color||'',volume:b.volume||'',pack:b.pack||'',short:b.short||'',description:b.description||'',image:img,images:[],specs:b.specs||[],active:b.active!==false};db.products.push(x);store.write(db);return json(res,201,x)}
if(/^\/api\/admin\/products\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const x=db.products.find(x=>x.id===id);if(!x)return json(res,404,{error:'not found'});Object.assign(x,{categoryId:+b.categoryId||x.categoryId,name:b.name??x.name,sku:b.sku??x.sku,price:b.price!==undefined?+b.price:x.price,oldPrice:b.oldPrice!==undefined?(b.oldPrice?+b.oldPrice:null):x.oldPrice,stock:b.stock!==undefined?+b.stock:x.stock,weight:b.weight??x.weight,color:b.color??x.color,volume:b.volume??x.volume,pack:b.pack??x.pack,short:b.short??x.short,description:b.description??x.description,specs:b.specs??x.specs,active:b.active??x.active});if(b.imageDataUrl){const i=store.saveImage(b.imageDataUrl,'product');if(i)x.image=i}store.write(db);return json(res,200,x)}
if(/^\/api\/admin\/products\/\d+$/.test(p)&&m==='DELETE'){const id=+p.split('/')[4];db.products=db.products.filter(x=>x.id!==id);store.write(db);return json(res,200,{ok:true})}
if(p==='/api/admin/categories'&&m==='GET')return json(res,200,db.categories);
if(p==='/api/admin/categories'&&m==='POST'){const b=await body(req);const id=db.categories.length?Math.max(...db.categories.map(x=>x.id))+1:1;const c={id,name:b.name||'Новая категория',slug:b.slug||('cat-'+id),icon:b.icon||'📦'};db.categories.push(c);store.write(db);return json(res,201,c)}
if(/^\/api\/admin\/categories\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const c=db.categories.find(x=>x.id===id);if(!c)return json(res,404,{error:'not found'});Object.assign(c,{name:b.name??c.name,icon:b.icon??c.icon});store.write(db);return json(res,200,c)}
if(/^\/api\/admin\/categories\/\d+$/.test(p)&&m==='DELETE'){const id=+p.split('/')[4];db.categories=db.categories.filter(x=>x.id!==id);store.write(db);return json(res,200,{ok:true})}
if(p==='/api/admin/banners'&&m==='GET')return json(res,200,db.banners);
if(p==='/api/admin/banners'&&m==='POST'){const b=await body(req);const id=db.banners.length?Math.max(...db.banners.map(x=>x.id))+1:1;const img=store.saveImage(b.imageDataUrl,'banner');const x={id,title:b.title||'',lead:b.lead||'',image:img,active:b.active!==false,order:+b.order||id};db.banners.push(x);store.write(db);return json(res,201,x)}
if(/^\/api\/admin\/banners\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const x=db.banners.find(x=>x.id===id);if(!x)return json(res,404,{error:'not found'});Object.assign(x,{title:b.title??x.title,lead:b.lead??x.lead,active:b.active??x.active,order:b.order!==undefined?+b.order:x.order});if(b.imageDataUrl){const i=store.saveImage(b.imageDataUrl,'banner');if(i)x.image=i}store.write(db);return json(res,200,x)}
if(/^\/api\/admin\/banners\/\d+$/.test(p)&&m==='DELETE'){const id=+p.split('/')[4];db.banners=db.banners.filter(x=>x.id!==id);store.write(db);return json(res,200,{ok:true})}
if(p==='/api/admin/promo-cards'&&m==='GET')return json(res,200,db.promoCards);
if(/^\/api\/admin\/promo-cards\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const x=db.promoCards.find(x=>x.id===id);if(!x)return json(res,404,{error:'not found'});Object.assign(x,{title:b.title??x.title,text:b.text??x.text,buttonText:b.buttonText??x.buttonText,buttonUrl:b.buttonUrl??x.buttonUrl,active:b.active??x.active});if(b.imageDataUrl){const i=store.saveImage(b.imageDataUrl,'promo');if(i)x.image=i}store.write(db);return json(res,200,x)}
if(p==='/api/admin/orders'&&m==='GET')return json(res,200,db.orders.slice().reverse());
if(/^\/api\/admin\/orders\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const o=db.orders.find(x=>x.id===id);if(!o)return json(res,404,{error:'not found'});if(b.status)o.status=b.status;store.write(db);return json(res,200,o)}
if(p==='/api/admin/change-password'&&m==='POST'){const b=await body(req);if(auth.hash(b.oldPassword)!==db.admin.passwordHash)return json(res,400,{error:'Неверный текущий пароль'});if(!b.newPassword||b.newPassword.length<8)return json(res,400,{error:'Пароль должен быть не короче 8 символов'});db.admin.passwordHash=auth.hash(b.newPassword);store.write(db);return json(res,200,{ok:true})}
return json(res,404,{error:'unknown admin route'})}
return json(res,404,{error:'not found'})}catch(e){console.error(e);return json(res,500,{error:e.message||'server error'})}});
server.listen(PORT,()=>console.log('BOYOU running on http://localhost:'+PORT));
