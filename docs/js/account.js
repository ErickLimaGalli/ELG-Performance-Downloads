// ELG Studios site account: sign in, create account (email code), reset password, profile.
(function(){
const C=window.ELG_CONFIG||{},box=document.getElementById('auth');
if(!box)return;
if(!window.supabase||!C.supabaseUrl){box.textContent='Login unavailable.';return}
const sb=window.supabase.createClient(C.supabaseUrl,C.supabaseAnonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
window.ELG_SB=sb;
const T=(en,pt)=>(window.ELG_LANG&&window.ELG_LANG.get()==='pt')?pt:en;
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let email='',last=null,user=null;
const $=id=>document.getElementById(id),val=id=>($(id)||{}).value||'';
function view(fn){last=fn;box.innerHTML=fn();
  box.querySelectorAll('input[type=password]').forEach(pw=>{const l=document.createElement('label');l.className='show';l.innerHTML='<input type="checkbox"> '+esc(T('Show password','Mostrar senha'));pw.closest('label').after(l);l.querySelector('input').onchange=e=>{pw.type=e.target.checked?'text':'password'}});
  const f=box.querySelector('input:not([type=checkbox])');if(f)f.focus()}
let wire=()=>{};
const msg=(t,good)=>{const m=$('am');if(m){m.textContent=t;m.classList.toggle('good',!!good)}};
const busy=on=>box.querySelectorAll('button').forEach(b=>b.disabled=on);
function err(e){const m=(e&&e.message)||'';
  if(/Invalid login/i.test(m))return T('Wrong email or password.','E-mail ou senha incorretos.');
  if(/not confirmed/i.test(m))return T('Confirm your email before signing in.','Confirme seu e-mail antes de entrar.');
  if(/already registered/i.test(m))return T('This email already has an account. Sign in with your password.','Esse e-mail já tem conta. Entre com sua senha.');
  if(/Password should/i.test(m))return T('Password must be at least 8 characters.','A senha precisa ter pelo menos 8 caracteres.');
  if(/expired|invalid.*otp|Token has expired/i.test(m))return T('Invalid or expired code. Ask for a new one.','Código inválido ou vencido. Peça outro.');
  if(/rate limit/i.test(m))return T('Too many attempts. Wait a few minutes and try again.','Muitas tentativas. Espere alguns minutos e tente de novo.');
  if(/fetch|network/i.test(m))return T('No internet connection.','Sem conexão com a internet.');
  return T('Something went wrong. Try again.','Algo deu errado. Tente de novo.')}
const head=(h,p)=>`<img class="authlogo" src="img/logo-mark.png" alt=""><h1>${esc(h)}</h1>${p?`<p class="sub">${p}</p>`:''}`;
const foot='<div class="msg" id="am" role="status"></div>';

function login(){view(()=>head(T('Sign in','Entrar'),esc(T('Use the same account as the ELG Performance app.','Use a mesma conta do app ELG Performance.')))+`
  <label>${esc(T('Email','E-mail'))}<input id="ae" type="email" autocomplete="email" value="${esc(email)}"></label>
  <label>${esc(T('Password','Senha'))}<input id="ap" type="password" autocomplete="current-password"></label>
  <button class="btn primary" id="ab">${esc(T('Sign in','Entrar'))}</button>
  <div class="links"><a href="#" id="anew">${esc(T('Create account','Criar conta'))}</a><a href="#" id="aforgot">${esc(T('Forgot password','Esqueci a senha'))}</a></div>`+foot);
  wire=()=>{$('ab').onclick=doLogin;$('ap').onkeydown=e=>{if(e.key==='Enter')doLogin()};$('anew').onclick=e=>{e.preventDefault();signup()};$('aforgot').onclick=e=>{e.preventDefault();forgot()}};wire()}
function signup(){view(()=>head(T('Create account','Criar conta'),esc(T("We'll email you a code to confirm your address.",'Vamos mandar um código para confirmar o seu e-mail.')))+`
  <label>${esc(T('Email','E-mail'))}<input id="ae" type="email" autocomplete="email" value="${esc(email)}"></label>
  <label>${esc(T('Password (at least 8 characters)','Senha (mínimo 8 caracteres)'))}<input id="ap" type="password" autocomplete="new-password" minlength="8"></label>
  <button class="btn primary" id="ab">${esc(T('Create account','Criar conta'))}</button>
  <div class="links"><a href="#" id="aback">${esc(T('I already have an account','Já tenho conta'))}</a></div>`+foot);
  wire=()=>{$('ab').onclick=doSignup;$('ap').onkeydown=e=>{if(e.key==='Enter')doSignup()};$('aback').onclick=e=>{e.preventDefault();login()}};wire()}
function code(type){view(()=>head(T('Check your email','Confira seu e-mail'),T('Enter the code we sent to ','Digite o código que enviamos para ')+'<b>'+esc(email)+'</b>. '+esc(T('If it does not arrive within a minute, check your spam folder.','Se não chegar em 1 minuto, veja a pasta de spam.')))+`
  <label>${esc(T('Code','Código'))}<input id="ac" inputmode="numeric" autocomplete="one-time-code" maxlength="10"></label>
  ${type==='recovery'?`<label>${esc(T('New password (at least 8 characters)','Nova senha (mínimo 8 caracteres)'))}<input id="ap" type="password" autocomplete="new-password" minlength="8"></label>`:''}
  <button class="btn primary" id="ab">${esc(T('Confirm','Confirmar'))}</button>
  <div class="links"><a href="#" id="aback">${esc(T('Back','Voltar'))}</a><a href="#" id="ares">${esc(T('Resend code','Reenviar código'))}</a></div>`+foot);
  wire=()=>{$('ab').onclick=()=>doVerify(type);$('aback').onclick=e=>{e.preventDefault();login()};
    $('ares').onclick=async e=>{e.preventDefault();busy(true);const r=type==='recovery'?await sb.auth.resetPasswordForEmail(email):await sb.auth.resend({type:'signup',email});busy(false);msg(r.error?err(r.error):T('Code sent again.','Código reenviado.'),!r.error)}};wire()}
function forgot(){view(()=>head(T('Reset password','Redefinir senha'),esc(T("We'll email you a code to set a new password.",'Vamos mandar um código para você criar uma nova senha.')))+`
  <label>${esc(T('Email','E-mail'))}<input id="ae" type="email" autocomplete="email" value="${esc(email)}"></label>
  <button class="btn primary" id="ab">${esc(T('Send code','Enviar código'))}</button>
  <div class="links"><a href="#" id="aback">${esc(T('Back','Voltar'))}</a></div>`+foot);
  wire=()=>{$('ab').onclick=async()=>{email=val('ae').trim().toLowerCase();if(!email)return msg(T('Enter your email.','Digite seu e-mail.'));busy(true);const r=await sb.auth.resetPasswordForEmail(email);busy(false);if(r.error)return msg(err(r.error));code('recovery')};$('aback').onclick=e=>{e.preventDefault();login()}};wire()}
const SIMS=[['msfs','MSFS'],['fs2024','FS2024'],['xplane11','XPLANE 11'],['xplane12','XPLANE 12'],['fsx','FSX'],['p3d','P3D']];
const simName=k=>(SIMS.find(x=>x[0]===k)||[k,k])[1];
const pub=path=>C.supabaseUrl+'/storage/v1/object/public/livery-images/'+path.split('/').map(encodeURIComponent).join('/');
const stLabel=s=>s==='approved'?T('Published','Publicada'):s==='rejected'?T('Not approved','Não aprovada'):T('Under review','Em revisão');
let mine=[];
async function loadMine(){const r=await sb.from('liveries').select('id,title,sim,aircraft,status,review_note,images,created_at,release_id').eq('user_id',user.id).order('created_at',{ascending:false});mine=r.data||[];
  // Read apart so the list still loads if the counter is unavailable.
  const d=await sb.from('liveries').select('id,downloads').eq('user_id',user.id);const n={};(d.data||[]).forEach(x=>{n[x.id]=x.downloads});mine.forEach(l=>{l.downloads=n[l.id]})}
const dls=n=>Number(n).toLocaleString(T('en-US','pt-BR'))+(n===1?' download':' downloads');
const dlTotal=()=>{const p=mine.filter(l=>l.status==='approved'&&l.downloads!=null);return p.length?`<p class="sub dlc">${esc(T('Total on your published liveries: ','Total nas suas liveries publicadas: '))}<b>${esc(dls(p.reduce((a,l)=>a+l.downloads,0)))}</b></p>`:''};
function shrink(file){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const m=1600,k=Math.min(1,m/Math.max(img.width,img.height));const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);c.toBlob(b=>b?res(b):rej(new Error('img')),'image/jpeg',.82)};img.onerror=()=>{URL.revokeObjectURL(u);rej(new Error('img'))};img.src=u})}
function profile(){const name=(user.user_metadata&&user.user_metadata.name)||'';
  view(()=>head(T('My account','Minha conta'),esc(user.email||''))+`
  <label>${esc(T('Author name shown on your liveries','Nome de autor nas suas liveries'))}<input id="an" maxlength="40" value="${esc(name)}" autocomplete="nickname"></label>
  <button class="btn" id="asave">${esc(T('Save name','Salvar nome'))}</button>
  <div class="card up"><h3>${esc(T('Upload a livery','Enviar uma livery'))}</h3>
   <p>${esc(T('Add up to 4 screenshots and the livery in a .zip file. We host the download for you and review every livery before it appears on the site.','Coloque até 4 imagens e a livery em um arquivo .zip. Nós hospedamos o download para você e revisamos cada livery antes de ela aparecer no site.'))}</p>
   <label>${esc(T('Title','Título'))}<input id="lt" maxlength="80" placeholder="${esc(T('e.g. LATAM Brasil PR-XBA','ex.: LATAM Brasil PR-XBA'))}"></label>
   <label>${esc(T('Simulator','Simulador'))}<select id="ls">${SIMS.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('')}</select></label>
   <label>${esc(T('Aircraft','Aeronave'))}<input id="la" maxlength="60" placeholder="${esc(T('e.g. Fenix A320','ex.: Fenix A320'))}"></label>
   <label>${esc(T('Description (optional)','Descrição (opcional)'))}<textarea id="ld" maxlength="600" rows="3"></textarea></label>
   <label>${esc(T('Livery file (.zip, up to 1 GB)','Arquivo da livery (.zip, até 1 GB)'))}<input id="lz" type="file" accept=".zip,application/zip,application/x-zip-compressed"></label>
   <label>${esc(T('Screenshots (1 to 4, JPG or PNG)','Imagens (1 a 4, JPG ou PNG)'))}<input id="li" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
   <label class="show"><input type="checkbox" id="lok"> ${esc(T('I made this livery or have permission to share it, and I accept the Terms.','Fiz esta livery ou tenho permissão para compartilhá-la, e aceito os Termos.'))}</label>
   <button class="btn primary" id="lsend">${esc(T('Send for review','Enviar para revisão'))}</button>
   <div id="lp" hidden><progress id="lpb" max="1" value="0"></progress><small id="lpt" role="status"></small></div>
  </div>
  <div class="mine"><h3>${esc(T('My liveries','Minhas liveries'))}</h3>${dlTotal()}${mine.length?mine.map(l=>`<div class="row"><img src="${esc(pub(l.images[0]||''))}" alt=""><div><b>${esc(l.title)}</b><small>${esc(simName(l.sim))} · ${esc(l.aircraft)}</small>${l.status==='approved'&&l.downloads!=null?`<small class="dlc">${esc(dls(l.downloads))}</small>`:''}${l.status==='rejected'&&l.review_note?`<small class="note">${esc(l.review_note)}</small>`:''}</div><span class="st ${esc(l.status)}">${esc(stLabel(l.status))}</span><a href="#" class="del" data-id="${esc(l.id)}">${esc(T('Delete','Excluir'))}</a></div>`).join(''):`<p class="sub">${esc(T('Nothing sent yet.','Nada enviado ainda.'))}</p>`}</div>
  <div class="links"><a href="#" id="aout">${esc(T('Sign out','Sair'))}</a></div>`+foot);
  wire=()=>{$('asave').onclick=async()=>{const n=val('an').trim();busy(true);const r=await sb.auth.updateUser({data:{name:n}});busy(false);if(r.error)return msg(err(r.error));user=r.data.user;msg(T('Saved.','Salvo.'),true)};
    $('lsend').onclick=send;
    box.querySelectorAll('.del').forEach(a=>a.onclick=async e=>{e.preventDefault();if(!confirmDel(a))return;const l=mine.find(x=>x.id===a.dataset.id);busy(true);
      const r=l&&l.release_id?await api('delete',{id:l.id}).then(()=>({}),error=>({error})):await sb.from('liveries').delete().eq('id',a.dataset.id);if(!r.error&&l&&l.images.length)await sb.storage.from('livery-images').remove(l.images);busy(false);if(r.error)return msg(err(r.error));await loadMine();profile()});
    $('aout').onclick=async e=>{e.preventDefault();await sb.auth.signOut();user=null;setAcc(false);login()}};wire()}
