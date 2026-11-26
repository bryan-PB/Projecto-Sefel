import {createClient} from 'npm:@supabase/supabase-js@2';
import {json,getCors,isAllowedOrigin,getAdminClient,keyedHash,randomCode} from '../_shared/core.ts';
Deno.serve(async(req)=>{
 const cors=getCors(req);
 if(req.method==='OPTIONS') return new Response(null,{status:204,headers:cors});
 if(req.method!=='POST') return json({error:'Método no permitido'},405,cors);
 if(!isAllowedOrigin(req)) return json({error:'Origen no autorizado'},403,cors);
 try {
  const authorization=req.headers.get('authorization')||'';
  const token=authorization.startsWith('Bearer ')?authorization.slice(7):'';
  if(!token) return json({error:'Debes iniciar sesión.'},401,cors);
  const admin=getAdminClient(createClient);
  const {data:{user},error:userError}=await admin.auth.getUser(token);
  if(userError||!user) return json({error:'Sesión inválida.'},401,cors);
  const {data:staff}=await admin.from('administrador').select('rol,activo').eq('id',user.id).maybeSingle();
  if(!staff?.activo||staff.rol!=='administrador') return json({error:'Sin permiso.'},403,cors);
  const body=await req.json();
  if(!/^[0-9a-f-]{36}$/i.test(String(body.proyecto_id||''))) return json({error:'Identificador de proyecto inválido.'},422,cors);
  const id=String(body.proyecto_id);
  const {data:project}=await admin.from('proyecto').select('id').eq('id',id).maybeSingle();
  if(!project) return json({error:'Proyecto no encontrado.'},404,cors);
  const secret=Deno.env.get('ACCESS_HASH_SECRET');
  if(!secret) return json({error:'Servidor sin configurar.'},503,cors);
  const code=randomCode(20);
  const hash=await keyedHash(secret,`codigo:${code}`);
  const expires=new Date(Date.now()+90*24*3600000).toISOString();
  // Transacción PostgreSQL: desactivación + alta son atómicas.
  const {error:rotationError}=await admin.rpc('rotate_project_code',{
   p_project_id:id,p_code_hash:hash,p_expira_en:expires
  });
  if(rotationError) throw rotationError;
  return json({ok:true,codigo:code,expira_en:expires},200,cors);
 }catch(e){console.error('admin-project-code',e instanceof Error?e.message:'fallo');return json({error:'No se pudo generar el código.'},500,cors);}
});
