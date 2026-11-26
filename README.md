# SEFEL · Ingeniería & Construcción — Sitio e Intranet (v7)

Sitio web corporativo e intranet de SEFEL. El frontend utiliza **HTML, CSS y JavaScript**, y los datos permanecen en **Supabase PostgreSQL, Auth y Storage**.

## Enlaces

- [Proyecto Supabase `sefel-web`](https://supabase.com/dashboard/project/jxnzolkwexymmtsypnix)
- [GitHub Pages](https://bryan-pb.github.io/Projecto-Sefel/) — funcionará cuando habilites **Settings → Pages → Source: GitHub Actions** y el despliegue finalice
- [Estado de GitHub Actions](https://github.com/bryan-PB/Projecto-Sefel/actions)
- [Configuración de la integración de Supabase con GitHub](https://supabase.com/dashboard/project/jxnzolkwexymmtsypnix/settings/integrations)

## Arquitectura

```text
Página GitHub Pages ──HTTPS──> Supabase Auth (intranet)
                   ├───────> PostgreSQL / RLS (cotizaciones, proyectos)
                   ├───────> Storage (imágenes y documentos)
                   └── Edge Functions → Gmail API (pendiente de configurar)
```

`config.js` contiene solamente la URL y la **publishable key** de Supabase; ambas son públicas por diseño. Las credenciales privadas deben permanecer en el panel **Supabase → Edge Functions → Secrets** y nunca en GitHub. Las pruebas actuales confirman el acceso administrativo, pero el formulario de cotizaciones **no está habilitado públicamente** hasta completar CAPTCHA y secretos del servidor.

## Publicar la web desde GitHub

1. Ve a **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. En **Actions** revisa el workflow **SEFEL · Verificar y publicar GitHub Pages**. Si ya terminó antes de configurar Pages, ejecuta **Run workflow**.
3. Abre la URL de Pages indicada arriba. El sitio tiene rutas relativas para funcionar bajo `/Projecto-Sefel/`.
4. Ingresa a **Intranet** con el usuario administrador ya existente en Supabase Auth. No se crea ninguna nueva cuenta por publicar el sitio.
5. Para recuperación de contraseña o enlaces OAuth, agrega en **Supabase → Authentication → URL Configuration** tanto la URL de Pages como `http://localhost:8000` como destinos permitidos; no cambia contraseñas existentes.

`_public_dist` se construye en Actions con `scripts/build_public.sh`, que copia exclusivamente archivos de web. El código de backend y las pruebas quedan en el repositorio, **fuera del sitio publicado**. GitHub Pages no interpreta los encabezados `_headers`; para cabeceras HTTP como CSP utiliza otro hosting o un proxy adicional.

## Habilitar recepción de cotizaciones (pendiente)

Necesitas configurar en **Supabase → Edge Functions → Secrets**:

- `ALLOWED_ORIGINS=https://bryan-pb.github.io,http://localhost:8000` (orígenes, no rutas)
- `ACCESS_HASH_SECRET` aleatorio de **32 bytes o más**, privado
- `REQUIRE_TURNSTILE=true` y `TURNSTILE_SECRET` de Cloudflare
- `ADMIN_EMAIL` para alertas urgentes

Agrega la `turnstileSiteKey` pública del mismo widget Cloudflare en `config.js`. Nunca desactives CAPTCHA en `submit-request` para un sitio público. **No uses `REQUIRE_TURNSTILE=false`: la función actual está diseñada para fallar cerrada cuando falta CAPTCHA.**

Gmail requiere por separado `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET`, `GMAIL_REFRESH_TOKEN`, `GMAIL_FROM` y `MAIL_DISPATCH_SECRET` y un programador seguro para `mail-worker`. Las solicitudes se guardan en la base; el correo se procesa de modo independiente cuando la autorización esté terminada.

## Integración nativa Supabase ↔ GitHub (opcional y separada de Pages)

1. Abre [Supabase Integrations](https://supabase.com/dashboard/project/jxnzolkwexymmtsypnix/settings/integrations).
2. En **GitHub Integration**, pulsa **Authorize GitHub**, autoriza Supabase y selecciona `bryan-PB/Projecto-Sefel`.
3. Configura **Working directory: `.`** porque el directorio `supabase/` está en la raíz.
4. **Mantén desactivados por ahora `Deploy to production` y `Automatic branching`**. La migración inicial en `supabase/migrations/` es una copia histórica del esquema usado durante el prototipo; la base real ya existe y contiene migraciones posteriores. Antes de sincronizar producción hay que obtener un *baseline* desde el servidor con Supabase CLI y reconciliar el historial. Las ramas de desarrollo pueden generar cargos adicionales.

Importante: **el código fuente de Edge Functions que está en GitHub NO está conectado a un despliegue automático en Supabase** hasta activar y verificar esa integración. Nunca ejecutes `supabase db push` sin revisar antes el historial real, ya que la migración inicial pretende crear tablas existentes.

## Desarrollar localmente

```bash
python -m http.server 8000
```

Luego visita `http://localhost:8000` y revisa la conexión en `config.js` (`mode: 'live'`). Las pruebas unitarias funcionan con:

```bash
node --experimental-strip-types --test tests/validaciones.test.mjs
```

Para pruebas visuales opcionales: Python + Playwright + Chromium. Nunca publiques el contenido de `.env` o `supabase/.env.local`.

## Archivos

- `index.html`, `styles.css`, `app.js`, `config.js` — aplicación web
- `assets/` — logo corporativo y favicon
- `supabase/` — funciones y esquema SQL **para control de versiones**, no publicados como sitio
- `.github/workflows/pages.yml` — pruebas y despliegue público automático
- `scripts/build_public.sh` — genera el directorio público sin secretos
- `docs/` — detalles de configuración e informe técnico

## Limitaciones conocidas

- El formulario real está bloqueado hasta configurar Cloudflare Turnstile y los secretos privados.
- Gmail OAuth y las notificaciones automáticas aún no están autorizados.
- La generación de códigos de carpeta virtual requiere `ACCESS_HASH_SECRET`, un proyecto y su usuario autorizado.
- La política de eliminación de pruebas creada previamente en Supabase solo permite borrar una solicitud de ensayo específica. No se habilita eliminación general por defecto.
