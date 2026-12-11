# TRONK RUMBLE · Documento maestro

## Preparación de partida · 5 de diciembre de 2026

Las partidas completas contra la IA tienen tres segundos de preparación. La cámara encuadra a los ocho luchadores en reposo y muestra las teclas o botones de movimiento, ataque y bloqueo. La física y los bots arrancan al terminar la cuenta atrás. Abrir la pausa congela la cuenta y los golpes pulsados durante la preparación se descartan. Refriega indica el progreso hacia cinco eliminaciones y el tiempo para reaparecer.

Inicio y Revancha muestran el avance de carga y permiten reintentar si falla un recurso. La arena y los luchadores se preparan en paralelo. Se liberan los esqueletos clonados que ya salieron de escena y los que termina de cargar un intento fallido. Con el foco en Pausa funcionan el movimiento y el combate. Espacio activa el botón enfocado.

En la medición del prototipo anterior, los siete GLB que faltaban después de la vista previa de Bronko sumaron 26,2 MiB, de los que 17,3 MiB eran texturas. En Chromium con la descarga limitada a 25 Mbps tardaron 9,33 segundos hasta el último byte. El tamaño de estas descargas es el siguiente punto de optimización para quienes juegan en navegador.

Pasaron la compilación, 46 pruebas y las suites de inicio, navegador y mando. La prueba de arranque inyectó un fallo HTTP al cargar a Pico y comprobó el reintento, el encuadre a 390 píxeles, la pausa durante la cuenta atrás y el teclado con el foco en el botón Pausa. También verificó las indicaciones con un DualSense simulado. Chromium completó Supervivencia en Dársena de Ámbar y abrió la revancha. Se comprobaron los hashes de los 25 recursos originales.

## Resumen personal de Supervivencia · 4 de diciembre de 2026

El resultado local muestra puesto, eliminaciones y tiempo en pie. Las eliminaciones simultáneas comparten posición. Tras una caída sale un consejo para luchar cerca del borde. Tras un KO, el jugador puede ir a practicar bloqueo con el mismo luchador y arena. Las dos skins de textura del Pack Fundador se retiraron. Consulta [la investigación y la prueba de disfrute y revancha](disfrute-y-revancha.md).

Pasaron la compilación, 46 pruebas y la captura general. Chromium completó una ronda de Supervivencia en Dársena de Ámbar, comprobó el resultado a 390 píxeles y la revancha con los mismos ajustes. Se probó también el acceso a práctica tras un KO en Caldera. Los perfiles anteriores conservan sus saldos y marcos. Los hashes de los 25 archivos originales siguen verificados.

## Entrega académica y preparación online · 4 de diciembre de 2026

El [plan de entrega y lanzamiento](entrega-y-lanzamiento.md) cruza las ocho sesiones de Aula en la Nube con las pruebas del repositorio. Registra el alcance de clase, la prueba con ocho cuentas pendiente y la propuesta de salas privadas con anfitrión. La venta se plantea como DLC cosmético con propiedad ligada a Steam. El inventario y los desbloqueos existentes se guardan en local. [Créditos de los activos](../CREDITOS.md).

F3 abre el panel de FPS, llamadas de dibujo y triángulos. La medición toma datos de Three.js y deja que las reglas sigan a 60 Hz. `npm run test:balance` completó 40 rondas de ocho bots en las cinco arenas y los cuatro modos. Las diez rondas de Supervivencia duraron entre 13,65 y 17,55 segundos. Dos de los diez partidos de Fútbol llegaron al límite de tiempo. Se registran como referencia para las pruebas humanas.

Pasaron la compilación, las 44 pruebas automatizadas y Playwright. La prueba de F3 comprueba el panel en el selector, en combate con ocho, en el HUD de 390 píxeles y en entrenamiento defensivo. Los FPS capturados proceden del renderizado por software de Chromium.

## Auditoría de jugabilidad · 2 de diciembre de 2026

La práctica local permite ensayar combate contra un rival pasivo o rematar en Fútbol, con reinicio mediante R. El HUD muestra resistencia y reduce los avisos y la sacudida de impactos lejanos. Las entradas humanas se retienen siete pasos durante la recuperación. Consulta la [comparativa y las prioridades de mejora](auditoria-jugabilidad.md).

## Entrenamiento defensivo y pausa · 3 de diciembre de 2026

