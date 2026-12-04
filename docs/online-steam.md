# Cuentas Steam y salas privadas

La identidad se vincula mediante Steam OpenID en un navegador. Cada SteamID verificado corresponde a una única cuenta de Supabase. Volver a entrar con el mismo SteamID recupera esa cuenta. El identificador de Steam queda en una tabla con acceso restringido y el anfitrión conoce las plazas y luchadores, con independencia de la identidad de cuenta.

## Preparar el proyecto Supabase

1. Crea un proyecto Supabase dedicado a TRONK RUMBLE. En Auth mantén el registro público desactivado. La función crea cuentas internamente tras verificar la identidad.
2. Aplica la migración de `supabase/migrations` con `supabase db push`. Activa Realtime para canales privados y limita el acceso público a los canales en los ajustes de Realtime.
3. Configura `STEAM_AUTH_URL` con la URL pública HTTPS de `/functions/v1/steam-auth` y `STEAM_GAME_URL` con la URL HTTPS exacta de regreso al juego. Despliega `supabase functions deploy steam-auth` con la configuración del repositorio. La función recibe el callback público de Steam y valida la firma con Steam. La clave de servicio se lee del entorno del servidor.
4. Copia `.env.example` a `.env.local` y completa la URL y la clave **publicable** del proyecto. Reconstruye Vite. La compilación local con IA prescinde de esas variables.

El regreso contiene un identificador de un solo uso. Solo la sesión de navegador que inició el acceso conserva el verificador con el que puede canjearlo. La función rechaza el estado vencido y el canje repetido.

## Alojamiento de las partidas

El prototipo ejecuta la simulación Rapier en el equipo del anfitrión. Supabase autentica a los jugadores y transporta los mensajes. Supabase y Steam pueden prestar servicios de red mientras el anfitrión hace de servidor.

Para el lanzamiento competitivo o el juego cruzado con navegador, la opción recomendada es ejecutar partidas en un servidor dedicado bajo control del estudio. Steamworks ofrece lobbies y Steam Datagram Relay para transporte compatible. El estudio elige y opera el alojamiento que ejecuta la simulación. El cliente web necesita un transporte compatible con navegador.

[Documentación de red de Steamworks](https://partner.steamgames.com/doc/features/multiplayer/networking) · [Steam Datagram Relay](https://partner.steamgames.com/doc/features/multiplayer/steamdatagramrelay)

## Salas y publicación

- Cada sala admite ocho cuentas distintas. El anfitrión puede iniciar al llenarse las ocho plazas. El combate espera señales de los siete participantes remotos antes de avanzar.
- Al crear una sala se guarda la arena seleccionada por el anfitrión. La migración `202612020001_room_arena.sql` permite los cinco mapas y asigna La Turbina a las salas creadas con la versión anterior.
- La migración `202612020002_team_modes.sql` habilita Fútbol y Rey de la Colina. El anfitrión calcula el marcador, el control de zona y la posición del balón, y los transmite con el estado del combate.
- Realtime transporta las entradas de cada plaza y el estado que publica el anfitrión. Las políticas RLS restringen quién lee y escribe cada canal. Este modelo de partidas privadas usa al anfitrión como autoridad. Los datos de progreso y clasificación competitiva necesitarán una fuente autoritativa independiente.
- El lanzamiento en Steam necesita el ejecutable de escritorio y el depósito de SteamPipe. Este flujo OpenID está pensado para navegador. El anfitrión de escritorio debe usar un navegador con retorno a la aplicación o implementar el inicio con tickets de Steamworks y verificación del lado servidor.
- La validación local cubre capacidad, reglas de permisos y canje de un solo uso en PostgreSQL, junto a pruebas de mensajes y simulación. Para validar el servicio desplegado, comprueba recuperación de cuenta en otra sesión, ocho usuarios, inicio, controles, KO, expulsión y pérdida de conexión del anfitrión.
