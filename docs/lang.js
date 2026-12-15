(function(){var bs=[].slice.call(document.querySelectorAll('.langs .lang'));
function set(l){document.documentElement.lang=l==='pt'?'pt-BR':'en-US';
document.querySelectorAll('[data-en]').forEach(function(e){e.textContent=e.getAttribute('data-'+l)});
bs.forEach(function(b){var on=b.getAttribute('data-l')===l;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
try{localStorage.setItem('elg.lang',l)}catch(e){}}
var s=null;try{s=localStorage.getItem('elg.lang')}catch(e){}
set(s||((navigator.language||'').toLowerCase().indexOf('pt')===0?'pt':'en'));
bs.forEach(function(b){b.onclick=function(){set(b.getAttribute('data-l'))}});})();
