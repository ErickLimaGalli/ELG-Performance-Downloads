(function(){var b=document.getElementById('lang');
function set(l){document.documentElement.lang=l==='pt'?'pt-BR':'en';
document.querySelectorAll('[data-en]').forEach(function(e){e.textContent=e.getAttribute('data-'+l)});
if(b){b.textContent=l==='pt'?'EN':'PT'}try{localStorage.setItem('elg.lang',l)}catch(e){}}
var s=null;try{s=localStorage.getItem('elg.lang')}catch(e){}
var l=s||((navigator.language||'').toLowerCase().indexOf('pt')===0?'pt':'en');if(l==='pt')set('pt');
if(b)b.onclick=function(){set(document.documentElement.lang==='en'?'pt':'en')};})();
