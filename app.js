import "@fontsource/orbitron/latin-600.css";
import "@fontsource/orbitron/latin-700.css";
import "@fontsource/exo-2/latin-400.css";
import "@fontsource/exo-2/latin-500.css";
import "@fontsource/exo-2/latin-600.css";
import "@fontsource/exo-2/latin-700.css";
import "@fontsource/roboto-mono/latin-400.css";
import "@fontsource/roboto-mono/latin-500.css";
import "@fontsource/roboto-mono/latin-600.css";

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

// UI References
const appRoot = document.querySelector(".app-root");
const canvas = document.getElementById("simCanvas");
const viewportWrap = document.querySelector(".viewport-wrap");
const loadingState = document.getElementById("loadingState");
const errorState = document.getElementById("errorState");
const errorMessage = document.getElementById("errorMessage");
const emptyState = document.getElementById("emptyState");
const instrumentDrawer = document.getElementById("instrumentDrawer");

const autoOrbitBtn = document.getElementById("autoOrbitBtn");
const autoOrbitLabel = document.getElementById("autoOrbitLabel");
const pauseBtn = document.getElementById("pauseBtn");
const pauseLabel = document.getElementById("pauseLabel");
const pauseIcon = document.getElementById("pauseIcon");
const pulseTriggerBtn = document.getElementById("pulseTriggerBtn");
const toggleDrawerBtn = document.getElementById("toggleDrawerBtn");
const toggleDrawerLabel = document.getElementById("toggleDrawerLabel");
const retryInitBtn = document.getElementById("retryInitBtn");
const emptyInjectBtn = document.getElementById("emptyInjectBtn");
const tabFieldBtn = document.getElementById("tabFieldBtn");
const tabChamberBtn = document.getElementById("tabChamberBtn");
const panelField = document.getElementById("panelField");
const panelChamber = document.getElementById("panelChamber");

const gravitySlider = document.getElementById("gravitySlider");
const radiusSlider = document.getElementById("radiusSlider");
const swirlSlider = document.getElementById("swirlSlider");
const pulseSlider = document.getElementById("pulseSlider");
const dampingSlider = document.getElementById("dampingSlider");
const floorSlider = document.getElementById("floorSlider");

const gravityVal = document.getElementById("gravityVal");
const radiusVal = document.getElementById("radiusVal");
const swirlVal = document.getElementById("swirlVal");
const pulseVal = document.getElementById("pulseVal");
const dampingVal = document.getElementById("dampingVal");
const floorVal = document.getElementById("floorVal");

const fluxHeroVal = document.getElementById("fluxHeroVal");
const polarityText = document.getElementById("polarityText");
const probeCountVal = document.getElementById("probeCountVal");
const particleCountVal = document.getElementById("particleCountVal");
const meanSpeedVal = document.getElementById("meanSpeedVal");
const couplingVal = document.getElementById("couplingVal");

const spawnBtn = document.getElementById("spawnBtn");
const clearProbesBtn = document.getElementById("clearProbesBtn");
const toggleMembraneBtn = document.getElementById("toggleMembraneBtn");
const resetBtn = document.getElementById("resetBtn");
const presetButtons = Array.from(document.querySelectorAll(".preset-btn"));

const PRESETS = {
  orbit: { gravity: 1.2, radius: 7.5, swirl: 1.15, pulse: 0.0, damping: 0.4, floor: 0.0 },
  zerog: { gravity: 0.0, radius: 6.5, swirl: 0.35, pulse: 0.0, damping: 0.6, floor: 0.0 },
  antigrav: { gravity: -1.65, radius: 8.5, swirl: 0.85, pulse: 0.6, damping: 0.9, floor: 0.45 },
  pinch: { gravity: 3.1, radius: 10.2, swirl: 2.1, pulse: 0.2, damping: 0.2, floor: 0.0 },
  pulse: { gravity: 1.55, radius: 8.8, swirl: 1.35, pulse: 2.1, damping: 0.5, floor: 0.0 }
};

const PARTICLE_COUNT = 4500;
const DUST_COUNT = 800;
const MAX_PROBES = 60;
const TRAIL_POINTS = 26;
const CHAMBER_RADIUS = 10.6;
const FLOOR_Y = -5.2;

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const simState = {
  paused: reducedMotionQuery.matches,
  autoOrbit: !reducedMotionQuery.matches,
  showMembrane: true,
  drawerOpen: true,
  emitterPos: new THREE.Vector3(0, 0.4, 0),
  params: { ...PRESETS.orbit },
  activePreset: "orbit",
  shockwaves: [],
  probes: []
};

// Runtime WebGL handles
let renderer;
let composer;
let bloomPass;
let scene;
let camera;
let controls;
let timer;
let coreLight;
let coreMesh;
let haloMesh;
let gimbals = [];
let membraneMesh;
let particlePoints;
let particlePositions;
let particleVelocities;
let particleSpeeds;
let particleSeeds;
let dustPoints;
let probeGroup;
let probeGeometry;
let probeMaterial;
let shockwaveGroup;
let pmremGenerator;

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.4);
let pointerDownPos = { x: 0, y: 0 };

// Scratch vectors to avoid per-frame GC allocations
const tmpVec = new THREE.Vector3();
const tmpTangent = new THREE.Vector3();
const tmpDiff = new THREE.Vector3();
const upVec = new THREE.Vector3(0, 1, 0);

function setRangeFill(input) {
  const min = parseFloat(input.min);
  const max = parseFloat(input.max);
  const val = parseFloat(input.value);
  const pct = max > min ? ((val - min) / (max - min)) * 100 : 0;
  input.style.setProperty("--pct", `${pct.toFixed(1)}%`);
}

