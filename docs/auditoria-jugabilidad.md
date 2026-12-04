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
