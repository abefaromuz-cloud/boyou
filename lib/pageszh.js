/* Китайский перевод страниц сайта (О нас, Доставка, Партнёрам, Контакты и свои страницы). Подключается из lib/auth.js.
   Хранится в db.pagesZh = { slug: {title, subtitle, body, seoTitle, seoDescription} }.
   Публично: при cookie lang=zh ответы GET /api/pages и GET /api/pages/:slug получают китайские поля (пустое поле = остаётся русский текст).
   Админка: GET/PUT /api/admin/pages-zh.
   При первом запуске один раз записываются ЧЕРНОВЫЕ переводы четырёх стандартных страниц (помечены draft:true до первого сохранения в админке). */
const http=require('http');
const ADM=/^\/api\/admin\/pages-zh$/,PUBL=/^\/api\/pages$/,PUBP=/^\/api\/pages\/([a-z0-9-]+)$/;
const FIELDS={title:200,subtitle:300,body:200000,seoTitle:200,seoDescription:400};
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>2e6)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
function cleanHtml(s){return s.replace(/<script[\s\S]*?<\/script>/gi,'').replace(/<style[\s\S]*?<\/style>/gi,'').replace(/<iframe[\s\S]*?<\/iframe>/gi,'').replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi,'').replace(/javascript:/gi,'')}
function cl(k,v){v=typeof v==='string'?v:'';if(k==='body')v=cleanHtml(v);return v.trim().slice(0,FIELDS[k])}

