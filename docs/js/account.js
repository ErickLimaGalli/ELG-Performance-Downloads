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
async function loadMine(){const r=await sb.from('liveries').select('id,title,sim,aircraft,status,review_note,images,created_at').eq('user_id',user.id).order('created_at',{ascending:false});mine=r.data||[];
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
   <p>${esc(T('Add up to 4 screenshots and a link where people can download the file (Google Drive, OneDrive, flightsim.to…). We review every livery before it appears on the site.','Coloque até 4 imagens e um link onde as pessoas possam baixar o arquivo (Google Drive, OneDrive, flightsim.to…). Revisamos cada livery antes de ela aparecer no site.'))}</p>
   <label>${esc(T('Title','Título'))}<input id="lt" maxlength="80" placeholder="${esc(T('e.g. LATAM Brasil PR-XBA','ex.: LATAM Brasil PR-XBA'))}"></label>
   <label>${esc(T('Simulator','Simulador'))}<select id="ls">${SIMS.map(x=>`<option value="${x[0]}">${x[1]}</option>`).join('')}</select></label>
   <label>${esc(T('Aircraft','Aeronave'))}<input id="la" maxlength="60" placeholder="${esc(T('e.g. Fenix A320','ex.: Fenix A320'))}"></label>
   <label>${esc(T('Description (optional)','Descrição (opcional)'))}<textarea id="ld" maxlength="600" rows="3"></textarea></label>
   <label>${esc(T('Download link','Link para baixar'))}<input id="lu" type="url" maxlength="490" placeholder="https://"></label>
   <label>${esc(T('Screenshots (1 to 4, JPG or PNG)','Imagens (1 a 4, JPG ou PNG)'))}<input id="li" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>
   <label class="show"><input type="checkbox" id="lok"> ${esc(T('I made this livery or have permission to share it, and I accept the Terms.','Fiz esta livery ou tenho permissão para compartilhá-la, e aceito os Termos.'))}</label>
   <button class="btn primary" id="lsend">${esc(T('Send for review','Enviar para revisão'))}</button>
  </div>
  <div class="mine"><h3>${esc(T('My liveries','Minhas liveries'))}</h3>${dlTotal()}${mine.length?mine.map(l=>`<div class="row"><img src="${esc(pub(l.images[0]||''))}" alt=""><div><b>${esc(l.title)}</b><small>${esc(simName(l.sim))} · ${esc(l.aircraft)}</small>${l.status==='approved'&&l.downloads!=null?`<small class="dlc">${esc(dls(l.downloads))}</small>`:''}${l.status==='rejected'&&l.review_note?`<small class="note">${esc(l.review_note)}</small>`:''}</div><span class="st ${esc(l.status)}">${esc(stLabel(l.status))}</span><a href="#" class="del" data-id="${esc(l.id)}">${esc(T('Delete','Excluir'))}</a></div>`).join(''):`<p class="sub">${esc(T('Nothing sent yet.','Nada enviado ainda.'))}</p>`}</div>
  <div class="links"><a href="#" id="aout">${esc(T('Sign out','Sair'))}</a></div>`+foot);
  wire=()=>{$('asave').onclick=async()=>{const n=val('an').trim();busy(true);const r=await sb.auth.updateUser({data:{name:n}});busy(false);if(r.error)return msg(err(r.error));user=r.data.user;msg(T('Saved.','Salvo.'),true)};
    $('lsend').onclick=send;
    box.querySelectorAll('.del').forEach(a=>a.onclick=async e=>{e.preventDefault();if(!confirmDel(a))return;const l=mine.find(x=>x.id===a.dataset.id);busy(true);
      const r=await sb.from('liveries').delete().eq('id',a.dataset.id);if(!r.error&&l&&l.images.length)await sb.storage.from('livery-images').remove(l.images);busy(false);if(r.error)return msg(err(r.error));await loadMine();profile()});
    $('aout').onclick=async e=>{e.preventDefault();await sb.auth.signOut();user=null;setAcc(false);login()}};wire()}
function confirmDel(a){if(a.dataset.sure)return true;a.dataset.sure='1';a.textContent=T('Click again to delete','Clique de novo para excluir');return false}
async function send(){const title=val('lt').trim(),sim=val('ls'),ac=val('la').trim(),desc=val('ld').trim(),url=val('lu').trim(),files=[...($('li').files||[])];
  const author=((user.user_metadata&&user.user_metadata.name)||val('an')).trim();
  if(!author)return msg(T('Fill in and save your author name first.','Preencha e salve seu nome de autor primeiro.'));
  if(title.length<3)return msg(T('Give the livery a title.','Dê um título para a livery.'));
  if(ac.length<2)return msg(T('Tell which aircraft it is for.','Diga para qual aeronave ela é.'));
  if(!/^https:\/\/\S{4,}$/.test(url))return msg(T('The download link must start with https://','O link para baixar precisa começar com https://'));
  if(!files.length||files.length>4)return msg(T('Choose from 1 to 4 images.','Escolha de 1 a 4 imagens.'));
  if(!$('lok').checked)return msg(T('Confirm that you can share this livery.','Confirme que você pode compartilhar esta livery.'));
  busy(true);msg(T('Uploading images…','Enviando imagens…'),true);const paths=[];
  try{for(const f of files){const b=await shrink(f);const p=`${user.id}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.jpg`;
      const r=await sb.storage.from('livery-images').upload(p,b,{contentType:'image/jpeg',upsert:false});if(r.error)throw r.error;paths.push(p)}
    const r=await sb.from('liveries').insert({author,title,sim,aircraft:ac,description:desc||null,download_url:url,images:paths});if(r.error)throw r.error}
  catch(e){if(paths.length)await sb.storage.from('livery-images').remove(paths);busy(false);
    return msg(/too many pending/.test((e&&e.message)||'')?T('You already have 10 liveries waiting for review.','Você já tem 10 liveries esperando revisão.'):/img/.test((e&&e.message)||'')?T('One of the images could not be read.','Não consegui ler uma das imagens.'):err(e))}
  busy(false);await loadMine();profile();msg(T('Sent! We will review it soon.','Enviada! Vamos revisar em breve.'),true)}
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
document.addEventListener('elg:lang',()=>{if(last){view(last);wire()}});
box.innerHTML='<p class="sub">…</p>';route();
})();
