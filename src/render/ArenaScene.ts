import * as THREE from 'three';
import {
  ARENA_RADIUS,
  CAMPFIRE_COLLISION_RADIUS,
  CAMPFIRE_DELIVERY_RADIUS,
} from '../core/constants.ts';
import type { EnemyEntity, GameWorldState, Vec2 } from '../core/types.ts';
import { countUpgrade } from '../core/upgrades.ts';
import { getLightRadiusForFire, isEmberFrenzy } from '../core/world.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';
import { createGroundTexture } from './spriteGenerator.ts';

export interface ScreenProjection {
  x: number;
  y: number;
  inViewport: boolean;
}

/**
 * 3D Graybox Renderer using colored Capsules & Cubes:
 * - Blue Capsule: Player (Bạn)
 * - Red Capsules/Cubes: Enemies (Quái vật)
 * - Orange Cubes + PointLight: Campfire & Soul Wood (Lửa trại & Củi Hồn)
 * - Yellow Capsule + Yellow Ring: NPC Trader (NPC Giao dịch)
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

  // Player (Blue Capsule)
  private readonly playerGroup: THREE.Group;
  private readonly playerBodyMat: THREE.MeshStandardMaterial;
  private readonly aimIndicatorMesh: THREE.Mesh;
  private readonly carryStackGroup: THREE.Group;
  private readonly orbitGroup: THREE.Group;

  // Campfire (Orange Cubes + Radius Rings)
  private readonly fireGroup: THREE.Group;
  private readonly fireCoreCubes: THREE.Mesh[] = [];
  private readonly lightRadiusRing: THREE.Mesh;
  private readonly deliveryRing: THREE.Mesh;

  // Dynamic Entity Pools / Maps
  private readonly enemyMeshes = new Map<number, THREE.Group>();
  private readonly woodMeshes = new Map<number, THREE.Mesh>();
  private readonly slashMeshes = new Map<number, THREE.Mesh>();
  private readonly shockwaveMeshes = new Map<number, THREE.Mesh>();
  private readonly trailMeshes = new Map<number, THREE.Mesh>();
  private npcGroup: THREE.Group | null = null;
  private npcLight: THREE.PointLight | null = null;

  // Shared Geometries & Materials
  private readonly woodGeo = new THREE.BoxGeometry(0.36, 0.24, 0.36);
  private readonly woodMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  private readonly hitFlashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly cameraOffset = new THREE.Vector3(0, 13.8, 13.2);
  private readonly cameraTarget = new THREE.Vector3(0, 0, 0);
  private currentNightTheme = -1;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const preset = getAtmosphereForNight(1);
    this.scene.background = new THREE.Color(preset.fogColor);
    this.scene.fog = new THREE.FogExp2(preset.fogColor, 0.026);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 120);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.ambientLight = new THREE.AmbientLight(preset.ambientColor, 0.9);
    this.scene.add(this.ambientLight);

    const dirLight = new THREE.DirectionalLight(0x9ec5ff, 0.45);
    dirLight.position.set(-8, 18, 10);
    this.scene.add(dirLight);

    this.fireLight = new THREE.PointLight(0xff8c38, 48, 28, 1.35);
    this.fireLight.position.set(0, 2.2, 0);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(1024, 1024);
    this.fireLight.shadow.bias = -0.0015;
    this.scene.add(this.fireLight);

    // Arena Circular Floor
    this.groundTexture = createGroundTexture();
    const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS, 64);
    groundGeo.rotateX(-Math.PI / 2);
    this.groundMat = new THREE.MeshStandardMaterial({
      map: this.groundTexture,
      color: 0xb8cce0,
      roughness: 0.92,
      metalness: 0.05,
    });
    const groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    // Outer Arena Wall Ring
    const borderGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.22, ARENA_RADIUS + 0.25, 64);
    borderGeo.rotateX(-Math.PI / 2);
    const borderMesh = new THREE.Mesh(
      borderGeo,
      new THREE.MeshBasicMaterial({ color: 0x3b5275, side: THREE.DoubleSide }),
    );
    borderMesh.position.y = 0.02;
    this.scene.add(borderMesh);

    this.buildPerimeterCubes();

    // Dynamic Orange Light Radius Ring (expands/shrinks with fireLevel)
    const lightRingGeo = new THREE.RingGeometry(0.97, 1.0, 64);
    lightRingGeo.rotateX(-Math.PI / 2);
    this.lightRadiusRing = new THREE.Mesh(
      lightRingGeo,
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      }),
    );
    this.lightRadiusRing.position.y = 0.025;
    this.scene.add(this.lightRadiusRing);

    // Delivery Zone Ring around Campfire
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

    // Central Orange Campfire (Stacked Glowing Cubes)
    this.fireGroup = new THREE.Group();
    const pitBase = new THREE.Mesh(
      new THREE.CylinderGeometry(CAMPFIRE_COLLISION_RADIUS * 0.9, CAMPFIRE_COLLISION_RADIUS, 0.28, 12),
      new THREE.MeshStandardMaterial({ color: 0x333947, roughness: 0.95 }),
    );
    pitBase.position.y = 0.14;
    pitBase.castShadow = true;
    pitBase.receiveShadow = true;
    this.fireGroup.add(pitBase);

    const flameColors = [0xea580c, 0xf97316, 0xfbbf24];
    for (let i = 0; i < 3; i++) {
      const size = 0.88 - i * 0.22;
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(size, size, size),
        new THREE.MeshStandardMaterial({
          color: flameColors[i],
          emissive: flameColors[i],
          emissiveIntensity: 0.95,
          roughness: 0.3,
        }),
      );
      cube.position.y = 0.55 + i * 0.42;
      cube.castShadow = true;
      this.fireCoreCubes.push(cube);
      this.fireGroup.add(cube);
    }
    this.scene.add(this.fireGroup);

    // Blue Capsule Player (Bạn)
    this.playerGroup = new THREE.Group();
    this.playerBodyMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.1,
    });
    const capsule = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.42, 0.65, 8, 16),
      this.playerBodyMat,
    );
    capsule.position.y = 0.78;
    capsule.castShadow = true;
    this.playerGroup.add(capsule);

    // Cyan Visor Cube showing direction
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.18, 0.46),
      new THREE.MeshBasicMaterial({ color: 0x93c5fd }),
    );
    visor.position.set(0.28, 1.02, 0);
    this.playerGroup.add(visor);

    // Ground Aim Pointer
    const aimGeo = new THREE.ConeGeometry(0.2, 0.45, 4);
    aimGeo.rotateZ(-Math.PI / 2);
    this.aimIndicatorMesh = new THREE.Mesh(
      aimGeo,
      new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.8 }),
    );
    this.aimIndicatorMesh.position.set(1.2, 0.08, 0);
    this.playerGroup.add(this.aimIndicatorMesh);

    // Carried Wood Cubes on Player's Back
    this.carryStackGroup = new THREE.Group();
    this.carryStackGroup.position.set(-0.38, 0.65, 0);
    this.playerGroup.add(this.carryStackGroup);

    // Orbiting Fire Cubes Group (for u_1_3)
    this.orbitGroup = new THREE.Group();
    const orb1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), this.woodMat);
    orb1.position.set(2.15, 0.65, 0);
    const orb2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), this.woodMat);
    orb2.position.set(-2.15, 0.65, 0);
    this.orbitGroup.add(orb1, orb2);
    this.orbitGroup.visible = false;
    this.scene.add(this.orbitGroup);

    this.scene.add(this.playerGroup);
  }

  private buildPerimeterCubes(): void {
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e2636, roughness: 0.95 });
    const capMat = new THREE.MeshBasicMaterial({ color: 0x4b749f });
    const count = 16;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const dist = ARENA_RADIUS + 0.8;
      const h = i % 2 === 0 ? 2.4 : 1.5;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, h, 0.55), pillarMat);
      mesh.position.set(Math.cos(a) * dist, h / 2, Math.sin(a) * dist);
      mesh.castShadow = true;
      this.scene.add(mesh);

      if (i % 4 === 0) {
        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.32), capMat);
        lantern.position.set(Math.cos(a) * dist, h + 0.25, Math.sin(a) * dist);
        this.scene.add(lantern);
      }
    }
  }

  /** Converts viewport mouse coordinates into an aim angle from the player on the ground plane. */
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

  /** Projects the active Yellow NPC's 3D position onto 2D screen coordinates for the Trade UI. */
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

    // Update Night Atmosphere Theme if night changed
    if (world.runState.currentNight !== this.currentNightTheme) {
      this.currentNightTheme = world.runState.currentNight;
      const preset = getAtmosphereForNight(world.runState.currentNight);
      this.scene.background = new THREE.Color(preset.fogColor);
      (this.scene.fog as THREE.FogExp2).color.setHex(preset.fogColor);
      this.ambientLight.color.setHex(preset.ambientColor);
    }

    // 1. Update Orange Campfire Cubes & Dynamic Light Radius
    const fireRatio = Math.max(0.05, world.runState.fireLevel / 100);
    const lightR = getLightRadiusForFire(world.runState.fireLevel);
    this.lightRadiusRing.scale.set(lightR, 1, lightR);

    const flicker = Math.sin(t * 14) * 1.8 + Math.cos(t * 21) * 1.1;
    this.fireLight.intensity = 46 * fireRatio + flicker;
    this.fireLight.distance = lightR * 1.95;

    for (let i = 0; i < this.fireCoreCubes.length; i++) {
      const cube = this.fireCoreCubes[i];
      const scale = Math.max(0.25, fireRatio) * (1 + Math.sin(t * 9 + i) * 0.08);
      cube.scale.set(scale, scale, scale);
      cube.rotation.y = t * (1.2 + i * 0.6) * (i % 2 === 0 ? 1 : -1);
      cube.position.y = 0.42 + i * 0.36 * Math.max(0.4, fireRatio);
    }

    // Highlight delivery ring when player is carrying wood!
    (this.deliveryRing.material as THREE.MeshBasicMaterial).opacity =
      world.carryingWoodCount > 0 ? 0.55 + Math.sin(t * 8) * 0.2 : 0.16;

    // 2. Update Blue Capsule Player
    const frenzy = isEmberFrenzy(world.runState.fireLevel);
    const bob =
      world.player.isMoving && world.player.dashTimer <= 0
        ? Math.abs(Math.sin(t * 15)) * 0.1
        : 0;
    this.playerGroup.position.set(world.player.pos.x, bob, world.player.pos.z);
    this.playerGroup.rotation.y = -world.aimAngle;

    const dashScaleY = world.player.dashTimer > 0 ? 0.82 : 1.0;
    const dashScaleXZ = world.player.dashTimer > 0 ? 1.18 : 1.0;
    this.playerGroup.scale.set(dashScaleXZ, dashScaleY, dashScaleXZ);

    // Player material state (Ember Frenzy fiery rim vs I-frame blink vs Normal Blue)
    if (world.iframeTimer > 0 && Math.floor(t * 20) % 2 === 0) {
      this.playerBodyMat.color.setHex(0x93c5fd);
      this.playerBodyMat.emissive.setHex(0xffffff);
      this.playerBodyMat.emissiveIntensity = 0.7;
    } else if (frenzy) {
      this.playerBodyMat.color.setHex(0x3b82f6);
      this.playerBodyMat.emissive.setHex(0xf97316);
      this.playerBodyMat.emissiveIntensity = 0.55 + Math.sin(t * 14) * 0.25;
    } else {
      this.playerBodyMat.color.setHex(0x2563eb);
      this.playerBodyMat.emissive.setHex(0x1d4ed8);
      this.playerBodyMat.emissiveIntensity = 0.28;
    }

    // Sync Carried Wood Stack on Player's Back (up to 6 visible mini orange cubes)
    const desiredShownWood = Math.min(6, world.carryingWoodCount);
    while (this.carryStackGroup.children.length < desiredShownWood) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.28), this.woodMat);
      m.position.y = this.carryStackGroup.children.length * 0.19;
      this.carryStackGroup.add(m);
    }
    while (this.carryStackGroup.children.length > desiredShownWood) {
      const last = this.carryStackGroup.children[this.carryStackGroup.children.length - 1];
      this.carryStackGroup.remove(last);
    }

    // Orbiting Fire Cubes (u_1_3)
    const hasOrbit = countUpgrade(world.runState.ownedUpgrades, 'u_1_3') > 0;
    this.orbitGroup.visible = hasOrbit;
    if (hasOrbit) {
      this.orbitGroup.position.set(world.player.pos.x, 0, world.player.pos.z);
      this.orbitGroup.rotation.y = -world.orbitAngle;
    }

    // 3. Sync Red Enemies (Capsules & Cubes)
    this.syncEnemies(world, t);

    // 4. Sync Orange Soul Wood Cubes
    this.syncWoods(world, t);

    // 5. Sync Yellow NPC Capsule & Yellow Truce Circle
    this.syncNpc(world, t);

    // 6. Sync Slash Arcs, Dash Fire Trail & Shockwaves
    this.syncEffects(world, t);

    // 7. Smooth Camera Follow + Screen Shake
    const targetX = world.player.pos.x * 0.42;
    const targetZ = world.player.pos.z * 0.42;
    const lerp = 1 - Math.exp(-8 * dt);
    this.cameraTarget.x += (targetX - this.cameraTarget.x) * lerp;
    this.cameraTarget.z += (targetZ - this.cameraTarget.z) * lerp;

    const shakeX =
      world.screenShake > 0 ? Math.sin(t * 57) * world.screenShake * 0.65 : 0;
    const shakeZ =
      world.screenShake > 0 ? Math.cos(t * 63) * world.screenShake * 0.65 : 0;

    this.camera.position.set(
      this.cameraTarget.x + this.cameraOffset.x + shakeX,
      this.cameraOffset.y,
      this.cameraTarget.z + this.cameraOffset.z + shakeZ,
    );
    this.camera.lookAt(this.cameraTarget.x + shakeX, 0, this.cameraTarget.z + shakeZ);

    this.renderer.render(this.scene, this.camera);
  }

  private createEnemyGroup(enemy: EnemyEntity): THREE.Group {
    const group = new THREE.Group();

    if (enemy.kind === 'thief') {
      // Fast Fire-Thief: Tilted Crimson Cube
      const mat = new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xbe123c,
        emissiveIntensity: 0.4,
        roughness: 0.4,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.68, 0.68), mat);
      body.position.y = 0.42;
      body.castShadow = true;
      body.name = 'body';
      group.add(body);
    } else if (enemy.kind === 'elite') {
      // Large Red Elite Capsule/Cube with Horns
      const mat = new THREE.MeshStandardMaterial({
        color: 0xb91c1c,
        emissive: 0x7f1d1d,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.65, 1.35), mat);
      body.position.y = 0.85;
      body.castShadow = true;
      body.name = 'body';
      group.add(body);

      const hornMat = new THREE.MeshBasicMaterial({ color: 0xfca5a5 });
      const h1 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 4), hornMat);
      h1.position.set(-0.42, 1.85, 0);
      const h2 = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 4), hornMat);
      h2.position.set(0.42, 1.85, 0);
      group.add(h1, h2);
    } else {
      // Standard Red Enemy Capsule
      const mat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0x991b1b,
        emissiveIntensity: 0.32,
        roughness: 0.4,
      });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.52, 6, 12), mat);
      body.position.y = 0.68;
      body.castShadow = true;
      body.name = 'body';
      group.add(body);

      const eye = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.42),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
      );
      eye.position.set(0.25, 0.86, 0);
      group.add(eye);
    }

    group.userData.origMat = (group.getObjectByName('body') as THREE.Mesh).material;
    return group;
  }

  private syncEnemies(world: GameWorldState, t: number): void {
    const activeIds = new Set<number>();
    for (const enemy of world.enemies) {
      activeIds.add(enemy.id);
      let group = this.enemyMeshes.get(enemy.id);
      if (!group) {
        group = this.createEnemyGroup(enemy);
        this.enemyMeshes.set(enemy.id, group);
        this.scene.add(group);
      }

      const hop = Math.abs(Math.sin(t * 10 + enemy.id)) * 0.08;
      group.position.set(enemy.pos.x, hop, enemy.pos.z);

      const target = enemy.kind === 'thief' ? { x: 0, z: 0 } : world.player.pos;
      group.rotation.y = -Math.atan2(target.z - enemy.pos.z, target.x - enemy.pos.x);

      const bodyMesh = group.getObjectByName('body') as THREE.Mesh;
      if (bodyMesh) {
        bodyMesh.material =
          enemy.hitFlashTimer > 0 ? this.hitFlashMat : (group.userData.origMat as THREE.Material);
      }
    }

    for (const [id, group] of this.enemyMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(group);
        this.enemyMeshes.delete(id);
      }
    }
  }

  private syncWoods(world: GameWorldState, t: number): void {
    const activeIds = new Set<number>();
    for (const wood of world.woods) {
      activeIds.add(wood.id);
      let mesh = this.woodMeshes.get(wood.id);
      if (!mesh) {
        mesh = new THREE.Mesh(this.woodGeo, this.woodMat);
        mesh.castShadow = true;
        this.woodMeshes.set(wood.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(wood.pos.x, 0.28 + Math.sin(t * 5 + wood.id) * 0.08, wood.pos.z);
      mesh.rotation.y = t * 2.2 + wood.id;
    }

    for (const [id, mesh] of this.woodMeshes.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(mesh);
        this.woodMeshes.delete(id);
      }
    }
  }

  private syncNpc(world: GameWorldState, t: number): void {
    if (!world.activeNpc) {
      if (this.npcGroup) {
        this.scene.remove(this.npcGroup);
        this.npcGroup = null;
      }
      if (this.npcLight) {
        this.scene.remove(this.npcLight);
        this.npcLight = null;
      }
      return;
    }

    if (!this.npcGroup) {
      const group = new THREE.Group();

      // Yellow Capsule NPC
      const npcMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xca8a04,
        emissiveIntensity: 0.45,
        roughness: 0.3,
      });
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.78, 8, 16), npcMat);
      body.position.y = 0.88;
      body.castShadow = true;
      group.add(body);

      // Merchant Hat Cube
      const hat = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.22, 0.75),
        new THREE.MeshStandardMaterial({ color: 0x713f12 }),
      );
      hat.position.y = 1.52;
      group.add(hat);

      // Yellow Truce Circle on Ground
      const r = world.activeNpc.truceRadius;
      const ringGeo = new THREE.RingGeometry(r - 0.14, r, 64);
      ringGeo.rotateX(-Math.PI / 2);
      const ringMesh = new THREE.Mesh(
        ringGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
        }),
      );
      ringMesh.position.y = 0.03;
      ringMesh.name = 'truceRing';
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

      this.npcLight = new THREE.PointLight(0xfde047, 16, 8, 1.5);
      this.scene.add(this.npcLight);
    }

    this.npcGroup.position.set(world.activeNpc.pos.x, 0, world.activeNpc.pos.z);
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
    // 1. Fan Slash Arcs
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
          opacity: 0.75,
          side: THREE.DoubleSide,
        });
        mesh = new THREE.Mesh(geo, mat);
        this.slashMeshes.set(s.id, mesh);
        this.scene.add(mesh);
      }
      mesh.position.set(world.player.pos.x, 0.35, world.player.pos.z);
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

    // 2. Shockwaves (Golden NPC Wave & Campfire Refuel Wave)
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
        mesh.position.set(w.pos.x, 0.06, w.pos.z);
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

    // 3. Dash Fire Trail Cubes (u_0_2)
    const trailIds = new Set<number>();
    for (const node of world.dashTrailNodes) {
      trailIds.add(node.id);
      let mesh = this.trailMeshes.get(node.id);
      if (!mesh) {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.55), this.woodMat);
        mesh.position.set(node.pos.x, 0.1, node.pos.z);
        this.trailMeshes.set(node.id, mesh);
        this.scene.add(mesh);
      }
      const s = Math.min(1, node.timer / 0.6) * (0.85 + Math.sin(t * 16 + node.id) * 0.15);
      mesh.scale.set(s, s, s);
    }
    for (const [id, mesh] of this.trailMeshes.entries()) {
      if (!trailIds.has(id)) {
        this.scene.remove(mesh);
        mesh.geometry.dispose();
        this.trailMeshes.delete(id);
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
    this.woodGeo.dispose();
    this.woodMat.dispose();
    this.hitFlashMat.dispose();
    this.renderer.dispose();
  }
}
