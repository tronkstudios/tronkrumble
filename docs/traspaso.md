# Traspaso de TRONK RUMBLE

El desarrollo continúa desde la rama principal y la etiqueta `v0.6.0`. La versión incluye la intro de Bronko, el crédito original de Tronk Studios, una selección de nueve retratos y dos modos con ocho luchadores. Supervivencia y Refriega se pueden jugar con siete rivales IA. La sala online privada se activa al configurar un proyecto Supabase.

## Comprobar el proyecto

- `npm ci`, `npm test` y `npm run build` instalan, prueban y compilan.
- Con Vite sirviendo el proyecto, `npm run test:browser` comprueba intro, selección y arranque de los dos modos. `npm run capture` genera capturas de los modelos. `npm run portraits` prepara los retratos WebP y los avatares del HUD directamente desde los PNG maestros.
- `sha256sum -c docs/originales.sha256` comprueba los 25 FBX, GLB y mapas originales. Los GLB animados derivados se regeneran en Blender mediante `npm run bake`.

## Pendientes para continuar

1. Integrar el logo oficial nuevo. El diseño llegó como imagen en el mensaje y el entorno de trabajo carece de un PNG descargable. El archivo `public/brand/rumble.png` de la v0.5 se usa mientras llega el original. Mantener el logo azul de Tronk Studios en el crédito.
2. Conectar un proyecto Supabase nuevo y seguir [la guía de cuentas Steam y salas](online-steam.md). La función `steam-auth` ya pasó el chequeo de tipos de Deno. PostgreSQL local verificó el aforo, las autorizaciones de sala y el canje de un solo uso. Queda validar el proveedor desplegado con ocho sesiones reales. El entorno de esta sesión agotó su almacenamiento durante la instalación del entorno Supabase completo, de modo que la prueba local usó PostgreSQL y el protocolo de aplicación.
3. Preparar el ejecutable de escritorio y el depósito de Steam. Para el acceso de escritorio, decidir el retorno desde navegador o la integración con tickets de Steamworks. La progresión y los desbloqueos persistentes siguen pendientes de una autoridad de servidor.
4. Añadir mapas originales y seguir probando balance, mando y rendimiento antes del lanzamiento. Contra la IA están disponibles La Turbina y Dársena de Ámbar. Online usa La Turbina y necesita una migración para sincronizar la arena de la sala.
