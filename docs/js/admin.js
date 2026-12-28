// Review queue for site admins (access enforced by database policies).
(function(){const C=window.ELG_CONFIG||{},box=document.getElementById('adm');
const sb=window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pub=p=>C.supabaseUrl+'/storage/v1/object/public/livery-images/'+String(p).split('/').map(encodeURIComponent).join('/');
let tab='pending';
async function api(op,body){const {data:{session}}=await sb.auth.getSession();const r=await fetch(C.supabaseUrl+'/functions/v1/livery-upload?op='+op,{method:'POST',headers:{Authorization:'Bearer '+(session?session.access_token:''),apikey:C.supabaseAnonKey,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error({not_ready:'o .zip ainda não está pronto',not_configured:'falta o token do GitHub no Supabase',github:'o GitHub recusou o pedido',login:'entre de novo na sua conta'}[j.error]||j.error||'servidor');return j}
// Liveries sent as .zip live in a draft GitHub release until they are approved.
async function fileState(id){const el=box.querySelector(`[data-f="${id}"]`),ok=box.querySelector(`button[data-a="approved"][data-id="${id}"]`);if(!el)return;let s;
  try{s=await api('state',{id})}catch(e){el.textContent='Erro ao consultar o arquivo: '+e.message;return}
  if(!el.isConnected)return;if(ok)ok.disabled=s.state!=='ready';
  const rel=s.url?` · <a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">abrir a release no GitHub</a>`:'';
  if(s.state==='ready')el.innerHTML=`${esc(s.name)} (${(s.size/1048576).toLocaleString('pt-BR',{maximumFractionDigits:1})} MB), conferido`+rel;
  else if(s.state==='failed')el.innerHTML='Problema no arquivo: '+esc(s.reason)+rel;
  else if(s.state==='gone')el.textContent='A release foi apagada no GitHub.';
  else{el.innerHTML='Montando o .zip no GitHub (leva alguns minutos)…'+rel+' · <a href="#">tentar montar de novo</a>';
    el.lastElementChild.onclick=async e=>{e.preventDefault();el.textContent='Pedindo de novo…';try{await api('rejoin',{id})}catch(x){el.textContent='Erro: '+x.message;return}setTimeout(()=>fileState(id),20000)};
    setTimeout(()=>{if(el.isConnected)fileState(id)},20000)}}
async function load(){const {data:{session}}=await sb.auth.getSession();
  if(!session){box.innerHTML='<p class="sub">Entre primeiro em <a href="account.html">Minha conta</a> com o e-mail de administrador.</p>';return}
  const a=await sb.rpc('is_site_admin');if(!a.data){box.innerHTML='<p class="sub">Esta conta ('+esc(session.user.email)+') não é administradora.</p>';return}
  const r=await sb.from('liveries').select('*').eq('status',tab).order('created_at',{ascending:true});const L=r.data||[];
  box.innerHTML=`<div class="chips">${['pending','approved','rejected'].map(t=>`<a href="#" data-t="${t}" class="${t===tab?'on':''}">${{pending:'Pendentes',approved:'Aprovadas',rejected:'Recusadas'}[t]}</a>`).join('')}</div>`+
   (L.length?L.map(l=>`<article class="card rev"><div class="rev-imgs">${l.images.map(i=>`<a href="${esc(pub(i))}" target="_blank" rel="noopener"><img src="${esc(pub(i))}" alt=""></a>`).join('')}</div>
   <h3>${esc(l.title)}</h3><p><b>${esc(l.sim)}</b> · ${esc(l.aircraft)} · por ${esc(l.author)} · ${new Date(l.created_at).toLocaleString('pt-BR')}</p>${l.description?`<p>${esc(l.description)}</p>`:''}
   ${l.release_id?`<p>Arquivo: <span data-f="${esc(l.id)}">…</span></p>`:`<p>Link: <a href="${esc(l.download_url)}" target="_blank" rel="noopener noreferrer">${esc(l.download_url)}</a></p>`}
   <label>Motivo (se recusar)<input data-n="${esc(l.id)}" maxlength="300" value="${esc(l.review_note||'')}"></label>
   <div class="cta tight">${tab!=='approved'?`<button class="btn sm primary" data-a="approved" data-id="${esc(l.id)}"${l.release_id?' disabled':''}>Aprovar</button>`:''}${tab!=='rejected'?`<button class="btn sm" data-a="rejected" data-id="${esc(l.id)}">Recusar</button>`:''}</div></article>`).join(''):'<p class="sub">Nada aqui.</p>');
  box.querySelectorAll('.chips a').forEach(x=>x.onclick=e=>{e.preventDefault();tab=x.dataset.t;load()});
  box.querySelectorAll('button[data-a]').forEach(b=>b.onclick=async()=>{b.disabled=true;const n=box.querySelector(`input[data-n="${b.dataset.id}"]`);
    const l=L.find(x=>x.id===b.dataset.id);if(l&&l.release_id){try{await api('review',{id:l.id,decision:b.dataset.a,note:n.value.trim()})}catch(e){b.disabled=false;b.textContent='Erro: '+e.message;return}return load()}
    const u=await sb.from('liveries').update({status:b.dataset.a,review_note:b.dataset.a==='rejected'?(n.value.trim()||null):null,reviewed_at:new Date().toISOString()}).eq('id',b.dataset.id);
    if(u.error){b.disabled=false;b.textContent="Erro: "+u.error.message;return}load()});L.filter(l=>l.release_id).forEach(l=>fileState(l.id))}
load()})();
