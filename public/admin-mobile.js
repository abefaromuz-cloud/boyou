/* Мобильное меню админки: затемнение за меню, блокировка прокрутки страницы под меню, закрытие по клику на затемнение, по выбору раздела и клавишей Esc. */
(function(){
  var side=document.getElementById('side');if(!side)return;
  var root=document.documentElement;
  var bk=document.createElement('div');bk.id='sideBack';document.body.appendChild(bk);
  function close(){side.classList.remove('open')}
  function sync(){var o=side.classList.contains('open');bk.className=o?'on':'';root.classList.toggle('menu-open',o)}
  new MutationObserver(sync).observe(side,{attributes:true,attributeFilter:['class']});
  bk.addEventListener('click',close);
  document.addEventListener('click',function(e){var n=e.target.closest&&e.target.closest('#side .nav');if(n&&!n.classList.contains('nav-site'))close()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
  window.addEventListener('resize',function(){if(window.innerWidth>900)close()});
})();
