/* Раздел «Пароль» в админке: поле подтверждения нового пароля и отправка на /api/admin/password (см. lib/adminpass.js). */
(function(){
function decorate(){
  var np=document.getElementById('np');if(!np||document.getElementById('np2'))return;
  var lab=np.parentNode,l2=document.createElement('label');
  l2.setAttribute('style',lbl);
  l2.innerHTML='Повторите новый пароль<input id="np2" type="password" autocomplete="new-password" style="'+inp+'">';
  lab.parentNode.insertBefore(l2,lab.nextSibling);
  var op=document.getElementById('op');if(op)op.setAttribute('autocomplete','current-password');
  np.setAttribute('autocomplete','new-password');
  var h=document.createElement('p');h.style.cssText='margin:0 0 14px;color:#6B7280;font-size:12.5px';
  h.textContent='После смены пароля вы останетесь в панели, а на других устройствах потребуется войти заново.';
  l2.parentNode.insertBefore(h,l2.nextSibling)}
window.changePass=async function(){
  var op=document.getElementById('op'),np=document.getElementById('np'),np2=document.getElementById('np2'),m=document.getElementById('pmsg');
  function say(t,bad){if(m){m.style.color=bad?'#DC2626':'#166534';m.style.fontWeight='700';m.textContent=t}}
  if(!op||!np)return;
  if(!op.value)return say('Введите текущий пароль',1);
  if(np.value.length<8)return say('Новый пароль не короче 8 символов',1);
  if(np2&&np2.value!==np.value)return say('Пароли не совпадают',1);
  try{
    await api('/api/admin/password','POST',{currentPassword:op.value,newPassword:np.value});
    op.value='';np.value='';if(np2)np2.value='';
    say('Пароль изменён')
  }catch(e){say(e.message,1)}};
window.addEventListener('load',function(){
  var s=window.showSection;if(typeof s!=='function')return;
  window.showSection=async function(t){var r=await s.apply(this,arguments);if(t==='password')decorate();return r}});
})();