// The .zip goes in small parts to the livery-upload function, which stores it in a GitHub release.
const MAX_ZIP=1024*1024*1024,wait=ms=>new Promise(r=>setTimeout(r,ms));
let sending=false;window.addEventListener('beforeunload',e=>{if(sending)e.preventDefault()});
async function call(op,body,onProgress){const {data:{session}}=await sb.auth.getSession();if(!session)throw new Error('api:login');
  return new Promise((res,rej)=>{const x=new XMLHttpRequest(),bin=body instanceof Blob;x.open('POST',C.supabaseUrl+'/functions/v1/livery-upload?op='+op);
    x.setRequestHeader('Authorization','Bearer '+session.access_token);x.setRequestHeader('apikey',C.supabaseAnonKey);x.setRequestHeader('Content-Type',bin?'application/octet-stream':'application/json');
    if(onProgress)x.upload.onprogress=e=>onProgress(e.loaded);
    x.onload=()=>{let j={};try{j=JSON.parse(x.responseText)}catch(e){}if(x.status===200)return res(j);const e=new Error('api:'+(j.error||'server'));e.retry=x.status>=500&&j.error!=='not_configured';rej(e)};
    x.onerror=()=>{const e=new Error('network');e.retry=true;rej(e)};x.send(bin?body:JSON.stringify(body))})}
