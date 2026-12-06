# AGENTS.md — Guía para Agentes en La Pastelería de Alba

Este documento define el contexto, la arquitectura, las convenciones visuales y las reglas de trabajo para cualquier agente de IA que colabore en **La Pastelería de Alba** (`alba-cake-shop`).

---

## 1. Visión del Juego y Principios de Diseño

- **Concepto:** Juego web 2D de gestión de pastelería (*Time Management*) donde Alba prepara tartas personalizadas pasando por distintas estaciones (Horno $\rightarrow$ Relleno $\rightarrow$ Decoración opcional $\rightarrow$ Mostrador de clientes) y reinvierte las monedas ganadas entre niveles para comprar más estaciones y trabajar en paralelo.
- **Tono y audiencia (Regla de oro):** **Modo relajado / familiar-infantil**.
  - Los clientes **nunca** se marchan enfadados ni tienen barra de impaciencia punitiva.
  - Las tartas **nunca** se queman en el horno.
  - No existen pantallas de *Game Over*; los errores se resuelven fácilmente usando las **bandejas de apoyo** o la **papelera**.
  - Interfaz en **español**, con iconos grandes, textos breves y zonas interactivas amplias aptas tanto para ratón como para pantallas táctiles (tablets/móviles).

---

## 2. Stack Tecnológico y Comandos

- **Motor y lenguaje:** Phaser 3 (`^3.87`) + TypeScript estricto (`strict: true`, `noUnusedLocals`, `noUnusedParameters`) + Vite 6.
- **Testing:** Vitest (`src/core/__tests__/`).
- **Audio:** Web Audio API procedural (`src/audio/SoundManager.ts`), sin archivos `.mp3`/`.wav` externos.

### Comandos habituales
```bash
npm run dev       # Servidor de desarrollo Vite (por defecto puerto 5173)
npm test          # Ejecuta pruebas unitarias con Vitest (modo run, no watch)
npm run build     # Verificación estricta de tipos (tsc --noEmit) + bundle de producción
npm run preview   # Sirve el build de producción en dist/
```

**Regla de verificación:** Antes de dar por terminada cualquier tarea de código, ejecuta siempre `npm test && npm run build`. Si levantas un servidor temporal para pruebas automatizadas, apágalo al terminar salvo que el usuario pida expresamente dejarlo activo.

---

## 3. Arquitectura del Proyecto

El código mantiene una separación estricta entre **lógica de dominio pura** (sin importar Phaser ni depender del DOM) y **presentación/escenas en Phaser**:

```text
public/assets/images/          # Sprites PNG recortados y fondo 1280x720
src/
├── main.ts                    # Configuración Phaser (1280x720, Scale.FIT) y window.__ALBA_GAME__
├── core/                      # Dominio puro (100% testeable en Vitest)
│   ├── types.ts               # Tipos de tartas, pedidos, niveles, guardado y etiquetas ES
│   ├── CakeLogic.ts           # Reglas de estaciones, precios, cakesMatch y getCakeTextureKey
│   ├── LevelConfig.ts         # Niveles (LEVELS), tiempos, costes de tienda y generador de pedidos
│   ├── GameState.ts           # Estado persistente y compras (localStorage inyectable)
│   └── __tests__/             # Tests unitarios de lógica, niveles y economía
├── rendering/
│   └── CakeSvgFactory.ts      # Generador modular SVG -> Texturas Phaser (tartas e iconos)
├── audio/
│   └── SoundManager.ts        # Efectos de sonido sintetizados con Web Audio API
├── entities/
│   ├── AlbaPlayer.ts          # Movimiento click-to-walk + teclado (WASD/Flechas) y tarta en mano
│   ├── Station.ts             # Estaciones (idle/working/ready), barra de progreso, bandeja y papelera
│   └── CustomerSlot.ts        # Clientes tras el mostrador, bocadillo de receta y entrega
├── ui/
│   └── OptionPopup.ts         # Menú flotante de selección en estaciones (acotado al canvas)
└── scenes/
    ├── BootScene.ts           # Precarga de PNGs y registro asíncrono de texturas SVG
    ├── TitleScene.ts          # Menú principal (Continuar / Nueva Partida / Sonido)
    ├── ShopScene.ts           # Tienda previa al nivel para comprar estaciones en paralelo
    ├── GameScene.ts           # Jornada de pastelería, cola inteligente de clientes y HUD
    └── VictoryScene.ts        # Celebración tras completar todos los niveles
```

---

## 4. Convenciones Espaciales, Capas (`depth`) y Arte Híbrido

### Resolución y Capas 2.5D en `GameScene`
El lienzo lógico es fijo de **`1280x720`**. Respeta estrictamente la jerarquía de `depth` para no romper la perspectiva del mostrador ni solapar menús:

