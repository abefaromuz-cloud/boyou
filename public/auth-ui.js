/* Регистрация и вход покупателей на сайте: кнопка «Вход / Выход» в шапке и в боковом меню, форма регистрации (логин, пароль, почта, телефон, Telegram — всё обязательно).
   Заказ, быстрый заказ, предзаказ и заявка на коммерческое предложение без входа не отправляются. В корзине добавляется кнопка «Запросить коммерческое предложение».
   Подключается сервером на все страницы сайта (lib/i18n.js). */
(function(){
if(window.__auth||/admin\.html$/.test(location.pathname))return;window.__auth=1;
var ZH=/(?:^|;\s*)lang=zh/.test(document.cookie);
function L(r,z){return ZH?z:r}
var K='boyoucust',PK='boyoucustp',modal=null,qm=null,of=window.fetch.bind(window);
var NEED=L('Для оформления заказа войдите или зарегистрируйтесь','下单前请先登录或注册');
function tok(){try{return localStorage.getItem(K)||''}catch(e){return ''}}
function me(){try{return JSON.parse(localStorage.getItem(PK)||'null')}catch(e){return null}}
function save(t,c){try{localStorage.setItem(K,t);localStorage.setItem(PK,JSON.stringify(c))}catch(e){}}
function wipe(){try{localStorage.removeItem(K);localStorage.removeItem(PK)}catch(e){}}
function api(path,data){return of(path,{method:'POST',headers:{'Content-Type':'application/json','X-Customer-Token':tok()},body:JSON.stringify(data||{})}).then(function(r){return r.json().catch(function(){return {}}).then(function(d){if(!r.ok)throw new Error(d.error||L('Ошибка','出错了'));return d})})}

var st=document.createElement('style');
st.textContent='#authModal,#quoteModal{position:fixed;inset:0;z-index:1200;background:rgba(10,15,20,.6);display:flex;align-items:center;justify-content:center;padding:14px;overflow:auto}.au-box{background:#fff;border-radius:20px;padding:24px;width:100%;max-width:420px;position:relative;max-height:100%;overflow:auto;font-family:inherit;box-sizing:border-box}.au-x{position:absolute;right:12px;top:10px;border:0;background:#F3F4F6;width:36px;height:36px;border-radius:50%;font-size:22px;line-height:1;cursor:pointer}.au-tabs{display:flex;gap:6px;margin:0 0 14px;padding-right:44px}.au-tab{flex:1;border:1px solid #E5E7EB;background:#fff;border-radius:10px;padding:10px;font:inherit;font-weight:800;cursor:pointer;color:#4B5563}.au-tab.on{background:#141A22;color:#fff;border-color:#141A22}.au-note{background:#FFF4EA;color:#9A4A0A;border-radius:10px;padding:10px 12px;font-size:13.5px;margin:0 0 14px}.au-l{display:block;font-weight:700;font-size:13.5px;margin-bottom:10px}.au-l input,.au-l textarea{display:block;width:100%;margin-top:5px;padding:11px 12px;border:1px solid #D9DEE6;border-radius:10px;font:inherit;font-size:16px;font-weight:400;box-sizing:border-box}.au-l input:focus,.au-l textarea:focus{outline:0;border-color:#FF6A00}.au-err{color:#DC2626;font-weight:700;font-size:13.5px;min-height:18px;margin:2px 0 8px}.au-go{width:100%;height:48px;border:0;border-radius:12px;background:#FF6A00;color:#fff;font:inherit;font-weight:800;font-size:16px;cursor:pointer}.au-go[disabled]{opacity:.6;cursor:default}.dr-auth{margin:12px 16px 4px}.dr-auth small{display:block;color:#6B7280;margin:0 0 6px;font-size:12.5px;text-align:center}.dr-auth small:empty{display:none}.dr-auth button{width:100%;height:44px;border-radius:10px;border:1.5px solid #141A22;background:#fff;font:inherit;font-weight:800;cursor:pointer;color:#141A22}#quoteBtn{border:1.5px solid #141A22;background:#fff;color:#141A22;font-weight:800;cursor:pointer}';
(document.head||document.documentElement).appendChild(st);

function paint(){
  var c=tok()?me():null,a=document.getElementById('authBtn');
  if(a){var t=a.querySelector('.t');if(t)t.textContent=c?L('Выход','退出'):L('Вход','登录');a.title=c?c.login:L('Вход / Регистрация','登录 / 注册');a.setAttribute('aria-label',a.title)}
  var d=document.querySelector('.dr-auth');
  if(d){d.querySelector('small').textContent=c?L('Вы вошли как ','已登录：')+c.login:'';d.querySelector('button').textContent=c?L('Выход','退出'):L('Вход / Регистрация','登录 / 注册')}}
function ensure(){
  var tools=document.querySelector('.hd-tools');
  if(tools&&!document.getElementById('authBtn')){
    var a=document.createElement('a');a.id='authBtn';a.className='hd-tool';a.href='#';a.setAttribute('role','button');
    a.innerHTML='<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg><span class="t" translate="no"></span>';
    a.addEventListener('click',function(e){e.preventDefault();toggle()});
    tools.insertBefore(a,tools.firstChild);paint()}
  var top=document.querySelector('.dr-body .dr-top');
  if(top&&!document.querySelector('.dr-auth')){
    var d=document.createElement('div');d.className='dr-auth';d.setAttribute('translate','no');d.innerHTML='<small></small><button type="button"></button>';
    d.querySelector('button').addEventListener('click',toggle);
    top.parentNode.insertBefore(d,top.nextSibling);paint()}
  quoteBtn()}
function toggle(){if(tok())out();else open('reg')}
function out(){
  of('/api/logout',{method:'POST',headers:{'X-Customer-Token':tok()}}).catch(function(){});
  wipe();paint();
  if(/checkout\.html$/.test(location.pathname))open('reg',NEED)}
function closeM(){if(modal){modal.remove();modal=null}}
function open(mode,note){
  closeM();document.body.classList.remove('dr-open');
  modal=document.createElement('div');modal.id='authModal';modal.setAttribute('translate','no');
  modal.addEventListener('mousedown',function(e){if(e.target===modal)closeM()});
  document.body.appendChild(modal);draw(mode,note)}
function f(id,label,type,ac,ph){return '<label class="au-l">'+label+' *<input id="'+id+'" type="'+type+'" autocomplete="'+ac+'"'+(ph?' placeholder="'+ph+'"':'')+'></label>'}
function draw(mode,note){
  var reg=mode==='reg';
  modal.innerHTML='<div class="au-box" role="dialog" aria-modal="true"><button type="button" class="au-x" aria-label="'+L('Закрыть','关闭')+'">×</button><div class="au-tabs"><button type="button" class="au-tab'+(reg?' on':'')+'" data-m="reg">'+L('Регистрация','注册')+'</button><button type="button" class="au-tab'+(reg?'':' on')+'" data-m="login">'+L('Вход','登录')+'</button></div>'+(note?'<div class="au-note">'+note+'</div>':'')+'<form novalidate>'+(reg?f('au_login',L('Логин','用户名'),'text','username','')+f('au_pass',L('Пароль (не короче 8 символов)','密码（至少 8 位）'),'password','new-password','')+f('au_email','Email','email','email','')+f('au_phone',L('Телефон','电话'),'tel','tel','+7 ___ ___-__-__')+f('au_tg','Telegram','text','off','@username'):f('au_login',L('Логин или Email','用户名或邮箱'),'text','username','')+f('au_pass',L('Пароль','密码'),'password','current-password',''))+'<p class="au-err" id="au_err"></p><button class="au-go" type="submit">'+(reg?L('Зарегистрироваться','注册'):L('Войти','登录'))+'</button></form></div>';
  modal.querySelector('.au-x').onclick=closeM;
  [].forEach.call(modal.querySelectorAll('.au-tab'),function(b){b.onclick=function(){draw(b.getAttribute('data-m'),note)}});
  modal.querySelector('form').addEventListener('submit',function(e){e.preventDefault();submit(reg)});
  var first=document.getElementById('au_login');if(first)setTimeout(function(){first.focus()},50)}
function validate(d){
  if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{2,31}$/.test(d.login))return L('Логин: 3–32 символа, латиница, цифры, точка, дефис, подчёркивание','用户名：3–32 位，限字母、数字、点、短横线、下划线');
  if(d.password.length<8)return L('Пароль не короче 8 символов','密码至少 8 位');
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email))return L('Проверьте адрес почты','请检查邮箱地址');
  if(d.phone.replace(/\D/g,'').length<10)return L('Укажите телефон полностью','请填写完整的电话号码');
  var t=d.telegram.replace(/^https?:\/\/(t\.me|telegram\.me)\//i,'').replace(/^@/,'').replace(/[\/?#].*$/,'');
  if(!(/^[A-Za-z0-9_]{5,32}$/.test(t)||d.telegram.replace(/\D/g,'').length>=10))return L('Укажите Telegram: @ник, ссылку t.me/ник или номер','请填写 Telegram：@用户名、t.me 链接或号码');
  return ''}
