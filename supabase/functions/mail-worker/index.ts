import {createClient} from 'npm:@supabase/supabase-js@2';
import {json,getAdminClient} from '../_shared/core.ts';

function base64url(bytes){
 let binary=''; for(const b of bytes)binary+=String.fromCharCode(b);
 return btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function b64(value){return base64url(new TextEncoder().encode(value));}
function encodedHeader(value){
 const bytes=new TextEncoder().encode(value);let binary='';for(const x of bytes)binary+=String.fromCharCode(x);
 return `=?UTF-8?B?${btoa(binary)}?=`;
}
async function gmailToken(){
 const r=await fetch('https://oauth2.googleapis.com/token',{
  method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({
   client_id:Deno.env.get('GMAIL_CLIENT_ID')!,client_secret:Deno.env.get('GMAIL_CLIENT_SECRET')!,
   refresh_token:Deno.env.get('GMAIL_REFRESH_TOKEN')!,grant_type:'refresh_token'
  })
 });
 if(!r.ok) throw new Error('No se pudo renovar el token de Gmail');
 const token=await r.json();
 if(!token.access_token) throw new Error('Respuesta OAuth inválida');
 return token.access_token;
}
async function sendGmail(token,to,subject,body){
 const sender=Deno.env.get('GMAIL_FROM')!;
 // Impide inyección de encabezados con entradas almacenadas.
 if(!/^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/.test(sender) ||
    !/^[^\s@\r\n]+@[^\s@\r\n]+\.[^\s@\r\n]+$/.test(to)) throw new Error('Dirección de correo inválida');
 const message=[
  `From: ${sender}`,`To: ${to}`,`Subject: ${encodedHeader(subject)}`,
  'MIME-Version: 1.0','Content-Type: text/plain; charset=UTF-8','Content-Transfer-Encoding: base64',
  '',(() => { const x=b64(body).replace(/-/g,'+').replace(/_/g,'/'); const padded=x+'='.repeat((4-x.length%4)%4); return padded.match(/.{1,76}/g)?.join('\r\n')||''; })()
 ].join('\r\n');
 const r=await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send',{
  method:'POST',headers:{'authorization':`Bearer ${token}`,'content-type':'application/json'},
  body:JSON.stringify({raw:b64(message)})
 });
 if(!r.ok) throw new Error(`Gmail API respondió HTTP ${r.status}`);
 const result=await r.json();
 return String(result.id||'confirmado').slice(0,100);
}

Deno.serve(async(req)=>{
 if(req.method!=='POST') return json({error:'Método no permitido'},405);
 const expected=Deno.env.get('MAIL_DISPATCH_SECRET');
 if(!expected||req.headers.get('x-internal-secret')!==expected) return json({error:'No autorizado'},401);
 const required=['GMAIL_CLIENT_ID','GMAIL_CLIENT_SECRET','GMAIL_REFRESH_TOKEN','GMAIL_FROM'];
 if(required.some(x=>!Deno.env.get(x))) return json({error:'Gmail aún no configurado. Los correos permanecen pendientes.'},503);
 try {
  const admin=getAdminClient(createClient);
  const {data:claimed,error:claimError}=await admin.rpc('claim_notifications',{p_max:15});
  if(claimError) throw claimError;
  if(!claimed?.length) return json({ok:true,procesadas:0});
  let token;
  try{token=await gmailToken();}catch(error){
   for(const n of claimed) await admin.from('notificacion').update({
    estado:n.intentos>=5?'fallida':'pendiente',proximo_intento:new Date(Date.now()+2*60000).toISOString(),
    respuesta:'No se pudo obtener el token OAuth',actualizado_en:new Date().toISOString()
   }).eq('id',n.id);
   throw error;
  }
  let sent=0,failed=0;
  for(const item of claimed){
   try{
    const {data:request,error:reqError}=await admin.from('solicitud')
     .select('folio,comuna,descripcion,urgente,servicio:servicio_id(nombre),cliente:cliente_id(nombre)')
     .eq('id',item.solicitud_id).single();
    if(reqError) throw reqError;
    const folio=`SEF-${String(request.folio).padStart(6,'0')}`;
    const subject=item.tipo==='urgente'?`[URGENTE] Nueva solicitud ${folio}`:`SEFEL: solicitud ${folio} recibida`;
    const body=item.tipo==='urgente'
      ?`SEFEL Ingeniería & Construcción\n\nSe recibió una solicitud URGENTE.\nFolio: ${folio}\nServicio: ${request.servicio?.nombre||'Servicio'}\nComuna: ${request.comuna}\n\nRevisar el panel administrativo para acceder a los antecedentes.\n\nMensaje automático.`
      :`Hola ${request.cliente?.nombre||'cliente'},\n\nRecibimos tu solicitud de cotización en SEFEL Ingeniería & Construcción.\nFolio: ${folio}\nServicio: ${request.servicio?.nombre||'Servicio'}\nComuna: ${request.comuna}\n\nNuestro equipo revisará los antecedentes y te contactará por correo electrónico.\nEste mensaje confirma la recepción, no constituye una cotización aprobada.\n\nSEFEL Ingeniería & Construcción`;
    const remoteId=await sendGmail(token,item.destinatario,subject,body);
    const {error:updateError}=await admin.from('notificacion').update({
     estado:'enviada',enviada_en:new Date().toISOString(),actualizado_en:new Date().toISOString(),respuesta:`Gmail id ${remoteId}`
    }).eq('id',item.id);
    if(updateError) throw updateError;
    sent++;
   }catch(e){
    failed++;
    const attempt=item.intentos||1;
    await admin.from('notificacion').update({
     estado:attempt>=5?'fallida':'pendiente',
     proximo_intento:new Date(Date.now()+Math.min(2**attempt*60000,3600000)).toISOString(),
     respuesta:e instanceof Error?e.message.slice(0,160):'Error temporal',actualizado_en:new Date().toISOString()
    }).eq('id',item.id);
   }
  }
  return json({ok:true,procesadas:claimed.length,enviadas:sent,reintentos:failed});
 }catch(e){console.error('mail-worker',e instanceof Error?e.message:'error');return json({error:'No se pudo ejecutar el despacho; quedan reintentos pendientes.'},500);}
});
