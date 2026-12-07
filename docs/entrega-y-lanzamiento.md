# TRONK RUMBLE · Entrega y lanzamiento

La guía presenta Chispa como referencia y permite elegir el género. El proyecto pide un juego 3D de navegador con multijugador, construido por etapas, con una versión 1.0 accesible y documentada. La página desarrolla las sesiones 1 a 4 y resume los objetivos de las sesiones 5 a 8. Para confirmar los criterios de nota y las entregas del grupo, la referencia es el aula del curso. [Proyecto Juego 3D](https://aulaenlanube.com/programacion-ia/juego-3d/) · [Aula del alumnado](https://aulaenlanube.com/programacion-ia/acceso/)

## Diseño en una página

TRONK RUMBLE es un juego de pelea 3D. Ocho luchadores se disputan una arena abierta con ataques rápidos y fuertes, bloqueo, parry, esquiva, carrera y salto. En Supervivencia cada luchador empieza con 100 PV. Perderlos o caer fuera de la arena elimina al luchador. Gana el último en pie y hay empate si caen todos a la vez. Los perfiles de alcance, velocidad y ritmo cambian cómo se juega con cada luchador. El teclado y el mando comparten las mismas acciones.

- **Mínimo jugable.** Supervivencia en Dársena de Ámbar con un jugador y siete bots, desde la selección hasta el resultado y la revancha.
- **Versión 1.0 de clase.** El mismo recorrido desde una URL estable, tanto contra la IA como en una sala privada de ocho cuentas Steam. Mostrar crear y unirse por código, movimiento interpolado, expulsiones, resultado común, ayuda, sonido y práctica defensiva. La guía incluye un ranking de menú y controles táctiles entre los objetivos de sus últimas sesiones. Los cuatro modos y cinco arenas que ya se pueden jugar mantienen sus pruebas.
- **Fuera de la entrega académica.** El ejecutable de Steam, cobros reales, el pase de pago, el emparejamiento competitivo y los servidores de varias regiones.

## Qué pide cada sesión y cómo demostrarlo

| Sesión | Objetivo publicado | Evidencia y trabajo pendiente en TRONK RUMBLE |
| --- | --- | --- |
| [1. Escena y bucle](https://aulaenlanube.com/programacion-ia/juego-3d/sesion-01/) | Diseño de una página, Vite, TypeScript, Three.js, lógica a 60 Hz y captura sin pantalla. | El diseño está arriba. `src/main.ts` separa los pasos de simulación del dibujo y `npm run capture` registra la compilación real. Pendiente comprobar la URL de entrega desde otra conexión. |
| [2. Escenario](https://aulaenlanube.com/programacion-ia/juego-3d/sesion-02/) | Fuente Blender, exportación GLB, materiales, iluminación y créditos. | Abrir `art/arenas/darsena-ambar-arte.blend` y mostrar su GLB en el juego. La planta de `src/arenas.ts` alimenta el mundo físico y el proceso de exportación. [Créditos](../CREDITOS.md). |
| [3. Personaje](https://aulaenlanube.com/programacion-ia/juego-3d/sesion-03/) | Rig, controles, movimiento, fundido de animaciones y cámara. | En el selector, revisar los modelos originales con `/?inspect`. Mostrar apoyo de Bur, marcha, carrera, salto y recuperación. La cámara encuadra a los ocho desde la vista de combate. |
| [4. Hito jugable](https://aulaenlanube.com/programacion-ia/juego-3d/sesion-04/) | Rapier, lógica verificable sin navegador, rivales, partida completa y pantalla final. | `src/rules.ts` y `src/match.ts` se prueban sin render. Chromium completó Supervivencia en Dársena de Ámbar. Los informes de balance corren sin navegador. |
| 5. Sala en red | Crear y unirse por código y ver al otro jugador. | La sala ya genera códigos de siete caracteres y reserva plazas mediante Supabase. Tras desplegar el servicio, verificar creación y unión en dos navegadores con dos cuentas Steam. La partida conserva el requisito de ocho participantes. |
| 6. Partida en red | Vestíbulo, ronda completa e interpolación, con ranking en el menú. | Hay protocolo y vista interpolada de invitados. El menú ya muestra marcas personales locales por modo, arena y dificultad. Faltan la ronda de ocho cuentas reales, comprobar la recuperación de una plaza y persistir resultados verificables para un ranking compartido. Al perder el anfitrión, la ronda actual acaba por tiempo de espera. |
| 7. Juego completo | Estados, HUD, efectos, ayuda, ajustes, táctil y pruebas. | Pausa local, HUD, SFX, impacto visual, opciones, teclado y mando están disponibles. Los controles táctiles cubren movimiento y combate. `npm run test:touch` comprueba dos toques simultáneos, cancelación y pausa en un viewport móvil. Queda probar en teléfonos físicos. |
| 8. Release | Publicar la 1.0 con documentación completa y presentar el proyecto. | Hay compilación web reproducible. Quedan la publicación estable, el cierre de los puntos anteriores y el formato de presentación que indique el aula. |

La guía registra cada sesión con una etiqueta `sesion-01` y sucesivas y una bitácora que explica la petición al agente, el fallo, la corrección y su prueba. El historial existente de TRONK RUMBLE tiene cortes `v0.4.0` a `v0.6.0`. Para acreditar el proceso, referencia los commits reales de cada avance y etiqueta el trabajo de sesión en el que efectivamente se haga. [Sesiones y reglas del proyecto](https://aulaenlanube.com/programacion-ia/juego-3d/#sesiones)

| Avance del historial | Petición, problema y verificación |
| --- | --- |
| `acd6094` · Locomoción y tamaño | Hacer que Bur se apoyara con ambos pies y que cupieran ocho luchadores. Se corrigió el apoyo asimétrico y se ampliaron las plantas. La comprobación de Blender mide las suelas y Playwright recorre marcha, carrera y salto. |
| `02d8301` · Contactos de los modelos | Corregir la mano que atravesaba el torso de Bur y revisar todo el plantel. Se ajustaron brazos en los derivados y se conservó el manifiesto de originales. `scripts/check-poses.py` comprueba la malla deformada durante clips e interpolaciones. |
| `be11ec3` · Práctica y pausa | Dar a las defensas un ejercicio con tiempos visibles. A baja cadencia de dibujo costaba seguir el aviso. La señal se liga al paso de simulación y Playwright comprueba entradas tempranas y aciertos en la recuperación de un intento. |

### Medición inicial de balance

`npm run test:balance` simula 40 rondas, dos por cruce de modo y arena, con ocho bots y rotación de cuatro plazas entre rondas. Las 40 terminaron. Supervivencia duró 13,65–17,55 s, Refriega 25,12–42,35 s, Fútbol 25,32–150 s y Rey de la Colina 28,37–66,02 s. Dos partidos de Fútbol acabaron por tiempo en Dársena y Caldera. En las pruebas de ocho personas, compara tiempo efectivo de combate, expulsiones y diferencia de marcador antes de cambiar reglas. El informe de bots proporciona una base repetible. `npm run --silent test:balance -- --json` permite comparar ejecuciones.

### Demostración

1. Abrir la URL de entrega desde un perfil limpio. Mostrar a Bur con los dos pies en tierra, correr y saltar. Abrir una práctica de parry y mostrar un intento temprano seguido de un acierto. En partida, usar F3 para leer FPS, llamadas de dibujo y triángulos.
2. Jugar una ronda contra la IA en Dársena de Ámbar. Mostrar ocho tarjetas de vida, una defensa, una expulsión, la pantalla de resultado y la revancha. Enseñar después el resultado de Playwright y el archivo Blender de la Dársena.
3. Crear una sala, unirse en dos perfiles de navegación y comprobar que el botón de comienzo espera aforo completo. Reunir ocho cuentas y probar movimiento, resultado igual en todos los clientes, pérdida de conexión de un invitado y salida del anfitrión. Guardar evidencia de los dos clientes y la ronda de ocho.
4. Explicar tres decisiones del proyecto con sus pruebas. Los originales se conservaron byte por byte y se hornearon derivados en Blender. La planta compartida mantiene alineados suelo visible y suelo físico. El anfitrión calcula golpes y expulsiones una vez por paso, y los clientes remotos dibujan las instantáneas interpoladas.

## Prueba de juego y evidencia para la entrega

**Pregunta.** ¿Cuántas personas eligen jugar otra ronda cuando llegan al resultado por primera vez?

1. Da a cada participante el mismo punto de partida en una ventana limpia. Usa Refriega contra la IA en La Turbina con dificultad Normal y alterna el orden de las dos versiones entre participantes si comparas el resultado anterior con el nuevo.
2. Dales el mando o el teléfono y pídeles que jueguen una ronda. Al llegar al resultado, guarda silencio. Registra si eligen revancha, otra arena, nuevos rivales, volver al menú o dejarlo. Anota por separado la frase que usen para explicar su decisión.
3. Cuenta las revanchas, los cambios de arena y las nuevas alineaciones iniciadas por decisión propia. Divide entre las personas que vieron el resultado. Conserva el recuento junto al porcentaje y anota cuántas personas empezaron pero no llegaron al resultado.

| Versión | Dispositivo | Vio el resultado | Primera decisión | Comentario |
| --- | --- | --- | --- | --- |
| | | | | |

**En la presentación**, muestra un combate táctil, una pantalla de resultado y el salto a otra arena. Usa el vídeo de esa sesión, la tabla de observaciones y los resultados de `npm test`, `npm run build`, `npm run test:touch` y `npm run test:progression`. Presenta la prueba con ocho cuentas y la URL estable como evidencias separadas. A fecha de este cambio todavía no se han recogido observaciones de jugadores.

## Online mediante salas privadas

**Primer piloto.** Crear y unirse por código es el camino más corto con el código que ya existe. El navegador del anfitrión ejecuta Rapier a 60 Hz y publica hasta 12 actualizaciones de estado por segundo. Los otros siete participantes envían sus controles mediante Realtime. El proyecto Supabase alojado se encarga de la cuenta vinculada a Steam, las plazas y el transporte. Así se puede probar con jugadores fuera de casa sin alquilar una máquina para ejecutar Rapier. La versión actual depende de Internet y del anfitrión. Si su navegador deja de simular, los invitados terminan por tiempo de espera. Un invitado puede recuperar su plaza mientras la sala siga activa. [Configuración del prototipo](online-steam.md)

**Capacidad y presupuesto.** Supabase cuenta cada envío y cada entrega. El estado a 12 Hz supone hasta 96 eventos por segundo con ocho plazas. Los latidos de los siete invitados ya pueden superar el límite público de 100 del plan Free al sumarse al estado. Con movimiento continuo, el techo teórico se acerca a 465 eventos por segundo por sala según las frecuencias del código. El límite publicado de Pro es 500. Usa estos números como estimación de diseño y mide la media y picos durante la prueba antes de elegir plan. El coste real dependerá también del tráfico total y de cuántas salas coincidan. [Límites de Realtime](https://supabase.com/docs/guides/realtime/limits) · [Cómo cuenta los eventos](https://supabase.com/docs/guides/realtime/settings#max-events-per-second)

**Steam y el salto a dedicado.** Steamworks ofrece descubrimiento de salas, invitaciones y retransmisión mediante Steam Datagram Relay. La simulación se sigue ejecutando en el PC del anfitrión o en una máquina gestionada por el estudio. Para salas competitivas con resultados que concedan recompensas, la propuesta es empezar con un proceso regional de Node y Rapier que ejecute varias salas y reciba controles por WebSocket seguro. El navegador y el ejecutable compartirían ese transporte. Supabase seguiría gestionando identidad y persistencia. Deja que el piloto de salas privadas mida latencia, desconexiones, ancho de banda por ronda y coste antes de contratar capacidad para varias regiones. [Lobbies de Steam](https://partner.steamgames.com/doc/features/multiplayer/matchmaking) · [Steam Datagram Relay](https://partner.steamgames.com/doc/features/multiplayer/steamdatagramrelay)

## Free to play y primeros ingresos

1. **Mantén el progreso por jugar.** Las Fichas desbloquean luchadores. Los Prismas del pase gratuito canjean marcos de retrato. Los modos y arenas son accesibles a todos. Los servidores deben validar el progreso persistente por cuenta. El prototipo actual guarda ambos saldos y el inventario en este navegador.
2. **Empieza con un Pack Fundador de precio fijo.** El prototipo incluye dos trajes 3D con accesorios propios, vista previa giratoria y prueba en la arena. El DLC cosmético opcional de Steam podrá sumar un marco y una animación de victoria. 4,99 € es un precio inicial para evaluar. Las variantes comparten los atributos, las ventanas de ataque, las hitboxes y las señales de combate del luchador original. Todos ganan Fichas y XP con las mismas reglas. [Juegos gratuitos en Steam](https://partner.steamgames.com/doc/store/freetoplay) · [DLC](https://partner.steamgames.com/doc/store/application/dlc)
3. **Vincula la compra a una cuenta verificada.** El servidor comprueba la propiedad del DLC para el SteamID autenticado y concede el cosmético una sola vez. Comprueba restauración en otro dispositivo y revocación tras reembolso antes de cobrar. Si se habilitan compras dentro del juego de Steam, tramítalas por Steam Wallet. Reserva un pase prémium cosmético para cuando haya jugadores que vuelvan y capacidad de mantener un calendario de contenido. [Autenticación y propiedad](https://partner.steamgames.com/doc/features/auth) · [Microtransacciones](https://partner.steamgames.com/doc/features/microtransactions)

La prueba privada es el primer lanzamiento medible. Registra cuántos grupos llenan una sala, cuántas rondas completan, cuántos jugadores vuelven y cuánto cuesta una hora de sala. Con esas cifras se puede decidir si el DLC cubre el servicio, si hacen falta más grupos de prueba o si la prioridad es mejorar la conexión.
