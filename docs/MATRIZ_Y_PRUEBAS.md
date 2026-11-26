# SEFEL v7 — matriz de trazabilidad y plan de pruebas

**Base:** Informe 2, punto 4.1 y 4.3; Evaluación 3, páginas 1 a 5. Fechas y resultados de servicios externos quedan pendientes de ejecución **real**.

## 1. Matriz actualizada del punto 4.1

| Pantalla / flujo original | Actor | HU / RF del Informe 2 | Interacción comprobable | Resultado esperado | Evidencia / estado |
|---|---|---|---|---|---|
| P-01 · Solicitud | Cliente | RF-01, HU-01 | Completa servicio, comuna, datos, descripción, consentimiento y adjuntos | Validación cliente + servidor, almacenamiento PostgreSQL/Storage, folio mostrado | E-01 / código desarrollado; E2E real pendiente |
| P-02 · Formulario empresa | Cliente corporativo | RF-02, HU-01 | Marca empresa y escribe RUT + razón social | Valida RUT con dígito verificador; relaciona empresa y cliente | E-02 / prueba unitaria aprobada, integración pendiente |
| P-03 · Panel de solicitudes | Administrador | RF-03 | Lista, busca, filtra y abre un folio; cambia estado | Estado persiste al recargar e historial registra cambio | E-03 / demo E2E aprobada; Supabase pendiente |
| P-04 · Portafolio | Administrador | RF-04, HU-02 | Crea, edita, publica, elimina proyecto y sube portada | Se refleja en portafolio público solo con autorización | E-04 / código disponible, prueba live pendiente |
| P-05 · Vigencia | Administrador | RF-05, HU-03 | Define emisión y vencimiento en detalle | Guarda fechas y muestra aviso por vencer o vencido | E-05 / lógica desarrollada, integración pendiente |
| P-11 · Datos de clientes | Administrador | RF-06 | Abre detalle o vincula un cliente a proyecto | Consulta datos de la solicitud y empresa relacionada | E-06 / lógica desarrollada, prueba live pendiente |
| P-12 · Correo urgente | Administrador | RF-07, HU-04 | Envía solicitud con marca urgente | Guarda notificación pendiente y Gmail envía a administrador; queda registro | E-07 / función programada; Gmail real pendiente |
| P-17 · Correo confirmación | Cliente | RF-08, HU-05 | Marca recibir confirmación y envía | Se registra correo de confirmación y se despacha por Gmail | E-08 / función programada; Gmail real pendiente |
| P-18 · Carpeta virtual | Cliente con código | RF-09, HU-06 | Ingresa código de 20 caracteres, consulta fotos/documentos | Solo proyecto asociado; documentos privados con URL firmada de 5 min | E-09 / demo aprobada, seguridad live pendiente |
| P-20 · Acceso intranet | Visitante/usuario autorizado | RNF-01 | Intenta consultar/cambiar sin JWT o rol activo | Se niega acceso a datos y escritura | E-10 / RLS y Auth desarrollados; prueba live pendiente |
| P-21 · Disponibilidad | Operaciones | RNF-02 | Monitorea URL durante 30 días | Disponibilidad objetivo ≥99 % | E-11 / pendiente de hosting/monitorización |
| P-22 · Facilidad de uso | Cliente | RNF-03 | Completa flujo sin ayuda y cronometrando | Objetivo de menos de 5 minutos | E-12 / prueba con usuarios pendiente |
| P-23 · Adjuntos | Cliente | RNF-04 | Prueba 10 MB y 10 MB + 1 byte, PDF falso | Rechaza tamaño y tipo incorrecto en servidor | E-13 / firma de archivo validada; integración pendiente |
| P-25 · Responsividad | Visitante | RNF-06 | Abre formularios, panel y navegación a 390/820/1280 px | Interfaz sin desbordamiento horizontal, navegación operable | E-14 / E2E de interfaz aprobado |
| P-27 · Respaldos | Administración | RNF-07 | Ejecuta backup S3 y restauración en entorno aislado | Backup externo + restauración verificable | E-15 / script entregado, credenciales y restauración pendientes |
| P-28 · Protección de código | Cliente | RNF-08 | Ingresa tres códigos inválidos | Bloqueo de 15 minutos y bitácora de accesos | E-16 / función SQL desarrollada, prueba live pendiente |

