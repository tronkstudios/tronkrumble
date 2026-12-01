# Cuentas Steam y salas privadas

La identidad se vincula mediante Steam OpenID en un navegador. Cada SteamID verificado corresponde a una única cuenta de Supabase. Volver a entrar con el mismo SteamID recupera esa cuenta. El identificador de Steam queda en una tabla con acceso restringido y el anfitrión conoce las plazas y luchadores, con independencia de la identidad de cuenta.

## Preparar el proyecto Supabase

1. Crea un proyecto Supabase dedicado a TRONK RUMBLE. En Auth mantén el registro público desactivado. La función crea cuentas internamente tras verificar la identidad.
2. Aplica la migración de `supabase/migrations` con `supabase db push`. Activa Realtime para canales privados y limita el acceso público a los canales en los ajustes de Realtime.
3. Configura `STEAM_AUTH_URL` con la URL pública HTTPS de `/functions/v1/steam-auth` y `STEAM_GAME_URL` con la URL HTTPS exacta de regreso al juego. Despliega `supabase functions deploy steam-auth` con la configuración del repositorio. La función recibe el callback público de Steam y valida la firma con Steam. La clave de servicio se lee del entorno del servidor.
4. Copia `.env.example` a `.env.local` y completa la URL y la clave **publicable** del proyecto. Reconstruye Vite. La compilación local con IA prescinde de esas variables.

El regreso contiene un identificador de un solo uso. Solo la sesión de navegador que inició el acceso conserva el verificador con el que puede canjearlo. La función rechaza el estado vencido y el canje repetido.

## Salas y publicación

- Cada sala admite ocho cuentas distintas. El anfitrión puede iniciar al llenarse las ocho plazas. El combate espera señales de los siete participantes remotos antes de avanzar.
- Realtime transporta las entradas de cada plaza y el estado que publica el anfitrión. Las políticas RLS restringen quién lee y escribe cada canal. Este modelo de partidas privadas usa al anfitrión como autoridad. Los datos de progreso y clasificación competitiva necesitarán una fuente autoritativa independiente.
- El lanzamiento en Steam necesita el ejecutable de escritorio y el depósito de SteamPipe. Este flujo OpenID está pensado para navegador. El anfitrión de escritorio debe usar un navegador con retorno a la aplicación o implementar el inicio con tickets de Steamworks y verificación del lado servidor.
- La validación local cubre capacidad, reglas de permisos y canje de un solo uso en PostgreSQL, junto a pruebas de mensajes y simulación. Para validar el servicio desplegado, comprueba recuperación de cuenta en otra sesión, ocho usuarios, inicio, controles, KO, expulsión y pérdida de conexión del anfitrión.
