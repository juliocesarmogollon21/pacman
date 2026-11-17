# Laberinto Arcade

Videojuego arcade estilo **Pac-Man** desarrollado con **React**, **TypeScript**, **Tailwind CSS** y **HTML5 Canvas2D**, con motor de simulación desacoplado, cuatro inteligencias artificiales diferenciadas para los fantasmas y audio procedural mediante Web Audio API.

## Características principales

- **Motor arcade fluido a 60 FPS**: Bucle de simulación desacoplado de React con *delta time* acotado (`<= 0.05s`), caché offscreen del laberinto estático y *pool* de partículas sin asignaciones por fotograma.
- **Movimiento con *input buffering***: Permite anticipar giros antes de llegar a una esquina e inversión instantánea de 180°, evitando bloqueos al doblar.
- **Laberinto simétrico (`21×22`)**: Incluye túnel lateral continuo, casa de fantasmas con puerta de energía, 4 esferas de poder y aparición periódica de frutas de bonificación.
- **Cuatro fantasmas con personalidades únicas**:
  - **Rojo (`blinky`)**: Persecución directa hacia la casilla actual del jugador.
  - **Rosa (`pinky`)**: Emboscada apuntando 4 casillas por delante de la dirección del jugador.
  - **Cian (`inky`)**: Flanqueo vectorial combinando la posición de Rojo y un punto adelantado al jugador.
  - **Naranja (`clyde`)**: Persigue a larga distancia (`> 8` casillas) y se retira a su esquina cuando se acerca demasiado.
- **Modos y progresión**:
  - Modos **Clásico** y **Turbo** seleccionables desde la portada.
  - Ciclos alternos de *Scatter* y *Chase* con dificultad creciente por nivel (mayor velocidad de fantasmas y menor duración de vulnerabilidad).
  - Multiplicador de combo al comer fantasmas asustados (`200 -> 400 -> 800 -> 1600`).
  - Récord histórico guardado en `localStorage`.
- **Audio procedural (Web Audio API)**: Efectos sintetizados para puntos, esferas de poder, captura de fantasmas, frutas, derrota, inicio y superación de nivel sin dependencias de archivos externos.
- **Soporte escritorio y móvil**: Teclado, gestos *swipe* sobre el tablero y D-pad táctil en pantallas estrechas.

## Controles

| Acción | Teclado | Móvil / Táctil |
| --- | --- | --- |
| Mover | `Flechas` o `W A S D` | D-pad en pantalla o deslizar (*swipe*) |
| Iniciar / Reintentar | `Enter` o `Espacio` | Botón **Jugar** / **Jugar de nuevo** |
| Pausar / Reanudar | `P` o `Esc` | Botón superior de pausa |
| Silenciar / Activar audio | `M` | Botón superior de sonido |
| Reiniciar partida | `R` | Botón superior de reinicio |

> **Atajo de desarrollo**: Puedes abrir la aplicación con `?autostart=1` en la URL para saltar la pantalla de título e iniciar directamente la partida.

## Puntuación

- **Punto normal**: `10 pts`
- **Esfera de poder**: `50 pts`
- **Fantasmas asustados (combo por esfera)**: `200`, `400`, `800`, `1600 pts`
- **Frutas de bonificación** (aparecen al comer 45 y 110 puntos del nivel):
  - Cereza (Nivel 1): `100 pts`
  - Fresa (Nivel 2): `300 pts`
  - Naranja (Nivel 3): `500 pts`
  - Manzana (Nivel 4): `700 pts`
  - Melón (Nivel 5+): `1000 pts`

## Estructura del proyecto

```text
src/
├── App.tsx                     # Orquestación principal, bucle rAF y gestión de entradas
├── index.css                   # Estilos globales y tipografías
├── components/
│   ├── TitleOverlay.tsx        # Portada con emblema SVG, selector Clásico/Turbo y CTA
│   ├── GameHud.tsx             # HUD superior (puntos, récord, nivel, vidas, botones) y D-pad
│   └── StatusModal.tsx         # Modal de pausa y fin de partida
└── game/
    ├── types.ts                # Tipos de estado, entidades, eventos y snapshot de HUD
    ├── maze.ts                 # Mapa 21×22, túnel lateral y utilidades de navegabilidad
    ├── logic.ts                # Máquina de estados, movimiento, IA de fantasmas y reglas
    ├── logic.test.ts           # Pruebas unitarias deterministas con node:test
    ├── renderer.ts             # Renderizado Canvas2D, partículas, popups y camera shake
    └── audio.ts                # Sintetizador de efectos arcade con Web Audio API
```

## Desarrollo y scripts

### Requisitos previos

- Node.js 20 o superior
- npm

### Instalación y ejecución

```bash
npm install
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`.

### Otros comandos útiles

```bash
# Compilar versión de producción en dist/
npm run build

# Previsualizar el build de producción
npm run preview

# Verificar tipos con TypeScript
npm run lint

# Ejecutar pruebas unitarias de lógica del juego
npx --yes tsx --test src/game/logic.test.ts
```

## Pruebas unitarias

El archivo `src/game/logic.test.ts` valida de forma determinista con `node:test`:

- Dimensiones del laberinto y accesibilidad del 100% de los puntos mediante búsqueda en anchura (BFS).
- Aparición segura del jugador en un corredor despejado.
- Giro anticipado con *input buffering* en intersecciones.
- Teletransporte continuo por el túnel lateral.
- Activación de esferas de poder y progresión de combos `200 -> 400 -> 800 -> 1600`.
- Cálculo de objetivos distintos para cada uno de los cuatro fantasmas.
- Pérdida de vidas, transición a `gameover` y avance de nivel con escalado de dificultad.
