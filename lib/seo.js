/* SEO: robots.txt, sitemap.xml и теги страниц с сервера. Подключается из lib/auth.js.
   GET /robots.txt, GET /sitemap.xml — публичные (собираются из товаров, категорий и страниц при каждом запросе).
   GET /api/admin/sitemap (скачивание файла) и GET /api/admin/seo (статистика) — для админки.
   Теги (title, description, canonical, Open Graph, JSON-LD, robots) подставляются в HTML товаров, каталога, категорий и страниц на сервере.
   Адрес сайта берётся из переменной SITE_URL, а если её нет — из заголовков запроса (при смене домена всё перестроится само). */
const http=require('http');
const store=()=>require('./store');
const A=x=>Array.isArray(x)?x:[];
const h=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const clip=(s,n)=>{s=String(s||'').replace(/\s+/g,' ').trim();return s.length<=n?s:s.slice(0,n-1).replace(/\s+\S*$/,'')+'…'};
function base(req){
  const env=String(process.env.SITE_URL||'').trim().replace(/\/+$/,'');if(env)return env;
  const proto=String(req.headers['x-forwarded-proto']||'https').split(',')[0].trim()||'https';
  const host=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim();
  return proto+'://'+host}
const NOINDEX={'/cart.html':'noindex,follow','/checkout.html':'noindex,follow','/favorites.html':'noindex,follow','/compare.html':'noindex,follow','/admin.html':'noindex,nofollow'};
const BUILTIN={
  about:{title:'О нас — Boyou Sealant (БОЮ АВТОГЕРМЕТИК) | BOYOU',desc:'Zhengzhou Boyou Sealant Co., Ltd. — производитель полиуретановых клеев и герметиков из Чжэнчжоу, Китай. BOYOU — официальный представитель в России.'},
  delivery:{title:'Доставка — BOYOU',desc:'Доставка заказов BOYOU по России службой доставки или самовывоз.'},
  partners:{title:'Партнёрам — BOYOU',desc:'Особые условия для автосервисов, служб доставки и оптовых клиентов официального представителя BOYOU в России.'},
  contacts:{title:'Контакты — BOYOU',desc:'Контакты официального представителя BOYOU в России.'}};
function pageInfo(db,slug){
  const saved=A(db.pages).find(x=>x&&x.slug===slug),d=BUILTIN[slug];
  if(!saved&&!d)return null;if(saved&&saved.published===false)return null;
  return{title:(saved&&saved.seoTitle)||(d&&d.title)||((saved&&saved.title)||slug)+' — BOYOU',desc:(saved&&saved.seoDescription)||(d&&d.desc)||''}}
function pageSlugs(db){const s=Object.keys(BUILTIN);A(db.pages).forEach(x=>{if(x&&x.slug&&!s.includes(x.slug)&&/^[a-z0-9][a-z0-9-]{1,39}$/.test(x.slug))s.push(x.slug)});return s.filter(x=>pageInfo(db,x))}
function urls(db,B){
  const prods=A(db.products).filter(p=>p&&p.active),cat=new Set(prods.map(p=>p.categoryId));
  const list=[{loc:B+'/',pr:'1.0',t:'home'},{loc:B+'/catalog.html',pr:'0.9',t:'catalog'}];
  A(db.categories).forEach(c=>{if(cat.has(c.id))list.push({loc:B+'/catalog.html?category='+c.id,pr:'0.8',t:'category'})});
  prods.forEach(p=>list.push({loc:B+'/product.html?id='+p.id,pr:'0.7',t:'product'}));
  pageSlugs(db).forEach(s=>list.push({loc:B+'/page-'+s+'.html',pr:'0.5',t:'page'}));
  return list}