const DRAFT={
 about:{draft:true,title:'关于我们',subtitle:'Boyou Sealant',seoTitle:'关于我们 — Boyou Sealant | BOYOU',seoDescription:'Zhengzhou Boyou Sealant Co., Ltd. 是总部位于中国郑州的聚氨酯胶粘剂和密封胶制造商。BOYOU 是其在俄罗斯的官方代理商。',
 body:`<div class="ab-intro"><div><p><b>Zhengzhou Boyou Sealant Co., Ltd.</b> 是一家专注于高品质胶粘剂和密封材料生产与供应的创新型企业。公司成立于中国郑州，现已成为聚氨酯胶粘剂和密封胶的领先供应商，产品广泛应用于汽车、建筑和工业等多个领域。</p></div><div class="ab-facts"><div class="ab-fact"><b>21+</b><span>年胶粘剂与密封材料行业经验</span></div><div class="ab-fact"><b>50+</b><span>产品出口的国家数量</span></div><div class="ab-fact"><b>郑州</b><span>中国 — 公司创立地</span></div></div></div>
<h2 class="ab-h2">我们的优势</h2>
<div class="ab-grid"><div class="ab-card"><span class="n">1</span><h3>质量至上</h3><p>产品符合国际质量标准，生产的每个环节都经过严格的质量控制。</p></div><div class="ab-card"><span class="n">2</span><h3>技术创新</h3><p>我们将最新技术应用于生产过程，使产品能够满足最严苛的要求。</p></div><div class="ab-card"><span class="n">3</span><h3>产品系列丰富</h3><p>我们提供多种胶粘剂配方，适用于不同应用领域，包括汽车玻璃、建筑材料、塑料、金属等。</p></div><div class="ab-card"><span class="n">4</span><h3>可靠的合作伙伴</h3><p>Boyou Sealant 的产品已成功出口到 50 多个国家，印证了我们作为国际市场可靠制造商的信誉。</p></div></div>
<div class="ab-text"><p>我们的聚氨酯胶粘剂和密封胶具有出色的粘接力，耐潮湿、耐温度变化，经久耐用。Boyou Sealant 为能够为各行各业提供高效、安全的解决方案而感到自豪。</p><p>我们致力于发展创新技术，为客户提供优质产品，实现材料之间持久可靠的连接。</p></div>
<h2 class="ab-h2">为什么选择 Boyou Sealant？</h2>
<div class="ab-grid three"><div class="ab-card"><h3>专业</h3><p>我们从事胶粘剂和密封材料的生产与供应已超过 21 年。</p></div><div class="ab-card"><h3>现代化产能</h3><p>我们的生产设备采用最新技术，确保产品质量。</p></div><div class="ab-card"><h3>责任心</h3><p>我们关心每一位客户，并在合作的各个阶段提供优质支持。</p></div></div>
<div class="ab-text"><p>我们相信，Boyou Sealant 将成为您在胶粘与密封解决方案领域值得信赖的合作伙伴！</p></div>
<div class="ab-rep"><div><h3>俄罗斯官方代理商</h3><p>BOYOU 是 Boyou Sealant 在俄罗斯的官方代理商。我们将根据您的需求推荐合适的材料，并协助您下单。</p></div><div class="ab-acts"><a class="btn btn-primary" href="/catalog.html">前往商品目录</a><a class="btn btn-light" href="/page-partners.html">成为合作伙伴</a></div></div>`},
 delivery:{draft:true,title:'配送',subtitle:'俄罗斯境内发货',seoTitle:'配送 — BOYOU',seoDescription:'BOYOU 订单通过快递公司配送至俄罗斯各地，也可自提。',
 body:`<div class="ab-text"><p>我们通过快递公司向俄罗斯全境发货，也可自提，详情请咨询经理。</p><p>配送时间和费用取决于地区和订单量，经理将在您提交申请后为您核算。</p></div>
<h2 class="ab-h2">如何收货</h2>
<div class="ab-grid three"><div class="ab-card"><span class="n">1</span><h3>提交订单</h3><p>将商品加入购物车并留下您的联系方式。</p></div><div class="ab-card"><span class="n">2</span><h3>确认细节</h3><p>经理会与您联系，确认地址和配送方式。</p></div><div class="ab-card"><span class="n">3</span><h3>收货</h3><p>我们将通过快递公司发货，或为您准备好自提。</p></div></div>
<div class="ab-rep"><div><h3>还有疑问？</h3><p>请致电我们——我们将帮助您选择配送方式。</p></div><div class="ab-acts"><a class="btn btn-primary" data-need="phone" href="tel:{{tel}}">{{phone}}</a><a class="btn btn-light" href="/catalog.html">前往商品目录</a></div></div>`},
 partners:{draft:true,title:'合作伙伴',subtitle:'为汽车服务中心和批发客户提供专属条件',seoTitle:'合作伙伴 — BOYOU',seoDescription:'为汽车服务中心、物流配送公司和批发客户提供 BOYOU 俄罗斯官方代理商的专属条件。',
 body:`<div class="ab-text"><p>我们与汽车服务中心、物流配送公司和批发买家合作。合作伙伴可享受专属条件，具体取决于订单量。</p></div>
<h2 class="ab-h2">合作伙伴可获得</h2>
<div class="ab-grid"><div class="ab-card"><h3>专属价格</h3><p>优惠条件取决于采购量和采购频率。</p></div><div class="ab-card"><h3>专属经理</h3><p>协助选择材料并核算订单。</p></div><div class="ab-card"><h3>原装产品</h3><p>我们是 BOYOU 在俄罗斯的官方代理商。</p></div><div class="ab-card"><h3>咨询服务</h3><p>我们将就胶粘剂、底涂剂和玻璃粘接材料的使用提供建议。</p></div></div>
<div class="ab-rep"><div><h3>如何成为合作伙伴</h3><p>请致电或来信联系我们，一起洽谈合作条件。</p></div><div class="ab-acts"><a class="btn btn-primary" data-need="phone" href="tel:{{tel}}">{{phone}}</a><a class="btn btn-light" data-need="email" href="mailto:{{email}}">{{email}}</a></div></div>`},
 contacts:{draft:true,title:'联系我们',subtitle:'欢迎联系我们',seoTitle:'联系我们 — BOYOU',seoDescription:'BOYOU 俄罗斯官方代理商的联系方式。',
 body:`<div class="ab-grid"><div class="ab-card" data-need="phone"><h3>电话</h3><p>{{phoneLinks}}</p></div><div class="ab-card" data-need="email"><h3>邮箱</h3><p><a href="mailto:{{email}}">{{email}}</a></p></div><div class="ab-card" data-need="address"><h3>地址</h3><p>{{address}}</p></div><div class="ab-card" data-need="workHours"><h3>营业时间</h3><p>{{workHours}}</p></div></div>
<div class="ab-text"><p>BOYOU 是俄罗斯官方代理商。请联系我们，我们将根据您的需求推荐合适的材料。</p></div>`}
};
function seed(){
  try{const store=require('./store'),db=store.read();if(db.pagesZhSeeded)return;
    db.pagesZh=Object.assign({},JSON.parse(JSON.stringify(DRAFT)),db.pagesZh||{});db.pagesZhSeeded=true;store.write(db)}
  catch(e){console.error('pageszh seed:',e.message)}}
