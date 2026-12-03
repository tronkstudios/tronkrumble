# TRONK RUMBLE

Versión 0.6 de **TRONK RUMBLE**. Elige entre nueve luchadores y disputa partidas de ocho plazas. Contra la IA puedes elegir **La Turbina** o **Dársena de Ámbar** en el menú.

- **Supervivencia** · Gana el último luchador en pie.
- **Refriega** · Reaparece tras caer. Gana quien consiga cinco eliminaciones o lidere al terminar los 150 segundos. Si los mejores puntúan igual, hay empate.

**Jugar contra la IA** reúne a tu luchador y siete oponentes controlados por el juego. **Jugar online** abre la sala privada. El anfitrión elige el modo, comparte el código y comienza en La Turbina con ocho jugadores conectados. La conexión online requiere un proyecto Supabase configurado.

## Ejecutar

Requiere Node.js 22 o superior y un navegador con WebGL 2.

```sh
npm ci
npm run dev
```

Abre la dirección que indica Vite. También puedes usar `iniciar-windows.bat`. Si el navegador requiere un gesto para reproducir audio, pulsa **Entrar al juego** para activar la intro. **Saltar intro** va directamente al menú. Elige tu retrato, el modo y un tipo de partida.

| Acción | Teclado |
| --- | --- |
| Caminar | WASD |
| Correr | Mantener Mayús mientras te mueves |
| Saltar | Espacio |
| Ataque básico | J |
| Ataque fuerte | K |
| Esquivar | L |
| Bloquear | Q (mantener) |
| Parry | E |
| Pausar la partida contra la IA | Esc |

Las partidas contra la IA se pausan al pulsar Esc, al usar el botón **Pausa** o al salir de la pestaña. Desde la pausa puedes continuar, reiniciar con la misma selección o volver al menú.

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
BASE_URL=http://localhost:4173 npm run capture
```

En PowerShell, usa `$env:BASE_URL = "http://localhost:4173"` antes de los comandos npm. Abre `/?inspect` para abrir el vestíbulo de inspección, superponer los esqueletos y previsualizar los clips. `npm run bake` regenera los GLB animados mediante Blender 4.3.2. La marca del juego y su icono se pueden regenerar con `python scripts/brand.py` y Pillow.

Regenera los retratos y avatares WebP desde las ilustraciones de `art/portraits` con `npm run portraits`. Consulta [la configuración de Steam y Supabase](docs/online-steam.md) y [el documento maestro](docs/maestro.md) para el inventario de assets, las decisiones de combate, el estado del juego y los hitos de lanzamiento.

Consulta [el traspaso técnico](docs/traspaso.md) al retomar el trabajo.
