# 🎂 La Pastelería de Alba

**La Pastelería de Alba** es un juego web 2D de gestión de pastelería (*Time Management*) en **modo relajado y familiar**, desarrollado con **Phaser 3**, **TypeScript** y **Vite**.

Ayuda a Alba a preparar tartas a medida para los vecinos del barrio combinando distintas formas de bizcocho, rellenos y decoraciones, y reinvierte las monedas ganadas cada día para ampliar la cocina con más estaciones en paralelo.

![Pantalla de inicio de La Pastelería de Alba](docs/screenshots/title.png)

---

## ✨ ¿En qué consiste el juego?

1. **Atiende a los clientes sin prisas:** Los clientes llegan al mostrador repartidos en el tiempo y muestran en un bocadillo visual la tarta exacta que les apetece. En modo relajado, **nunca se marchan enfadados ni las tartas se queman**.
2. **Prepara cada tarta paso a paso:**
   - **Horno:** Elige la forma del bizcocho (**Circular**, **Cuadrada** o **Estrella**).
   - **Estación de Relleno:** Añade **Crema**, **Nata** o **Chocolate**.
   - **Mesa de Decoración *(opcional según el pedido)*:** Añade **Vela de cumpleaños**, **Chispitas** de colores y/o **Fresas**.
   - **Bandejas de apoyo y Papelera:** Deja tartas temporalmente para tener las manos libres o descarta una combinación equivocada.
3. **Trabaja en paralelo y mejora tu tienda:** Cada estación tarda unos segundos en completar su tarea de forma autónoma. Al empezar un nuevo nivel puedes pasar por la **Tienda de Estaciones** para comprar más hornos, mesas de relleno y decoración.

![Partida en curso con varias estaciones en paralelo](docs/screenshots/gameplay.png)

![Tienda de mejoras entre niveles](docs/screenshots/shop.png)

---

## 🎮 Controles

- **Ratón o Pantalla Táctil:** Haz clic o toca cualquier estación o cliente; Alba caminará hasta allí automáticamente y abrirá las opciones disponibles.
- **Teclado *(opcional)*:** También puedes desplazar a Alba libremente por la cocina con las **Flechas** o **`WASD`**.
- **Guardado automático:** El progreso de días, monedas y estaciones compradas se guarda automáticamente en el navegador (`localStorage`).

---

## 🚀 Cómo instalar y arrancar el juego

### Requisitos previos
- **Node.js** `>= 18` y **npm**.

### Comandos principales

```bash
# 1. Instalar dependencias (solo la primera vez)
npm install

# 2. Arrancar el servidor de desarrollo
npm run dev
```

Una vez arrancado, abre en tu navegador la dirección que muestra la terminal (por defecto **`http://localhost:5173`**).

### Otros comandos útiles

```bash
# Ejecutar los tests unitarios (Vitest)
npm test

# Generar la versión optimizada de producción en la carpeta dist/
npm run build

# Previsualizar localmente la versión compilada de producción
npm run preview
```