setImmediate(seed);

function zhOf(req){const m=/(?:^|;\s*)lang=(zh|ru)/.exec(req.headers.cookie||'');return !!m&&m[1]==='zh'}
function merge(obj,z){
  if(!z||!obj||typeof obj!=='object')return obj;const o=Object.assign({},obj);
  for(const k of Object.keys(FIELDS)){if(typeof z[k]==='string'&&z[k]&&(k in o))o[k]=z[k]}
  return o}
function intercept(res,fn){
  const ow=res.writeHead,oe=res.end;let st=200,hd={};
  res.writeHead=function(code,a,b){st=code;const h=typeof a==='string'?b:a;if(h&&typeof h==='object'&&!Array.isArray(h))Object.assign(hd,h);return res};
  res.end=function(chunk,enc,cb){
    res.writeHead=ow;res.end=oe;
    let body=chunk==null||typeof chunk==='function'?'':(Buffer.isBuffer(chunk)?chunk.toString('utf8'):String(chunk));
    if(st===200){try{body=fn(body)}catch(e){console.error('pageszh:',e.message)}}
    const buf=Buffer.from(body,'utf8');hd['Content-Length']=buf.length;
    ow.call(res,st,hd);return oe.call(res,buf)}}
async function handleAdmin(req,res){
  if(!require('./auth').requireAdmin(req)){send(res,401,{error:'unauthorized'});return}
  const store=require('./store'),db=store.read();
  if(req.method==='GET'){send(res,200,{zh:db.pagesZh||{}});return}
  const b=await readBody(req),slug=String(b.slug||'');
  if(!/^[a-z0-9][a-z0-9-]{1,39}$/.test(slug)){send(res,400,{error:'Неверная страница'});return}
  const d=b.data&&typeof b.data==='object'?b.data:{},clean={};
  for(const k of Object.keys(FIELDS)){const v=cl(k,d[k]);if(v)clean[k]=v}
  db.pagesZh=db.pagesZh||{};
  if(Object.keys(clean).length)db.pagesZh[slug]=clean;else delete db.pagesZh[slug];
  db.pagesZhSeeded=true;store.write(db);send(res,200,{ok:true,data:clean})}
function route(req,res){
  let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  if(ADM.test(p)&&(req.method==='GET'||req.method==='PUT')){handleAdmin(req,res).catch(e=>{console.error('pageszh:',e.message);send(res,500,{error:'Ошибка сервера'})});return true}
  if(req.method==='GET'&&(PUBL.test(p)||PUBP.test(p))){
    res.setHeader('Vary','Cookie');
    if(zhOf(req)&&!req.headers.authorization&&!/\/admin/i.test(req.headers.referer||'')){
      const zh=require('./store').read().pagesZh||{},one=PUBP.exec(p);
      intercept(res,text=>{const d=JSON.parse(text);return JSON.stringify(Array.isArray(d)?d.map(x=>merge(x,x&&zh[x.slug])):merge(d,zh[one?one[1]:'']))})}}
  return false}
const oe0=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){try{if(route(req,res))return true}catch(e){console.error('pageszh:',e.message)}}
  return oe0.apply(this,arguments)};