> **Incongruencia que debe corregirse en el informe:** la matriz 4.1 utiliza `RF-07` para urgente, `RF-08` para confirmación y `RF-09` para carpeta. Las secciones 3.1, 5, 6 y 7 se refieren en partes a `RF-06`, `RF-07` y `RF-08` para esos mismos flujos. Esta matriz conserva el **identificador de 4.1**, tal como exige la guía. No se crearon IDs nuevos inventados.

## 2. Casos de prueba (vinculados a la guía)

| Caso | RF / HU | Pasos y datos de prueba | Resultado esperado | Estado actual |
|---|---|---|---|---|
| PR-01 | RF-02 | RUT correcto `77.600.762-5` y RUT alterado | Válido aceptado; inválido rechazado | Aprobada · Node |
| PR-02 | RF-01 / HU-01 | Dejar descripción vacía; llenar los demás campos | Mensaje junto al campo; conserva resto; no guarda | Aprobada · Node + demo E2E |
| PR-03 | RNF-04 | JPG/PNG/PDF auténticos, archivo no permitido y límite de tamaño | Firma permitida; tipo falso rechazado; límite en servidor | Aprobada parcial · firma y constantes; upload real pendiente |
| PR-04 | RF-09 / HU-06 | Generar 1.000 códigos aleatorios | Todos 20 caracteres, sin duplicados | Aprobada · Node |
| PR-05 | RNF-08 | Tres intentos falsos y un cuarto intento | Cuarto intento bloqueado; bitácora registrada | Pendiente de Supabase real |
| PR-06 | RF-01 | Enviar con adjunto, entrar en intranet y abrir folio | Mismo cliente, comuna, servicio y descripción almacenados | Pendiente de Supabase real |
| PR-07 | RF-07 / RF-08 | Simular caída Gmail tras guardar solicitud urgente | Solicitud guardada y correo pendiente/fallida con reintento | Pendiente de Gmail real |
| PR-08 | RF-03 / RNF-01 | Sin sesión, sesión consulta y sesión administradora | Denegar lectura pública; consulta no modifica; admin modifica | Pendiente de RLS live |
| PR-09 | RF-09 | Crear documento privado y abrir URL vigente y vencida | Solo abre URL válida antes de 5 min | Pendiente de Storage real |
| PR-10 | RNF-04 | Adjuntar archivo de 10 MB con cabecera válida | Se guarda y descarga en el tiempo objetivo acordado | Pendiente de Supabase real |
| PR-11 | RNF-02 | 50 usuarios concurrentes con k6 en pruebas | Medir p95, errores y contrastar objetivo | Pendiente de entorno de carga |
| UI-01 | RF-01 / RF-03 / RF-09 | Demo en 390, 820 y 1280 px: envío incompleto, envío válido, cambio estado, código y carpeta | Formulario, panel y carpeta funcionan sin overflow ni excepción JS | Aprobada · Playwright/Chromium |

**Ambiente de las pruebas efectivamente ejecutadas:** simulación local sin red/Supabase, Node 22 y Playwright/Chromium, fecha 17-11-2026. Resultados reproducibles en los archivos `tests/validaciones.test.mjs` y `tests/ui-smoke.py`. Los casos indicados como pendientes **no deben presentarse como aprobados por haberse implementado su código**.

## 3. Demostración sugerida (guía, página 4)

1. Desde Inicio elegir **Estructuras metálicas → Solicitar evaluación**.
2. Llenar nombre **Cliente Demo**, correo **cliente.demo@example.com**, teléfono ficticio, comuna **Coelemu**, dejar descripción vacía; observar error sin perder campos.
3. Completar descripción **“Fabricación de estructura para bodega”** y consentimiento; enviar. Registrar folio real en Supabase.
4. Acceder a Intranet con usuario de prueba autorizado; ubicar el folio y comparar los campos.
5. Cambiar a **En evaluación**, recargar el sitio y verificar que sigue guardado; consultar historial.
6. Cerrar sesión; verificar que el panel y detalles de clientes quedan inaccesibles. Entrar con cuenta de consulta para comprobar restricciones.
7. Marcar nueva solicitud urgente y aceptación de correo; verificar las notificaciones Gmail en bandejas de prueba y la tabla de notificaciones.
8. Crear un proyecto ficticio, subir foto/documento, generar código y consultar carpeta; probar tres códigos erróneos, código de otro proyecto y URL firmada vencida.
9. Repetir formulario y panel a ancho 390 px; tomar capturas E-01 a E-16 con fecha, rol, URL de ambiente y resultado visible.

