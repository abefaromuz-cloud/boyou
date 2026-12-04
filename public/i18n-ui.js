/* Переключатель языка на телефоне: внутри бургер-меню под почтой; на компьютере — закреплённая кнопка слева внизу. Подключается сервером вместе с /i18n.js. */
(function(){
if(window.__i18nUi||/admin\.html$/.test(location.pathname))return;window.__i18nUi=1;
var st=document.createElement('style');
st.textContent='.lang-sw.fl{display:none}@media(min-width:801px){.lang-sw.fl{display:inline-flex}}.dr-lang{padding:6px 20px 28px}.dr-lang b{display:block;margin:10px 0;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;color:#9CA3AF}';
(document.head||document.documentElement).appendChild(st);
function cur(){var m=document.cookie.match(/(?:^|; )lang=(zh|ru)/);return m?m[1]:'ru'}
function build(){
  var w=document.createElement('div');w.className='dr-lang';w.setAttribute('translate','no');
  w.innerHTML='<b>Язык / 语言</b><div class=lang-sw><button type=button data-l=ru>RU</button><button type=button data-l=zh>中文</button></div>';
  var L=cur();
  [].forEach.call(w.querySelectorAll('button'),function(b){
    if(b.getAttribute('data-l')===L)b.className='on';
    b.onclick=function(){var n=b.getAttribute('data-l');if(n!==L){document.cookie='lang='+n+'; path=/; max-age=31536000; SameSite=Lax';location.reload()}}});
  return w}
function ensure(){var b=document.querySelector('.dr-body');if(b&&!b.querySelector('.dr-lang'))b.appendChild(build())}
new MutationObserver(ensure).observe(document.documentElement,{childList:true,subtree:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensure);else ensure();
})();
