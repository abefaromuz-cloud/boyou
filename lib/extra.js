/* Доп. маршруты админки для заказов: PUT /api/admin/orders/:id/delivery (статус, отправка, вручение) и DELETE /api/admin/orders/:id.
   Подключается из lib/store.js до создания сервера; остальные маршруты server.js не затрагивает. */
const http=require('http');
const ROUTE=/^\/api\/admin\/orders\/(\d+)(\/delivery)?$/;
const STATUSES=['new','processing','shipped','pickup','done'];
function str(v,n){return typeof v==='string'?v.trim().slice(0,n):''}
function send(res,code,obj){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(obj))}
async function readBody(req){const c=[];let n=0;for await(const ch of req){n+=ch.length;if(n>1e6)throw new Error('Payload too large');c.push(ch)}const b=Buffer.concat(c);return b.length?JSON.parse(b.toString()):{}}
async function handle(req,res){
  let p;try{p=new URL(req.url,'http://x').pathname}catch(e){return false}
  const m=ROUTE.exec(p);if(!m)return false;
  const isDelivery=!!m[2];
  if(!((req.method==='DELETE'&&!isDelivery)||(req.method==='PUT'&&isDelivery)))return false;
  try{
    const auth=require('./auth'),store=require('./store');
    const user=auth.requireAdmin(req);
    if(!user){send(res,401,{error:'unauthorized'});return true}
    const db=store.read(),id=+m[1];
    const idx=db.orders.findIndex(o=>o.id===id);
    if(idx<0){send(res,404,{error:'not found'});return true}
    if(req.method==='DELETE'){db.orders.splice(idx,1);store.write(db);send(res,200,{ok:true});return true}
    const o=db.orders[idx],b=await readBody(req);
    const st=str(b.status,20);
    if(st){
      if(!STATUSES.includes(st)){send(res,400,{error:'Недопустимый статус'});return true}
      if(o.status==='cancelled'){send(res,400,{error:'Отменённый заказ нельзя вернуть в работу: товар уже возвращён на склад'});return true}
    }
    const target=st||o.status;
    if(b.shipping&&typeof b.shipping==='object'){o.shipping={carrier:str(b.shipping.carrier,80),track:str(b.shipping.track,80),destination:str(b.shipping.destination,300),sentAt:str(b.shipping.sentAt,40)}}
    if(b.pickup&&typeof b.pickup==='object'){o.pickup={at:str(b.pickup.at,40),note:str(b.pickup.note,300)}}
    if(target==='shipped'&&!(o.shipping&&o.shipping.destination)){send(res,400,{error:'Укажите, куда отправлен заказ'});return true}
    if(target==='pickup'&&!(o.pickup&&o.pickup.at)){send(res,400,{error:'Укажите, когда клиент придёт за заказом'});return true}
    o.status=target;
    o.history=(Array.isArray(o.history)?o.history:[]).concat({status:target,at:new Date().toISOString(),by:user.email||''}).slice(-50);
    store.write(db);send(res,200,o);return true;
  }catch(e){console.error(e);send(res,500,{error:e.message||'server error'});return true}
}
const orig=http.createServer;
http.createServer=function(...args){
  const k=args.findIndex(a=>typeof a==='function');
  if(k>=0){const h=args[k];
    args[k]=function(req,res){
      const self=this;let p='';try{p=new URL(req.url,'http://x').pathname}catch(e){}
      if(ROUTE.test(p)&&(req.method==='DELETE'||req.method==='PUT')){return handle(req,res).then(done=>{if(!done)return h.call(self,req,res)})}
      return h.apply(self,arguments);
    };
  }
  return orig.apply(this,args);
};