function submit(reg){
  var g=function(i){var e=document.getElementById(i);return e?e.value.trim():''},err=document.getElementById('au_err'),btn=modal.querySelector('.au-go');err.textContent='';
  var d={login:g('au_login'),password:document.getElementById('au_pass').value};
  if(reg){d.email=g('au_email');d.phone=g('au_phone');d.telegram=g('au_tg');var v=validate(d);if(v){err.textContent=v;return}}
  else if(!d.login||!d.password){err.textContent=L('Введите логин и пароль','请输入用户名和密码');return}
  btn.disabled=true;
  api(reg?'/api/register':'/api/login',d).then(function(r){save(r.token,r.customer);closeM();paint();prefill();document.dispatchEvent(new Event('boyou-auth'))}).catch(function(e){err.textContent=e.message;btn.disabled=false})}
function prefill(){var c=me();if(!c)return;var p=document.getElementById('cPhone'),n=document.getElementById('cName');if(p&&!p.value)p.value=c.phone||'';if(n&&!n.value)n.value=c.login||''}

/* Заявка на коммерческое предложение по всем товарам из корзины */
function quoteBtn(){
  if(!/cart\.html$/.test(location.pathname))return;
  var go=document.getElementById('go');if(!go||document.getElementById('quoteBtn'))return;
  var b=document.createElement('button');b.type='button';b.id='quoteBtn';b.className='btn';b.setAttribute('translate','no');
  b.textContent=L('Запросить коммерческое предложение','索取报价');
  b.addEventListener('click',openQuote);
  go.style.gap='10px';go.style.flexWrap='wrap';go.insertBefore(b,go.firstChild)}
