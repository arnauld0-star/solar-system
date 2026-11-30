import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  computeAxialRotation,
  computeMoonPosition,
  computeOrbitalPosition,
  sampleOrbitPath,
} from '../simulation/orbitalMechanics';
import {
  createAtmosphereMaterial,
  createSunCoronaMaterial,
  updateSunCoronaMaterial,
} from '../shaders/spaceShaders';
import {
  createPlanetTexture,
  createRingTexture,
} from '../textures/proceduralTextures';
import type {
  CelestialBodySpec,
  ISolarScene,
  ProjectedLabel,
  SimulationState,
} from '../types/solar';
import {
  applyTargetDelta,
  computeCameraFocusPose,
  DEFAULT_OVERVIEW_POSITION,
  DEFAULT_OVERVIEW_TARGET,
  easeOutCubic,
  getEffectiveFramingRadius,
  projectWorldToScreen,
} from './projection';
import { createStarfield } from './starfield';

export interface CreateSolarSceneOptions {
  container: HTMLElement;
  bodies: readonly CelestialBodySpec[];
  onSelectBody: (bodyId: string | null) => void;
}

interface BodySceneEntry {
  spec: CelestialBodySpec;
  root: THREE.Group;
  planetMesh: THREE.Mesh;
  atmosphereMesh: THREE.Mesh | null;
  ringMesh: THREE.Mesh | null;
  moonMesh: THREE.Mesh | null;
  moonOrbitLine: THREE.LineLoop | null;
  orbitLine: THREE.LineLoop | null;
  orbitMaterial: THREE.LineBasicMaterial | null;
  baseOrbitColor: THREE.Color;
  selectedOrbitColor: THREE.Color;
}

interface CameraTransition {
  targetBodyId: string | null;
  elapsed: number;
  duration: number;
  startPosition: THREE.Vector3;
  endPosition: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
}

const CLICK_DRAG_THRESHOLD_PX = 6;
const FOCUS_TRANSITION_DURATION_SEC = 0.85;
const OVERVIEW_MIN_DISTANCE = 4;

function disableRaycast(): void {
  // Intentionally empty: only invisible hit spheres participate in body picking.
}

function buildMoonOrbitPoints(
  moon: NonNullable<CelestialBodySpec['moon']>,
  segments = 96,
): THREE.Vector3[] {
  const points: THREE.Vector3[] = [];
  const fullTurn = Math.PI * 2;
  const speed = moon.orbitalSpeedRadPerSec || 1;
  const period = fullTurn / Math.abs(speed);

  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * period;
    const pos = computeMoonPosition(moon, t);
    points.push(new THREE.Vector3(pos.x, pos.y, pos.z));
  }
  return points;
}

/**
 * Crée et pilote la scène WebGL Three.js du Système solaire :
 * astres texturés, atmosphères Fresnel, couronne solaire, champ d'étoiles,
 * orbites elliptiques, raycasting robuste et suivi orbital dynamique de la caméra.
 */
