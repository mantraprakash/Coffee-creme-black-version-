import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CoffeeVisualConfig, VesselMode } from '../data/coffeeData';

export interface SceneControlState {
  scrollProgress: number;
  sectionWeights: {
    hero: number;
    kerala: number;
    anatomy: number;
    types: number;
    taste: number;
  };
  visuals: CoffeeVisualConfig;
  vesselMode: VesselMode;
  manualPourActive: boolean;
  pourLevelOverride: number | null;
}

const COFFEE_SURFACE_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;
  uniform float uTime;
  uniform float uPouring;
  uniform float uFoamHeight;

  void main() {
    vUv = uv;
    vec3 pos = position;

    vec2 centered = (uv - 0.5) * 2.0;
    float r = length(centered);

    float ripple = sin(r * 26.0 - uTime * 10.5) * exp(-r * 2.4) * 0.022 * uPouring;
    float dome = max(0.0, 1.0 - r * r) * 0.075 * uFoamHeight;
    float wobble = sin(centered.x * 4.5 + uTime * 1.3) * cos(centered.y * 4.5 - uTime * 1.1) * 0.004;

    pos.z += ripple + dome + wobble;

    vec4 worldPos = modelMatrix * vec4(pos, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const COFFEE_SURFACE_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalW;
  varying vec3 vWorldPos;

  uniform float uTime;
  uniform float uPouring;
  uniform float uSwirl;
  uniform float uFoamHeight;
  uniform vec3 uLiquidColor;
  uniform vec3 uCremaColor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
      mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p *= 2.04;
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;

    float angle = atan(p.y, p.x);
    float twist = angle + (1.0 - r) * (3.1 * uSwirl) - uTime * (0.24 + 0.5 * uPouring);
    vec2 swirlUv = vec2(cos(twist), sin(twist)) * r;

    float n1 = fbm(swirlUv * 2.8 + vec2(uTime * 0.07, -uTime * 0.05));
    float n2 = fbm(swirlUv * 5.8 - n1 * 1.5 + vec2(uTime * 0.1));

    float ribbon = sin(swirlUv.x * 6.0 + n1 * 4.2) * 0.5 + 0.5;
    float ring = smoothstep(0.18, 0.86, mix(n2, ribbon, 0.35) + (1.0 - r) * 0.22);
    float edgeCrema = smoothstep(0.74, 0.99, r) * 0.52;
    float foamMix = clamp(ring * (0.58 + uFoamHeight * 0.55) + edgeCrema, 0.0, 1.0);

    float impact = exp(-r * 5.5) * uPouring;
    vec3 col = mix(uLiquidColor, uCremaColor, clamp(foamMix + impact * 0.65, 0.0, 1.0));

    float bubbles = smoothstep(0.76, 0.94, noise(swirlUv * 28.0 + uTime * 0.18));
    col = mix(col, uCremaColor * 1.15, bubbles * 0.24 * (0.3 + uFoamHeight));

    float rippleGlow = sin(r * 26.0 - uTime * 10.5) * exp(-r * 2.4) * uPouring;
    col += vec3(0.18, 0.11, 0.06) * max(rippleGlow, 0.0);

    vec3 viewDir = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(dot(normalize(vNormalW), viewDir), 0.0), 3.0);
    col += vec3(1.0, 0.94, 0.86) * fresnel * mix(0.36, 0.14, uFoamHeight);

    float rimShadow = smoothstep(0.84, 1.0, r);
    col *= 1.0 - rimShadow * 0.26;

    gl_FragColor = vec4(col, 1.0);
  }