Inicio permite elegir ejercicios de bloqueo, parry o esquiva en cualquiera de las cinco arenas. El rival alterna golpes rápidos y fuertes con distintos tiempos de aviso. Un anillo bajo el rival, la barra del ejercicio y una señal sonora marcan el momento de defenderse. El marcador distingue aciertos e intentos. El ejercicio identifica entradas tempranas o tardías y devuelve a ambos luchadores a la situación inicial entre ataques. Las ventanas de parry y esquiva se comparten con el combate de partida.

El menú de pausa de la versión con pase de batalla permite reanudar, reiniciar o salir de las partidas locales. El reinicio conserva luchador, modo, arena y ejercicio. Las sesiones online mantienen la simulación activa cuando se consultan los controles. Las partidas muestran las teclas en el diálogo de controles y los ejercicios de práctica incluyen sus indicaciones en pantalla.

Pasaron las 44 pruebas de simulación y la compilación. En Chromium se comprobaron los tres ejercicios, la pausa, la reanudación, el reinicio, la navegación con mando y una partida completa de Supervivencia en Dársena de Ámbar. Se regeneraron las capturas y se comprobaron los hashes de los 25 archivos originales.

## Fútbol y Rey de la Colina

Los dos modos por equipos tienen cuatro luchadores por lado y se juegan en las cinco arenas. Ambos admiten reapariciones y una ronda de hasta 150 segundos. La victoria al final del tiempo favorece al equipo con mayor puntuación y el empate se conserva cuando ambos puntúan igual.

- Fútbol usa un balón dinámico de Rapier y porterías físicas. Los golpes básicos y fuertes producen remates distintos. Cuenta el cruce completo por debajo del larguero y entre los postes. El primer equipo en marcar tres goles gana. Los goles reinician el saque y el balón vuelve al centro cuando cae del escenario.
- Rey de la Colina premia la superioridad dentro de la zona. La puntuación se detiene si hay el mismo número de luchadores de ambos equipos. Gana el primer equipo que acumula 25 segundos de control. En el Observatorio, el centro jugable se desplaza a un tramo del anillo con salidas equidistantes.

El marcador y los anillos distinguen a Azul y Ámbar. Los bots de Fútbol se reparten entre el balón, el apoyo y la defensa. La migración `202612020002_team_modes.sql` añade ambos modos a las salas, y la prueba local verifica la creación y el inicio con ocho plazas. La validación con Supabase alojado y cuentas reales sigue pendiente.

Las pruebas de simulación ejecutan ambos objetivos hasta el resultado en los cinco mapas. `npm run test:team-modes` abre ambos modos en Chromium y comprueba la puntuación y la salida al menú. Con `PLAY_TO_RESULT=1` también comprueba quién gana.

## En desarrollo · Cinco arenas para ocho luchadores

| Arena | Planta y ambientación |
| --- | --- |
| La Turbina | Disco de 27,2 unidades con borde abierto y maquinaria industrial |
| Dársena de Ámbar | Dos muelles de madera de aproximadamente 30 × 17 unidades con un puente central |
| Caldera del Sol | Forja volcánica de 32 × 20 unidades con hornos de reverbero y lava animada |
| Mercado del Vendaval | Azotea de 31 × 22 unidades con terrazas biseladas, toldos, azulejos y banderines |
| Observatorio del Eclipse | Anillo de 29 unidades con caída central, cartas estelares, telescopios y una esfera armilar |

Las cinco arenas originales están disponibles en Supervivencia y Refriega contra siete bots. Las tres últimas se modelaron en Blender. Los archivos editables viven en `art/arenas` y los GLB agrupan las mallas por material. Blender y Rapier comparten las plantas definidas en `src/arenas.ts`, con ocho salidas por mapa. La IA bordea el hueco del Observatorio. La migración `202612020001_room_arena.sql` conserva la arena elegida por el anfitrión y la comunica a las ocho plazas. La conexión al Supabase alojado sigue pendiente.

Para regenerar las tres últimas arenas, ejecuta desde la raíz:

```sh
npx tsx scripts/arena-layouts.ts > /tmp/rumble-arena-layouts.json
blender -b --python-exit-code 1 -P scripts/arena-art.py -- /tmp/rumble-arena-layouts.json
```