async function api(op,body,onProgress){for(let i=0;;i++){try{return await call(op,body,onProgress)}catch(e){if(!e.retry||i>=5||op==='start')throw e;if(onProgress)onProgress(0);await wait(1500*2**i)}}}
// Catches renamed or half-downloaded files before a long upload.
async function isZip(f){const h=new Uint8Array(await f.slice(0,4).arrayBuffer());if(h[0]!==0x50||h[1]!==0x4b||h[2]!==3||h[3]!==4)return false;
  const t=new Uint8Array(await f.slice(Math.max(0,f.size-65557)).arrayBuffer());for(let i=t.length-22;i>=0;i--)if(t[i]===0x50&&t[i+1]===0x4b&&t[i+2]===5&&t[i+3]===6)return true;return false}
async function sendZip(f,up,onPct){const n=up.parts,done=new Array(n).fill(0);let next=0,failed=null;
  const tick=(i,b)=>{done[i]=b;onPct(Math.min(1,done.reduce((a,c)=>a+c,0)/f.size))};
  const worker=async()=>{while(next<n&&!failed){const i=next++,b=f.slice(i*up.part_size,(i+1)*up.part_size);
    try{await api('part&upload='+up.upload+'&n='+i,b,v=>tick(i,Math.min(v,b.size)));tick(i,b.size)}catch(e){failed=failed||e}}};
  await Promise.all([worker(),worker()]);if(failed)throw failed}
