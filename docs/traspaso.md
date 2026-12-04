# Traspaso de TRONK RUMBLE

El corte posterior a `v0.6.0` está en `feat/darsena-ambar`. Incluye los nueve luchadores originales y cuatro modos con cinco arenas cada uno. Las partidas locales reúnen un jugador y siete bots. Se añadieron práctica defensiva, pausa, reinicio y progresión local. La sala privada se activa al configurar un proyecto Supabase. El [plan de entrega y lanzamiento](entrega-y-lanzamiento.md) enlaza los requisitos del curso y la propuesta online y comercial.

## Comprobar el proyecto

- `npm ci`, `npm test` y `npm run build` instalan, prueban y compilan.
- Con Vite sirviendo el proyecto, `npm run test:browser` comprueba intro, selección, HUD de ocho, Supervivencia y Refriega. Con `PLAY_TO_RESULT=1` completa una ronda de Supervivencia. `npm run test:team-modes` comprueba Fútbol y Rey de la Colina. `npm run capture` genera capturas de los modelos y `npm run portraits` exporta los retratos WebP y avatares.
- `npm run test:training` comprueba los tres ejercicios. `npm run test:performance` verifica el panel F3 en Chromium. `npm run test:balance` simula 40 rondas sin navegador y registra los resultados.
- `sha256sum -c docs/originales.sha256` comprueba los 25 FBX, GLB y mapas originales. Los GLB animados derivados se regeneran en Blender mediante `npm run bake`.

## Pendientes para continuar

1. Integrar el logo oficial nuevo. El diseño llegó como imagen en el mensaje y el entorno de trabajo carece de un PNG descargable. El archivo `public/brand/rumble.png` de la v0.5 se usa mientras llega el original. Mantener el logo azul de Tronk Studios en el crédito.
2. Conectar un proyecto Supabase nuevo y seguir [la guía de cuentas Steam y salas](online-steam.md). La función `steam-auth` ya pasó el chequeo de tipos de Deno. PostgreSQL local verificó el aforo, las autorizaciones de sala y el canje de un solo uso. Queda validar el proveedor desplegado con ocho sesiones reales. El entorno de esta sesión agotó su almacenamiento durante la instalación del entorno Supabase completo, de modo que la prueba local usó PostgreSQL y el protocolo de aplicación.
3. Preparar el ejecutable de escritorio y el depósito de Steam. Para el acceso de escritorio, decidir el retorno desde navegador o la integración con tickets de Steamworks. La progresión y los desbloqueos persistentes siguen pendientes de una autoridad de servidor.
4. Seguir probando balance, mando y rendimiento en las cinco arenas. La migración `202612020001_room_arena.sql` sincroniza la arena de la sala. Aplícala antes de conectar esta versión al proyecto Supabase alojado.