Las 17 pruebas de Rapier y del protocolo pasan, incluidas partidas completas de los dos modos en cada mapa. La prueba del Observatorio verifica el paso entre sectores, el desvío de la IA y la eliminación por el hueco. `npm run test:arenas` abre las tres escenas nuevas con ocho luchadores en Chromium. Una prueba PostgreSQL local verificó los cinco identificadores, ocho plazas por sala, la autorización del anfitrión y el valor de las salas antiguas.

### Auditoría de los dos modos

La cámara encuadra a los luchadores en escritorio y sigue más de cerca al jugador en ventanas verticales. La comprobación de suelo combina altura, planta de la arena y contacto de Rapier. Esto cierra los saltos desde dentro de la plataforma y desde falsos contactos fuera de los bordes. Los bots que siguen en el escenario dejan de perseguir rivales que ya han caído por debajo.

En Refriega, la reaparición se muestra directamente en una posición válida del mapa. El anillo azul y el HUD indican los 40 pasos de protección, que terminan si el jugador empieza a atacar. La sala replica ese estado. Desde Controles se puede salir de una partida y elegir otro mapa o modo. La simulación recupera hasta 250 ms de pasos entre fotogramas para reducir la ralentización cuando baja la tasa de renderizado.

La auditoría cubre las diez combinaciones en Chromium, con ocho plazas, vista horizontal, vista vertical y regreso al menú. Pasaron 24 pruebas automáticas y 80 simulaciones completas con distintas alineaciones y entradas. Los modelos originales pasaron la comprobación SHA-256.

## Dársena de Ámbar

Dársena de Ámbar es una arena nocturna con dos muelles anchos y un puente central más estrecho. El borde abierto permite expulsiones hacia el agua. La escena se modeló en Blender con una cubierta de madera texturizada, grúas arriostradas, faroles, barcazas y una costa rocosa. El juego carga la escena como un GLB agrupado por materiales y dibuja el agua en Three.js.

Las dimensiones horizontales de Dársena y La Turbina aumentaron un 60 % en este corte. El selector muestra el mapa en 3D antes de la partida y la cámara encuadra el grupo desde el primer fotograma de la ronda. La Dársena usa tres colisionadores con las mismas dimensiones que su plataforma visual. Sus ocho posiciones iniciales y las rutas de la IA se definen en `src/arenas.ts`.

Bur apoya ambos pies al estar quieto. Sus ataques básicos y fuertes son patadas con recuperación. Los nueve luchadores tienen ciclos distintos de caminar y correr. Mantener Mayús con dirección activa la carrera. La cadencia de la animación responde a la velocidad en la simulación.

### Flujo de arte para los mapas

1. Ajusta la planta jugable con pruebas de Rapier. Para la Dársena, abre el [plano editable de Blender](../art/arenas/darsena-ambar.blend) con las plataformas, las ocho salidas y los volúmenes de referencia.
2. Modela la ambientación en Blender. Tripo es una opción para generar piezas decorativas aisladas. Mantén una paleta y una escala coherentes entre piezas.
3. En Blender, revisa escala, pivotes, UV y materiales y exporta cada pieza como GLB. Integra los GLB en Three.js y conserva las dimensiones del suelo en `src/arenas.ts`. Un elemento que pueda obstaculizar al jugador necesita su propio colisionador sencillo y una prueba.
4. Comprueba la lectura del borde, la visibilidad de los ocho luchadores y el rendimiento desde la cámara real. Revisa los derechos de distribución de las piezas antes de incluirlas en Steam.

La Dársena tiene una [fuente editable con todo su arte](../art/arenas/darsena-ambar-arte.blend) y un plano de colisiones separado. Para regenerarlos con las dimensiones del juego, ejecuta desde la raíz:

```sh
npx tsx scripts/dock-layout.ts > dock-layout.json
blender -b --python-exit-code 1 -P scripts/dock-blockout.py -- dock-layout.json art/arenas/darsena-ambar.blend
blender -b --python-exit-code 1 -P scripts/dock-art.py -- dock-layout.json art/arenas/darsena-ambar-arte.blend public/arenas/darsena-ambar.glb
```

La prueba `blender -b --python-exit-code 1 -P scripts/check-bur.py` mide las suelas en la malla exportada durante reposo, marcha, carrera y recuperación de ambos ataques. Las pruebas de Rapier ejecutan ambos modos hasta el resultado con ocho luchadores en cada arena.