`;

export class CoffeeScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;

  private rootGroup = new THREE.Group();
  private cupGroup = new THREE.Group();
  private beansGroup = new THREE.Group();

  // Four switchable 3D brewing vessel assemblies
  private porcelainVessel = new THREE.Group();
  private portafilterVessel = new THREE.Group();
  private v60Vessel = new THREE.Group();
  private mokaVessel = new THREE.Group();

  // Porcelain cup sub-parts
  private pourGroup = new THREE.Group();
  private steamGroup = new THREE.Group();
  private iceGroup = new THREE.Group();
  private liquidBodyMesh!: THREE.Mesh;
  private liquidSurfaceMesh!: THREE.Mesh;
  private liquidSurfaceMat!: THREE.ShaderMaterial;
  private liquidBodyMat!: THREE.MeshPhysicalMaterial;
  private streamMesh!: THREE.Mesh;
  private streamMat!: THREE.MeshPhysicalMaterial;
  private dropletsMesh!: THREE.InstancedMesh;

  // Portafilter sub-parts
  private pfStreamMesh!: THREE.Mesh;
  private pfShotLiquidMesh!: THREE.Mesh;
  private pfCremaCapMesh!: THREE.Mesh;

  // V60 sub-parts
  private v60StreamMesh!: THREE.Mesh;
  private v60CarafeLiquidMesh!: THREE.Mesh;

  private vesselBlend: Record<VesselMode, number> = {
    cup: 1,
    portafilter: 0,
    v60: 0,
    mokapot: 0,
  };

  private dropletData: Array<{
    angle: number;
    speed: number;
    phase: number;
    radius: number;
    height: number;
  }> = [];

  private beanMeshes: Array<{
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    speed: number;
    phase: number;
    rotSpeed: THREE.Vector3;
  }> = [];

  private steamSprites: Array<{
    sprite: THREE.Sprite;
    phase: number;
    speed: number;
    driftX: number;
    driftZ: number;
  }> = [];

  private iceCubes: Array<{
    mesh: THREE.Mesh;
    offset: THREE.Vector3;
    phase: number;
  }> = [];

  private currentFill = 0.22;
  private currentPour = 1.0;
  private currentLiquidColor = new THREE.Color('#210e05');
  private currentCremaColor = new THREE.Color('#d29352');
  private currentFoamHeight = 0.22;
  private currentSteam = 0.78;
  private currentSwirl = 0.9;
  private currentCupScale = new THREE.Vector3(1, 1, 1);

  private pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
  private clock = new THREE.Clock();
  private rafId: number | null = null;
  private disposed = false;

  private state: SceneControlState = {
    scrollProgress: 0,
    sectionWeights: { hero: 1, kerala: 0, anatomy: 0, types: 0, taste: 0 },
    visuals: {
      liquidColor: '#210e05',
      cremaColor: '#d29352',
      foamHeight: 0.2,
      fillLevel: 0.72,
      steamAmount: 0.78,
      cupScale: [1, 1, 1],
      iced: false,
      swirlIntensity: 0.9,
    },
    vesselMode: 'cup',
    manualPourActive: false,
    pourLevelOverride: null,
  };

  constructor(container: HTMLElement) {
    this.container = container;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      34,
      container.clientWidth / Math.max(container.clientHeight, 1),
      0.1,
      50
    );
    this.camera.position.set(0, 2.45, 5.25);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();

    this.setupLights();
    this.buildGlowFloor();
    this.buildCupAndSaucer();
    this.buildLiquid();
    this.buildPourSpoutAndStream();
    this.buildDroplets();
    this.buildIceCubes();

    this.buildPortafilterVessel();
    this.buildV60Vessel();
    this.buildMokaPotVessel();

    this.buildSteam();
    this.buildCoffeeBeans();

    this.cupGroup.add(this.porcelainVessel);
    this.cupGroup.add(this.portafilterVessel);
    this.cupGroup.add(this.v60Vessel);
    this.cupGroup.add(this.mokaVessel);
    this.cupGroup.add(this.steamGroup);

    this.rootGroup.add(this.cupGroup);
    this.rootGroup.add(this.beansGroup);
    this.scene.add(this.rootGroup);

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('pointermove', this.handlePointerMove);

    this.animate();
  }

  private setupLights(): void {
    const hemi = new THREE.HemisphereLight('#fff5e6', '#211007', 0.95);
    this.scene.add(hemi);

    const key = new THREE.DirectionalLight('#fff2df', 2.75);
    key.position.set(3.2, 5.4, 4.0);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 15;
    key.shadow.camera.left = -3;
    key.shadow.camera.right = 3;
    key.shadow.camera.top = 3;
    key.shadow.camera.bottom = -3;
    key.shadow.bias = -0.0004;
    this.scene.add(key);

    const rim = new THREE.DirectionalLight('#e8a45c', 2.2);
    rim.position.set(-4.0, 3.0, -3.2);
    this.scene.add(rim);

    const fill = new THREE.PointLight('#f5ead8', 1.25, 14);
    fill.position.set(-3.0, 1.8, 3.4);
    this.scene.add(fill);

    const topSpot = new THREE.PointLight('#fff6e8', 1.1, 10);
    topSpot.position.set(0.3, 3.4, 1.2);
    this.scene.add(topSpot);
  }

  private createGlowDiscTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(212, 154, 88, 0.30)');
    grad.addColorStop(0.5, 'rgba(120, 68, 32, 0.14)');
    grad.addColorStop(1, 'rgba(15, 8, 4, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }

  private buildGlowFloor(): void {
    const glowGeo = new THREE.PlaneGeometry(4.2, 4.2);
    const glowMat = new THREE.MeshBasicMaterial({
      map: this.createGlowDiscTexture(),
      transparent: true,
      depthWrite: false,
    });
    const glowDisc = new THREE.Mesh(glowGeo, glowMat);
    glowDisc.rotation.x = -Math.PI / 2;
    glowDisc.position.y = -0.855;
    this.cupGroup.add(glowDisc);
  }

  private buildCupAndSaucer(): void {
    const porcelainMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#fbf5eb'),
      roughness: 0.11,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 0.92,
    });

    const espressoCeramicMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#27140b'),
      roughness: 0.34,
      metalness: 0.04,
      clearcoat: 0.45,
      clearcoatRoughness: 0.25,
    });

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#d69c56'),
      roughness: 0.22,
      metalness: 0.9,
    });

    const saucerSpline = new THREE.SplineCurve([
      new THREE.Vector2(0.0, -0.84),
      new THREE.Vector2(0.45, -0.84),
      new THREE.Vector2(0.62, -0.82),
      new THREE.Vector2(0.88, -0.76),
      new THREE.Vector2(1.22, -0.66),
      new THREE.Vector2(1.34, -0.58),
      new THREE.Vector2(1.31, -0.54),
      new THREE.Vector2(1.16, -0.58),
      new THREE.Vector2(0.76, -0.69),
      new THREE.Vector2(0.52, -0.74),
      new THREE.Vector2(0.0, -0.75),
    ]);
    const saucerGeo = new THREE.LatheGeometry(saucerSpline.getPoints(48), 80);
    const saucerMesh = new THREE.Mesh(saucerGeo, porcelainMat);
    saucerMesh.receiveShadow = true;
    saucerMesh.castShadow = true;
    this.porcelainVessel.add(saucerMesh);

    const saucerGoldGeo = new THREE.TorusGeometry(1.31, 0.009, 14, 80);
    const saucerGold = new THREE.Mesh(saucerGoldGeo, goldTrimMat);
    saucerGold.rotation.x = Math.PI / 2;
    saucerGold.position.y = -0.56;
    this.porcelainVessel.add(saucerGold);

    const outerCupSpline = new THREE.SplineCurve([
      new THREE.Vector2(0.0, -0.74),
      new THREE.Vector2(0.36, -0.74),
      new THREE.Vector2(0.44, -0.70),
      new THREE.Vector2(0.50, -0.58),
      new THREE.Vector2(0.68, -0.30),
      new THREE.Vector2(0.82, 0.04),
      new THREE.Vector2(0.87, 0.34),
      new THREE.Vector2(0.90, 0.56),
    ]);
    const lipArc = [
      new THREE.Vector2(0.895, 0.60),
      new THREE.Vector2(0.86, 0.625),
      new THREE.Vector2(0.825, 0.60),
    ];
    const innerCupSpline = new THREE.SplineCurve([
      new THREE.Vector2(0.815, 0.54),
      new THREE.Vector2(0.785, 0.30),
      new THREE.Vector2(0.73, 0.0),
      new THREE.Vector2(0.60, -0.32),
      new THREE.Vector2(0.42, -0.58),
      new THREE.Vector2(0.24, -0.62),
      new THREE.Vector2(0.0, -0.625),
    ]);

    const cupPoints = [
      ...outerCupSpline.getPoints(32),
      ...lipArc,
      ...innerCupSpline.getPoints(28),
    ];
    const cupGeo = new THREE.LatheGeometry(cupPoints, 84);
    const cupMesh = new THREE.Mesh(cupGeo, porcelainMat);
    cupMesh.castShadow = true;
    cupMesh.receiveShadow = true;
    this.porcelainVessel.add(cupMesh);

    const footRingGeo = new THREE.TorusGeometry(0.45, 0.025, 16, 64);
    const footRing = new THREE.Mesh(footRingGeo, espressoCeramicMat);
    footRing.rotation.x = Math.PI / 2;
    footRing.position.y = -0.69;
    this.porcelainVessel.add(footRing);

    const rimRingGeo = new THREE.TorusGeometry(0.86, 0.011, 16, 84);
    const rimRing = new THREE.Mesh(rimRingGeo, goldTrimMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = 0.62;
    this.porcelainVessel.add(rimRing);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.82, 0.38, 0),
      new THREE.Vector3(1.16, 0.44, 0),
      new THREE.Vector3(1.33, 0.22, 0),
      new THREE.Vector3(1.29, -0.08, 0),
      new THREE.Vector3(1.08, -0.29, 0),
      new THREE.Vector3(0.66, -0.34, 0),
    ]);
    const handleGeo = new THREE.TubeGeometry(handleCurve, 44, 0.064, 20, false);
    const handleMesh = new THREE.Mesh(handleGeo, porcelainMat);
    handleMesh.castShadow = true;
    this.porcelainVessel.add(handleMesh);

    this.porcelainVessel.add(this.pourGroup);
    this.porcelainVessel.add(this.iceGroup);
  }

  private buildLiquid(): void {
    const bodyGeo = new THREE.CylinderGeometry(0.77, 0.44, 1.0, 56, 1, false);
    bodyGeo.translate(0, 0.5, 0);
    this.liquidBodyMat = new THREE.MeshPhysicalMaterial({
      color: this.currentLiquidColor,
      roughness: 0.1,
      metalness: 0.0,
      clearcoat: 0.75,
    });
    this.liquidBodyMesh = new THREE.Mesh(bodyGeo, this.liquidBodyMat);
    this.liquidBodyMesh.position.y = -0.6;
    this.porcelainVessel.add(this.liquidBodyMesh);

    const gridSurfGeo = new THREE.PlaneGeometry(1.64, 1.64, 52, 52);
    this.liquidSurfaceMat = new THREE.ShaderMaterial({
      vertexShader: COFFEE_SURFACE_VERT,
      fragmentShader: COFFEE_SURFACE_FRAG,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uPouring: { value: 1 },
        uSwirl: { value: 0.9 },
        uFoamHeight: { value: 0.2 },
        uLiquidColor: { value: this.currentLiquidColor.clone() },
        uCremaColor: { value: this.currentCremaColor.clone() },
      },
    });
    this.liquidSurfaceMesh = new THREE.Mesh(gridSurfGeo, this.liquidSurfaceMat);
    this.liquidSurfaceMesh.rotation.x = -Math.PI / 2;
    this.liquidSurfaceMesh.position.y = 0.22;
    this.porcelainVessel.add(this.liquidSurfaceMesh);
  }

  private buildPourSpoutAndStream(): void {
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#1b0f08',
      roughness: 0.24,
      metalness: 0.78,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d89f5c',
      roughness: 0.2,
      metalness: 0.92,
    });

    const spoutAssembly = new THREE.Group();
    spoutAssembly.position.set(0.32, 2.06, 0.08);
    spoutAssembly.rotation.z = 0.26;

    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62, 0.48, 0),
      new THREE.Vector3(0.22, 0.20, 0),
      new THREE.Vector3(-0.06, -0.03, 0),
      new THREE.Vector3(-0.18, -0.24, 0),
    ]);
    const neckGeo = new THREE.TubeGeometry(neckCurve, 32, 0.068, 18, false);
    spoutAssembly.add(new THREE.Mesh(neckGeo, darkMetalMat));

    const collarGeo = new THREE.CylinderGeometry(0.11, 0.095, 0.14, 28);
    const collar = new THREE.Mesh(collarGeo, brassMat);
    collar.position.set(-0.14, -0.15, 0);
    collar.rotation.z = 0.48;
    spoutAssembly.add(collar);

    const tipGeo = new THREE.TorusGeometry(0.068, 0.012, 12, 28);
    const tip = new THREE.Mesh(tipGeo, brassMat);
    tip.position.set(-0.18, -0.24, 0);
    tip.rotation.x = Math.PI / 2;
    tip.rotation.y = -0.45;
    spoutAssembly.add(tip);

    this.pourGroup.add(spoutAssembly);

    this.streamMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#6b3312'),
      emissive: new THREE.Color('#4a2008'),
      emissiveIntensity: 0.55,
      roughness: 0.05,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.96,
    });

    const initialCurve = this.createPourCurve(0.22);
    const streamGeo = new THREE.TubeGeometry(initialCurve, 36, 0.042, 16, false);
    this.streamMesh = new THREE.Mesh(streamGeo, this.streamMat);
    this.pourGroup.add(this.streamMesh);
  }

  private createPourCurve(surfaceY: number, time = 0): THREE.CatmullRomCurve3 {
    const wobbleX = Math.sin(time * 9.5) * 0.009;
    const wobbleZ = Math.cos(time * 8.0) * 0.009;
    return new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.16, 1.82, 0.08),
      new THREE.Vector3(0.08 + wobbleX * 0.4, 1.36, 0.05 + wobbleZ * 0.4),
      new THREE.Vector3(0.02 + wobbleX * 0.8, 0.82, 0.02 + wobbleZ * 0.8),
      new THREE.Vector3(0.0 + wobbleX, Math.max(surfaceY - 0.03, -0.52), 0.0 + wobbleZ),
    ]);
  }

  private buildDroplets(): void {
    const dropGeo = new THREE.SphereGeometry(0.022, 10, 10);
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: '#dfa25d',
      emissive: '#6e3b12',
      emissiveIntensity: 0.4,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    const count = 26;
    this.dropletsMesh = new THREE.InstancedMesh(dropGeo, dropMat, count);
    for (let i = 0; i < count; i++) {
      this.dropletData.push({
        angle: (i / count) * Math.PI * 2 + Math.random() * 0.4,
        speed: 0.85 + Math.random() * 1.35,
        phase: Math.random(),
        radius: 0.05 + Math.random() * 0.3,
        height: 0.09 + Math.random() * 0.28,
      });
    }
    this.porcelainVessel.add(this.dropletsMesh);
  }

  private buildPortafilterVessel(): void {
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#d9d3cb',
      roughness: 0.2,
      metalness: 0.92,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      color: '#3b1c0c',
      roughness: 0.42,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d89f5c',
      roughness: 0.22,
      metalness: 0.9,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#faf7f2',
      roughness: 0.06,
      metalness: 0,
      transmission: 0.86,
      thickness: 0.25,
      ior: 1.48,
      transparent: true,
      opacity: 0.92,
    });

    // Bottomless Portafilter Head suspended above glass shot cup
    const headOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.58, 0.32, 48, 1, true), steelMat);
    headOuter.position.y = 0.88;
    this.portafilterVessel.add(headOuter);

    const headRim = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.032, 16, 48), brassMat);
    headRim.rotation.x = Math.PI / 2;
    headRim.position.y = 1.04;
    this.portafilterVessel.add(headRim);

    // Filter basket bottom screen
    const screenMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.54, 0.54, 0.04, 40), brassMat);
    screenMesh.position.y = 0.73;
    this.portafilterVessel.add(screenMesh);

    // Walnut & Brass Ergonomic Handle extending right
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.36, 20), steelMat);
    neckMesh.rotation.z = -Math.PI / 2 + 0.14;
    neckMesh.position.set(0.76, 0.92, 0);
    this.portafilterVessel.add(neckMesh);

    const gripMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.95, 24), walnutMat);
    gripMesh.rotation.z = -Math.PI / 2 + 0.14;
    gripMesh.position.set(1.36, 1.0, 0);
    this.portafilterVessel.add(gripMesh);

    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 16), brassMat);
    pommel.position.set(1.83, 1.07, 0);
    this.portafilterVessel.add(pommel);

    // Golden-honey espresso tiger-stripe extraction stream
    const streamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.72, 0),
      new THREE.Vector3(0.01, 0.35, 0),
      new THREE.Vector3(0, -0.15, 0),
    ]);
    const pfStreamGeo = new THREE.TubeGeometry(streamCurve, 24, 0.055, 14, false);
    const pfStreamMat = new THREE.MeshPhysicalMaterial({
      color: '#c98845',
      emissive: '#6e3711',
      emissiveIntensity: 0.55,
      roughness: 0.08,
      clearcoat: 1.0,
    });
    this.pfStreamMesh = new THREE.Mesh(pfStreamGeo, pfStreamMat);
    this.portafilterVessel.add(this.pfStreamMesh);

    // Fluted Shot Glass below
    const shotGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.38, 0.92, 16, 1, false), glassMat);
    shotGlass.position.y = -0.35;
    this.portafilterVessel.add(shotGlass);

    const shotBase = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 32), glassMat);
    shotBase.position.y = -0.78;
    this.portafilterVessel.add(shotBase);

    // Rich dark espresso inside glass + thick crema top band
    const shotLiquidGeo = new THREE.CylinderGeometry(0.44, 0.34, 0.52, 32);
    this.pfShotLiquidMesh = new THREE.Mesh(
      shotLiquidGeo,
      new THREE.MeshPhysicalMaterial({ color: '#1b0b04', roughness: 0.1, clearcoat: 0.8 })
    );
    this.pfShotLiquidMesh.position.y = -0.46;
    this.portafilterVessel.add(this.pfShotLiquidMesh);

    this.pfCremaCapMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.46, 0.44, 0.14, 32),
      new THREE.MeshPhysicalMaterial({ color: '#d49552', roughness: 0.25, clearcoat: 0.5 })
    );
    this.pfCremaCapMesh.position.y = -0.14;
    this.portafilterVessel.add(this.pfCremaCapMesh);

    this.portafilterVessel.scale.setScalar(0.001);
    this.portafilterVessel.visible = false;
  }

  private buildV60Vessel(): void {
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#faf7f2',
      roughness: 0.06,
      metalness: 0,
      transmission: 0.88,
      thickness: 0.22,
      ior: 1.48,
      transparent: true,
      opacity: 0.9,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d89f5c',
      roughness: 0.22,
      metalness: 0.9,
    });

    // Glass Carafe / Range Server base
    const carafeProfile = new THREE.SplineCurve([
      new THREE.Vector2(0.0, -0.82),
      new THREE.Vector2(0.68, -0.82),
      new THREE.Vector2(0.76, -0.68),
      new THREE.Vector2(0.68, -0.32),
      new THREE.Vector2(0.46, 0.08),
      new THREE.Vector2(0.48, 0.24),
    ]);
    const carafeMesh = new THREE.Mesh(new THREE.LatheGeometry(carafeProfile.getPoints(28), 64), glassMat);
    this.v60Vessel.add(carafeMesh);

    // Carafe glass handle
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.47, 0.14, 0),
      new THREE.Vector3(0.88, 0.16, 0),
      new THREE.Vector3(0.95, -0.25, 0),
      new THREE.Vector3(0.72, -0.64, 0),
    ]);
    this.v60Vessel.add(new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 32, 0.045, 14, false), glassMat));

    // Amber filter coffee inside carafe
    this.v60CarafeLiquidMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.71, 0.56, 40),
      new THREE.MeshPhysicalMaterial({
        color: '#5a240b',
        emissive: '#280e03',
        emissiveIntensity: 0.35,
        roughness: 0.08,
        transmission: 0.38,
        transparent: true,
        opacity: 0.92,
      })
    );
    this.v60CarafeLiquidMesh.position.y = -0.52;
    this.v60Vessel.add(this.v60CarafeLiquidMesh);

    // Brass V60 collar resting on carafe mouth
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.06, 48), brassMat);
    collar.position.y = 0.26;
    this.v60Vessel.add(collar);

    // Ribbed Glass V60 Cone Dripper
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.12, 0.88, 20, 1, true), glassMat);
    cone.position.y = 0.72;
    this.v60Vessel.add(cone);

    // Coffee bed inside cone
    const bed = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.35, 32),
      new THREE.MeshStandardMaterial({ color: '#2b1307', roughness: 0.85 })
    );
    bed.rotation.x = Math.PI;
    bed.position.y = 0.62;
    this.v60Vessel.add(bed);

    // Continuous amber drip stream from V60 tip into carafe
    const dripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.25, 0),
      new THREE.Vector3(0.01, -0.05, 0),
      new THREE.Vector3(0, -0.35, 0),
    ]);
    this.v60StreamMesh = new THREE.Mesh(
      new THREE.TubeGeometry(dripCurve, 18, 0.022, 10, false),
      new THREE.MeshPhysicalMaterial({
        color: '#8f4419',
        emissive: '#4d1f07',
        emissiveIntensity: 0.45,
        roughness: 0.08,
        clearcoat: 1,
      })
    );
    this.v60Vessel.add(this.v60StreamMesh);

    this.v60Vessel.scale.setScalar(0.001);
    this.v60Vessel.visible = false;
  }

  private buildMokaPotVessel(): void {
    const mokaDarkMat = new THREE.MeshPhysicalMaterial({
      color: '#1b110b',
      roughness: 0.28,
      metalness: 0.65,
      clearcoat: 0.6,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#d89f5c',
      roughness: 0.22,
      metalness: 0.9,
    });
    const creamKnobMat = new THREE.MeshPhysicalMaterial({
      color: '#f2e5d3',
      roughness: 0.25,
      clearcoat: 0.7,
    });

    // Iconic 8-sided octagonal lower boiler chamber
    const lowerChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.72, 0.76, 8), mokaDarkMat);
    lowerChamber.position.y = -0.44;
    lowerChamber.castShadow = true;
    this.mokaVessel.add(lowerChamber);

    // Brass waist band + safety valve nub
    const waistRing = new THREE.Mesh(new THREE.CylinderGeometry(0.57, 0.57, 0.1, 8), brassMat);
    waistRing.position.y = -0.04;
    this.mokaVessel.add(waistRing);

    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.08, 12), brassMat);
    valve.rotation.x = Math.PI / 2;
    valve.position.set(0, -0.22, 0.64);
    this.mokaVessel.add(valve);

    // 8-sided flared upper collector chamber
    const upperChamber = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.54, 0.86, 8), mokaDarkMat);
    upperChamber.position.y = 0.44;
    upperChamber.castShadow = true;
    this.mokaVessel.add(upperChamber);

    // Triangular pour spout extending left
    const spout = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 4), brassMat);
    spout.rotation.z = Math.PI / 2 - 0.35;
    spout.position.set(-0.7, 0.78, 0);
    this.mokaVessel.add(spout);

    // Hinged dome lid + cream-ivory finial knob
    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.67, 0.22, 8), mokaDarkMat);
    lid.position.y = 0.96;
    this.mokaVessel.add(lid);

    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.08, 0.18, 16), creamKnobMat);
    knob.position.y = 1.14;
    this.mokaVessel.add(knob);

    // Ergonomic angular handle on right
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.62, 0.72, 0),
      new THREE.Vector3(1.06, 0.72, 0),
      new THREE.Vector3(1.12, 0.25, 0),
      new THREE.Vector3(0.92, -0.1, 0),
      new THREE.Vector3(0.58, -0.1, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 28, 0.055, 12, false), mokaDarkMat);
    this.mokaVessel.add(handle);

    this.mokaVessel.scale.setScalar(0.001);
    this.mokaVessel.visible = false;
  }

  private buildCoffeeBeans(): void {
    const beanGeo = new THREE.SphereGeometry(0.16, 20, 16);
    const pos = beanGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i) * 1.38;
      let z = pos.getZ(i) * 0.72;
      if (z > 0) {
        const crease = Math.exp(-Math.pow(x * 16.0, 2)) * 0.055;
        z -= crease;
      } else {
        z *= 0.55;
      }
      pos.setXYZ(i, x * 0.92, y, z);
    }
    beanGeo.computeVertexNormals();

    const beanMat = new THREE.MeshStandardMaterial({
      color: '#4a2411',
      roughness: 0.32,
      metalness: 0.08,
    });

    const count = 16;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(beanGeo, beanMat);
      const angle = (i / count) * Math.PI * 2;
      const radius = 1.95 + (i % 3) * 0.55;
      const basePos = new THREE.Vector3(
        Math.cos(angle) * radius,
        ((i % 5) - 2) * 0.48,
        Math.sin(angle) * radius - 0.6
      );
      mesh.position.copy(basePos);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      const s = 0.75 + (i % 4) * 0.16;
      mesh.scale.setScalar(s);
      this.beansGroup.add(mesh);
      this.beanMeshes.push({
        mesh,
        basePos,
        speed: 0.25 + (i % 4) * 0.1,
        phase: i * 0.85,
        rotSpeed: new THREE.Vector3(
          0.35 + Math.random() * 0.3,
          0.4 + Math.random() * 0.4,
          0.25 + Math.random() * 0.2
        ),
      });
    }
  }

  private createSteamTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(255, 246, 232, 0.38)');
    grad.addColorStop(0.45, 'rgba(242, 226, 204, 0.14)');
    grad.addColorStop(1, 'rgba(242, 226, 204, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(canvas);
  }

  private buildSteam(): void {
    const tex = this.createSteamTexture();
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      this.steamGroup.add(sprite);
      this.steamSprites.push({
        sprite,
        phase: i / 10,
        speed: 0.16 + (i % 3) * 0.04,
        driftX: (Math.random() - 0.5) * 0.35,
        driftZ: (Math.random() - 0.5) * 0.35,
      });
    }
  }

  private buildIceCubes(): void {
    const iceGeo = new THREE.BoxGeometry(0.24, 0.22, 0.24, 2, 2, 2);
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: '#ffffff',
      roughness: 0.08,
      metalness: 0.0,
      transmission: 0.84,
      thickness: 0.35,
      ior: 1.31,
      transparent: true,
      opacity: 0.9,
    });

    const offsets = [
      new THREE.Vector3(-0.22, 0, 0.15),
      new THREE.Vector3(0.24, 0.02, 0.12),
      new THREE.Vector3(-0.08, -0.02, -0.24),
      new THREE.Vector3(0.18, 0.01, -0.18),
    ];

    offsets.forEach((offset, idx) => {
      const mesh = new THREE.Mesh(iceGeo, iceMat);
      mesh.rotation.set(idx * 0.5, idx * 0.9, idx * 0.3);
      mesh.visible = false;
      this.iceGroup.add(mesh);
      this.iceCubes.push({ mesh, offset, phase: idx * 1.4 });
    });
  }

  public setState(next: Partial<SceneControlState>): void {
    this.state = {
      ...this.state,
      ...next,
      sectionWeights: next.sectionWeights ?? this.state.sectionWeights,
      visuals: next.visuals ?? this.state.visuals,
    };
  }

  private handlePointerMove = (e: PointerEvent): void => {
    this.pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
    this.pointer.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(this.container.clientHeight, 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private animate = (): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.animate);

    const dt = Math.min(this.clock.getDelta(), 0.05);
    const t = this.clock.elapsedTime;
    const lerpRate = 1 - Math.exp(-5.5 * dt);

    this.pointer.x = THREE.MathUtils.lerp(this.pointer.x, this.pointer.targetX, lerpRate);
    this.pointer.y = THREE.MathUtils.lerp(this.pointer.y, this.pointer.targetY, lerpRate);

    const { sectionWeights, visuals, manualPourActive, pourLevelOverride, vesselMode } = this.state;

    // Cross-blend between the 4 sculpted 3D vessels
    const vessels: Array<{ mode: VesselMode; group: THREE.Group }> = [
      { mode: 'cup', group: this.porcelainVessel },
      { mode: 'portafilter', group: this.portafilterVessel },
      { mode: 'v60', group: this.v60Vessel },
      { mode: 'mokapot', group: this.mokaVessel },
    ];
    vessels.forEach(({ mode, group }) => {
      const target = vesselMode === mode ? 1 : 0;
      this.vesselBlend[mode] = THREE.MathUtils.lerp(this.vesselBlend[mode], target, 1 - Math.exp(-9.0 * dt));
      const v = this.vesselBlend[mode];
      group.visible = v > 0.02;
      group.scale.setScalar(Math.max(0.001, v));
    });

    const targetLiquid = new THREE.Color(visuals.liquidColor);
    const targetCrema = new THREE.Color(visuals.cremaColor);
    this.currentLiquidColor.lerp(targetLiquid, lerpRate);
    this.currentCremaColor.lerp(targetCrema, lerpRate);
    this.currentFoamHeight = THREE.MathUtils.lerp(this.currentFoamHeight, visuals.foamHeight, lerpRate);
    this.currentSteam = THREE.MathUtils.lerp(this.currentSteam, visuals.steamAmount, lerpRate);
    this.currentSwirl = THREE.MathUtils.lerp(this.currentSwirl, visuals.swirlIntensity, lerpRate);

    const targetScale =
      vesselMode === 'cup' ? new THREE.Vector3(...visuals.cupScale) : new THREE.Vector3(1, 1, 1);
    this.currentCupScale.lerp(targetScale, lerpRate);

    const heroCycle = (t % 7.5) / 7.5;
    const isHeroPourWindow = sectionWeights.hero > 0.35 && (heroCycle < 0.75 || manualPourActive);
    const targetPour = manualPourActive
      ? 1.0
      : sectionWeights.hero > 0.35
      ? isHeroPourWindow
        ? 1.0
        : 0.0
      : 0.0;
    this.currentPour = THREE.MathUtils.lerp(this.currentPour, targetPour, 1 - Math.exp(-6.5 * dt));

    let targetFill = visuals.fillLevel;
    if (sectionWeights.hero > 0.4 && pourLevelOverride !== null) {
      targetFill = pourLevelOverride;
    } else if (sectionWeights.hero > 0.4 && !manualPourActive) {
      const rise = Math.min(heroCycle / 0.72, 1.0);
      targetFill = 0.24 + rise * 0.6;
    } else if (manualPourActive) {
      targetFill = Math.min(this.currentFill + dt * 0.24, 0.91);
    }
    this.currentFill = THREE.MathUtils.lerp(this.currentFill, targetFill, 1 - Math.exp(-4.0 * dt));

    const cupInnerBottom = -0.59;
    const cupInnerHeight = 1.1;
    const liquidHeight = Math.max(0.08, this.currentFill * cupInnerHeight);
    const surfaceY = cupInnerBottom + liquidHeight;

    this.liquidBodyMesh.scale.set(
      0.55 + this.currentFill * 0.44,
      liquidHeight,
      0.55 + this.currentFill * 0.44
    );
    this.liquidBodyMat.color.copy(this.currentLiquidColor);

    const surfaceRadiusScale = 0.58 + this.currentFill * 0.44;
    this.liquidSurfaceMesh.position.y = surfaceY;
    this.liquidSurfaceMesh.scale.set(surfaceRadiusScale, surfaceRadiusScale, 1);

    this.liquidSurfaceMat.uniforms.uTime.value = t;
    this.liquidSurfaceMat.uniforms.uPouring.value = this.currentPour;
    this.liquidSurfaceMat.uniforms.uSwirl.value = this.currentSwirl;
    this.liquidSurfaceMat.uniforms.uFoamHeight.value = this.currentFoamHeight;
    this.liquidSurfaceMat.uniforms.uLiquidColor.value.copy(this.currentLiquidColor);
    this.liquidSurfaceMat.uniforms.uCremaColor.value.copy(this.currentCremaColor);

    const spoutYOffset = (1 - this.currentPour) * 1.15;
    this.pourGroup.position.y = spoutYOffset;
    this.pourGroup.visible = this.currentPour > 0.02;

    if (this.pourGroup.visible) {
      const curve = this.createPourCurve(surfaceY - spoutYOffset, t);
      const nextGeo = new THREE.TubeGeometry(curve, 28, 0.038 * (0.35 + 0.65 * this.currentPour), 14, false);
      this.streamMesh.geometry.dispose();
      this.streamMesh.geometry = nextGeo;
      this.streamMat.color.copy(this.currentLiquidColor).lerp(new THREE.Color('#8c471b'), 0.55);
      this.streamMat.opacity = 0.94 * this.currentPour;
    }

    const dummy = new THREE.Object3D();
    this.dropletsMesh.visible = this.currentPour > 0.15;
    if (this.dropletsMesh.visible) {
      for (let i = 0; i < this.dropletData.length; i++) {
        const d = this.dropletData[i];
        const p = (t * d.speed + d.phase) % 1;
        const r = p * d.radius;
        const arcY = Math.sin(p * Math.PI) * d.height * this.currentPour;
        dummy.position.set(Math.cos(d.angle) * r, surfaceY + arcY, Math.sin(d.angle) * r);
        const s = (1 - p) * this.currentPour;
        dummy.scale.setScalar(Math.max(0.01, s));
        dummy.updateMatrix();
        this.dropletsMesh.setMatrixAt(i, dummy.matrix);
      }
      this.dropletsMesh.instanceMatrix.needsUpdate = true;
    }

    // Subtle organic motion on Portafilter & V60 extraction streams
    if (this.portafilterVessel.visible) {
      const pulse = 0.85 + Math.sin(t * 10) * 0.15;
      this.pfStreamMesh.scale.set(pulse, 1, pulse);
    }
    if (this.v60Vessel.visible) {
      const dripPulse = 0.8 + Math.sin(t * 7) * 0.2;
      this.v60StreamMesh.scale.set(dripPulse, 1, dripPulse);
    }

    const showIce = Boolean(visuals.iced) && vesselMode === 'cup';
    for (const cube of this.iceCubes) {
      cube.mesh.visible = showIce;
      if (showIce) {
        const bob = Math.sin(t * 2.1 + cube.phase) * 0.02;
        cube.mesh.position.set(cube.offset.x, surfaceY - 0.05 + cube.offset.y + bob, cube.offset.z);
        cube.mesh.rotation.x += dt * 0.15;
        cube.mesh.rotation.y += dt * 0.2;
      }
    }

    const steamOriginX = vesselMode === 'mokapot' ? -0.78 : 0;
    const steamOriginY = vesselMode === 'mokapot' ? 0.92 : vesselMode === 'v60' ? 1.15 : surfaceY + 0.18;
    for (const s of this.steamSprites) {
      const prog = (t * s.speed + s.phase) % 1;
      s.sprite.position.set(
        steamOriginX + Math.sin(t * 1.1 + s.phase * 6.0) * 0.14 + s.driftX * prog,
        steamOriginY + prog * 1.25,
        Math.cos(t * 0.9 + s.phase * 5.0) * 0.14 + s.driftZ * prog
      );
      const scale = 0.45 + prog * 1.15;
      s.sprite.scale.set(scale, scale, 1);
      const alpha = Math.sin(prog * Math.PI) * 0.44 * this.currentSteam * (showIce ? 0 : 1);
      (s.sprite.material as THREE.SpriteMaterial).opacity = Math.max(0, alpha);
    }

    const beanVisibility = THREE.MathUtils.clamp(
      sectionWeights.kerala * 1.1 +
        sectionWeights.anatomy * 1.0 +
        sectionWeights.types * 0.5 +
        sectionWeights.hero * 0.25,
      0.2,
      1.15
    );
    for (const b of this.beanMeshes) {
      b.mesh.position.x = b.basePos.x + Math.sin(t * b.speed + b.phase) * 0.18;
      b.mesh.position.y = b.basePos.y + Math.cos(t * b.speed * 1.1 + b.phase) * 0.22;
      b.mesh.position.z = b.basePos.z + Math.sin(t * b.speed * 0.7 + b.phase) * 0.15;
      b.mesh.rotation.x += b.rotSpeed.x * dt;
      b.mesh.rotation.y += b.rotSpeed.y * dt;
      b.mesh.rotation.z += b.rotSpeed.z * dt;
      b.mesh.scale.setScalar((0.65 + (b.phase % 0.35)) * beanVisibility);
    }

    const isNarrow = this.container.clientWidth < 900;

    const targetCupX = isNarrow
      ? 0
      : sectionWeights.hero * 1.02 +
        sectionWeights.kerala * 3.4 +
        sectionWeights.anatomy * -1.05 +
        sectionWeights.types * 1.12 +
        sectionWeights.taste * -1.08;

    const targetCupY = isNarrow
      ? sectionWeights.hero * -0.45 +
        sectionWeights.kerala * -2.2 +
        sectionWeights.anatomy * -0.55 +
        sectionWeights.types * -0.55 +
        sectionWeights.taste * -0.55
      : sectionWeights.hero * -0.22 +
        sectionWeights.kerala * -0.5 +
        sectionWeights.anatomy * -0.1 +
        sectionWeights.types * -0.15 +
        sectionWeights.taste * -0.18;

    this.cupGroup.position.x = THREE.MathUtils.lerp(this.cupGroup.position.x, targetCupX, lerpRate);
    this.cupGroup.position.y = THREE.MathUtils.lerp(this.cupGroup.position.y, targetCupY, lerpRate);

    const targetRotY =
      sectionWeights.hero * -0.35 +
      sectionWeights.kerala * 0.25 +
      sectionWeights.anatomy * 0.52 +
      sectionWeights.types * -0.45 +
      sectionWeights.taste * 0.32 +
      this.pointer.x * 0.24 +
      Math.sin(t * 0.45) * 0.08;

    const targetRotX =
      sectionWeights.hero * 0.12 +
      sectionWeights.kerala * 0.18 +
      sectionWeights.anatomy * 0.16 +
      sectionWeights.types * 0.24 +
      sectionWeights.taste * 0.22 +
      this.pointer.y * -0.08;

    this.cupGroup.rotation.y = THREE.MathUtils.lerp(this.cupGroup.rotation.y, targetRotY, lerpRate);
    this.cupGroup.rotation.x = THREE.MathUtils.lerp(this.cupGroup.rotation.x, targetRotX, lerpRate);
    this.cupGroup.scale.copy(this.currentCupScale);

    const targetCamY =
      sectionWeights.hero * 2.15 +
      sectionWeights.kerala * 2.0 +
      sectionWeights.anatomy * 1.85 +
      sectionWeights.types * 2.45 +
      sectionWeights.taste * 2.45;
    const targetCamZ =
      (isNarrow ? 7.2 : 5.15) +
      sectionWeights.hero * 0.15 +
      sectionWeights.kerala * 0.8 +
      sectionWeights.anatomy * 0.05 +
      sectionWeights.types * -0.2 +
      sectionWeights.taste * -0.2;

    this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetCamY, lerpRate);
    this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, targetCamZ, lerpRate);
    this.camera.lookAt(
      this.cupGroup.position.x * 0.35,
      this.cupGroup.position.y + 0.1,
      0
    );

    this.renderer.render(this.scene, this.camera);
  };

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.handlePointerMove);
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