function sitemapXml(list){return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+list.map(u=>'<url><loc>'+h(u.loc)+'</loc><priority>'+u.pr+'</priority></url>').join('\n')+'\n</urlset>\n'}
function robotsTxt(B){return 'User-agent: *\nAllow: /\nDisallow: /admin.html\nDisallow: /cart.html\nDisallow: /checkout.html\nDisallow: /favorites.html\nDisallow: /compare.html\n\nSitemap: '+B+'/sitemap.xml\n'}
function metaFor(p,q,db,B){
  if(NOINDEX[p])return{robots:NOINDEX[p]};
  if(p==='/'||p==='/index.html')return{canonical:B+'/',og:{type:'website',url:B+'/'},ld:[{'@context':'https://schema.org','@type':'Organization',name:'BOYOU',url:B+'/'},{'@context':'https://schema.org','@type':'WebSite',name:'BOYOU',url:B+'/'}]};
  if(p==='/catalog.html'){
    const cid=Math.floor(+q.get('category'))||0,c=cid&&A(db.categories).find(x=>x.id===cid);
    const search=q.get('q')!==null&&q.get('q')!=='';
    let m;
    if(c){const u=B+'/catalog.html?category='+c.id;m={title:c.name+' — купить в России | BOYOU',desc:'Каталог BOYOU: '+String(c.name).toLowerCase()+'. Официальный представитель в России, доставка по РФ, актуальные цены и остатки.',canonical:u,og:{type:'website',url:u}}}
    else{const u=B+'/catalog.html';m={title:'Каталог товаров: клеи для автостёкол, праймеры, плёнки | BOYOU',desc:'Каталог BOYOU: полиуретановые клеи-герметики для автостёкол, праймеры, наборы для вклейки, тонировочные плёнки. Доставка по России.',canonical:u,og:{type:'website',url:u}}}
    if(search){m.robots='noindex,follow';m.canonical=B+'/catalog.html'}
    return m}
  if(p==='/product.html'){
    const id=Math.floor(+q.get('id'))||0,pr=A(db.products).find(x=>x&&x.id===id&&x.active);
    if(!pr)return{robots:'noindex,follow'};
    const u=B+'/product.html?id='+pr.id,price=Number(pr.price)||0,inStock=(Number(pr.stock)||0)>0;
    const lead=clip(pr.short||pr.description||'',110).replace(/[.\s]+$/,'');
    const desc=clip((lead?lead+'. ':'')+'Цена '+price.toLocaleString('ru-RU')+' ₽, '+(inStock?'в наличии':'под заказ')+'. Официальный представитель BOYOU, доставка по России.',180);
    const imgs=(A(pr.images).length?A(pr.images):(pr.image?[pr.image]:[])).map(s=>String(s||'')).filter(Boolean).map(s=>s.charAt(0)==='/'?B+s:s);
    const title=String(pr.name||'Товар')+' | BOYOU';
    const ld={'@context':'https://schema.org','@type':'Product',name:pr.name,sku:pr.sku||undefined,brand:{'@type':'Brand',name:'BOYOU'},image:imgs.length?imgs:undefined,description:clip(pr.short||pr.description||pr.name,300),offers:{'@type':'Offer',priceCurrency:'RUB',price:price,availability:inStock?'https://schema.org/InStock':'https://schema.org/OutOfStock',url:u}};
    return{title,desc,canonical:u,og:{type:'product',url:u,image:imgs[0]},ld:[ld],dropClientLd:true}}
  const mp=/^\/page-([a-z0-9-]+)\.html$/.exec(p);
  if(mp){const info=pageInfo(db,mp[1]);if(!info)return{robots:'noindex,follow'};const u=B+'/page-'+mp[1]+'.html';return{title:info.title,desc:info.desc,canonical:u,og:{type:'website',url:u}}}
  return null}
