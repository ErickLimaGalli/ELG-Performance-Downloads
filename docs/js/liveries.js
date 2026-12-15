// Lists approved liveries under each simulator card. Public read through the Supabase REST API.
(function(){const C=window.ELG_CONFIG||{};if(!C.supabaseUrl)return;
const T=(en,pt)=>(window.ELG_LANG&&window.ELG_LANG.get()==='pt')?pt:en;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pub=p=>C.supabaseUrl+'/storage/v1/object/public/livery-images/'+String(p).split('/').map(encodeURIComponent).join('/');
let rows=null;
function render(){if(!rows)return;document.querySelectorAll('.sim').forEach(card=>{const list=rows.filter(r=>r.sim===card.id);let g=card.querySelector('.lvs');
  const p=card.querySelector('p');if(!list.length){if(g)g.remove();if(p)p.hidden=false;return}if(p)p.hidden=true;
  if(!g){g=document.createElement('div');g.className='lvs';card.appendChild(g)}
  g.innerHTML=list.map(r=>`<article class="lv"><a class="lv-img" href="${esc(pub(r.images[0]))}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(pub(r.images[0]))}" alt="${esc(r.title)}"></a>
   <div class="lv-body"><b>${esc(r.title)}</b><small>${esc(r.aircraft)} · ${esc(T('by','por'))} ${esc(r.author)}</small>${r.description?`<p>${esc(r.description)}</p>`:''}
   ${r.images.length>1?`<div class="lv-more">${r.images.slice(1).map(i=>`<a href="${esc(pub(i))}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(pub(i))}" alt=""></a>`).join('')}</div>`:''}
   <a class="btn sm primary" href="${esc(r.download_url)}" target="_blank" rel="nofollow noopener noreferrer">${esc(T('Download','Baixar'))} ↗</a><small class="ext">${esc(T('Opens the author’s link','Abre o link do autor'))}</small></div></article>`).join('')})}
fetch(C.supabaseUrl+'/rest/v1/liveries?status=eq.approved&select=id,title,sim,aircraft,author,description,download_url,images,created_at&order=created_at.desc&limit=500',{headers:{apikey:C.supabaseAnonKey,Authorization:'Bearer '+C.supabaseAnonKey}})
 .then(r=>r.ok?r.json():[]).then(j=>{rows=Array.isArray(j)?j:[];render()}).catch(()=>{});
document.addEventListener('elg:lang',render);})();
