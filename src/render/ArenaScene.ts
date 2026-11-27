import * as THREE from 'three';
import {
  ARENA_RADIUS,
  CAMPFIRE_COLLISION_RADIUS,
  CAMPFIRE_DELIVERY_RADIUS,
  CONTRACT_RING_INTERACT_RADIUS,
} from '../core/constants.ts';
import type {
  EnemyEntity,
  EnemyKind,
  GameWorldState,
  PartnerNpcId,
  TraderNpcId,
  Vec2,
} from '../core/types.ts';
import { countUpgrade } from '../core/upgrades.ts';
import { getLightRadiusForFire, isEmberFrenzy } from '../core/world.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';
import {
  createAshNpcSprite,
  createBossInspectorSprite,
  createCampfireFrames,
  createCrowNpcSprite,
  createEliteSprite,
  createGamblerNpcSprite,
  createGroundTexture,
  createGruntSprite,
  createMeteorSprite,
  createNotaryNpcSprite,
  createPlayerSprite,
  createProjectileSprite,
  createRangedSprite,
  createShadowNpcSprite,
  createSoloNpcSprite,
  createSoulNpcSprite,
  createSoulWoodSprite,
  createStealthSprite,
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
 * True 2.5D Renderer (Days 1–3 MVP):
 * - 3D Circular Stone Floor + Dynamic PointLight + 3D Pixel Silhouette Shadows + FogExp2
 * - Red Ash Rain particles (Nights 3–5) & Purple Eclipse particles (Nights 7–8)
 * - Night 6 Semicircle Contract Standees, Ultimate Meteor Rain & Shadow Stitch VFX
 * - Night 8 Debt Inspector Boss Standee + Crimson Dash Telegraph + Noir Filter (Ending 9)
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
  private readonly npcTexMap: Record<TraderNpcId, THREE.CanvasTexture>;
  private companionStandee: THREE.Mesh | null = null;
  private currentCompanionKind: PartnerNpcId | null = null;
  private readonly bossP1Tex: THREE.CanvasTexture;
  private readonly bossP2Tex: THREE.CanvasTexture;
  private readonly bossFlashTex: THREE.CanvasTexture;
  private readonly meteorTex: THREE.CanvasTexture;
  private readonly projTex: THREE.CanvasTexture;
  private readonly woodTex: THREE.CanvasTexture;
  private readonly fireFrames: THREE.CanvasTexture[];

  private readonly perimeterProps: THREE.Object3D[] = [];
  private readonly playerRoot: THREE.Group;
  private readonly playerStandee: THREE.Mesh;
  private readonly playerAimRing: THREE.Group;
  private readonly carryStackGroup: THREE.Group;
  private readonly orbitGroup: THREE.Group;

  private readonly fireStandee: THREE.Mesh;
  private readonly lightRadiusRing: THREE.Mesh;
  private readonly deliveryRing: THREE.Mesh;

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
  private readonly meteorGroups = new Map<
    number,
    { root: THREE.Group; standee: THREE.Mesh; ring: THREE.Mesh }
  >();

  private npcGroup: THREE.Group | null = null;
  private npcStandee: THREE.Mesh | null = null;
  private npcLight: THREE.PointLight | null = null;
  private currentNpcKind: string | null = null;

  private contractGroup: THREE.Group | null = null;
  private readonly contractStandees = new Map<
    PartnerNpcId,
    { standee: THREE.Mesh; disc: THREE.Mesh }
  >();

  private bossGroup: THREE.Group | null = null;
  private bossStandee: THREE.Mesh | null = null;
  private bossTelegraphMesh: THREE.Mesh | null = null;

  private readonly raycaster = new THREE.Raycaster();
  private readonly groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private readonly cameraDistance = 20.5;
  private readonly cameraPitchRad = (31 * Math.PI) / 180;
  private cameraYaw = 0;
  private targetCameraYaw = 0;
  private readonly cameraTarget = new THREE.Vector3(0, 0.35, 0);
  private currentNightTheme = -1;

  constructor(container: HTMLElement) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: 'high-performance',
    });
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
    const initHoriz = Math.cos(this.cameraPitchRad) * this.cameraDistance;
    const initHeight = Math.sin(this.cameraPitchRad) * this.cameraDistance;
    this.camera.position.set(0, initHeight, initHoriz);
    this.camera.lookAt(this.cameraTarget);

    this.ambientLight = new THREE.AmbientLight(preset.ambientColor, 0.85);
    this.scene.add(this.ambientLight);

    const moonLight = new THREE.DirectionalLight(0xa89f91, 0.28);
    moonLight.position.set(-6, 16, 10);
    this.scene.add(moonLight);

    this.fireLight = new THREE.PointLight(preset.fireLightColor, 58, 34, 1.3);
    this.fireLight.position.set(0, 2.1, 0);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(1024, 1024);
    this.fireLight.shadow.camera.near = 0.5;
    this.fireLight.shadow.camera.far = 36;
    this.fireLight.shadow.bias = -0.0025;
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
      stealth: createStealthSprite(false),
    };
    this.enemyFlashTexMap = {
      grunt: createGruntSprite(true),
      thief: createThiefSprite(true),
      ranged: createRangedSprite(true),
      elite: createEliteSprite(true),
      stealth: createStealthSprite(true),
    };
    this.npcTexMap = {
      solo: createSoloNpcSprite(),
      npc_ash: createAshNpcSprite(),
      npc_shadow: createShadowNpcSprite(),
      npc_gambler: createGamblerNpcSprite(),
      npc_notary: createNotaryNpcSprite(),
      npc_soul: createSoulNpcSprite(),
      npc_crow: createCrowNpcSprite(),
    };
    this.bossP1Tex = createBossInspectorSprite(false, false);
    this.bossP2Tex = createBossInspectorSprite(false, true);
    this.bossFlashTex = createBossInspectorSprite(true, false);
    this.meteorTex = createMeteorSprite();
    this.projTex = createProjectileSprite();
    this.woodTex = createSoulWoodSprite();
    this.fireFrames = createCampfireFrames();

    // Ground Floor
    const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS + 2.5, 64);
    groundGeo.rotateX(-Math.PI / 2);
    this.groundMat = new THREE.MeshStandardMaterial({
      map: this.groundTexture,
      color: preset.groundTint,
      roughness: 0.96,
      metalness: 0.02,
    });
    const groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    const borderGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.16, ARENA_RADIUS + 0.18, 64);
    borderGeo.rotateX(-Math.PI / 2);
    const borderMesh = new THREE.Mesh(
      borderGeo,
      new THREE.MeshBasicMaterial({ color: 0x3b2f26, side: THREE.DoubleSide }),
    );
    borderMesh.position.y = 0.02;
    this.scene.add(borderMesh);

    this.build3DPerimeterDiorama();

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
    const orb1 = createBillboardStandee(this.meteorTex, 0.78, 0.78, true);
    orb1.position.set(2.15, 0.35, 0);
    const orb2 = createBillboardStandee(this.meteorTex, 0.78, 0.78, true);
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

  /**
   * Builds 20 minimalist 3D low-poly diorama props around the arena rim
   * (twisted dead trees, tilted gravestones, dry grass tufts) so the campfire
   * casts long dramatic shadows across the dark soil.
   */
  private build3DPerimeterDiorama(): void {
    const barkMat = new THREE.MeshStandardMaterial({ color: 0x261d17, roughness: 0.96 });
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x3b3531, roughness: 0.94 });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x4b3f2b, roughness: 0.95 });

    const count = 20;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + ((i % 3) - 1) * 0.06;
      const dist = ARENA_RADIUS - 0.35 + (i % 3) * 0.72;
      const propGroup = new THREE.Group();
      propGroup.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
      propGroup.rotation.y = a + (i % 5) * 0.5;

      const kind = i % 3;
      if (kind === 0) {
        // Twisted Dead Tree
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.28, 3.2, 6),
          barkMat,
        );
        trunk.position.y = 1.6;
        trunk.rotation.z = ((i % 2 === 0 ? 1 : -1) * 0.08);
        trunk.castShadow = true;
        trunk.receiveShadow = true;
        propGroup.add(trunk);

        const branch1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.11, 1.35, 5),
          barkMat,
        );
        branch1.position.set(0.45, 2.35, 0);
        branch1.rotation.z = -0.82;
        branch1.castShadow = true;
        propGroup.add(branch1);

        const branch2 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.09, 1.1, 5),
          barkMat,
        );
        branch2.position.set(-0.38, 2.05, 0.18);
        branch2.rotation.z = 0.76;
        branch2.rotation.x = 0.25;
        branch2.castShadow = true;
        propGroup.add(branch2);
      } else if (kind === 1) {
        // Tilted Gravestone (Bia mộ)
        const slab = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.55, 0.3), stoneMat);
        slab.position.y = 0.75;
        slab.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
        slab.rotation.x = 0.06;
        slab.castShadow = true;
        slab.receiveShadow = true;
        propGroup.add(slab);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.3, 6), stoneMat);
        cap.rotation.x = Math.PI / 2;
        cap.position.set(0, 1.52, 0);
        cap.castShadow = true;
        propGroup.add(cap);
      } else {
        // Dry Grass Tuft (Bụi cỏ khô)
        for (let b = 0; b < 4; b++) {
          const blade = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.95 + (b % 2) * 0.25, 4), grassMat);
          const ba = (b / 4) * Math.PI * 2;
          blade.position.set(Math.cos(ba) * 0.18, 0.45, Math.sin(ba) * 0.18);
          blade.rotation.z = Math.cos(ba) * 0.34;
          blade.rotation.x = Math.sin(ba) * 0.34;
          blade.castShadow = true;
          propGroup.add(blade);
        }
      }

      this.perimeterProps.push(propGroup);
      this.scene.add(propGroup);
    }
  }

  public rotateCamera(direction: -1 | 1): void {
    this.targetCameraYaw += direction * (Math.PI / 4);
  }

  public getCameraYaw(): number {
    return this.cameraYaw;
  }

  private getScreenRightFlip(from: Vec2, toward: Vec2): 1 | -1 {
    const dx = toward.x - from.x;
    const dz = toward.z - from.z;
    const screenRight = dx * Math.cos(this.cameraYaw) - dz * Math.sin(this.cameraYaw);
    return screenRight >= 0 ? 1 : -1;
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

    // Noir filter for Ending 9 (Nghỉ Việc Ngang) or Noir Starting Weapon in Endless
    const isNoir = Boolean(
      (world.phase === 'ENDING' && world.endingResult?.isNoir) ||
        world.runState.endlessLoadout.startingWeaponId === 'weapon_noir_frenzy',
    );
    this.renderer.domElement.classList.toggle('is-noir-canvas', isNoir);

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

    // Ash / Eclipse particles in Nights 3+
    const showAsh = world.runState.currentNight >= 3 && !isNoir;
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

    // Camera Follow + Smooth Q/E 45deg Orbit Rotation + 31deg Pitch + Shake
    const targetX = world.player.pos.x * 0.42;
    const targetZ = world.player.pos.z * 0.42;
    const lerp = 1 - Math.exp(-8 * dt);
    this.cameraTarget.x += (targetX - this.cameraTarget.x) * lerp;
    this.cameraTarget.z += (targetZ - this.cameraTarget.z) * lerp;

    const yawLerp = 1 - Math.exp(-10 * dt);
    this.cameraYaw += (this.targetCameraYaw - this.cameraYaw) * yawLerp;

    const shakeX = world.screenShake > 0 ? Math.sin(t * 57) * world.screenShake * 0.6 : 0;
    const shakeZ = world.screenShake > 0 ? Math.cos(t * 63) * world.screenShake * 0.6 : 0;

    const horizDist = Math.cos(this.cameraPitchRad) * this.cameraDistance;
    const heightY = Math.sin(this.cameraPitchRad) * this.cameraDistance;

    this.camera.position.set(
      this.cameraTarget.x + Math.sin(this.cameraYaw) * horizDist + shakeX,
      heightY,
      this.cameraTarget.z + Math.cos(this.cameraYaw) * horizDist + shakeZ,
    );
    this.camera.lookAt(this.cameraTarget.x + shakeX, 0.35, this.cameraTarget.z + shakeZ);

    // Campfire & Organic Flickering PointLight
    const fireGone = world.runState.fireLevel <= 0;
    this.fireStandee.visible = !fireGone;
    const fireRatio = fireGone ? 0.02 : Math.max(0.08, world.runState.fireLevel / 100);
    const lanternCount = countUpgrade(world.runState.ownedUpgrades, 'u_0_3');
    const lightR = getLightRadiusForFire(
      world.runState.fireLevel,
      lanternCount,
      world.lightRadiusPenalty,
      world.salvationLightTimer,
    );
    this.lightRadiusRing.scale.set(lightR, 1, lightR);

    const frameIdx = Math.floor(t * 9) % this.fireFrames.length;
    (this.fireStandee.material as THREE.MeshBasicMaterial).map = this.fireFrames[frameIdx];
    const fireScale = 0.45 + 0.65 * fireRatio;
    this.alignBillboard(this.fireStandee, 1, 0, fireScale);
    this.fireStandee.scale.x = fireScale;

    const organicFlicker = fireGone
      ? 0
      : Math.sin(t * 13.7) * 3.2 + Math.cos(t * 23.3) * 2.1 + Math.sin(t * 41.1) * 1.1;
    this.fireLight.intensity = fireGone
      ? 2.5
      : Math.max(8, (56 + lanternCount * 12) * fireRatio + organicFlicker);
    this.fireLight.distance = lightR * 2.15;
    this.fireLight.position.set(
      fireGone ? 0 : Math.sin(t * 17.3) * 0.08,
      2.1 + (fireGone ? 0 : Math.cos(t * 24.1) * 0.07),
      fireGone ? 0 : Math.cos(t * 19.7) * 0.08,
    );

    (this.deliveryRing.material as THREE.MeshBasicMaterial).opacity =
      world.phase === 'NIGHT_6_CONTRACT' && world.contractState?.playerNearSolo
        ? 0.72 + Math.sin(t * 10) * 0.18
        : world.carryingWoodCount > 0
          ? 0.58 + Math.sin(t * 8) * 0.2
          : 0.16;

    // Player Standee with crisp Don't Starve Paper-Cutout Wobble
    const frenzy = isEmberFrenzy(world.runState.fireLevel);
    const walkBob =
      world.player.isMoving && world.player.dashTimer <= 0
        ? Math.abs(Math.sin(t * 18)) * 0.16
        : Math.sin(t * 3.5) * 0.025;
    const walkWobble =
      world.player.isMoving && world.player.dashTimer <= 0 ? Math.sin(t * 18) * 0.14 : 0;

    const playerScreenFlip: 1 | -1 =
      Math.cos(world.aimAngle - this.cameraYaw) >= 0 ? 1 : -1;

    this.playerRoot.position.set(world.player.pos.x, 0, world.player.pos.z);
    this.playerStandee.position.y = walkBob;
    this.alignBillboard(
      this.playerStandee,
      world.player.isMoving ? world.player.facingX : playerScreenFlip,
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
      const orbDist = 2.15;
      for (let idx = 0; idx < this.orbitGroup.children.length; idx++) {
        const child = this.orbitGroup.children[idx];
        const a = world.orbitAngle + idx * Math.PI;
        child.position.set(Math.cos(a) * orbDist, 0.35, Math.sin(a) * orbDist);
        this.alignBillboard(child, 1, t * 4, 1);
      }
    }

    this.syncEnemies(world, t);
    this.syncBoss(world, t);
    this.syncNight6Contract(world, t);
    this.syncCompanion(world, t);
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
      const flip = this.getScreenRightFlip(enemy.pos, target);
      const isFrozen = enemy.freezeTimer > 0;
      const speedMult = isFrozen ? 0 : enemy.slowTimer > 0 ? 0.5 : 1.0;
      const hop = isFrozen ? 0 : Math.abs(Math.sin(t * 13 * speedMult + enemy.id)) * 0.14;
      const wobble = isFrozen ? 0 : Math.sin(t * 13 * speedMult + enemy.id) * 0.13;

      entry.root.position.set(enemy.pos.x, 0, enemy.pos.z);
      entry.standee.position.y = hop;
      this.alignBillboard(entry.standee, flip, wobble, 1);

      const mat = entry.standee.material as THREE.MeshStandardMaterial;
      if (enemy.kind === 'stealth') {
        mat.transparent = true;
        mat.opacity = 0.25 + Math.abs(Math.sin(enemy.stealthPhase)) * 0.65;
      } else {
        mat.transparent = false;
        mat.opacity = 1;
      }
      if (enemy.hitFlashTimer > 0) {
        mat.map = this.enemyFlashTexMap[entry.kind];
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.9;
      } else if (isFrozen) {
        mat.map = this.enemyTexMap[entry.kind];
        mat.emissive.setHex(0xa855f7);
        mat.emissiveIntensity = 0.88;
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
        this.disposeObjectGroup(entry.root);
        this.enemyGroups.delete(id);
      }
    }
  }

  private disposeObjectGroup(group: THREE.Object3D): void {
    this.scene.remove(group);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
        obj.customDistanceMaterial?.dispose();
      }
    });
  }

  private syncBoss(world: GameWorldState, t: number): void {
    const boss = world.boss;
    if (!boss) {
      if (this.bossGroup) {
        this.disposeObjectGroup(this.bossGroup);
        this.bossGroup = null;
        this.bossStandee = null;
      }
      if (this.bossTelegraphMesh) {
        this.scene.remove(this.bossTelegraphMesh);
        this.bossTelegraphMesh.geometry.dispose();
        (this.bossTelegraphMesh.material as THREE.Material).dispose();
        this.bossTelegraphMesh = null;
      }
      return;
    }

    if (!this.bossGroup) {
      const group = new THREE.Group();
      this.bossStandee = createBillboardStandee(this.bossP1Tex, 3.05, 3.25, false);
      group.add(this.bossStandee);

      const auraGeo = new THREE.RingGeometry(boss.radius * 0.9, boss.radius * 1.25, 36);
      auraGeo.rotateX(-Math.PI / 2);
      const aura = new THREE.Mesh(
        auraGeo,
        new THREE.MeshBasicMaterial({
          color: 0xe11d48,
          transparent: true,
          opacity: 0.65,
          side: THREE.DoubleSide,
        }),
      );
      aura.position.y = 0.03;
      group.add(aura);

      const quitRingGeo = new THREE.RingGeometry(3.72, 3.82, 48);
      quitRingGeo.rotateX(-Math.PI / 2);
      const quitRing = new THREE.Mesh(
        quitRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xfef08a,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
        }),
      );
      quitRing.position.y = 0.025;
      quitRing.name = 'quitRing';
      group.add(quitRing);

      this.bossGroup = group;
      this.scene.add(group);
    }

    this.bossGroup.position.set(boss.pos.x, 0, boss.pos.z);

    const quitRing = this.bossGroup.getObjectByName('quitRing') as THREE.Mesh | undefined;
    if (quitRing) {
      (quitRing.material as THREE.MeshBasicMaterial).opacity = world.canSellFinalFire
        ? 0.55 + Math.sin(t * 12) * 0.2
        : 0.14;
    }

    if (this.bossStandee) {
      const flip = this.getScreenRightFlip(boss.pos, world.player.pos);
      const isFrozen = boss.freezeTimer > 0;
      const stride = isFrozen ? 0 : Math.abs(Math.sin(t * 10)) * 0.16;
      const tilt = isFrozen ? 0 : Math.sin(t * 10) * 0.1;
      this.bossStandee.position.y = stride;
      this.alignBillboard(this.bossStandee, flip, tilt, 1);

      const bMat = this.bossStandee.material as THREE.MeshStandardMaterial;
      if (boss.hitFlashTimer > 0) {
        bMat.map = this.bossFlashTex;
        bMat.emissive.setHex(0xffffff);
        bMat.emissiveIntensity = 0.92;
      } else if (isFrozen) {
        bMat.map = boss.phase === 2 ? this.bossP2Tex : this.bossP1Tex;
        bMat.emissive.setHex(0xa855f7);
        bMat.emissiveIntensity = 0.85;
      } else {
        bMat.map = boss.phase === 2 ? this.bossP2Tex : this.bossP1Tex;
        bMat.emissive.setHex(boss.phase === 2 ? 0xc026d3 : 0x4c1d95);
        bMat.emissiveIntensity = boss.phase === 2 ? 0.52 : 0.32;
      }
    }

    // Telegraph lane on ground before Boss Dash Charge
    if (boss.intent === 'TELEGRAPH_CHARGE') {
      if (!this.bossTelegraphMesh) {
        const laneGeo = new THREE.PlaneGeometry(boss.chargeLength, 2.0);
        laneGeo.translate(boss.chargeLength / 2, 0, 0);
        laneGeo.rotateX(-Math.PI / 2);
        const laneMat = new THREE.MeshBasicMaterial({
          color: 0xf43f5e,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        });
        this.bossTelegraphMesh = new THREE.Mesh(laneGeo, laneMat);
        this.scene.add(this.bossTelegraphMesh);
      }
      this.bossTelegraphMesh.visible = true;
      this.bossTelegraphMesh.position.set(boss.chargeOrigin.x, 0.04, boss.chargeOrigin.z);
      this.bossTelegraphMesh.rotation.y = -Math.atan2(boss.chargeDir.z, boss.chargeDir.x);
      (this.bossTelegraphMesh.material as THREE.MeshBasicMaterial).opacity =
        0.38 + Math.abs(Math.sin(t * 24)) * 0.36;
    } else if (this.bossTelegraphMesh) {
      this.bossTelegraphMesh.visible = false;
    }
  }

  private syncCompanion(world: GameWorldState, t: number): void {
    const comp = world.runState.isEndless ? world.runState.endlessLoadout.companionNpcId : null;
    if (!comp) {
      if (this.companionStandee) {
        this.disposeObjectGroup(this.companionStandee);
        this.companionStandee = null;
        this.currentCompanionKind = null;
      }
      return;
    }

    if (this.companionStandee && this.currentCompanionKind !== comp) {
      this.disposeObjectGroup(this.companionStandee);
      this.companionStandee = null;
    }

    if (!this.companionStandee) {
      this.currentCompanionKind = comp;
      this.companionStandee = createBillboardStandee(this.npcTexMap[comp], 1.35, 1.45, false);
      const mat = this.companionStandee.material as THREE.MeshStandardMaterial;
      mat.emissive.setHex(0xfacc15);
      mat.emissiveIntensity = 0.35;
      this.scene.add(this.companionStandee);
    }

    this.companionStandee.position.set(
      world.companionPos.x,
      0.15 + Math.sin(t * 6) * 0.08,
      world.companionPos.z,
    );
    const flip = this.getScreenRightFlip(world.companionPos, world.player.pos);
    this.alignBillboard(this.companionStandee, flip, Math.sin(t * 6) * 0.09, 1);
  }

  private syncNight6Contract(world: GameWorldState, t: number): void {
    if (world.phase !== 'NIGHT_6_CONTRACT' || !world.contractState) {
      if (this.contractGroup) {
        this.disposeObjectGroup(this.contractGroup);
        this.contractGroup = null;
        this.contractStandees.clear();
      }
      return;
    }

    if (!this.contractGroup) {
      const group = new THREE.Group();
      for (const cand of world.contractState.candidates) {
        const sub = new THREE.Group();
        sub.position.set(cand.pos.x, 0, cand.pos.z);

        const tex = this.npcTexMap[cand.npcId];
        const standee = createBillboardStandee(tex, 2.1, 2.2, false);
        const mat = standee.material as THREE.MeshStandardMaterial;
        mat.emissive.setHex(0xf59e0b);
        mat.emissiveIntensity = 0.45;
        sub.add(standee);

        const ringGeo = new THREE.RingGeometry(
          CONTRACT_RING_INTERACT_RADIUS - 0.14,
          CONTRACT_RING_INTERACT_RADIUS,
          48,
        );
        ringGeo.rotateX(-Math.PI / 2);
        const ring = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
          }),
        );
        ring.position.y = 0.03;
        sub.add(ring);

        const discGeo = new THREE.CircleGeometry(CONTRACT_RING_INTERACT_RADIUS, 48);
        discGeo.rotateX(-Math.PI / 2);
        const disc = new THREE.Mesh(
          discGeo,
          new THREE.MeshBasicMaterial({
            color: 0xfacc15,
            transparent: true,
            opacity: 0.15,
            side: THREE.DoubleSide,
          }),
        );
        disc.position.y = 0.02;
        sub.add(disc);

        const spot = new THREE.PointLight(0xfde047, 14, 8.5, 1.5);
        spot.position.set(0, 2.4, 0);
        sub.add(spot);

        group.add(sub);
        this.contractStandees.set(cand.npcId, { standee, disc });
      }
      this.contractGroup = group;
      this.scene.add(group);
    }

    for (const cand of world.contractState.candidates) {
      const entry = this.contractStandees.get(cand.npcId);
      if (!entry) continue;
      const flip = this.getScreenRightFlip(cand.pos, world.player.pos);
      this.alignBillboard(entry.standee, flip, Math.sin(t * 4 + cand.pos.x) * 0.05, 1);
      (entry.disc.material as THREE.MeshBasicMaterial).opacity = cand.playerNear
        ? 0.34 + Math.sin(t * 9) * 0.08
        : 0.13;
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
        standee.geometry.dispose();
        (standee.material as THREE.Material).dispose();
        this.woodStandees.delete(id);
      }
    }
  }

  private syncNpc(world: GameWorldState, t: number): void {
    if (!world.activeNpc) {
      if (this.npcGroup) {
        this.disposeObjectGroup(this.npcGroup);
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
      this.disposeObjectGroup(this.npcGroup);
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
      const flip = this.getScreenRightFlip(world.activeNpc.pos, world.player.pos);
      this.alignBillboard(this.npcStandee, flip, Math.sin(t * 4.5) * 0.05, 1);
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

    // 2. Shockwaves (Gold / Fire / Crimson / Purple)
    const waveIds = new Set<number>();
    for (const w of world.shockwaves) {
      waveIds.add(w.id);
      let mesh = this.shockwaveMeshes.get(w.id);
      if (!mesh) {
        const geo = new THREE.RingGeometry(0.75, 1.0, 48);
        geo.rotateX(-Math.PI / 2);
        const hex =
          w.color === 'gold'
            ? 0xfacc15
            : w.color === 'crimson'
              ? 0xef4444
              : w.color === 'purple'
                ? 0xc084fc
                : 0xfb923c;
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

    // 4. Shadow Slow Zones (u_2_2)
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

    // 5. Ultimate Ash Meteors (ult_ash_meteor)
    const meteorIds = new Set<number>();
    for (const m of world.meteors) {
      meteorIds.add(m.id);
      let entry = this.meteorGroups.get(m.id);
      if (!entry) {
        const root = new THREE.Group();
        root.position.set(m.pos.x, 0, m.pos.z);

        const standee = createBillboardStandee(this.meteorTex, 1.9, 1.9, true);
        root.add(standee);

        const ringGeo = new THREE.CircleGeometry(m.radius, 36);
        ringGeo.rotateX(-Math.PI / 2);
        const ring = new THREE.Mesh(
          ringGeo,
          new THREE.MeshBasicMaterial({
            color: 0xf97316,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
          }),
        );
        ring.position.y = 0.035;
        root.add(ring);

        entry = { root, standee, ring };
        this.meteorGroups.set(m.id, entry);
        this.scene.add(root);
      }

      if (!m.exploded) {
        const fallRatio = Math.max(0, m.delayTimer / Math.max(0.05, m.maxDelay));
        entry.standee.visible = true;
        entry.standee.position.y = 0.3 + fallRatio * 10.5;
        this.alignBillboard(entry.standee, 1, t * 8, 1);
        (entry.ring.material as THREE.MeshBasicMaterial).opacity = 0.28 + (1 - fallRatio) * 0.4;
      } else {
        entry.standee.visible = false;
        (entry.ring.material as THREE.MeshBasicMaterial).opacity = Math.max(
          0,
          m.impactTimer * 0.9,
        );
      }
    }
    for (const [id, entry] of this.meteorGroups.entries()) {
      if (!meteorIds.has(id)) {
        this.scene.remove(entry.root);
        entry.standee.geometry.dispose();
        entry.ring.geometry.dispose();
        (entry.ring.material as THREE.Material).dispose();
        this.meteorGroups.delete(id);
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
    this.bossP1Tex.dispose();
    this.bossP2Tex.dispose();
    this.bossFlashTex.dispose();
    this.meteorTex.dispose();
    this.projTex.dispose();
    this.woodTex.dispose();
    for (const p of this.perimeterProps) {
      this.disposeObjectGroup(p);
    }
    for (const f of this.fireFrames) f.dispose();
    for (const k of Object.keys(this.npcTexMap) as TraderNpcId[]) {
      this.npcTexMap[k].dispose();
    }
    for (const k of Object.keys(this.enemyTexMap) as EnemyKind[]) {
      this.enemyTexMap[k].dispose();
      this.enemyFlashTexMap[k].dispose();
    }
    this.renderer.dispose();
  }
}