function closeQ(){if(qm){qm.remove();qm=null}}
function openQuote(){
  var c=[];try{c=cart()}catch(e){}
  if(!c.length)return;
  if(!tok()){open('reg',L('Для заявки на коммерческое предложение войдите или зарегистрируйтесь','提交报价申请前请先登录或注册'));return}
  closeQ();
  var n=0;c.forEach(function(i){n+=(+i.qty||0)});
  qm=document.createElement('div');qm.id='quoteModal';qm.setAttribute('translate','no');
  qm.addEventListener('mousedown',function(e){if(e.target===qm)closeQ()});
  qm.innerHTML='<div class="au-box" role="dialog" aria-modal="true"><button type="button" class="au-x" aria-label="'+L('Закрыть','关闭')+'">×</button><h3 style="margin:0 40px 8px 0;font-size:20px">'+L('Заявка на коммерческое предложение','报价申请')+'</h3><p style="margin:0 0 14px;color:#6B7280;font-size:14px">'+L('Позиций: ','品项：')+c.length+L(', всего единиц: ','，总数量：')+n+L('. Менеджер подготовит предложение и свяжется с вами.','。经理将准备报价并与您联系。')+'</p><form novalidate><label class="au-l">'+L('Компания (необязательно)','公司（选填）')+'<input id="qt_company" autocomplete="organization"></label><label class="au-l">'+L('Комментарий (объёмы, сроки, город доставки)','备注（数量、时间、送货城市）')+'<textarea id="qt_comment" rows="3"></textarea></label><p class="au-err" id="qt_err"></p><button class="au-go" type="submit">'+L('Отправить заявку','提交申请')+'</button></form></div>';
  document.body.appendChild(qm);
  qm.querySelector('.au-x').onclick=closeQ;
  qm.querySelector('form').addEventListener('submit',function(e){e.preventDefault();sendQuote(c)})}
function sendQuote(c){
  var err=document.getElementById('qt_err'),btn=qm.querySelector('.au-go');err.textContent='';btn.disabled=true;
  fetch('/api/quotes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:c.map(function(i){return {id:i.id,qty:i.qty}}),company:document.getElementById('qt_company').value.trim(),comment:document.getElementById('qt_comment').value.trim()})})
  .then(function(r){return r.json().catch(function(){return {}}).then(function(d){if(!r.ok)throw new Error(d.error||L('Ошибка','出错了'));return d})})
  .then(function(d){
    qm.querySelector('.au-box').innerHTML='<div style="text-align:center;padding:12px 0"><b style="display:block;font-size:20px;margin-bottom:8px">'+L('Заявка №','申请 №')+d.id+L(' принята','已接收')+'</b>'+L('Менеджер свяжется с вами по телефону или в Telegram.','经理将通过电话或 Telegram 与您联系。')+'</div><button class="au-go" type="button" id="qt_ok">'+L('Закрыть','关闭')+'</button>';
    document.getElementById('qt_ok').onclick=closeQ})
  .catch(function(e){err.textContent=e.message;btn.disabled=false})}

window.fetch=function(u,o){
  try{
    var url=typeof u==='string'?u:((u&&u.url)||''),m=String((o&&o.method)||(u&&u.method)||'GET').toUpperCase();
    if(m==='POST'&&/\/api\/(orders|preorders|quotes)(\?|$)/.test(url)){
      var t=tok();
      if(!t){open('reg',NEED);return Promise.resolve(new Response(JSON.stringify({error:NEED,auth:true}),{status:401,headers:{'Content-Type':'application/json'}}))}
      o=Object.assign({},o||{});o.headers=Object.assign({},o.headers||{},{'X-Customer-Token':t});
      return of(u,o).then(function(r){if(r.status===401){wipe();paint();closeQ();open('login',NEED)}return r})}
  }catch(e){}
  return of.apply(null,arguments)};

new MutationObserver(ensure).observe(document.documentElement,{childList:true,subtree:true});
function init(){
  ensure();paint();prefill();
  if(tok()){of('/api/me',{headers:{'X-Customer-Token':tok()}}).then(function(r){if(r.status===401){wipe();paint();if(/checkout\.html$/.test(location.pathname))open('reg',NEED)}else if(r.ok)return r.json().then(function(c){save(tok(),c);paint();prefill()})}).catch(function(){})}
  else if(/checkout\.html$/.test(location.pathname))open('reg',NEED)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
