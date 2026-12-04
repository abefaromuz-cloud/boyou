const http=require('http'),fs=require('fs'),path=require('path');
const store=require('./lib/store'),auth=require('./lib/auth');
const PORT=process.env.PORT||3000,PUB=path.join(__dirname,'public'),UP=store.UPLOADS;
const MIME={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon'};

const DEFAULT_SETTINGS={
  header:{logoLetter:'B',logoText:'BOYOU',logoImage:'',notice:'',noticeActive:false,
    menu:[{label:'О нас',url:'/page-about.html'},{label:'Доставка',url:'/page-delivery.html'},{label:'Партнёрам',url:'/page-partners.html'},{label:'Контакты',url:'/page-contacts.html'}],
    phone:'+7 993 108-06-11',showPhone:true,showSearch:true,searchPlaceholder:'Поиск…',showCart:true},
  footer:{about:'Профессиональные автогерметики, праймеры, клеи и материалы для автосервиса.',
    columns:[{title:'Каталог',links:[{label:'Все товары',url:'/catalog.html'},{label:'Клей для автостёкол',url:'/catalog.html'},{label:'Праймеры',url:'/catalog.html'}]},
             {title:'Компания',links:[{label:'О компании',url:'/page-about.html'},{label:'Доставка',url:'/page-delivery.html'},{label:'Партнёрам',url:'/page-partners.html'}]}],
    phone:'+7 993 108-06-11',email:'sales@boyou.ru',address:'',workHours:'',
    socials:[],copyright:'© BOYOU',bottomText:'Профессиональные материалы для автосервиса'}
};
function str(v,max=500){return typeof v==='string'?v.slice(0,max):''}
function links(a){return Array.isArray(a)?a.slice(0,30).map(x=>({label:str(x&&x.label,100),url:str(x&&x.url,300)})).filter(x=>x.label):[]}
function getSettings(db){const s=db.settings||{};return{header:Object.assign({},DEFAULT_SETTINGS.header,s.header||{}),footer:Object.assign({},DEFAULT_SETTINGS.footer,s.footer||{})}}
function cleanSettings(b,cur){
  const h=b.header||{},f=b.footer||{},ch=cur.header,cf=cur.footer;
  return{
    header:{logoLetter:str(h.logoLetter??ch.logoLetter,3),logoText:str(h.logoText??ch.logoText,40),logoImage:ch.logoImage,notice:str(h.notice??ch.notice,200),noticeActive:!!(h.noticeActive??ch.noticeActive),
      menu:Array.isArray(h.menu)?links(h.menu):ch.menu,phone:str(h.phone??ch.phone,80),showPhone:!!(h.showPhone??ch.showPhone),showSearch:!!(h.showSearch??ch.showSearch),searchPlaceholder:str(h.searchPlaceholder??ch.searchPlaceholder,60),showCart:!!(h.showCart??ch.showCart)},
    footer:{about:str(f.about??cf.about,600),
      columns:Array.isArray(f.columns)?f.columns.slice(0,6).map(c=>({title:str(c&&c.title,60),links:links(c&&c.links)})).filter(c=>c.title):cf.columns,
      phone:str(f.phone??cf.phone,80),email:str(f.email??cf.email,100),address:str(f.address??cf.address,200),workHours:str(f.workHours??cf.workHours,100),
      socials:Array.isArray(f.socials)?links(f.socials):cf.socials,copyright:str(f.copyright??cf.copyright,100),bottomText:str(f.bottomText??cf.bottomText,150)}
  };
}
function cleanUrl(u){u=str(u,300).trim();return /^(\/(?!\/)|https?:\/\/|tel:|mailto:|#)/i.test(u)?u:''}
function cleanCtas(a){return Array.isArray(a)?a.slice(0,10).map(c=>({label:str(c&&c.label,40).trim(),url:cleanUrl(c&&c.url),style:c&&c.style==='light'?'light':'primary'})).filter(c=>c.label&&c.url).slice(0,3):[]}
function byOrder(a,b){return (a.order||a.id)-(b.order||b.id)}
function cleanSpecs(a){return Array.isArray(a)?a.slice(0,40).map(r=>[str(r&&r[0],80),str(r&&r[1],200)]).filter(r=>r[0]&&r[1]):[]}
function resolveImages(arr){
  if(!Array.isArray(arr))return null;
  return arr.slice(0,10).map(s=>{
    if(typeof s!=='string')return '';
    if(s.startsWith('/uploads/'))return s;
    if(s.startsWith('data:image/'))return store.saveImage(s,'product');
    return '';
  }).filter(Boolean);
}
const BADGES=['','hit','new'];
function norm(x){return Object.assign({minStock:5,cost:0,location:'',badge:'',tiers:[]},x)}
function pub(x){const n=norm(x);delete n.cost;delete n.location;return n}
function nextId(a){return a.length?Math.max(...a.map(x=>x.id))+1:1}
/* Цены за объём: [{min:50,price:520}] — цена за штуку от min штук; базовая цена действует от 1 шт. */
function cleanTiers(a){if(!Array.isArray(a))return [];const seen={};return a.slice(0,10).map(t=>({min:Math.floor(+(t&&t.min)),price:Math.round((+(t&&t.price))*100)/100})).filter(t=>t.min>=2&&t.min<=100000&&t.price>0&&!seen[t.min]&&(seen[t.min]=1)).sort((a,b)=>a.min-b.min)}
function unitPrice(pr,qty){let u=pr.price;for(const t of (Array.isArray(pr.tiers)?pr.tiers:[])){if(qty>=t.min)u=t.price}return u}
function logStock(db,pr,type,qty,before,after,note,by){
  db.stockLog=db.stockLog||[];
  db.stockLog.push({id:nextId(db.stockLog),at:new Date().toISOString(),productId:pr.id,name:pr.name,sku:pr.sku||'',type,qty,before,after,note:str(note,200),by:by||''});
  if(db.stockLog.length>3000)db.stockLog=db.stockLog.slice(-3000);
}

/* ===== Страницы сайта: стартовый текст + правки из админки (db.pages) ===== */
const DEFAULT_PAGES=[
 {slug:'about',title:'О нас',subtitle:'Boyou Sealant (БОЮ АВТОГЕРМЕТИК)',seoTitle:'О нас — Boyou Sealant (БОЮ АВТОГЕРМЕТИК) | BOYOU',seoDescription:'Zhengzhou Boyou Sealant Co., Ltd. — производитель полиуретановых клеев и герметиков из Чжэнчжоу, Китай. BOYOU — официальный представитель в России.',body:`<div class="ab-intro"><div><p><b>Zhengzhou Boyou Sealant Co., Ltd.</b> — это инновационная компания, специализирующаяся на производстве и поставке высококачественных клеевых и герметизирующих материалов. Основанная в Чжэнчжоу, Китай, компания стала ведущим поставщиком полиуретановых клеев и герметиков, используемых в самых разных отраслях, включая автомобильную, строительную и промышленную.</p></div><div class="ab-facts"><div class="ab-fact"><b>21+</b><span>лет на рынке клеевых и герметизирующих материалов</span></div><div class="ab-fact"><b>50+</b><span>стран, в которые экспортируется продукция</span></div><div class="ab-fact"><b>Чжэнчжоу</b><span>Китай — место основания компании</span></div></div></div>
<h2 class="ab-h2">Наши преимущества</h2>
<div class="ab-grid"><div class="ab-card"><span class="n">1</span><h3>Качество превыше всего</h3><p>Продукция соответствует международным стандартам качества и проходит строгий контроль на каждом этапе производства.</p></div><div class="ab-card"><span class="n">2</span><h3>Технологические инновации</h3><p>Мы внедряем новейшие технологии в производственный процесс, что позволяет нам создавать продукцию, отвечающую самым строгим требованиям.</p></div><div class="ab-card"><span class="n">3</span><h3>Широкий ассортимент</h3><p>Мы предлагаем широкий выбор клеевых составов, которые подходят для различных областей применения, включая автомобильные стёкла, строительные материалы, пластик, металл и другие.</p></div><div class="ab-card"><span class="n">4</span><h3>Надёжный партнёр</h3><p>Продукция Boyou Sealant успешно экспортируется в более чем 50 стран, что подтверждает нашу репутацию надёжного производителя на международном рынке.</p></div></div>
<div class="ab-text"><p>Наши полиуретановые клеи и герметики обеспечивают отличную адгезию, устойчивость к влаге и температурам, а также долговечность. Компания Boyou Sealant гордится своим вкладом в создание эффективных и безопасных решений для самых разных сфер деятельности.</p><p>Мы стремимся развивать инновационные технологии и предоставлять нашим клиентам только лучшие продукты для долговечного и надёжного соединения материалов.</p></div>
<h2 class="ab-h2">Зачем выбрать Boyou Sealant?</h2>
<div class="ab-grid three"><div class="ab-card"><h3>Профессионализм</h3><p>Мы более 21 лет занимаемся производством и поставкой клеевых и герметизирующих материалов.</p></div><div class="ab-card"><h3>Современные мощности</h3><p>Наши производственные мощности оснащены новейшими технологиями для обеспечения качества продукции.</p></div><div class="ab-card"><h3>Ответственность</h3><p>Мы заботимся о каждом клиенте и обеспечиваем качественную поддержку на всех этапах сотрудничества.</p></div></div>
<div class="ab-text"><p>Мы уверены, что Boyou Sealant станет вашим надёжным партнёром в сфере клеевых и герметизирующих решений!</p></div>
<div class="ab-rep"><div><h3>Официальный представитель в России</h3><p>BOYOU — официальный представитель Boyou Sealant в России. Подберём материалы под вашу задачу и поможем оформить заказ.</p></div><div class="ab-acts"><a class="btn btn-primary" href="/catalog.html">Перейти в каталог</a><a class="btn btn-light" href="/page-partners.html">Стать партнёром</a></div></div>`},
 {slug:'delivery',title:'Доставка',subtitle:'Отправляем заказы по России',seoTitle:'Доставка — BOYOU',seoDescription:'Доставка заказов BOYOU по России службой доставки или самовывоз.',body:`<div class="ab-text"><p>Мы отправляем заказы по всей России службой доставки. Также можно забрать заказ самостоятельно — детали уточняйте у менеджера.</p><p>Срок и стоимость доставки зависят от региона и объёма заказа. Менеджер рассчитает их после оформления заявки.</p></div>
<h2 class="ab-h2">Как получить заказ</h2>
<div class="ab-grid three"><div class="ab-card"><span class="n">1</span><h3>Оформите заказ</h3><p>Добавьте товары в корзину и оставьте свои контакты.</p></div><div class="ab-card"><span class="n">2</span><h3>Подтвердите детали</h3><p>Менеджер свяжется с вами, уточнит адрес и способ доставки.</p></div><div class="ab-card"><span class="n">3</span><h3>Получите товар</h3><p>Отправим заказ службой доставки или подготовим к самовывозу.</p></div></div>
<div class="ab-rep"><div><h3>Остались вопросы?</h3><p>Позвоните нам — поможем выбрать способ доставки.</p></div><div class="ab-acts"><a class="btn btn-primary" data-need="phone" href="tel:{{tel}}">{{phone}}</a><a class="btn btn-light" href="/catalog.html">Перейти в каталог</a></div></div>`},
 {slug:'partners',title:'Партнёрам',subtitle:'Особые условия для автосервисов и оптовых клиентов',seoTitle:'Партнёрам — BOYOU',seoDescription:'Особые условия для автосервисов, служб доставки и оптовых клиентов официального представителя BOYOU в России.',body:`<div class="ab-text"><p>Мы работаем с автосервисами, службами доставки и оптовыми покупателями. Для партнёров доступны особые условия — они зависят от объёма заказов.</p></div>
<h2 class="ab-h2">Что получают партнёры</h2>
<div class="ab-grid"><div class="ab-card"><h3>Особые цены</h3><p>Условия зависят от объёма и регулярности закупок.</p></div><div class="ab-card"><h3>Личный менеджер</h3><p>Поможет с подбором материалов и расчётом заказа.</p></div><div class="ab-card"><h3>Оригинальная продукция</h3><p>Мы — официальный представитель BOYOU в России.</p></div><div class="ab-card"><h3>Консультации</h3><p>Подскажем по применению клеёв, праймеров и материалов для вклейки.</p></div></div>
<div class="ab-rep"><div><h3>Как стать партнёром</h3><p>Позвоните или напишите нам — обсудим условия сотрудничества.</p></div><div class="ab-acts"><a class="btn btn-primary" data-need="phone" href="tel:{{tel}}">{{phone}}</a><a class="btn btn-light" data-need="email" href="mailto:{{email}}">{{email}}</a></div></div>`},
 {slug:'contacts',title:'Контакты',subtitle:'Свяжитесь с нами',seoTitle:'Контакты — BOYOU',seoDescription:'Контакты официального представителя BOYOU в России.',body:`<div class="ab-grid"><div class="ab-card" data-need="phone"><h3>Телефон</h3><p>{{phoneLinks}}</p></div><div class="ab-card" data-need="email"><h3>Email</h3><p><a href="mailto:{{email}}">{{email}}</a></p></div><div class="ab-card" data-need="address"><h3>Адрес</h3><p>{{address}}</p></div><div class="ab-card" data-need="workHours"><h3>Часы работы</h3><p>{{workHours}}</p></div></div>
<div class="ab-text"><p>BOYOU — официальный представитель в России. Свяжитесь с нами, и мы подберём материалы под вашу задачу.</p></div>`}
];
const SLUG_RE=/^[a-z0-9][a-z0-9-]{1,39}$/;
function cleanHtml(s){return str(s,200000).replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<iframe[\s\S]*?<\/iframe>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/javascript:/gi,'')}
function pageList(db){const saved=Array.isArray(db.pages)?db.pages:[];const out=[];
  for(const d of DEFAULT_PAGES){const s=saved.find(x=>x.slug===d.slug);out.push(Object.assign({published:true},d,s||{},{slug:d.slug,builtin:true,modified:!!s}))}
  for(const s of saved){if(!DEFAULT_PAGES.some(d=>d.slug===s.slug))out.push(Object.assign({subtitle:'',body:'',seoTitle:'',seoDescription:'',published:true},s,{builtin:false,modified:true}))}
  return out}
function getPage(db,slug){return pageList(db).find(x=>x.slug===slug)}

/* ===== Статистика для панели управления ===== */
const MSK=3*3600e3,DAY=864e5;
function startOfDayMsk(ms){const d=new Date(ms+MSK);d.setUTCHours(0,0,0,0);return d.getTime()-MSK}
function dayKeyMsk(ms){return new Date(ms+MSK).toISOString().slice(0,10)}
function buildStats(db){
  const now=Date.now(),t0=startOfDayMsk(now);
  const periods={day:t0,week:t0-6*DAY,month:t0-29*DAY,year:t0-364*DAY};
  const zero=()=>({orders:0,units:0,revenue:0});
  const totals={day:zero(),week:zero(),month:zero(),year:zero()};
  const per={};const chartMap={};
  for(let i=29;i>=0;i--){chartMap[dayKeyMsk(t0-i*DAY+1)]={date:dayKeyMsk(t0-i*DAY+1),orders:0,revenue:0}}
  const valid=db.orders.filter(o=>o.status!=='cancelled');
  for(const o of valid){const t=new Date(o.createdAt).getTime();const items=o.items||[];const units=items.reduce((s,i)=>s+(+i.qty||0),0);
    for(const k in periods){if(t>=periods[k]){totals[k].orders++;totals[k].units+=units;totals[k].revenue+=+o.total||0;
      for(const it of items){const pp=per[it.id]||(per[it.id]={day:0,week:0,month:0,year:0,revenueYear:0});pp[k]+=+it.qty||0;if(k==='year')pp.revenueYear+=(+it.qty||0)*(+it.price||0)}}}
    const dk=dayKeyMsk(t);if(chartMap[dk]){chartMap[dk].orders++;chartMap[dk].revenue+=+o.total||0}}
  const products=db.products.map(x=>({id:x.id,sku:x.sku||'',name:x.name,categoryId:x.categoryId,price:x.price,stock:Number(x.stock)||0,minStock:Number(x.minStock)||0,active:x.active!==false,sold:per[x.id]||{day:0,week:0,month:0,year:0,revenueYear:0}}));
  const act=products.filter(x=>x.active);
  return{
    kpi:{productsTotal:products.length,productsActive:act.length,units:products.reduce((s,x)=>s+x.stock,0),stockValue:products.reduce((s,x)=>s+x.stock*(+x.price||0),0),
      low:products.filter(x=>x.stock>0&&x.stock<=x.minStock).length,out:products.filter(x=>x.stock<=0).length,
      newOrders:db.orders.filter(o=>o.status==='new').length,ordersTotal:db.orders.length,revenueTotal:valid.reduce((s,o)=>s+(+o.total||0),0)},
    periods:totals,chart:Object.values(chartMap),products,
    recentOrders:db.orders.slice(-8).reverse().map(o=>({id:o.id,createdAt:o.createdAt,status:o.status,total:o.total,customer:o.customer&&o.customer.name||''}))
  }}

/* Каталог для импорта: факты о товарах (артикул, название, объём, упаковка, характеристики). Цены и остатки — стартовые, их нужно проверить. */
const IMPORT_CATEGORIES=[['Клей для автостёкол','🧴'],['Наборы для вклейки','📦'],['Праймеры','💧'],['Тонировочная плёнка','🎞️'],['Клей для зеркала заднего вида','🪞'],['Двухсторонний скотч','🧷'],['Инструмент','🧰']];
const GLUE='Профессиональный однокомпонентный полиуретановый клей-герметик для вклейки автомобильных стёкол. ';
const IMPORT_PRODUCTS=[
 {sku:'8500',cat:'Клей для автостёкол',name:'Клей для автомобильных стекол BOYOU 8500 (2-часовой, без запаха), 600 мл',short:'Полиуретановый клей-герметик, 2-часовой, без запаха',description:GLUE+'Время отверждения — 2 часа, без запаха.',volume:'600 мл',pack:'20 шт.',price:551,stock:100,minStock:20,badge:'hit',specs:[['Тип','Полиуретановый клей-герметик'],['Отверждение','2 часа'],['Запах','Без запаха']]},
 {sku:'8501',cat:'Клей для автостёкол',name:'Клей для автомобильных стекол BOYOU 8501 (2-часовой, без запаха), 310 мл',short:'Полиуретановый клей-герметик, 2-часовой, без запаха',description:GLUE+'Время отверждения — 2 часа, без запаха.',volume:'310 мл',pack:'20 шт.',price:360,stock:100,minStock:20,badge:'hit',specs:[['Тип','Полиуретановый клей-герметик'],['Отверждение','2 часа'],['Запах','Без запаха']]},
 {sku:'8508',cat:'Клей для автостёкол',name:'Клей для автомобильных стекол BOYOU 8508 (часовой, без запаха), 600 мл',short:'Полиуретановый клей-герметик, быстрое отверждение, без запаха',description:GLUE+'Часовое время отверждения, без запаха.',volume:'600 мл',pack:'20 шт.',price:754,stock:100,minStock:20,badge:'hit',specs:[['Тип','Полиуретановый клей-герметик'],['Отверждение','1 час'],['Запах','Без запаха']]},
 {sku:'8501SET',cat:'Наборы для вклейки',name:'Набор для вклейки автостёкол BOYOU 8501 (2-часовой, без запаха), 310 мл',short:'Комплект для вклейки стекла на основе клея BOYOU 8501',description:'Набор для вклейки автомобильных стёкол на основе однокомпонентного полиуретанового клея-герметика BOYOU 8501.',volume:'310 мл',pack:'20 шт.',price:725,stock:50,minStock:10,badge:'hit',specs:[['Основа','Клей-герметик BOYOU 8501'],['Отверждение','2 часа']]},
 {sku:'1002A.025',cat:'Праймеры',name:'Праймер 250 мл BOYOU 1002A',short:'Универсальный праймер для стекла, пластика и окрашенных поверхностей',description:'Универсальный праймер BOYOU 1002A для подготовки стекла, шелкографии, пластмассы и окрашенных поверхностей перед нанесением клея-герметика.',volume:'250 мл',color:'Чёрный',pack:'',price:1600,stock:50,minStock:10,badge:'hit',specs:[['Назначение','Стекло, шелкография, пластик, окрашенные поверхности']]},
 {sku:'GT-05',cat:'Тонировочная плёнка',name:'Тонировочная пленка BOYOU GT-05',short:'Блокировка УФ 99,8%, гарантия 7 лет',description:'Тонировочная плёнка BOYOU GT-05.',price:17400,stock:10,minStock:3,badge:'',specs:[['Блокировка УФ','99,8%'],['Гарантия','7 лет']]},
 {sku:'GT-15',cat:'Тонировочная плёнка',name:'Тонировочная пленка BOYOU GT-15',short:'Блокировка УФ 99,8%, гарантия 7 лет',description:'Тонировочная плёнка BOYOU GT-15.',price:17400,stock:10,minStock:3,badge:'',specs:[['Блокировка УФ','99,8%'],['Гарантия','7 лет']]},
 {sku:'GT-70',cat:'Тонировочная плёнка',name:'Тонировочная пленка BOYOU GT-70',short:'Блокировка УФ 99,8%, гарантия 7 лет',description:'Тонировочная плёнка BOYOU GT-70.',price:19575,stock:10,minStock:3,badge:'',specs:[['Блокировка УФ','99,8%'],['Гарантия','7 лет']]},
 {sku:'CH-70',cat:'Тонировочная плёнка',name:'Тонировочная пленка BOYOU CH-70',short:'Блокировка УФ 99%, гарантия 5 лет',description:'Тонировочная плёнка BOYOU CH-70.',price:21750,stock:10,minStock:3,badge:'',specs:[['Блокировка УФ','99%'],['Гарантия','5 лет']]},
 {sku:'GT-80',cat:'Тонировочная плёнка',name:'Тонировочная пленка BOYOU GT-80',short:'Блокировка УФ 99,8%, гарантия 7 лет',description:'Тонировочная плёнка BOYOU GT-80.',price:23200,stock:10,minStock:3,badge:'',specs:[['Блокировка УФ','99,8%'],['Гарантия','7 лет']]}
];
const DEMO_SKUS=['BY-8500','BY-8501','BY-8508'];

function send(res,status,body,type='application/json; charset=utf-8'){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(body)}
function json(res,status,obj){send(res,status,JSON.stringify(obj))}
async function body(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>25e6)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function serve(res,root,url){let p=path.join(root,decodeURIComponent(url));if(!p.startsWith(root))return send(res,403,'Forbidden','text/plain');if(fs.existsSync(p)&&fs.statSync(p).isDirectory())p=path.join(p,'index.html');if(!fs.existsSync(p))return send(res,404,'Not found','text/plain');send(res,200,fs.readFileSync(p),MIME[path.extname(p).toLowerCase()]||'application/octet-stream')}

const server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://x');const p=u.pathname,m=req.method;
if(p.startsWith('/uploads/'))return serve(res,UP,p.replace('/uploads/','/'));
if(!p.startsWith('/api/')){if(/^\/page-[a-z0-9-]+\.html$/.test(p)&&!fs.existsSync(path.join(PUB,p)))return serve(res,PUB,'/page.html');return serve(res,PUB,p==='/'?'/index.html':p)}
if(m==='OPTIONS')return send(res,204,'');
const db=store.read();
if(p==='/api/settings'&&m==='GET')return json(res,200,getSettings(db));
if(p==='/api/products'&&m==='GET')return json(res,200,db.products.filter(x=>x.active).map(pub));
if(p.startsWith('/api/products/')&&m==='GET'){const id=+p.split('/')[3];const x=db.products.find(x=>x.id===id&&x.active);return x?json(res,200,pub(x)):json(res,404,{error:'not found'})}
if(p==='/api/categories'&&m==='GET')return json(res,200,db.categories);
if(p==='/api/banners'&&m==='GET')return json(res,200,db.banners.filter(x=>x.active).sort((a,b)=>a.order-b.order));
if(p==='/api/pages'&&m==='GET')return json(res,200,pageList(db).filter(x=>x.published).map(x=>({slug:x.slug,title:x.title})));
if(/^\/api\/pages\/[a-z0-9-]+$/.test(p)&&m==='GET'){const x=getPage(db,p.split('/')[3]);return x&&x.published?json(res,200,{slug:x.slug,title:x.title,subtitle:x.subtitle,body:x.body,seoTitle:x.seoTitle,seoDescription:x.seoDescription}):json(res,404,{error:'not found'})}
if(p==='/api/promo-cards'&&m==='GET')return json(res,200,db.promoCards.filter(x=>x.active).sort(byOrder));

if(p==='/api/orders'&&m==='POST'){const b=await body(req);
  if(!Array.isArray(b.items)||!b.items.length||!str(b.customer&&b.customer.name).trim()||!str(b.customer&&b.customer.phone).trim())return json(res,400,{error:'Заполните имя, телефон и добавьте товары в корзину'});
  const lines=[];let total=0;
  for(const it of b.items){const pr=db.products.find(x=>x.id===+it.id&&x.active);const qty=Math.max(1,Math.min(10000,Math.floor(+it.qty||1)));if(!pr)return json(res,400,{error:'Один из товаров больше недоступен'});const price=unitPrice(pr,qty);lines.push({id:pr.id,name:pr.name,sku:pr.sku||'',qty,price,cost:Number(pr.cost)||0,image:pr.image||(pr.images&&pr.images[0])||''});total+=price*qty}
  const o={id:nextId(db.orders),createdAt:new Date().toISOString(),status:'new',items:lines,total,customer:{name:str(b.customer.name,120),phone:str(b.customer.phone,40),address:str(b.customer.address,300)},comment:str(b.comment,1000),restocked:false};
  for(const l of lines){const pr=db.products.find(x=>x.id===l.id);const before=Number(pr.stock)||0;const after=Math.max(0,before-l.qty);pr.stock=after;logStock(db,pr,'order',-(before-after),before,after,'Заказ №'+o.id,'сайт')}
  db.orders.push(o);store.write(db);return json(res,201,o)}

if(p==='/api/admin/login'&&m==='POST'){const b=await body(req);const token=auth.login(b.email,b.password);return token?json(res,200,{token}):json(res,401,{error:'Неверный логин или пароль'})}
if(p==='/api/admin/me'&&m==='GET'){const u2=auth.requireAdmin(req);return u2?json(res,200,u2):json(res,401,{error:'unauthorized'})}
if(p==='/api/admin/logout'&&m==='POST'){const t=(req.headers.authorization||'').replace('Bearer ','');auth.logout(t);return json(res,200,{ok:true})}
if(p.startsWith('/api/admin/')){const user=auth.requireAdmin(req);if(!user)return json(res,401,{error:'unauthorized'});
if(p==='/api/admin/settings'&&m==='GET')return json(res,200,getSettings(db));
if(p==='/api/admin/settings'&&m==='PUT'){const b=await body(req);const cur=getSettings(db);const next=cleanSettings(b,cur);if(b.logoImageDataUrl){const i=store.saveImage(b.logoImageDataUrl,'logo');if(i)next.header.logoImage=i}if(b.removeLogoImage)next.header.logoImage='';db.settings=next;store.write(db);return json(res,200,next)}

if(p==='/api/admin/products'&&m==='GET')return json(res,200,db.products.map(norm));
if(p==='/api/admin/products'&&m==='POST'){const b=await body(req);if(!str(b.name).trim())return json(res,400,{error:'Укажите название товара'});
  const images=resolveImages(b.images)||[];
  const x={id:nextId(db.products),categoryId:+b.categoryId||(db.categories[0]?db.categories[0].id:1),name:str(b.name,200),sku:str(b.sku,60),price:Math.max(0,+b.price||0),oldPrice:b.oldPrice?+b.oldPrice:null,cost:Math.max(0,+b.cost||0),tiers:cleanTiers(b.tiers),stock:Math.max(0,Math.floor(+b.stock||0)),minStock:Math.max(0,Math.floor(+b.minStock||0)),location:str(b.location,60),badge:BADGES.includes(b.badge)?b.badge:'',weight:str(b.weight,60),color:str(b.color,60),volume:str(b.volume,60),pack:str(b.pack,60),short:str(b.short,300),description:str(b.description,5000),image:images[0]||'',images,specs:cleanSpecs(b.specs),active:b.active!==false};
  db.products.push(x);if(x.stock>0)logStock(db,x,'in',x.stock,0,x.stock,'Начальный остаток',user.email);store.write(db);return json(res,201,x)}
if(/^\/api\/admin\/products\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const x=db.products.find(x=>x.id===id);if(!x)return json(res,404,{error:'not found'});
  if(b.name!==undefined&&!str(b.name).trim())return json(res,400,{error:'Укажите название товара'});
  const imgs=resolveImages(b.images);const oldStock=Number(x.stock)||0;
  Object.assign(x,{categoryId:b.categoryId!==undefined?(+b.categoryId||x.categoryId):x.categoryId,name:b.name!==undefined?str(b.name,200):x.name,sku:b.sku!==undefined?str(b.sku,60):x.sku,price:b.price!==undefined?Math.max(0,+b.price||0):x.price,oldPrice:b.oldPrice!==undefined?(b.oldPrice?+b.oldPrice:null):x.oldPrice,cost:b.cost!==undefined?Math.max(0,+b.cost||0):(x.cost||0),tiers:b.tiers!==undefined?cleanTiers(b.tiers):(x.tiers||[]),stock:b.stock!==undefined?Math.max(0,Math.floor(+b.stock||0)):x.stock,minStock:b.minStock!==undefined?Math.max(0,Math.floor(+b.minStock||0)):(x.minStock!==undefined?x.minStock:5),location:b.location!==undefined?str(b.location,60):(x.location||''),badge:b.badge!==undefined?(BADGES.includes(b.badge)?b.badge:''):(x.badge||''),weight:b.weight!==undefined?str(b.weight,60):x.weight,color:b.color!==undefined?str(b.color,60):x.color,volume:b.volume!==undefined?str(b.volume,60):x.volume,pack:b.pack!==undefined?str(b.pack,60):x.pack,short:b.short!==undefined?str(b.short,300):x.short,description:b.description!==undefined?str(b.description,5000):x.description,specs:b.specs!==undefined?cleanSpecs(b.specs):x.specs,active:b.active!==undefined?!!b.active:x.active});
  if(imgs){x.images=imgs;x.image=imgs[0]||''}
  if(x.stock!==oldStock)logStock(db,x,'set',x.stock-oldStock,oldStock,x.stock,'Правка в карточке товара',user.email);
  store.write(db);return json(res,200,x)}
if(/^\/api\/admin\/products\/\d+$/.test(p)&&m==='DELETE'){const id=+p.split('/')[4];db.products=db.products.filter(x=>x.id!==id);store.write(db);return json(res,200,{ok:true})}

if(p==='/api/admin/stock/move'&&m==='POST'){const b=await body(req);const pr=db.products.find(x=>x.id===+b.productId);if(!pr)return json(res,404,{error:'Товар не найден'});
  const qty=Math.floor(+b.qty);if(!(qty>=0)||!Number.isFinite(qty))return json(res,400,{error:'Укажите количество'});
  const before=Number(pr.stock)||0;let after;
  if(b.type==='in'){if(qty<1)return json(res,400,{error:'Количество должно быть больше нуля'});after=before+qty}
  else if(b.type==='out'){if(qty<1)return json(res,400,{error:'Количество должно быть больше нуля'});if(qty>before)return json(res,400,{error:'Нельзя списать больше, чем есть на складе ('+before+')'});after=before-qty}
  else if(b.type==='set'){after=qty}
  else return json(res,400,{error:'Неизвестный тип операции'});
  pr.stock=after;logStock(db,pr,b.type,after-before,before,after,b.note,user.email);store.write(db);return json(res,200,norm(pr))}
if(p==='/api/admin/stock/log'&&m==='GET'){const pid=+u.searchParams.get('productId')||0;const limit=Math.min(500,+u.searchParams.get('limit')||50);let l=(db.stockLog||[]).slice().reverse();if(pid)l=l.filter(x=>x.productId===pid);return json(res,200,l.slice(0,limit))}
if(p==='/api/admin/import-catalog'&&m==='POST'){const b=await body(req);let addedCats=0,addedProducts=0,skipped=0,removedDemo=0;
  const catId={};
  for(const [name,icon] of IMPORT_CATEGORIES){let c=db.categories.find(x=>x.name.toLowerCase()===name.toLowerCase());if(!c){c={id:nextId(db.categories),name,slug:'cat-'+nextId(db.categories),icon};db.categories.push(c);addedCats++}catId[name]=c.id}
  if(b.removeDemo){const before=db.products.length;db.products=db.products.filter(x=>!DEMO_SKUS.includes(x.sku));removedDemo=before-db.products.length}
  for(const it of IMPORT_PRODUCTS){if(db.products.some(x=>x.sku===it.sku)){skipped++;continue}
    const x={id:nextId(db.products),categoryId:catId[it.cat],name:it.name,sku:it.sku,price:it.price,oldPrice:null,cost:0,stock:it.stock,minStock:it.minStock,location:'',badge:it.badge||'',weight:'',color:it.color||'',volume:it.volume||'',pack:it.pack||'',short:it.short,description:it.description,image:'',images:[],specs:it.specs||[],active:true};
    db.products.push(x);logStock(db,x,'in',x.stock,0,x.stock,'Начальный остаток при импорте',user.email);addedProducts++}
  store.write(db);return json(res,200,{addedCats,addedProducts,skipped,removedDemo})}

if(p==='/api/admin/categories'&&m==='GET')return json(res,200,db.categories);
if(p==='/api/admin/categories'&&m==='POST'){const b=await body(req);const id=nextId(db.categories);const c={id,name:str(b.name,80)||'Новая категория',slug:b.slug||('cat-'+id),icon:b.icon||'📦'};db.categories.push(c);store.write(db);return json(res,201,c)}
if(/^\/api\/admin\/categories\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const c=db.categories.find(x=>x.id===id);if(!c)return json(res,404,{error:'not found'});Object.assign(c,{name:b.name??c.name,icon:b.icon??c.icon});store.write(db);return json(res,200,c)}
if(/^\/api\/admin\/categories\/\d+$/.test(p)&&m==='DELETE'){const id=+p.split('/')[4];const used=db.products.filter(x=>x.categoryId===id).length;if(used)return json(res,400,{error:'В категории есть товары ('+used+'). Сначала перенесите или удалите их.'});db.categories=db.categories.filter(x=>x.id!==id);store.write(db);return json(res,200,{ok:true})}
if(p==='/api/admin/banners'&&m==='GET')return json(res,200,db.banners);
if(p==='/api/admin/banners'&&m==='POST'){const b=await body(req);const img=store.saveImage(b.imageDataUrl,'banner');const id=nextId(db.banners);const x={id,title:b.title||'',lead:b.lead||'',image:img,active:b.active!==false,order:+b.order||id};if(Array.isArray(b.ctas))x.ctas=cleanCtas(b.ctas);db.banners.push(x);store.write(db);return json(res,201,x)}
if(/^\/api\/admin\/banners\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const x=db.banners.find(x=>x.id===id);if(!x)return json(res,404,{error:'not found'});Object.assign(x,{title:b.title??x.title,lead:b.lead??x.lead,active:b.active??x.active,order:b.order!==undefined?+b.order:x.order});if(b.imageDataUrl){const i=store.saveImage(b.imageDataUrl,'banner');if(i)x.image=i}if(Array.isArray(b.ctas))x.ctas=cleanCtas(b.ctas);store.write(db);return json(res,200,x)}
if(/^\/api\/admin\/banners\/\d+$/.test(p)&&m==='DELETE'){const id=+p.split('/')[4];db.banners=db.banners.filter(x=>x.id!==id);store.write(db);return json(res,200,{ok:true})}
if(p==='/api/admin/promo-cards'&&m==='GET')return json(res,200,db.promoCards.slice().sort(byOrder));
if(p==='/api/admin/promo-cards'&&m==='POST'){const b=await body(req);const id=nextId(db.promoCards);const x={id,title:str(b.title,80)||'Новая карточка',text:str(b.text,160),buttonText:str(b.buttonText,40)||'Подробнее',buttonUrl:cleanUrl(b.buttonUrl)||'/catalog.html',image:'',active:b.active!==false,order:+b.order||id};if(b.imageDataUrl){const i=store.saveImage(b.imageDataUrl,'promo');if(i)x.image=i}db.promoCards.push(x);store.write(db);return json(res,201,x)}
if(/^\/api\/admin\/promo-cards\/\d+$/.test(p)&&m==='DELETE'){const id=+p.split('/')[4];db.promoCards=db.promoCards.filter(x=>x.id!==id);store.write(db);return json(res,200,{ok:true})}
if(/^\/api\/admin\/promo-cards\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const x=db.promoCards.find(x=>x.id===id);if(!x)return json(res,404,{error:'not found'});Object.assign(x,{title:b.title??x.title,text:b.text??x.text,buttonText:b.buttonText??x.buttonText,buttonUrl:b.buttonUrl!==undefined?(cleanUrl(b.buttonUrl)||x.buttonUrl):x.buttonUrl,order:b.order!==undefined?(+b.order||x.order||x.id):(x.order||x.id),active:b.active??x.active});if(b.removeImage)x.image='';if(b.imageDataUrl){const i=store.saveImage(b.imageDataUrl,'promo');if(i)x.image=i}store.write(db);return json(res,200,x)}
if(p==='/api/admin/stats'&&m==='GET')return json(res,200,buildStats(db));
if(p==='/api/admin/badges'&&m==='GET'){const low=db.products.filter(x=>x.active!==false).filter(x=>{const s=Number(x.stock)||0;return s<=(Number(x.minStock)||0)}).length;return json(res,200,{newOrders:db.orders.filter(o=>o.status==='new').length,low})}
if(p==='/api/admin/upload-image'&&m==='POST'){const b=await body(req);const u2=store.saveImage(b.imageDataUrl,'page');return u2?json(res,200,{url:u2}):json(res,400,{error:'Не удалось сохранить картинку'})}
if(p==='/api/admin/pages'&&m==='GET')return json(res,200,pageList(db));
if(p==='/api/admin/pages'&&m==='POST'){const b=await body(req);const slug=str(b.slug,40).toLowerCase().trim();
  if(!SLUG_RE.test(slug))return json(res,400,{error:'Адрес страницы: только латинские буквы, цифры и дефис, не короче 2 символов'});
  if(getPage(db,slug))return json(res,400,{error:'Страница с таким адресом уже есть'});
  if(!str(b.title).trim())return json(res,400,{error:'Укажите заголовок страницы'});
  db.pages=Array.isArray(db.pages)?db.pages:[];
  const x={slug,title:str(b.title,150),subtitle:str(b.subtitle,200),body:cleanHtml(b.body),seoTitle:str(b.seoTitle,150),seoDescription:str(b.seoDescription,300),published:b.published!==false};
  db.pages.push(x);store.write(db);return json(res,201,x)}
if(/^\/api\/admin\/pages\/[a-z0-9-]+$/.test(p)&&m==='PUT'){const slug=p.split('/')[4];const cur=getPage(db,slug);if(!cur)return json(res,404,{error:'not found'});const b=await body(req);
  if(b.title!==undefined&&!str(b.title).trim())return json(res,400,{error:'Укажите заголовок страницы'});
  db.pages=Array.isArray(db.pages)?db.pages:[];let x=db.pages.find(y=>y.slug===slug);if(!x){x={slug};db.pages.push(x)}
  Object.assign(x,{title:b.title!==undefined?str(b.title,150):cur.title,subtitle:b.subtitle!==undefined?str(b.subtitle,200):cur.subtitle,body:b.body!==undefined?cleanHtml(b.body):cur.body,seoTitle:b.seoTitle!==undefined?str(b.seoTitle,150):cur.seoTitle,seoDescription:b.seoDescription!==undefined?str(b.seoDescription,300):cur.seoDescription,published:b.published!==undefined?!!b.published:cur.published});
  store.write(db);return json(res,200,getPage(db,slug))}
if(/^\/api\/admin\/pages\/[a-z0-9-]+$/.test(p)&&m==='DELETE'){const slug=p.split('/')[4];db.pages=(Array.isArray(db.pages)?db.pages:[]).filter(x=>x.slug!==slug);store.write(db);return json(res,200,{ok:true})}
if(p==='/api/admin/orders'&&m==='GET')return json(res,200,db.orders.slice().reverse());
if(/^\/api\/admin\/orders\/\d+$/.test(p)&&m==='PUT'){const id=+p.split('/')[4];const b=await body(req);const o=db.orders.find(x=>x.id===id);if(!o)return json(res,404,{error:'not found'});
  if(b.status){o.status=b.status;if(b.status==='cancelled'&&!o.restocked){for(const l of o.items){const pr=db.products.find(x=>x.id===l.id);if(pr){const before=Number(pr.stock)||0;pr.stock=before+l.qty;logStock(db,pr,'in',l.qty,before,pr.stock,'Отмена заказа №'+o.id,user.email)}}o.restocked=true}}
  store.write(db);return json(res,200,o)}
if(p==='/api/admin/change-password'&&m==='POST'){const b=await body(req);if(auth.hash(b.oldPassword)!==db.admin.passwordHash)return json(res,400,{error:'Неверный текущий пароль'});if(!b.newPassword||b.newPassword.length<8)return json(res,400,{error:'Пароль должен быть не короче 8 символов'});db.admin.passwordHash=auth.hash(b.newPassword);store.write(db);return json(res,200,{ok:true})}
return json(res,404,{error:'unknown admin route'})}
return json(res,404,{error:'not found'})}catch(e){console.error(e);return json(res,500,{error:e.message||'server error'})}});
server.listen(PORT,()=>console.log('BOYOU running on http://localhost:'+PORT));
