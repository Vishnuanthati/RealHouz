'use client';

import { Environment, Html, OrbitControls } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { Component, Suspense, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { PerspectiveCamera, Vector3 } from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import type { Listing } from '@/lib/data';
import type { RoomCategory } from '@/lib/studio-architect';
import {
  createRoomInteriorConfig,
  type LightingEnvironment,
  type RoomInteriorConfig,
} from '@/lib/interior-catalog';
import { Furniture } from './room-furniture';
import { RoomShell } from './interior/room-shell';
import { Solid } from './interior/room-materials';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p>3D rendering is unavailable. Use the floor plan or property list.</p>
    ) : (
      this.props.children
    );
  }
}

function Block({
  size,
  at,
  color,
}: {
  size: [number, number, number];
  at: [number, number, number];
  color: string;
}) {
  return (
    <mesh position={at}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
}

interface RoomProps {
  name: string;
  width: number;
  depth: number;
  colors: readonly string[];
  wall: string;
  stone: boolean;
  furnished: boolean;
  evening: boolean;
  eyeLevel: boolean;
  roomConfig?: RoomInteriorConfig;
  lightingMode?: LightingEnvironment;
  cameraResetToken?: number;
  selectedFurnitureId?: string | null;
  onSelectFurniture?: (id: string) => void;
}

function RoomReady({ setReady }: { setReady: (ready: boolean) => void }) {
  useLayoutEffect(() => {
    setReady(true);
    return () => setReady(false);
  }, [setReady]);
  return null;
}

function RoomCamera({ w, d, eye, reset }: { w: number; d: number; eye: boolean; reset: number }) {
  const { camera, size, invalidate } = useThree();
  const controls = useRef<OrbitImpl>(null);
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !controls.current || size.width < 1 || size.height < 1)
      return;
    const aspect = size.width / size.height;
    const target = new Vector3(0, 1.24, 0);
    camera.fov = eye ? (aspect < 1 ? 72 : 65) : 36;
    if (eye) {
      camera.position.set(w * 0.37, 1.43, d * 0.34);
      target.set(-w * 0.055, 1.12, -d * 0.31);
    } else {
      const outward = new Vector3(0.78, 0.62, 1).normalize();
      const right = new Vector3().crossVectors(new Vector3(0, 1, 0), outward).normalize();
      const up = new Vector3().crossVectors(outward, right);
      const halfHeight = Math.tan((camera.fov * Math.PI) / 360);
      let distance = 1;
      for (const x of [-w / 2, w / 2])
        for (const z of [-d / 2, d / 2])
          for (const y of [-0.16, 2.8]) {
            const corner = new Vector3(x, y, z).sub(target);
            distance = Math.max(
              distance,
              corner.dot(outward) +
                Math.max(
                  Math.abs(corner.dot(up)) / halfHeight,
                  Math.abs(corner.dot(right)) / (halfHeight * aspect),
                ),
            );
          }
      camera.position.copy(target).addScaledVector(outward, distance * 1.08);
    }
    camera.updateProjectionMatrix();
    controls.current.target.copy(target);
    controls.current.update();
    invalidate();
  }, [camera, size.width, size.height, w, d, eye, reset, invalidate]);
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      minDistance={0.22}
      maxDistance={Math.max(w, d) * 6}
      maxPolarAngle={Math.PI / 2.015}
    />
  );
}

function conceptType(name: string): RoomCategory {
  if (/bed|guest|master/i.test(name)) return 'Bedroom';
  if (/kitchen/i.test(name)) return 'Kitchen';
  if (/study|office|flex/i.test(name)) return 'Home office';
  if (/bath/i.test(name)) return 'Bathroom';
  if (/dining/i.test(name)) return 'Dining room';
  if (/pooja/i.test(name)) return 'Pooja room';
  return 'Living room';
}

