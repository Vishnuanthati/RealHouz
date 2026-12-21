'use client';

import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { CatmullRomCurve3, Euler, MathUtils, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { OrbitControls as Controls } from 'three-stdlib';
import type { Design } from '@/lib/engine';
import type { CameraViewPreset } from './scene';
import { baySplit, entranceFraction } from './residence';

const REDESIGN_PERSPECTIVE_YAWS = [0, -0.26, 0.24, -0.16, 0.3, -0.22];

function computePresetGoal(
  preset: CameraViewPreset,
  span: number,
  targetY: number,
  aspect: number,
  redesignAngleOffset: number,
): { position: Vector3; target: Vector3 } {
  const target = new Vector3(0, preset === 'top' ? 0.2 : targetY, 0);
  const presetDirs: Record<CameraViewPreset, [number, number, number]> = {
    perspective: [0.79, 0.44, 1.24],
    front: [0, 0.16, 1],
    rear: [0, 0.16, -1],
    left: [-1, 0.16, 0],
    right: [1, 0.16, 0],
    top: [0, 1, 0.0012],
  };
  const rawDir = presetDirs[preset];

  const dir = new Vector3(...rawDir).normalize();
  if (preset === 'perspective' && redesignAngleOffset > 0) {
    const yawShift = REDESIGN_PERSPECTIVE_YAWS[redesignAngleOffset % REDESIGN_PERSPECTIVE_YAWS.length];
    dir.applyAxisAngle(new Vector3(0, 1, 0), yawShift);
  }

  const portraitScale = aspect > 0 && aspect < 1 ? Math.min(1.55, 1 / aspect) : 1;
  const distFactor =
    preset === 'perspective' ? 1.54 : preset === 'top' ? 1.68 : 1.72;
  const dist = span * distFactor * portraitScale;
  const position = target.clone().addScaledVector(dir, dist);
  return { position, target };
}

export function BuildingCamera({
  design,
  preset,
  span,
  targetY,
  walking,
  autoWalk = false,
  walkJumpTarget,
  onWalkProgress,
  redesignAngleOffset = 0,
  reset,
}: {
  design: Design;
  preset: CameraViewPreset;
  span: number;
  targetY: number;
  walking: boolean;
  autoWalk?: boolean;
  walkJumpTarget?: { progress: number; token: number } | null;
  onWalkProgress?: (progress: number) => void;
  redesignAngleOffset?: number;
  reset: number;
}) {
  const { camera, size, gl, invalidate } = useThree();
  const controls = useRef<Controls>(null);
  const firstMount = useRef(true);
  const gliding = useRef(false);
  const goalPos = useRef(new Vector3(16, 10, 22));
  const goalTarget = useRef(new Vector3(0, 2.5, 0));

  const progress = useRef(0);
  const destination = useRef(0);
  const yawOffset = useRef(0);
  const pitchOffset = useRef(0);
  const walkCadence = useRef(0);
  const lastReportedPct = useRef(-1);

  const { width: w, depth: d, floors, rotation, x, y: z, stilt, facadeVariant = 0, style } = design;
  const variant = ((facadeVariant % 6) + 6) % 6;
  const mirror = variant % 2 ? -1 : 1;
  const yaw = (rotation * Math.PI) / 180;
  const entry = w * entranceFraction(style, variant);
  const leftFrac = baySplit(style, variant) + 0.5;
  const wingCenterX = mirror * (-0.5 + leftFrac / 2) * w;

  const { path, gazePoints } = useMemo(() => {
    const base = stilt ? 2.7 : 0;
    const eyeY = 0.12 + base + 0.21 + 1.5;
    const upperEyeY = eyeY + 3.1;
    const hasUpper = floors >= 2;
    const toWorld = ([px, py, pz]: [number, number, number]) =>
      new Vector3(
        x + px * Math.cos(yaw) + pz * Math.sin(yaw),
        py,
        z + pz * Math.cos(yaw) - px * Math.sin(yaw),
      );

    const points: [number, number, number][] = [
      // 1. Entrance & Front Garden Approach
      [entry, 1.66, d * 0.5 + (stilt ? 5.2 : 3.95)],
      [entry, 1.7 + base * 0.42, d * 0.5 + (stilt ? 2.0 : 1.05)],
      // 2. Foyer & Living Lounge (Ground Floor)
      [entry, eyeY, d * 0.34],
      [entry, eyeY, d * 0.19],
      [mirror * (w * 0.11), eyeY, d * 0.08],
      // 3. Kitchen & Dining
      [mirror * (w * 0.04), eyeY, -d * 0.11],
      // 4. Master Bedroom Suite (Ground Floor)
      [mirror * (-w * 0.14), eyeY, -d * 0.16],
    ];

    if (hasUpper) {
      // 5. Ascend to 1st Floor Suite, Lounge & Balcony Overlook
      points.push(
        [mirror * (w * 0.04), eyeY + 1.6, d * 0.05],
        [wingCenterX * 0.45, upperEyeY, d * 0.04],
        [wingCenterX * 0.72, upperEyeY, d * 0.16],
        [entry, upperEyeY, d * 0.34],
        // 6. Garden & Outdoor Overlook
        [mirror * (w * 0.28), upperEyeY + 0.55, d * 0.58],
      );
    } else {
      // Single-floor: step out to rear/side Garden & Pool overlook
      points.push(
        [mirror * (w * 0.18), eyeY + 0.35, -d * 0.38],
        [mirror * (w * 0.32), eyeY + 0.85, -d * 0.58],
      );
    }

    const curve = new CatmullRomCurve3(
      points.map(toWorld),
      false,
      'centripetal',
    );

    return {
      path: curve,
      gazePoints: {
        living: toWorld([wingCenterX, eyeY - 0.28, d * 0.12]),
        kitchen: toWorld([mirror * (w * 0.24), eyeY - 0.26, -d * 0.28]),
        bedroom: toWorld([mirror * (-w * 0.26), eyeY - 0.28, -d * 0.3]),
        upper: toWorld([wingCenterX * 0.9, upperEyeY - 0.28, d * 0.1]),
        garden: toWorld([0, 0.8, 0]),
      },
    };
  }, [x, z, w, d, floors, entry, wingCenterX, mirror, yaw, stilt]);

  // Apply explicit waypoint jumps from Walkthrough HUD pills
  useEffect(() => {
    if (!walking || !walkJumpTarget) return;
    destination.current = MathUtils.clamp(walkJumpTarget.progress, 0, 1);
    yawOffset.current = 0;
    pitchOffset.current = 0;
    invalidate();
  }, [walking, walkJumpTarget, invalidate]);

  // Wake demand render loop immediately when hands-free autoWalk starts
  useEffect(() => {
    if (walking && autoWalk) {
      if (destination.current >= 0.98) {
        progress.current = 0;
        destination.current = 0.02;
      }
      invalidate();
    }
  }, [walking, autoWalk, invalidate]);

  // Configure FOV & trigger smooth preset camera transition (without snapping on Rotate 90°!)
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const safeW = Math.max(1, size.width);
    const safeH = Math.max(1, size.height);
    const aspect = safeW / safeH;

    camera.fov = walking ? (aspect < 1 ? 70 : 62) : 37;
    camera.near = 0.045;
    camera.updateProjectionMatrix();

    if (walking) {
      gliding.current = false;
      progress.current = 0;
      destination.current = 0.04;
      yawOffset.current = 0;
      pitchOffset.current = 0;
      lastReportedPct.current = -1;
      path.getPointAt(0, camera.position);
      const ahead = path.getPointAt(0.14);
      camera.lookAt(ahead);
      onWalkProgress?.(0);
      invalidate();
      return;
    }

    const { position, target } = computePresetGoal(
      preset,
      span,
      targetY,
      aspect,
      redesignAngleOffset,
    );
    goalPos.current.copy(position);
    goalTarget.current.copy(target);

    if (firstMount.current) {
      firstMount.current = false;
      camera.position.copy(position);
      camera.up.set(0, 1, 0);
      camera.lookAt(target);
      if (controls.current) {
        controls.current.target.copy(target);
        controls.current.update();
      }
      gliding.current = false;
    } else {
      camera.up.set(0, 1, 0);
      gliding.current = true;
    }
    invalidate();
    // Intentionally omit yaw, x, z so Rotate 90° and X/Y sliders rotate/shift the house in view without hijacking camera
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, walking, preset, reset, redesignAngleOffset]);

  // Re-frame smoothly if viewport aspect changes significantly while idle on initial view
  useEffect(() => {
    if (walking || !(camera instanceof PerspectiveCamera) || size.width < 1 || size.height < 1) return;
    if (controls.current && gliding.current) {
      const { position, target } = computePresetGoal(
        preset,
        span,
        targetY,
        size.width / size.height,
        redesignAngleOffset,
      );
      goalPos.current.copy(position);
      goalTarget.current.copy(target);
      invalidate();
    }
  }, [size.width, size.height, walking, camera, preset, span, targetY, redesignAngleOffset, invalidate]);

  // Cancel preset camera glide immediately when the user grabs or zooms the 3D view manually
  useEffect(() => {
    if (walking) return;
    const el = gl.domElement;
    const stopGlide = () => {
      gliding.current = false;
    };
    el.addEventListener('pointerdown', stopGlide, { passive: true });
    el.addEventListener('wheel', stopGlide, { passive: true });
    return () => {
      el.removeEventListener('pointerdown', stopGlide);
      el.removeEventListener('wheel', stopGlide);
    };
  }, [walking, gl]);

  // Interactive Scroll + Drag-to-Look + Keyboard Walkthrough Controller
  useEffect(() => {
    if (!walking) return;
    const el = gl.domElement;
    const oldTouch = el.style.touchAction;
    const oldCursor = el.style.cursor;
    el.style.touchAction = 'none';
    el.style.cursor = 'grab';
    el.tabIndex = 0;
    el.focus({ preventScroll: true });

    const move = (delta: number) => {
      destination.current = MathUtils.clamp(destination.current + delta, 0, 1);
      invalidate();
    };

    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 420 : 1);
      move(MathUtils.clamp(raw, -220, 220) / 1650);
    };

    let lastY: number | null = null;
    let lastX = 0;
    const down = (e: PointerEvent) => {
      lastY = e.clientY;
      lastX = e.clientX;
      el.style.cursor = 'grabbing';
      el.setPointerCapture(e.pointerId);
    };
    const drag = (e: PointerEvent) => {
      if (lastY !== null) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        yawOffset.current = MathUtils.clamp(
          yawOffset.current - dx * 0.0045,
          -Math.PI * 0.88,
          Math.PI * 0.88,
        );
        if (e.pointerType === 'touch') {
          // On touch screens, vertical swipe walks forward/back while horizontal swipe looks around
          move(dy / 480);
        } else {
          pitchOffset.current = MathUtils.clamp(pitchOffset.current - dy * 0.0032, -0.45, 0.45);
        }
        lastY = e.clientY;
        lastX = e.clientX;
        invalidate();
      }
    };
    const end = () => {
      lastY = null;
      el.style.cursor = 'grab';
    };
    const key = (e: KeyboardEvent) => {
      if (['ArrowUp', 'w', 'W'].includes(e.key)) {
        e.preventDefault();
        move(0.065);
      } else if (['ArrowDown', 's', 'S'].includes(e.key)) {
        e.preventDefault();
        move(-0.065);
      } else if (['ArrowLeft', 'a', 'A'].includes(e.key)) {
        e.preventDefault();
        yawOffset.current = MathUtils.clamp(yawOffset.current + 0.1, -Math.PI * 0.88, Math.PI * 0.88);
        invalidate();
      } else if (['ArrowRight', 'd', 'D'].includes(e.key)) {
        e.preventDefault();
        yawOffset.current = MathUtils.clamp(yawOffset.current - 0.1, -Math.PI * 0.88, Math.PI * 0.88);
        invalidate();
      }
    };

    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('keydown', key);
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', drag);
    el.addEventListener('pointerup', end);
    el.addEventListener('lostpointercapture', end);
    return () => {
      el.style.touchAction = oldTouch;
      el.style.cursor = oldCursor;
      el.removeAttribute('tabindex');
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('keydown', key);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', drag);
      el.removeEventListener('pointerup', end);
      el.removeEventListener('lostpointercapture', end);
    };
  }, [walking, gl, invalidate]);

  const look = useMemo(() => new Vector3(), []);
  const smoothedLook = useRef(new Vector3());
  const lookInitialized = useRef(false);
  const lookQuat = useMemo(() => new Quaternion(), []);
  const lookEuler = useMemo(() => new Euler(0, 0, 0, 'YXZ'), []);

  useFrame((_, dt) => {
    const clampedDt = Math.min(dt, 0.08);

    // Mode 1: Exterior / Preset Orbit Camera Glide
    if (!walking) {
      lookInitialized.current = false;
      if (!gliding.current) return;
      const rig = controls.current;
      camera.position.x = MathUtils.damp(camera.position.x, goalPos.current.x, 9, clampedDt);
      camera.position.y = MathUtils.damp(camera.position.y, goalPos.current.y, 9, clampedDt);
      camera.position.z = MathUtils.damp(camera.position.z, goalPos.current.z, 9, clampedDt);

      if (rig) {
        rig.target.x = MathUtils.damp(rig.target.x, goalTarget.current.x, 10, clampedDt);
        rig.target.y = MathUtils.damp(rig.target.y, goalTarget.current.y, 10, clampedDt);
        rig.target.z = MathUtils.damp(rig.target.z, goalTarget.current.z, 10, clampedDt);
        rig.update();
      } else {
        camera.lookAt(goalTarget.current);
      }

      const posErr = camera.position.distanceTo(goalPos.current);
      const tgtErr = rig ? rig.target.distanceTo(goalTarget.current) : 0;
      if (posErr < 0.012 && tgtErr < 0.012) {
        camera.position.copy(goalPos.current);
        if (rig) {
          rig.target.copy(goalTarget.current);
          rig.update();
        } else {
          camera.lookAt(goalTarget.current);
        }
        gliding.current = false;
      } else {
        invalidate();
      }
      return;
    }

    // Mode 2: Smooth First-Person Architectural Walkthrough
    if (autoWalk) {
      destination.current = MathUtils.clamp(destination.current + clampedDt * 0.068, 0, 1);
      if (destination.current >= 0.999) {
        destination.current = 1;
      }
    }

    const prevT = progress.current;
    const t = (progress.current = MathUtils.damp(
      progress.current,
      destination.current,
      5.6,
      clampedDt,
    ));

    const velocity = Math.abs(t - prevT) / Math.max(0.001, clampedDt);
    walkCadence.current += velocity * clampedDt * 22;

    path.getPointAt(t, camera.position);
    // Subtle, organic human footstep stabilization bob only while moving
    const bobAmp = Math.min(0.018, velocity * 0.032);
    camera.position.y += Math.sin(walkCadence.current) * bobAmp;

    // Blend forward path tangent with curated architectural focal zones (Living -> Kitchen -> Master Suite -> 1st Floor -> Garden)
    path.getPointAt(Math.min(1, t + 0.12), look);
    const toLiving = MathUtils.smoothstep(t, 0.24, 0.36) * (1 - MathUtils.smoothstep(t, 0.42, 0.5));
    const toKitchen = MathUtils.smoothstep(t, 0.42, 0.5) * (1 - MathUtils.smoothstep(t, 0.56, 0.64));
    const toBedroom = MathUtils.smoothstep(t, 0.56, 0.64) * (1 - MathUtils.smoothstep(t, 0.7, 0.78));
    const toUpper = floors >= 2 ? MathUtils.smoothstep(t, 0.72, 0.82) * (1 - MathUtils.smoothstep(t, 0.88, 0.94)) : 0;
    const toGarden = MathUtils.smoothstep(t, 0.88, 0.98);

    if (toLiving > 0.001) look.lerp(gazePoints.living, toLiving * 0.82);
    if (toKitchen > 0.001) look.lerp(gazePoints.kitchen, toKitchen * 0.86);
    if (toBedroom > 0.001) look.lerp(gazePoints.bedroom, toBedroom * 0.9);
    if (toUpper > 0.001) look.lerp(gazePoints.upper, toUpper * 0.85);
    if (toGarden > 0.001) look.lerp(gazePoints.garden, toGarden * 0.85);

    if (!lookInitialized.current) {
      smoothedLook.current.copy(look);
      lookInitialized.current = true;
    } else {
      smoothedLook.current.x = MathUtils.damp(smoothedLook.current.x, look.x, 7.5, clampedDt);
      smoothedLook.current.y = MathUtils.damp(smoothedLook.current.y, look.y, 7.5, clampedDt);
      smoothedLook.current.z = MathUtils.damp(smoothedLook.current.z, look.z, 7.5, clampedDt);
    }

    camera.up.set(0, 1, 0);
    camera.lookAt(smoothedLook.current);

    // Apply free 360° user look-around yaw & gentle pitch cleanly without roll drift
    lookEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    lookEuler.y += yawOffset.current;
    lookEuler.x = MathUtils.clamp(lookEuler.x + pitchOffset.current, -Math.PI * 0.42, Math.PI * 0.42);
    lookEuler.z = 0;
    lookQuat.setFromEuler(lookEuler);
    camera.quaternion.copy(lookQuat);

    const pct = Math.round(t * 100);
    if (pct !== lastReportedPct.current) {
      lastReportedPct.current = pct;
      onWalkProgress?.(pct);
    }

    if (autoWalk && destination.current < 1) {
      invalidate();
    } else if (
      Math.abs(destination.current - t) > 0.00015 ||
      smoothedLook.current.distanceTo(look) > 0.002
    ) {
      invalidate();
    }
  });

  return walking ? null : (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping={false}
      enablePan
      minDistance={span * 0.19}
      maxDistance={span * 5.5}
      minPolarAngle={0.0005}
      maxPolarAngle={Math.PI / 2 - 0.015}
    />
  );
}