function syncControlUI() {
  const p = simState.params;
  gravitySlider.value = p.gravity;
  radiusSlider.value = p.radius;
  swirlSlider.value = p.swirl;
  pulseSlider.value = p.pulse;
  dampingSlider.value = p.damping;
  floorSlider.value = p.floor;

  [gravitySlider, radiusSlider, swirlSlider, pulseSlider, dampingSlider, floorSlider].forEach(setRangeFill);

  gravityVal.textContent = `${p.gravity >= 0 ? "+" : ""}${p.gravity.toFixed(2)} G`;
  radiusVal.textContent = `${p.radius.toFixed(1)} u`;
  swirlVal.textContent = p.swirl.toFixed(2);
  pulseVal.textContent = `${p.pulse.toFixed(1)} Hz`;
  dampingVal.textContent = `${p.damping.toFixed(1)}%`;
  floorVal.textContent = `${p.floor.toFixed(2)} G`;

  presetButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.preset === simState.activePreset));
  });

  pauseBtn.setAttribute("aria-pressed", String(simState.paused));
  pauseLabel.textContent = simState.paused ? "Resume" : "Pause";
  pauseIcon.innerHTML = simState.paused
    ? '<path d="M5 3.2L12.8 8L5 12.8V3.2Z" fill="currentColor" />'
    : '<rect x="3.5" y="3" width="3" height="10" rx="0.8" fill="currentColor" /><rect x="9.5" y="3" width="3" height="10" rx="0.8" fill="currentColor" />';

  autoOrbitBtn.setAttribute("aria-pressed", String(simState.autoOrbit));
  autoOrbitLabel.textContent = simState.autoOrbit ? "Orbit Cam: On" : "Orbit Cam: Off";

  toggleMembraneBtn.setAttribute("aria-pressed", String(simState.showMembrane));
  toggleMembraneBtn.textContent = simState.showMembrane ? "Membrane: On" : "Membrane: Off";

  emptyState.hidden = simState.probes.length > 0;
  clearProbesBtn.disabled = simState.probes.length === 0;
}

function setDrawerOpen(open) {
  simState.drawerOpen = open;
  appRoot.setAttribute("data-drawer-open", String(open));
  instrumentDrawer.hidden = !open;
  toggleDrawerBtn.setAttribute("aria-expanded", String(open));
  toggleDrawerLabel.textContent = open ? "Hide Controls" : "Show Controls";
}

function effectiveGravity(elapsed) {
  const { gravity, pulse } = simState.params;
  if (pulse <= 0.01) return gravity;
  return gravity * (0.65 + 0.55 * Math.sin(elapsed * pulse * Math.PI * 2));
}

