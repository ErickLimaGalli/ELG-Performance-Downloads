// Livery download counter: shows the totals and registers a click on any download link marked with data-dl="<livery id>".
// Totals are read apart from the livery list, so the site keeps working if the counter is unavailable.
(function(){const C=window.ELG_CONFIG||{};if(!C.supabaseUrl)return;
const pt=()=>!!(window.ELG_LANG&&window.ELG_LANG.get()==='pt');
const H={apikey:C.supabaseAnonKey,Authorization:'Bearer '+C.supabaseAnonKey,'Content-Type':'application/json'};
const counts={};
const num=n=>Number(n).toLocaleString(pt()?'pt-BR':'en-US');
const label=n=>num(n)+(n===1?' download':' downloads');
// data-dl-count="<id>" gets the total; data-dl-row="<id>" elements stay hidden until the total is known.
function paint(){document.querySelectorAll('[data-dl-count]').forEach(e=>{const n=counts[e.dataset.dlCount];if(n==null)return;e.textContent=e.hasAttribute('data-dl-num')?num(n):label(n);e.hidden=false});
  document.querySelectorAll('[data-dl-row]').forEach(e=>{if(counts[e.dataset.dlRow]!=null)e.hidden=false})}
function load(filter){return fetch(C.supabaseUrl+'/rest/v1/liveries?status=eq.approved&select=id,downloads&limit=5000'+(filter||''),{headers:H}).then(r=>r.ok?r.json():[])
  .then(j=>{(Array.isArray(j)?j:[]).forEach(r=>{counts[r.id]=r.downloads});paint()}).catch(()=>{})}
function register(id){fetch(C.supabaseUrl+'/rest/v1/rpc/register_livery_download',{method:'POST',keepalive:true,headers:H,body:JSON.stringify({p_livery:id})})
  .then(r=>r.ok?r.json():null).then(n=>{if(typeof n==='number'){counts[id]=n;paint()}}).catch(()=>{})}
const hit=e=>{const a=e.target.closest&&e.target.closest('a[data-dl]');if(a)register(a.dataset.dl)};
document.addEventListener('click',hit);
document.addEventListener('auxclick',e=>{if(e.button===1)hit(e)});
document.addEventListener('elg:lang',paint);
window.ELG_DL={load,paint,label};})();
