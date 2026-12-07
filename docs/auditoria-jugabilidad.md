# Auditoría de jugabilidad de TRONK RUMBLE

Revisión del 2 de diciembre de 2026. La comparación usa documentación oficial. Los fallos de TRONK RUMBLE se verificaron con su código, pruebas de Rapier y Chromium.

| Referencia | Qué aporta al género | Hallazgo en TRONK RUMBLE |
| --- | --- | --- |
| Brawlhalla | Entrenamiento con cajas de impacto visibles durante las ventanas activas. | El jugador tenía que entrar a una ronda con siete bots para aprender el alcance. Una pulsación breve durante la recuperación se descartaba. [Notas oficiales](https://cms.brawlhalla.com/news/2-12-3-patch-notes/) |
| Rocket League | Práctica libre del balón y reposición para repetir acciones. | Fútbol solo permitía ensayar remates en un partido, mientras la IA disputaba el balón. [Controles oficiales de práctica](https://www.rocketleague.com/news/using-the-new-free-play-controls-and-training-pack-refresh) |
| Party Animals | Controles de mando documentados y juego local desde la sala. | La versión auditada dependía del teclado. El mando estándar ya tiene navegación y combate en Chromium. Queda la validación en Steam y Steam Deck. [Guía oficial de juego local](https://wp-support.partyanimals.com/2025/05/08/how-do-i-play-local-split-screen-with-multiple-players/) |

## Cambios aplicados

- El combate retiene una acción humana durante siete pasos de simulación, unos 117 ms. Si se puede ejecutar dentro de ese plazo, se consume una vez. La ventana se aplica también a las entradas de la sala que ejecuta el anfitrión.
- El HUD propio muestra la resistencia. Bloqueo, esquiva y parry dependen de ella.
- La cámara reacciona a impactos cercanos. Los avisos de combate son más pequeños y el audio se sitúa respecto al jugador. Gol y comienzo mantienen sus avisos de ronda.
- El selector ofrece práctica local en los cinco mapas. Con Fútbol seleccionado, abre un campo vacío con el balón. Con los otros modos, abre un duelo con un rival pasivo. R reinicia el ejercicio. La práctica queda fuera del marcador competitivo y admite repetir el ejercicio sin límite de tiempo.

- El entrenamiento defensivo usa ataques rápidos y fuertes reales. Su aviso muestra cuándo pulsar, señala si se actuó pronto o tarde y repone automáticamente cada intento.
- La pausa permite reanudar y reiniciar las partidas locales. La ayuda de teclas queda disponible durante la práctica y en el diálogo de controles.

## Mejoras pendientes por prioridad

1. Validar el mando físico en Windows y Steam Deck. Integrar entrada de texto nativa y reasignación de controles antes de anunciar plena compatibilidad.
2. Prueba online real. Medir a ocho jugadores, reconexión y latencia entre regiones. La práctica local reduce la entrada inicial, y el rendimiento competitivo depende de una simulación autoritativa alojada.

La cobertura incluye una pulsación tardía y otra fuera de la ventana, práctica en los cinco mapas, rival pasivo y práctica que continúa después del límite de una ronda. Playwright comprueba que la resistencia baja con la esquiva, R repone la situación inicial y K mueve el balón en la práctica del Observatorio.

## Revisión integral del 4 de diciembre de 2026

| Área | Hallazgo, intervención y criterio para la siguiente prueba |
| --- | --- |
| Combate y cámara | En los combates por equipos el aro propio compartía color con tres aliados. Una flecha bajo los pies identifica al jugador y señala hacia dónde va a golpear. Los avisos de contacto identifican las acciones propias y las eliminaciones atribuidas, incluso cuando el rival cae lejos. En Refriega la reaparición local indica cuántos segundos quedan. Comprobar con jugadores nuevos si encuentran a su personaje después de un KO. |
| Modos, arenas e IA | Fútbol ya distinguía las porterías, pero con sombras desactivadas costaba leer la altura del balón. Un aro proyecta su posición sobre el suelo jugable cuando está en el aire. El banco anterior completó 120 rondas. En diez rondas de Fútbol por dificultad llegaron al objetivo de goles tres en Principiante, ocho en Normal y seis en Experto. Para calibrar la dificultad falta medir ocasiones, goles y victorias de personas frente a cada nivel. |
| Entrada y accesibilidad | Las doce acciones de teclado se reasignan desde Controles. Asignar una tecla ocupada intercambia las dos acciones. La práctica y el entrenamiento enseñan las teclas seleccionadas. Fuera de foco, una sesión local se pausa y espera a que el jugador la reanude. Quedan pruebas con mandos físicos y pantallas táctiles pequeñas. |
| Sonido y presentación | Las pisadas y aterrizajes se sitúan alrededor del oyente igual que los impactos. Gol, victoria, derrota y empate tienen señales sonoras propias. El marcador y el resultado siguen comunicando esos eventos en silencio. |
| Rendimiento y carga | Las revanchas reutilizan la escala y el centrado de cada modelo. Al reemplazarlo se liberan las texturas de sus esqueletos clonados. Si falla una carga parcial se liberan los compañeros ya preparados. La opción de rendimiento limita la resolución interna y desactiva las sombras dinámicas. Queda medir los tiempos de fotograma en equipos de jugadores. |
| Salas privadas | Un error transitorio al consultar la sala activa nuevos intentos espaciados. Las plazas se ordenan antes de asignar los personajes. Falta probar en Supabase con ocho cuentas, medir latencia y pérdida, y verificar qué ve cada participante si sale el anfitrión. |
| Progresión, tienda y repetición | El perfil local conserva marcas, dificultad y preferencias. Las skins se pueden probar y el resultado ofrece revancha directa. La disposición a repetir o comprar requiere observación humana. Para vender el pack faltan derechos comerciales confirmados y un flujo de compra con restauración de derechos de acceso. |
| Distribución y calidad | Los tests de simulación, navegador y compilación protegen el prototipo. Para comparar con un lanzamiento comercial faltan mediciones de estabilidad en equipos objetivo y sesiones externas con jugadores que lleguen por primera vez. |
