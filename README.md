# SEFEL · Ingeniería & Construcción

Repositorio del sitio web e intranet de **SEFEL**.

## Conexión Supabase

- Proyecto existente: `sefel-web`
- Project ref: `jxnzolkwexymmtsypnix`
- Dirección de API: `https://jxnzolkwexymmtsypnix.supabase.co`
- Autenticación: Supabase Auth; permisos: PostgreSQL RLS
- Base de datos: PostgreSQL, sin credenciales dentro del repositorio
- Almacenamiento: Supabase Storage, buckets separados para portafolio y archivos privados
- Funciones: `submit-request`, `project-access`, `admin-project-code`, `mail-worker`

La **clave pública** (publishable key) es apta para el navegador. Nunca guardar claves `service_role`, `sb_secret`, contraseñas ni secretos Gmail en GitHub o en `config.js`.

## Estado

Se prepara la publicación mediante GitHub Pages. Antes de habilitar formularios reales es obligatorio configurar `ALLOWED_ORIGINS`, Cloudflare Turnstile y secretos de las funciones Supabase. La conexión del administrador existente funciona con Supabase Auth.

## Próximos pasos

1. Subir el frontend completo de SEFEL v7.
2. Habilitar GitHub Pages desde **Settings → Pages → GitHub Actions**.
3. Configurar los dominios permitidos de Supabase y verificar la intranet publicada.
4. Activar CAPTCHA y Gmail OAuth cuando estén disponibles.

No ejecutar la migración inicial sobre el proyecto `sefel-web` existente: ya cuenta con el esquema desplegado.
