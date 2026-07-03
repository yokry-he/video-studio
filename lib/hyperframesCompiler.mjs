import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export async function writeHyperframesProject(storyboard, targetRoot, options = {}) {
  const projectDir = path.join(targetRoot, storyboard.id);
  await mkdir(path.join(projectDir, "assets", "lottie"), { recursive: true });
  await mkdir(path.join(projectDir, "assets", "audio"), { recursive: true });
  await mkdir(path.join(projectDir, "assets", "vendor"), { recursive: true });
  await writeFile(path.join(projectDir, "index.html"), compileIndexHtml(storyboard), "utf8");
  await writeFile(path.join(projectDir, "storyboard.json"), JSON.stringify(storyboard, null, 2), "utf8");
  await writeFile(path.join(projectDir, "DESIGN.md"), compileDesignDoc(storyboard), "utf8");
  await writeFile(path.join(projectDir, "meta.json"), JSON.stringify(compileMeta(storyboard), null, 2), "utf8");
  await writeFile(path.join(projectDir, "assets", "lottie", "pulse.json"), JSON.stringify(createPulseLottie(), null, 2), "utf8");
  await writeAudioAssets(projectDir, options.audioAssets);
  await copyVendorAssets(projectDir);
  return projectDir;
}

async function writeAudioAssets(projectDir, audioAssets = []) {
  await Promise.all(
    audioAssets.map((asset) => writeFile(path.join(projectDir, "assets", "audio", asset.filename), asset.buffer))
  );
}

async function copyVendorAssets(projectDir) {
  const sharedNodeModules = path.resolve(__dirname, "..", "..", "my-video", "node_modules");
  const gsapSource = path.join(sharedNodeModules, "gsap", "dist", "gsap.min.js");
  const lottieSource = path.join(sharedNodeModules, "lottie-web", "build", "player", "lottie.min.js");

  const [gsap, lottie] = await Promise.all([
    readFile(gsapSource, "utf8"),
    readFile(lottieSource, "utf8")
  ]);

  await Promise.all([
    writeFile(path.join(projectDir, "assets", "vendor", "gsap.min.js"), stripSourceMapReferences(gsap), "utf8"),
    writeFile(path.join(projectDir, "assets", "vendor", "lottie.min.js"), stripSourceMapReferences(lottie), "utf8")
  ]);
}