### Retratos e interfaz de combate

Los nueve retratos 2D son ilustraciones de cómic con sombras planas, contorno oscuro y paleta cálida. ImageGen usó los diseños originales como referencia. Los PNG maestros están en `art/portraits`. `npm run portraits` exporta los bustos de 384 × 416 para el selector y los primeros planos de 176 × 176 para la ficha y las barras de vida. También acepta identificadores concretos de luchadores.

La vida propia aparece en una tarjeta amplia abajo a la izquierda. Los siete rivales usan tarjetas compactas arriba, en dos filas en formato estrecho. La interfaz muestra vida crítica, eliminaciones y la puntuación de Refriega. Playwright comprueba los retratos, el estado de las barras y su distribución en ambos formatos. Con `PLAY_TO_RESULT=1`, completa también una partida de Supervivencia y comprueba el resultado.


## Corte 0.6 · Plantel, modos y salas de ocho

El menú muestra retratos de los nueve luchadores, renderizados en Three.js a partir de las mismas mallas y poses del juego. En cada partida aparecen ocho participantes. Supervivencia elimina permanentemente durante la ronda y Refriega permite reaparecer, con victoria a cinco eliminaciones o por puntuación al terminar 150 segundos. Las caídas recientes tras un golpe cuentan para quien lo provocó. La pantalla de combate muestra las ocho vidas y las bajas o puntuaciones.

Los botones Online y Contra la IA comparten la selección de modo. La opción local empieza con siete bots. La sala privada usa Supabase Auth, Realtime y funciones de Postgres para limitar el aforo, autorizar al anfitrión y restringir el flujo de entradas a su dueño. La función `steam-auth` verifica la respuesta de Steam OpenID y asocia un SteamID estable a una cuenta Supabase, con prueba de un solo uso para devolver la sesión. Consulta [la configuración](online-steam.md). La sesión de producción con Steam requiere la URL pública del proyecto nuevo y la prueba con cuentas reales.

## Corte 0.5 · Identidad y movimiento · 1 de diciembre de 2026

- Se rediseñaron el menú de selección, la ayuda de controles, el HUD y el panel de resultado. La paleta de cobre, ámbar y marrón oscuro se aplica a la interfaz, el cielo y los materiales de La Turbina. Las mallas estáticas de la arena se agrupan por material y configuración de sombras para reducir llamadas de dibujo.
- La marca angular TRONK RUMBLE y su icono se generan desde `scripts/brand.py`. El PNG de Tronk Studios se conserva tal como figura en el material del estudio. Las fuentes Barlow y Barlow Condensed se sirven localmente bajo SIL OFL.
- La apertura usa el modelo y rig originales de Bronko con un clip de Blender. El encuadre se acerca al guante, Web Audio dispara el golpe seguido de capas de cristal, y los fragmentos se dispersan desde su punto proyectado. La fractura abre el crédito «GAME BY» junto al logo azul de Tronk Studios. El acceso tiene opción de saltar y se adapta a la política de reproducción y a la preferencia de movimiento reducido.
- Se retocaron los once clips de combate por luchador. Los objetivos de cinemática inversa guían tobillos y muñecas. La pelvis desplaza el peso y los ataques articulan anticipación, contacto y recuperación. El salto sigue la fase vertical de Rapier y el aterrizaje absorbe la caída. La presentación interpola posiciones y ajusta la cadencia del ciclo de carrera a la velocidad. En Bur se niveló el apoyo a partir de las suelas asimétricas de su malla. Los modelos y archivos fuente originales mantienen el manifiesto SHA-256 previo.
- Los efectos aplican arcos de ataque, destellos direccionales, guardias hexagonales, polvo y brasas. Los sonidos de golpe combinan un pulso grave y ruido filtrado. Las pisadas y el aterrizaje siguen el movimiento de los luchadores.

Las comprobaciones de este corte incluyen la compilación, las siete pruebas de reglas, la inspección de los clips en Chromium y la apertura con un motor de audio offline. Playwright comprueba que la muestra audible precede al crédito, que se puede saltar la intro y que los recursos de la pantalla inicial proceden de la compilación local.

El corte sigue siendo Supervivencia local y contra la IA. La dirección artística y las pruebas de este hito se concentran en la animación, la presentación y los efectos. Las tareas online de Supabase siguen en la hoja de ruta de lanzamiento.