function createCalibrationTexture() {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const g = c.getContext("2d");
  const cx = size / 2;
  const cy = size / 2;

  g.fillStyle = "#080b10";
  g.fillRect(0, 0, size, size);

  const grad = g.createRadialGradient(cx, cy, 40, cx, cy, 490);
  grad.addColorStop(0, "#141b26");
  grad.addColorStop(0.65, "#0b1017");
  grad.addColorStop(1, "#05070a");
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);

  g.strokeStyle = "rgba(184, 196, 212, 0.16)";
  g.lineWidth = 1.5;
  for (let r = 90; r <= 450; r += 90) {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.stroke();
  }

  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const inner = i % 6 === 0 ? 415 : 435;
    g.strokeStyle = i % 6 === 0 ? "rgba(245, 158, 11, 0.35)" : "rgba(184, 196, 212, 0.18)";
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    g.lineTo(cx + Math.cos(a) * 452, cy + Math.sin(a) * 452);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function buildCoreShaderMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uGravity: { value: 1.2 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vPosLocal;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uGravity;

      void main() {
        vPosLocal = position;
        float ripple = sin(position.x * 7.0 + uTime * 3.2) * cos(position.y * 7.0 - uTime * 2.4) * 0.035;
        vec3 displaced = position + normal * ripple * clamp(abs(uGravity) * 0.45, 0.1, 1.3);
        vec4 worldPos = modelMatrix * vec4(displaced, 1.0);
        vWorldPos = worldPos.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vPosLocal;
      varying vec3 vWorldPos;
      uniform float uTime;
      uniform float uGravity;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(viewDir, normalize(vNormalWorld)), 0.0), 2.8);

        vec3 p = vPosLocal * 3.4 + vec3(uTime * 0.45, -uTime * 0.3, uTime * 0.25);
        float n = noise(p) * 0.6 + noise(p * 2.1 - uTime * 0.5) * 0.4;

        vec3 warmCore = vec3(0.06, 0.03, 0.02);
        vec3 warmRim = vec3(1.85, 0.85, 0.18);
        vec3 coolCore = vec3(0.06, 0.16, 0.26);
        vec3 coolRim = vec3(0.32, 1.35, 1.95);
        vec3 zeroCore = vec3(0.18, 0.22, 0.28);
        vec3 zeroRim = vec3(0.95, 0.92, 0.85);

        float pull = smoothstep(0.05, 1.2, uGravity);
        float repel = smoothstep(-0.05, -1.2, uGravity);

        vec3 baseCol = mix(zeroCore, warmCore, pull);
        baseCol = mix(baseCol, coolCore, repel);

        vec3 rimCol = mix(zeroRim, warmRim, pull);
        rimCol = mix(rimCol, coolRim, repel);

        vec3 col = mix(baseCol, rimCol * (0.65 + n * 0.85), clamp(fresnel * 1.15 + n * 0.35, 0.0, 1.0));
        col += rimCol * pow(fresnel, 4.0) * 0.9;

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function buildHaloMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uColor: { value: new THREE.Color(0xf59e0b) },
      uIntensity: { value: 1.0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vWorldPos;
      uniform vec3 uColor;
      uniform float uIntensity;
      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(clamp(0.65 - dot(viewDir, -normalize(vNormalWorld)), 0.0, 1.0), 3.2);
        gl_FragColor = vec4(uColor * rim * uIntensity, rim * 0.75);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function buildMembraneMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uGravity: { value: 1.2 },
      uRadius: { value: 7.5 },
      uPulseFreq: { value: 0.0 },
      uEmitterXZ: { value: new THREE.Vector2(0, 0) }
    },
    vertexShader: /* glsl */ `
      varying vec2 vWorldXZ;
      varying float vCurvature;
      varying float vDist;
      uniform float uTime;
      uniform float uGravity;
      uniform float uRadius;
      uniform float uPulseFreq;
      uniform vec2 uEmitterXZ;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec2 rel = worldPos.xz - uEmitterXZ;
        float dist = length(rel);
        vDist = dist;
        vWorldXZ = worldPos.xz;

        float normR = clamp(dist / max(uRadius, 1.0), 0.0, 1.5);
        float well = exp(-normR * normR * 2.1);
        float wave = 0.0;
        if (uPulseFreq > 0.01) {
          wave = sin(dist * 2.4 - uTime * uPulseFreq * 6.2831) * 0.22 * exp(-dist * 0.14);
        }
        float offset = clamp(-uGravity * 0.85 * well, -2.95, 2.45) + wave;
        worldPos.y += offset;
        vCurvature = well * abs(uGravity) + abs(wave) * 1.4;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vWorldXZ;
      varying float vCurvature;
      varying float vDist;
      uniform float uGravity;
      uniform float uRadius;

      void main() {
        float ringCoord = vDist * 1.35;
        float ringLine = abs(fract(ringCoord - 0.5) - 0.5) / max(fwidth(ringCoord), 0.001);
        float rings = 1.0 - smoothstep(0.0, 1.4, ringLine);

        float angle = atan(vWorldXZ.y, vWorldXZ.x);
        float sectorCoord = angle * 12.0 / 3.14159265;
        float sectorLine = abs(fract(sectorCoord - 0.5) - 0.5) / max(fwidth(sectorCoord), 0.001);
        float spokes = (1.0 - smoothstep(0.0, 1.35, sectorLine)) * smoothstep(0.5, 2.2, vDist);

        float grid = max(rings, spokes * 0.65);
        float edgeFade = 1.0 - smoothstep(7.2, 11.4, vDist);

        vec3 pullCol = vec3(1.15, 0.68, 0.22);
        vec3 repelCol = vec3(0.28, 0.85, 1.35);
        vec3 neutralCol = vec3(0.55, 0.65, 0.78);

        vec3 col = mix(neutralCol, pullCol, smoothstep(0.05, 1.0, uGravity));
        col = mix(col, repelCol, smoothstep(-0.05, -1.0, uGravity));

        float glow = 0.22 + clamp(vCurvature * 0.55, 0.0, 1.1);
        float alpha = (grid * 0.62 + vCurvature * 0.09) * edgeFade;

        gl_FragColor = vec4(col * glow, clamp(alpha, 0.0, 0.85));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function buildParticleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
      uGravity: { value: 1.2 }
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aSpeed;
      attribute float aSeed;
      varying float vSpeed;
      varying float vSeed;
      uniform float uPixelRatio;

      void main() {
        vSpeed = aSpeed;
        vSeed = aSeed;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float sizeScale = aSize * (1.0 + clamp(aSpeed * 0.1, 0.0, 0.55));
        gl_PointSize = clamp(sizeScale * uPixelRatio * (115.0 / max(-mvPosition.z, 1.0)), 1.5, 13.5);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vSpeed;
      varying float vSeed;
      uniform float uGravity;

      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c) * 2.0;
        if (d > 1.0) discard;

        float core = exp(-d * d * 7.2);
        float speedNorm = clamp(vSpeed / 9.5, 0.0, 1.0);

        vec3 emberLow = vec3(0.75, 0.28, 0.06);
        vec3 emberHigh = vec3(1.65, 1.08, 0.45);
        vec3 warmCol = mix(emberLow, emberHigh, clamp(speedNorm * 0.85 + vSeed * 0.25, 0.0, 1.0));

        vec3 cryoLow = vec3(0.14, 0.52, 0.92);
        vec3 cryoHigh = vec3(0.78, 1.45, 1.95);
        vec3 coolCol = mix(cryoLow, cryoHigh, clamp(speedNorm * 0.85 + vSeed * 0.25, 0.0, 1.0));

        vec3 zeroCol = mix(vec3(0.45, 0.55, 0.68), vec3(0.95, 0.92, 0.82), speedNorm);

        vec3 col = mix(zeroCol, warmCol, smoothstep(0.05, 0.8, uGravity));
        col = mix(col, coolCol, smoothstep(-0.05, -0.8, uGravity));

        col += vec3(0.42) * exp(-d * d * 18.0) * speedNorm;

        gl_FragColor = vec4(col * core, core * 0.86);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

function initParticles() {
  particlePositions = new Float32Array(PARTICLE_COUNT * 3);
  particleVelocities = new Float32Array(PARTICLE_COUNT * 3);
  particleSpeeds = new Float32Array(PARTICLE_COUNT);
  particleSeeds = new Float32Array(PARTICLE_COUNT);

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    resetParticle(i, true);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(particlePositions, 3));
  geo.setAttribute("aSpeed", new THREE.BufferAttribute(particleSpeeds, 1));
  geo.setAttribute("aSeed", new THREE.BufferAttribute(particleSeeds, 1));

  const sizes = new Float32Array(PARTICLE_COUNT);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    sizes[i] = 0.65 + Math.random() * 1.45;
  }
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

  particlePoints = new THREE.Points(geo, buildParticleMaterial());
  particlePoints.frustumCulled = false;
  scene.add(particlePoints);
}

function resetParticle(i, initial = false) {
  const angle = Math.random() * Math.PI * 2;
  const r = initial ? 1.4 + Math.pow(Math.random(), 0.75) * 7.8 : 2.2 + Math.random() * 5.6;
  const diskSpread = (Math.random() - 0.5) * (1.2 + r * 0.28);

  const px = simState.emitterPos.x + Math.cos(angle) * r;
  const py = simState.emitterPos.y + diskSpread;
  const pz = simState.emitterPos.z + Math.sin(angle) * r;

  const idx = i * 3;
  particlePositions[idx] = px;
  particlePositions[idx + 1] = py;
  particlePositions[idx + 2] = pz;

  const orbitalSpeed = Math.sqrt(Math.max(0.35, Math.abs(simState.params.gravity) * 4.5) / Math.max(r, 1.0));
  particleVelocities[idx] = -Math.sin(angle) * orbitalSpeed + (Math.random() - 0.5) * 0.35;
  particleVelocities[idx + 1] = (Math.random() - 0.5) * 0.25;
  particleVelocities[idx + 2] = Math.cos(angle) * orbitalSpeed + (Math.random() - 0.5) * 0.35;

  particleSpeeds[i] = orbitalSpeed;
  particleSeeds[i] = Math.random();
}

function initDust() {
  const positions = new Float32Array(DUST_COUNT * 3);
  const sizes = new Float32Array(DUST_COUNT);
  for (let i = 0; i < DUST_COUNT; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = -4.6 + Math.random() * 12;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
    sizes[i] = 0.5 + Math.random() * 1.1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) }
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      uniform float uPixelRatio;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = clamp(aSize * uPixelRatio * (55.0 / max(-mv.z, 1.0)), 1.0, 7.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      void main() {
        float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
        if (d > 1.0) discard;
        float a = exp(-d * d * 4.5) * 0.36;
        gl_FragColor = vec4(0.68, 0.76, 0.88, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  dustPoints = new THREE.Points(geo, mat);
  scene.add(dustPoints);
}

function createProbe(position, velocity) {
  if (simState.probes.length >= MAX_PROBES) {
    const oldest = simState.probes.shift();
    probeGroup.remove(oldest.mesh);
    probeGroup.remove(oldest.trailLine);
    oldest.trailLine.geometry.dispose();
    oldest.trailLine.material.dispose();
  }

  const radius = 0.14 + Math.random() * 0.14;
  const mesh = new THREE.Mesh(probeGeometry, probeMaterial);
  mesh.scale.setScalar(radius);
  mesh.position.copy(position);
  mesh.castShadow = true;

  const trailPos = new Float32Array(TRAIL_POINTS * 3);
  const trailColors = new Float32Array(TRAIL_POINTS * 3);
  for (let i = 0; i < TRAIL_POINTS; i++) {
    trailPos[i * 3] = position.x;
    trailPos[i * 3 + 1] = position.y;
    trailPos[i * 3 + 2] = position.z;
    const t = i / (TRAIL_POINTS - 1);
    trailColors[i * 3] = 0.96 * t;
    trailColors[i * 3 + 1] = 0.62 * t;
    trailColors[i * 3 + 2] = 0.12 * t;
  }

  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
  trailGeo.setAttribute("color", new THREE.BufferAttribute(trailColors, 3));
  const trailMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const trailLine = new THREE.Line(trailGeo, trailMat);
  trailLine.frustumCulled = false;

  probeGroup.add(mesh);
  probeGroup.add(trailLine);

  simState.probes.push({
    mesh,
    trailLine,
    trailPos,
    trailColors,
    pos: position.clone(),
    vel: velocity.clone(),
    radius,
    mass: radius * radius * 18
  });
}

function seedProbes(count = 18) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.25;
    const dist = 2.0 + (i % 4) * 1.15 + Math.random() * 0.45;
    const y = simState.emitterPos.y + (Math.random() - 0.5) * 1.4;
    const pos = new THREE.Vector3(
      simState.emitterPos.x + Math.cos(angle) * dist,
      y,
      simState.emitterPos.z + Math.sin(angle) * dist
    );
    const speed = Math.sqrt(Math.max(0.4, Math.abs(simState.params.gravity) * 4.8) / dist);
    const vel = new THREE.Vector3(-Math.sin(angle) * speed, (Math.random() - 0.5) * 0.4, Math.cos(angle) * speed);
    createProbe(pos, vel);
  }
  syncControlUI();
}

function clearProbes() {
  for (const probe of simState.probes) {
    probeGroup.remove(probe.mesh);
    probeGroup.remove(probe.trailLine);
    probe.trailLine.geometry.dispose();
    probe.trailLine.material.dispose();
  }
  simState.probes = [];
  syncControlUI();
}

function triggerShockwave(strength = 1.0) {
  const gNow = effectiveGravity(timer ? timer.getElapsed() : 0);
  const waveColor = gNow < -0.05 ? new THREE.Color(0x38bdf8) : new THREE.Color(0xf59e0b);

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: waveColor },
      uOpacity: { value: 0.9 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mv.xyz;
        vNormalView = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      uniform vec3 uColor;
      uniform float uOpacity;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(vViewPos), normalize(vNormalView))), 2.4);
        gl_FragColor = vec4(uColor * (0.45 + rim * 1.4), rim * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), mat);
  mesh.position.copy(simState.emitterPos);
  mesh.scale.setScalar(0.8);
  shockwaveGroup.add(mesh);

  simState.shockwaves.push({ mesh, age: 0, maxAge: 1.15 });

  // Physical radial impulse to particles and probes
  const ex = simState.emitterPos.x;
  const ey = simState.emitterPos.y;
  const ez = simState.emitterPos.z;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const idx = i * 3;
    const dx = particlePositions[idx] - ex;
    const dy = particlePositions[idx + 1] - ey;
    const dz = particlePositions[idx + 2] - ez;
    const dist = Math.hypot(dx, dy, dz) || 1;
    const kick = (strength * 3.4) / (1.0 + dist * 0.35);
    particleVelocities[idx] += (dx / dist) * kick;
    particleVelocities[idx + 1] += (dy / dist) * kick;
    particleVelocities[idx + 2] += (dz / dist) * kick;
  }

  for (const probe of simState.probes) {
    tmpDiff.subVectors(probe.pos, simState.emitterPos);
    const dist = tmpDiff.length() || 1;
    tmpDiff.divideScalar(dist);
    probe.vel.addScaledVector(tmpDiff, (strength * 2.6) / (1.0 + dist * 0.35));
  }
}

function stepPhysics(dt, elapsed) {
  const gNow = effectiveGravity(elapsed);
  const { radius: fieldRadius, swirl, damping, floor } = simState.params;
  const dampMul = Math.max(0, 1 - damping * 0.01 * (dt * 60));
  const ex = simState.emitterPos.x;
  const ey = simState.emitterPos.y;
  const ez = simState.emitterPos.z;
  const pullStrength = gNow * 14.5;

  // Update 3,200 GPU particles
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const idx = i * 3;
    let px = particlePositions[idx];
    let py = particlePositions[idx + 1];
    let pz = particlePositions[idx + 2];

    let vx = particleVelocities[idx];
    let vy = particleVelocities[idx + 1];
    let vz = particleVelocities[idx + 2];

    const dx = ex - px;
    const dy = ey - py;
    const dz = ez - pz;
    const distSq = dx * dx + dy * dy + dz * dz;
    const dist = Math.sqrt(distSq) || 0.001;

    if (dist < fieldRadius * 1.45) {
      const falloff = Math.max(0, 1 - dist / (fieldRadius * 1.45));
      const softened = Math.max(distSq, 0.85);
      const accel = (pullStrength / softened) * (0.35 + 0.65 * falloff);
      vx += (dx / dist) * accel * dt;
      vy += (dy / dist) * accel * dt;
      vz += (dz / dist) * accel * dt;

      // Viscous target-speed orbital swirl (forms spiral accretion streams without wall-piling)
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > 0.15) {
        const tx = dz / horizDist;
        const tz = -dx / horizDist;
        const targetTangential = swirl * Math.sqrt((Math.abs(gNow) * 4.8 + 1.1) / Math.max(horizDist, 0.75));
        const curTangential = vx * tx + vz * tz;
        const deltaTan = (targetTangential - curTangential) * Math.min(1, dt * 2.4 * falloff);
        vx += tx * deltaTan;
        vz += tz * deltaTan;
      }

      // Equatorial disk flattening & gentle inward accretion drag during positive gravity
      if (gNow > 0.45) {
        vy += (ey - py) * gNow * 0.85 * falloff * dt;
        const dragIn = 1 - Math.min(0.45, dt * 0.25 * gNow);
        vx *= dragIn;
        vz *= dragIn;
      }
    }

    if (floor > 0) {
      vy -= floor * 5.2 * dt;
    }

    vx *= dampMul;
    vy *= dampMul;
    vz *= dampMul;

    px += vx * dt;
    py += vy * dt;
    pz += vz * dt;

    // Chamber floor bounce & soft dome containment
    if (py < FLOOR_Y + 0.1) {
      py = FLOOR_Y + 0.1;
      vy = Math.abs(vy) * 0.68 + 0.08;
    }
    const radialFromCenter = Math.hypot(px, py - 0.5, pz);
    if (radialFromCenter > CHAMBER_RADIUS - 0.6) {
      if (gNow > 0.2) {
        resetParticle(i, false);
        continue;
      }
      const s = (CHAMBER_RADIUS - 0.6) / radialFromCenter;
      px *= s;
      py = 0.5 + (py - 0.5) * s;
      pz *= s;
      vx *= -0.45;
      vy *= -0.45;
      vz *= -0.45;
    }

    // Replenish particles trapped inside event horizon or stalled at zero energy
    const speed = Math.hypot(vx, vy, vz);
    if ((dist < 0.68 && gNow > 0.3) || (speed < 0.04 && Math.random() < 0.01)) {
      resetParticle(i, false);
      continue;
    }

    particlePositions[idx] = px;
    particlePositions[idx + 1] = py;
    particlePositions[idx + 2] = pz;
    particleVelocities[idx] = vx;
    particleVelocities[idx + 1] = vy;
    particleVelocities[idx + 2] = vz;
    particleSpeeds[i] = speed;
  }

  particlePoints.geometry.attributes.position.needsUpdate = true;
  particlePoints.geometry.attributes.aSpeed.needsUpdate = true;

  // Update PBR metallic macro-probes & 3D trails
  const isRepel = gNow < -0.05;
  let speedSum = 0;

  for (const probe of simState.probes) {
    tmpDiff.subVectors(simState.emitterPos, probe.pos);
    const distSq = tmpDiff.lengthSq();
    const dist = Math.sqrt(distSq) || 0.001;

    if (dist < fieldRadius * 1.45) {
      const falloff = Math.max(0, 1 - dist / (fieldRadius * 1.45));
      const softened = Math.max(distSq, 0.9);
      const accel = (pullStrength / softened) * (0.38 + 0.62 * falloff);
      probe.vel.addScaledVector(tmpDiff, (accel / dist) * dt);

      tmpTangent.set(tmpDiff.z, 0, -tmpDiff.x);
      if (tmpTangent.lengthSq() > 0.0001) {
        tmpTangent.normalize();
        probe.vel.addScaledVector(tmpTangent, swirl * 0.9 * falloff * dt);
      }
    }

    if (floor > 0) {
      probe.vel.y -= floor * 5.2 * dt;
    }

    probe.vel.multiplyScalar(dampMul);
    probe.pos.addScaledVector(probe.vel, dt);

    // Prevent collapse inside emitter core
    tmpVec.subVectors(probe.pos, simState.emitterPos);
    const coreDist = tmpVec.length();
    const minCore = 0.85 + probe.radius;
    if (coreDist < minCore && coreDist > 0.0001) {
      tmpVec.divideScalar(coreDist);
      probe.pos.copy(simState.emitterPos).addScaledVector(tmpVec, minCore);
      const vDot = probe.vel.dot(tmpVec);
      if (vDot < 0) probe.vel.addScaledVector(tmpVec, -1.75 * vDot);
    }

    // Floor & chamber bounds
    if (probe.pos.y < FLOOR_Y + probe.radius) {
      probe.pos.y = FLOOR_Y + probe.radius;
      probe.vel.y = Math.abs(probe.vel.y) * 0.82;
    }
    const chamberDist = Math.hypot(probe.pos.x, probe.pos.y - 0.5, probe.pos.z);
    if (chamberDist > CHAMBER_RADIUS - probe.radius) {
      const n = tmpVec.set(probe.pos.x, probe.pos.y - 0.5, probe.pos.z).normalize();
      probe.pos.set(n.x, n.y, n.z).multiplyScalar(CHAMBER_RADIUS - probe.radius);
      probe.pos.y += 0.5;
      const vn = probe.vel.dot(n);
      if (vn > 0) probe.vel.addScaledVector(n, -1.8 * vn);
    }

    probe.mesh.position.copy(probe.pos);
    speedSum += probe.vel.length();

    // Shift trail points
    const tp = probe.trailPos;
    const tc = probe.trailColors;
    for (let k = 0; k < TRAIL_POINTS - 1; k++) {
      tp[k * 3] = tp[(k + 1) * 3];
      tp[k * 3 + 1] = tp[(k + 1) * 3 + 1];
      tp[k * 3 + 2] = tp[(k + 1) * 3 + 2];

      const fade = k / (TRAIL_POINTS - 1);
      tc[k * 3] = (isRepel ? 0.25 : 0.98) * fade;
      tc[k * 3 + 1] = (isRepel ? 0.78 : 0.62) * fade;
      tc[k * 3 + 2] = (isRepel ? 1.0 : 0.14) * fade;
    }
    const last = (TRAIL_POINTS - 1) * 3;
    tp[last] = probe.pos.x;
    tp[last + 1] = probe.pos.y;
    tp[last + 2] = probe.pos.z;
    tc[last] = isRepel ? 0.45 : 1.0;
    tc[last + 1] = isRepel ? 0.92 : 0.78;
    tc[last + 2] = isRepel ? 1.0 : 0.28;

    probe.trailLine.geometry.attributes.position.needsUpdate = true;
    probe.trailLine.geometry.attributes.color.needsUpdate = true;
  }

  // Elastic sphere-to-sphere collisions
  for (let i = 0; i < simState.probes.length; i++) {
    for (let j = i + 1; j < simState.probes.length; j++) {
      const a = simState.probes[i];
      const b = simState.probes[j];
      tmpDiff.subVectors(b.pos, a.pos);
      const dist = tmpDiff.length();
      const minDist = a.radius + b.radius;
      if (dist > 0.0001 && dist < minDist) {
        tmpDiff.divideScalar(dist);
        const overlap = (minDist - dist) * 0.5;
        a.pos.addScaledVector(tmpDiff, -overlap);
        b.pos.addScaledVector(tmpDiff, overlap);

        tmpVec.subVectors(b.vel, a.vel);
        const velNorm = tmpVec.dot(tmpDiff);
        if (velNorm < 0) {
          const jImp = (-1.85 * velNorm) / (1 / a.mass + 1 / b.mass);
          a.vel.addScaledVector(tmpDiff, -jImp / a.mass);
          b.vel.addScaledVector(tmpDiff, jImp / b.mass);
        }
      }
    }
  }

  // Shockwaves expansion
  for (let i = simState.shockwaves.length - 1; i >= 0; i--) {
    const sw = simState.shockwaves[i];
    sw.age += dt;
    const progress = sw.age / sw.maxAge;
    if (progress >= 1) {
      shockwaveGroup.remove(sw.mesh);
      sw.mesh.geometry.dispose();
      sw.mesh.material.dispose();
      simState.shockwaves.splice(i, 1);
      continue;
    }
    const scale = 0.8 + progress * 10.2;
    sw.mesh.scale.setScalar(scale);
    sw.mesh.material.uniforms.uOpacity.value = (1.0 - progress) * 0.9;
  }

  // Update readout strip
  const meanSpeed = simState.probes.length ? speedSum / simState.probes.length : 0;
  updateReadoutStrip(gNow, meanSpeed);
}

function updateReadoutStrip(gNow, meanSpeed) {
  fluxHeroVal.textContent = `${gNow >= 0 ? "+" : ""}${gNow.toFixed(2)} G`;

  if (gNow < -0.05) {
    polarityText.textContent = "Repulsive anti-gravity";
  } else if (Math.abs(gNow) <= 0.05) {
    polarityText.textContent = "Zero-G suspension";
  } else if (gNow >= 2.5) {
    polarityText.textContent = "High-G accretion pinch";
  } else {
    polarityText.textContent = "Attractive well";
  }

  probeCountVal.textContent = String(simState.probes.length);
  particleCountVal.textContent = PARTICLE_COUNT.toLocaleString();
  meanSpeedVal.textContent = `${meanSpeed.toFixed(2)} u/s`;

  const coupling = Math.min(
    99,
    Math.round(
      Math.abs(gNow) * 19 +
        (simState.params.radius / 11.5) * 18 +
        simState.params.swirl * 8 +
        simState.params.pulse * 7
    )
  );
  couplingVal.textContent = `${coupling}%`;
}

function applyPreset(name) {
  const preset = PRESETS[name];
  if (!preset) return;
  simState.params = { ...preset };
  simState.activePreset = name;
  syncControlUI();
  if (renderer) triggerShockwave(0.75);
}

function resetChamber() {
  simState.emitterPos.set(0, 0.4, 0);
  if (controls) controls.target.copy(simState.emitterPos);
  applyPreset("orbit");
  clearProbes();
  seedProbes(18);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    resetParticle(i, true);
  }
  if (particlePoints) {
    particlePoints.geometry.attributes.position.needsUpdate = true;
    particlePoints.geometry.attributes.aSpeed.needsUpdate = true;
  }
  if (renderer) triggerShockwave(0.9);
}

function initThreeScene() {
  loadingState.hidden = false;
  errorState.hidden = true;

  try {
    const rect = viewportWrap.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width));
    const height = Math.max(240, Math.floor(rect.height));

    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070a);
    scene.fog = new THREE.FogExp2(0x05070a, 0.036);

    pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    scene.environment = pmremGenerator.fromScene(roomEnv, 0.04).texture;
    scene.environmentIntensity = 0.65;
    roomEnv.dispose();

    camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 140);
    camera.position.set(0, 5.4, 13.8);

    controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.minDistance = 4.2;
    controls.maxDistance = 28;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.copy(simState.emitterPos);
    controls.autoRotate = simState.autoOrbit;
    controls.autoRotateSpeed = 0.65;

    // Physical laboratory lighting
    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(7, 13, 8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8ab4f8, 0.95);
    rimLight.position.set(-9, 6, -8);
    scene.add(rimLight);

    coreLight = new THREE.PointLight(0xf59e0b, 95, 22, 2);
    coreLight.position.copy(simState.emitterPos);
    scene.add(coreLight);

    // Gravimetric core + corona + 3-axis titanium gimbal rings
    const emitterGroup = new THREE.Group();
    coreMesh = new THREE.Mesh(new THREE.SphereGeometry(0.68, 48, 32), buildCoreShaderMaterial());
    emitterGroup.add(coreMesh);

    haloMesh = new THREE.Mesh(new THREE.SphereGeometry(1.18, 32, 24), buildHaloMaterial());
    emitterGroup.add(haloMesh);

    const gimbalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.92,
      roughness: 0.22
    });
    const gimbalConfigs = [
      { r: 1.05, tube: 0.028, rot: [0.4, 0, 0.2] },
      { r: 1.32, tube: 0.024, rot: [1.1, 0.5, 0] },
      { r: 1.58, tube: 0.02, rot: [0.2, 0.9, 1.2] }
    ];
    gimbals = gimbalConfigs.map((cfg) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(cfg.r, cfg.tube, 16, 96), gimbalMat);
      ring.rotation.set(...cfg.rot);
      ring.castShadow = true;
      emitterGroup.add(ring);
      return ring;
    });
    emitterGroup.position.copy(simState.emitterPos);
    scene.add(emitterGroup);

    // Chamber calibration floor
    const floorTex = createCalibrationTexture();
    const floorDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(11.6, 12.2, 0.35, 72),
      new THREE.MeshStandardMaterial({
        map: floorTex,
        metalness: 0.55,
        roughness: 0.42
      })
    );
    floorDisc.position.y = FLOOR_Y - 0.18;
    floorDisc.receiveShadow = true;
    scene.add(floorDisc);

    // Curved 3D polar geodesic spacetime membrane
    const memGeo = new THREE.RingGeometry(0.45, 11.4, 128, 64);
    memGeo.rotateX(-Math.PI / 2);
    membraneMesh = new THREE.Mesh(memGeo, buildMembraneMaterial());
    membraneMesh.position.y = -1.75;
    membraneMesh.visible = simState.showMembrane;
    scene.add(membraneMesh);

    // Dynamic particles & dust
    initParticles();
    initDust();

    // PBR metallic probes + trails
    probeGroup = new THREE.Group();
    scene.add(probeGroup);
    probeGeometry = new THREE.SphereGeometry(1, 24, 16);
    probeMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xdbe4ef,
      metalness: 0.88,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08
    });
    seedProbes(18);

    shockwaveGroup = new THREE.Group();
    scene.add(shockwaveGroup);

    // Post-processing HDR composer with MSAA
    const renderTarget = new THREE.WebGLRenderTarget(width, height, {
      type: THREE.HalfFloatType,
      samples: 4
    });
    composer = new EffectComposer(renderer, renderTarget);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(scene, camera));
    bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.52, 0.48, 0.72);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    timer = new THREE.Timer();
    timer.connect(document);

    const onResize = () => {
      const r = viewportWrap.getBoundingClientRect();
      const w = Math.max(280, Math.floor(r.width));
      const h = Math.max(220, Math.floor(r.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      const pr = Math.min(window.devicePixelRatio, 2);
      particlePoints.material.uniforms.uPixelRatio.value = pr;
      dustPoints.material.uniforms.uPixelRatio.value = pr;
      composer.render();
    };
    window.addEventListener("resize", onResize);

    // Render loop
    renderer.setAnimationLoop(() => {
      timer.update();
      const dt = Math.min(0.033, timer.getDelta());
      const elapsed = timer.getElapsed();
      const gNow = effectiveGravity(elapsed);

      if (!simState.paused) {
        stepPhysics(dt, elapsed);

        // Rotate gimbals & drift ambient dust
        const spinBase = 0.35 + Math.abs(gNow) * 0.45 + simState.params.swirl * 0.25;
        gimbals[0].rotation.x += dt * spinBase * 0.9;
        gimbals[1].rotation.y -= dt * spinBase * 1.1;
        gimbals[2].rotation.z += dt * spinBase * 0.7;
        dustPoints.rotation.y += dt * 0.025;
      }

      // Sync emitter position & shaders
      emitterGroup.position.lerp(simState.emitterPos, 0.18);
      coreLight.position.copy(emitterGroup.position);
      coreLight.color.setHex(gNow < -0.05 ? 0x38bdf8 : 0xf59e0b);
      coreLight.intensity = 60 + Math.abs(gNow) * 55;

      coreMesh.material.uniforms.uTime.value = elapsed;
      coreMesh.material.uniforms.uGravity.value = gNow;

      haloMesh.material.uniforms.uColor.value.setHex(gNow < -0.05 ? 0x38bdf8 : Math.abs(gNow) < 0.05 ? 0xdbe4ef : 0xf59e0b);
      haloMesh.material.uniforms.uIntensity.value = 0.55 + Math.abs(gNow) * 0.38;

      membraneMesh.visible = simState.showMembrane;
      membraneMesh.material.uniforms.uTime.value = elapsed;
      membraneMesh.material.uniforms.uGravity.value = gNow;
      membraneMesh.material.uniforms.uRadius.value = simState.params.radius;
      membraneMesh.material.uniforms.uPulseFreq.value = simState.params.pulse;
      membraneMesh.material.uniforms.uEmitterXZ.value.set(emitterGroup.position.x, emitterGroup.position.z);

      particlePoints.material.uniforms.uGravity.value = gNow;

      controls.autoRotate = simState.autoOrbit && !simState.paused;
      controls.update(dt);
      composer.render();

      if (!loadingState.hidden) {
        loadingState.hidden = true;
      }
    });

    syncControlUI();
  } catch (err) {
    loadingState.hidden = true;
    errorState.hidden = false;
    errorMessage.textContent = `Could not start WebGL2 3D chamber (${err?.message || "context error"}).`;
  }
}

// Event Wiring
function clearActivePreset() {
  simState.activePreset = "";
  syncControlUI();
}

gravitySlider.addEventListener("input", (e) => {
  simState.params.gravity = parseFloat(e.target.value);
  clearActivePreset();
});
radiusSlider.addEventListener("input", (e) => {
  simState.params.radius = parseFloat(e.target.value);
  clearActivePreset();
});
swirlSlider.addEventListener("input", (e) => {
  simState.params.swirl = parseFloat(e.target.value);
  clearActivePreset();
});
pulseSlider.addEventListener("input", (e) => {
  simState.params.pulse = parseFloat(e.target.value);
  clearActivePreset();
});
dampingSlider.addEventListener("input", (e) => {
  simState.params.damping = parseFloat(e.target.value);
  clearActivePreset();
});
floorSlider.addEventListener("input", (e) => {
  simState.params.floor = parseFloat(e.target.value);
  clearActivePreset();
});

presetButtons.forEach((btn) => {
  btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
});

autoOrbitBtn.addEventListener("click", () => {
  simState.autoOrbit = !simState.autoOrbit;
  syncControlUI();
});

pauseBtn.addEventListener("click", () => {
  simState.paused = !simState.paused;
  syncControlUI();
});

pulseTriggerBtn.addEventListener("click", () => triggerShockwave(1.15));

toggleDrawerBtn.addEventListener("click", () => setDrawerOpen(!simState.drawerOpen));

function setActiveTab(tab) {
  const isField = tab === "field";
  tabFieldBtn.setAttribute("aria-selected", String(isField));
  tabChamberBtn.setAttribute("aria-selected", String(!isField));
  panelField.hidden = !isField;
  panelChamber.hidden = isField;
}

tabFieldBtn.addEventListener("click", () => setActiveTab("field"));
tabChamberBtn.addEventListener("click", () => setActiveTab("chamber"));

toggleMembraneBtn.addEventListener("click", () => {
  simState.showMembrane = !simState.showMembrane;
  syncControlUI();
});

function injectRandomProbe() {
  const angle = Math.random() * Math.PI * 2;
  const dist = 2.4 + Math.random() * 3.8;
  const pos = new THREE.Vector3(
    simState.emitterPos.x + Math.cos(angle) * dist,
    simState.emitterPos.y + (Math.random() - 0.5) * 1.4,
    simState.emitterPos.z + Math.sin(angle) * dist
  );
  const speed = Math.sqrt(Math.max(0.4, Math.abs(simState.params.gravity) * 4.6) / dist);
  const vel = new THREE.Vector3(-Math.sin(angle) * speed, (Math.random() - 0.5) * 0.3, Math.cos(angle) * speed);
  createProbe(pos, vel);
  syncControlUI();
}

spawnBtn.addEventListener("click", injectRandomProbe);
emptyInjectBtn.addEventListener("click", () => seedProbes(12));
clearProbesBtn.addEventListener("click", clearProbes);
resetBtn.addEventListener("click", resetChamber);
retryInitBtn.addEventListener("click", initThreeScene);

// Click on 3D field plane (without dragging orbit) injects a probe at exact cursor intersection
canvas.addEventListener("pointerdown", (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
});

canvas.addEventListener("pointerup", (e) => {
  if (e.button !== 0 || !camera) return;
  const moved = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (moved > 5) return;

  const rect = canvas.getBoundingClientRect();
  pointerNDC.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -((e.clientY - rect.top) / rect.height) * 2 + 1
  );
  dragPlane.constant = -simState.emitterPos.y;
  raycaster.setFromCamera(pointerNDC, camera);
  const hitPoint = new THREE.Vector3();
  if (raycaster.ray.intersectPlane(dragPlane, hitPoint)) {
    const radial = hitPoint.clone().sub(simState.emitterPos);
    if (radial.length() > CHAMBER_RADIUS - 0.8) {
      radial.setLength(CHAMBER_RADIUS - 0.8);
      hitPoint.copy(simState.emitterPos).add(radial);
    }
    const dist = Math.max(1.2, radial.length());
    const tangent = new THREE.Vector3(-radial.z, 0, radial.x).normalize();
    const speed = Math.sqrt(Math.max(0.45, Math.abs(simState.params.gravity) * 4.5) / dist);
    createProbe(hitPoint, tangent.multiplyScalar(speed));
    syncControlUI();
  }
});

// Keyboard accessibility for 3D emitter & shortcuts (R-32)
window.addEventListener("keydown", (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === "INPUT" && document.activeElement.type === "range") {
    return;
  }

  const step = 0.45;
  let movedEmitter = false;

  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
    simState.emitterPos.x = Math.max(-5.5, simState.emitterPos.x - step);
    movedEmitter = true;
  } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
    simState.emitterPos.x = Math.min(5.5, simState.emitterPos.x + step);
    movedEmitter = true;
  } else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") {
    if (e.shiftKey) {
      simState.emitterPos.y = Math.min(3.5, simState.emitterPos.y + step);
    } else {
      simState.emitterPos.z = Math.max(-5.5, simState.emitterPos.z - step);
    }
    movedEmitter = true;
  } else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") {
    if (e.shiftKey) {
      simState.emitterPos.y = Math.max(-1.2, simState.emitterPos.y - step);
    } else {
      simState.emitterPos.z = Math.min(5.5, simState.emitterPos.z + step);
    }
    movedEmitter = true;
  } else if (e.code === "Space" && document.activeElement === canvas) {
    e.preventDefault();
    triggerShockwave(1.15);
  } else if (e.key === "i" || e.key === "I") {
    injectRandomProbe();
  } else if (e.key === "p" || e.key === "P") {
    simState.paused = !simState.paused;
    syncControlUI();
  } else if (e.key === "r" || e.key === "R") {
    resetChamber();
  } else if (e.key === "c" || e.key === "C") {
    simState.autoOrbit = !simState.autoOrbit;
    syncControlUI();
  } else if (e.key === "m" || e.key === "M") {
    simState.showMembrane = !simState.showMembrane;
    syncControlUI();
  } else if (e.key === "Escape" && !simState.drawerOpen) {
    setDrawerOpen(true);
  }

  if (movedEmitter) {
    e.preventDefault();
  }
});

reducedMotionQuery.addEventListener("change", (e) => {
  if (e.matches) {
    simState.paused = true;
    simState.autoOrbit = false;
    syncControlUI();
  }
});

// Boot
initThreeScene();
