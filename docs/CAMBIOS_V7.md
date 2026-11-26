# SEFEL — novedades de la versión 7

**Versión v7** = **v6 + parche de eliminación de prueba**, en una carpeta única.

- `app.js`: corrige una condición invertida del parche original que impedía eliminar la prueba autorizada; integra botón «Eliminar prueba» y validación del ID QA para el folio SEF-000002. El botón requiere inicio de sesión con el rol `administrador` y confirmación.
- `config.js`: arranca en `mode: 'live'`, con la URL y clave **publicable** del proyecto `sefel-web`; no contiene claves privadas.
- `index.html`: pie de página actualizado a v7.
- `_public_dist`: regenerado con estos cambios para que publicar esa carpeta tenga el mismo comportamiento.
- Documentación: distingue administración operativa de formulario/Gmail pendientes; se añaden E-20 a E-23 en la matriz.

**No se ha alterado ninguna otra cotización ni habilitado la eliminación de solicitudes reales.** La política de la base de datos que limita el `DELETE` a SEF-000002 ya está aplicada en Supabase. No ejecutes la migración inicial incluida sobre el proyecto real existente.

## Pruebas manuales

1. Ejecuta `python -m http.server 8000` en la carpeta v7.
2. Inicia sesión en Intranet y presiona **Actualizar**.
3. Abre SEF-000003, cambia de Nueva a En evaluación, guarda y vuelve a consultar.
4. Abre SEF-000002, pulsa **Eliminar prueba** y confirma; vuelve a consultar.
5. Comprueba en Supabase Table Editor que permanece la 000003 y que no está la 000002.

**Limitaciones:** el envío público en modo live requiere Turnstile y secretos de servidor. Gmail permanece pendiente de OAuth y configuración del despacho.
