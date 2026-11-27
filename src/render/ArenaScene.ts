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
  createAshNpcSprite,
  createCampfireFrames,
  createDeadTreeSprite,
  createEliteSprite,
  createGroundTexture,
  createGruntSprite,
  createLanternPostSprite,
  createPlayerSprite,
  createProjectileSprite,
  createRangedSprite,
  createShadowNpcSprite,
  createSoloNpcSprite,
  createSoulWoodSprite,
  createThiefSprite,
} from './spriteGenerator.ts';

export interface ScreenProjection {
  x: number;
  y: number;
  inViewport: boolean;
  edgeAngle: number;
}

function createBillboardStandee(
  texture: THREE.CanvasTexture,
  width: number,
  height: number,
  unlit = false,
): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(width, height);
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
 * True 2.5D Renderer:
 * - 3D Circular Stone Floor + Dynamic PointLight + 3D Pixel Silhouette Shadows + FogExp2
 * - Red Ash Rain particles (Nights 3-5) & Purple Eclipse tint (Nights 7+)
 * - 2D Pixel Billboard Standees for Player, Grunts, Thieves, Ranged Cultists, Elites, NPCs & Campfire
 */
export class ArenaScene {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly fireLight: THREE.PointLight;

  private readonly groundTexture: THREE.CanvasTexture;
  private readonly groundMat: THREE.MeshStandardMaterial;
  private readonly playerTex: THREE.CanvasTexture;
  private readonly playerFlashTex: THREE.CanvasTexture;
  private readonly enemyTexMap: Record<EnemyKind, THREE.CanvasTexture>;
  private readonly enemyFlashTexMap: Record<EnemyKind, THREE.CanvasTexture>;
  private readonly npcTexMap: Record<'solo' | 'npc_ash' | 'npc_shadow', THREE.CanvasTexture>;
  private readonly projTex: THREE.CanvasTexture;
  private readonly woodTex: THREE.CanvasTexture;
  private readonly fireFrames: THREE.CanvasTexture[];
  private readonly treeTex: THREE.CanvasTexture;
  private readonly postTex: THREE.CanvasTexture;

  private readonly perimeterBillboards: THREE.Mesh[] = [];
  private readonly playerRoot: THREE.Group;
  private readonly playerStandee: THREE.Mesh;
  private readonly playerAimRing: THREE.Group;
  private readonly carryStackGroup: THREE.Group;
  private readonly orbitGroup: THREE.Group;

  private readonly fireStandee: THREE.Mesh;
  private readonly lightRadiusRing: THREE.Mesh;
  private readonly deliveryRing: THREE.Mesh;

  // Red Ash Rain Particle System (Nights 3-5)
  private readonly ashParticles: THREE.Points;
  private readonly ashPositions: Float32Array;
  private readonly ashCount = 160;

  private readonly enemyGroups = new Map<
    number,
    { root: THREE.Group; standee: THREE.Mesh; kind: EnemyKind }
  >();
  private readonly projectileStandees = new Map<number, THREE.Mesh>();
  private readonly woodStandees = new Map<number, THREE.Mesh>();
  private readonly slashMeshes = new Map<number, THREE.Mesh>();
  private readonly shockwaveMeshes = new Map<number, THREE.Mesh>();
  private readonly trailStandees = new Map<number, THREE.Mesh>();
  private readonly shadowZoneMeshes = new Map<number, THREE.Mesh>();