## Corte 0.4 · 1 de diciembre de 2026

TRONK RUMBLE es un juego 3D de combate cuerpo a cuerpo de Tronk Studios. El primer corte jugable es un duelo de **Supervivencia** en **La Turbina**. Tiene una ronda, 100 PV por luchador y ninguna reaparición. El último luchador que siga en la arena y con vida gana. Una eliminación simultánea produce un empate.

La visión de lanzamiento es un juego gratuito para Steam y navegador, con estética cartoon y estilos de lucha distintos. Todos los personajes se desbloquearán jugando. Skins, otros cosméticos y pases de batalla financiarán el juego sin ventajas competitivas. Cada modo que llegue al lanzamiento debe tener al menos cinco mapas originales.

## Auditoría de la versión 0.3

- El ZIP contenía TypeScript, Vite, Three.js, Rapier, cuatro pruebas y tres arenas que compartían la misma colisión. La compilación de la base pasó tras instalar dependencias en este entorno. Se añadió el archivo de bloqueo.
- El ataque original se resolvía inmediatamente al pulsar una tecla. La caída era la única eliminación, el daño acumulado servía para calcular el empuje y el criterio de tiempo era distinto del de Supervivencia. La cámara tenía una posición fija. La captura original arrancaba la simulación sin garantizar la carga de ambos modelos.
- Blender 4.3.2 importó los nueve originales. Los archivos adjuntos por separado coinciden byte por byte con los del ZIP, incluida la copia duplicada del FBX de Bur. Los FBX y sus 16 texturas y los cinco GLB se conservan íntegros. Comprueba los 25 archivos con `sha256sum -c docs/originales.sha256`.
- Los originales no traían animaciones. Se exportaron diez clips por personaje sobre sus propios huesos. El proceso conserva las mallas con pesos, reconecta los cuatro juegos de texturas FBX, y omite la malla auxiliar independiente `Icosphere` de los cinco GLB de ejecución. La textura combinada de metalicidad y rugosidad de tamaño superior a 2048 se reduce en la copia de ejecución. El origen permanece completo.

| Luchador | Origen | Huesos originales importados | Ataque característico |
| --- | --- | ---: | --- |
| Bronko | FBX | 65 | Martillazo descendente de brazo |
| Pico | FBX | 65 | Patada derecha veloz |
| Rusty | FBX | 65 | Directo de alcance largo |
| Bur | FBX | 65 | Barrido corto de brazo |
| Rexx | GLB | 50 | Gancho derecho |
| Krakx | GLB | 51 | Codazo izquierdo sobre rig propio |
| Wartis | GLB | 40 | Patada zurda |
| Burgor | GLB | 52 | Golpe fuerte con ambos brazos |
| Lornton | GLB | 52 | Barrido amplio de brazo |

Los clips son animaciones in-place generadas y horneadas en Blender con perfiles, poses, ritmo y lado dominante por personaje. La exportación de Pico incluye un nodo auxiliar adicional. Los clips están preparados para iterar en anticipación, contacto de pies y silueta. La captura de inspección permite revisar la deformación con la malla y los huesos superpuestos.

## Combate y arquitectura

`src/rules.ts` contiene las ventanas de ataque y los perfiles. `src/match.ts` avanza Rapier a 60 Hz y consume la misma estructura de entrada para teclado e IA. Ataques, guardia y parry dependen de la orientación. Los golpes y sus defensas se resuelven desde el mismo estado previo al impacto, para permitir intercambios simultáneos. El salto y la esquiva consultan el suelo de Rapier. La expulsión cuenta al cruzar el plano inferior bajo la plataforma.

La guardia reduce el empuje y consume resistencia. Un golpe que supera la resistencia rompe la guardia. El parry cuesta resistencia, abre una ventana breve y deja al atacante expuesto si acierta. La esquiva exige suelo y tiene invulnerabilidad breve. Los ataques básicos y fuertes tienen anticipación, ventana activa y recuperación. El daño acumulado aumenta el empuje hasta el límite que marca la vida restante.

