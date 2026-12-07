# TRONK RUMBLE

Versión 0.6 de **TRONK RUMBLE**. Disputa partidas de ocho plazas con un plantel de nueve luchadores. Los cuatro modos comparten cinco arenas, **La Turbina**, **Dársena de Ámbar**, **Caldera del Sol**, **Mercado del Vendaval** y **Observatorio del Eclipse**.

- **Supervivencia** · Gana el último luchador en pie.
- **Refriega** · Reaparece tras caer. Gana quien consiga cinco eliminaciones o lidere al terminar los 150 segundos. Si los mejores puntúan igual, hay empate.
- **Fútbol** · Dos equipos de cuatro. Empuja el balón o remata con J o K. Gana el primer equipo en marcar tres goles o el que lidere al terminar los 150 segundos.
- **Rey de la Colina** · Dos equipos de cuatro. El equipo con más luchadores dentro de la zona acumula tiempo. Gana al sumar 25 segundos de control o al liderar cuando acaba la ronda.

En **Inicio**, **Practicar combate** abre un ejercicio con un rival pasivo. Selecciona Fútbol para ver **Practicar remates**. Pulsa **R** para reiniciar el ejercicio.

En **Entrenamiento** puedes practicar bloqueo, parry o esquiva. Espera al aviso del rival y usa el botón que indica la señal verde. El marcador distingue aciertos e intentos. El menú **Pausa** permite reanudar, reiniciar una partida local o volver al inicio.

Al terminar **Supervivencia** contra la IA, el resultado muestra tu puesto, eliminaciones y tiempo en pie. Si quedaste fuera por KO, desde el resultado puedes practicar bloqueo con el mismo luchador y arena.

**Jugar contra la IA** reúne a tu luchador y siete oponentes controlados por el juego. **Jugar online** abre la sala privada. Al crearla, el anfitrión fija el modo y la arena seleccionados en el menú. La conexión online requiere un proyecto Supabase configurado con las migraciones de este repositorio.

Las partidas contra la IA tienen una cuenta atrás que muestra los controles principales. En **Refriega**, tu tarjeta de combate indica el progreso hacia cinco eliminaciones y el tiempo para reaparecer.

Completa partidas contra la IA para ganar Fichas y experiencia. Las Fichas desbloquean personajes en **Luchadores**. Reclama Prismas en el **Pase de batalla** y úsalos para comprar marcos en la **Tienda**. El progreso actual se guarda en el navegador.

## Ejecutar

Requiere Node.js 22 o superior y un navegador con WebGL 2.

```sh
npm ci
npm run dev
```

Abre la dirección que indica Vite. También puedes usar `iniciar-windows.bat`. Si el navegador requiere un gesto para reproducir audio, pulsa **Entrar al juego** para activar la intro. **Saltar intro** va directamente al menú. Selecciona tu personaje en **Luchadores** y elige modo, arena y partida en **Inicio**. En **Opciones** puedes ajustar el volumen y las sacudidas de cámara.

La cruceta y el stick izquierdo recorren el menú. Pulsa **A** o **✕** para elegir y **B** o **○** para cerrar un diálogo. En el selector de arena, izquierda y derecha cambian de mapa.

| Acción | Teclado | Xbox y mandos estándar | PlayStation |
| --- | --- | --- | --- |
| Caminar | WASD | Stick izquierdo o cruceta | Stick izquierdo o cruceta |
| Correr | Mantener Mayús | Mantener RB | Mantener R1 |
| Saltar | Espacio | A | ✕ |
| Ataque básico | J | X | □ |
| Ataque fuerte | K | Y | △ |
| Esquivar | L | B | ○ |
| Bloquear | Mantener Q | Mantener LT | Mantener L2 |
| Parry | E | LB | L1 |
| Abrir controles | Esc | Menú | Options |
| Reiniciar práctica | R | Vista | Crear/Share |

Golpear por detrás atraviesa la guardia. Bloquear consume resistencia, y si queda poca una guardia puede romperse. El parry exige anticipar el impacto. Los golpes fuertes empujan más cerca del borde y cuanto menos PV le quedan al rival.

## Validación

```sh
npm test
npm run build
npm run preview
```

Para las pruebas de navegador y las capturas, instala Chromium con `npx playwright install chromium` o configura `CHROMIUM_PATH` con un ejecutable del sistema. Con el servidor en marcha:

```sh
BASE_URL=http://localhost:4173 npm run test:browser
BASE_URL=http://localhost:4173 npm run test:round-start
BASE_URL=http://localhost:4173 npm run test:controller
BASE_URL=http://localhost:4173 npm run test:training
BASE_URL=http://localhost:4173 npm run test:progression
BASE_URL=http://localhost:4173 npm run test:performance
BASE_URL=http://localhost:4173 npm run capture
```

En PowerShell, usa `$env:BASE_URL = "http://localhost:4173"` antes de los comandos npm. Abre `/?inspect` para abrir el vestíbulo de inspección, superponer los esqueletos y previsualizar los clips. `npm run bake` regenera los GLB animados mediante Blender 4.3.2. La marca del juego y su icono se pueden regenerar con `python scripts/brand.py` y Pillow.

Pulsa **F3** para medir FPS, llamadas de dibujo y triángulos. Ejecuta `npm run test:balance` para simular los cuatro modos en las cinco arenas con ocho bots. Con `npm run --silent test:balance -- --json` puedes guardar y comparar resultados.

Regenera los retratos y avatares WebP desde las ilustraciones de `art/portraits` con `npm run portraits`. Consulta [la configuración de Steam y Supabase](docs/online-steam.md) y [el documento maestro](docs/maestro.md) para el inventario de assets, las decisiones de combate, el estado del juego y los hitos de lanzamiento.

Consulta [el plan de entrega y lanzamiento](docs/entrega-y-lanzamiento.md), [los créditos](CREDITOS.md) y [el traspaso técnico](docs/traspaso.md).