function stripSourceMapReferences(source) {
  return source
    .replace(/\/\/# sourceMappingURL=.*$/gm, "")
    .replace(/\/\*# sourceMappingURL=.*?\*\//g, "");
}

function compileMeta(storyboard) {
  return {
    name: storyboard.title,
    duration: storyboard.duration,
    width: 1920,
    height: 1080,
    provider: storyboard.provider,
    audio: storyboard.audio
  };
}

function compileDesignDoc(storyboard) {
  return `# ${storyboard.title}

## Style Prompt

Fresh, light, friendly explainer video with soft panels, mint and sky accents, and readable Chinese typography. The motion should feel calm and precise, with Lottie-style pulse rings and small orbit dots supporting the narration.

## Colors

- Canvas: #f7fbff
- Ink: #243042
- Mint: #4ebfa4
- Sky: #5aa9e6
- Pink: #f5a7c8
- Butter: #f7d874

## Typography

System sans-serif stack. Large scene titles, compact captions, no negative letter spacing.

## Source

- Provider: ${storyboard.provider.name}
- Model ID: ${storyboard.provider.modelId}
- Prompt: ${storyboard.prompt}
`;
}

function compileIndexHtml(storyboard) {
  const sceneMarkup = storyboard.scenes.map((scene, index) => compileScene(scene, index, storyboard)).join("\n");
  const audioMarkup = compileAudioTracks(storyboard);
  const timelineScript = storyboard.scenes.map((scene, index) => compileSceneTimeline(scene, index)).join("\n");

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(storyboard.title)}</title>
  <link rel="icon" href="data:,">
  <script src="./assets/vendor/gsap.min.js"></script>
  <script src="./assets/vendor/lottie.min.js"></script>
  <style>
    :root {
      --canvas: #f7fbff;
      --surface: #ffffff;
      --ink: #243042;
      --muted: #657084;
      --mint: #4ebfa4;
      --sky: #5aa9e6;
      --pink: #f5a7c8;
      --butter: #f7d874;
    }

    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      background: var(--canvas);
      color: var(--ink);
      font-family: sans-serif;
    }

    #generated-video {
      position: relative;
      width: 1920px;
      height: 1080px;
      overflow: hidden;
      background:
        radial-gradient(circle at 18% 14%, rgba(78, 191, 164, 0.22), transparent 26%),
        radial-gradient(circle at 84% 20%, rgba(90, 169, 230, 0.18), transparent 28%),
        linear-gradient(135deg, #f7fbff 0%, #fff8fc 55%, #effaf6 100%);
    }

    .scene {
      position: absolute;
      inset: 0;
      display: flex;
      width: 100%;
      height: 100%;
      padding: 110px 135px;
      opacity: 0;
    }

    .scene-inner {
      position: relative;
      display: grid;
      grid-template-columns: 1fr 520px;
      gap: 72px;
      width: 100%;
      height: 100%;
      align-items: center;
    }

    .scene.center-stack .scene-inner {
      grid-template-columns: 1fr;
      align-content: center;
      justify-items: center;
      text-align: center;
      gap: 34px;
    }

    .copy-stack {
      display: flex;
      flex-direction: column;
      gap: 28px;
      max-width: 980px;
    }

    .eyebrow {
      width: fit-content;
      border: 2px solid rgba(36, 48, 66, 0.09);
      border-radius: 18px;
      background: rgba(255, 255, 255, 0.72);
      padding: 14px 22px;
      color: var(--muted);
      font-size: 30px;
      font-weight: 750;
    }

    h1 {
      margin: 0;
      max-width: 1050px;
      color: var(--ink);
      font-size: 92px;
      line-height: 1.04;
      letter-spacing: 0;
    }

    .voice {
      margin: 0;
      max-width: 1050px;
      color: #3d4a5f;
      font-size: 42px;
      line-height: 1.42;
      letter-spacing: 0;
    }

    .caption {
      width: fit-content;
      max-width: 980px;
      border-radius: 20px;
      background: #ffffff;
      box-shadow: 0 24px 70px rgba(65, 91, 120, 0.13);
      padding: 22px 30px;
      color: #334052;
      font-size: 34px;
      font-weight: 780;
    }

    .visual {
      position: relative;
      width: 500px;
      height: 500px;
      border-radius: 40px;
      background: rgba(255, 255, 255, 0.74);
      box-shadow: 0 32px 90px rgba(66, 92, 121, 0.15);
      border: 2px solid rgba(36, 48, 66, 0.07);
      overflow: hidden;
    }

    .center-stack .visual {
      width: 620px;
      height: 250px;
      border-radius: 36px;
    }

    .lottie-mount {
      position: absolute;
      inset: 48px;
    }

    .orb {
      position: absolute;
      border-radius: 999px;
      background: var(--mint);
      opacity: 0.22;
    }

    .orb.one {
      width: 170px;
      height: 170px;
      left: 44px;
      top: 48px;
    }

    .orb.two {
      width: 118px;
      height: 118px;
      right: 58px;
      bottom: 70px;
      background: var(--pink);
    }

    .orb.three {
      width: 92px;
      height: 92px;
      right: 96px;
      top: 88px;
      background: var(--sky);
    }

    .progress {
      position: absolute;
      left: 135px;
      right: 135px;
      bottom: 76px;
      height: 16px;
      border-radius: 999px;
      background: rgba(36, 48, 66, 0.08);
      overflow: hidden;
    }

    .progress span {
      display: block;
      width: 0%;
      height: 100%;
      border-radius: inherit;
      background: linear-gradient(90deg, var(--mint), var(--sky), var(--pink));
    }

    .animal-meme {
      background:
        radial-gradient(circle at 18% 12%, rgba(255, 203, 118, 0.34), transparent 28%),
        radial-gradient(circle at 78% 20%, rgba(245, 167, 200, 0.26), transparent 30%),
        linear-gradient(135deg, #fff7db 0%, #f8fbff 54%, #eafaf4 100%);
    }

    .animal-meme .scene-inner {
      grid-template-columns: 0.88fr 1.12fr;
    }

    .animal-meme .visual {
      width: 720px;
      height: 580px;
      border-radius: 38px;
      background:
        linear-gradient(180deg, rgba(255,255,255,0.88), rgba(255,248,252,0.8)),
        #ffffff;
    }

    .animal-stage {
      position: absolute;
      inset: 0;
      overflow: hidden;
    }

    .room-line {
      position: absolute;
      left: 48px;
      right: 48px;
      bottom: 104px;
      height: 8px;
      border-radius: 999px;
      background: rgba(36, 48, 66, 0.09);
    }

    .animal-character {
      position: absolute;
      left: 195px;
      bottom: 92px;
      width: 285px;
      height: 372px;
      filter: drop-shadow(0 26px 32px rgba(36, 48, 66, 0.14));
      transform-origin: 50% 90%;
    }

    .meme-prop {
      position: absolute;
      right: 86px;
      bottom: 150px;
      width: 92px;
      height: 150px;
      border: 8px solid #243042;
      border-radius: 24px;
      background: linear-gradient(180deg, #f8fbff, #dff5ed);
      box-shadow: 0 16px 30px rgba(36,48,66,0.12);
    }

    .meme-prop::before {
      content: "";
      position: absolute;
      left: 50%;
      bottom: 10px;
      width: 20px;
      height: 20px;
      border-radius: 999px;
      background: #243042;
      transform: translateX(-50%);
    }

    .sticker {
      position: absolute;
      z-index: 3;
      border: 4px solid #243042;
      border-radius: 18px;
      background: #ffffff;
      padding: 12px 16px;
      color: #243042;
      font-size: 28px;
      font-weight: 900;
      box-shadow: 0 16px 0 rgba(36,48,66,0.08);
    }

    .sticker.one {
      left: 52px;
      top: 70px;
      transform: rotate(-8deg);
      background: #fff4a8;
    }

    .sticker.two {
      right: 58px;
      top: 72px;
      transform: rotate(7deg);
      background: #ffe8f4;
    }

    .sticker.three {
      left: 72px;
      bottom: 146px;
      transform: rotate(5deg);
      background: #dff5ed;
    }

    .comic-burst {
      position: absolute;
      right: 160px;
      top: 190px;
      width: 140px;
      height: 140px;
      border-radius: 999px;
      background: repeating-conic-gradient(from 0deg, #ff8fb8 0 10deg, #fff 10deg 20deg);
      opacity: 0.84;
      clip-path: polygon(50% 0%,60% 28%,90% 12%,72% 42%,100% 50%,72% 58%,90% 88%,60% 72%,50% 100%,40% 72%,10% 88%,28% 58%,0% 50%,28% 42%,10% 12%,40% 28%);
    }
  </style>
</head>
<body>
  <div id="generated-video" class="${storyboard.visualTheme === "animal-meme" ? "animal-meme" : ""}" data-composition-id="generated-video" data-start="0" data-width="1920" data-height="1080">
${audioMarkup}
${sceneMarkup}
    <div class="progress"><span></span></div>
  </div>
  <script>
    window.__timelines = window.__timelines || {};
    const tl = gsap.timeline({ paused: true });
${timelineScript}
    tl.to(".progress span", { width: "100%", duration: ${storyboard.duration}, ease: "none" }, 0);
    window.__timelines["generated-video"] = tl;

    document.querySelectorAll(".lottie-mount").forEach((container) => {
      lottie.loadAnimation({
        container,
        renderer: "svg",
        loop: true,
        autoplay: true,
        path: "./assets/lottie/pulse.json"
      });
    });
  </script>
</body>
</html>`;
}

function compileAudioTracks(storyboard) {
  const tracks = storyboard.audio?.generated ? storyboard.audio.tracks || [] : [];
  return tracks.map((track, index) => `    <audio id="${escapeAttribute(track.id || `audio-${index + 1}`)}" src="${escapeAttribute(track.source)}" data-start="${track.start}" data-duration="${track.duration}" data-volume="1" data-track-index="0"></audio>`).join("\n");
}

function compileScene(scene, index, storyboard) {
  if (storyboard.visualTheme === "animal-meme") {
    return compileAnimalScene(scene, index);
  }

  const layoutClass = scene.visual.layout === "center-stack" ? "center-stack" : "";
  return `    <section id="${scene.id}" class="clip scene ${layoutClass}" data-start="${scene.start}" data-duration="${scene.duration}" data-track-index="${index + 1}">
      <div class="scene-inner">
        <div class="copy-stack">
          <div class="eyebrow">Scene ${index + 1} · ${escapeHtml(scene.visual.transition)}</div>
          <h1>${escapeHtml(scene.title)}</h1>
          <p class="voice">${escapeHtml(scene.voiceover)}</p>
          <div class="caption">${escapeHtml(scene.caption)}</div>
        </div>
        <div class="visual" aria-hidden="true">
          <span class="orb one"></span>
          <span class="orb two"></span>
          <span class="orb three"></span>
          <div class="lottie-mount"></div>
        </div>
      </div>
    </section>`;
}

function compileAnimalScene(scene, index) {
  const stickers = scene.visual.stickers?.length ? scene.visual.stickers : ["离谱", "戏精", "笑点"];
  return `    <section id="${scene.id}" class="clip scene animal-scene" data-start="${scene.start}" data-duration="${scene.duration}" data-track-index="${index + 1}">
      <div class="scene-inner">
        <div class="copy-stack">
          <div class="eyebrow">Scene ${index + 1} · ${escapeHtml(scene.visual.transition)}</div>
          <h1>${escapeHtml(scene.title)}</h1>
          <p class="voice">${escapeHtml(scene.voiceover)}</p>
          <div class="caption">${escapeHtml(scene.caption)}</div>
        </div>
        <div class="visual" aria-hidden="true">
          <div class="animal-stage">
            <div class="comic-burst"></div>
            <span class="sticker one">${escapeHtml(stickers[0])}</span>
            <span class="sticker two">${escapeHtml(stickers[1] || stickers[0])}</span>
            <span class="sticker three">${escapeHtml(stickers[2] || stickers[0])}</span>
            <span class="meme-prop"></span>
            <span class="room-line"></span>
            ${compileAnimalSvg(index)}
          </div>
        </div>
      </div>
    </section>`;
}

function compileAnimalSvg(index) {
  const palettes = [
    { fur: "#f6b26b", deep: "#c87f2a", ear: "#ffd1df" },
    { fur: "#f5f0ff", deep: "#9b8ee8", ear: "#ffd1df" },
    { fur: "#d6b48f", deep: "#7a593d", ear: "#ffe8b8" },
    { fur: "#f2c56b", deep: "#b87333", ear: "#ffe2a8" }
  ];
  const p = palettes[index % palettes.length];

  return `<svg class="animal-character" viewBox="0 0 285 372" role="img" aria-label="拟人化小动物">
      <path d="M90 152 C70 134 58 104 70 72 C94 82 108 105 112 128 Z" fill="${p.fur}" stroke="#243042" stroke-width="8" stroke-linejoin="round"/>
      <path d="M195 152 C218 130 228 101 213 72 C190 84 177 106 174 130 Z" fill="${p.fur}" stroke="#243042" stroke-width="8" stroke-linejoin="round"/>
      <path d="M91 94 C102 103 109 116 112 130" fill="none" stroke="${p.ear}" stroke-width="12" stroke-linecap="round"/>
      <path d="M194 94 C184 104 177 117 174 130" fill="none" stroke="${p.ear}" stroke-width="12" stroke-linecap="round"/>
      <ellipse cx="142" cy="156" rx="90" ry="78" fill="${p.fur}" stroke="#243042" stroke-width="8"/>
      <circle cx="108" cy="148" r="10" fill="#243042"/>
      <circle cx="176" cy="148" r="10" fill="#243042"/>
      <path d="M136 171 Q143 181 151 171" fill="none" stroke="#243042" stroke-width="7" stroke-linecap="round"/>
      <path d="M111 190 Q142 212 177 190" fill="none" stroke="#243042" stroke-width="8" stroke-linecap="round"/>
      <ellipse cx="143" cy="267" rx="68" ry="87" fill="#ffffff" stroke="#243042" stroke-width="8"/>
      <path d="M92 236 C48 234 47 280 83 283" fill="none" stroke="${p.deep}" stroke-width="22" stroke-linecap="round"/>
      <path d="M196 236 C239 236 238 281 203 284" fill="none" stroke="${p.deep}" stroke-width="22" stroke-linecap="round"/>
      <path d="M116 345 C111 365 88 365 86 347" fill="none" stroke="#243042" stroke-width="12" stroke-linecap="round"/>
      <path d="M171 345 C176 365 199 365 201 347" fill="none" stroke="#243042" stroke-width="12" stroke-linecap="round"/>
      <rect x="103" y="225" width="81" height="54" rx="18" fill="#dff5ed" stroke="#243042" stroke-width="7"/>
      <path d="M122 247 H165" stroke="#243042" stroke-width="7" stroke-linecap="round"/>
    </svg>`;
}

function compileSceneTimeline(scene) {
  const selector = `#${scene.id}`;
  const enter = scene.start;
  const exit = Math.max(scene.start + scene.duration - 0.65, scene.start + 0.4);
  return `    tl.to("${selector}", { opacity: 1, duration: 0.32, ease: "power2.out" }, ${enter});
    tl.from("${selector} h1", { y: 42, opacity: 0, duration: 0.58, ease: "power3.out" }, ${enter + 0.12});
    tl.from("${selector} .voice", { y: 28, opacity: 0, duration: 0.48, ease: "power2.out" }, ${enter + 0.28});
    tl.from("${selector} .caption", { y: 20, opacity: 0, duration: 0.42, ease: "power2.out" }, ${enter + 0.46});
    tl.from("${selector} .visual", { scale: 0.92, y: 24, opacity: 0, duration: 0.58, ease: "back.out(1.4)" }, ${enter + 0.18});
    tl.from("${selector} .animal-character", { y: 70, rotation: -8, scale: 0.86, opacity: 0, duration: 0.72, ease: "back.out(1.8)" }, ${enter + 0.26});
    tl.from("${selector} .sticker", { scale: 0.2, rotation: -12, opacity: 0, duration: 0.34, stagger: 0.09, ease: "back.out(2.2)" }, ${enter + 0.72});
    tl.to("${selector} .animal-character", { y: -18, rotation: 3, duration: 1.1, repeat: ${Math.max(0, Math.ceil(scene.duration / 1.1) - 1)}, yoyo: true, ease: "sine.inOut" }, ${enter + 1});
    tl.to("${selector} .orb.one", { x: 38, y: 18, scale: 1.08, duration: ${scene.duration}, ease: "sine.inOut" }, ${enter});
    tl.to("${selector} .orb.two", { x: -28, y: -16, scale: 1.12, duration: ${scene.duration}, ease: "sine.inOut" }, ${enter});
    tl.to("${selector}", { opacity: 0, y: -18, duration: 0.46, ease: "power2.in" }, ${exit});`;
}

function createPulseLottie() {
  return {
    v: "5.7.4",
    fr: 30,
    ip: 0,
    op: 90,
    w: 512,
    h: 512,
    nm: "Soft Pulse",
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: "Pulse Ring",
        sr: 1,
        ks: {
          o: { a: 1, k: [{ t: 0, s: [80] }, { t: 45, s: [34] }, { t: 90, s: [80] }] },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [256, 256, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 1, k: [{ t: 0, s: [78, 78, 100] }, { t: 45, s: [118, 118, 100] }, { t: 90, s: [78, 78, 100] }] }
        },
        shapes: [
          {
            ty: "gr",
            it: [
              { ty: "el", p: { a: 0, k: [0, 0] }, s: { a: 0, k: [260, 260] }, nm: "Ellipse Path" },
              { ty: "st", c: { a: 0, k: [0.305, 0.749, 0.643, 1] }, o: { a: 0, k: 100 }, w: { a: 0, k: 18 }, lc: 2, lj: 2, nm: "Stroke" },
              { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }
            ],
            nm: "Ring"
          }
        ],
        ip: 0,
        op: 90,
        st: 0,
        bm: 0
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: "Dot",
        sr: 1,
        ks: {
          o: { a: 0, k: 100 },
          r: { a: 1, k: [{ t: 0, s: [0] }, { t: 90, s: [360] }] },
          p: { a: 0, k: [256, 256, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] }
        },
        shapes: [
          {
            ty: "gr",
            it: [
              { ty: "el", p: { a: 0, k: [138, 0] }, s: { a: 0, k: [38, 38] }, nm: "Dot Path" },
              { ty: "fl", c: { a: 0, k: [0.353, 0.663, 0.902, 1] }, o: { a: 0, k: 100 }, nm: "Fill" },
              { ty: "tr", p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } }
            ],
            nm: "Dot"
          }
        ],
        ip: 0,
        op: 90,
        st: 0,
        bm: 0
      }
    ]
  };
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replace(/'/g, "&#39;");
}