## 4. Ajustes explícitos de versión 3 a versión 4

- WhatsApp, el campo de aceptación por WhatsApp y “avisos n8n simulados” se reemplazan por **confirmación/alerta Gmail** con estado en la BD.
- Credenciales `admin@sefel.cl`/contraseña incrustada: **eliminadas**; acceso real solo por Supabase Auth + tabla de administradores.
- Código fijo de carpeta de la versión 3: **eliminado**; se genera aleatoriamente y solo se almacena HMAC en modo real.
- Solicitudes hardcodeadas y fechas fijas de octubre 2026: **eliminadas**; el modo real consulta la BD, el modo demo usa únicamente un ejemplo ficticio identificado.
- Se agregan **comuna**, aviso de aceptación de correo, fecha real de cotización, RUT con DV, historial, detalle de adjuntos y servicios, navegación Inicio/Servicios/Portafolio.
- Se cambia el botón principal a rojo SEFEL siguiendo la **Guía de Evaluación 3**, reemplazando el azul y el naranja propuestos en los diseños previos. La paleta confirmada por el dossier entregado es rojo #C62828, negro #171717, gris #8A8A8A y blanco #FFFFFF.

## 5. Mejora v5: identidad visual y sección Sobre nosotros

| Pantalla / flujo | Actor | Requerimiento relacionado | Acción comprobable | Resultado | Evidencia |
|---|---|---|---|---|---|
| Sitio público · encabezado | Visitante | Contenido corporativo, alcance 4.1 / RNF-06 | Ingresar a Inicio en escritorio y móvil | Muestra el logotipo facilitado por SEFEL, colores del dossier p. 16 y enlaces funcionales | E-17 · `evidencias/v5_home_1280.png`, `v5_home_390.png` |
| Sobre nosotros | Visitante | Contenido público 4.1 / RNF-03 y RNF-06 | Elegir **Sobre nosotros** desde el menú, inicio o footer | Abre una vista con historia, misión, visión, propósito, 6 valores, proceso de trabajo, lema y contacto | E-18 · `evidencias/v5_nosotros_1280.png`, `v5_nosotros_390.png` |
| Navegación y marca | Visitante | RNF-06 | Abrir a 390, 820 y 1280 px, navegar a Nosotros | Sin desbordamiento horizontal, logo se carga, 6 valores visibles | UI-02 · `tests/brand_ui.py`, aprobada Playwright local |

**Fuente de los textos:** dossier corporativo de SEFEL (pp. 2–4, 13 y 16–18), sin agregar promesas de servicio que no estén documentadas. **Alcance:** ampliación informativa del portal público, sin alterar la estructura PostgreSQL ni las funciones de correo, intranet y carpeta virtual.


## v7 — prueba de edición y eliminación controlada

| ID | Acción | Folio | Resultado esperado | Evidencia |
|---|---|---|---|---|
| E-20 | El administrador abre Detalle y selecciona **Eliminar prueba**, confirma | SEF-000002 | La solicitud se elimina de Supabase; desaparece del listado al recargar. RLS limita la eliminación al UUID de prueba. | Captura antes y después + verificación en SQL. |
| E-21 | El administrador modifica estado a **En evaluación** y guarda | SEF-000003 | Estado persistido en `solicitud` y fila en `historial_estado`. | Captura detalle/listado + consulta SQL. |
| E-22 | Un usuario sin rol administrador intenta eliminar | SEF-000002 | No se muestra botón y RLS rechaza `DELETE`. | Prueba de autorización. |
| E-23 | Un administrador intenta eliminar un folio que no sea la prueba autorizada | SEF-000003 | RLS no permite eliminarlo. | Prueba de autorización. |

**Comprobaciones ejecutadas durante la preparación del parche:** se verificaron con transacciones revertidas las autorizaciones para borrar SEF-000002 y rechazar el borrado de SEF-000003. Debes hacer la prueba visual desde tu navegador.
