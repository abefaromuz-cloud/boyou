/* Черновой перевод каталога BOYOU на китайский. Подключается из lib/auth.js.
   Заполняет раздел «Переводы (中文)» по артикулам товаров и названиям категорий — ОДИН раз на каждый артикул/категорию
   (метка db.i18nSeeded), уже введённые вручную переводы не затрагивает. Запускается при старте сервера и при открытии раздела. */
const http=require('http');
const CATS={'клей для автостёкол':'汽车玻璃胶','наборы для вклейки':'玻璃粘接套装','праймеры':'底涂剂','тонировочная плёнка':'车窗贴膜','клей для зеркала заднего вида':'后视镜胶','двухсторонний скотч':'双面胶带','инструмент':'工具'};
const GLUE='用于汽车玻璃粘接的专业单组分聚氨酯胶粘密封剂。';
const SPEC=t=>'类型 | 聚氨酯胶粘密封剂\n固化时间 | '+t+'\n气味 | 无味';
const film=(code,uv,years)=>({name:'BOYOU '+code+' 车窗贴膜',short:'紫外线阻隔率 '+uv+'，质保 '+years+' 年',description:'BOYOU '+code+' 车窗贴膜。',specs:'紫外线阻隔 | '+uv+'\n质保 | '+years+' 年'});
const P={
  '8500':{name:'BOYOU 8500 汽车玻璃胶（2小时固化，无味），600 毫升',short:'聚氨酯胶粘密封剂，2小时固化，无味',description:GLUE+'固化时间 2 小时，无味。',specs:SPEC('2 小时'),volume:'600 毫升',pack:'20 件'},
  '8501':{name:'BOYOU 8501 汽车玻璃胶（2小时固化，无味），310 毫升',short:'聚氨酯胶粘密封剂，2小时固化，无味',description:GLUE+'固化时间 2 小时，无味。',specs:SPEC('2 小时'),volume:'310 毫升',pack:'20 件'},
  '8508':{name:'BOYOU 8508 汽车玻璃胶（1小时固化，无味），600 毫升',short:'聚氨酯胶粘密封剂，快速固化，无味',description:GLUE+'固化时间 1 小时，无味。',specs:SPEC('1 小时'),volume:'600 毫升',pack:'20 件'},
  '8501SET':{name:'BOYOU 8501 汽车玻璃粘接套装（2小时固化，无味），310 毫升',short:'基于 BOYOU 8501 胶的玻璃粘接套装',description:'基于单组分聚氨酯胶粘密封剂 BOYOU 8501 的汽车玻璃粘接套装。',specs:'基础材料 | BOYOU 8501 胶粘密封剂\n固化时间 | 2 小时',volume:'310 毫升',pack:'20 件'},
  '1002A.025':{name:'BOYOU 1002A 底涂剂，250 毫升',short:'适用于玻璃、丝印、塑料及涂漆表面的通用底涂剂',description:'BOYOU 1002A 通用底涂剂，用于在涂胶前处理玻璃、丝印、塑料及涂漆表面。',specs:'用途 | 玻璃、丝印、塑料、涂漆表面',volume:'250 毫升',color:'黑色'},
  'GT-05':film('GT-05','99.8%',7),'GT-15':film('GT-15','99.8%',7),'GT-70':film('GT-70','99.8%',7),'GT-80':film('GT-80','99.8%',7),'CH-70':film('CH-70','99%',5)
};
function run(){
  const store=require('./store');const db=store.read();
  db.i18n=db.i18n||{};const sd=db.i18nSeeded=db.i18nSeeded||{p:{},c:{}};sd.p=sd.p||{};sd.c=sd.c||{};let ch=false;
  for(const p of (db.products||[])){
    const key=String(p.sku||'').trim().toUpperCase(),z=P[key];
    if(!z||sd.p[key])continue;
    sd.p[key]=1;ch=true;db.i18n.products=db.i18n.products||{};
    if(!db.i18n.products[String(p.id)])db.i18n.products[String(p.id)]=Object.assign({},z)}
  for(const c of (db.categories||[])){
    const key=String(c.name||'').trim().toLowerCase(),z=CATS[key];
    if(!z||sd.c[key])continue;
    sd.c[key]=1;ch=true;db.i18n.categories=db.i18n.categories||{};
    if(!db.i18n.categories[String(c.id)])db.i18n.categories[String(c.id)]={name:z}}
  if(ch)store.write(db)}
setImmediate(()=>{try{run()}catch(e){console.error('i18n-seed:',e.message)}});
const orig=http.createServer;
http.createServer=function(...args){
  const k=args.findIndex(a=>typeof a==='function');
  if(k>=0){const h=args[k];
    args[k]=function(req,res){
      if(req.method==='GET'){let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
        if(p==='/api/admin/i18n'){try{run()}catch(e){console.error('i18n-seed:',e.message)}}}
      return h.apply(this,arguments)}}
  return orig.apply(this,args)};
