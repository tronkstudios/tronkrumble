# TRONK RUMBLE v0.3 — integración de luchadores
Proyecto académico: TypeScript, Vite, Three.js y Rapier. Supabase es una dependencia prevista; todavía no está conectado.

## Windows
Instala Node.js 22 LTS si no lo tienes. Descomprime el ZIP, abre la carpeta del proyecto en terminal y ejecuta:

```
npm install
npm run dev
```
Abre la dirección que indique Vite (habitualmente http://localhost:5173). No abras index.html directamente.

Selecciona jugador y rival, y pulsa ¡A LUCHAR! Si un modelo no carga, copia el error de F12 > Consola.

WASD mover, espacio doble salto, J ligero, K pesado, Q bloqueo, L esquiva, E especial, F agarre, C ataque descendente, R potenciación, Shift sprint.

## Qué contiene
Cinco GLB originales y cuatro FBX originales con sus texturas, selección de nueve nombres originales de archivo, carga directa por GLTFLoader/FBXLoader y normalización de altura. Animación procedural experimental sobre huesos conocidos, efectos de partículas y sonidos sintetizados Web Audio. Tres arenas geométricas heredadas del prototipo. Las reglas de combate siguen siendo mayoritariamente comunes; primeras diferencias de velocidad, alcance y recuperación.

## Validación y límites
No se pudo instalar npm por fallo DNS EAI_AGAIN de registry.npmjs.org. No se verificó la compilación, ejecución ni deformación de los rigs. Blender no está instalado; no se convirtieron los FBX. Animaciones, texturas FBX, orientación y colisiones requieren prueba visual. No hay animaciones profesionales, mapas finales ni multijugador. Los nombres BUR, BURGOR, LORNTON y WARTIS se conservan sin asumir qué diseño representan.
