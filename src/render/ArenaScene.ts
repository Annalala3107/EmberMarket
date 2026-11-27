import * as THREE from 'three';
import {
  ARENA_RADIUS,
  CAMPFIRE_COLLISION_RADIUS,
  CAMPFIRE_DELIVERY_RADIUS,
} from '../core/constants.ts';
import type { EnemyEntity, EnemyKind, GameWorldState, Vec2 } from '../core/types.ts';
import { countUpgrade } from '../core/upgrades.ts';
import { getLightRadiusForFire, isEmberFrenzy } from '../core/world.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';
import {
  createCampfireFrames,
  createDeadTreeSprite,
  createEliteSprite,
  createGroundTexture,
  createGruntSprite,
  createLanternPostSprite,
  createNpcSprite,
  createPlayerSprite,
  createSoulWoodSprite,
  createThiefSprite,
} from './spriteGenerator.ts';

export interface ScreenProjection {
  x: number;
  y: number;
  inViewport: boolean;
}

/**
 * Helper that builds a flat 2D Cutout / Pixel-Art Standee Plane that casts 3D PointLight shadows.
 */
function createBillboardStandee(
  texture: THREE.CanvasTexture,
  width: number,
  height: number,
  unlit = false,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height);
  // Shift pivot to bottom center (y = 0 at feet!) so standees stand cleanly on the 3D ground
  geo.translate(0, height / 2, 0);

  const mat = unlit
    ? new THREE.MeshBasicMaterial({
        map: texture,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshStandardMaterial({
        map: texture,
        alphaTest: 0.5,
        side: THREE.DoubleSide,
        roughness: 0.88,
        metalness: 0.04,
      });

  const mesh = new THREE.Mesh(geo, mat);
  if (!unlit) {
    mesh.castShadow = true;
    mesh.customDistanceMaterial = new THREE.MeshDistanceMaterial({
      map: texture,
      alphaTest: 0.5,
    });
  }
  return mesh;
}

/**
 * True 2.5D Renderer (Cult of the Lamb / Don't Starve style):
 * - 3D Circular Stone Floor + Dynamic 3D PointLight + 3D Cast Shadows + FogExp2
 * - ALL Characters, Enemies, NPC, Campfire, Soul Wood & Perimeter Props are flat 2D Pixel-Art
 *   Billboard Standees (`NearestFilter`) facing the tilted camera!
 */
export class ArenaScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly fireLight: THREE.PointLight;

  // Textures
  private readonly groundTexture: THREE.CanvasTexture;
  private readonly playerTex: THREE.CanvasTexture;
  private readonly playerFlashTex: THREE.CanvasTexture;
  private readonly enemyTexMap: Record<EnemyKind, THREE.CanvasTexture>;
  private readonly enemyFlashTexMap: Record<EnemyKind, THREE.CanvasTexture>;
  private readonly npcTex: THREE.CanvasTexture;
  private readonly woodTex: THREE.CanvasTexture;
  private readonly fireFrames: THREE.CanvasTexture[];
  private readonly treeTex: THREE.CanvasTexture;
  private readonly postTex: THREE.CanvasTexture;

  // 2.5D Standees & Props
  private readonly perimeterBillboards: THREE.Mesh[] = [];
  private readonly playerRoot: THREE.Group;
  private readonly playerStandee: THREE.Mesh;
  private readonly playerAimRing: THREE.Group;
  private readonly carryStackGroup: THREE.Group;
  private readonly orbitGroup: THREE.Group;

  private readonly fireStandee: THREE.Mesh;
  private readonly lightRadiusRing: THREE.Mesh;
  private readonly deliveryRing: THREE.Mesh;

  private readonly enemyGroups = new Map<number, { root: THREE.Group; standee: THREE.Mesh; kind: EnemyKind }>();
  private readonly woodStandees = new Map<number, THREE.Mesh>();
  private readonly slashMeshes = new Map<number, THREE.Mesh>();
  private readonly shockwaveMeshes = new Map<number, THREE.Mesh>();
  private readonly trailStandees = new Map<number, THREE.Mesh>();

  private npcGroup: THREE.Group | null = null;
  private npcStandee: THREE.Mesh | null = null;
  private npcLight: THREE.PointLight | null = null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  // Slightly tighter 38° FOV at ~42° angle gives authentic diorama / 2.5D paper-stage look!
  private readonly cameraOffset = new THREE.Vector3(0, 14.5, 16.0);
  private readonly cameraTarget = new THREE.Vector3(0, 0, 0);
  private currentNightTheme = -1;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const preset = getAtmosphereForNight(1);
    this.scene.background = new THREE.Color(preset.fogColor);
    this.scene.fog = new THREE.FogExp2(preset.fogColor, 0.025);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 120);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.ambientLight = new THREE.AmbientLight(preset.ambientColor, 0.95);
    this.scene.add(this.ambientLight);

    const moonLight = new THREE.DirectionalLight(0x9ec5ff, 0.38);
    moonLight.position.set(-6, 16, 10);
    this.scene.add(moonLight);

    this.fireLight = new THREE.PointLight(0xff8c38, 52, 30, 1.35);
    this.fireLight.position.set(0, 2.3, 0);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(1024, 1024);
    this.fireLight.shadow.bias = -0.002;
    this.scene.add(this.fireLight);

    // Initialize 2D Pixel Art Textures (`NearestFilter`)
    this.groundTexture = createGroundTexture();
    this.playerTex = createPlayerSprite(false);
    this.playerFlashTex = createPlayerSprite(true);
    this.enemyTexMap = {
      grunt: createGruntSprite(false),
      thief: createThiefSprite(false),
      elite: createEliteSprite(false),
    };
    this.enemyFlashTexMap = {
      grunt: createGruntSprite(true),
      thief: createThiefSprite(true),
      elite: createEliteSprite(true),
    };
    this.npcTex = createNpcSprite();
    this.woodTex = createSoulWoodSprite();
    this.fireFrames = createCampfireFrames();
    this.treeTex = createDeadTreeSprite();
    this.postTex = createLanternPostSprite();

    // 3D Arena Floor (receives 3D shadows from 2D pixel sprites!)
    const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS, 64);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMesh = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({
        map: this.groundTexture,
        color: 0xb8cce0,
        roughness: 0.95,
        metalness: 0.02,
      }),
    );
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    // Arena Border Ring
    const borderGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.2, ARENA_RADIUS + 0.22, 64);
    borderGeo.rotateX(-Math.PI / 2);
    const borderMesh = new THREE.Mesh(
      borderGeo,
      new THREE.MeshBasicMaterial({ color: 0x3b5275, side: THREE.DoubleSide }),
    );
    borderMesh.position.y = 0.02;
    this.scene.add(borderMesh);

    this.build2DPerimeterCutouts();

    // Dynamic Orange Light Radius Ring on Floor
    const lightRingGeo = new THREE.RingGeometry(0.97, 1.0, 64);
    lightRingGeo.rotateX(-Math.PI / 2);
    this.lightRadiusRing = new THREE.Mesh(
      lightRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
      }),
    );
    this.lightRadiusRing.position.y = 0.025;
    this.scene.add(this.lightRadiusRing);

    // Campfire Delivery Ring on Floor
    const delivGeo = new THREE.RingGeometry(
      CAMPFIRE_DELIVERY_RADIUS - 0.08,
      CAMPFIRE_DELIVERY_RADIUS,
      48,
    );
    delivGeo.rotateX(-Math.PI / 2);
    this.deliveryRing = new THREE.Mesh(
      delivGeo,
      new THREE.MeshBasicMaterial({
        color: 0xfdba74,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      }),
    );
    this.deliveryRing.position.y = 0.025;
    this.scene.add(this.deliveryRing);

    // 🟠 Central 2.5D Campfire Billboard Standee + flat stone ring
    const stoneBase = new THREE.Mesh(
      new THREE.CylinderGeometry(CAMPFIRE_COLLISION_RADIUS * 0.85, CAMPFIRE_COLLISION_RADIUS, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0x2c3342, roughness: 0.98 }),
    );
    stoneBase.position.y = 0.07;
    stoneBase.receiveShadow = true;
    this.scene.add(stoneBase);

    this.fireStandee = createBillboardStandee(this.fireFrames[0], 2.15, 2.15, true);
    this.fireStandee.position.set(0, 0.08, 0);
    this.scene.add(this.fireStandee);

    // 🔵 Player 2.5D Standee (Flat 2D Blue Pixel Sprite + Ground Aim Indicator)
    this.playerRoot = new THREE.Group();
    this.playerStandee = createBillboardStandee(this.playerTex, 1.75, 1.75, false);
    this.playerRoot.add(this.playerStandee);

    // Subtle ground shadow/foot disc + flat aim arrow on ground (keeps aim readable in 2.5D!)
    this.playerAimRing = new THREE.Group();
    const footRingGeo = new THREE.RingGeometry(0.45, 0.56, 24);
    footRingGeo.rotateX(-Math.PI / 2);
    const footRing = new THREE.Mesh(
      footRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0x3b82f6,
        transparent: true,
        opacity: 0.55,
        side: THREE.DoubleSide,
      }),
    );
    footRing.position.y = 0.03;
    this.playerAimRing.add(footRing);

    const arrowGeo = new THREE.CircleGeometry(0.24, 3);
    arrowGeo.rotateX(-Math.PI / 2);
    const arrow = new THREE.Mesh(
      arrowGeo,
      new THREE.MeshBasicMaterial({ color: 0x93c5fd, side: THREE.DoubleSide }),
    );
    arrow.position.set(0.95, 0.04, 0);
    this.playerAimRing.add(arrow);
    this.playerRoot.add(this.playerAimRing);

    // Carried Soul Wood 2D Icons floating neatly behind/above player
    this.carryStackGroup = new THREE.Group();
    this.playerRoot.add(this.carryStackGroup);
    this.scene.add(this.playerRoot);

    // Orbiting 2D Fire Sprites (u_1_3)
    this.orbitGroup = new THREE.Group();
    const orb1 = createBillboardStandee(this.woodTex, 0.75, 0.75, true);
    orb1.position.set(2.15, 0.35, 0);
    const orb2 = createBillboardStandee(this.woodTex, 0.75, 0.75, true);
    orb2.position.set(-2.15, 0.35, 0);
    this.orbitGroup.add(orb1, orb2);
    this.orbitGroup.visible = false;
    this.scene.add(this.orbitGroup);
  }

  private build2DPerimeterCutouts(): void {
    const count = 16;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = ARENA_RADIUS + 0.85 + (i % 2) * 0.55;
      const isPost = i % 4 === 0;
      const standee = createBillboardStandee(
        isPost ? this.postTex : this.treeTex,
        isPost ? 1.8 : 2.6,
        isPost ? 2.7 : 2.9,
        false,
      );
      standee.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
      this.perimeterBillboards.push(standee);
      this.scene.add(standee);
    }
  }

  /** Aligns a 2D Standee Mesh as a paper-cutout billboard facing the camera. */
  private alignBillboard(
    mesh: THREE.Object3D,
    flipX: 1 | -1 = 1,
    wobbleZ = 0,
    scaleY = 1,
  ): void {
    mesh.quaternion.copy(this.camera.quaternion);
    if (wobbleZ !== 0) {
      mesh.rotateZ(wobbleZ);
    }
    mesh.scale.set(flipX, scaleY, 1);
  }

  public computeAimAngleFromMouse(
    clientX: number,
    clientY: number,
    playerPos: Vec2,
  ): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;

    const ndcX = ((clientX - rect.left) / rect.width) * 2 - 1;
    const ndcY = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);

    const hit = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.groundPlane, hit)) {
      return Math.atan2(hit.z - playerPos.z, hit.x - playerPos.x);
    }
    return null;
  }

  public getNpcScreenCoords(world: GameWorldState): ScreenProjection | null {
    if (!world.activeNpc) return null;
    const v = new THREE.Vector3(world.activeNpc.pos.x, 2.35, world.activeNpc.pos.z);
    v.project(this.camera);

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const rawX = (v.x * 0.5 + 0.5) * width;
    const rawY = (-v.y * 0.5 + 0.5) * height;
    const inViewport =
      v.z < 1 && rawX >= 40 && rawX <= width - 40 && rawY >= 40 && rawY <= height - 40;

    return {
      x: Math.max(60, Math.min(width - 60, rawX)),
      y: Math.max(60, Math.min(height - 60, rawY)),
      inViewport,
    };
  }

  public update(world: GameWorldState, dt: number): void {
    const t = world.elapsedTime;

    if (world.runState.currentNight !== this.currentNightTheme) {
      this.currentNightTheme = world.runState.currentNight;
      const preset = getAtmosphereForNight(world.runState.currentNight);
      this.scene.background = new THREE.Color(preset.fogColor);
      (this.scene.fog as THREE.FogExp2).color.setHex(preset.fogColor);
      this.ambientLight.color.setHex(preset.ambientColor);
    }

    // Smooth Camera Follow + Screen Shake first so all billboards orient cleanly to camera!
    const targetX = world.player.pos.x * 0.42;
    const targetZ = world.player.pos.z * 0.42;
    const lerp = 1 - Math.exp(-8 * dt);
    this.cameraTarget.x += (targetX - this.cameraTarget.x) * lerp;
    this.cameraTarget.z += (targetZ - this.cameraTarget.z) * lerp;

    const shakeX = world.screenShake > 0 ? Math.sin(t * 57) * world.screenShake * 0.6 : 0;
    const shakeZ = world.screenShake > 0 ? Math.cos(t * 63) * world.screenShake * 0.6 : 0;

    this.camera.position.set(
      this.cameraTarget.x + this.cameraOffset.x + shakeX,
      this.cameraOffset.y,
      this.cameraTarget.z + this.cameraOffset.z + shakeZ,
    );
    this.camera.lookAt(this.cameraTarget.x + shakeX, 0, this.cameraTarget.z + shakeZ);

    // Keep perimeter 2D cutout props facing camera
    for (const prop of this.perimeterBillboards) {
      this.alignBillboard(prop, 1, 0, 1);
    }

    // 1. Update 2.5D Orange Campfire Billboard & Light Radius
    const fireRatio = Math.max(0.08, world.runState.fireLevel / 100);
    const lightR = getLightRadiusForFire(world.runState.fireLevel);
    this.lightRadiusRing.scale.set(lightR, 1, lightR);

    const frameIdx = Math.floor(t * 9) % this.fireFrames.length;
    (this.fireStandee.material as THREE.MeshBasicMaterial).map = this.fireFrames[frameIdx];
    const fireScale = 0.45 + 0.65 * fireRatio;
    this.alignBillboard(this.fireStandee, 1, 0, fireScale);
    this.fireStandee.scale.x = fireScale;

    const flicker = Math.sin(t * 14) * 1.8 + Math.cos(t * 21) * 1.1;
    this.fireLight.intensity = 50 * fireRatio + flicker;
    this.fireLight.distance = lightR * 2.0;

    (this.deliveryRing.material as THREE.MeshBasicMaterial).opacity =
      world.carryingWoodCount > 0 ? 0.58 + Math.sin(t * 8) * 0.2 : 0.16;

    // 2. Update 🔵 Blue Player 2D Billboard Standee (Paper-cutout walk wobble & flip!)
    const frenzy = isEmberFrenzy(world.runState.fireLevel);
    const walkBob =
      world.player.isMoving && world.player.dashTimer <= 0
        ? Math.abs(Math.sin(t * 16)) * 0.12
        : 0;
    const walkWobble =
      world.player.isMoving && world.player.dashTimer <= 0 ? Math.sin(t * 16) * 0.09 : 0;

    this.playerRoot.position.set(world.player.pos.x, 0, world.player.pos.z);
    this.playerStandee.position.y = walkBob;
    this.alignBillboard(
      this.playerStandee,
      world.player.facingX,
      walkWobble,
      world.player.dashTimer > 0 ? 0.85 : 1.0,
    );

    const pMat = this.playerStandee.material as THREE.MeshStandardMaterial;
    const blinkWhite = world.iframeTimer > 0 && Math.floor(t * 20) % 2 === 0;
    pMat.map = blinkWhite ? this.playerFlashTex : this.playerTex;
    if (frenzy && !blinkWhite) {
      pMat.emissive.setHex(0xf97316);
      pMat.emissiveIntensity = 0.45 + Math.sin(t * 14) * 0.2;
    } else {
      pMat.emissive.setHex(0x1e3a8a);
      pMat.emissiveIntensity = 0.22;
    }

    this.playerAimRing.rotation.y = -world.aimAngle;

    // Carried Soul Wood 2D Pixel Icons floating above/beside player
    const shownWood = Math.min(5, world.carryingWoodCount);
    while (this.carryStackGroup.children.length < shownWood) {
      const icon = createBillboardStandee(this.woodTex, 0.55, 0.55, true);
      this.carryStackGroup.add(icon);
    }
    while (this.carryStackGroup.children.length > shownWood) {
      const last = this.carryStackGroup.children[this.carryStackGroup.children.length - 1];
      this.carryStackGroup.remove(last);
    }
    for (let i = 0; i < this.carryStackGroup.children.length; i++) {
      const icon = this.carryStackGroup.children[i];
      icon.position.set(-world.player.facingX * 0.55, 0.55 + i * 0.28, 0);
      this.alignBillboard(icon, 1, 0, 1);
    }

    // Orbiting 2D Fire Sprites (u_1_3)
    const hasOrbit = countUpgrade(world.runState.ownedUpgrades, 'u_1_3') > 0;
    this.orbitGroup.visible = hasOrbit;
    if (hasOrbit) {
      this.orbitGroup.position.set(world.player.pos.x, 0, world.player.pos.z);
      this.orbitGroup.rotation.y = -world.orbitAngle;
      for (const child of this.orbitGroup.children) {
        child.quaternion.copy(this.camera.quaternion);
      }
    }

    // 3. Sync 🔴 Red Enemy 2D Standees
    this.syncEnemies(world, t);

    // 4. Sync 🟠 Soul Wood 2D Standees
    this.syncWoods(world, t);

    // 5. Sync 🟡 Yellow NPC 2D Standee + Yellow Truce Ring
    this.syncNpc(world, t);

    // 6. Sync 2.5D Ground Slash Arcs & Shockwaves
    this.syncEffects(world, t);

    this.renderer.render(this.scene, this.camera);
  }

  private createEnemyStandee(enemy: EnemyEntity) {
    const root = new THREE.Group();
    const size = enemy.kind === 'elite' ? 2.45 : enemy.kind === 'thief' ? 1.25 : 1.55;
    const standee = createBillboardStandee(this.enemyTexMap[enemy.kind], size, size, false);
    root.add(standee);

    // Subtle red ground marker disc so 2D sprites feel anchored to 3D floor
    const discGeo = new THREE.CircleGeometry(enemy.radius * 0.85, 16);
    discGeo.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(
      discGeo,
      new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
      }),
    );
    disc.position.y = 0.02;
    root.add(disc);

    return { root, standee, kind: enemy.kind };
  }

  private syncEnemies(world: GameWorldState, t: number): void {
    const activeIds = new Set<number>();
    for (const enemy of world.enemies) {
      activeIds.add(enemy.id);
      let entry = this.enemyGroups.get(enemy.id);
      if (!entry) {
        entry = this.createEnemyStandee(enemy);
        this.enemyGroups.set(enemy.id, entry);
        this.scene.add(entry.root);
      }

      const target = enemy.kind === 'thief' ? { x: 0, z: 0 } : world.player.pos;
      const flip: 1 | -1 = target.x >= enemy.pos.x ? 1 : -1;
      const hop = Math.abs(Math.sin(t * 11 + enemy.id)) * 0.1;
      const wobble = Math.sin(t * 11 + enemy.id) * 0.08;

      entry.root.position.set(enemy.pos.x, 0, enemy.pos.z);
      entry.standee.position.y = hop;
      this.alignBillboard(entry.standee, flip, wobble, 1);

      const mat = entry.standee.material as THREE.MeshStandardMaterial;
      if (enemy.hitFlashTimer > 0) {
        mat.map = this.enemyFlashTexMap[entry.kind];
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.9;
      } else {
        mat.map = this.enemyTexMap[entry.kind];
        mat.emissive.setHex(0x7f1d1d);
        mat.emissiveIntensity = 0.28;
      }
    }

    for (const [id, entry] of this.enemyGroups.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(entry.root);
        this.enemyGroups.delete(id);
      }
    }
  }

  private syncWoods(world: GameWorldState, t: number): void {
    const activeIds = new Set<number>();
    for (const wood of world.woods) {
      activeIds.add(wood.id);
      let standee = this.woodStandees.get(wood.id);
      if (!standee) {
        standee = createBillboardStandee(this.woodTex, 0.72, 0.72, true);
        this.woodStandees.set(wood.id, standee);
        this.scene.add(standee);
      }
      standee.position.set(wood.pos.x, 0.12 + Math.sin(t * 5 + wood.id) * 0.08, wood.pos.z);
      this.alignBillboard(standee, 1, 0, 1);
    }

    for (const [id, standee] of this.woodStandees.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(standee);
        this.woodStandees.delete(id);
      }
    }
  }

  private syncNpc(world: GameWorldState, t: number): void {
    if (!world.activeNpc) {
      if (this.npcGroup) {
        this.scene.remove(this.npcGroup);
        this.npcGroup = null;
        this.npcStandee = null;
      }
      if (this.npcLight) {
        this.scene.remove(this.npcLight);
        this.npcLight = null;
      }
      return;
    }

    if (!this.npcGroup) {
      const group = new THREE.Group();
      this.npcStandee = createBillboardStandee(this.npcTex, 1.95, 2.15, false);
      const npcMat = this.npcStandee.material as THREE.MeshStandardMaterial;
      npcMat.emissive.setHex(0xa16207);
      npcMat.emissiveIntensity = 0.35;
      group.add(this.npcStandee);

      const r = world.activeNpc.truceRadius;
      const ringGeo = new THREE.RingGeometry(r - 0.14, r, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.88,
          side: THREE.DoubleSide,
        }),
      );
      ringMesh.position.y = 0.03;
      group.add(ringMesh);

      const discGeo = new THREE.CircleGeometry(r, 64);
      discGeo.rotateX(-Math.PI / 2);
      const discMesh = new THREE.Mesh(
        discGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
        }),
      );
      discMesh.position.y = 0.02;
      discMesh.name = 'truceDisc';
      group.add(discMesh);

      this.npcGroup = group;
      this.scene.add(group);

      this.npcLight = new THREE.PointLight(0xfde047, 15, 8, 1.5);
      this.scene.add(this.npcLight);
    }

    this.npcGroup.position.set(world.activeNpc.pos.x, 0, world.activeNpc.pos.z);
    if (this.npcStandee) {
      const flip: 1 | -1 = world.player.pos.x >= world.activeNpc.pos.x ? 1 : -1;
      this.alignBillboard(this.npcStandee, flip, Math.sin(t * 4) * 0.03, 1);
    }
    if (this.npcLight) {
      this.npcLight.position.set(world.activeNpc.pos.x, 2.2, world.activeNpc.pos.z);
    }

    const disc = this.npcGroup.getObjectByName('truceDisc') as THREE.Mesh | undefined;
    if (disc) {
      (disc.material as THREE.MeshBasicMaterial).opacity = world.activeNpc.playerInside
        ? 0.26 + Math.sin(t * 8) * 0.06
        : 0.12;
    }
  }

  private syncEffects(world: GameWorldState, t: number): void {
    // 1. Flat 2.5D Fan Slash Arcs
    const slashIds = new Set<number>();
    for (const s of world.slashes) {
      slashIds.add(s.id);
      let mesh = this.slashMeshes.get(s.id);
      if (!mesh) {
        const geo = new THREE.RingGeometry(0.55, s.range, 24, 1, -s.arcAngle / 2, s.arcAngle);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: s.isFrenzy ? 0xf97316 : 0x60a5fa,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
        this.slashMeshes.set(s.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(world.player.pos.x, 0.08, world.player.pos.z);
      mesh.rotation.y = -s.angle;
      (mesh.material as THREE.MeshBasicMaterial).opacity = (s.timer / s.maxTimer) * 0.78;
    }
    for (const [id, mesh] of this.slashMeshes.entries()) {
      if (!slashIds.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.slashMeshes.delete(id);
      }
    }

    // 2. Shockwaves
    const waveIds = new Set<number>();
    for (const w of world.shockwaves) {
      waveIds.add(w.id);
      let mesh = this.shockwaveMeshes.get(w.id);
      if (!mesh) {
        const geo = new THREE.RingGeometry(0.82, 1.0, 48);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: w.color === 'gold' ? 0xfacc15 : 0xfb923c,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(w.pos.x, 0.05, w.pos.z);
        this.shockwaveMeshes.set(w.id, mesh);
        this.scene.add(mesh);
      }
      const progress = 1 - w.timer / w.maxTimer;
      const curR = Math.max(0.5, progress * w.maxRadius);
      mesh.scale.set(curR, 1, curR);
      (mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.9;
    }
    for (const [id, mesh] of this.shockwaveMeshes.entries()) {
      if (!waveIds.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.shockwaveMeshes.delete(id);
      }
    }

    // 3. Dash Fire 2D Standees (u_0_2)
    const trailIds = new Set<number>();
    for (const node of world.dashTrailNodes) {
      trailIds.add(node.id);
      let standee = this.trailStandees.get(node.id);
      if (!standee) {
        standee = createBillboardStandee(this.fireFrames[0], 0.95, 0.95, true);
        standee.position.set(node.pos.x, 0.02, node.pos.z);
        this.trailStandees.set(node.id, standee);
        this.scene.add(standee);
      }
      const s = Math.min(1, node.timer / 0.6) * (0.85 + Math.sin(t * 16 + node.id) * 0.15);
      this.alignBillboard(standee, 1, 0, s);
      standee.scale.x = s;
    }
    for (const [id, standee] of this.trailStandees.entries()) {
      if (!trailIds.has(id)) {
        this.scene.remove(standee);
        standee.geometry.dispose();
        this.trailStandees.delete(id);
      }
    }
  }

  public resize(width: number, height: number): void {
    const safeWidth = Math.max(1, width);
    const safeHeight = Math.max(1, height);
    this.camera.aspect = safeWidth / safeHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(safeWidth, safeHeight);
  }

  public dispose(): void {
    this.groundTexture.dispose();
    this.playerTex.dispose();
    this.playerFlashTex.dispose();
    this.npcTex.dispose();
    this.woodTex.dispose();
    this.treeTex.dispose();
    this.postTex.dispose();
    for (const f of this.fireFrames) f.dispose();
    for (const k of Object.keys(this.enemyTexMap) as EnemyKind[]) {
      this.enemyTexMap[k].dispose();
      this.enemyFlashTexMap[k].dispose();
    }
    this.renderer.dispose();
  }
}