  private npcGroup: THREE.Group | null = null;
  private npcStandee: THREE.Mesh | null = null;
  private npcLight: THREE.PointLight | null = null;
  private currentNpcKind: string | null = null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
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
    this.scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity * 0.65);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(38, aspect, 0.1, 120);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.ambientLight = new THREE.AmbientLight(preset.ambientColor, 0.95);
    this.scene.add(this.ambientLight);

    const moonLight = new THREE.DirectionalLight(0x9ec5ff, 0.36);
    moonLight.position.set(-6, 16, 10);
    this.scene.add(moonLight);

    this.fireLight = new THREE.PointLight(preset.fireLightColor, 52, 30, 1.35);
    this.fireLight.position.set(0, 2.3, 0);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(1024, 1024);
    this.fireLight.shadow.bias = -0.002;
    this.scene.add(this.fireLight);

    // 2D Pixel Art Textures
    this.groundTexture = createGroundTexture();
    this.playerTex = createPlayerSprite(false);
    this.playerFlashTex = createPlayerSprite(true);
    this.enemyTexMap = {
      grunt: createGruntSprite(false),
      thief: createThiefSprite(false),
      ranged: createRangedSprite(false),
      elite: createEliteSprite(false),
    };
    this.enemyFlashTexMap = {
      grunt: createGruntSprite(true),
      thief: createThiefSprite(true),
      ranged: createRangedSprite(true),
      elite: createEliteSprite(true),
    };
    this.npcTexMap = {
      solo: createSoloNpcSprite(),
      npc_ash: createAshNpcSprite(),
      npc_shadow: createShadowNpcSprite(),
    };
    this.projTex = createProjectileSprite();
    this.woodTex = createSoulWoodSprite();
    this.fireFrames = createCampfireFrames();
    this.treeTex = createDeadTreeSprite();
    this.postTex = createLanternPostSprite();

    // Ground Floor
    const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS, 64);
    groundGeo.rotateX(-Math.PI / 2);
    this.groundMat = new THREE.MeshStandardMaterial({
      map: this.groundTexture,
      color: preset.groundTint,
      roughness: 0.95,
      metalness: 0.02,
    });
    const groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    const borderGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.2, ARENA_RADIUS + 0.22, 64);
    borderGeo.rotateX(-Math.PI / 2);
    const borderMesh = new THREE.Mesh(
      borderGeo,
      new THREE.MeshBasicMaterial({ color: 0x3b5275, side: THREE.DoubleSide }),
    );
    borderMesh.position.y = 0.02;
    this.scene.add(borderMesh);

    this.build2DPerimeterCutouts();

    // Dynamic Light Radius & Delivery Ring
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

    // Central Campfire
    const stoneBase = new THREE.Mesh(
      new THREE.CylinderGeometry(
        CAMPFIRE_COLLISION_RADIUS * 0.85,
        CAMPFIRE_COLLISION_RADIUS,
        0.14,
        12,
      ),
      new THREE.MeshStandardMaterial({ color: 0x2c3342, roughness: 0.98 }),
    );
    stoneBase.position.y = 0.07;
    stoneBase.receiveShadow = true;
    this.scene.add(stoneBase);

    this.fireStandee = createBillboardStandee(this.fireFrames[0], 2.15, 2.15, true);
    this.fireStandee.position.set(0, 0.08, 0);
    this.scene.add(this.fireStandee);

    // Player Standee
    this.playerRoot = new THREE.Group();
    this.playerStandee = createBillboardStandee(this.playerTex, 1.75, 1.75, false);
    this.playerRoot.add(this.playerStandee);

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

    this.carryStackGroup = new THREE.Group();
    this.playerRoot.add(this.carryStackGroup);
    this.scene.add(this.playerRoot);

    this.orbitGroup = new THREE.Group();
    const orb1 = createBillboardStandee(this.woodTex, 0.75, 0.75, true);
    orb1.position.set(2.15, 0.35, 0);
    const orb2 = createBillboardStandee(this.woodTex, 0.75, 0.75, true);
    orb2.position.set(-2.15, 0.35, 0);
    this.orbitGroup.add(orb1, orb2);
    this.orbitGroup.visible = false;
    this.scene.add(this.orbitGroup);

    // Ash Rain Particles (visible in Nights 3+)
    this.ashPositions = new Float32Array(this.ashCount * 3);
    for (let i = 0; i < this.ashCount; i++) {
      this.ashPositions[i * 3] = ((i * 73) % 32) - 16;
      this.ashPositions[i * 3 + 1] = ((i * 29) % 10) + 0.5;
      this.ashPositions[i * 3 + 2] = ((i * 53) % 32) - 16;
    }
    const ashGeo = new THREE.BufferGeometry();
    ashGeo.setAttribute('position', new THREE.BufferAttribute(this.ashPositions, 3));
    this.ashParticles = new THREE.Points(
      ashGeo,
      new THREE.PointsMaterial({
        color: 0xfb7185,
        size: 0.16,
        transparent: true,
        opacity: 0.78,
      }),
    );
    this.ashParticles.visible = false;
    this.scene.add(this.ashParticles);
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

  public projectWorldToScreen(pos: Vec2, heightY = 2.2): ScreenProjection {
    const v = new THREE.Vector3(pos.x, heightY, pos.z);
    v.project(this.camera);

    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const rawX = (v.x * 0.5 + 0.5) * width;
    const rawY = (-v.y * 0.5 + 0.5) * height;
    const inViewport =
      v.z < 1 && rawX >= 40 && rawX <= width - 40 && rawY >= 40 && rawY <= height - 40;

    const edgeAngle = Math.atan2(rawY - height / 2, rawX - width / 2);

    return {
      x: Math.max(160, Math.min(width - 160, rawX)),
      y: Math.max(185, Math.min(height - 75, rawY)),
      inViewport,
      edgeAngle,
    };
  }

  public getNpcScreenCoords(world: GameWorldState): ScreenProjection | null {
    if (!world.activeNpc) return null;
    return this.projectWorldToScreen(world.activeNpc.pos, 2.35);
  }

  public getBarkScreenCoords(world: GameWorldState): ScreenProjection | null {
    if (!world.npcBark) return null;
    return this.projectWorldToScreen(world.npcBark.pos, 2.3);
  }

  public update(world: GameWorldState, dt: number): void {
    const t = world.elapsedTime;

    if (world.runState.currentNight !== this.currentNightTheme) {
      this.currentNightTheme = world.runState.currentNight;
      const preset = getAtmosphereForNight(world.runState.currentNight);
      this.scene.background = new THREE.Color(preset.fogColor);
      (this.scene.fog as THREE.FogExp2).color.setHex(preset.fogColor);
      (this.scene.fog as THREE.FogExp2).density = preset.fogDensity * 0.65;
      this.ambientLight.color.setHex(preset.ambientColor);
      this.fireLight.color.setHex(preset.fireLightColor);
      this.groundMat.color.setHex(preset.groundTint);
    }

    // Ash rain in Nights 3+
    const showAsh = world.runState.currentNight >= 3;
    this.ashParticles.visible = showAsh;
    if (showAsh) {
      const mat = this.ashParticles.material as THREE.PointsMaterial;
      mat.color.setHex(world.runState.currentNight >= 7 ? 0xc084fc : 0xfb7185);
      for (let i = 0; i < this.ashCount; i++) {
        this.ashPositions[i * 3 + 1] -= dt * 2.6;
        this.ashPositions[i * 3] += dt * 0.9;
        if (this.ashPositions[i * 3 + 1] < 0) {
          this.ashPositions[i * 3 + 1] = 10.5;
          this.ashPositions[i * 3] = ((i * 73 + Math.floor(t * 7)) % 32) - 16;
        }
      }
      this.ashParticles.geometry.attributes.position.needsUpdate = true;
    }

    // Camera Follow + Shake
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

    for (const prop of this.perimeterBillboards) {
      this.alignBillboard(prop, 1, 0, 1);
    }

    // Campfire & Light Radius (boosted by u_0_3 Đèn Lồng Quá Tải)
    const fireRatio = Math.max(0.08, world.runState.fireLevel / 100);
    const lanternCount = countUpgrade(world.runState.ownedUpgrades, 'u_0_3');
    const lightR = getLightRadiusForFire(world.runState.fireLevel, lanternCount);
    this.lightRadiusRing.scale.set(lightR, 1, lightR);

    const frameIdx = Math.floor(t * 9) % this.fireFrames.length;
    (this.fireStandee.material as THREE.MeshBasicMaterial).map = this.fireFrames[frameIdx];
    const fireScale = 0.45 + 0.65 * fireRatio;
    this.alignBillboard(this.fireStandee, 1, 0, fireScale);
    this.fireStandee.scale.x = fireScale;

    const flicker = Math.sin(t * 14) * 1.8 + Math.cos(t * 21) * 1.1;
    this.fireLight.intensity = (50 + lanternCount * 12) * fireRatio + flicker;
    this.fireLight.distance = lightR * 2.05;

    (this.deliveryRing.material as THREE.MeshBasicMaterial).opacity =
      world.carryingWoodCount > 0 ? 0.58 + Math.sin(t * 8) * 0.2 : 0.16;

    // Player Standee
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

    const hasOrbit = countUpgrade(world.runState.ownedUpgrades, 'u_1_3') > 0;
    this.orbitGroup.visible = hasOrbit;
    if (hasOrbit) {
      this.orbitGroup.position.set(world.player.pos.x, 0, world.player.pos.z);
      this.orbitGroup.rotation.y = -world.orbitAngle;
      for (const child of this.orbitGroup.children) {
        child.quaternion.copy(this.camera.quaternion);
      }
    }

    this.syncEnemies(world, t);
    this.syncProjectiles(world, t);
    this.syncWoods(world, t);
    this.syncNpc(world, t);
    this.syncEffects(world, t);

    this.renderer.render(this.scene, this.camera);
  }

  private createEnemyStandee(enemy: EnemyEntity) {
    const root = new THREE.Group();
    const size =
      enemy.kind === 'elite'
        ? 2.45
        : enemy.kind === 'thief'
          ? 1.25
          : enemy.kind === 'ranged'
            ? 1.7
            : 1.55;
    const standee = createBillboardStandee(this.enemyTexMap[enemy.kind], size, size, false);
    root.add(standee);

    const discGeo = new THREE.CircleGeometry(enemy.radius * 0.85, 16);
    discGeo.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(
      discGeo,
      new THREE.MeshBasicMaterial({
        color: enemy.kind === 'ranged' ? 0xc026d3 : 0xef4444,
        transparent: true,
        opacity: 0.25,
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
      const speedMult = enemy.slowTimer > 0 ? 0.5 : 1.0;
      const hop = Math.abs(Math.sin(t * 11 * speedMult + enemy.id)) * 0.1;
      const wobble = Math.sin(t * 11 * speedMult + enemy.id) * 0.08;

      entry.root.position.set(enemy.pos.x, 0, enemy.pos.z);
      entry.standee.position.y = hop;
      this.alignBillboard(entry.standee, flip, wobble, 1);

      const mat = entry.standee.material as THREE.MeshStandardMaterial;
      if (enemy.hitFlashTimer > 0) {
        mat.map = this.enemyFlashTexMap[entry.kind];
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.9;
      } else if (enemy.slowTimer > 0) {
        mat.map = this.enemyTexMap[entry.kind];
        mat.emissive.setHex(0x9333ea);
        mat.emissiveIntensity = 0.55;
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

  private syncProjectiles(world: GameWorldState, t: number): void {
    const activeIds = new Set<number>();
    for (const proj of world.projectiles) {
      activeIds.add(proj.id);
      let standee = this.projectileStandees.get(proj.id);
      if (!standee) {
        standee = createBillboardStandee(this.projTex, 0.72, 0.72, true);
        this.projectileStandees.set(proj.id, standee);
        this.scene.add(standee);
      }
      standee.position.set(proj.pos.x, 0.35, proj.pos.z);
      this.alignBillboard(standee, 1, Math.sin(t * 18 + proj.id) * 0.2, 1);
    }

    for (const [id, standee] of this.projectileStandees.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(standee);
        standee.geometry.dispose();
        this.projectileStandees.delete(id);
      }
    }
  }

  private syncWoods(world: GameWorldState, t: number): void {
    const activeIds = new Set<number>();
    const woodSize = world.smallWoodPenaltyCount > 0 ? 0.48 : 0.72;
    for (const wood of world.woods) {
      activeIds.add(wood.id);
      let standee = this.woodStandees.get(wood.id);
      if (!standee) {
        standee = createBillboardStandee(this.woodTex, woodSize, woodSize, true);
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
        this.currentNpcKind = null;
      }
      if (this.npcLight) {
        this.scene.remove(this.npcLight);
        this.npcLight = null;
      }
      return;
    }

    if (this.npcGroup && this.currentNpcKind !== world.activeNpc.npcId) {
      this.scene.remove(this.npcGroup);
      this.npcGroup = null;
      this.npcStandee = null;
    }

    if (!this.npcGroup) {
      const group = new THREE.Group();
      this.currentNpcKind = world.activeNpc.npcId;
      const tex = this.npcTexMap[world.activeNpc.npcId] ?? this.npcTexMap.npc_ash;
      this.npcStandee = createBillboardStandee(tex, 1.95, 2.05, false);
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

      if (!this.npcLight) {
        this.npcLight = new THREE.PointLight(0xfde047, 15, 8, 1.5);
        this.scene.add(this.npcLight);
      }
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
    // 1. Slash Arcs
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

    // 2. Shockwaves & u_1_2 Crimson Explosions
    const waveIds = new Set<number>();
    for (const w of world.shockwaves) {
      waveIds.add(w.id);
      let mesh = this.shockwaveMeshes.get(w.id);
      if (!mesh) {
        const geo = new THREE.RingGeometry(0.75, 1.0, 48);
        geo.rotateX(-Math.PI / 2);
        const hex = w.color === 'gold' ? 0xfacc15 : w.color === 'crimson' ? 0xef4444 : 0xfb923c;
        const mat = new THREE.MeshBasicMaterial({
          color: hex,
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
      const curR = Math.max(0.4, progress * w.maxRadius);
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

    // 3. Dash Fire Standees (u_0_2)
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

    // 4. Shadow Slow Zones (u_2_2 Kéo Cắt Không Gian)
    const zoneIds = new Set<number>();
    for (const zone of world.shadowZones) {
      zoneIds.add(zone.id);
      let mesh = this.shadowZoneMeshes.get(zone.id);
      if (!mesh) {
        const geo = new THREE.CircleGeometry(zone.radius, 32);
        geo.rotateX(-Math.PI / 2);
        const mat = new THREE.MeshBasicMaterial({
          color: 0x7e22ce,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
        mesh.position.set(zone.pos.x, 0.025, zone.pos.z);
        this.shadowZoneMeshes.set(zone.id, mesh);
        this.scene.add(mesh);
      }
      (mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(0.35, zone.timer * 0.25);
    }
    for (const [id, mesh] of this.shadowZoneMeshes.entries()) {
      if (!zoneIds.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        this.shadowZoneMeshes.delete(id);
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
    this.projTex.dispose();
    this.woodTex.dispose();
    this.treeTex.dispose();
    this.postTex.dispose();
    for (const f of this.fireFrames) f.dispose();
    for (const k of Object.keys(this.npcTexMap) as Array<'solo' | 'npc_ash' | 'npc_shadow'>) {
      this.npcTexMap[k].dispose();
    }
    for (const k of Object.keys(this.enemyTexMap) as EnemyKind[]) {
      this.enemyTexMap[k].dispose();
      this.enemyFlashTexMap[k].dispose();
    }
    this.renderer.dispose();
  }
}
