# Disfrute y ganas de repetir en TRONK RUMBLE

La primera ronda debe permitir que cada jugador haga algo que le salga bien, entienda una derrota y pueda intentar otra estrategia. La prueba principal será si, después de ver el resultado y tener una salida clara, elige empezar otra partida. Las rondas de bots sirven para medir el ritmo y comprobar las reglas. Las ganas de repetir las mediremos con personas.

La identidad de TRONK puede aparecer en momentos que los jugadores quieran contar. Por ejemplo, esquivar la patada de Bur en el puente de Dársena y devolverlo fuera con un solo golpe. Conserva los avisos que permiten leer la acción y pregunta en la prueba qué momento de la partida contarían a un amigo.

## Qué encontraron los estudios

- **Competencia, autonomía y relación social.** Ryan, Rigby y Przybylski encontraron en cuatro estudios que sentirse capaz de actuar y tener margen para decidir se asociaba con el disfrute. En la encuesta a jugadores online, la relación con otros también se asoció con las ganas de seguir jugando. En TRONK, el jugador debe poder aprender una defensa y elegir cuándo practicarla. Son asociaciones en juegos y poblaciones distintas. [Ryan et al., 2006](https://doi.org/10.1007/s11031-006-9051-8)
- **Un reto que se disfruta.** En cuatro rondas de Halo 3 con 42 personas, la valoración de cuánto se disfrutaba el desafío aportó información adicional a la dificultad percibida. En TRONK conviene preguntar por ambos aspectos por separado y probar la primera ronda con principiantes y personas acostumbradas al género. Este estudio se hizo con un shooter y autoinformes. [Corcos, 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5954478/)
- **Competición amistosa.** En un experimento con 139 participantes de Madden ’08, la combinación de competición y un rival que mostró trato amable aumentó el disfrute. Una prueba para TRONK sería dar a un grupo la opción de volver a jugar junto desde el mismo lobby. El estudio probó interacciones en pareja. El efecto en salas de ocho queda por medir. [Schmierbach et al., 2012](https://doi.org/10.1080/15213269.2012.702603)

## Qué probar primero

1. **Una derrota comprensible.** El resultado nuevo de Supervivencia local muestra puesto, eliminaciones acreditadas y tiempo en pie. Si el jugador cae de la arena, recibe un consejo de posición. Si queda fuera por KO, puede practicar bloqueo directamente con el mismo luchador y arena. Revancha sigue disponible desde el resultado y vuelve a las mismas condiciones.
2. **Una primera pelea que permita aprender.** Comparar Supervivencia con Refriega como primer modo sugerido. Ambos reúnen ocho luchadores. Refriega permite volver tras una caída. Busca el tiempo hasta el primer golpe del jugador, las rondas terminadas y qué hizo que el jugador quisiera seguir o salir. Mide aparte el tiempo desde pulsar Jugar hasta el primer paso de simulación, con la caché fría y caliente.
3. **Una segunda ronda con la misma gente.** Cuando funcione el online de ocho, probar que el grupo conserve la sala y que cada jugador decida si vuelve a jugar. Cuenta rondas válidas y grupos que inician una segunda. Recoge qué pasó cuando alguien quiso salir o perdió la conexión.

## Cómo medir el primer cambio

Asigna cada participante a una versión del resultado con la misma arena, IA, luchador inicial y reglas. El commit `fd0fdf4` permite reproducir la pantalla anterior con los mismos cosméticos disponibles. Registra cuántas personas empiezan, llegan al resultado e inician voluntariamente la revancha. Reporta la fracción de segundas rondas iniciadas sobre primeros resultados válidos y los recuentos absolutos. Registra por separado quién elige entrenar, vuelve al menú o sale. Pregunta después qué entendieron de su derrota, qué intentarían cambiar y cómo puntúan dificultad y disfrute del reto. Una prueba pequeña descubre problemas y orienta la siguiente iteración.

Para el piloto basta con un recuento voluntario por sesión y observaciones resumidas. Mantén separados los resultados contra la IA y los de grupos online. El resumen de partida se calcula en memoria.

## Diseño de próximos cosméticos

Las dos variantes del Pack Fundador se retiraron porque aplicaban cambios de color y emblemas sobre la misma indumentaria. Los próximos aspectos deben contar algo propio del luchador con piezas de vestuario, materiales y detalles grandes que se lean desde la cámara real. En Blender, comprueba los nuevos accesorios en reposo, carrera, ataque y recuperación, y verifica que el rig, los volúmenes de colisión y las señales de ataque sigan siendo legibles. Las Fichas y los personajes se ganan jugando.
