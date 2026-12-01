# Tronk Rumble — diseño inicial

> Registro histórico de la versión 0.3. Consulta el [documento maestro](maestro.md) para el alcance y las reglas actuales.

Arena brawler 3D, tres vidas, tres minutos, daño acumulado y expulsiones. Empate por vidas y daño. Hito: Bronko contra bot Grom, física, arena, revancha. V1 académica: sala 2–4 jugadores, autoridad del anfitrión, interpolación, reconexión, ranking, audio, controles y documentación. Fuera del hito: tienda, matchmaking competitivo, Steam, ocho personajes definitivos.
## Combate
J rápido, K fuerte, Q guardia, E especial, F lanzamiento que atraviesa guardia, C golpe descendente, L esquiva, R Tronk Mode, Shift sprint, Space doble salto. Las acciones actuales son prototipos; ataques y agarres necesitan ventanas de animación y balance.
## Red (diseño, no implementado)
Supabase Broadcast para inputs numerados a 15 Hz; anfitrión simula reglas y física; snapshots a 10 Hz; interpolación de remotos; identificación de sala, epoch de anfitrión, tick y jugador. Validación de mensajes y RLS para ranking; no exponer service role. Probar dos clientes, latencia y desconexiones. Para Steam evaluar servidor autoritativo independiente si hay competición.
