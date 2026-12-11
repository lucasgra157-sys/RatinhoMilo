import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HazardItem, HazardType, MazeCell, ThemeConfig, VisualEffectsConfig } from '../types/maze';
import { CANVAS_H, CANVAS_W, clamp, RenderContextState } from './canvasRenderer';

const CELL_3D = 2.0;
const WALL_H = 1.35;
const WALL_THICK = 0.28;

// Pre-allocated math helpers (zero per-frame GC)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _euler = new THREE.Euler();
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _color = new THREE.Color();

interface HazardSlot {
  group: THREE.Group;
  catPaw: THREE.Group;
  poison: THREE.Group;
  greenCheese: THREE.Group;
  mousetrap: THREE.Group;
  spikes: THREE.Group;
  bomb: THREE.Group;
  spark: THREE.Mesh;
}

class Maze3DEngine {
  public canvas: HTMLCanvasElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private miloLight: THREE.PointLight;
  private cheeseLight: THREE.PointLight;

  private floorMesh: THREE.Mesh;
  private outerGroundMesh: THREE.Mesh;
  private floorMat: THREE.MeshStandardMaterial;
  private outerGroundMat: THREE.MeshStandardMaterial;
  private wallMat: THREE.MeshStandardMaterial;
  private pillarMat: THREE.MeshStandardMaterial;

  private wallInstanced: THREE.InstancedMesh | null = null;
  private pillarInstanced: THREE.InstancedMesh | null = null;
  private crumbsInstanced: THREE.InstancedMesh | null = null;
  private trailInstanced: THREE.InstancedMesh;
  private particlesPoints: THREE.Points;

  private miloGroup: THREE.Group;
  private miloBodyGroup: THREE.Group;
  private miloHeadGroup: THREE.Group;
  private miloLeftFoot: THREE.Mesh;
  private miloRightFoot: THREE.Mesh;
  private miloLeftArm: THREE.Group;
  private miloRightArm: THREE.Group;
  private miloTail: THREE.Mesh;
  private miloGlowSphere: THREE.Mesh;
  private miloHatMap: Record<string, THREE.Object3D> = {};

  private cheeseGroup: THREE.Group;
  private cheeseHalo: THREE.Mesh;

  private hazardPool: HazardSlot[] = [];

  private lastGridRef: MazeCell[][] | null = null;
  private lastThemeId = '';
  private lastWallStyle = '';
  private lastNightMode: boolean | null = null;
  private lastFloorStyle = '';

  private camCurrentPos = new THREE.Vector3(4, 10, 12);
  private camCurrentLook = new THREE.Vector3(2, 0.5, 2);
  private miloHeading = 0;
  private envRT: THREE.WebGLRenderTarget;
  private floorTexture: THREE.CanvasTexture | null = null;
  private wallTexture: THREE.CanvasTexture | null = null;
  private shadowTex: THREE.CanvasTexture;

