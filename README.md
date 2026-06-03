# 🎆 Gesture Particle Lab

> 只用双手控制一个绚丽的 3D 粒子宇宙。不需要 VR 头显，只要摄像头和浏览器就能运行。

**Gesture Particle Lab** 是一个实时交互式 3D 粒子系统。它会通过摄像头追踪手部动作，让你用手势控制粒子云。你可以把它理解成一个运行在浏览器里的小宇宙，它会随着你的手一起缩放、旋转、爆发和变色。

![演示截图](output/playwright/gesture-particle-desktop.png)

---

## 🎮 你可以用它做什么？

| 手势 | 效果 |
|---|---|
| 🖐️ **张开手掌**（手指展开） | 放大，粒子向你靠近 |
| ✊ **握拳 / 捏合** | 缩小，粒子向远处散开 |
| ✋ **普通手势** | 冻结，保持当前缩放比例 |
| 🫳 **翻转手掌**（掌心前后翻转） | 围绕垂直轴旋转粒子云 |
| 🙌 **上下倾斜手腕** | 围绕水平轴旋转粒子云 |
| 🤏 **双次捏合**（快速捏合两次） | 切换到下一套颜色主题 |

**没有摄像头也能用。** 应用会自动退回到 **Demo 模式**，你可以用鼠标或触控来交互，场景也会自动播放动画。

### 其他控制方式

- **点击 / 轻点**：触发一次粒子爆发
- **滚轮**：放大或缩小
- **键盘**：`Space` 触发爆发，`R` 随机切换场景

---

## 🚀 快速开始

### 需要准备

- 已安装 [Node.js](https://nodejs.org)，版本 16 或更高
- 一个现代浏览器，例如 Chrome、Edge、Firefox 或 Safari
- 摄像头可选，没有摄像头也可以使用 Demo 模式

### 第 1 步：安装依赖

在项目文件夹中打开终端，然后运行：

```bash
npm install
```

这个命令会下载项目需要的库，包括用于 3D 渲染的 Three.js，以及用于手部追踪的 MediaPipe。通常只需要执行一次。

### 第 2 步：启动开发服务器

```bash
npm run dev
```

你会看到类似这样的输出：

```text
VITE v5.x.x  ready in xxx ms

➜  Local:   http://localhost:5173/
➜  Network: http://192.168.x.x:5173/
```

### 第 3 步：在浏览器中打开

打开 **http://localhost:5173**。点击 **Start Camera** 按钮，并在浏览器弹窗中允许摄像头权限。把手举到摄像头前，就可以看到粒子随着手势变化。

> 提示：开发服务器输出里的 “Network” 地址可以让手机访问这个页面，只要电脑和手机连接在同一个 Wi-Fi 下。

---

## 📂 项目结构

```text
gesture-particle-lab/
├── index.html              # 入口页面
├── package.json            # 项目配置和依赖
├── src/
│   ├── main.js             # 核心逻辑：Three.js 场景和手部追踪
│   └── style.css           # 界面样式
├── public/
│   ├── models/
│   │   └── hand_landmarker.task   # MediaPipe 手部识别模型
│   └── mediapipe/wasm/            # 手部追踪所需的 WebAssembly 文件
└── scripts/
    └── verify.mjs          # 自动化视觉验证脚本
```

---

## 🎨 内置功能

### 8 种粒子形态

Galaxy、Nebula、Saturn、DNA、Heart、Lotus、Wave、G3

### 5 套颜色主题

Aurora、Prism、Ember、Cyber、Mono

### 界面控制项

你可以直接在页面上通过滑块调整粒子密度、粒子大小、发光强度和混沌程度。粒子密度范围为 6,000 到 24,000。

---

## 🛠️ 常用命令

| 命令 | 作用 |
|---|---|
| `npm install` | 安装依赖 |
| `npm run dev` | 启动开发服务器 |
| `npm run build` | 构建生产版本，输出到 `dist/` |
| `npm run preview` | 本地预览生产构建 |
| `npm run verify` | 运行自动化视觉测试 |

---

## 🔧 技术栈

- **[Three.js](https://threejs.org/)**：3D 渲染引擎
- **[MediaPipe](https://ai.google.dev/edge/mediapipe)**：Google 的本地端手部追踪 AI
- **[Vite](https://vitejs.dev/)**：快速开发服务器和构建工具
- **[Playwright](https://playwright.dev/)**：浏览器自动化测试

项目没有后端、没有 API Key、没有云服务，所有内容都直接在浏览器中运行。

---

## ❓ 常见问题

**问：摄像头不能用，或者手部追踪不稳定怎么办？**  
答：请确认环境光线充足，手在画面中清晰可见，并尽量避免复杂背景。Chrome 和 Edge 通常效果最好。

**问：可以在手机上使用吗？**  
答：可以。启动开发服务器后，使用终端里显示的 Network 地址在手机浏览器中打开即可。

**问：如何停止应用？**  
答：在运行 `npm run dev` 的终端中按 `Ctrl+C`。

**问：3D 粒子运行起来有点卡怎么办？**  
答：降低页面中的 “Density” 滑块。粒子越少，运行越流畅。

---

## 📄 许可证

MIT
