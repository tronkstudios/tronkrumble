# TRONK RUMBLE

- Mantén las reglas y la simulación independientes del DOM, Three.js y la red. Usa TypeScript estricto, Vite, Rapier, Playwright, Blender y Git. Usa Supabase Auth y Realtime para cuentas vinculadas a Steam y salas privadas. La progresión persistente queda pendiente de la autoridad del servidor.
- Preserva byte por byte los FBX, GLB y mapas de textura originales en `public/models`. El juego carga las exportaciones regenerables de `public/models/animated`. No uses geometría de sustitución cuando falle un luchador.
- Ejecuta `npm test` y `npm run build` después de cambios importantes. Con Vite en marcha, ejecuta `npm run test:browser` y `npm run capture` cuando cambies modelos, cámara, interfaz o combate. El modo `/?inspect` permite revisar los esqueletos y los clips.
- Respeta los derechos de los activos. Trabaja con servicios externos y créditos solo cuando se autorice. Registra el alcance, la versión y los resultados de las pruebas en `docs/maestro.md`.

## Progreso del 1 de diciembre de 2026

Base 0.3 importada a Git. Se añadieron exportaciones Blender con diez clips para cada luchador, simulación de Supervivencia a 60 Hz, La Turbina, una cámara de combate adaptativa, efectos reutilizables y audio Web Audio. La ronda admite IA y dos jugadores locales. El documento maestro registra la validación y las funciones pendientes.


## Pulido visual 0.5 del 1 de diciembre de 2026

Las exportaciones de Blender incorporan apoyo de pies mediante cinemática inversa, guardias con objetivos para manos, desplazamiento de pelvis, recuperación y un clip de aterrizaje. Bronko tiene un clip separado para la intro. El módulo de presentación sincroniza los clips con el combate y el audio de las pisadas. La interfaz incluye el nuevo logo del juego, el crédito con el logo original de Tronk Studios y los menús y HUD cálidos. Verifica la secuencia del impacto, la opción de saltar y el retorno al menú con `npm run test:browser`.


## Selección, modos y salas de ocho · 0.6

El selector usa nueve retratos de los modelos originales. Supervivencia y Refriega empiezan con ocho plazas. La IA aporta siete rivales en partidas offline. Online utiliza códigos de sala y espera ocho conexiones verificadas. El acceso con Steam y las credenciales del servidor viven en la función de Supabase. Mantén las cuentas asociadas al SteamID confirmado y verifica la migración de salas antes de conectarla a un proyecto alojado.

Consulta [el traspaso técnico](docs/traspaso.md) antes de continuar con Supabase, el logo oficial o la publicación en Steam.


## Dársena de Ámbar

Las cinco arenas comparten los cuatro modos de ocho luchadores. Actualiza `src/arenas.ts` al cambiar la planta o una salida y revisa los objetivos definidos en `src/objectives.ts`. Caldera, Mercado y Observatorio exportan su escena en Blender con esa misma planta. Ejecuta `npm run test:arenas` para comprobar los GLB y `npm run test:team-modes` para comprobar Fútbol y Rey de la Colina. Mantén sincronizados los identificadores de modos y mapas con Supabase.

La prueba de arenas recorre las diez combinaciones y sale al menú desde Controles entre partidas. Conserva la comprobación de planta, altura y contacto para los saltos. En Refriega, la protección de reaparición se cancela al iniciar un ataque.


La ambientación editable de Dársena está en `art/arenas/darsena-ambar-arte.blend`. Regenera el GLB tras cambiar el arte y comprueba su encuadre con ocho luchadores. Al retocar la postura de Bur, verifica las suelas deformadas del GLB durante reposo, marcha, carrera y recuperación de sus patadas.

Los retratos del selector y de las barras se exportan desde las ilustraciones 2D de `art/portraits` con `npm run portraits`. Conserva la tarjeta propia separada de las siete rivales y verifica la legibilidad de ambas en escritorio y formato estrecho. El menú prescinde de subtítulos promocionales.

La práctica es una sesión local independiente del lobby. Comprueba el reinicio, la resistencia y los remates con `npm run test:practice`. Conserva la duración de la retención de acciones en pasos de simulación. Ejecuta `npm run test:training` para comprobar los aciertos y errores de defensa con Playwright. Conserva las ventanas de defensa en `src/rules.ts` y la lógica de los ejercicios aislada de la red.

## Controles de mando

La Gamepad API usa el esquema estándar. Conserva la dirección del teclado, la intensidad analógica del stick y la pausa offline si se desconecta el mando activo. Ejecuta `npm run test:controller` cuando cambies la entrada o la navegación. Activa `PLAY_TO_RESULT=1` para incluir una ronda completa de Supervivencia y la revancha.


La vista previa de selección usa el modelo original y se encuadra dentro de `#fighter-stage`. Al cambiar su distribución, comprueba los nueve retratos, el encuadre del modelo y el salto de foco entre plantel y opciones con mando.

## Comprobación de poses

Después de hornear, ejecuta `blender -b --python-exit-code 1 -P scripts/check-poses.py` para comprobar contactos en los GLB. Puedes añadir `-- bur` u otros identificadores para repetir la comprobación de unos luchadores concretos. Al revisar brazos, utiliza la orientación de los hombros del rig y comprueba la recuperación de los golpes.


## Menús y progreso local

`src/progression.ts` contiene las reglas de monedas, pase y desbloqueos. Mantén las Fichas ligadas a partidas y los Prismas a cosméticos. Ejecuta `npm run test:progression` para comprobar una partida, el canje y la persistencia, y `npm run test:controller` al cambiar la navegación.

## Entrega académica y medición

La [guía de entrega y lanzamiento](docs/entrega-y-lanzamiento.md) enlaza las sesiones del curso, la evidencia y las pruebas pendientes de red. F3 muestra métricas del renderer. Ejecuta `npm run test:performance` con el juego servido cuando cambies la instrumentación. Usa `npm run test:balance` para registrar rondas completas en los cuatro modos y cinco arenas antes y después de cambiar el balance.

## Resultado y cosméticos

`src/round-review.ts` calcula el resumen de Supervivencia local a partir de las eliminaciones de la ronda. Activa `PLAY_TO_RESULT=1` al probar cambios del resultado o la revancha. Consulta [las hipótesis de disfrute y el plan de pruebas](docs/disfrute-y-revancha.md). Los próximos aspectos del Pack Fundador deben incorporar vestuario con piezas propias y conservar la lectura de las acciones.

## Preparación y carga de partida

Ejecuta `npm run test:round-start` con Vite en marcha al cambiar la cuenta atrás o la carga de modelos. La preparación de la partida local mantiene congelada la simulación hasta dar paso al combate. Al sustituir el plantel visible, libera los modelos clonados y comparte la caché de geometrías y texturas.
