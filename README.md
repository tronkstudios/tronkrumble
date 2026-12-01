# TRONK RUMBLE

Versión 0.5 de Supervivencia en **La Turbina**, con una nueva identidad visual e intro y los nueve luchadores originales. Permite jugar contra la IA o contra otra persona con el mismo teclado. La ronda termina cuando queda un solo luchador en pie.

## Ejecutar

Requiere Node.js 22 o superior y un navegador con WebGL 2.

```sh
npm ci
npm run dev
```

Abre la dirección que indica Vite. También puedes usar `iniciar-windows.bat`. Si el navegador requiere un gesto para reproducir audio, pulsa **Entrar al juego** para activar la intro. **Saltar intro** va directamente al menú. Elige luchador, rival y modo, y pulsa **¡A luchar!**.

| Acción | J1 | J2 local |
| --- | --- | --- |
| Mover | WASD | Flechas |
| Saltar | Espacio | Enter |
| Ataque básico | J | Coma |
| Ataque fuerte | K | Punto |
| Esquivar | L | Barra |
| Bloquear | Q (mantener) | Shift derecho (mantener) |
| Parry | E | M |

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

Consulta [el documento maestro](docs/maestro.md) para el inventario de assets, las decisiones de combate, el estado del juego y los hitos de lanzamiento.
