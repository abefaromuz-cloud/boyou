/* Китайский перевод текстов шапки и подвала. Подключается из lib/auth.js.
   GET/PUT /api/admin/settings-zh — для админки (хранится в db.settingsZh).
   Публичный GET /api/settings для посетителей с cookie lang=zh возвращает те же настройки, но с китайскими текстами вместо русских, где перевод задан.
   Пункты меню, ссылки и колонки подвала сопоставляются по порядку (по номеру строки). */
const http=require('http');
const store=()=>require('./store');
const FH=['logoText','searchPlaceholder','notice','menu'],FF=['about','address','workHours','copyright','bottomText','columns','socials'];
function pick(o,keys){const r={};for(const k of keys){if(o&&typeof o[k]==='string')r[k]=o[k].replace(/\r/g,'').trim().slice(0,3000)}return r}
function lines(s){return String(s||'').split('\n').map(x=>x.trim())}
function byLine(list,zhText){if(!zhText||!Array.isArray(list))return list;const L=lines(zhText);return list.map((m,i)=>L[i]?Object.assign({},m,{label:L[i]}):m)}
function overlay(obj,z){
  const h=obj&&obj.header,f=obj&&obj.footer,zh=z.header||{},zf=z.footer||{};
  if(h){for(const k of ['logoText','searchPlaceholder','notice'])if(zh[k])h[k]=zh[k];h.menu=byLine(h.menu,zh.menu)}
  if(f){for(const k of ['about','address','workHours','copyright','bottomText'])if(zf[k])f[k]=zf[k];
    f.socials=byLine(f.socials,zf.socials);
    if(zf.columns&&Array.isArray(f.columns)){
      const cols=[];let cur=null;
      for(const raw of zf.columns.split('\n')){const l=raw.trim();if(!l)continue;if(l.indexOf('##')===0){cur={title:l.replace(/^#+\s*/,''),links:[]};cols.push(cur)}else if(cur)cur.links.push(l.split('|')[0].trim())}
      f.columns=f.columns.map((c,i)=>{const t=cols[i];if(!t)return c;return Object.assign({},c,{title:t.title||c.title,links:(c.links||[]).map((l,j)=>t.links[j]?Object.assign({},l,{label:t.links[j]}):l)})})}}}
function wrap(res){
  const end=res.end;
  res.end=function(chunk,enc,cb){
    res.end=end;
    try{if(res.statusCode===200&&chunk!=null){const obj=JSON.parse(Buffer.isBuffer(chunk)?chunk.toString():String(chunk));overlay(obj,store().read().settingsZh||{});chunk=JSON.stringify(obj)}}catch(e){}
    return end.call(res,chunk,enc,cb)}}
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>2e5)throw new Error('big');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
async function admin(req,res){
  const auth=require('./auth');
  if(!auth.requireAdmin(req))return send(res,401,{error:'unauthorized'});
  const s=store(),db=s.read();
  if(req.method==='GET')return send(res,200,db.settingsZh||{});
  const b=await readBody(req),z=db.settingsZh||{};
  if(b.header)z.header=pick(b.header,FH);
  if(b.footer)z.footer=pick(b.footer,FF);
  db.settingsZh=z;s.write(db);send(res,200,z)}
function route(req,res){
  let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  if(p==='/api/settings'&&req.method==='GET'){if(/(?:^|;\s*)lang=zh/.test(String(req.headers.cookie||'')))wrap(res);return false}
  if(p==='/api/admin/settings-zh'&&(req.method==='GET'||req.method==='PUT')){admin(req,res).catch(e=>{console.error('layoutzh:',e.message);if(!res.headersSent)send(res,400,{error:'Некорректный запрос'})});return true}
  return false}
const oe=http.Server.prototype.emit;
http.Server.prototype.emit=function(ev,req,res){
  if(ev==='request'&&req&&res){try{if(route(req,res))return true}catch(e){console.error('layoutzh:',e.message)}}
  return oe.apply(this,arguments)};
