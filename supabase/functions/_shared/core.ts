// Utilidades puras: reutilizadas por Edge Functions y pruebas Node.
export const MAX_FILE = 10 * 1024 * 1024;
export const MAX_TOTAL = 18 * 1024 * 1024;
export const SERVICE_IDS = ['estructuras','fabricacion','obra_civil','mantencion','otro'];
export const FILE_MIMES = ['image/jpeg','image/png','application/pdf'];

export function validEmail(value) {
 return typeof value === 'string' && value.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
export function rutNormalized(value) {
 const cleaned = String(value ?? '').replace(/[.\s]/g,'').toUpperCase();
 if (!/^\d{7,8}-[0-9K]$/.test(cleaned)) return null;
 const [number,check] = cleaned.split('-');
 let sum=0, factor=2;
 for (let i=number.length-1;i>=0;i--) {
  sum += Number(number[i])*factor;
  factor = factor===7 ? 2 : factor+1;
 }
 const remainder=11-(sum%11);
 const dv=remainder===11?'0':remainder===10?'K':String(remainder);
 return dv===check ? cleaned : null;
}
export function validateRequest(data) {
 const e={};
 if (typeof data.nombre!=='string'||data.nombre.trim().length<2||data.nombre.trim().length>120) e.nombre='Escribe un nombre de 2 a 120 caracteres.';
 if (!validEmail(data.correo)) e.correo='Ingresa un correo válido.';
 if (typeof data.telefono!=='string'||!/^\+?[\d\s()-]{8,22}$/.test(data.telefono.trim()) || data.telefono.replace(/\D/g,'').length<8) e.telefono='Ingresa un teléfono de al menos 8 dígitos.';
 if (!SERVICE_IDS.includes(data.servicio)) e.servicio='Selecciona un servicio válido.';
 if (typeof data.comuna!=='string'||data.comuna.trim().length<2||data.comuna.trim().length>80) e.comuna='Indica la comuna de la obra.';
 if (typeof data.descripcion!=='string'||data.descripcion.trim().length<10||data.descripcion.trim().length>4000) e.descripcion='La descripción debe tener entre 10 y 4.000 caracteres.';
 if (data.acepta_datos !== true) e.acepta_datos='Debes aceptar el uso de tus datos para gestionar el contacto.';
 if (data.corporativo===true) {
  if (!rutNormalized(data.rut_empresa)) e.rut_empresa='El RUT no supera la validación de dígito verificador.';
  if (typeof data.razon_social!=='string'||data.razon_social.trim().length<2||data.razon_social.trim().length>200) e.razon_social='Ingresa la razón social.';
 }
 if (data.orden_compra && String(data.orden_compra).length>100) e.orden_compra='Máximo 100 caracteres.';
 if (data.centro_costo && String(data.centro_costo).length>100) e.centro_costo='Máximo 100 caracteres.';
 return e;
}
export function sniffMime(bytes) {
 if (bytes.length>=3 && bytes[0]===0xff && bytes[1]===0xd8 && bytes[2]===0xff) return 'image/jpeg';
 if (bytes.length>=8 && [137,80,78,71,13,10,26,10].every((x,i)=>bytes[i]===x)) return 'image/png';
 if (bytes.length>=5 && [37,80,68,70,45].every((x,i)=>bytes[i]===x)) return 'application/pdf';
 return null;
}
export function safeName(name) { return String(name).replace(/[\\/\r\n\0<>]/g,'_').slice(0,160); }
export function randomCode(length=20) {
 // 32 caracteres = 5 bits/byte. Evita sesgo de módulo y confusiones 0/O.
 const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const out=new Uint8Array(length);
 crypto.getRandomValues(out);
 return [...out].map(x=>alphabet[x&31]).join('');
}
export async function keyedHash(secret,value) {
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(value)));
 return [...bytes].map(b=>b.toString(16).padStart(2,'0')).join('');
}
export function json(data,status=200,headers={}) {
 return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store',...headers}});
}
export function getCors(req) {
 const origin=req.headers.get('origin')||'';
 const allowed=(Deno.env.get('ALLOWED_ORIGINS')||'').split(',').map(s=>s.trim()).filter(Boolean);
 return {
  'access-control-allow-origin':allowed.includes(origin)?origin:'null',
  'access-control-allow-methods':'POST, OPTIONS',
  'access-control-allow-headers':'authorization,apikey,content-type,x-client-info,x-internal-secret',
  'vary':'Origin'
 };
}
export function isAllowedOrigin(req) {
 const o=req.headers.get('origin');
 const allow=(Deno.env.get('ALLOWED_ORIGINS')||'').split(',').map(s=>s.trim());
 return !o||allow.includes(o);
}
export function getAdminClient(createClient) {
 const url=Deno.env.get('SUPABASE_URL');
 const key=Deno.env.get('SUPABASE_SECRET_KEY')||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!key) throw new Error('Falta configuración privada de Supabase');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
export function clientIp(req) {
 // En despliegue Supabase, los headers de proxy se proporcionan por infraestructura.
 return (req.headers.get('cf-connecting-ip')||req.headers.get('x-real-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown').trim();
}