| Capa / Elemento | `depth` | Notas de coordenadas |
| :--- | :---: | :--- |
| `bakery_bg` (fondo completo) | `0` | Centrado en `(640, 360)` |
| Zona clicable de suelo de cocina | `1` | Permite caminar libremente (`y: 398..690`) |
| `CustomerSlot` (sprite del cliente) | `10` | Pies en `y = 344` para asomar tras el mostrador |
| `counter_fg` (frente del mostrador) | `20` | `origin(0, 0)` en `(0, 272)` (`1024x106 px`), tapa piernas de clientes |
| Bocadillo de pedido del cliente | `35` | A la derecha del cliente (`customerX + 128, y = 205`) |
| Zona clicable de entrega en mostrador | `45` | En `(customerX + 45, 315)` |
| `Station` y `AlbaPlayer` en cocina | `= y` | Ordenación dinámica (`400..690`); Alba se sitúa en `standX = x - 64, standY = y + 12` para no tapar la estación ni ser tapada |
| `OptionPopup` (selector de opciones) | `790..800` | Se posiciona encima de la estación (`y - 172`), acotado dentro de márgenes seguros |
| Banners / Toasts informativos | `850..880` | Debajo del HUD superior (`y ~ 88..102`) |
| HUD superior y modales de fin de día | `900..930` | Barra superior en `y = 32` |

### Estrategia Gráfica Híbrida
1. **Personajes, escenario y mobiliario (`public/assets/images/*.png`):**
   - Estilo *cozy 2D storybook* con contornos continuos marrón oscuro (`#4e2c1e`) y colores pastel cálidos, sin texto incrustado.
   - Si generas nuevos sprites con herramientas de imagen IA, pídelos aislados sobre fondo plano verde croma `#00FF66` sin sombra proyectada en el suelo, elimina el fondo con despill de canal verde (`G - max(R, B)`) y **verifica siempre visualmente el PNG recortado** (cuidando tonos menta pastel de muebles donde `G - max(R, B) < 45`).
2. **Tartas e iconos combinatorios (`src/rendering/CakeSvgFactory.ts`):**
   - Todas las tartas e iconos de ingredientes se construyen como SVG vectoriales apilables.
   - Al diseñar nuevos *toppings*, colócalos en coordenadas complementarias para que nunca oculten la vela central ni otros extras cuando un pedido combine varias decoraciones.

---

## 5. Guías para Extensiones Habituales

### Añadir más niveles (Día 6+)
- Añade objetos `LevelDefinition` al array `LEVELS` en `src/core/LevelConfig.ts`.
- `GameStateManager`, el HUD (`Día X de N`) y la transición a `VictoryScene` leen `LEVELS.length` dinámicamente.
- Verifica que los tests en `src/core/__tests__/CakeLogic.test.ts` iteren sobre todos los niveles o actualiza el rango esperado.

### Añadir nuevas formas, rellenos o decoraciones
1. Añade el identificador al tipo unión correspondiente (`CakeShape`, `CakeFilling` o `CakeTopping`), a su diccionario `*_LABELS` y al array `ALL_*` en `src/core/types.ts`.
2. Implementa su geometría/paleta e icono individual (`icon_shape_*`, `icon_filling_*` o `icon_topping_*`) en `src/rendering/CakeSvgFactory.ts`.
   - *Nota de escalabilidad:* Actualmente `registerAllSvgTextures` pre-genera las $3 \times (1 + 3 \times 2^3) = 75$ texturas en `BootScene` (~100 ms). Si el número de *toppings* sube a $\ge 5$ ($2^5 = 32$ subconjuntos), cambia el registro de tartas a **carga/cacheo perezoso bajo demanda** usando `getCakeTextureKey(cake)` para mantener el arranque instantáneo.
3. Incluye el nuevo ingrediente en `allowedShapes` / `allowedFillings` / `allowedToppings` de los niveles deseados en `src/core/LevelConfig.ts`.

### Añadir nuevas estaciones o mejoras en la tienda
- Si es una ampliación de cantidad o velocidad de estaciones existentes: revisa `STATION_UPGRADES` y `STATION_TIMINGS_MS` en `src/core/LevelConfig.ts`, los topes de validación en `GameState.ts` y las posiciones X en `GameScene.buildKitchenStations()`.
- Si añades una 4.ª categoría en `ShopScene.ts`, ajusta el ancho y espaciado horizontal de las tarjetas (actualmente 3 columnas de `316 px` centradas en `1280 px`).

---

## 6. Claves de Estado y Depuración Automatizada

- **Claves en `localStorage`:**
  - `alba_cake_shop_save_v1`: JSON con `{ currentLevel, coins, stations: { oven, filling, topping }, totalCakesSold, completedGame }`.
  - `alba_cake_shop_muted`: `'true' | 'false'`.
- **Inspección en navegador / Headless:**
  - `window.__ALBA_GAME__` expone la instancia activa de `Phaser.Game` (útil en Chrome CDP o Playwright para consultar escenas activas con `window.__ALBA_GAME__.scene.getScenes(true).map(s => s.scene.key)` o validar ausencia de errores en consola).
