# SEFEL — explicación de conexiones y tablas

## 1. Arquitectura

```text
NAVEGADOR (sitio público, v7)
  | Solicitud + validaciones
  v
Supabase Edge Function: submit-request [CAPTCHA obligatorio]
  |                   |
  |                   +--> Storage: adjuntos/ (archivos privados)
  v
PostgreSQL: empresa -- cliente -- solicitud -- servicio
                             |
                             +--> historial_estado
                             +--> notificacion --> mail-worker --> Gmail API

ADMINISTRACIÓN
Supabase Auth --> administrador (rol) --> RLS --> solicitudes / proyectos
                                                     |
                                                     +--> Storage portafolio (público)
                                                     +--> Storage proyectos (privado)

CLIENTE CON CÓDIGO
carpeta --> project-access --> codigo_proyecto + acceso_carpeta
                                   |
                                   +--> documentos y fotos con URL firmada de 5 min
```

## 2. Tablas: qué almacena cada una

| Tabla | Contenido y relación |
|---|---|
| `servicio` | Catálogo: estructuras, fabricación, obra civil, mantención y otro. |
| `empresa` | Datos empresariales (RUT y razón social) cuando corresponde. |
| `cliente` | Nombre, correo, teléfono, consentimiento y referencia opcional a empresa. |
| `solicitud` | Requerimiento, comuna, descripción, estado y folio numérico. Referencias a cliente, servicio y proyecto. |
| `historial_estado` | Cambios de estado, fecha y responsable. |
| `archivo_solicitud` | Metadatos y ruta de archivos del requerimiento en Storage, no el archivo en sí. |
| `notificacion` | Correo por enviar: destinatario, intentos y estados pendiente/procesando/enviada/fallida. |
| `administrador` | Vincula el ID de Supabase Auth a `administrador` o `consulta`. |
| `proyecto` | Proyecto/portafolio, descripción, comuna, autorización de publicación y estado. |
| `foto_proyecto` | Imágenes de seguimiento de un proyecto. |
| `documento_proyecto` | Documentos de proyecto, opción visible al cliente. |
| `codigo_proyecto` | Hash del código de carpeta, validez y estado. Nunca guarda el código legible. |
| `acceso_carpeta` | Intentos de acceso y bloqueos de códigos. |
| `solicitud_rate` | Límite horario para prevenir abuso del formulario público. |
| `trabajador`, `proveedor`, `proyecto_trabajador`, `proyecto_proveedor` | Tablas básicas reservadas para la fase siguiente, sin exponer información privada. |

## 3. Las conexiones son diferentes

- **Supabase Auth** comprueba contraseña y devuelve un token temporal. Un empleado solo puede gestionar si también está activo en `administrador`.
- **PostgreSQL** mantiene los registros persistentes. Las claves foráneas impiden solicitudes sin cliente o servicio.
- **RLS** evita que visitantes consulten datos privados, aun si conocen la URL de la API. La autorización se comprueba en la base, no solo ocultando botones.
- **Supabase Storage** almacena los archivos. `portafolio` es público; `adjuntos` y `proyectos` privados.
- **Edge Functions** son código de servidor; reciben datos, validan, aplican límites y usan claves privadas que no deben ir en HTML.
- **Gmail API** no es una base de datos ni login del administrador. Es un envío externo: las solicitudes se guardan en `notificacion` y se despachan usando OAuth.

## 4. Ejemplo real de registro cuando el sistema esté habilitado

Cliente Demo solicita fabricación de estructura en Coelemu:

1. `servicio` identifica la línea de trabajo.
2. Se crea o actualiza `cliente` con su correo.
3. `solicitud` guarda la descripción y genera folio `SEF-000001`.
4. `notificacion` registra el correo pendiente de confirmación.
5. Personal autorizado abre la solicitud con Auth y cambia `nueva` a `en_evaluacion`.
6. `historial_estado` guarda el antes, el después y el responsable.
7. La evaluación puede generar un `proyecto` asociado y una carpeta privada para documentos.

**Este ejemplo es ilustrativo**. No se han registrado solicitudes reales todavía.

## 5. Privacidad y qué falta

- **Nunca enviar** contraseña, clave secreta, service_role, token OAuth ni refresh token por chat o dentro de `config.js`.
- La `publishableKey` del frontend sí es pública por diseño; toda operación privada sigue requiriendo permisos.
- La función `submit-request` **rechaza envíos con HTTP 503** hasta configurar CAPTCHA y secreto de acceso, para no exponer un formulario abierto a abuso.
- Gmail no puede enviar hasta agregar OAuth legítimo y programar `mail-worker`.
- El modo web permanece `demo` hasta completar pruebas de extremo a extremo; `mode: live` antes de configurarlo causaría errores legítimos.

Panel: https://supabase.com/dashboard/project/jxnzolkwexymmtsypnix