  constructor() {
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.canvas = document.createElement('canvas');
    const w = this.isSoftwareGl ? 1280 : CANVAS_W;
    const h = this.isSoftwareGl ? 720 : CANVAS_H;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
    });
    this.renderer.setSize(w, h, false);
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1b2540);
    this.scene.fog = new THREE.FogExp2(0x1b2540, 0.018);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(46, CANVAS_W / CANVAS_H, 0.2, 240);
    this.camera.position.copy(this.camCurrentPos);

    // 3-Point Studio Lighting + Lanterns
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1d6, 1.55);
    this.keyLight.position.set(16, 28, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 75;
    const d = 22;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.5);
    this.rimLight.position.set(-14, 14, -16);
    this.scene.add(this.rimLight);

    this.miloLight = new THREE.PointLight(0xffd970, 0, 14, 1.5);
    this.miloLight.position.set(0, 1.8, 0);
    this.scene.add(this.miloLight);

    this.cheeseLight = new THREE.PointLight(0xffd43b, 1.4, 12, 1.6);
    this.scene.add(this.cheeseLight);

    // Procedural radial contact shadow texture
    this.shadowTex = this.createContactShadowTexture();

    // Extended infinite horizon ground + maze board floor
    this.outerGroundMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.outerGroundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      this.outerGroundMat
    );
    this.outerGroundMesh.rotation.x = -Math.PI / 2;
    this.outerGroundMesh.position.y = -0.05;
    this.outerGroundMesh.receiveShadow = true;
    this.scene.add(this.outerGroundMesh);

    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.8,
      metalness: 0.05,
    });
    this.floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.floorMat);
    this.floorMesh.rotation.x = -Math.PI / 2;
    this.floorMesh.position.y = 0;
    this.floorMesh.receiveShadow = true;
    this.scene.add(this.floorMesh);

    this.wallMat = new THREE.MeshStandardMaterial({
      color: 0xe68466,
      roughness: 0.55,
      metalness: 0.08,
    });
    this.pillarMat = new THREE.MeshStandardMaterial({
      color: 0xf4a288,
      roughness: 0.45,
      metalness: 0.12,
    });

    // Trail InstancedMesh (up to 600 visible breadcrumb/rainbow orbs)
    const trailGeo = new THREE.SphereGeometry(0.18, 12, 10);
    const trailMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.15,
      emissive: 0x444444,
      emissiveIntensity: 0.65,
    });
    this.trailInstanced = new THREE.InstancedMesh(trailGeo, trailMat, 600);
    this.trailInstanced.frustumCulled = false;
    this.trailInstanced.count = 0;
    this.scene.add(this.trailInstanced);

    // Ambient floating dust/firefly particles
    const pCount = 160;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 44;
      pPos[i * 3 + 1] = 0.5 + Math.random() * 5.5;
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 44;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      color: 0xffe082,
      size: 0.16,
      transparent: true,
      opacity: 0.75,
    });
    this.particlesPoints = new THREE.Points(pGeo, pMat);
    this.particlesPoints.frustumCulled = false;
    this.scene.add(this.particlesPoints);

    // Build Hero Milo 3D Composite Group
    const miloBuilt = this.createMilo3D();
    this.miloGroup = miloBuilt.root;
    this.miloBodyGroup = miloBuilt.bodyGroup;
    this.miloHeadGroup = miloBuilt.headGroup;
    this.miloLeftFoot = miloBuilt.leftFoot;
    this.miloRightFoot = miloBuilt.rightFoot;
    this.miloLeftArm = miloBuilt.leftArm;
    this.miloRightArm = miloBuilt.rightArm;
    this.miloTail = miloBuilt.tail;
    this.miloGlowSphere = miloBuilt.glowSphere;
    this.miloHatMap = miloBuilt.hats;
    this.scene.add(this.miloGroup);

    // Build Hero Cheese 3D Composite Group
    const cheeseBuilt = this.createCheese3D();
    this.cheeseGroup = cheeseBuilt.root;
    this.cheeseHalo = cheeseBuilt.halo;
    this.scene.add(this.cheeseGroup);

    // Pre-build 42 reusable 3D Hazard slots for near-camera dangerous obstacles
    for (let i = 0; i < 42; i++) {
      const slot = this.createHazardSlot();
      slot.group.visible = false;
      this.scene.add(slot.group);
      this.hazardPool.push(slot);
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private createContactShadowTexture(): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 64;
    cvs.height = 64;
    const ctx = cvs.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(0,0,0,0.48)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildFloorTexture(theme: ThemeConfig): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 256;
    const ctx = cvs.getContext('2d')!;

    ctx.fillStyle = theme.boardA;
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = theme.boardB;
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillRect(128, 128, 128, 128);

    // Subtle tile seam
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 4;
    ctx.strokeRect(0, 0, 128, 128);
    ctx.strokeRect(128, 0, 128, 128);
    ctx.strokeRect(0, 128, 128, 128);
    ctx.strokeRect(128, 128, 128, 128);

    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  private buildWallTexture(wallStyle: string, theme: ThemeConfig): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 128;
    cvs.height = 128;
    const ctx = cvs.getContext('2d')!;

    ctx.fillStyle = theme.wallColor;
    ctx.fillRect(0, 0, 128, 128);

    if (wallStyle === 'hedge') {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let i = 0; i < 40; i++) {
        ctx.beginPath();
        ctx.arc((i * 37) % 128, (i * 53) % 128, 8 + (i % 6), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (wallStyle === 'wood') {
      ctx.fillStyle = 'rgba(80,40,10,0.16)';
      for (let y = 0; y < 128; y += 18) {
        ctx.fillRect(0, y, 128, 4);
      }
    } else if (wallStyle === 'crystal') {
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(128, 40);
      ctx.lineTo(64, 128);
      ctx.closePath();
      ctx.fill();
    } else {
      // Brick/3D bevel trim
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, 0, 128, 14);
      ctx.fillStyle = 'rgba(0,0,0,0.14)';
      ctx.fillRect(0, 114, 128, 14);
    }

    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    return tex;
  }

  private createMilo3D() {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group();
    root.add(bodyGroup);

    const furMat = new THREE.MeshStandardMaterial({
      color: 0x9aa2c8,
      roughness: 0.72,
      metalness: 0.04,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: 0xeef0fb,
      roughness: 0.8,
      metalness: 0.02,
    });
    const pinkMat = new THREE.MeshStandardMaterial({
      color: 0xf7a8b8,
      roughness: 0.55,
      metalness: 0.05,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0x1e1b3a,
      roughness: 0.15,
      metalness: 0.25,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.2,
      emissive: 0xffffff,
      emissiveIntensity: 0.25,
    });

    // Contact shadow grounded at y = 0.02
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 1.3),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        depthWrite: false,
      })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    root.add(shadow);

    // Night mode golden aura sphere
    const glowSphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.15, 20, 16),
      new THREE.MeshBasicMaterial({
        color: 0xffe07a,
        transparent: true,
        opacity: 0.18,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    glowSphere.position.y = 0.65;
    glowSphere.visible = false;
    root.add(glowSphere);

    // Feet
    const footGeo = new THREE.SphereGeometry(0.16, 12, 10);
    footGeo.scale(1.0, 0.55, 1.45);
    const leftFoot = new THREE.Mesh(footGeo, pinkMat);
    leftFoot.position.set(-0.22, 0.09, 0.12);
    leftFoot.castShadow = !this.isSoftwareGl;
    bodyGroup.add(leftFoot);

    const rightFoot = new THREE.Mesh(footGeo, pinkMat);
    rightFoot.position.set(0.22, 0.09, 0.12);
    rightFoot.castShadow = !this.isSoftwareGl;
    bodyGroup.add(rightFoot);

    // Torso
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 14), furMat);
    torso.scale.set(0.95, 1.12, 1.12);
    torso.position.set(0, 0.48, -0.04);
    torso.castShadow = !this.isSoftwareGl;
    bodyGroup.add(torso);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), bellyMat);
    belly.scale.set(0.9, 1.0, 0.72);
    belly.position.set(0, 0.45, 0.24);
    bodyGroup.add(belly);

    // Arms
    const armGeo = new THREE.CapsuleGeometry(0.085, 0.22, 4, 8);
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.36, 0.6, 0.08);
    const leftArmMesh = new THREE.Mesh(armGeo, furMat);
    leftArmMesh.position.y = -0.14;
    leftArm.add(leftArmMesh);
    const leftPaw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), pinkMat);
    leftPaw.position.y = -0.28;
    leftArm.add(leftPaw);
    bodyGroup.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.36, 0.6, 0.08);
    const rightArmMesh = new THREE.Mesh(armGeo, furMat);
    rightArmMesh.position.y = -0.14;
    rightArm.add(rightArmMesh);
    const rightPaw = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), pinkMat);
    rightPaw.position.y = -0.28;
    rightArm.add(rightPaw);
    bodyGroup.add(rightArm);

    // Curved Tube Tail
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.3, -0.4),
      new THREE.Vector3(0.18, 0.36, -0.75),
      new THREE.Vector3(-0.1, 0.58, -0.95),
      new THREE.Vector3(0.14, 0.78, -0.82),
    ]);
    const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.055, 8, false), pinkMat);
    tail.castShadow = !this.isSoftwareGl;
    bodyGroup.add(tail);

    // Head Group
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.96, 0.16);
    bodyGroup.add(headGroup);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), furMat);
    head.castShadow = !this.isSoftwareGl;
    headGroup.add(head);

    // Ears
    const earGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.07, 16);
    earGeo.rotateX(Math.PI / 2);
    const innerEarGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 14);
    innerEarGeo.rotateX(Math.PI / 2);

    const lEar = new THREE.Mesh(earGeo, furMat);
    lEar.position.set(-0.26, 0.28, -0.06);
    lEar.rotation.y = 0.25;
    headGroup.add(lEar);
    const lInner = new THREE.Mesh(innerEarGeo, pinkMat);
    lInner.position.copy(lEar.position);
    lInner.position.z += 0.01;
    lInner.rotation.y = 0.25;
    headGroup.add(lInner);

    const rEar = new THREE.Mesh(earGeo, furMat);
    rEar.position.set(0.26, 0.28, -0.06);
    rEar.rotation.y = -0.25;
    headGroup.add(rEar);
    const rInner = new THREE.Mesh(innerEarGeo, pinkMat);
    rInner.position.copy(rEar.position);
    rInner.position.z += 0.01;
    rInner.rotation.y = -0.25;
    headGroup.add(rInner);

    // Snout + Nose + Eyes
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), bellyMat);
    snout.scale.set(1.1, 0.85, 1.0);
    snout.position.set(0, -0.06, 0.28);
    headGroup.add(snout);

    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), pinkMat);
    nose.position.set(0, -0.01, 0.42);
    headGroup.add(nose);

    [-1, 1].forEach((side) => {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), eyeMat);
      eye.position.set(side * 0.14, 0.08, 0.28);
      headGroup.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), whiteMat);
      glint.position.set(side * 0.14 + 0.02, 0.1, 0.335);
      headGroup.add(glint);
    });

    // Thematic Hats
    const hats: Record<string, THREE.Object3D> = {};

    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.47, 18, 14),
      new THREE.MeshPhysicalMaterial({
        color: 0x8cebff,
        roughness: 0.08,
        metalness: 0.05,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      })
    );
    helmet.position.set(0, 0.02, 0);
    helmet.visible = false;
    headGroup.add(helmet);
    hats.helmet = helmet;

    const crownGroup = new THREE.Group();
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0xffd43b,
      roughness: 0.22,
      metalness: 0.85,
    });
    const crownRing = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 0.12, 8), crownMat);
    crownGroup.add(crownRing);
    for (let i = 0; i < 5; i++) {
      const ang = (i * Math.PI * 2) / 5;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), crownMat);
      tip.position.set(Math.cos(ang) * 0.14, 0.1, Math.sin(ang) * 0.14);
      crownGroup.add(tip);
    }
    crownGroup.position.set(0, 0.38, 0);
    crownGroup.visible = false;
    headGroup.add(crownGroup);
    hats.crown = crownGroup;

    const wizardGroup = new THREE.Group();
    const wizMat = new THREE.MeshStandardMaterial({ color: 0x5f3dc4, roughness: 0.6 });
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 16), wizMat);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.45, 16), wizMat);
    cone.position.y = 0.22;
    wizardGroup.add(brim, cone);
    wizardGroup.position.set(0, 0.34, -0.02);
    wizardGroup.visible = false;
    headGroup.add(wizardGroup);
    hats.wizard = wizardGroup;

    const capGroup = new THREE.Group();
    const capMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.65 });
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      capMat
    );
    const capVisor = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.22), capMat);
    capVisor.position.set(0, 0.02, 0.22);
    capGroup.add(capDome, capVisor);
    capGroup.position.set(0, 0.28, 0.02);
    capGroup.visible = false;
    headGroup.add(capGroup);
    hats.cap = capGroup;

    const beanieGroup = new THREE.Group();
    const beanieMat = new THREE.MeshStandardMaterial({ color: 0xff6b6b, roughness: 0.8 });
    const beanieDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.25, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      beanieMat
    );
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), whiteMat);
    pom.position.y = 0.27;
    beanieGroup.add(beanieDome, pom);
    beanieGroup.position.set(0, 0.28, 0);
    beanieGroup.visible = false;
    headGroup.add(beanieGroup);
    hats.beanie = beanieGroup;

    const explorerGroup = new THREE.Group();
    const expMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.75 });
    const expBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 16), expMat);
    const expTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      expMat
    );
    explorerGroup.add(expBrim, expTop);
    explorerGroup.position.set(0, 0.32, 0);
    explorerGroup.visible = false;
    headGroup.add(explorerGroup);
    hats.explorer = explorerGroup;

    const snorkelGroup = new THREE.Group();
    const goggleMat = new THREE.MeshStandardMaterial({
      color: 0x38d9a9,
      roughness: 0.25,
      metalness: 0.2,
    });
    const goggle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 8, 16), goggleMat);
    goggle.position.set(0, 0.08, 0.34);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 10), crownMat);
    tube.position.set(0.28, 0.22, 0.14);
    snorkelGroup.add(goggle, tube);
    snorkelGroup.visible = false;
    headGroup.add(snorkelGroup);
    hats.snorkel = snorkelGroup;

    return {
      root,
      bodyGroup,
      headGroup,
      leftFoot,
      rightFoot,
      leftArm,
      rightArm,
      tail,
      glowSphere,
      hats,
    };
  }

  private createCheese3D() {
    const root = new THREE.Group();

    const shape = new THREE.Shape();
    shape.moveTo(-0.55, -0.35);
    shape.lineTo(0.55, -0.35);
    shape.lineTo(0.38, 0.45);
    shape.closePath();

    const wedgeGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.55,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    wedgeGeo.center();

    const cheeseMat = new THREE.MeshStandardMaterial({
      color: 0xffcf4d,
      roughness: 0.38,
      metalness: 0.12,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.28,
    });
    const wedge = new THREE.Mesh(wedgeGeo, cheeseMat);
    wedge.position.y = 0.52;
    wedge.castShadow = !this.isSoftwareGl;
    root.add(wedge);

    const holeMat = new THREE.MeshStandardMaterial({ color: 0xe69519, roughness: 0.65 });
    [
      [-0.14, 0.45, 0.28, 0.1],
      [0.18, 0.42, 0.28, 0.08],
      [0.05, 0.62, -0.26, 0.09],
    ].forEach(([hx, hy, hz, hr]) => {
      const hMesh = new THREE.Mesh(new THREE.SphereGeometry(hr, 10, 8), holeMat);
      hMesh.position.set(hx, hy, hz);
      root.add(hMesh);
    });

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.055, 10, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffe066,
        transparent: true,
        opacity: 0.65,
      })
    );
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 0.15;
    root.add(halo);

    return { root, halo };
  }

  private createHazardSlot(): HazardSlot {
    const group = new THREE.Group();

    // 1. Cat Paw
    const catPaw = new THREE.Group();
    const pawFur = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.72 });
    const pawPad = new THREE.MeshStandardMaterial({ color: 0xf7a8b8, roughness: 0.5 });
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.9, 12), pawFur);
    arm.position.y = 0.75;
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), pawFur);
    palm.scale.set(1.1, 0.65, 1.1);
    palm.position.y = 0.3;
    const mainPad = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), pawPad);
    mainPad.position.set(0, 0.18, 0.08);
    catPaw.add(arm, palm, mainPad);
    for (let i = -1; i <= 1; i++) {
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pawFur);
      toe.position.set(i * 0.17, 0.26, 0.26);
      catPaw.add(toe);
    }
    group.add(catPaw);

    // 2. Poison Flask
    const poison = new THREE.Group();
    const bottleMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      roughness: 0.18,
      metalness: 0.15,
      emissive: 0x4d7c0f,
      emissiveIntensity: 0.7,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), bottleMat);
    bulb.position.y = 0.36;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.3, 12), bottleMat);
    neck.position.y = 0.72;
    const cork = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.08, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
    );
    cork.position.y = 0.9;
    poison.add(bulb, neck, cork);
    group.add(poison);

    // 3. Green Stinky Cheese
    const greenCheese = new THREE.Group();
    const gShape = new THREE.Shape();
    gShape.moveTo(-0.4, -0.25);
    gShape.lineTo(0.4, -0.25);
    gShape.lineTo(0.25, 0.32);
    gShape.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gShape, {
      depth: 0.38,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    gGeo.center();
    const gMesh = new THREE.Mesh(
      gGeo,
      new THREE.MeshStandardMaterial({
        color: 0x22c55e,
        roughness: 0.45,
        emissive: 0x15803d,
        emissiveIntensity: 0.5,
      })
    );
    gMesh.position.y = 0.34;
    greenCheese.add(gMesh);
    group.add(greenCheese);

    // 4. Mousetrap
    const mousetrap = new THREE.Group();
    const wood = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.12, 0.65),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 })
    );
    wood.position.y = 0.06;
    const metalBar = new THREE.Mesh(
      new THREE.TorusGeometry(0.24, 0.035, 8, 16, Math.PI),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.2, metalness: 0.88 })
    );
    metalBar.rotation.x = Math.PI / 2;
    metalBar.position.set(0, 0.15, 0.04);
    const bait = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.12, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xffd43b, roughness: 0.4 })
    );
    bait.position.set(0.18, 0.16, 0);
    mousetrap.add(wood, metalBar, bait);
    group.add(mousetrap);

    // 5. Spikes
    const spikes = new THREE.Group();
    const basePlate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.48, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 })
    );
    basePlate.position.y = 0.04;
    spikes.add(basePlate);
    const spikeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.9,
    });
    const spikeOffsets = [
      [0, 0],
      [-0.22, -0.18],
      [0.22, -0.18],
      [-0.22, 0.18],
      [0.22, 0.18],
    ];
    for (const [sx, sz] of spikeOffsets) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.48, 8), spikeMat);
      cone.position.set(sx, 0.3, sz);
      spikes.add(cone);
    }
    group.add(spikes);

    // 6. Bomb
    const bomb = new THREE.Group();
    const bombBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 14),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.75 })
    );
    bombBody.position.y = 0.36;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.14, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.8 })
    );
    cap.position.y = 0.72;
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff9f1c })
    );
    spark.position.set(0.08, 0.92, 0);
    bomb.add(bombBody, cap, spark);
    group.add(bomb);

    return { group, catPaw, poison, greenCheese, mousetrap, spikes, bomb, spark };
  }

  private rebuildMazeGeometry(state: RenderContextState) {
    const { grid, metrics, crumbs } = state;
    const rows = metrics.rows;
    const cols = metrics.cols;

    if (this.wallInstanced) {
      this.scene.remove(this.wallInstanced);
      this.wallInstanced.geometry.dispose();
      this.wallInstanced = null;
    }
    if (this.pillarInstanced) {
      this.scene.remove(this.pillarInstanced);
      this.pillarInstanced.geometry.dispose();
      this.pillarInstanced = null;
    }
    if (this.crumbsInstanced) {
      this.scene.remove(this.crumbsInstanced);
      this.crumbsInstanced.geometry.dispose();
      (this.crumbsInstanced.material as THREE.Material).dispose();
      this.crumbsInstanced = null;
    }

    // Resize floor to exact maze size
    const mazeW = cols * CELL_3D;
    const mazeH = rows * CELL_3D;
    this.floorMesh.geometry.dispose();
    this.floorMesh.geometry = new THREE.PlaneGeometry(mazeW + 0.6, mazeH + 0.6);
    this.floorMesh.position.set(mazeW / 2, 0, mazeH / 2);
    if (this.floorTexture) {
      this.floorTexture.repeat.set(cols / 2, rows / 2);
    }

    // Count horizontal and vertical wall segments
    const wallTransforms: Array<{ x: number; z: number; sx: number; sz: number }> = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        if (cell.n) {
          wallTransforms.push({
            x: (c + 0.5) * CELL_3D,
            z: r * CELL_3D,
            sx: CELL_3D + WALL_THICK * 0.4,
            sz: WALL_THICK,
          });
        }
        if (cell.w) {
          wallTransforms.push({
            x: c * CELL_3D,
            z: (r + 0.5) * CELL_3D,
            sx: WALL_THICK,
            sz: CELL_3D + WALL_THICK * 0.4,
          });
        }
        if (r === rows - 1 && cell.s) {
          wallTransforms.push({
            x: (c + 0.5) * CELL_3D,
            z: rows * CELL_3D,
            sx: CELL_3D + WALL_THICK * 0.4,
            sz: WALL_THICK,
          });
        }
        if (c === cols - 1 && cell.e) {
          wallTransforms.push({
            x: cols * CELL_3D,
            z: (r + 0.5) * CELL_3D,
            sx: WALL_THICK,
            sz: CELL_3D + WALL_THICK * 0.4,
          });
        }
      }
    }

    const wallGeo = new THREE.BoxGeometry(1, WALL_H, 1);
    const wallInst = new THREE.InstancedMesh(wallGeo, this.wallMat, wallTransforms.length);
    wallInst.castShadow = !this.isSoftwareGl;
    wallInst.receiveShadow = true;

    for (let i = 0; i < wallTransforms.length; i++) {
      const wt = wallTransforms[i];
      _pos.set(wt.x, WALL_H / 2, wt.z);
      _quat.identity();
      _scale.set(wt.sx, 1, wt.sz);
      _mat4.compose(_pos, _quat, _scale);
      wallInst.setMatrixAt(i, _mat4);
    }
    wallInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    this.wallInstanced = wallInst;
    this.scene.add(wallInst);

    // Corner pillars for crisp architectural finish
    const pillarCount = (rows + 1) * (cols + 1);
    const pillarGeo = new THREE.BoxGeometry(WALL_THICK * 1.18, WALL_H * 1.07, WALL_THICK * 1.18);
    const pillarInst = new THREE.InstancedMesh(pillarGeo, this.pillarMat, pillarCount);
    pillarInst.castShadow = !this.isSoftwareGl;
    pillarInst.receiveShadow = true;
    let pIdx = 0;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        _pos.set(c * CELL_3D, (WALL_H * 1.07) / 2, r * CELL_3D);
        _quat.identity();
        _scale.set(1, 1, 1);
        _mat4.compose(_pos, _quat, _scale);
        pillarInst.setMatrixAt(pIdx++, _mat4);
      }
    }
    pillarInst.instanceMatrix.needsUpdate = true;
    pillarInst.computeBoundingSphere();
    this.pillarInstanced = pillarInst;
    this.scene.add(pillarInst);

    // Collectible Crumbs/Stars InstancedMesh
    if (crumbs.length > 0) {
      const cGeo = new THREE.OctahedronGeometry(0.24, 0);
      const cMat = new THREE.MeshStandardMaterial({
        color: 0xffe066,
        roughness: 0.25,
        metalness: 0.45,
        emissive: 0xffb703,
        emissiveIntensity: 0.55,
      });
      const cInst = new THREE.InstancedMesh(cGeo, cMat, crumbs.length);
      cInst.frustumCulled = false;
      this.crumbsInstanced = cInst;
      this.scene.add(cInst);
    }

    // Place Cheese at goal cell
    const goal = state.path[state.path.length - 1];
    const gx = (goal[1] + 0.5) * CELL_3D;
    const gz = (goal[0] + 0.5) * CELL_3D;
    this.cheeseGroup.position.set(gx, 0, gz);
    this.cheeseLight.position.set(gx, 1.8, gz);

    // Snap camera near entrance immediately on new maze
    const [sx, sz] = [(state.path[0][1] + 0.5) * CELL_3D, (state.path[0][0] + 0.5) * CELL_3D];
    this.camCurrentLook.set(sx, 0.5, sz);
    this.camCurrentPos.set(sx - 4.5, 6.5, sz + 6.5);
  }

  private syncThemeAndMaterials(state: RenderContextState) {
    const { theme, effects, metrics } = state;
    const night = effects.nightMode;

    if (
      this.lastThemeId !== theme.id ||
      this.lastFloorStyle !== theme.floor
    ) {
      this.lastThemeId = theme.id;
      this.lastFloorStyle = theme.floor;
      if (this.floorTexture) this.floorTexture.dispose();
      this.floorTexture = this.buildFloorTexture(theme);
      this.floorTexture.repeat.set(metrics.cols / 2, metrics.rows / 2);
      this.floorMat.map = this.floorTexture;
      this.floorMat.needsUpdate = true;
      this.outerGroundMat.color.set(theme.base);
    }

    if (
      this.lastWallStyle !== effects.wallStyle ||
      this.lastNightMode !== night ||
      this.wallTexture === null
    ) {
      this.lastWallStyle = effects.wallStyle;
      this.lastNightMode = night;
      if (this.wallTexture) this.wallTexture.dispose();
      this.wallTexture = this.buildWallTexture(effects.wallStyle, theme);
      this.wallMat.map = this.wallTexture;
      this.wallMat.color.set(theme.wallColor);
      this.pillarMat.color.set(theme.wallHighlight);

      if (effects.wallStyle === 'neon') {
        this.wallMat.roughness = 0.22;
        this.wallMat.metalness = 0.35;
        this.wallMat.emissive.set(theme.wallHighlight);
        this.wallMat.emissiveIntensity = night ? 0.55 : 0.25;
        this.pillarMat.emissive.set(theme.wallHighlight);
        this.pillarMat.emissiveIntensity = night ? 0.65 : 0.3;
      } else if (effects.wallStyle === 'crystal') {
        this.wallMat.roughness = 0.12;
        this.wallMat.metalness = 0.25;
        this.wallMat.emissive.set(theme.wallTop);
        this.wallMat.emissiveIntensity = 0.14;
        this.pillarMat.emissiveIntensity = 0.15;
      } else if (effects.wallStyle === 'hedge') {
        this.wallMat.roughness = 0.88;
        this.wallMat.metalness = 0.02;
        this.wallMat.emissiveIntensity = 0;
        this.pillarMat.emissiveIntensity = 0;
      } else {
        this.wallMat.roughness = 0.52;
        this.wallMat.metalness = 0.08;
        this.wallMat.emissiveIntensity = 0;
        this.pillarMat.emissiveIntensity = 0;
      }
      this.wallMat.needsUpdate = true;
      this.pillarMat.needsUpdate = true;
    }

    // Atmosphere & Night Mode lighting
    if (night) {
      const skyCol = 0x05091c;
      (this.scene.background as THREE.Color).setHex(skyCol);
      (this.scene.fog as THREE.FogExp2).color.setHex(skyCol);
      (this.scene.fog as THREE.FogExp2).density = 0.042;
      this.hemiLight.intensity = 0.22;
      this.keyLight.intensity = 0.32;
      this.rimLight.intensity = 0.18;
      this.miloLight.intensity = 5.2;
      this.cheeseLight.intensity = 2.6;
      this.miloGlowSphere.visible = true;
    } else {
      const skyCol = theme.isDark ? theme.wallMid : theme.wallTop;
      (this.scene.background as THREE.Color).set(skyCol);
      (this.scene.fog as THREE.FogExp2).color.set(skyCol);
      (this.scene.fog as THREE.FogExp2).density = 0.014;
      this.hemiLight.intensity = theme.isDark ? 0.65 : 0.95;
      this.keyLight.intensity = theme.isDark ? 1.25 : 1.75;
      this.rimLight.intensity = 0.55;
      this.miloLight.intensity = 0;
      this.cheeseLight.intensity = 1.1;
      this.miloGlowSphere.visible = false;
    }

    // Update thematic hat visibility
    for (const [hatKey, hatObj] of Object.entries(this.miloHatMap)) {
      hatObj.visible = effects.thematicHat && hatKey === theme.accessory;
    }
  }

  public renderFrame(state: RenderContextState, t: number, dt: number): HTMLCanvasElement {
    const { metrics: m, mouse, path, crumbs, hazards, effects } = state;

    if (this.lastGridRef !== state.grid) {
      this.lastGridRef = state.grid;
      this.rebuildMazeGeometry(state);
    }
    this.syncThemeAndMaterials(state);

    // 1. Milo 3D Position & Animation
    const miloX = ((mouse.x - m.ox) / m.cell) * CELL_3D;
    const miloZ = ((mouse.y - m.oy) / m.cell) * CELL_3D;
    const jump3D = (mouse.jump / Math.max(1, m.cell)) * CELL_3D;
    const bob3D = mouse.pose === 'walk' ? Math.abs(Math.sin(mouse.phase)) * 0.08 : 0;

    this.miloGroup.position.set(miloX, jump3D + bob3D, miloZ);
    this.miloBodyGroup.scale.set(mouse.squashX, mouse.squashY, mouse.squashX);

    // Smoothly turn Milo toward movement angle (2D atan2(dy, dx) -> 3D Y rotation)
    const desiredYaw = Math.PI / 2 - mouse.angle;
    let diffYaw = desiredYaw - this.miloHeading;
    while (diffYaw > Math.PI) diffYaw -= Math.PI * 2;
    while (diffYaw < -Math.PI) diffYaw += Math.PI * 2;
    this.miloHeading += diffYaw * clamp(dt * 12, 0, 1);
    this.miloBodyGroup.rotation.y = this.miloHeading;

    // Limbs animation
    if (mouse.pose === 'walk') {
      const s = Math.sin(mouse.phase);
      this.miloLeftFoot.position.z = 0.12 + s * 0.18;
      this.miloRightFoot.position.z = 0.12 - s * 0.18;
      this.miloLeftArm.rotation.x = -s * 0.65;
      this.miloRightArm.rotation.x = s * 0.65;
      this.miloHeadGroup.rotation.z = Math.sin(mouse.phase * 2) * 0.05;
    } else if (mouse.pose === 'cheer') {
      const w = Math.sin(t / 120) * 0.35;
      this.miloLeftArm.rotation.x = -2.4 + w;
      this.miloRightArm.rotation.x = -2.4 - w;
      this.miloLeftFoot.position.z = 0.12;
      this.miloRightFoot.position.z = 0.12;
      this.miloHeadGroup.rotation.z = Math.sin(t / 160) * 0.12;
    } else {
      this.miloLeftFoot.position.z = 0.12;
      this.miloRightFoot.position.z = 0.12;
      this.miloLeftArm.rotation.x = 0;
      this.miloRightArm.rotation.x = 0;
      this.miloHeadGroup.rotation.z = Math.sin(t / 400) * 0.04;
    }
    this.miloTail.rotation.y = Math.sin(t / 200) * 0.28;

    if (effects.nightMode) {
      this.miloLight.position.set(miloX, 1.85 + jump3D, miloZ);
      const pulse = 1 + 0.08 * Math.sin(t / 220);
      this.miloGlowSphere.scale.setScalar(pulse);
    }

    // Move Key Light shadow frustum with Milo so shadows stay sharp on 100x90
    this.keyLight.position.set(miloX + 14, 26, miloZ + 16);
    this.keyLight.target.position.set(miloX, 0, miloZ);
    this.keyLight.target.updateMatrixWorld();

    // 2. Cheese Animation
    this.cheeseGroup.rotation.y = t / 900;
    this.cheeseGroup.position.y = Math.sin(t / 350) * 0.08;
    this.cheeseHalo.scale.setScalar(1 + 0.12 * Math.sin(t / 260));

    // 3. Crumbs Instancing
    if (this.crumbsInstanced) {
      let cCount = 0;
      for (let i = 0; i < crumbs.length; i++) {
        const c = crumbs[i];
        if (!effects.collectibleCrumbs || c.collectedAt !== null) continue;
        const cx = (c.col + 0.5) * CELL_3D;
        const cz = (c.row + 0.5) * CELL_3D;
        const bob = 0.42 + Math.sin(t / 260 + i) * 0.1;
        _pos.set(cx, bob, cz);
        _euler.set(0, t / 500 + i, 0);
        _quat.setFromEuler(_euler);
        _scale.setScalar(c.type === 'star' ? 1.15 : 0.85);
        _mat4.compose(_pos, _quat, _scale);
        this.crumbsInstanced.setMatrixAt(cCount++, _mat4);
      }
      this.crumbsInstanced.count = cCount;
      this.crumbsInstanced.instanceMatrix.needsUpdate = true;
    }

    // 4. Visited Trail Instancing
    const activeSeg = Math.min(path.length - 1, mouse.seg);
    const trailStart = Math.max(0, activeSeg - 580);
    let trIdx = 0;
    for (let i = trailStart; i <= activeSeg; i++) {
      const [pr, pc] = path[i];
      _pos.set((pc + 0.5) * CELL_3D, 0.14, (pr + 0.5) * CELL_3D);
      _quat.identity();
      const s = effects.trailStyle === 'footprints' ? 0.55 : 0.85;
      _scale.set(s, 0.4, s);
      _mat4.compose(_pos, _quat, _scale);
      this.trailInstanced.setMatrixAt(trIdx, _mat4);
      if (effects.trailStyle === 'rainbow') {
        _color.setHSL((i * 0.04) % 1, 0.9, 0.62);
      } else {
        _color.set(state.theme.trail);
      }
      this.trailInstanced.setColorAt(trIdx, _color);
      trIdx++;
    }
    this.trailInstanced.count = trIdx;
    this.trailInstanced.instanceMatrix.needsUpdate = true;
    if (this.trailInstanced.instanceColor) this.trailInstanced.instanceColor.needsUpdate = true;

    // 5. Pooled Near-Camera 3D Hazards
    for (const slot of this.hazardPool) slot.group.visible = false;
    if (effects.dangerousHazards && hazards.length > 0) {
      let poolIdx = 0;
      const maxDist2 = 24 * 24;
      for (let i = 0; i < hazards.length && poolIdx < this.hazardPool.length; i++) {
        const h: HazardItem = hazards[i];
        const hx = (h.col + 0.5) * CELL_3D;
        const hz = (h.row + 0.5) * CELL_3D;
        const dx = hx - miloX;
        const dz = hz - miloZ;
        if (dx * dx + dz * dz > maxDist2) continue;

        const slot = this.hazardPool[poolIdx++];
        slot.group.visible = true;
        slot.group.position.set(hx, 0, hz);
        this.applyHazardType(slot, h.type, t, h.phase, h.angle);
      }
    }

    // 6. Ambient Particles follow Milo region
    this.particlesPoints.visible = effects.ambientParticles;
    if (effects.ambientParticles) {
      this.particlesPoints.position.set(miloX, 0, miloZ);
      this.particlesPoints.rotation.y = t / 12000;
    }

    // 7. Smooth 3D Camera Angles (chase, isometric, overhead)
    const walkStart = effects.showIntroCard ? 3600 : 800;
    const isCeleb = t >= m.arriveMs;
    const angle = effects.camera3DAngle;

    if (isCeleb) {
      const goal = path[path.length - 1];
      const gx = (goal[1] + 0.5) * CELL_3D;
      const gz = (goal[0] + 0.5) * CELL_3D;
      const orbit = (t - m.arriveMs) / 2200;
      _targetCamPos.set(gx + Math.sin(orbit) * 6.5, 4.4, gz + Math.cos(orbit) * 6.5);
      _targetLookAt.set(gx, 0.7, gz);
    } else if (t < walkStart) {
      _targetCamPos.set(miloX + 5.5, 6.2, miloZ + 7.5);
      _targetLookAt.set(miloX, 0.5, miloZ);
    } else if (angle === 'isometric') {
      _targetCamPos.set(miloX + 8.5, 11.5, miloZ + 8.5);
      _targetLookAt.set(miloX, 0.35, miloZ);
    } else if (angle === 'overhead') {
      _targetCamPos.set(miloX, 17.5, miloZ + 6.5);
      _targetLookAt.set(miloX, 0, miloZ);
    } else {
      // 'chase': behind & above Milo looking forward down the corridor
      const fx = Math.cos(mouse.angle);
      const fz = Math.sin(mouse.angle);
      _targetCamPos.set(miloX - fx * 5.2 - fz * 0.9, 5.6, miloZ - fz * 5.2 + fx * 0.9);
      _targetLookAt.set(miloX + fx * 2.8, 0.45, miloZ + fz * 2.8);
    }

    const dampK = dt > 0 ? 5.5 : 60;
    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, _targetCamPos.x, dampK, Math.max(dt, 0.016));
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, _targetCamPos.y, dampK, Math.max(dt, 0.016));
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, _targetCamPos.z, dampK, Math.max(dt, 0.016));

    this.camCurrentLook.x = THREE.MathUtils.damp(this.camCurrentLook.x, _targetLookAt.x, dampK * 1.2, Math.max(dt, 0.016));
    this.camCurrentLook.y = THREE.MathUtils.damp(this.camCurrentLook.y, _targetLookAt.y, dampK * 1.2, Math.max(dt, 0.016));
    this.camCurrentLook.z = THREE.MathUtils.damp(this.camCurrentLook.z, _targetLookAt.z, dampK * 1.2, Math.max(dt, 0.016));

    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camCurrentLook);

    this.renderer.render(this.scene, this.camera);
    return this.canvas;
  }

  private applyHazardType(
    slot: HazardSlot,
    type: HazardType,
    t: number,
    phase: number,
    angle: number
  ) {
    slot.catPaw.visible = type === 'cat_paw';
    slot.poison.visible = type === 'poison';
    slot.greenCheese.visible = type === 'green_cheese';
    slot.mousetrap.visible = type === 'mousetrap';
    slot.spikes.visible = type === 'spikes';
    slot.bomb.visible = type === 'bomb';

    if (type === 'cat_paw') {
      const swipe = Math.sin(t / 260 + phase);
      slot.catPaw.rotation.y = Math.PI / 2 - angle;
      slot.catPaw.rotation.x = swipe * 0.25;
      slot.catPaw.position.y = Math.max(0, swipe * 0.22);
    } else if (type === 'poison') {
      slot.poison.rotation.y = t / 900 + phase;
      slot.poison.position.y = Math.sin(t / 280 + phase) * 0.06;
    } else if (type === 'green_cheese') {
      slot.greenCheese.rotation.y = t / 1100 + phase;
      slot.greenCheese.position.y = Math.sin(t / 300 + phase) * 0.05;
    } else if (type === 'mousetrap') {
      slot.mousetrap.rotation.y = Math.PI / 2 - angle;
    } else if (type === 'spikes') {
      const pop = 0.7 + 0.35 * Math.abs(Math.sin(t / 350 + phase));
      slot.spikes.scale.y = pop;
    } else if (type === 'bomb') {
      const pulse = 0.8 + 0.5 * Math.abs(Math.sin(t / 90 + phase));
      slot.spark.scale.setScalar(pulse);
    }
  }

  public dispose() {
    this.envRT.dispose();
    this.floorTexture?.dispose();
    this.wallTexture?.dispose();
    this.shadowTex.dispose();
    this.renderer.dispose();
  }
}

let shared3DEngine: Maze3DEngine | null = null;

export function renderMaze3DTo2DCanvas(
  ctx: CanvasRenderingContext2D,
  state: RenderContextState,
  t: number,
  dt: number
) {
  if (typeof document === 'undefined') return;
  if (!shared3DEngine) {
    shared3DEngine = new Maze3DEngine();
  }
  const glCanvas = shared3DEngine.renderFrame(state, t, dt);
  ctx.drawImage(glCanvas, 0, 0, CANVAS_W, CANVAS_H);
}

export function disposeMaze3DEngine() {
  if (shared3DEngine) {
    shared3DEngine.dispose();
    shared3DEngine = null;
  }
}