`src/models.ts` carga los GLB, clona los esqueletos y reproduce los clips. El progreso visual de las acciones se deriva del mismo reloj que la simulación. `src/arena.ts` dibuja el disco de la turbina, los paneles, las señales de borde y las torres que lo rodean. La colisión del suelo usa el mismo radio del disco. La escenografía exterior queda fuera del área jugable. La cámara sigue el punto medio y ajusta la distancia según la separación de los luchadores. Los sonidos utilizan síntesis Web Audio y paneo. El juego minimiza las sacudidas con la preferencia de movimiento reducido.

## Verificación del corte 0.4

- Vite generó la compilación de producción con TypeScript estricto. Vite señaló el tamaño del paquete JavaScript, que contiene el runtime WebAssembly de Rapier.
- Las siete pruebas de reglas y simulación pasaron. Cubren anticipación, un impacto por ataque, guardia, parry, esquiva, salto, PV, expulsión y eliminación simultánea.
- Playwright ejecutó el juego de producción en Chromium. Verificó los nueve skins y los diez clips por personaje. Completó un duelo local por expulsión, la revancha local por KO y el duelo contra la IA por expulsión tras recibir daño. Probó salto, esquiva, parry, reinicio de PV y retorno al menú.
- Se revisaron las capturas del plantel con mallas y esqueletos superpuestos en movimiento. El salto produjo una señal Web Audio finita en renderizado offline. La evaluación de la mezcla con altavoces o auriculares sigue pendiente.
- Se comprobó el manifiesto SHA-256 de los 25 archivos originales.

## Mando y primera partida · 3 de diciembre de 2026

El juego usa el esquema estándar de la Gamepad API. La cruceta y el stick recorren los menús, y el botón principal confirma el luchador, modo y partida. El stick aplica una zona muerta radial y conserva la intensidad de marcha. El movimiento diagonal del teclado conserva el límite anterior. Los avisos muestran los botones del mando activo y el diálogo Controles se abre con Menú, Options o Esc. Si el mando activo se desconecta durante una partida local, se abre el diálogo y la simulación se pausa.