export default function RoomView({
  name,
  width: w,
  depth: d,
  colors,
  wall,
  stone,
  furnished,
  evening,
  eyeLevel,
  roomConfig,
  lightingMode,
  cameraResetToken = 0,
  selectedFurnitureId,
  onSelectFurniture,
}: RoomProps) {
  const cfg = useMemo(() => {
    if (roomConfig) return roomConfig;
    const base = createRoomInteriorConfig(
      {
        id: 'concept',
        label: name,
        type: conceptType(name),
        widthFt: w / 0.3048,
        depthFt: d / 0.3048,
        floorIndex: 0,
        preferredZone: 'Center',
      },
      'Coastal',
    );
    return {
      ...base,
      wallColor: wall,
      accentWallColor: wall,
      furnitureColor: colors[2],
      sofaColor: colors[1],
      flooringMaterial: stone ? ('Natural stone' as const) : ('Oak flooring' as const),
      furniture: base.furniture.map((p) => ({ ...p, color: p.category === 'Sofas' ? colors[1] : colors[2] })),
    };
  }, [name, w, d, roomConfig, colors, stone, wall]);
  const night = lightingMode === 'Night lighting',
    dusk = evening || lightingMode === 'Evening light' || night;
  const natural = lightingMode === 'Natural lighting' || cfg.lightingFixture === 'Natural daylight';
  const intensity = cfg.lightIntensity ?? 1;
  const lamp =
    lightingMode === 'Cool lighting'
      ? '#d5e9ff'
      : lightingMode === 'Warm lighting'
        ? '#ffd29b'
        : cfg.lightTemperature === 'Cool (6000K)'
          ? '#d9ebff'
          : cfg.lightTemperature === 'Neutral (4000K)'
            ? '#fff1dd'
            : '#ffcf99';
  const span = Math.max(3, w, d);
  const [ready, setReady] = useState(false);
  return (
    <div className="room-canvas relative" aria-label={name + ' furnished concept viewer'} aria-busy={!ready}>
      <Boundary>
        {!ready && <span role="status" className="pointer-events-none absolute inset-0 z-10 grid place-items-center bg-stone-100/90 text-sm text-stone-700">Loading room materials…</span>}
        <Canvas
          frameloop="demand"
          dpr={[1, 1.65]}
          shadows
          camera={{ near: 0.025, far: 250 }}
          gl={{ antialias: true, alpha: false }}
          fallback={<p>3D rendering is unavailable. Choose Floor plan to explore this room.</p>}
        >
          <color attach="background" args={[night ? '#32383e' : dusk ? '#777068' : '#dedad2']} />
          <RoomCamera key={name} w={w} d={d} eye={eyeLevel} reset={cameraResetToken} />
          <Suspense fallback={null}>
            <RoomReady setReady={setReady} />
            <Environment
              files="/images/studio-light.hdr"
              environmentIntensity={night ? 0.16 : dusk ? 0.35 : 0.68}
            />
            <hemisphereLight
              args={[dusk ? '#c4ccde' : '#fff6e9', '#a79c8e', night ? 0.25 : dusk ? 0.45 : 0.7]}
            />
            <directionalLight
              position={[-span * 1.45, span * 0.74, span * 0.67]}
              intensity={night ? 0.12 : dusk ? 0.56 : 2.7}
              color={dusk ? '#ffd3a5' : '#fff3df'}
              castShadow
              shadow-mapSize={[2048, 2048]}
              shadow-camera-left={-span * 0.82}
              shadow-camera-right={span * 0.82}
              shadow-camera-top={span * 0.82}
              shadow-camera-bottom={-span * 0.82}
              shadow-camera-near={0.1}
              shadow-camera-far={span * 4}
              shadow-bias={-0.00015}
              shadow-normalBias={0.012}
            />
            <pointLight
              position={[-w * 0.28, 2.16, -d * 0.27]}
              intensity={natural ? 0 : (dusk ? 18 : 4.5) * intensity}
              color={lamp}
              decay={2}
            />
            <RoomShell
              w={w}
              d={d}
              cfg={cfg}
              wall={cfg.backWallColor || cfg.wallColor || wall}
              wood={cfg.furnitureColor}
              stone={stone}
              eye={eyeLevel}
              night={dusk}
              bath={/bath/i.test(name)}
              kitchen={/kitchen|utility|laundry/i.test(name)}
              light={lamp}
            />
            {eyeLevel && (
              <>
                <mesh position={[w / 2, 1.4, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
                  <planeGeometry args={[d, 2.8]} />
                  <meshStandardMaterial color={cfg.wallColor} />
                </mesh>
                <mesh position={[0, 1.4, d / 2]} rotation={[0, Math.PI, 0]} receiveShadow>
                  <planeGeometry args={[w, 2.8]} />
                  <meshStandardMaterial color={cfg.wallColor} />
                </mesh>
                <group position={[-w * 0.25, 0, d / 2 - 0.04]} rotation={[0, Math.PI, 0]}>
                  <Solid
                    at={[0, 1.08, 0]}
                    size={[Math.min(0.94, w * 0.43), 2.16, 0.055]}
                    grain="oak"
                    color={cfg.furnitureColor}
                  />
                  <Solid
                    at={[0, 1.055, 0.031]}
                    size={[Math.min(0.85, w * 0.4), 2.1, 0.035]}
                    grain="oak"
                    color={cfg.doorColor}
                  />
                  <Solid
                    at={[Math.min(0.3, w * 0.12), 1.03, 0.068]}
                    size={[0.11, 0.016, 0.035]}
                    color="#a38c63"
                    metalness={0.66}
                  />
                </group>
              </>
            )}
            {furnished && (
              <Furniture
                name={name}
                w={w}
                d={d}
                cfg={cfg}
                selectedFurnitureId={selectedFurnitureId}
                onSelectFurniture={onSelectFurniture}
              />
            )}
            {!eyeLevel && (
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.15, 0]} receiveShadow>
                <planeGeometry args={[span * 30, span * 30]} />
                <shadowMaterial opacity={0.1} />
              </mesh>
            )}
          </Suspense>
        </Canvas>
      </Boundary>
    </div>
  );
}