function sendErr(e){const m=(e&&e.message)||'';
  if(/too many pending|pending_limit/.test(m))return T('You already have 10 liveries waiting for review.','Você já tem 10 liveries esperando revisão.');
  if(/daily_limit/.test(m))return T('You reached the limit of 10 uploads per day. Try again tomorrow.','Você chegou ao limite de 10 envios por dia. Tente de novo amanhã.');
  if(/api:(file|not_zip)/.test(m))return T('This file is not a valid .zip.','Esse arquivo não é um .zip válido.');
  if(/too_big/.test(m))return T('The .zip can be up to 1 GB.','O .zip pode ter no máximo 1 GB.');
  if(/api:login/.test(m))return T('Your session ended. Sign in again.','Sua sessão terminou. Entre de novo.');
  if(/api:/.test(m))return T('The file could not be sent. Try again in a few minutes.','Não consegui enviar o arquivo. Tente de novo em alguns minutos.');
  if(/img/.test(m))return T('One of the images could not be read.','Não consegui ler uma das imagens.');
  return err(e)}
function confirmDel(a){if(a.dataset.sure)return true;a.dataset.sure='1';a.textContent=T('Click again to delete','Clique de novo para excluir');return false}
async function send(){const title=val('lt').trim(),sim=val('ls'),ac=val('la').trim(),desc=val('ld').trim(),zip=($('lz').files||[])[0],files=[...($('li').files||[])];
  const author=((user.user_metadata&&user.user_metadata.name)||val('an')).trim();
  if(!author)return msg(T('Fill in and save your author name first.','Preencha e salve seu nome de autor primeiro.'));
  if(title.length<3)return msg(T('Give the livery a title.','Dê um título para a livery.'));
  if(ac.length<2)return msg(T('Tell which aircraft it is for.','Diga para qual aeronave ela é.'));
  if(!zip)return msg(T('Choose the .zip file of the livery.','Escolha o arquivo .zip da livery.'));
  if(zip.size>MAX_ZIP)return msg(T('The .zip can be up to 1 GB.','O .zip pode ter no máximo 1 GB.'));
  if(!files.length||files.length>4)return msg(T('Choose from 1 to 4 images.','Escolha de 1 a 4 imagens.'));
  if(!$('lok').checked)return msg(T('Confirm that you can share this livery.','Confirme que você pode compartilhar esta livery.'));
  busy(true);if(!/\.zip$/i.test(zip.name)||!await isZip(zip).catch(()=>false)){busy(false);return msg(T('This file is not a valid .zip.','Esse arquivo não é um .zip válido.'))}
  sending=true;msg(T('Uploading images…','Enviando imagens…'),true);const paths=[];let up=null;
  try{for(const f of files){const b=await shrink(f);const p=`${user.id}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;
      const r=await sb.storage.from('livery-images').upload(p,b,{contentType:'image/jpeg',upsert:false});if(r.error)throw r.error;paths.push(p)}
    up=await api('start',{author,title,sim,aircraft:ac,description:desc,images:paths,file:zip.name,size:zip.size});
    msg(T('Keep this page open until the upload ends.','Deixe esta página aberta até o envio terminar.'),true);$('lp').hidden=false;
    await sendZip(zip,up,p=>{$('lpb').value=p;$('lpt').textContent=T('Uploading the .zip: ','Enviando o .zip: ')+Math.floor(p*100)+'%'});
    await api('finish',{upload:up.upload})}
  catch(e){if(up)await api('cancel',{upload:up.upload}).catch(()=>{});else if(paths.length)await sb.storage.from('livery-images').remove(paths);sending=false;busy(false);$('lp').hidden=true;
    return msg(sendErr(e))}
  sending=false;busy(false);await loadMine();profile();msg(T('Sent! We will review it soon.','Enviada! Vamos revisar em breve.'),true)}
function setAcc(on){const a=$('acc');if(!a)return;a.setAttribute('data-en',on?'My account':'Sign in');a.setAttribute('data-pt',on?'Minha conta':'Entrar');if(window.ELG_LANG)window.ELG_LANG.apply(a.parentNode)}
async function doLogin(){email=val('ae').trim().toLowerCase();const p=val('ap');if(!email||!p)return msg(T('Enter email and password.','Preencha e-mail e senha.'));
  busy(true);const r=await sb.auth.signInWithPassword({email,password:p});busy(false);if(r.error)return msg(err(r.error));route()}
async function doSignup(){email=val('ae').trim().toLowerCase();const p=val('ap');if(!email)return msg(T('Enter your email.','Digite seu e-mail.'));if(p.length<8)return msg(T('Password must be at least 8 characters.','A senha precisa ter pelo menos 8 caracteres.'));
  busy(true);const r=await sb.auth.signUp({email,password:p});busy(false);if(r.error)return msg(err(r.error));if(r.data.session)return route();code('signup')}
async function doVerify(type){const token=val('ac').trim();if(!token)return msg(T('Enter the code.','Digite o código.'));busy(true);
  const r=await sb.auth.verifyOtp({email,token,type});if(r.error){busy(false);return msg(err(r.error))}
  if(type==='recovery'){const p=val('ap');if(p.length<8){busy(false);return msg(T('Password must be at least 8 characters.','A senha precisa ter pelo menos 8 caracteres.'))}const u=await sb.auth.updateUser({password:p});if(u.error){busy(false);return msg(err(u.error))}}
  busy(false);route()}
async function route(){const {data:{session}}=await sb.auth.getSession();if(!session){setAcc(false);return login()}user=session.user;email=user.email||email;setAcc(true);await loadMine();profile()}
document.addEventListener('elg:lang',()=>{if(last&&!sending){view(last);wire()}});
box.innerHTML='<p class="sub">…</p>';route();
})();
