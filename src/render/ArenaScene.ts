import * as THREE from 'three';
import { ARENA_RADIUS, CAMPFIRE_COLLISION_RADIUS } from '../core/constants.ts';
import type { PlayerBody, PlayerRunState } from '../core/types.ts';
import { getAtmosphereForNight } from '../data/atmosphere.ts';
import {
  createCampfireFrames,
  createGroundTexture,
  createPlayerTexture,
} from './spriteGenerator.ts';

interface DashGhost {
  mesh: THREE.Mesh;
  life: number;
}

/**
 * Three.js 2.5D isometric/3-4 arena renderer with shadow-casting pixel billboards
 * and dynamic central campfire PointLight + FogExp2.
 */
export class ArenaScene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly ambientLight: THREE.AmbientLight;
  private readonly fireLight: THREE.PointLight;
  private readonly fireMesh: THREE.Mesh;
  private readonly fireFrames: THREE.CanvasTexture[];
  private readonly fireMaterial: THREE.MeshBasicMaterial;
  private readonly playerMesh: THREE.Mesh;
  private readonly lightRingMesh: THREE.Mesh;
  private readonly playerTexture: THREE.CanvasTexture;
  private readonly groundTexture: THREE.CanvasTexture;
  private readonly dashGhosts: DashGhost[] = [];

  private elapsed = 0;
  private ghostSpawnAccum = 0;
  private readonly cameraOffset = new THREE.Vector3(0, 12.2, 12.2);
  private readonly cameraTarget = new THREE.Vector3(0, 0, 0);

  constructor(container: HTMLElement) {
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
    this.scene.fog = new THREE.FogExp2(preset.fogColor, preset.fogDensity);

    const aspect = container.clientWidth / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(45, aspect, 0.1, 100);
    this.camera.position.copy(this.cameraOffset);
    this.camera.lookAt(this.cameraTarget);

    this.ambientLight = new THREE.AmbientLight(preset.ambientColor, preset.ambientIntensity);
    this.scene.add(this.ambientLight);

    this.fireLight = new THREE.PointLight(preset.fireLightColor, 38, 22, 1.5);
    this.fireLight.position.set(0, 1.9, 0);
    this.fireLight.castShadow = true;
    this.fireLight.shadow.mapSize.set(1024, 1024);
    this.fireLight.shadow.bias = -0.0015;
    this.fireLight.shadow.camera.near = 0.4;
    this.fireLight.shadow.camera.far = 24;
    this.scene.add(this.fireLight);

    // Circular stone/ash floor
    this.groundTexture = createGroundTexture();
    const groundGeo = new THREE.CircleGeometry(ARENA_RADIUS, 48);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: this.groundTexture,
      color: preset.groundTint,
      roughness: 0.95,
      metalness: 0.05,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    this.scene.add(groundMesh);

    // Outer arena border ring
    const borderGeo = new THREE.RingGeometry(ARENA_RADIUS - 0.18, ARENA_RADIUS + 0.2, 48);
    borderGeo.rotateX(-Math.PI / 2);
    const borderMat = new THREE.MeshBasicMaterial({
      color: 0x2d3f59,
      side: THREE.DoubleSide,
    });
    const borderMesh = new THREE.Mesh(borderGeo, borderMat);
    borderMesh.position.y = 0.02;
    this.scene.add(borderMesh);

    // Subtle safe fire radius guide around center
    const lightRingGeo = new THREE.RingGeometry(
      CAMPFIRE_COLLISION_RADIUS + 0.05,
      CAMPFIRE_COLLISION_RADIUS + 0.14,
      36,
    );
    lightRingGeo.rotateX(-Math.PI / 2);
    const lightRingMat = new THREE.MeshBasicMaterial({
      color: 0xff8a3d,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    });
    this.lightRingMesh = new THREE.Mesh(lightRingGeo, lightRingMat);
    this.lightRingMesh.position.y = 0.02;
    this.scene.add(this.lightRingMesh);

    // Low-poly perimeter dead trees & toll posts for depth
    this.buildPerimeterProps();

    // Central campfire stone base + animated 2.5D billboard flame
    const pitGeo = new THREE.CylinderGeometry(0.85, 1.05, 0.25, 10);
    const pitMat = new THREE.MeshStandardMaterial({ color: 0x2d313b, roughness: 0.95 });
    const pitMesh = new THREE.Mesh(pitGeo, pitMat);
    pitMesh.position.y = 0.12;
    pitMesh.castShadow = true;
    pitMesh.receiveShadow = true;
    this.scene.add(pitMesh);

    this.fireFrames = createCampfireFrames();
    this.fireMaterial = new THREE.MeshBasicMaterial({
      map: this.fireFrames[0],
      transparent: true,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
    });
    this.fireMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.75), this.fireMaterial);
    this.fireMesh.position.set(0, 0.92, 0);
    this.scene.add(this.fireMesh);

    // Player 2.5D pixel billboard
    this.playerTexture = createPlayerTexture();
    const playerMat = new THREE.MeshStandardMaterial({
      map: this.playerTexture,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.9,
      metalness: 0.05,
    });
    this.playerMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), playerMat);
    this.playerMesh.position.set(0, 0.72, 3.5);
    this.playerMesh.castShadow = true;
    this.scene.add(this.playerMesh);
  }

  private buildPerimeterProps(): void {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1e222b, roughness: 1 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x2a2f3d, roughness: 0.9 });
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0x5c85b8 });

    const propCount = 12;
    for (let i = 0; i < propCount; i++) {
      const angle = (i / propCount) * Math.PI * 2;
      const dist = ARENA_RADIUS + 0.9 + (i % 2) * 0.8;
      const x = Math.cos(angle) * dist;
      const z = Math.sin(angle) * dist;

      if (i % 3 === 0) {
        // Crooked underworld toll-lamp post
        const group = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.7, 6), postMat);
        pole.position.y = 1.35;
        pole.castShadow = true;
        group.add(pole);

        const lantern = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.35, 0.28), lanternMat);
        lantern.position.set(0, 2.65, 0);
        group.add(lantern);

        group.position.set(x, 0, z);
        this.scene.add(group);
      } else {
        // Minimal dead tree silhouette
        const tree = new THREE.Group();
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 2.2, 5), trunkMat);
        trunk.position.y = 1.1;
        trunk.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
        trunk.castShadow = true;
        tree.add(trunk);

        const branch = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.4, 5), trunkMat);
        branch.position.y = 2.3;
        branch.castShadow = true;
        tree.add(branch);

        tree.position.set(x, 0, z);
        this.scene.add(tree);
      }
    }
  }

  public update(body: PlayerBody, runState: PlayerRunState, dt: number): void {
    this.elapsed += dt;

    // Flicker campfire sprite & PointLight intensity proportionally to fireLevel
    const frameIndex = Math.floor(this.elapsed * 8) % this.fireFrames.length;
    this.fireMaterial.map = this.fireFrames[frameIndex];
    this.fireMaterial.needsUpdate = true;

    const fireRatio = Math.max(0.08, runState.fireLevel / 100);
    const flicker = Math.sin(this.elapsed * 14) * 1.4 + Math.cos(this.elapsed * 23) * 0.9;
    this.fireLight.intensity = 38 * fireRatio + flicker;
    this.fireLight.distance = 22 * (0.4 + 0.6 * fireRatio);

    // Subtle player walk bob & dash squash/stretch
    const bob = body.isMoving && body.dashTimer <= 0 ? Math.abs(Math.sin(this.elapsed * 14)) * 0.09 : 0;
    this.playerMesh.position.set(body.pos.x, 0.72 + bob, body.pos.z);

    // Billboard orientation facing the tilted 45° camera, flipped horizontally by facingX
    this.playerMesh.quaternion.copy(this.camera.quaternion);
    this.playerMesh.scale.set(body.facingX, body.dashTimer > 0 ? 0.92 : 1.0, 1);

    this.fireMesh.quaternion.copy(this.camera.quaternion);

    // Spawn brief dash afterimages while dashing
    if (body.dashTimer > 0) {
      this.ghostSpawnAccum += dt;
      if (this.ghostSpawnAccum >= 0.03) {
        this.ghostSpawnAccum = 0;
        this.spawnDashGhost(body);
      }
    } else {
      this.ghostSpawnAccum = 0.03;
    }

    this.updateDashGhosts(dt);

    // Smooth camera follow clamped partially toward the central campfire
    const desiredTargetX = body.pos.x * 0.45;
    const desiredTargetZ = body.pos.z * 0.45;
    const followLerp = 1 - Math.exp(-8 * dt);
    this.cameraTarget.x += (desiredTargetX - this.cameraTarget.x) * followLerp;
    this.cameraTarget.z += (desiredTargetZ - this.cameraTarget.z) * followLerp;

    this.camera.position.set(
      this.cameraTarget.x + this.cameraOffset.x,
      this.cameraOffset.y,
      this.cameraTarget.z + this.cameraOffset.z,
    );
    this.camera.lookAt(this.cameraTarget);

    this.renderer.render(this.scene, this.camera);
  }

  private spawnDashGhost(body: PlayerBody): void {
    const ghostMat = new THREE.MeshBasicMaterial({
      map: this.playerTexture,
      color: 0x8fd3ff,
      transparent: true,
      opacity: 0.45,
      alphaTest: 0.2,
      side: THREE.DoubleSide,
    });
    const ghostMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.45), ghostMat);
    ghostMesh.position.copy(this.playerMesh.position);
    ghostMesh.quaternion.copy(this.camera.quaternion);
    ghostMesh.scale.set(body.facingX, 1, 1);
    this.scene.add(ghostMesh);
    this.dashGhosts.push({ mesh: ghostMesh, life: 0.18 });
  }

  private updateDashGhosts(dt: number): void {
    for (let i = this.dashGhosts.length - 1; i >= 0; i--) {
      const ghost = this.dashGhosts[i];
      ghost.life -= dt;
      if (ghost.life <= 0) {
        this.scene.remove(ghost.mesh);
        ghost.mesh.geometry.dispose();
        (ghost.mesh.material as THREE.Material).dispose();
        this.dashGhosts.splice(i, 1);
      } else {
        (ghost.mesh.material as THREE.MeshBasicMaterial).opacity = (ghost.life / 0.18) * 0.45;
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
    this.playerTexture.dispose();
    for (const frame of this.fireFrames) {
      frame.dispose();
    }
    this.renderer.dispose();
  }
}
