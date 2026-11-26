# SEFEL v7 — conexión con tu proyecto de Supabase

## Estado comprobado el 19-11-2026

- Organización: **Proyecto Sefel**
- Proyecto: **sefel-web** (`jxnzolkwexymmtsypnix`)
- Región: **São Paulo, sa-east-1**
- Proyecto activo, cotización inicial de Supabase **US$0/mes** (pueden aplicar límites y cobros por uso/plan).
- **18 tablas** creadas, **5 servicios** de catálogo, **3 buckets** de Storage y **22 políticas de acceso**.
- Operaciones SQL: se han creado `create_request_v4`, `check_and_record_submission`, `change_request_status`, `check_folder_access`, `rotate_project_code` y `claim_notifications`.
- **4 Edge Functions ACTIVAS y desplegadas**: `submit-request`, `project-access`, `admin-project-code`, `mail-worker`. Las funciones mantienen bloqueos de configuración segura hasta que existan los secretos privados.
- **49 índices** de PostgreSQL y 22 políticas RLS aplicadas al esquema inicial.
- **Datos actuales de prueba:** 2 cotizaciones ficticias (SEF-000002 para eliminar y SEF-000003 para actualizar). Ya existe una cuenta administradora confirmada y activa. No reutilices las métricas iniciales de base vacía.

## Acceso al panel

https://supabase.com/dashboard/project/jxnzolkwexymmtsypnix

## Flujo de datos

1. El visitante rellena la solicitud en la web.
2. La función Edge `submit-request` valida el envío y sus adjuntos, limita la cantidad por IP y guarda archivos en `adjuntos`, un bucket privado.
3. PostgreSQL guarda o actualiza `empresa` / `cliente`, registra `solicitud`, genera `folio` y cola en `notificacion`.
4. El personal ingresa con Supabase Auth y solo puede consultar los datos si tiene registro `administrador` activo.
5. El administrador cambia estados; el trigger graba cada transición en `historial_estado`.
6. `mail-worker` enviará el correo por Gmail API cuando haya OAuth y un despacho programado.
7. Las carpetas virtuales usan códigos con hash, caducidad y enlaces firmados del bucket `proyectos`.

## Configuración pendiente para habilitar el formulario público y los correos

**A. Autorización de personal (completada).** Ya tienes una cuenta real confirmada y activa con rol `administrador`. Este SQL es solo una referencia para asignar futuros administradores, no hace falta repetirlo:

```sql
insert into public.administrador (id,nombre,correo,rol,activo)
select id, 'Administrador SEFEL', email, 'administrador', true
from auth.users where email='TU_CORREO@EJEMPLO.COM'
on conflict (id) do update set rol='administrador', activo=true;
```

**B. Edge Functions.** Las cuatro funciones YA están desplegadas y aparecen ACTIVA en Supabase. No hace falta volver a desplegar para la primera prueba. **Sí falta** configurar sus secretos, permisos de origen y CAPTCHA. El código fuente de `supabase/functions` es la referencia v5 original, mientras que las funciones desplegadas contienen comprobaciones adicionales de seguridad (por ejemplo, CAPTCHA obligatorio en `submit-request`). Para posteriores cambios conviene sincronizar el repositorio con las funciones desplegadas antes de sobreescribirlas.

**C. Correo.** En Google Cloud habilita Gmail API; configura OAuth con scope `gmail.send`, consentimiento y un refresh token de una cuenta autorizada. Agrega `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_FROM`, `ADMIN_EMAIL` en Edge Functions > Secrets. El código nunca almacena tokens Gmail en `config.js`.

**D. Anti-spam y origen.** Configura Cloudflare Turnstile (site key pública en `config.js`, secret key privada en Supabase); activa `REQUIRE_TURNSTILE=true`, define `ALLOWED_ORIGINS` con el dominio HTTPS publicado y `ACCESS_HASH_SECRET` como secreto aleatorio de al menos 32 bytes. También configura `MAIL_DISPATCH_SECRET`, distinto al anterior.

**E. Envío diferido.** Configura un cron para invocar `mail-worker` cada minuto con `x-internal-secret`, usando Supabase Vault o un planificador seguro.

**F. Publicar.** `config.js` ya incluye `mode: 'live'`. La intranet real puede usarse ahora con tu cuenta; para publicar el formulario al público, antes configura CAPTCHA, secretos y origen, y prueba los envíos. Después ejecuta `scripts/build_public.sh` y publica únicamente `_public_dist`.

## Verificaciones finales antes de presentar

- Enviar una solicitud de prueba y comprobar su folio en PostgreSQL.
- Iniciar sesión con una cuenta de administrador y confirmar listado/detalle.
- Actualizar estado y verificar `historial_estado` tras recargar.
- Denegar acceso anónimo a clientes/solicitudes y evitar cambios con rol `consulta`.
- Probar carga y lectura de documentos privados.
- Comprobar Gmail realmente recibido y estado `enviada` en `notificacion`.
- Validar formularios, consentimiento, archivos, RUT y anti-spam en el servidor.

**Nota:** esta v7 usa `live` por defecto: Supabase Auth, listado y edición de solicitudes ya son reales. El envío desde formulario público permanece bloqueado hasta completar Turnstile/secretos; Gmail tampoco se ha validado. No confundas el acceso real a intranet con publicación completa del sistema.

## Alertas de Supabase Advisor al 19-11-2026

- Dos funciones auxiliares `is_admin()` y `is_staff()` aparecen con advertencia `SECURITY DEFINER`; están restringidas a usuarios autenticados y devuelven exclusivamente un booleano de pertenencia al personal. Se conservan para consultar permisos evitando recursión en políticas, pero deben revisarse en una auditoría de producción.
- Cinco tablas auxiliares mantienen RLS activada y **sin políticas**, lo que deniega el acceso directo de cliente por diseño.
- Los índices recién creados aparecen *unused* porque la base todavía no tiene uso real. No hay datos de producción que permitan evaluar su rendimiento.

[Revisar auditoría de seguridad](https://supabase.com/dashboard/project/jxnzolkwexymmtsypnix/advisors/security)


## v7 — dos cotizaciones de prueba y permiso de eliminación

| Folio | Propósito | Estado inicial | Acceso |
|---|---|---|---|
| SEF-000002 | Probar **Eliminar prueba** | Nueva | Solo administrador, con confirmación. La política SQL admite únicamente el UUID `29a91750-1dcc-4e34-acb5-6ed73dd14f81` con descripción `[PRUEBA SEFEL]...`. |
| SEF-000003 | Probar **Guardar cambios**, fechas e historial | Nueva | Administrador puede modificar estado; no permite eliminar por la política de prueba. |

Si SEF-000002 ya fue eliminado, no habrá botón para otros folios. Esto es intencional. Para futuras pruebas de eliminación será necesario crear un nuevo caso QA y definir un permiso específico, no habilitar borrado global.
