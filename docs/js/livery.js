// Single livery page: livery.html?id=<uuid>
(function(){const C=window.ELG_CONFIG||{},box=document.getElementById('lvd');if(!box||!C.supabaseUrl)return;
const T=(en,pt)=>(window.ELG_LANG&&window.ELG_LANG.get()==='pt')?pt:en;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pub=p=>C.supabaseUrl+'/storage/v1/object/public/livery-images/'+String(p).split('/').map(encodeURIComponent).join('/');
const SIM={msfs:'MSFS',fs2024:'FS2024',xplane11:'XPLANE 11',xplane12:'XPLANE 12',fsx:'FSX',p3d:'P3D'};
const id=new URLSearchParams(location.search).get('id')||'';let L=null,cur=0;
function render(){if(!L){box.innerHTML=`<p class="sub">${esc(T('Livery not found.','Livery não encontrada.'))} <a href="liveries.html">${esc(T('Back to liveries','Voltar para as liveries'))}</a></p>`;return}
  const d=new Date(L.created_at).toLocaleDateString(T('en-US','pt-BR'),{day:'numeric',month:'long',year:'numeric'});
  document.title=L.title+' · '+SIM[L.sim]+' livery · ELG Studios';
  box.innerHTML=`<p class="crumbs"><a href="liveries.html">${esc(T('Liveries','Liveries'))}</a> › <a href="liveries.html#${esc(L.sim)}">${esc(SIM[L.sim]||L.sim)}</a></p>
  <div class="lvd-grid"><div class="gal"><a class="gal-main" href="${esc(pub(L.images[cur]))}" target="_blank" rel="noopener"><img src="${esc(pub(L.images[cur]))}" alt="${esc(L.title)}"></a>
   ${L.images.length>1?`<div class="gal-th">${L.images.map((p,i)=>`<button class="${i===cur?'on':''}" data-i="${i}" aria-label="${i+1}"><img src="${esc(pub(p))}" alt=""></button>`).join('')}</div>`:''}</div>
  <aside class="lvd-side"><h1>${esc(L.title)}</h1>
   <dl><dt>${esc(T('Simulator','Simulador'))}</dt><dd>${esc(SIM[L.sim]||L.sim)}</dd><dt>${esc(T('Aircraft','Aeronave'))}</dt><dd>${esc(L.aircraft)}</dd><dt>${esc(T('Author','Autor'))}</dt><dd>${esc(L.author)}</dd><dt>${esc(T('Published','Publicada em'))}</dt><dd>${esc(d)}</dd><dt data-dl-row="${esc(L.id)}" hidden>Downloads</dt><dd data-dl-count="${esc(L.id)}" data-dl-num hidden></dd></dl>
   <a class="btn primary big" data-dl="${esc(L.id)}" href="${esc(L.download_url)}" target="_blank" rel="nofollow noopener noreferrer">${esc(T('Download','Baixar'))} ↗</a>
   <p class="ext">${esc(/^https:\/\/github\.com\/ErickLimaGalli\/Liveries\//i.test(L.download_url)?T('The file is hosted by ELG Studios on GitHub.','O arquivo fica no GitHub da ELG Studios.'):T('The file is hosted on the author’s link.','O arquivo fica no link do autor.'))}</p>
   <a class="report" href="mailto:elg.studios222@gmail.com?subject=${encodeURIComponent('Report livery '+L.id)}">${esc(T('Report a problem','Reportar um problema'))}</a></aside></div>
  ${L.description?`<section class="lvd-desc"><h2>${esc(T('Description','Descrição'))}</h2><p>${esc(L.description).replace(/\n/g,'<br>')}</p></section>`:''}`;
  box.querySelectorAll('.gal-th button').forEach(b=>b.onclick=()=>{cur=+b.dataset.i;render()});if(window.ELG_DL)ELG_DL.paint()}
if(!/^[0-9a-f-]{36}$/i.test(id)){L=null;render()}else{
fetch('/liveries/index.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(j=>{if(j&&j[id])location.replace(j[id])}).catch(()=>{});
fetch(C.supabaseUrl+'/rest/v1/liveries?id=eq.'+id+'&status=eq.approved&select=*',{headers:{apikey:C.supabaseAnonKey,Authorization:'Bearer '+C.supabaseAnonKey}})
 .then(r=>r.ok?r.json():[]).then(j=>{L=(j&&j[0])||null;render();if(L&&window.ELG_DL)ELG_DL.load('&id=eq.'+id)}).catch(()=>render());}
document.addEventListener('elg:lang',render);})();
