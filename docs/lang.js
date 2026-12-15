(function(){var bs=[].slice.call(document.querySelectorAll('.langs .lang'));var cur='en';
function apply(root){(root||document).querySelectorAll('[data-en]').forEach(function(e){e.textContent=e.getAttribute('data-'+cur)});
(root||document).querySelectorAll('[data-ph-en]').forEach(function(e){e.placeholder=e.getAttribute('data-ph-'+cur)})}
function set(l){cur=l;document.documentElement.lang=l==='pt'?'pt-BR':'en-US';apply();
bs.forEach(function(b){var on=b.getAttribute('data-l')===l;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
try{localStorage.setItem('elg.lang',l)}catch(e){}document.dispatchEvent(new CustomEvent('elg:lang',{detail:l}))}
window.ELG_LANG={apply:apply,get:function(){return cur},t:function(en,pt){return cur==='pt'?pt:en}};
var s=null;try{s=localStorage.getItem('elg.lang')}catch(e){}
set(s||((navigator.language||'').toLowerCase().indexOf('pt')===0?'pt':'en'));
bs.forEach(function(b){b.onclick=function(){set(b.getAttribute('data-l'))}});
var acc=document.getElementById('acc');if(acc){var on=false;try{for(var i=0;i<localStorage.length;i++){if(/^sb-.*-auth-token$/.test(localStorage.key(i)))on=true}}catch(e){}
if(on){acc.setAttribute('data-en','My account');acc.setAttribute('data-pt','Minha conta');apply(acc.parentNode)}}})();