export function createSolarScene(options: CreateSolarSceneOptions): ISolarScene {
  const { container, bodies, onSelectBody } = options;

  let viewportWidth = Math.max(1, container.clientWidth || window.innerWidth || 1280);
  let viewportHeight = Math.max(1, container.clientHeight || window.innerHeight || 720);
  const pixelRatio = Math.min(2, Math.max(1, window.devicePixelRatio || 1));

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(viewportWidth, viewportHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.cursor = 'grab';
  container.appendChild(renderer.domElement);

  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050c);

  const camera = new THREE.PerspectiveCamera(
    45,
    viewportWidth / viewportHeight,
    0.1,
    1600,
  );
  camera.position.set(
    DEFAULT_OVERVIEW_POSITION.x,
    DEFAULT_OVERVIEW_POSITION.y,
    DEFAULT_OVERVIEW_POSITION.z,
  );

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(
    DEFAULT_OVERVIEW_TARGET.x,
    DEFAULT_OVERVIEW_TARGET.y,
    DEFAULT_OVERVIEW_TARGET.z,
  );
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = true;
  controls.minDistance = OVERVIEW_MIN_DISTANCE;
  controls.maxDistance = 320;
  controls.minPolarAngle = 0.08;
  controls.maxPolarAngle = Math.PI * 0.92;
  controls.update();

  // Éclairage solaire central sans atténuation excessive + lumière d'appoint douce
  const sunLight = new THREE.PointLight(0xfff4df, 3.3, 0, 0.12);
  sunLight.position.set(0, 0, 0);
  scene.add(sunLight);

  const ambientLight = new THREE.AmbientLight(0x415686, 0.44);
  scene.add(ambientLight);

  const hemisphereLight = new THREE.HemisphereLight(0x5d76ab, 0x161f36, 0.24);
  scene.add(hemisphereLight);

  const starfield = createStarfield(pixelRatio);
  scene.add(starfield.group);

  const orbitsGroup = new THREE.Group();
  orbitsGroup.name = 'orbital-paths';
  scene.add(orbitsGroup);

  const disposableGeometries: THREE.BufferGeometry[] = [];
  const disposableMaterials: THREE.Material[] = [];
  const disposableTextures: THREE.Texture[] = [];

  const pickTargets: THREE.Object3D[] = [];
  const pickTargetToBodyId = new Map<THREE.Object3D, string>();
  const bodyEntries: BodySceneEntry[] = [];
  const bodyEntriesById = new Map<string, BodySceneEntry>();

  let sunCoronaMaterial: THREE.ShaderMaterial | null = null;

  for (const spec of bodies) {
    const root = new THREE.Group();
    root.name = `body-${spec.id}`;
    const initialPos = computeOrbitalPosition(spec, 0);
    root.position.set(initialPos.x, initialPos.y, initialPos.z);
    scene.add(root);

    const axialGroup = new THREE.Group();
    axialGroup.rotation.z = THREE.MathUtils.degToRad(spec.axialTiltDeg);
    root.add(axialGroup);

    const segments =
      spec.category === 'star' || spec.visualRadius >= 1.5 ? 64 : 48;
    const sphereGeometry = new THREE.SphereGeometry(
      spec.visualRadius,
      segments,
      Math.round(segments * 0.75),
    );
    disposableGeometries.push(sphereGeometry);

    const surfaceTexture = createPlanetTexture(spec.texturePreset, maxAnisotropy);
    disposableTextures.push(surfaceTexture);

    let planetMaterial: THREE.Material;
    if (spec.category === 'star') {
      planetMaterial = new THREE.MeshBasicMaterial({
        map: surfaceTexture,
      });
    } else {
      const roughness =
        spec.category === 'terrestrial'
          ? spec.id === 'earth'
            ? 0.62
            : 0.84
          : 0.72;
      planetMaterial = new THREE.MeshStandardMaterial({
        map: surfaceTexture,
        roughness,
        metalness: 0.04,
      });
    }
    disposableMaterials.push(planetMaterial);

    const planetMesh = new THREE.Mesh(sphereGeometry, planetMaterial);
    planetMesh.raycast = disableRaycast;
    axialGroup.add(planetMesh);

    if (spec.category === 'star') {
      const coronaGeometry = new THREE.SphereGeometry(
        spec.visualRadius * 1.48,
        48,
        36,
      );
      const coronaMaterial = createSunCoronaMaterial();
      disposableGeometries.push(coronaGeometry);
      disposableMaterials.push(coronaMaterial);
      sunCoronaMaterial = coronaMaterial;

      const coronaMesh = new THREE.Mesh(coronaGeometry, coronaMaterial);
      coronaMesh.raycast = disableRaycast;
      root.add(coronaMesh);
    }

    let atmosphereMesh: THREE.Mesh | null = null;
    if (spec.atmosphereColor) {
      const atmoGeometry = new THREE.SphereGeometry(
        spec.visualRadius * 1.11,
        48,
        36,
      );
      const atmoMaterial = createAtmosphereMaterial(spec.atmosphereColor);
      disposableGeometries.push(atmoGeometry);
      disposableMaterials.push(atmoMaterial);

      atmosphereMesh = new THREE.Mesh(atmoGeometry, atmoMaterial);
      atmosphereMesh.raycast = disableRaycast;
      root.add(atmosphereMesh);
    }

    let ringMesh: THREE.Mesh | null = null;
    if (spec.ring) {
      const innerR = spec.visualRadius * spec.ring.innerRadiusRatio;
      const outerR = spec.visualRadius * spec.ring.outerRadiusRatio;
      const ringGeometry = new THREE.RingGeometry(innerR, outerR, 128, 2);
      const ringTexture = createRingTexture(spec.ring, maxAnisotropy);
      const ringMaterial = new THREE.MeshStandardMaterial({
        map: ringTexture,
        emissive: new THREE.Color(0xfff4dc),
        emissiveMap: ringTexture,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: spec.ring.opacity,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.02,
        depthWrite: false,
      });
      disposableGeometries.push(ringGeometry);
      disposableTextures.push(ringTexture);
      disposableMaterials.push(ringMaterial);

      const ringPivot = new THREE.Group();
      ringPivot.rotation.z = THREE.MathUtils.degToRad(spec.ring.tiltDeg);
      root.add(ringPivot);

      ringMesh = new THREE.Mesh(ringGeometry, ringMaterial);
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.raycast = disableRaycast;
      ringPivot.add(ringMesh);
    }

    let moonMesh: THREE.Mesh | null = null;
    let moonOrbitLine: THREE.LineLoop | null = null;
    if (spec.moon) {
      const moonGeom = new THREE.SphereGeometry(spec.moon.visualRadius, 32, 24);
      const moonTex = createPlanetTexture(spec.moon.texturePreset, maxAnisotropy);
      const moonMat = new THREE.MeshStandardMaterial({
        map: moonTex,
        roughness: 0.9,
        metalness: 0.02,
      });
      disposableGeometries.push(moonGeom);
      disposableTextures.push(moonTex);
      disposableMaterials.push(moonMat);

      moonMesh = new THREE.Mesh(moonGeom, moonMat);
      const initialMoonPos = computeMoonPosition(spec.moon, 0);
      moonMesh.position.set(initialMoonPos.x, initialMoonPos.y, initialMoonPos.z);
      moonMesh.raycast = disableRaycast;
      root.add(moonMesh);

      const moonOrbitGeom = new THREE.BufferGeometry().setFromPoints(
        buildMoonOrbitPoints(spec.moon),
      );
      const moonOrbitMat = new THREE.LineBasicMaterial({
        color: 0x94a3b8,
        transparent: true,
        opacity: 0.22,
      });
      disposableGeometries.push(moonOrbitGeom);
      disposableMaterials.push(moonOrbitMat);

      moonOrbitLine = new THREE.LineLoop(moonOrbitGeom, moonOrbitMat);
      moonOrbitLine.raycast = disableRaycast;
      root.add(moonOrbitLine);
    }

    // Zone de clic invisible généreuse pour rendre les petites planètes faciles à sélectionner
    const hitRadius = Math.max(spec.visualRadius * 1.45, 1.35);
    const hitGeometry = new THREE.SphereGeometry(hitRadius, 16, 12);
    const hitMaterial = new THREE.MeshBasicMaterial({ visible: false });
    disposableGeometries.push(hitGeometry);
    disposableMaterials.push(hitMaterial);

    const hitMesh = new THREE.Mesh(hitGeometry, hitMaterial);
    hitMesh.name = `pick-${spec.id}`;
    root.add(hitMesh);
    pickTargets.push(hitMesh);
    pickTargetToBodyId.set(hitMesh, spec.id);

    const baseOrbitColor = new THREE.Color(spec.accentColor);
    const selectedOrbitColor = baseOrbitColor.clone().lerp(new THREE.Color(0xffffff), 0.35);

    let orbitLine: THREE.LineLoop | null = null;
    let orbitMaterial: THREE.LineBasicMaterial | null = null;
    if (spec.semiMajorAxis > 0) {
      const sampled = sampleOrbitPath(spec, 224);
      const loopPoints = sampled.length > 1 ? sampled.slice(0, -1) : sampled;
      const orbitGeom = new THREE.BufferGeometry().setFromPoints(
        loopPoints.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z)),
      );
      orbitMaterial = new THREE.LineBasicMaterial({
        color: baseOrbitColor.clone(),
        transparent: true,
        opacity: 0.24,
      });
      disposableGeometries.push(orbitGeom);
      disposableMaterials.push(orbitMaterial);

      orbitLine = new THREE.LineLoop(orbitGeom, orbitMaterial);
      orbitLine.raycast = disableRaycast;
      orbitsGroup.add(orbitLine);
    }

    const entry: BodySceneEntry = {
      spec,
      root,
      planetMesh,
      atmosphereMesh,
      ringMesh,
      moonMesh,
      moonOrbitLine,
      orbitLine,
      orbitMaterial,
      baseOrbitColor,
      selectedOrbitColor,
    };
    bodyEntries.push(entry);
    bodyEntriesById.set(spec.id, entry);
  }

  let focusedBodyId: string | null = null;
  let activeTransition: CameraTransition | null = null;
  let elapsedVisualSeconds = 0;

  // Interrompt uniquement la glissade d'approche quand l'utilisateur prend la main,
  // tout en conservant le suivi continu de l'astre focalisé.
  const handleControlsStart = (): void => {
    activeTransition = null;
  };
  controls.addEventListener('start', handleControlsStart);

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let activePointerId: number | null = null;
  let pointerDownClientX = 0;
  let pointerDownClientY = 0;
  let isDisposed = false;

  const updatePointerNdc = (clientX: number, clientY: number): boolean => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) {
      return false;
    }
    pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    return true;
  };

  const handlePointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    activePointerId = event.pointerId;
    pointerDownClientX = event.clientX;
    pointerDownClientY = event.clientY;
    renderer.domElement.style.cursor = 'grabbing';
  };

  const handlePointerMove = (event: PointerEvent): void => {
    if (activePointerId !== null) {
      return;
    }
    if (!updatePointerNdc(event.clientX, event.clientY)) {
      return;
    }
    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    renderer.domElement.style.cursor = hits.length > 0 ? 'pointer' : 'grab';
  };

  const handlePointerUp = (event: PointerEvent): void => {
    if (event.pointerId !== activePointerId) {
      return;
    }
    const dragDistance = Math.hypot(
      event.clientX - pointerDownClientX,
      event.clientY - pointerDownClientY,
    );
    activePointerId = null;

    if (dragDistance >= CLICK_DRAG_THRESHOLD_PX) {
      renderer.domElement.style.cursor = 'grab';
      return;
    }

    if (!updatePointerNdc(event.clientX, event.clientY)) {
      renderer.domElement.style.cursor = 'grab';
      return;
    }

    raycaster.setFromCamera(pointerNdc, camera);
    const hits = raycaster.intersectObjects(pickTargets, false);
    if (hits.length > 0) {
      const hitBodyId = pickTargetToBodyId.get(hits[0].object);
      if (hitBodyId) {
        onSelectBody(hitBodyId);
      }
      renderer.domElement.style.cursor = 'pointer';
    } else {
      // Un clic dans le vide ne désélectionne pas accidentellement l'astre actif.
      renderer.domElement.style.cursor = 'grab';
    }
  };

  const handlePointerCancel = (): void => {
    activePointerId = null;
    renderer.domElement.style.cursor = 'grab';
  };

  renderer.domElement.addEventListener('pointerdown', handlePointerDown);
  renderer.domElement.addEventListener('pointermove', handlePointerMove);
  renderer.domElement.addEventListener('pointerup', handlePointerUp);
  renderer.domElement.addEventListener('pointercancel', handlePointerCancel);

  function focusBody(bodyId: string | null): void {
    if (isDisposed) {
      return;
    }

    if (bodyId === null) {
      focusedBodyId = null;
      controls.minDistance = OVERVIEW_MIN_DISTANCE;
      activeTransition = {
        targetBodyId: null,
        elapsed: 0,
        duration: FOCUS_TRANSITION_DURATION_SEC,
        startPosition: camera.position.clone(),
        endPosition: new THREE.Vector3(
          DEFAULT_OVERVIEW_POSITION.x,
          DEFAULT_OVERVIEW_POSITION.y,
          DEFAULT_OVERVIEW_POSITION.z,
        ),
        startTarget: controls.target.clone(),
        endTarget: new THREE.Vector3(
          DEFAULT_OVERVIEW_TARGET.x,
          DEFAULT_OVERVIEW_TARGET.y,
          DEFAULT_OVERVIEW_TARGET.z,
        ),
      };
      return;
    }

    const entry = bodyEntriesById.get(bodyId);
    if (!entry) {
      return;
    }

    focusedBodyId = bodyId;
    controls.minDistance = Math.max(
      1.8,
      getEffectiveFramingRadius(entry.spec) * 1.55,
    );

    const bodyPos = {
      x: entry.root.position.x,
      y: entry.root.position.y,
      z: entry.root.position.z,
    };
    const pose = computeCameraFocusPose(bodyPos, entry.spec);

    activeTransition = {
      targetBodyId: bodyId,
      elapsed: 0,
      duration: FOCUS_TRANSITION_DURATION_SEC,
      startPosition: camera.position.clone(),
      endPosition: new THREE.Vector3(
        pose.position.x,
        pose.position.y,
        pose.position.z,
      ),
      startTarget: controls.target.clone(),
      endTarget: new THREE.Vector3(
        pose.target.x,
        pose.target.y,
        pose.target.z,
      ),
    };
  }

  function setOrbitsVisible(visible: boolean): void {
    orbitsGroup.visible = visible;
    for (const entry of bodyEntries) {
      if (entry.moonOrbitLine) {
        entry.moonOrbitLine.visible = visible;
      }
    }
  }

  function resize(width: number, height: number): void {
    if (isDisposed) {
      return;
    }
    viewportWidth = Math.max(1, Math.floor(width));
    viewportHeight = Math.max(1, Math.floor(height));
    camera.aspect = viewportWidth / viewportHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(viewportWidth, viewportHeight, false);
  }

  function update(dtSeconds: number, simState: SimulationState): ProjectedLabel[] {
    if (isDisposed) {
      return [];
    }

    const safeDt = Number.isFinite(dtSeconds)
      ? Math.min(0.1, Math.max(0, dtSeconds))
      : 0;
    elapsedVisualSeconds += safeDt;

    starfield.update(elapsedVisualSeconds);
    if (sunCoronaMaterial) {
      updateSunCoronaMaterial(sunCoronaMaterial, elapsedVisualSeconds);
    }

    setOrbitsVisible(simState.showOrbits);

    for (const entry of bodyEntries) {
      const prevPos = {
        x: entry.root.position.x,
        y: entry.root.position.y,
        z: entry.root.position.z,
      };
      const nextPos = computeOrbitalPosition(
        entry.spec,
        simState.elapsedSimSeconds,
      );

      entry.root.position.set(nextPos.x, nextPos.y, nextPos.z);
      entry.planetMesh.rotation.y = computeAxialRotation(
        entry.spec,
        simState.elapsedSimSeconds,
      );

      if (entry.moonMesh && entry.spec.moon) {
        const moonPos = computeMoonPosition(
          entry.spec.moon,
          simState.elapsedSimSeconds,
        );
        entry.moonMesh.position.set(moonPos.x, moonPos.y, moonPos.z);
        entry.moonMesh.rotation.y = -Math.atan2(moonPos.z, moonPos.x);
      }

      if (entry.orbitMaterial) {
        const isSelected = entry.spec.id === simState.selectedBodyId;
        entry.orbitMaterial.opacity = isSelected ? 0.82 : 0.24;
        entry.orbitMaterial.color.copy(
          isSelected ? entry.selectedOrbitColor : entry.baseOrbitColor,
        );
      }

      if (focusedBodyId === entry.spec.id) {
        const tracked = applyTargetDelta(
          {
            x: camera.position.x,
            y: camera.position.y,
            z: camera.position.z,
          },
          {
            x: controls.target.x,
            y: controls.target.y,
            z: controls.target.z,
          },
          prevPos,
          nextPos,
        );

        camera.position.set(
          tracked.cameraPosition.x,
          tracked.cameraPosition.y,
          tracked.cameraPosition.z,
        );
        controls.target.set(
          tracked.controlsTarget.x,
          tracked.controlsTarget.y,
          tracked.controlsTarget.z,
        );

        if (
          activeTransition &&
          activeTransition.targetBodyId === focusedBodyId
        ) {
          const d = tracked.delta;
          activeTransition.startPosition.x += d.x;
          activeTransition.startPosition.y += d.y;
          activeTransition.startPosition.z += d.z;
          activeTransition.endPosition.x += d.x;
          activeTransition.endPosition.y += d.y;
          activeTransition.endPosition.z += d.z;
          activeTransition.startTarget.x += d.x;
          activeTransition.startTarget.y += d.y;
          activeTransition.startTarget.z += d.z;
          activeTransition.endTarget.x += d.x;
          activeTransition.endTarget.y += d.y;
          activeTransition.endTarget.z += d.z;
        }
      }
    }

    if (activeTransition) {
      activeTransition.elapsed += safeDt;
      const linearT = Math.min(
        1,
        activeTransition.elapsed / activeTransition.duration,
      );
      const easedT = easeOutCubic(linearT);

      camera.position.lerpVectors(
        activeTransition.startPosition,
        activeTransition.endPosition,
        easedT,
      );
      controls.target.lerpVectors(
        activeTransition.startTarget,
        activeTransition.endTarget,
        easedT,
      );

      // Neutralise l'inertie résiduelle pendant la transition programmée
      const prevDamping = controls.enableDamping;
      controls.enableDamping = false;
      controls.update();
      controls.enableDamping = prevDamping;

      if (linearT >= 1) {
        activeTransition = null;
      }
    } else {
      controls.update(safeDt);
    }

    renderer.render(scene, camera);

    const labels: ProjectedLabel[] = [];
    for (const entry of bodyEntries) {
      const labelWorldPos = {
        x: entry.root.position.x,
        y: entry.root.position.y + entry.spec.visualRadius * 1.15,
        z: entry.root.position.z,
      };
      const projected = projectWorldToScreen(
        labelWorldPos,
        camera,
        viewportWidth,
        viewportHeight,
      );
      labels.push({
        id: entry.spec.id,
        name: entry.spec.name,
        accentColor: entry.spec.accentColor,
        x: projected.x,
        y: projected.y,
        visible: projected.visible,
        distanceToCamera: projected.distanceToCamera,
        isSelected: entry.spec.id === simState.selectedBodyId,
      });
    }

    return labels;
  }

  function dispose(): void {
    if (isDisposed) {
      return;
    }
    isDisposed = true;

    renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
    renderer.domElement.removeEventListener('pointermove', handlePointerMove);
    renderer.domElement.removeEventListener('pointerup', handlePointerUp);
    renderer.domElement.removeEventListener('pointercancel', handlePointerCancel);
    controls.removeEventListener('start', handleControlsStart);
    controls.dispose();

    starfield.dispose();

    for (const geometry of disposableGeometries) {
      geometry.dispose();
    }
    for (const material of disposableMaterials) {
      material.dispose();
    }
    for (const texture of disposableTextures) {
      texture.dispose();
    }

    if (renderer.domElement.parentNode) {
      renderer.domElement.parentNode.removeChild(renderer.domElement);
    }
    renderer.dispose();
  }

  return {
    update,
    focusBody,
    setOrbitsVisible,
    resize,
    dispose,
  };
}
