/* SEFEL v7. Intranet Supabase con eliminación limitada a solicitud QA autorizada. */
(()=>{
 'use strict';
 const cfg=window.SEFEL_CONFIG||{};
 const demo=cfg.mode!=='live';
 const $=id=>document.getElementById(id);
 const all=selector=>[...document.querySelectorAll(selector)];
 const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,match=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[match]));
 const fdate=value=>value?new Intl.DateTimeFormat('es-CL',{dateStyle:'medium'}).format(new Date(value)):'—';
 const isoDay=value=>value?new Date(value+'T12:00:00').toLocaleDateString('es-CL'):'—';
 const folio=n=>`SEF-${String(n).padStart(6,'0')}`;
 const serviceNames={estructuras:'Estructuras metálicas',fabricacion:'Fabricación a medida',obra_civil:'Obra civil',mantencion:'Mantención y reparación',otro:'Otro servicio'};
 const stateLabels={nueva:'Recibida',en_evaluacion:'En evaluación',cotizada:'Cotizada',cerrada:'Cerrada'};
 const dbVersion='sefel-v4-demo-1';
 const baseData={
  requests:[],clients:[],companies:[],emails:[],assets:[],
  projects:[{id:'b21840f1-9323-4d7b-a4b2-a2dc44c1b32b',nombre:'Ejemplo de demostración: estructura para bodega',descripcion:'Proyecto ficticio para probar el portafolio; no corresponde a una obra publicada por SEFEL.',ficha_tecnica:'Estructura metálica · Ejemplo académico',comuna:'Coelemu',estado:'planificado',publicado:true,autoriza_publicacion:true,portada_ruta:null,cliente_id:null,creado_en:new Date().toISOString()}],
  codes:{},folderTries:0,folderUntil:0,nextFolio:1
 };
 const data=loadDemo();
 let sb=null,logged=false,staffRole='administrador',staffEmail='',requests=[],projects=[],clients=[],emails=[],selectedRequest=null;
 let currentView='inicio',currentTab='solicitudes',currentFilter='todas',currentSearch='',turnstileToken='';
 function loadDemo(){try{const v=JSON.parse(localStorage.getItem(dbVersion));return v&&Array.isArray(v.requests)?v:structuredClone(baseData);}catch{return structuredClone(baseData);}}
 function persist(){if(demo)localStorage.setItem(dbVersion,JSON.stringify(data));}
 function message(text,type='error',id='global-alert'){
  const x=$(id);x.textContent=text;x.hidden=false;x.className=`alert ${type}`;
  if(id==='global-alert')x.scrollIntoView({behavior:'smooth',block:'center'});
 }
 function clearMessage(id='global-alert'){$(id).hidden=true;$(id).textContent='';}
 const dateNow=()=>new Date().toISOString();
 const showEmpty=(text)=>`<div class="empty">${escapeHtml(text)}</div>`;
 function formatError(error){return error instanceof Error?error.message:String(error||'Ocurrió un error.');}
 function safeUrl(url){return typeof url==='string'&&(url.startsWith('https://')||(demo&&url.startsWith('data:image/')))?url:'#';}
 function readableBadge(key){
  const labels={nueva:'● Recibida',en_evaluacion:'◷ En evaluación',cotizada:'✓ Cotizada',cerrada:'✓ Cerrada',pendiente:'◷ Pendiente',procesando:'◷ Procesando',enviada:'✓ Enviada',fallida:'✕ Fallida',simulada:'Demo · no enviado'};
  return `<span class="badge ${['fallida'].includes(key)?'red':['pendiente','nueva','procesando','simulada'].includes(key)?'amber':['cotizada','cerrada','enviada'].includes(key)?'green':''}">${escapeHtml(labels[key]||key)}</span>`;
 }
 function showView(name){
  if(!$("view-"+name))return;
  currentView=name;all('.view').forEach(e=>e.classList.toggle('shown',e.id==='view-'+name));
  all('.nav-link').forEach(e=>e.classList.toggle('active',e.dataset.view===name));
  $('navigation').classList.remove('open');$('mobile-menu').setAttribute('aria-expanded','false');
  clearMessage();window.scrollTo({top:0,behavior:'auto'});
  if(name==='portafolio'||name==='inicio')refreshPublic().catch(e=>message(formatError(e)));
  if(name==='admin')displayAuth().catch(e=>message(formatError(e)));
 }
 function rutOk(raw){
  const normalized=String(raw||'').replace(/[.\s]/g,'').toUpperCase();
  if(!/^\d{7,8}-[0-9K]$/.test(normalized))return false;
  const [digits,check]=normalized.split('-');let sum=0,mult=2;
  for(let i=digits.length-1;i>=0;i--){sum+=Number(digits[i])*mult;mult=mult===7?2:mult+1;}
  const n=11-sum%11;return (n===11?'0':n===10?'K':String(n))===check;
 }
 function validateClient(v,files){
  const e={};
  if(v.nombre.trim().length<2||v.nombre.length>120)e.nombre='Ingresa un nombre entre 2 y 120 caracteres.';
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.correo)||v.correo.length>200)e.correo='Ingresa un correo electrónico válido.';
  if(!/^\+?[\d\s()-]{8,22}$/.test(v.telefono)||v.telefono.replace(/\D/g,'').length<8)e.telefono='Ingresa un teléfono válido de al menos 8 dígitos.';
  if(!serviceNames[v.servicio])e.servicio='Selecciona un servicio.';
  if(v.comuna.trim().length<2||v.comuna.length>80)e.comuna='Indica la comuna del proyecto.';
  if(v.descripcion.trim().length<10||v.descripcion.length>4000)e.descripcion='Describe tu solicitud con al menos 10 caracteres.';
  if(v.corporativo&&!rutOk(v.rut_empresa))e.rut_empresa='RUT inválido: revisa el dígito verificador.';
  if(v.corporativo&&v.razon_social.trim().length<2)e.razon_social='Ingresa la razón social.';
  if(!v.acepta_datos)e.acepta_datos='Debes aceptar el tratamiento de datos.';
  const validTypes=['image/jpeg','image/png','application/pdf'];
  if(files.length>3)e.archivos='Se permiten hasta 3 archivos.';
  if(files.reduce((total,f)=>total+f.size,0)>18*1048576)e.archivos='Máximo 18 MB de archivos en total.';
  for(const file of files){if(file.size===0||file.size>10*1048576)e.archivos='Cada archivo debe tener un máximo de 10 MB.';if(!validTypes.includes(file.type)||!/\.(png|jpe?g|pdf)$/i.test(file.name))e.archivos='Solo JPG, PNG y PDF.';}
  return e;
 }
 function getFormValues(){const f=$('request-form');return {
  nombre:f.elements.nombre.value.trim(),correo:f.elements.correo.value.trim().toLowerCase(),
  telefono:f.elements.telefono.value.trim(),servicio:f.elements.servicio.value,
  comuna:f.elements.comuna.value.trim(),descripcion:f.elements.descripcion.value.trim(),
  corporativo:$('req-corporate').checked,rut_empresa:$('req-rut').value.trim(),razon_social:$('req-company').value.trim(),
  orden_compra:$('req-order').value.trim(),centro_costo:$('req-cost').value.trim(),
  urgente:$('req-urgent').checked,acepta_datos:$('req-consent').checked,acepta_correo:$('req-email-ok').checked
 };}
 function formErrors(e){
  all('[data-error]').forEach(x=>{x.textContent=e[x.dataset.error]||'';});
  for(const id of ['nombre','correo','telefono','servicio','comuna','descripcion','rut_empresa','razon_social']){
   const field=$('request-form').elements[id];if(field)field.setAttribute('aria-invalid',String(!!e[id]));
  }
  const first=Object.keys(e)[0];
  const focus=$('request-form').elements[first]||(first==='acepta_datos'?$('req-consent'):first==='archivos'?$('req-files'):null);
  if(focus)focus.focus();
 }
 async function invokeFunction(name,body){
  const {data:result,error}=await sb.functions.invoke(name,{body});
  if(error){let desc=null;try{desc=await error.context?.json();}catch{}throw new Error(desc?.error||error.message);}
  if(result?.error)throw new Error(result.error);
  return result;
 }
 async function createRequest(v,files){
  if(demo){
   const id=crypto.randomUUID(),number=data.nextFolio++;
   let company=null;
   if(v.corporativo){company={id:crypto.randomUUID(),rut_empresa:v.rut_empresa,razon_social:v.razon_social};data.companies.push(company);}
   const client={id:crypto.randomUUID(),nombre:v.nombre,correo:v.correo,telefono:v.telefono,empresa:company};data.clients.push(client);
   const req={id,folio:number,cliente_id:client.id,cliente:client,servicio_id:v.servicio,comuna:v.comuna,descripcion:v.descripcion,urgente:v.urgente,
    estado:'nueva',orden_compra:v.corporativo?v.orden_compra:null,centro_costo:v.corporativo?v.centro_costo:null,
    emitida_en:null,vigencia_hasta:null,creado_en:dateNow(),archivos:files.map(f=>({nombre_original:f.name,tamano_bytes:f.size,ruta_storage:null})),historial:[]};
   data.requests.unshift(req);
   if(v.acepta_correo)data.emails.unshift({id:crypto.randomUUID(),solicitud_id:id,tipo:'confirmacion',destinatario:v.correo,estado:'simulada',intentos:0,creada_en:dateNow()});
   if(v.urgente)data.emails.unshift({id:crypto.randomUUID(),solicitud_id:id,tipo:'urgente',destinatario:'administración (sin correo real)',estado:'simulada',intentos:0,creada_en:dateNow()});
   persist();return {ok:true,folio:number,id,correo_pendiente:false};
  }
  const body=new FormData();
  for(const [key,value] of Object.entries(v))body.set(key,String(value));
  body.set('turnstile_token',turnstileToken);
  for(const file of files)body.append('archivos',file,file.name);
  return invokeFunction('submit-request',body);
 }
 function renderSelectedFiles(){
  const files=[...$('req-files').files];
  $('file-list').innerHTML=files.map(f=>`<li>${escapeHtml(f.name)} — ${(f.size/1048576).toFixed(2)} MB</li>`).join('');
 }
 async function handleSubmit(event){
  event.preventDefault();clearMessage('form-result');
  const values=getFormValues(),files=[...$('req-files').files],errors=validateClient(values,files);
  formErrors(errors);
  if(Object.keys(errors).length){message('Revisa los campos marcados. Se conservaron los datos que ingresaste.','error','form-result');return;}
  const button=$('request-submit');button.disabled=true;button.textContent='Guardando solicitud...';
  try{
   const result=await createRequest(values,files);
   if(demo){message(`✔ Solicitud ${folio(result.folio)} guardada en esta demostración local.\nIMPORTANTE: no se envió ningún correo y no se guardó información en Supabase. Puedes verla en el panel de demostración.`, 'success','form-result');}
   else {message(`✔ Solicitud ${folio(result.folio)} registrada correctamente en Supabase. ${values.acepta_correo?'La confirmación por correo ha quedado programada; su entrega puede tardar unos minutos.':'No solicitaste confirmación por correo.'}`, 'success','form-result');}
   $('request-form').reset();$('corporate-fields').hidden=true;$('file-list').innerHTML='';
   formErrors({});$('form-result').focus();
   if(window.turnstile?.reset)window.turnstile.reset();turnstileToken='';
  }catch(e){message(`No se pudo enviar la solicitud: ${formatError(e)}. No se ha confirmado su registro.`,'error','form-result');}
  finally{button.disabled=false;button.textContent='Enviar solicitud';}
 }
 async function fetchPublicProjects(){
  if(demo)return data.projects.filter(p=>p.publicado&&p.autoriza_publicacion);
  const {data:items,error}=await sb.from('proyecto').select('id,nombre,descripcion,ficha_tecnica,comuna,portada_ruta').eq('publicado',true).eq('autoriza_publicacion',true).order('creado_en',{ascending:false});
  if(error)throw error;return items||[];
 }
 function imageUrl(path){
  if(!path)return null;
  if(demo)return path;
  return sb.storage.from('portafolio').getPublicUrl(path).data.publicUrl;
 }
 function renderPortfolio(items){
  const html=items.map(p=>{
   const image=imageUrl(p.portada_ruta);
   const src=image?safeUrl(image):null;
   return `<article class="project-card"><div class="project-photo">${src&&src!=='#'?`<img src="${escapeHtml(src)}" alt="${escapeHtml(p.nombre)}">`:'▰'}</div><div class="project-content"><h3>${escapeHtml(p.nombre)}</h3><p>${escapeHtml(p.comuna||'Ñuble y Biobío')}</p><p>${escapeHtml(p.ficha_tecnica||p.descripcion||'Proyecto de ingeniería y construcción')}</p>${demo?'<span class="badge amber">Contenido demostrativo</span>':''}</div></article>`;
  }).join('');
  $('public-projects').innerHTML=html||showEmpty('No hay proyectos públicos aún. Cuando SEFEL publique proyectos autorizados aparecerán aquí.');
  $('home-projects').innerHTML=items.slice(0,3).map(p=>{
   const src=imageUrl(p.portada_ruta);return `<article class="project-card"><div class="project-photo">${src&&safeUrl(src)!=='#'?`<img src="${escapeHtml(src)}" alt="${escapeHtml(p.nombre)}">`:'▰'}</div><div class="project-content"><h3>${escapeHtml(p.nombre)}</h3><p>${escapeHtml(p.ficha_tecnica||p.descripcion)}</p>${demo?'<span class="badge amber">Ejemplo ficticio</span>':''}</div></article>`;
  }).join('')||showEmpty('Pronto podrás conocer los proyectos publicados y autorizados de SEFEL.');
 }
 async function refreshPublic(){const items=await fetchPublicProjects();renderPortfolio(items);}
 async function getDemoFolder(code){
  if(Date.now()<data.folderUntil)return {error:'Acceso bloqueado durante 15 minutos.',bloqueado:true};
  const item=data.codes[code];
  if(!item||Date.now()>item.expires){data.folderTries++;if(data.folderTries>=3)data.folderUntil=Date.now()+15*60000;persist();return {error:data.folderUntil>Date.now()?'Acceso bloqueado durante 15 minutos.':`Código incorrecto. Intentos restantes: ${Math.max(0,3-data.folderTries)}.`};}
  const project=data.projects.find(p=>p.id===item.projectId);
  if(!project)return {error:'Proyecto no encontrado.'};
  data.folderTries=0;persist();
  return {ok:true,proyecto:project,fotos:data.assets.filter(a=>a.proyecto_id===project.id&&a.kind==='foto').map(a=>({id:a.id,descripcion:a.descripcion,semana:a.semana,url:a.url||null})),documentos:data.assets.filter(a=>a.proyecto_id===project.id&&a.kind==='documento'&&a.visible_cliente).map(a=>({id:a.id,nombre:a.nombre,tipo:'Documento',url:a.url||null}))};
 }
 function renderFolder(res){
  const p=res.proyecto,photos=res.fotos||[],docs=res.documentos||[];
  $('folder-result').innerHTML=`<div class="card"><span class="badge green">✓ Acceso de solo lectura</span><h2 style="margin-top:16px">${escapeHtml(p.nombre)}</h2><p class="muted">${escapeHtml(p.comuna||'')} · ${escapeHtml(p.estado||'')}</p><p>${escapeHtml(p.descripcion||'')}</p></div><div class="card"><h3>Fotografías de avance</h3><div class="folder-image-grid">${photos.map(x=>`<div class="folder-image">${x.url&&safeUrl(x.url)!=='#'?`<img src="${escapeHtml(safeUrl(x.url))}" alt="${escapeHtml(x.descripcion||'Avance de obra')}">`:'<div class="project-photo">▰</div>'}<p>Semana ${escapeHtml(x.semana??'—')} · ${escapeHtml(x.descripcion||'Fotografía de avance')}</p></div>`).join('')||'<p class="muted">Aún no hay fotos disponibles.</p>'}</div></div><div class="card"><h3>Documentos autorizados</h3>${docs.map(x=>`<div class="folder-document"><span>📄 ${escapeHtml(x.nombre)}</span>${x.url&&safeUrl(x.url)!=='#'?`<a href="${escapeHtml(safeUrl(x.url))}" target="_blank" rel="noopener noreferrer">Abrir documento</a>`:'<span class="muted">Vista demo, sin archivo real</span>'}</div>`).join('')||'<p class="muted">Aún no hay documentos visibles para este proyecto.</p>'}<p class="field-help">${demo?'Demostración local: no usa Storage.':'Los enlaces privados caducan 5 minutos después de la consulta.'}</p></div>`;
  $('folder-entry').hidden=true;$('folder-result').hidden=false;
 }
 async function handleFolder(event){
  event.preventDefault();$('folder-error').textContent='';
  const code=$('folder-code').value.trim().toUpperCase();
  if(!/^[A-HJ-NP-Z2-9]{20}$/.test(code)){$('folder-error').textContent='Ingresa un código válido de 20 caracteres (sin I, O, 0 ni 1).';return;}
  try{const result=demo?await getDemoFolder(code):await invokeFunction('project-access',{codigo:code});if(result.error)throw new Error(result.error);renderFolder(result);}
  catch(e){$('folder-error').textContent=formatError(e);}
 }
 function initSupabase(){
  const ok=typeof window.supabase?.createClient==='function'&&cfg.supabaseUrl&&cfg.publishableKey;
  if(!ok){message('Para usar el modo live configura la URL y la clave pública de Supabase, y sirve el sitio con conexión a Internet.','error');return false;}
  sb=window.supabase.createClient(cfg.supabaseUrl,cfg.publishableKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  return true;
 }
 async function displayAuth(){
  if(demo){$('demo-login').hidden=false;logged=logged===true;}
  else if(!sb) return;
  else{
   const {data:{user},error}=await sb.auth.getUser();
   if(!error&&user){
    const {data:profile}=await sb.from('administrador').select('rol,activo').eq('id',user.id).maybeSingle();
    logged=!!profile?.activo;staffRole=profile?.rol||'consulta';staffEmail=user.email||'';
   }else logged=false;
  }
  $('login-block').hidden=logged;$('admin-block').hidden=!logged;
  if(logged){$('admin-user-line').textContent=demo?'Modo demostración local · sin autenticar':`${staffEmail} · ${staffRole==='consulta'?'Consulta (solo lectura)':'Administrador'}`;all('#tab-proyectos input,#tab-proyectos textarea,#tab-proyectos select,#tab-proyectos button').forEach(x=>x.disabled=staffRole==='consulta');await refreshDashboard();}
 }
 async function signIn(event){
  event.preventDefault();$('login-error').textContent='';
  if(demo){$('login-error').textContent='Usa el botón “Entrar en la demostración local”.';return;}
  if(!sb){$('login-error').textContent='Supabase aún no está configurado.';return;}
  const e=$('login-email').value.trim(),p=$('login-pass').value;
  const {error}=await sb.auth.signInWithPassword({email:e,password:p});
  if(error){$('login-error').textContent='Correo o contraseña incorrectos.';return;}
  await displayAuth();
  if(!logged){await sb.auth.signOut();$('login-error').textContent='Esta cuenta no tiene autorización para ingresar a la intranet.';}
 }
 async function signOut(){if(!demo&&sb)await sb.auth.signOut();logged=false;selectedRequest=null;$('request-detail').hidden=true;$('admin-block').hidden=true;$('login-block').hidden=false;$('login-pass').value='';}
 async function refreshDashboard(){
  if(!logged)return;
  if(demo){requests=[...data.requests];projects=[...data.projects];clients=[...data.clients];emails=[...data.emails];}
  else{
   const [r,p,c,n]=await Promise.all([
    sb.from('solicitud').select('*,cliente:cliente_id(id,nombre,correo,telefono,empresa:empresa_id(rut_empresa,razon_social)),servicio:servicio_id(nombre)').order('creado_en',{ascending:false}).limit(300),
    sb.from('proyecto').select('*').order('creado_en',{ascending:false}).limit(150),
    sb.from('cliente').select('id,nombre,correo,empresa:empresa_id(rut_empresa,razon_social)').order('nombre').limit(500),
    sb.from('notificacion').select('*').order('creada_en',{ascending:false}).limit(300)
   ]);
   for(const response of [r,p,c,n])if(response.error)throw response.error;
   requests=r.data||[];projects=p.data||[];clients=c.data||[];emails=n.data||[];
  }
  renderStats();renderRequests();renderProjects();renderEmails();renderClientChoices();renderAssetProjectChoices();
  if(selectedRequest){const req=requests.find(r=>r.id===selectedRequest);if(req)await viewRequest(req.id);else $('request-detail').hidden=true;}
 }
 function renderStats(){
  const metrics=[['Solicitudes',requests.length],['Recibidas',requests.filter(r=>r.estado==='nueva').length],['En evaluación',requests.filter(r=>r.estado==='en_evaluacion').length],['Urgentes',requests.filter(r=>r.urgente&&r.estado!=='cerrada').length]];
  $('stats').innerHTML=metrics.map(([label,n])=>`<div class="stat"><strong>${n}</strong><span>${label}</span></div>`).join('');
 }
 function deadlineState(req){
  if(req.estado==='cerrada'||!req.vigencia_hasta)return '';
  const days=Math.ceil((new Date(req.vigencia_hasta+'T23:59:59').getTime()-Date.now())/86400000);
  if(days<0)return '<span class="badge red">⚠ Cotización vencida</span>';
  if(days<=3)return `<span class="badge amber">◷ Vence en ${days} día(s)</span>`;
  return '';
 }
 function renderRequests(){
  const entries=requests.filter(r=>(currentFilter==='todas'||r.estado===currentFilter)&&(`${folio(r.folio)} ${r.cliente?.nombre||''} ${r.cliente?.correo||''}`).toLowerCase().includes(currentSearch));
  $('requests-body').innerHTML=entries.map(r=>`<tr><td><strong>${folio(r.folio)}</strong></td><td>${fdate(r.creado_en)}</td><td>${escapeHtml(r.cliente?.nombre||'—')}</td><td>${escapeHtml(serviceNames[r.servicio_id]||r.servicio?.nombre||r.servicio_id)}<br><span class="muted">${escapeHtml(r.comuna||'')}</span></td><td>${r.urgente?'<span class="badge red">⚠ Urgente</span> ':''}${deadlineState(r)}</td><td>${readableBadge(r.estado)}</td><td><button class="btn btn-secondary small" type="button" data-request="${escapeHtml(r.id)}">Detalle</button></td></tr>`).join('')||'<tr><td colspan="7">No se encontraron solicitudes.</td></tr>';
  all('[data-request]').forEach(b=>b.addEventListener('click',()=>viewRequest(b.dataset.request).catch(e=>message(formatError(e)))));
 }
 async function viewRequest(id){
  const r=requests.find(x=>x.id===id);if(!r)return;selectedRequest=id;
  const canWrite=staffRole==='administrador';const canDeleteTest=canWrite&&!demo&&id==='29a91750-1dcc-4e34-acb5-6ed73dd14f81'&&(r.descripcion||'').startsWith('[PRUEBA SEFEL]');let attachments=[],history=[];
  if(demo){attachments=r.archivos||[];history=r.historial||[];}
  else{
   const [a,h]=await Promise.all([
    sb.from('archivo_solicitud').select('*').eq('solicitud_id',id),
    sb.from('historial_estado').select('id,estado_anterior,estado_nuevo,cambiado_en').eq('solicitud_id',id).order('cambiado_en',{ascending:false})
   ]);
   if(a.error||h.error)throw (a.error||h.error);
   attachments=await Promise.all((a.data||[]).map(async x=>{
    const {data:link,error}=await sb.storage.from('adjuntos').createSignedUrl(x.ruta_storage,300);
    return {...x,url:error?null:link?.signedUrl};
   }));history=h.data||[];
  }
  const html=`<div class="admin-toolbar"><div><h3>Detalle ${folio(r.folio)}</h3><p class="muted">Registrada el ${fdate(r.creado_en)}.</p></div><button class="btn btn-secondary small" type="button" id="detail-close">Cerrar detalle</button></div>
   <div class="request-details-grid"><p><strong>Cliente</strong>${escapeHtml(r.cliente?.nombre||'—')}</p><p><strong>Correo</strong>${escapeHtml(r.cliente?.correo||'—')}</p><p><strong>Teléfono</strong>${escapeHtml(r.cliente?.telefono||'—')}</p><p><strong>Empresa</strong>${escapeHtml(r.cliente?.empresa?.razon_social||'Particular')} ${escapeHtml(r.cliente?.empresa?.rut_empresa||'')}</p><p><strong>Servicio</strong>${escapeHtml(serviceNames[r.servicio_id]||r.servicio?.nombre||'—')}</p><p><strong>Comuna</strong>${escapeHtml(r.comuna)}</p><p><strong>Urgente</strong>${r.urgente?'Sí':'No'}</p><p><strong>Estado actual</strong>${stateLabels[r.estado]}</p><p><strong>Orden de compra</strong>${escapeHtml(r.orden_compra||'—')}</p><p><strong>Centro de costo</strong>${escapeHtml(r.centro_costo||'—')}</p></div>
   <div class="detail-section"><h4>Descripción</h4><p>${escapeHtml(r.descripcion)}</p></div>
   <div class="detail-section"><h4>Adjuntos (${attachments.length})</h4>${attachments.map(a=>`<div class="folder-document"><span>📎 ${escapeHtml(a.nombre_original)}</span>${a.url&&safeUrl(a.url)!=='#'?`<a href="${escapeHtml(safeUrl(a.url))}" target="_blank" rel="noopener noreferrer">Abrir (5 min)</a>`:'<span class="muted">'+(demo?'Archivo de demostración':'No disponible')+'</span>'}</div>`).join('')||'<p class="muted">Sin adjuntos.</p>'}</div>
   <div class="detail-section"><h4>Gestionar solicitud</h4><div class="field-grid narrow"><div class="field"><label for="detail-status">Estado</label><select id="detail-status" ${canWrite?'':'disabled'}>${Object.keys(stateLabels).map(k=>`<option value="${k}" ${r.estado===k?'selected':''}>${stateLabels[k]}</option>`).join('')}</select></div><div class="field"><label for="detail-issued">Fecha emisión de cotización</label><input id="detail-issued" type="date" value="${escapeHtml(r.emitida_en||'')}" ${canWrite?'':'disabled'}></div><div class="field"><label for="detail-expiry">Válida hasta</label><input id="detail-expiry" type="date" value="${escapeHtml(r.vigencia_hasta||'')}" ${canWrite?'':'disabled'}></div></div>${canWrite?'<button id="detail-save" type="button" class="btn btn-primary">Guardar cambios</button>':'<p class="muted">Tu perfil solo puede consultar.</p>'}${canDeleteTest?'<button id="detail-delete-test" type="button" class="btn btn-secondary" style="margin-left:12px">Eliminar prueba</button>':''}</div>
   <div class="detail-section"><h4>Historial de estados</h4>${history.map(h=>`<p>${fdate(h.cambiado_en)} · ${escapeHtml(stateLabels[h.estado_anterior]||h.estado_anterior)} → <strong>${escapeHtml(stateLabels[h.estado_nuevo]||h.estado_nuevo)}</strong></p>`).join('')||'<p class="muted">Todavía no hay cambios.</p>'}</div>`;
  $('request-detail').innerHTML=html;$('request-detail').hidden=false;
  $('detail-close').addEventListener('click',()=>{$('request-detail').hidden=true;selectedRequest=null;});
  if(canWrite)$('detail-save').addEventListener('click',()=>saveRequestChanges(id).catch(e=>message(formatError(e))));
  if(canDeleteTest)$('detail-delete-test').addEventListener('click',()=>deleteTestRequest(id).catch(e=>message(formatError(e))));
  $('request-detail').scrollIntoView({behavior:'smooth',block:'start'});
 }
 async function saveRequestChanges(id){
  const r=requests.find(x=>x.id===id);if(!r)return;
  const status=$('detail-status').value,issued=$('detail-issued').value||null,expiry=$('detail-expiry').value||null;
  if(issued&&expiry&&expiry<issued){message('La vigencia no puede ser anterior a la fecha de emisión.');return;}
  const btn=$('detail-save');btn.disabled=true;
  try{
   if(demo){
    const item=data.requests.find(x=>x.id===id);if(item.estado!==status)item.historial.unshift({estado_anterior:item.estado,estado_nuevo:status,cambiado_en:dateNow()});
    item.estado=status;item.emitida_en=issued;item.vigencia_hasta=expiry;persist();
   }else{
    const {error}=await sb.from('solicitud').update({emitida_en:issued,vigencia_hasta:expiry}).eq('id',id);
    if(error)throw error;
    if(status!==r.estado){const result=await sb.rpc('change_request_status',{request_id:id,new_status:status});if(result.error)throw result.error;}
   }
   await refreshDashboard();message(demo?'Cambios guardados en el navegador de demostración.':'Cambios guardados en Supabase y registrados en el historial.','success');
  }finally{btn.disabled=false;}
 }
 async function deleteTestRequest(id){
  // Esta acción solamente funciona para el folio SEF-000002, creado para QA.
  const qaId='29a91750-1dcc-4e34-acb5-6ed73dd14f81';
  const r=requests.find(x=>x.id===id);
  if(demo||staffRole!=='administrador'||id!==qaId||!r||!(r.descripcion||'').startsWith('[PRUEBA SEFEL]'))throw new Error('Solo se permite eliminar la cotización de prueba autorizada.');
  if(!window.confirm('¿Eliminar definitivamente '+folio(r.folio)+'? Esta cotización de PRUEBA desaparecerá del panel y la operación no se puede deshacer.'))return;
  const btn=$('detail-delete-test');if(btn)btn.disabled=true;
  try{
   const {data:deleted,error}=await sb.from('solicitud').delete().eq('id',qaId).select('id,folio');
   if(error)throw error;
   if(!deleted?.length)throw new Error('Supabase no autorizó la eliminación. Verifica tu sesión y las políticas RLS.');
   selectedRequest=null;$('request-detail').hidden=true;
   await refreshDashboard();message('Cotización de prueba '+folio(r.folio)+' eliminada de Supabase.','success');
  }finally{if(btn)btn.disabled=false;}
 }
 function renderClientChoices(){
  const old=$('project-client').value;
  $('project-client').innerHTML='<option value="">Sin cliente asociado</option>'+clients.map(c=>`<option value="${escapeHtml(c.id)}">${escapeHtml(c.nombre)} · ${escapeHtml(c.correo)}</option>`).join('');
  if(old)$('project-client').value=old;
 }
 function renderProjects(){
  $('project-list').innerHTML=projects.map(p=>`<div class="project-list-item"><div><h4>${escapeHtml(p.nombre)}</h4><p>${escapeHtml(p.comuna||'—')} · ${p.publicado?'Publicado':'Privado'} ${p.autoriza_publicacion?'· autorizado':''}</p></div>${staffRole==='administrador'?`<div class="button-row"><button class="btn btn-secondary small" data-edit-project="${escapeHtml(p.id)}" type="button">Editar</button><button class="btn btn-secondary small" data-delete-project="${escapeHtml(p.id)}" type="button">Eliminar</button></div>`:''}</div>`).join('')||showEmpty('No hay proyectos todavía.');
  all('[data-edit-project]').forEach(b=>b.addEventListener('click',()=>editProject(b.dataset.editProject)));
  all('[data-delete-project]').forEach(b=>b.addEventListener('click',()=>deleteProject(b.dataset.deleteProject).catch(e=>message(formatError(e)))));
 }
 async function deleteProject(id){
  if(staffRole!=='administrador')return;
  const p=projects.find(p=>p.id===id);if(!p)return;
  if(!window.confirm(`¿Eliminar el proyecto “${p.nombre}”? Se perderán sus fotos, documentos y códigos de acceso.`))return;
  if(demo){
   data.projects=data.projects.filter(x=>x.id!==id);
   data.assets=data.assets.filter(x=>x.proyecto_id!==id);
   for(const key of Object.keys(data.codes))if(data.codes[key].projectId===id)delete data.codes[key];
   persist();
  }else{
   const [photos,docs]=await Promise.all([
    sb.from('foto_proyecto').select('ruta_storage').eq('proyecto_id',id),
    sb.from('documento_proyecto').select('ruta_storage').eq('proyecto_id',id)
   ]);
   if(photos.error||docs.error)throw photos.error||docs.error;
   const privatePaths=[...(photos.data||[]),...(docs.data||[])].map(x=>x.ruta_storage);
   const {error}=await sb.from('proyecto').delete().eq('id',id);
   if(error)throw error;
   if(privatePaths.length)await sb.storage.from('proyectos').remove(privatePaths);
   if(p.portada_ruta)await sb.storage.from('portafolio').remove([p.portada_ruta]);
  }
  resetProjectForm();await refreshDashboard();await refreshPublic();
  message('Proyecto eliminado. Ya no aparece en el portafolio.','success');
 }
 function editProject(id){
  const p=projects.find(p=>p.id===id);if(!p)return;
  $('project-id').value=p.id;$('project-name').value=p.nombre;$('project-comuna').value=p.comuna||'';
  $('project-description').value=p.descripcion||'';$('project-spec').value=p.ficha_tecnica||'';
  $('project-client').value=p.cliente_id||'';$('project-authorized').checked=!!p.autoriza_publicacion;$('project-public').checked=!!p.publicado;
  $('project-feedback').textContent='Editando el proyecto seleccionado.';$('project-form').scrollIntoView({behavior:'smooth'});
 }
 function resetProjectForm(){$('project-form').reset();$('project-id').value='';$('project-feedback').textContent='';}
 async function saveProject(event){
  event.preventDefault();$('project-feedback').textContent='';
  if(staffRole!=='administrador')return;
  const originalId=$('project-id').value||null;
  const value={nombre:$('project-name').value.trim(),comuna:$('project-comuna').value.trim(),descripcion:$('project-description').value.trim(),ficha_tecnica:$('project-spec').value.trim(),cliente_id:$('project-client').value||null,autoriza_publicacion:$('project-authorized').checked,publicado:$('project-public').checked,actualizado_en:dateNow()};
  const file=$('project-cover').files[0];
  if(!value.nombre){$('project-feedback').textContent='Debes indicar un nombre.';return;}
  if(value.publicado&&!value.autoriza_publicacion){$('project-feedback').textContent='No puedes publicar sin autorización del cliente.';return;}
  if(file&&(file.size>10485760||!['image/jpeg','image/png','image/webp'].includes(file.type))){$('project-feedback').textContent='La portada debe ser JPG, PNG o WebP de hasta 10 MB.';return;}
  try{
   let savedId=originalId;
   if(demo){
    if(!savedId)savedId=crypto.randomUUID();
    const index=data.projects.findIndex(x=>x.id===savedId);
    const record={...value,id:savedId,creado_en:index>=0?data.projects[index].creado_en:dateNow(),portada_ruta:index>=0?data.projects[index].portada_ruta:null};
    if(file){if(file.size>800000)throw new Error('Para mantener la demo ligera, la portada debe ser inferior a 800 KB. En Supabase admite 10 MB.');record.portada_ruta=await fileToDataUrl(file);}
    if(index>=0)data.projects[index]=record;else data.projects.push(record);persist();
   }else{
    const record=originalId?{...value,id:originalId}:value;
    const {data:saved,error}=await sb.from('proyecto').upsert(record).select('id').single();
    if(error)throw error;savedId=saved.id;
    if(file){
     const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
     const path=`portadas/${savedId}/${crypto.randomUUID()}.${ext}`;
     const {error:uploadError}=await sb.storage.from('portafolio').upload(path,file,{upsert:false,contentType:file.type});
     if(uploadError)throw uploadError;
     const {error:updateError}=await sb.from('proyecto').update({portada_ruta:path}).eq('id',savedId);
     if(updateError)throw updateError;
    }
   }
   resetProjectForm();await refreshDashboard();await refreshPublic();message(demo?'Proyecto guardado y actualizado en el prototipo local.':'Proyecto guardado en Supabase; el portafolio público se actualizó.','success');
  }catch(e){$('project-feedback').textContent=formatError(e);}
 }
 function fileToDataUrl(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('No se pudo leer el archivo.'));reader.readAsDataURL(file);});}
 function renderAssetProjectChoices(){
  const prior=$('assets-project').value;
  $('assets-project').innerHTML='<option value="">Selecciona un proyecto</option>'+projects.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(p.nombre)}</option>`).join('');
  if(prior&&projects.some(p=>p.id===prior))$('assets-project').value=prior;
  renderAssets();
 }
 async function renderAssets(){
  const id=$('assets-project').value;
  if(!id){$('assets-list').innerHTML='<p class="muted">Selecciona un proyecto para consultar sus archivos.</p>';return;}
  if(demo){const records=data.assets.filter(a=>a.proyecto_id===id);$('assets-list').innerHTML=records.map(a=>`<div class="asset-item">📎 ${escapeHtml(a.nombre||a.descripcion||'Archivo')} · ${a.kind==='foto'?'Foto':'Documento'} ${a.visible_cliente?'· visible al cliente':''}</div>`).join('')||'<p class="muted">Sin archivos.</p>';return;}
  const [p,d]=await Promise.all([sb.from('foto_proyecto').select('*').eq('proyecto_id',id),sb.from('documento_proyecto').select('*').eq('proyecto_id',id)]);
  if(p.error||d.error){$('assets-list').textContent='No se pudo consultar los archivos.';return;}
  const items=[...(p.data||[]).map(a=>({name:a.descripcion||'Foto de avance',type:'Foto'})),...(d.data||[]).map(a=>({name:a.nombre,type:a.visible_cliente?'Documento visible':'Documento privado'}))];
  $('assets-list').innerHTML=items.map(a=>`<div class="asset-item">📎 ${escapeHtml(a.name)} · ${a.type}</div>`).join('')||'<p class="muted">Sin archivos.</p>';
 }
 async function uploadAsset(){
  if(staffRole!=='administrador')return;
  const id=$('assets-project').value,kind=$('assets-kind').value,file=$('assets-file').files[0];
  if(!id||!file){message('Selecciona un proyecto y un archivo.');return;}
  if(file.size>10485760||file.size===0||!['image/jpeg','image/png','application/pdf'].includes(file.type)){message('El archivo debe ser JPG, PNG o PDF y pesar como máximo 10 MB.');return;}
  if(kind==='foto'&&file.type==='application/pdf'){message('Una fotografía de avance debe ser JPG o PNG.');return;}
  const visible=$('assets-visible').checked;
  try{
   if(demo){
    if(file.size>800000)throw new Error('Para la demo local el archivo debe pesar menos de 800 KB; Supabase admite 10 MB.');
    const url=await fileToDataUrl(file);
    data.assets.push({id:crypto.randomUUID(),proyecto_id:id,kind,nombre:file.name,descripcion:file.name,semana:Number($('assets-week').value)||1,visible_cliente:visible,url});persist();
   }else{
    const ext=file.type==='image/png'?'png':file.type==='image/jpeg'?'jpg':'pdf';
    const path=`carpetas/${id}/${crypto.randomUUID()}.${ext}`;
    const {error:uploadError}=await sb.storage.from('proyectos').upload(path,file,{upsert:false,contentType:file.type});
    if(uploadError)throw uploadError;
    const tbl=kind==='foto'?'foto_proyecto':'documento_proyecto';
    const row=kind==='foto'?{proyecto_id:id,ruta_storage:path,descripcion:file.name,semana:Number($('assets-week').value)||1,es_avance:true}:{proyecto_id:id,ruta_storage:path,nombre:file.name,tipo:'documento',visible_cliente:visible};
    const {error:saveError}=await sb.from(tbl).insert(row);
    if(saveError){await sb.storage.from('proyectos').remove([path]);throw saveError;}
   }
   $('assets-file').value='';await renderAssets();message(demo?'Archivo registrado solo en la demostración local.':'Archivo guardado en Storage privado, con permisos por proyecto.','success');
  }catch(e){message(formatError(e));}
 }
 async function generateCode(){
  if(staffRole!=='administrador')return;
  const id=$('assets-project').value;
  if(!id){message('Selecciona un proyecto antes de generar un código.');return;}
  try{
   let res;
   if(demo){
    const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',bytes=new Uint8Array(20);crypto.getRandomValues(bytes);
    const code=[...bytes].map(n=>alphabet[n&31]).join('');
    for(const key of Object.keys(data.codes))if(data.codes[key].projectId===id)delete data.codes[key];
    const expires=Date.now()+90*86400000;data.codes[code]={projectId:id,expires};persist();res={codigo:code,expira_en:new Date(expires).toISOString()};
   }else{res=await invokeFunction('admin-project-code',{proyecto_id:id});}
   $('generated-code').hidden=false;
   $('generated-code').innerHTML=`<p><strong>${escapeHtml(res.codigo)}</strong></p><p>Vigente hasta el ${fdate(res.expira_en)}. Copia y comparte este código con el cliente por un canal privado. El código anterior deja de servir.</p><button class="btn btn-secondary small" type="button" id="copy-code">Copiar código</button>${demo?'<p class="muted">Demostración: el código se guarda en el navegador. Producción: solo se almacena su hash.</p>':''}`;
   $('copy-code').addEventListener('click',()=>navigator.clipboard?.writeText(res.codigo).catch(()=>{}));
  }catch(e){message(formatError(e));}
 }
 function renderEmails(){
  $('email-body').innerHTML=emails.map(n=>{
   const req=requests.find(r=>r.id===n.solicitud_id);
   return `<tr><td>${req?folio(req.folio):'—'}</td><td>${n.tipo==='urgente'?'Alerta urgente':'Confirmación'}</td><td>${escapeHtml(n.destinatario)}</td><td>${readableBadge(n.estado)}</td><td>${n.intentos||0}</td><td>${fdate(n.creada_en)}</td></tr>`;
  }).join('')||'<tr><td colspan="6">Sin notificaciones registradas.</td></tr>';
 }
 function showAdminTab(tab){currentTab=tab;all('[data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));for(const item of ['solicitudes','proyectos','correos'])$('tab-'+item).hidden=item!==tab;}
 function setupTurnstile(){
  if(demo||!cfg.turnstileSiteKey)return;
  const el=$('turnstile-container');el.hidden=false;
  window.onSefelTurnstile=()=>window.turnstile.render(el,{sitekey:cfg.turnstileSiteKey,callback:token=>{turnstileToken=token},'expired-callback':()=>{turnstileToken=''}});
  const s=document.createElement('script');s.async=true;s.defer=true;s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?onload=onSefelTurnstile&render=explicit';document.head.appendChild(s);
 }
 function attachEvents(){
  all('[data-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
  all('[data-service]').forEach(b=>b.addEventListener('click',()=>{$('req-service').value=b.dataset.service;showView('cotizar');}));
  $('mobile-menu').addEventListener('click',()=>{const o=$('navigation').classList.toggle('open');$('mobile-menu').setAttribute('aria-expanded',String(o));});
  $('req-corporate').addEventListener('change',e=>{$('corporate-fields').hidden=!e.target.checked;});
  $('req-files').addEventListener('change',renderSelectedFiles);
  $('request-form').addEventListener('submit',handleSubmit);
  $('request-form').addEventListener('reset',()=>setTimeout(()=>{formErrors({});$('file-list').innerHTML='';$('corporate-fields').hidden=true;},0));
  $('folder-form').addEventListener('submit',handleFolder);
  $('login-form').addEventListener('submit',signIn);
  $('demo-login').addEventListener('click',()=>{logged=true;staffRole='administrador';displayAuth().catch(e=>message(formatError(e)));});
  $('logout').addEventListener('click',()=>signOut().catch(e=>message(formatError(e))));
  $('status-filter').addEventListener('change',e=>{currentFilter=e.target.value;renderRequests();});
  $('request-search').addEventListener('input',e=>{currentSearch=e.target.value.trim().toLowerCase();renderRequests();});
  $('refresh-requests').addEventListener('click',()=>refreshDashboard().catch(e=>message(formatError(e))));
  all('[data-tab]').forEach(b=>b.addEventListener('click',()=>showAdminTab(b.dataset.tab)));
  $('project-form').addEventListener('submit',saveProject);
  $('project-reset').addEventListener('click',resetProjectForm);
  $('assets-project').addEventListener('change',()=>{$('generated-code').hidden=true;renderAssets();});
  $('upload-asset').addEventListener('click',uploadAsset);
  $('generate-code').addEventListener('click',generateCode);
 }
 function init(){
  attachEvents();
  if(demo){$('environment-banner').textContent='MODO DEMOSTRACIÓN LOCAL — Guardado solo en este navegador. Sin Supabase real, sin autenticación y sin envío de correos.';$('demo-login').hidden=false;}
  else{const connected=initSupabase();$('environment-banner').textContent=connected?'SEFEL · Entorno conectado a Supabase':'CONFIGURACIÓN INCOMPLETA — Supabase no está conectado';if(connected)setupTurnstile();}
  refreshPublic().catch(e=>message(formatError(e)));
  if(location.hash.startsWith('#')){const desired=location.hash.slice(1);if($('view-'+desired))showView(desired);}
 }
 init();
})();
