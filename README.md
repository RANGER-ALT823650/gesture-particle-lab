# 🎆 Gesture Particle Lab

> Control a stunning 3D particle universe with just your hands — no VR headset needed, just a webcam and a browser.

**Gesture Particle Lab** is a real-time interactive 3D particle system that tracks your hand movements through the camera and lets you control a particle cloud with gestures. Think of it as a tiny universe in your browser that responds to your hands.

![Demo](output/playwright/gesture-particle-desktop.png)

---

## 🎮 What can you do with it?

| Gesture | What happens |
|---|---|
| 🖐️ **Open hand** (spread fingers) | Zoom in — particles fly toward you |
| ✊ **Fist / Pinch** | Zoom out — particles drift away |
| ✋ **Neutral hand** | Freeze — hold the current scale |
| 🫳 **Flip your palm** (front to back) | Rotate the cloud around the vertical axis |
| 🙌 **Tilt your wrist** (up/down) | Rotate the cloud around the horizontal axis |
| 🤏 **Double pinch** (pinch twice fast) | Switch to the next color palette |

**No camera? No problem.** The app falls back to **Demo mode**, where you can use your mouse/touch to interact and the scene animates itself.

### Other controls

- **Click / Tap** — Trigger a particle "burst" explosion
- **Scroll wheel** — Zoom in/out
- **Keyboard**: `Space` = burst, `R` = randomize scene

---

## 🚀 Quick Start (beginner friendly)

### What you need

- [Node.js](https://nodejs.org) installed on your computer (version 16 or newer)
- A modern browser (Chrome, Edge, Firefox, or Safari)
- A webcam (optional — demo mode works without one)

### Step 1: Install dependencies

Open a terminal in this folder and run:

```bash
npm install
```

This downloads the libraries the project needs (Three.js for 3D graphics and MediaPipe for hand tracking). It only needs to be done once.

### Step 2: Start the dev server

```bash
npm run dev
```

You'll see output like:

```
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:5173/
➜  Network: http://192.168.x.x:5173/
```

### Step 3: Open in your browser

Open **http://localhost:5173** in your browser. Click the **"Start Camera"** button and grant camera permission when asked. Raise your hand in front of the camera and watch the particles dance!

> **Tip:** The "Network" address lets you open the page on your phone too, as long as both devices are on the same Wi-Fi.

---

## 📂 Project Structure

```
gesture-particle-lab/
├── index.html              # Entry page
├── package.json            # Project config & dependencies
├── src/
│   ├── main.js             # All the magic — Three.js scene + hand tracking logic
│   └── style.css           # UI styles
├── public/
│   ├── models/
│   │   └── hand_landmarker.task   # MediaPipe AI hand model
│   └── mediapipe/wasm/            # WebAssembly files for hand tracking
└── scripts/
    └── verify.mjs          # Automated visual verification test
```

---

## 🎨 Built-in Goodies

### 8 Particle Layouts

Galaxy · Nebula · Saturn · DNA · Heart · Lotus · Wave · G3

### 5 Color Palettes

Aurora · Prism · Ember · Cyber · Mono

### UI Controls

Density (6,000–24,000 particles), particle size, glow intensity, chaos level — all adjustable with sliders on the screen.

---

## 🛠️ Commands

| Command | What it does |
|---|---|
| `npm install` | Install dependencies |
| `npm run dev` | Start development server |
| `npm run build` | Build for production (output in `dist/`) |
| `npm run preview` | Preview the production build locally |
| `npm run verify` | Run automated visual tests |

---

## 🔧 Tech Stack

- **[Three.js](https://threejs.org/)** — 3D rendering engine
- **[MediaPipe](https://ai.google.dev/edge/mediapipe)** — Google's on-device hand tracking AI
- **[Vite](https://vitejs.dev/)** — Fast dev server and build tool
- **[Playwright](https://playwright.dev/)** — Browser testing

No backend, no API keys, no cloud — everything runs directly in your browser.

---

## ❓ FAQ

**Q: The camera doesn't work / hand tracking is jumpy.**
A: Make sure you're in a well-lit room and your hand is clearly visible. Avoid busy backgrounds. Chrome/Edge generally work best.

**Q: Can I use this on my phone?**
A: Yes! It works on mobile browsers too. Use the Network URL from the dev server output.

**Q: How do I stop the app?**
A: Press `Ctrl+C` in the terminal where you ran `npm run dev`.

**Q: The 3D particles are laggy.**
A: Try lowering the "Density" slider. Fewer particles = smoother performance.

---

## 📄 License

MIT