export function DevelopmentScene({ data, onOpen }: { data: Listing[]; onOpen: (p: Listing) => void }) {
  const span = Math.max(14, data.length * 5);
  return (
    <div style={{ height: 350 }}>
      <Boundary>
        <Canvas key={span} camera={{ position: [span * 0.45, span * 0.95, span], fov: 42 }}>
          <ambientLight intensity={2} />
          <directionalLight position={[8, 12, 6]} intensity={2} />
          <Block at={[0, -0.2, 0]} size={[span + 4, 0.3, 12]} color="#a8c4aa" />
          <Block at={[0, 0.02, 3.5]} size={[span + 4, 0.12, 2.4]} color="#627185" />
          {data.map((p, i) => (
            <group key={p.id} position={[(i - (data.length - 1) / 2) * 5, 0, -1]}>
              <mesh onClick={() => onOpen(p)}>
                <boxGeometry args={[4.6, 0.35, 6]} />
                <meshStandardMaterial
                  color={p.status === 'Sold' ? '#a3aab4' : p.status === 'Reserved' ? '#e4bc80' : '#77b3a0'}
                />
              </mesh>
              <Html center position={[0, 0.5, 0]}>
                <button
                  style={{
                    background: 'white',
                    borderRadius: 6,
                    fontSize: 11,
                    whiteSpace: 'nowrap',
                    padding: 4,
                  }}
                  onClick={() => onOpen(p)}
                >
                  {p.name.split(' · ')[0]}
                  <br />
                  {p.status}
                </button>
              </Html>
            </group>
          ))}
          <Html position={[0, 0.2, 4.4]} center>
            Road
          </Html>
          <Html position={[-span / 2, 1, -5]}>↑ N</Html>
          <OrbitControls maxPolarAngle={Math.PI / 2.2} />
        </Canvas>
      </Boundary>
    </div>
  );
}
