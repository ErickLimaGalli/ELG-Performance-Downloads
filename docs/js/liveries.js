// Lists approved liveries under each simulator card. Public read through the Supabase REST API.
(function(){const C=window.ELG_CONFIG||{};if(!C.supabaseUrl)return;
const T=(en,pt)=>(window.ELG_LANG&&window.ELG_LANG.get()==='pt')?pt:en;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pub=p=>C.supabaseUrl+'/storage/v1/object/public/livery-images/'+String(p).split('/').map(encodeURIComponent).join('/');
let rows=null,pages={};const link=id=>pages[id]||('livery.html?id='+id);
const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const qi=document.getElementById('lq');let q='';if(qi)qi.oninput=()=>{q=norm(qi.value.trim());render()};
function render(){if(!rows)return;let total=0;document.querySelectorAll('.sim').forEach(card=>{const list=rows.filter(r=>r.sim===card.id&&(!q||q.split(/\s+/).every(w=>norm([r.title,r.aircraft,r.author,r.description].join(' ')).includes(w))));total+=list.length;card.hidden=!!q&&!list.length;let g=card.querySelector('.lvs');
  const p=card.querySelector('p');if(!list.length){if(g)g.remove();if(p)p.hidden=false;return}if(p)p.hidden=true;
  if(!g){g=document.createElement('div');g.className='lvs';card.appendChild(g)}
  g.innerHTML=list.map(r=>`<article class="lv"><a class="lv-img" href="${esc(link(r.id))}"><img loading="lazy" src="${esc(pub(r.images[0]))}" alt="${esc(r.title)}"></a>
   <div class="lv-body"><a class="lv-title" href="${esc(link(r.id))}">${esc(r.title)}</a><small>${esc(r.aircraft)} · ${esc(T('by','por'))} ${esc(r.author)}</small><small class="dlc" data-dl-count="${esc(r.id)}" hidden></small>${r.description?`<p>${esc(r.description)}</p>`:''}
   ${r.images.length>1?`<div class="lv-more">${r.images.slice(1).map(i=>`<a href="${esc(pub(i))}" target="_blank" rel="noopener"><img loading="lazy" src="${esc(pub(i))}" alt=""></a>`).join('')}</div>`:''}
   <a class="btn sm primary" data-dl="${esc(r.id)}" href="${esc(r.download_url)}" target="_blank" rel="nofollow noopener noreferrer">${esc(T('Download','Baixar'))} ↗</a><small class="ext">${esc(/^https:\/\/github\.com\/ErickLimaGalli\/Liveries\//i.test(r.download_url)?T('Hosted by ELG Studios on GitHub','No GitHub da ELG Studios'):T('Opens the author’s link','Abre o link do autor'))}</small></div></article>`).join('')});const nr=document.getElementById('lnone');if(nr)nr.hidden=!(q&&!total);if(window.ELG_DL)ELG_DL.paint()}
fetch('/liveries/index.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(j=>{pages=j||{};render()}).catch(()=>{});
fetch(C.supabaseUrl+'/rest/v1/liveries?status=eq.approved&select=id,title,sim,aircraft,author,description,download_url,images,created_at&order=created_at.desc&limit=500',{headers:{apikey:C.supabaseAnonKey,Authorization:'Bearer '+C.supabaseAnonKey}})
 .then(r=>r.ok?r.json():[]).then(j=>{rows=Array.isArray(j)?j:[];render()}).catch(()=>{});
if(window.ELG_DL)ELG_DL.load();
document.addEventListener('elg:lang',render);})();
