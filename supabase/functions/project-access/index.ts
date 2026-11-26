import {createClient} from 'npm:@supabase/supabase-js@2';
import {json,getCors,isAllowedOrigin,getAdminClient,keyedHash,clientIp} from '../_shared/core.ts';
Deno.serve(async(req)=>{
 const cors=getCors(req);
 if(req.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST') return json({error:'Método no permitido'},405,cors);
 if(!isAllowedOrigin(req)) return json({error:'Origen no autorizado'},403,cors);
 try {
  const secret=Deno.env.get('ACCESS_HASH_SECRET');
  if(!secret) return json({error:'Servicio aún no configurado.'},503,cors);
  const data=await req.json();
  const code=String(data.codigo||'').trim().toUpperCase();
  if(!/^[A-HJ-NP-Z2-9]{20}$/.test(code)) return json({error:'El código debe tener 20 caracteres.'},422,cors);
  const admin=getAdminClient(createClient);
  const hash=await keyedHash(secret,`codigo:${code}`);
  const ip=await keyedHash(secret,`carpeta:${clientIp(req)}`);
  const {data:decision,error}=await admin.rpc('check_folder_access',{p_code_hash:hash,p_ip_hash:ip});
  if(error) throw error;
  if(!decision.ok) return json({error:decision.bloqueado?'Acceso bloqueado durante 15 minutos.':'Código incorrecto o vencido.',bloqueado:!!decision.bloqueado,restantes:decision.restantes??0},decision.bloqueado?429:403,cors);
  const id=decision.proyecto_id;
  const {data:project,error:projectError}=await admin.from('proyecto').select('id,nombre,descripcion,comuna,estado,actualizado_en').eq('id',id).single();
  if(projectError) throw projectError;
  const [{data:photos,error:photoErr},{data:docs,error:docErr}]=await Promise.all([
   admin.from('foto_proyecto').select('id,descripcion,semana,ruta_storage,subida_en').eq('proyecto_id',id).order('subida_en',{ascending:false}),
   admin.from('documento_proyecto').select('id,nombre,tipo,ruta_storage').eq('proyecto_id',id).eq('visible_cliente',true)
  ]);
  if(photoErr||docErr) throw (photoErr||docErr);
  const files=[...(photos||[]),...(docs||[])];
  const links=new Map();
  await Promise.all(files.map(async(f)=>{
   const {data:signed,error:signError}=await admin.storage.from('proyectos').createSignedUrl(f.ruta_storage,300);
   if(!signError) links.set(f.ruta_storage,signed.signedUrl);
  }));
  return json({ok:true,proyecto:project,
   fotos:(photos||[]).filter(p=>links.has(p.ruta_storage)).map(p=>({id:p.id,descripcion:p.descripcion,semana:p.semana,url:links.get(p.ruta_storage)})),
   documentos:(docs||[]).filter(d=>links.has(d.ruta_storage)).map(d=>({id:d.id,nombre:d.nombre,tipo:d.tipo,url:links.get(d.ruta_storage)})),
   enlaces_expiran_segundos:300},200,cors);
 }catch(e){console.error('project-access',e instanceof Error?e.message:'fallo');return json({error:'No se pudo consultar la carpeta.'},500,cors);}
});