const LD_CLIENT=/try\{const ld=document\.createElement\('script'\);[\s\S]*?document\.head\.appendChild\(ld\)\}catch\(e\)\{\}/;
function inject(html,m){
  if(m.title)html=html.replace(/<title>[\s\S]*?<\/title>/i,()=>'<title>'+h(m.title)+'</title>');
  if(m.desc)html=html.replace(/<meta\s+name="description"[^>]*>/i,'');
  let add='';
  if(m.desc)add+='<meta name="description" id="metaDesc" content="'+h(m.desc)+'">';
  if(m.robots)add+='<meta name="robots" content="'+m.robots+'">';
  if(m.canonical)add+='<link rel="canonical" href="'+h(m.canonical)+'">';
  if(m.og){const t=m.title||(/<title>([\s\S]*?)<\/title>/i.exec(html)||[])[1]||'BOYOU';
    add+='<meta property="og:site_name" content="BOYOU"><meta property="og:locale" content="ru_RU"><meta property="og:type" content="'+h(m.og.type||'website')+'"><meta property="og:title" content="'+h(t)+'">'+(m.desc?'<meta property="og:description" content="'+h(m.desc)+'">':'')+(m.og.url?'<meta property="og:url" content="'+h(m.og.url)+'">':'')+(m.og.image?'<meta property="og:image" content="'+h(m.og.image)+'">':'')}
  A(m.ld).forEach(o=>{add+='<script type="application/ld+json">'+JSON.stringify(o).replace(/</g,'\\u003c')+'</script>'});
  html=html.replace(/<\/head>/i,()=>add+'</head>');
  if(m.dropClientLd)html=html.replace(LD_CLIENT,'');
  return html}
function wrapHtml(req,res,p,q,B){
  const end=res.end;
  res.end=function(chunk,enc,cb){
    res.end=end;
    try{
      if(res.statusCode===200&&chunk!=null&&!res.headersSent&&String(res.getHeader('content-type')||'').indexOf('text/html')>=0){
        const m=metaFor(p,q,store().read(),B);
        if(m){const html=inject(Buffer.isBuffer(chunk)?chunk.toString('utf8'):String(chunk),m);chunk=Buffer.from(html,'utf8');res.setHeader('Content-Length',chunk.length)}}
    }catch(e){console.error('seo:',e.message)}
    return end.call(res,chunk,enc,cb)}}
function sendText(res,code,type,body,extra){res.writeHead(code,Object.assign({'Content-Type':type,'Cache-Control':'no-cache'},extra||{}));res.end(body)}
function route(req,res){
  if(req.method!=='GET')return false;
  let u;try{u=new URL(req.url,'http://x')}catch(e){return false}
  const p=u.pathname,B=base(req);
  if(p==='/robots.txt'){sendText(res,200,'text/plain; charset=utf-8',robotsTxt(B));return true}
  if(p==='/sitemap.xml'){sendText(res,200,'application/xml; charset=utf-8',sitemapXml(urls(store().read(),B)));return true}
  if(p==='/api/admin/sitemap'||p==='/api/admin/seo'){
    if(!require('./auth').requireAdmin(req)){sendText(res,401,'application/json; charset=utf-8',JSON.stringify({error:'unauthorized'}));return true}
    const list=urls(store().read(),B);
    if(p==='/api/admin/sitemap'){sendText(res,200,'application/xml; charset=utf-8',sitemapXml(list),{'Content-Disposition':'attachment; filename="sitemap.xml"','Cache-Control':'no-store'});return true}
    const c={};list.forEach(x=>{c[x.t]=(c[x.t]||0)+1});
    sendText(res,200,'application/json; charset=utf-8',JSON.stringify({base:B,total:list.length,counts:c}),{'Cache-Control':'no-store'});return true}
  if(p.indexOf('/api/')===0&&p.indexOf('/api/admin/')!==0)res.setHeader('X-Robots-Tag','noindex');
  if(p==='/'||/\.html$/i.test(p))wrapHtml(req,res,p,u.searchParams,B);
  return false}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){try{if(route(req,res))return true}catch(e){console.error('seo:',e.message)}}
  return oe.apply(this,arguments)};
