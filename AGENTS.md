# TRONK RUMBLE

- Mantén las reglas y la simulación independientes del DOM, Three.js y la red. Usa TypeScript estricto, Vite, Rapier, Playwright, Blender y Git. Supabase es el servicio previsto para cuentas, progresión y funciones online.
- Preserva byte por byte los FBX, GLB y mapas de textura originales en `public/models`. El juego carga las exportaciones regenerables de `public/models/animated`. No uses geometría de sustitución cuando falle un luchador.
- Ejecuta `npm test` y `npm run build` después de cambios importantes. Con Vite en marcha, ejecuta `npm run test:browser` y `npm run capture` cuando cambies modelos, cámara, interfaz o combate. El modo `/?inspect` permite revisar los esqueletos y los clips.
- Respeta los derechos de los activos. Trabaja con servicios externos y créditos solo cuando se autorice. Registra el alcance, la versión y los resultados de las pruebas en `docs/maestro.md`.

## Progreso del 1 de diciembre de 2026

Base 0.3 importada a Git. Se añadieron exportaciones Blender con diez clips para cada luchador, simulación de Supervivencia a 60 Hz, La Turbina, una cámara de combate adaptativa, efectos reutilizables y audio Web Audio. La ronda admite IA y dos jugadores locales. El documento maestro registra la validación y las funciones pendientes.


## Pulido visual 0.5 del 1 de diciembre de 2026

Las exportaciones de Blender incorporan apoyo de pies mediante cinemática inversa, guardias con objetivos para manos, desplazamiento de pelvis, recuperación y un clip de aterrizaje. Bronko tiene un clip separado para la intro. El módulo de presentación sincroniza los clips con el combate y el audio de las pisadas. La interfaz incluye el nuevo logo del juego, el crédito con el logo original de Tronk Studios y los menús y HUD cálidos. Verifica la secuencia del impacto, la opción de saltar y el retorno al menú con `npm run test:browser`.