La configuración permite iniciar la intro, saltarla, elegir arena, practicar, jugar contra siete bots y accionar la revancha. Las salas online comparten el esquema de juego. Quedan por validar la entrada de texto nativa para códigos de sala, el uso físico del mando en Windows y Steam Deck y su comportamiento en el paquete de Steam. La guía oficial de compatibilidad explica los requisitos de navegación, iconos y teclado en pantalla. [Documentación de Steamworks](https://partner.steamgames.com/doc/steamhardware/compat)

Pasaron 36 pruebas unitarias, la compilación de producción y la prueba de navegador de teclado, intro y HUD. Chromium comprobó la navegación por luchador, modo y arena, la práctica, el combate, la desconexión y una ronda completa de Supervivencia con revancha usando un mando estándar simulado. Se verificaron los SHA-256 de los 25 archivos originales.

## Nuevo selector de luchadores · 3 de diciembre de 2026

El selector reúne los nueve retratos, una vista en vivo del modelo original y los ajustes de partida. La ficha muestra el estilo, la velocidad, el alcance del golpe básico y el empuje del ataque fuerte a partir de las reglas de combate. La cámara encuadra al luchador dentro de su ficha según el tamaño de pantalla. La cuadrícula pasa a una columna en móviles. Los mandos saltan al modo activo al entrar desde el plantel y al luchador seleccionado al regresar.

La interfaz usa azul tinta y turquesa, con acentos por luchador y por modo. La vista previa ilumina el modelo con una luz fría de relleno. La referencia de Brawl Stars fue la lectura rápida del plantel y la vista de preparación en 3D. [Notas de Supercell](https://supercell.com/brawlstars/en/blog/game-updates/release-notes-november-2026/)

Se verificaron los nueve retratos, la selección de arena y luchador, el inicio de una ronda de ocho, la práctica con mando y el diseño de 1440 y 390 píxeles. Los SHA-256 de los 25 archivos originales coinciden con el manifiesto.

## Contactos en las poses de los luchadores · 3 de diciembre de 2026

La dirección de los brazos se calcula a partir de los hombros del rig. En Bur, el giro entre hombros y pelvis colocaba el puño izquierdo dentro del pecho. Se ajustaron también la separación de codos, la guardia, los brazos durante la marcha y la trayectoria de recuperación de los golpes donde la forma de cada modelo lo requería.

El validador de Blender `scripts/check-poses.py` analiza los GLB exportados en sus fotogramas e interpolaciones intermedias. Comprueba contactos entre manos, antebrazos, torso y cabeza a partir de las zonas de malla controladas principalmente por esos huesos. Se conservaron la geometría, los pesos, las texturas y las matrices de enlace de los nueve modelos.

La revisión final cubrió 6.345 poses de 109 clips en los nueve luchadores y no encontró intersecciones entre las zonas comprobadas. La prueba de Bur confirmó el apoyo de ambos pies en reposo, el ciclo de marcha y carrera y la recuperación tras las dos patadas. Pasaron la compilación, 36 pruebas automatizadas y la revisión de Chromium.

## Menús y progresión local · 3 de diciembre de 2026

Inicio concentra el modo, la arena y las acciones para jugar contra la IA, practicar o acceder a una sala online. Luchadores permite inspeccionar y seleccionar, con Bronko, Pico y Bur disponibles al inicio. Opciones guarda volumen, silencio y las sacudidas de cámara. La paleta combina ciruela, coral y cobre con menta, azul y violeta.

La primera temporada, Dársena de Ámbar, tiene ocho niveles de 100 XP. Cada ronda completada contra la IA otorga 45 Fichas y 100 XP, o 65 Fichas y 150 XP si se gana. Las Fichas desbloquean luchadores. Las recompensas reclamadas del pase dan Fichas, Prismas o el marco Eclipse de Ámbar. Los Prismas compran marcos, que se reflejan en la selección y en la tarjeta de vida del jugador. La progresión y las opciones se guardan en el navegador. La vinculación con cuentas de Steam y la concesión autoritativa de recompensas online requieren un servicio de partida conectado a Supabase.

Playwright completó una ronda de ocho, reclamó el primer nivel, equipó Cobre vivo, desbloqueó a Rusty y recuperó el perfil tras recargar. También se verificaron Intro, selección, HUD, menús en escritorio y móvil, y los 25 archivos originales con SHA-256. Pasaron 41 pruebas y la compilación de producción.

## Distribución en Steam

La compilación de Vite sirve como base común para Steam y navegador. Menús, intro, modelos, fuentes y sonidos de Supervivencia se sirven desde la propia compilación. El paquete de Steam necesitará un anfitrión de escritorio con WebGL 2 y un ejecutable que inicie el juego. La selección del anfitrión, la integración de Steamworks y el envío a SteamPipe quedan pendientes.

La prueba de lanzamiento debe cubrir inicio sin conexión, controles con mando, resolución y pantalla completa, audio con dispositivo real y rendimiento mínimo en Windows y Steam Deck si forma parte del soporte anunciado. La ficha y los materiales promocionales deben reflejar las prestaciones validadas. Antes de distribuir, revisa los derechos comerciales de los modelos y texturas originales y conserva los avisos de licencia de las fuentes y demás dependencias.

## Pendiente antes de lanzamiento

- Conexión al proyecto Supabase alojado, prueba de Steam con cuentas reales, perfiles visibles, progresión y desbloqueos validados por un servidor de partida.
- Pruebas online con latencia real y un servidor autoritativo dedicado para competición. Las salas privadas de este corte usan al anfitrión como autoridad de la partida.
- Balance entre luchadores, trabajo adicional de animación y mezcla sonora en hardware real, soporte táctil, validación del mando en hardware real y revisión del rendimiento en equipos de gama baja.
- Paquete y pruebas de distribución para Steam, confirmación de los derechos comerciales de los activos, catálogo de cosméticos y pases de batalla.


## Prototipo de Pack Fundador · 0.6

La tienda y el selector presentan Guardamareas para Bronko y Farol Abisal para Rusty. Las hombreras, brazales y estandarte del primero y el casco con farol, peto y depósitos del segundo son geometría original vinculada al esqueleto en el cliente. Se pueden girar en el selector y probar gratis en práctica, incluso antes de desbloquear al luchador. La prueba no altera atributos, físicas, Fichas ni XP. El prototipo no registra compras ni equipamiento en partidas normales.

Las victorias contra la IA guardan el mejor tiempo personal por modo y arena en el perfil local. La marca aparece al seleccionar la partida y en el resultado, incluso después de una derrota si ya había una victoria registrada. Los récords no cambian las recompensas existentes.


## Resultado de ronda y controles táctiles · 0.6

El final de partida muestra victoria, derrota o empate, un dato del modo y el tiempo de juego. En las rondas contra la IA se puede repetir o empezar en la siguiente arena con la misma selección desde el resultado. La pausa, los premios y las marcas personales conservan sus reglas.

En pantallas táctiles hay una palanca analógica y botones que admiten dos dedos simultáneos. Teclado, mando y pantalla comparten el mismo formato de entrada. La pausa y la cancelación del gesto limpian la entrada activa. El [plan de entrega](entrega-y-lanzamiento.md#prueba-de-juego-y-evidencia-para-la-entrega) incluye una prueba con personas para medir la repetición voluntaria de rondas.


## Dificultad, rotación y marcas personales · 0.6

Las partidas contra la IA tienen tres niveles. Principiante deja más tiempo entre ataques y reduce la presión al acercarse. Normal conserva el ritmo anterior. Experto se acerca antes y, ante algunos ataques que ya han comenzado y podrían alcanzarle, bloquea o desvía el golpe dentro de la ventana normal. Los niveles cambian las decisiones, con las mismas reglas de daño, resistencia y alcance. En Fútbol, Experto se adelanta al balón en movimiento y aprovecha la parte exterior del alcance de sus remates.

Cada partida nueva rota quién entra y dónde empieza. Revancha y el cambio de arena conservan el plantel y la dificultad. Desde el resultado, «Nuevos rivales» cambia la alineación con el mismo modo, arena y dificultad. La pestaña «Marcas» permite consultar los tiempos de victoria guardados en este dispositivo por modo, arena y dificultad. Los datos anteriores siguen accesibles en Normal.

Validación reproducible: `npm run test:balance -- --difficulty=rookie`, `--difficulty=normal` y `--difficulty=expert` recorren dos alineaciones por cada cruce de modo y arena. Las pruebas de navegador cubren persistencia del nivel, filtros de marcas, cambios de rivales, mando y Fútbol en Experto.

Pasaron 49 pruebas automatizadas, la compilación, Chromium con teclado, mando y táctil, la prueba de progresión y las capturas. Las 120 rondas del banco de balance terminaron. En Fútbol cerraron por goles 3 de 10 en Principiante, 8 de 10 en Normal y 6 de 10 en Experto. Los 25 archivos originales coinciden con el manifiesto SHA-256.

## Controles, lectura de partida y carga de revanchas · 0.6

La revisión del 4 de diciembre cubre controles personalizables, pausa al perder el foco, lectura del jugador y del balón, señales de resultado, carga y liberación de modelos y espera en sala. Las pruebas específicas de teclado y resolución se ejecutan con `npm run test:keyboard`. La [auditoría de jugabilidad](auditoria-jugabilidad.md#revisión-integral-del-4-de-diciembre-de-2026) recoge los hallazgos por área y las comprobaciones que requieren jugadores y equipos reales.

## Integración de las dos líneas de desarrollo · 7 de diciembre

La cuenta atrás y el reintento de carga de la rama principal funcionan con las alineaciones rotatorias y la dificultad elegida. La revancha conserva los ocho puestos. El acceso a «Practicar bloqueo» desde una eliminación abre un duelo con dos participantes. La tienda permite probar las dos skins con accesorios en 3D y el cargador conserva el traje al reiniciar la práctica. El selector recupera las entradas individuales, la respiración y el parpadeo de los retratos con respeto a la preferencia de movimiento reducido.

En la versión integrada pasaron 52 pruebas unitarias, la compilación y el manifiesto SHA-256. Chromium verificó la carga tras un 503 simulado, una ronda completa y su revancha, la prueba del traje, el cambio de arena y las recompensas, el mando simulado, el multitáctil, el teclado reasignado y el panel F3. Se generaron las capturas del selector y de la arena. La validación online con ocho cuentas de Steam sigue pendiente.

### Supervivencia: barrido de arena

Un aviso y una flecha muestran por dónde entrará la onda. Saltarla recupera 14 de resistencia; el bloqueo reduce el coste de 29 a 7. La onda no hace daño ni empuja fuera. La práctica y los otros modos conservan sus reglas. Esta adaptación parte del `main` de GitHub y usa sus cinco arenas y su red actuales; el Filo y otras funciones de la beta web no se importan en esta rama. El anfitrión manda la resistencia por el estado que ya existe, y el invitado dibuja la onda según el reloj de simulación confirmado.
