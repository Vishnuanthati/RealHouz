'use client';

import {
  ContactShadows,
  Environment,
  Html,
  OrbitControls,
  RoundedBox,
  useTexture,
} from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Solid, Surface, Turned, type Grain } from './interior/room-materials';
import type {
  ConstructionRequirementsInput,
  FeasibilityReport,
  PlotInput,
} from '@/lib/estimation-engine';

export type ShowcaseViewMode = 'exterior' | 'interior' | 'walkthrough';
export type ShowcaseCameraPreset = 'perspective' | 'front' | 'left' | 'right' | 'top';

export interface FacadeStyleDef {
  id: string;
  name: string;
  subtitle: string;
  wallColor: string;
  wallGrain: Grain;
  accentColor: string;
  accentGrain: Grain;
  trimColor: string;
  roofStyle: 'cantilever-pergola' | 'sloped-terracotta' | 'colonnade-cornice' | 'biophilic-stepped';
  roofColor: string;
  railingStyle: 'glass' | 'slatted-steel' | 'stone-balustrade' | 'planter-glass';
  louverCount: number;
  frameColor: string;
}

export const FACADE_STYLES: FacadeStyleDef[] = [
  {
    id: 'deccan-pavilion',
    name: 'Deccan Contemporary Pavilion',
    subtitle: 'Warm ivory stucco, vertical Burma-teak fins & cantilevered glass decks',
    wallColor: '#F3EDE2',
    wallGrain: 'mineral',
    accentColor: '#8B5E3C',
    accentGrain: 'oak',
    trimColor: '#2B2620',
    roofStyle: 'cantilever-pergola',
    roofColor: '#DED6C6',
    railingStyle: 'glass',
    louverCount: 7,
    frameColor: '#262320',
  },
  {
    id: 'terracotta-brutalist',
    name: 'Exposed Brick & Concrete Loft',
    subtitle: 'Hand-moulded red brick masonry, raw concrete bands & matte black steel',
    wallColor: '#C87D63',
    wallGrain: 'brick',
    accentColor: '#4A4D50',
    accentGrain: 'granite-floor',
    trimColor: '#1E1F21',
    roofStyle: 'cantilever-pergola',
    roofColor: '#5B5E61',
    railingStyle: 'slatted-steel',
    louverCount: 5,
    frameColor: '#18191B',
  },
  {
    id: 'travertine-classical',
    name: 'Royal Travertine Colonnade',
    subtitle: 'Honed champagne marble cladding, double-height pillars & bronze cornices',
    wallColor: '#EFE6D5',
    wallGrain: 'marble',
    accentColor: '#C9B38C',
    accentGrain: 'marble-floor',
    trimColor: '#78592B',
    roofStyle: 'colonnade-cornice',
    roofColor: '#E5D9C3',
    railingStyle: 'stone-balustrade',
    louverCount: 0,
    frameColor: '#5E4622',
  },
  {
    id: 'heritage-pitched',
    name: 'Deccan Heritage Pitched Roof',
    subtitle: 'Sloped terracotta tile roofs, deep timber eaves & carved wood verandah',
    wallColor: '#F5EAD6',
    wallGrain: 'mineral',
    accentColor: '#7A4B2A',
    accentGrain: 'oak',
    trimColor: '#5C381E',
    roofStyle: 'sloped-terracotta',
    roofColor: '#A84B31',
    railingStyle: 'slatted-steel',
    louverCount: 4,
    frameColor: '#4B2E18',
  },
  {
    id: 'nordic-slate',
    name: 'Minimalist Slate & Blonde Oak',
    subtitle: 'Crisp alabaster planes, dark charcoal slate wing & Scandinavian oak soffits',
    wallColor: '#F7F7F5',
    wallGrain: 'mineral',
    accentColor: '#373D42',
    accentGrain: 'granite-floor',
    trimColor: '#B98E5C',
    roofStyle: 'cantilever-pergola',
    roofColor: '#32373C',
    railingStyle: 'glass',
    louverCount: 9,
    frameColor: '#222629',
  },
  {
    id: 'biophilic-terrace',
    name: 'Biophilic Cascading Garden Villa',
    subtitle: 'Earthy sandstone plaster, cascading balcony planters & solar sky-pergola',
    wallColor: '#EAE3D2',
    wallGrain: 'mineral',
    accentColor: '#6D5438',
    accentGrain: 'oak',
    trimColor: '#2F4834',
    roofStyle: 'biophilic-stepped',
    roofColor: '#D8CFB8',
    railingStyle: 'planter-glass',
    louverCount: 6,
    frameColor: '#2D352E',
  },
];

class ShowcaseErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-[520px] items-center justify-center rounded-2xl border border-[#E6DEC8] bg-white p-6 text-center text-sm text-[#1C1710]">
          3D WebGL preview could not initialize on this device.
        </div>
      );
    }
    return this.props.children;
  }
}

function GrassPlot({ width, depth }: { width: number; depth: number }) {
  const tex = useTexture('/materials/garden-ground.jpg');
  const map = useMemo(() => {
    const t = tex.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(2, width / 3), Math.max(2, depth / 3));
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [tex, width, depth]);
  useEffect(() => () => map.dispose(), [map]);

  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={map} roughness={0.92} color="#dce5d1" />
    </mesh>
  );
}

function WallArt({
  at,
  rotation = [0, 0, 0],
  size = [1.3, 0.85],
  variant = 0,
}: {
  at: [number, number, number];
  rotation?: [number, number, number];
  size?: [number, number];
  variant?: number;
}) {
  const tex = useTexture(variant % 2 === 0 ? '/materials/hills-print.webp' : '/materials/lake-view.webp');
  return (
    <group position={at} rotation={rotation}>
      <Solid at={[0, 0, -0.015]} size={[size[0] + 0.08, size[1] + 0.08, 0.03]} color="#3A2B1C" grain="oak" />
      <mesh position={[0, 0, 0.005]}>
        <planeGeometry args={size} />
        <meshStandardMaterial map={tex} roughness={0.45} />
      </mesh>
    </group>
  );
}

function OrnamentalTree({ at, scale = 1 }: { at: [number, number, number]; scale?: number }) {
  return (
    <group position={at} scale={scale}>
      <Turned at={[0, 0.85, 0]} top={0.09} base={0.14} height={1.7} color="#6A4B32" grain="oak" />
      <mesh position={[0, 1.95, 0]} castShadow>
        <dodecahedronGeometry args={[0.88, 1]} />
        <meshStandardMaterial color="#4D7447" roughness={0.86} />
      </mesh>
      <mesh position={[0.42, 1.65, 0.28]} castShadow>
        <dodecahedronGeometry args={[0.58, 1]} />
        <meshStandardMaterial color="#5E8755" roughness={0.86} />
      </mesh>
      <mesh position={[-0.38, 1.72, -0.25]} castShadow>
        <dodecahedronGeometry args={[0.62, 1]} />
        <meshStandardMaterial color="#3F633B" roughness={0.88} />
      </mesh>
    </group>
  );
}

function LuxuryCar({ at }: { at: [number, number, number] }) {
  return (
    <group position={at}>
      <RoundedBox args={[1.76, 0.52, 3.85]} position={[0, 0.36, 0]} radius={0.16} smoothness={3} castShadow>
        <meshStandardMaterial color="#2C353D" metalness={0.72} roughness={0.22} />
      </RoundedBox>
      <RoundedBox args={[1.48, 0.48, 2.05]} position={[0, 0.78, -0.15]} radius={0.2} smoothness={3} castShadow>
        <meshStandardMaterial color="#1E252B" metalness={0.78} roughness={0.14} />
      </RoundedBox>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <group key={`${sx}-${sz}`} position={[sx * 0.84, 0.28, sz * 1.18]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.28, 0.28, 0.2, 24]} />
              <meshStandardMaterial color="#1B1C1E" roughness={0.75} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.17, 0.17, 0.21, 16]} />
              <meshStandardMaterial color="#C8CDD0" metalness={0.85} roughness={0.2} />
            </mesh>
          </group>
        ))
      )}
    </group>
  );
}

/** Floating Oak Timber Staircase connecting floor fIdx to fIdx + 1 along central foyer hall (x = 0) */
function OpenTimberStaircase({
  floorH,
  zStart,
  zEnd,
  trimColor,
}: {
  floorH: number;
  zStart: number;
  zEnd: number;
  trimColor: string;
}) {
  const steps = 13;
  return (
    <group>
      {Array.from({ length: steps }, (_, i) => {
        const frac = (i + 1) / (steps + 1);
        const sy = frac * floorH;
        const sz = THREE.MathUtils.lerp(zStart, zEnd, frac);
        return (
          <Solid
            key={i}
            at={[0, sy, sz]}
            size={[1.18, 0.065, 0.28]}
            radius={0.015}
            color="#8A613E"
            grain="oak"
          />
        );
      })}
      {/* Twin Stringer Beams & Glass Handrail */}
      {[-0.56, 0.56].map((sx) => (
        <mesh key={sx} position={[sx, floorH * 0.52, (zStart + zEnd) / 2]} rotation={[Math.atan2(floorH, Math.abs(zEnd - zStart)) * (zEnd < zStart ? 1 : -1), 0, 0]}>
          <boxGeometry args={[0.045, 0.14, Math.hypot(floorH, zEnd - zStart)]} />
          <meshStandardMaterial color={trimColor} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

interface RoomZone {
  id: string;
  label: string;
  kind: 'living' | 'kitchen' | 'dining' | 'master' | 'bedroom' | 'bath' | 'lounge';
  floor: number;
  x: number;
  z: number;
  w: number;
  d: number;
}

/**
 * Builds rooms around a clean central 1.45m Foyer & Staircase Hall (x in [-0.72, +0.72]),
 * guaranteeing unobstructed doorways and collision-free first-person walkthrough paths!
 */
function buildInteriorZones(bw: number, bd: number, floors: number, bedrooms: number): RoomZone[] {
  const zones: RoomZone[] = [];
  const hallHalfW = 0.74;
  const sideWingW = Math.max(2.1, bw / 2 - hallHalfW);
  const leftCenter = -hallHalfW - sideWingW / 2;
  const rightCenter = hallHalfW + sideWingW / 2;

  // Ground floor rooms arranged cleanly around the central Foyer Hall
  zones.push(
    {
      id: 'gf-living',
      label: 'Living Lounge',
      kind: 'living',
      floor: 0,
      x: leftCenter,
      z: bd * 0.24,
      w: sideWingW - 0.18,
      d: bd * 0.48 - 0.2,
    },
    {
      id: 'gf-dining',
      label: 'Dining Hall',
      kind: 'dining',
      floor: 0,
      x: rightCenter,
      z: bd * 0.24,
      w: sideWingW - 0.18,
      d: bd * 0.46 - 0.2,
    },
    {
      id: 'gf-kitchen',
      label: 'Modular Kitchen',
      kind: 'kitchen',
      floor: 0,
      x: rightCenter,
      z: -bd * 0.25,
      w: sideWingW - 0.18,
      d: bd * 0.46 - 0.2,
    },
    {
      id: 'gf-master',
      label: bedrooms === 1 ? 'Master Bedroom' : 'Ground Suite',
      kind: 'master',
      floor: 0,
      x: leftCenter + sideWingW * 0.13,
      z: -bd * 0.25,
      w: sideWingW * 0.72,
      d: bd * 0.46 - 0.2,
    },
    {
      id: 'gf-bath',
      label: 'Bath',
      kind: 'bath',
      floor: 0,
      x: -bw / 2 + Math.max(0.65, sideWingW * 0.13),
      z: -bd * 0.25,
      w: Math.max(1.2, sideWingW * 0.24),
      d: bd * 0.44 - 0.2,
    }
  );

  let remainingBeds = Math.max(0, bedrooms - 1);
  for (let f = 1; f < floors; f++) {
    const bedsThisFloor = f === floors - 1 ? Math.max(1, remainingBeds) : Math.min(2, Math.max(1, remainingBeds));
    remainingBeds = Math.max(0, remainingBeds - bedsThisFloor);

    zones.push(
      {
        id: `f${f}-master`,
        label: f === 1 ? 'Master Suite' : `Suite ${f + 1}`,
        kind: 'master',
        floor: f,
        x: leftCenter,
        z: bd * 0.23,
        w: sideWingW - 0.18,
        d: bd * 0.48 - 0.2,
      },
      {
        id: `f${f}-bed2`,
        label: bedsThisFloor >= 2 ? `Bedroom ${f * 2}` : 'Study & Lounge',
        kind: bedsThisFloor >= 2 ? 'bedroom' : 'lounge',
        floor: f,
        x: leftCenter + sideWingW * 0.13,
        z: -bd * 0.25,
        w: sideWingW * 0.72,
        d: bd * 0.45 - 0.2,
      },
      {
        id: `f${f}-bath`,
        label: 'Attached Bath',
        kind: 'bath',
        floor: f,
        x: -bw / 2 + Math.max(0.65, sideWingW * 0.13),
        z: -bd * 0.25,
        w: Math.max(1.2, sideWingW * 0.24),
        d: bd * 0.44 - 0.2,
      },
      {
        id: `f${f}-lounge`,
        label: bedsThisFloor >= 3 ? `Bedroom ${f * 2 + 1}` : 'Upper Family Lounge',
        kind: bedsThisFloor >= 3 ? 'bedroom' : 'lounge',
        floor: f,
        x: rightCenter,
        z: 0.05,
        w: sideWingW - 0.18,
        d: bd * 0.84,
      }
    );
  }

  return zones;
}

function RealisticRoomFurniture({
  zone,
  yBase,
  showLabels,
  isWalkthrough,
  nightMode,
}: {
  zone: RoomZone;
  yBase: number;
  showLabels: boolean;
  isWalkthrough: boolean;
  nightMode: boolean;
}) {
  const { x, z, w, d, kind, label } = zone;
  const floorGrain: Grain =
    kind === 'bath'
      ? 'ceramic-floor'
      : kind === 'master' || kind === 'bedroom'
        ? 'oak-floor'
        : 'marble-floor';
  const floorTint =
    kind === 'bath' ? '#DFE6E8' : kind === 'master' || kind === 'bedroom' ? '#C89F74' : '#F2EFE8';

  return (
    <group position={[x, yBase, z]}>
      {/* Room Finished Flooring Tile / Wood Inlay */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.018, 0]} receiveShadow>
        <planeGeometry args={[Math.max(1, w - 0.08), Math.max(1, d - 0.08)]} />
        <Surface grain={floorGrain} color={floorTint} repeat={[Math.max(1, w / 1.7), Math.max(1, d / 1.7)]} roughness={0.4} />
      </mesh>

      {/* Recessed Ceiling LED Downlight Disc + Warm Interior Illumination */}
      <mesh position={[0, 2.86, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.16, 20]} />
        <meshStandardMaterial color="#FFF6E3" emissive="#FFD591" emissiveIntensity={isWalkthrough || nightMode ? 2.8 : 0.8} />
      </mesh>
      <pointLight
        position={[0, 2.6, 0]}
        intensity={isWalkthrough ? 6.5 : nightMode ? 5.2 : 1.6}
        distance={Math.max(w, d) * 1.9}
        color="#FFEBCA"
      />

      {/* Floating Room Name Badge in Dollhouse Mode */}
      {showLabels && (
        <Html position={[0, 1.85, 0]} center distanceFactor={15} zIndexRange={[10, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-[#926C15]/45 bg-white/94 px-2.5 py-0.5 text-[10px] font-bold text-[#1C1710] shadow-sm">
            {label}
          </div>
        </Html>
      )}

      {kind === 'living' && (
        <group>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-w * 0.05, 0.026, 0]} receiveShadow>
            <planeGeometry args={[Math.min(2.5, w * 0.68), Math.min(2.0, d * 0.56)]} />
            <Surface grain="woven-rug" color="#D6C7B2" repeat={[2, 2]} roughness={0.88} />
          </mesh>
          {/* L-Sectional Linen Sofa placed along outer left/rear so foyer view is wide open */}
          <Solid
            at={[-w * 0.08, 0.24, -d * 0.24]}
            size={[Math.min(2.2, w * 0.64), 0.44, 0.8]}
            radius={0.08}
            color="#E7DFD2"
            grain="linen"
          />
          <Solid
            at={[-w * 0.08, 0.56, -d * 0.24 - 0.3]}
            size={[Math.min(2.2, w * 0.64), 0.42, 0.18]}
            radius={0.06}
            color="#DDD3C4"
            grain="linen"
          />
          <Solid
            at={[-w * 0.3, 0.24, -d * 0.24 + 0.58]}
            size={[0.72, 0.44, 0.92]}
            radius={0.08}
            color="#E7DFD2"
            grain="linen"
          />
          <Solid at={[-w * 0.24, 0.52, -d * 0.24 - 0.14]} size={[0.34, 0.26, 0.14]} radius={0.05} color="#926C15" grain="linen" />
          <Solid at={[w * 0.12, 0.52, -d * 0.24 - 0.14]} size={[0.34, 0.26, 0.14]} radius={0.05} color="#6E4E2E" grain="linen" />
          {/* Marble Coffee Table */}
          <Solid
            at={[-w * 0.02, 0.2, 0.14]}
            size={[Math.min(1.1, w * 0.34), 0.36, 0.62]}
            radius={0.04}
            color="#F5F0E7"
            grain="marble"
            roughness={0.26}
          />
          {/* Oak Media Console & Wide Smart TV against outer Left Wall */}
          <Solid
            at={[-w * 0.38, 0.26, 0.25]}
            size={[0.42, 0.48, Math.min(1.9, d * 0.46)]}
            radius={0.03}
            color="#7C5638"
            grain="oak"
          />
          <Solid
            at={[-w * 0.43, 1.05, 0.25]}
            size={[0.06, 0.88, Math.min(1.55, d * 0.38)]}
            radius={0.02}
            color="#16181A"
            roughness={0.16}
            metalness={0.45}
          />
          <WallArt at={[-w * 0.08, 1.55, -d * 0.45]} size={[1.3, 0.8]} variant={0} />
        </group>
      )}

      {kind === 'dining' && (
        <group>
          <Solid
            at={[w * 0.06, 0.74, 0]}
            size={[Math.min(1.65, w * 0.58), 0.07, Math.min(1.0, d * 0.48)]}
            radius={0.03}
            color="#F4EFE5"
            grain="marble"
            roughness={0.25}
          />
          <Solid at={[w * 0.06, 0.36, 0]} size={[Math.min(0.95, w * 0.36), 0.7, 0.36]} color="#6E4B2E" grain="oak" />
          {[-0.48, 0, 0.48].map((cx) =>
            [-1, 1].map((cz) => (
              <group key={`${cx}-${cz}`} position={[w * 0.06 + cx * Math.min(0.95, w * 0.32), 0, cz * Math.min(0.66, d * 0.32)]}>
                <Solid at={[0, 0.44, 0]} size={[0.4, 0.07, 0.4]} radius={0.03} color="#D8CEBE" grain="linen" />
                <Solid at={[0, 0.72, cz * 0.17]} size={[0.38, 0.5, 0.06]} radius={0.03} color="#6E4B2E" grain="oak" />
              </group>
            ))
          )}
        </group>
      )}

      {kind === 'kitchen' && (
        <group>
          {/* Rear Counter & Marble Worktop */}
          <Solid at={[w * 0.04, 0.44, -d * 0.36]} size={[Math.max(1.1, w - 0.38), 0.86, 0.6]} color="#835D3E" grain="oak" />
          <Solid at={[w * 0.04, 0.89, -d * 0.36]} size={[Math.max(1.12, w - 0.36), 0.05, 0.63]} color="#F5F1E9" grain="marble" roughness={0.24} />
          <Solid at={[w * 0.04, 0.925, -d * 0.36]} size={[0.64, 0.02, 0.42]} color="#1B1D1F" roughness={0.2} metalness={0.5} />
          {/* Overhead Modular Cabinets */}
          <Solid at={[w * 0.04, 1.88, -d * 0.39]} size={[Math.max(1.1, w - 0.38), 0.6, 0.36]} color="#EFE8DC" grain="mineral" />
          {/* Stainless Fridge Tower on outer right */}
          <Solid at={[w * 0.34, 0.92, d * 0.16]} size={[0.68, 1.82, 0.64]} radius={0.04} color="#C8CDD2" metalness={0.65} roughness={0.25} />
          {/* Breakfast Island offset to right so entrance from foyer is clear */}
          <Solid at={[w * 0.08, 0.44, d * 0.1]} size={[Math.min(1.25, w * 0.46), 0.88, 0.54]} color="#6A4A30" grain="oak" />
          <Solid at={[w * 0.08, 0.9, d * 0.1]} size={[Math.min(1.3, w * 0.48), 0.05, 0.6]} color="#F7F3EB" grain="marble" />
        </group>
      )}

      {(kind === 'master' || kind === 'bedroom') && (
        <group>
          {/* King/Queen Platform Bed placed cleanly toward outer/rear wall */}
          <Solid
            at={[-w * 0.06, 0.2, -d * 0.1]}
            size={[Math.min(1.75, w * 0.54), 0.32, Math.min(2.0, d * 0.52)]}
            radius={0.04}
            color="#6C4B30"
            grain="oak"
          />
          <Solid
            at={[-w * 0.06, 0.42, -d * 0.1]}
            size={[Math.min(1.65, w * 0.5), 0.22, Math.min(1.88, d * 0.48)]}
            radius={0.07}
            color="#F7F3EC"
            grain="linen"
          />
          <Solid
            at={[-w * 0.06, 0.46, d * 0.1]}
            size={[Math.min(1.67, w * 0.51), 0.18, Math.min(0.88, d * 0.22)]}
            radius={0.06}
            color={kind === 'master' ? '#926C15' : '#5D7068'}
            grain="linen"
          />
          <Solid at={[-w * 0.06 - 0.38, 0.58, -d * 0.1 - Math.min(0.68, d * 0.18)]} size={[0.52, 0.16, 0.32]} radius={0.06} color="#FFFFFF" grain="linen" />
          <Solid at={[-w * 0.06 + 0.38, 0.58, -d * 0.1 - Math.min(0.68, d * 0.18)]} size={[0.52, 0.16, 0.32]} radius={0.06} color="#FFFFFF" grain="linen" />
          <Solid
            at={[-w * 0.06, 0.72, -d * 0.1 - Math.min(0.94, d * 0.25)]}
            size={[Math.min(1.88, w * 0.58), 1.05, 0.11]}
            radius={0.04}
            color="#8A6343"
            grain="oak"
          />
          {/* Full-Height Wardrobe */}
          <Solid
            at={[-w * 0.36, 1.05, d * 0.18]}
            size={[0.5, 2.08, Math.min(1.6, d * 0.42)]}
            color="#845E3E"
            grain="oak"
          />
          <WallArt at={[-w * 0.06, 1.62, -d * 0.45]} size={[1.15, 0.72]} variant={1} />
        </group>
      )}

      {kind === 'lounge' && (
        <group>
          <Solid
            at={[w * 0.08, 0.24, -d * 0.16]}
            size={[Math.min(1.75, w * 0.58), 0.44, 0.74]}
            radius={0.07}
            color="#E1D8C9"
            grain="linen"
          />
          <Solid
            at={[w * 0.08, 0.38, d * 0.2]}
            size={[Math.min(1.25, w * 0.46), 0.74, 0.56]}
            color="#735035"
            grain="oak"
          />
        </group>
      )}

      {kind === 'bath' && (
        <group>
          <Solid at={[0, 0.42, -d * 0.32]} size={[Math.min(0.9, w * 0.68), 0.52, 0.44]} color="#78553A" grain="oak" />
          <Solid at={[0, 0.71, -d * 0.32]} size={[Math.min(0.92, w * 0.7), 0.06, 0.46]} color="#F7F5F0" grain="marble" />
          <mesh position={[0, 1.32, -d * 0.44]}>
            <planeGeometry args={[Math.min(0.8, w * 0.6), 0.82]} />
            <meshStandardMaterial color="#D8E6EC" metalness={0.88} roughness={0.08} />
          </mesh>
          <mesh position={[0, 1.0, d * 0.18]}>
            <boxGeometry args={[Math.min(0.86, w * 0.65), 1.92, 0.03]} />
            <meshPhysicalMaterial color="#D9EEF5" transparent opacity={0.36} roughness={0.08} transmission={0.55} />
          </mesh>
        </group>
      )}
    </group>
  );
}

function BalconyRailing({
  width,
  style,
  trimColor,
}: {
  width: number;
  style: FacadeStyleDef['railingStyle'];
  trimColor: string;
}) {
  if (style === 'glass' || style === 'planter-glass') {
    return (
      <group>
        {style === 'planter-glass' && (
          <group position={[0, 0.18, -0.18]}>
            <Solid at={[0, 0, 0]} size={[width - 0.16, 0.34, 0.32]} color="#EAE2D0" grain="mineral" />
            <Solid at={[0, 0.22, 0]} size={[width - 0.26, 0.22, 0.24]} color="#4B7744" roughness={0.9} />
          </group>
        )}
        <mesh position={[0, 0.52, 0]}>
          <boxGeometry args={[width, 0.98, 0.04]} />
          <meshPhysicalMaterial color="#CFE6EE" transparent opacity={0.42} roughness={0.08} metalness={0.1} />
        </mesh>
        <Solid at={[0, 1.02, 0]} size={[width + 0.04, 0.045, 0.07]} color={trimColor} metalness={0.6} roughness={0.25} />
      </group>
    );
  }

  if (style === 'stone-balustrade') {
    const count = Math.max(4, Math.floor(width / 0.38));
    return (
      <group>
        <Solid at={[0, 0.08, 0]} size={[width, 0.14, 0.18]} color="#E6D9C3" grain="marble" />
        <Solid at={[0, 0.98, 0]} size={[width + 0.06, 0.1, 0.22]} color="#E6D9C3" grain="marble" />
        {Array.from({ length: count }, (_, i) => {
          const bx = -width / 2 + 0.2 + (i * (width - 0.4)) / Math.max(1, count - 1);
          return <Turned key={i} at={[bx, 0.53, 0]} top={0.055} base={0.075} height={0.78} color="#EFE5D4" grain="marble" />;
        })}
      </group>
    );
  }

  const bars = Math.max(6, Math.floor(width / 0.22));
  return (
    <group>
      <Solid at={[0, 1.0, 0]} size={[width, 0.05, 0.06]} color={trimColor} metalness={0.7} roughness={0.3} />
      {Array.from({ length: bars }, (_, i) => {
        const bx = -width / 2 + 0.1 + (i * (width - 0.2)) / Math.max(1, bars - 1);
        return <Solid key={i} at={[bx, 0.5, 0]} size={[0.03, 0.96, 0.04]} color={trimColor} metalness={0.65} roughness={0.32} />;
      })}
    </group>
  );
}

/**
 * Enhanced First-Person Walkthrough & Orbit Camera Controller:
 * - Collision-free centripetal spline routed strictly through open gates, open double doors,
 *   central foyer corridor (x = 0), room doorways, and the open stairwell cutout!
 * - Smooth damped gliding on room-stop clicks (never jarring snaps!)
 * - 64° wide-angle architectural interior lens during walkthrough, 38° exterior lens otherwise
 * - Curated room focal gaze blending + free 360° drag-to-look + W/A/S/D & Arrow keys + Scroll wheel
 */
function WalkthroughController({
  mode,
  preset,
  plotW,
  plotD,
  bldgW,
  bldgD,
  floors,
  floorH,
  rotationDeg,
  autoWalk,
  walkJumpTarget,
  lookResetToken,
  onWalkProgress,
  onReachEnd,
  resetToken,
}: {
  mode: ShowcaseViewMode;
  preset: ShowcaseCameraPreset;
  plotW: number;
  plotD: number;
  bldgW: number;
  bldgD: number;
  floors: number;
  floorH: number;
  rotationDeg: number;
  autoWalk: boolean;
  walkJumpTarget: { progress: number; token: number } | null;
  lookResetToken: number;
  onWalkProgress?: (pct: number) => void;
  onReachEnd?: () => void;
  resetToken: number;
}) {
  const { camera, size, gl } = useThree();
  const orbitRef = useRef<any>(null);
  const progressRef = useRef(0);
  const destinationRef = useRef(0.02);
  const yawOffsetRef = useRef(0);
  const pitchOffsetRef = useRef(0);
  const walkCadenceRef = useRef(0);
  const smoothedLookRef = useRef(new THREE.Vector3());
  const lookInitRef = useRef(false);
  const lastReportedPct = useRef(-1);

  const span = Math.max(plotW, plotD);
  const totalH = floors * floorH;
  const rotRad = (rotationDeg * Math.PI) / 180;

  // Build collision-free spline & curated room gaze points in building space, transformed by rotationDeg
  const { walkCurve, gazePoints } = useMemo(() => {
    const gfEye = 0.16 + 0.08 + 1.56; // plinth + slab + human eye height = 1.80m
    const f1Eye = gfEye + floorH;
    const hallHalfW = 0.74;
    const sideWingW = Math.max(2.1, bldgW / 2 - hallHalfW);
    const leftCenter = -hallHalfW - sideWingW / 2;
    const rightCenter = hallHalfW + sideWingW / 2;

    const toWorld = ([lx, ly, lz]: [number, number, number]) => {
      const cos = Math.cos(rotRad);
      const sin = Math.sin(rotRad);
      return new THREE.Vector3(lx * cos + lz * sin, ly, -lx * sin + lz * cos);
    };

    // Every single waypoint stays inside open portals, central foyer (x=0), room thresholds, or open stairwell!
    const localPts: [number, number, number][] = [
      // 0% - Outside Open Courtyard Gate looking at Villa Facade
      [0, 1.72, plotD / 2 + 2.2],
      // ~12% - Stepping along Travertine Courtyard Walkway toward Open Double Teak Doors
      [0, 1.76, bldgD / 2 + 1.15],
      // ~22% - Entering Grand Double-Door Foyer Threshold (x = 0, z = bldgD/2)
      [0, gfEye, bldgD * 0.34],
      // ~32% - Stepping into Living Lounge threshold (clear of sofa & coffee table)
      [-0.92, gfEye, bldgD * 0.22],
      // ~44% - Crossing Central Foyer into Dining Hall threshold
      [0.88, gfEye, bldgD * 0.22],
      // ~56% - Passing through open Dining->Kitchen archway into Modular Kitchen viewing spot
      [0.88, gfEye, -bldgD * 0.12],
      // ~68% - Returning via Central Foyer into Ground Master Suite open doorway
      [0, gfEye, -bldgD * 0.04],
      [-0.92, gfEye, -bldgD * 0.12],
    ];

    if (floors >= 2) {
      localPts.push(
        // ~76% - Aligning with Open Timber Staircase at base (x = 0, z = -bldgD * 0.04)
        [0, gfEye + 0.15, -bldgD * 0.06],
        // ~83% - Ascending mid-stair through open stairwell void (no slab overhead!)
        [0, gfEye + floorH * 0.55, -bldgD * 0.2],
        // ~89% - Arriving at 1st Floor Gallery Landing & walking forward toward Upper Suite
        [0, f1Eye, -bldgD * 0.32],
        [0, f1Eye, bldgD * 0.16],
        // ~95% - Stepping through open Upper Balcony Glass Portal onto Cantilevered Sky-Balcony
        [-0.95, f1Eye, bldgD * 0.32],
        [-1.05, f1Eye, bldgD / 2 + 0.65]
      );
    } else {
      // Single-floor home: glide smoothly back out through the open front foyer into the landscaped front garden
      localPts.push(
        [0, gfEye, bldgD * 0.2],
        [0, 1.76, bldgD / 2 + 1.1],
        [-plotW * 0.24, 1.74, plotD / 2 - 0.9]
      );
    }

    const curve = new THREE.CatmullRomCurve3(localPts.map(toWorld), false, 'centripetal', 0.4);

    return {
      walkCurve: curve,
      gazePoints: {
        facade: toWorld([0, Math.min(3.8, totalH * 0.48), 0]),
        living: toWorld([leftCenter - 0.25, gfEye - 0.24, bldgD * 0.16]),
        dining: toWorld([rightCenter + 0.25, gfEye - 0.28, bldgD * 0.22]),
        kitchen: toWorld([rightCenter + 0.2, gfEye - 0.22, -bldgD * 0.32]),
        groundBed: toWorld([leftCenter - 0.2, gfEye - 0.24, -bldgD * 0.3]),
        upperSuite: toWorld([leftCenter - 0.2, f1Eye - 0.22, bldgD * 0.22]),
        balconyView: toWorld([0, 1.4, plotD / 2 + 3.5]),
      },
    };
  }, [plotW, plotD, bldgW, bldgD, floors, floorH, totalH, rotRad]);

  // Configure natural wide-angle 64° interior lens during walkthrough vs 38° crisp architectural exterior lens
  useLayoutEffect(() => {
    if (camera instanceof THREE.PerspectiveCamera) {
      const aspect = Math.max(1, size.width) / Math.max(1, size.height);
      camera.fov = mode === 'walkthrough' ? (aspect < 1 ? 72 : 64) : 38;
      camera.near = 0.06;
      camera.updateProjectionMatrix();
    }
  }, [camera, mode, size.width, size.height]);

  // Reset user free-look offset when requested
  useEffect(() => {
    yawOffsetRef.current = 0;
    pitchOffsetRef.current = 0;
  }, [lookResetToken]);

  // Enter mode / reposition exterior or dollhouse camera
  useEffect(() => {
    if (mode === 'walkthrough') {
      progressRef.current = 0;
      destinationRef.current = 0.02;
      yawOffsetRef.current = 0;
      pitchOffsetRef.current = 0;
      lookInitRef.current = false;
      lastReportedPct.current = -1;
      const startPos = walkCurve.getPointAt(0);
      camera.position.copy(startPos);
      camera.up.set(0, 1, 0);
      camera.lookAt(gazePoints.facade);
      onWalkProgress?.(0);
      return;
    }

    const dist = span * 1.18;
    if (mode === 'interior') {
      camera.position.set(dist * 0.72, Math.max(10, totalH * 1.85), dist * 0.88);
    } else if (preset === 'front') {
      camera.position.set(0, totalH * 0.62 + 1.8, dist * 1.28);
    } else if (preset === 'left') {
      camera.position.set(-dist * 1.25, totalH * 0.65 + 1.8, 0);
    } else if (preset === 'right') {
      camera.position.set(dist * 1.25, totalH * 0.65 + 1.8, 0);
    } else if (preset === 'top') {
      camera.position.set(0, dist * 1.65, 0.01);
    } else {
      camera.position.set(dist * 0.88, totalH * 0.85 + 3.2, dist * 1.05);
    }

    camera.up.set(0, 1, 0);
    if (orbitRef.current) {
      orbitRef.current.target.set(0, totalH * 0.42, 0);
      orbitRef.current.update();
    } else {
      camera.lookAt(0, totalH * 0.42, 0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, preset, resetToken, camera, span, totalH]);

  // Smoothly glide to room waypoint when user clicks a Walkthrough stop pill
  useEffect(() => {
    if (walkJumpTarget && mode === 'walkthrough') {
      destinationRef.current = THREE.MathUtils.clamp(walkJumpTarget.progress, 0, 1);
      yawOffsetRef.current = 0;
      pitchOffsetRef.current = 0;
    }
  }, [walkJumpTarget, mode]);

  // Interactive Wheel + PointerCapture Drag 360° Look + W/A/S/D & Arrow Keys inside Walkthrough
  useEffect(() => {
    if (mode !== 'walkthrough') return;
    const dom = gl.domElement;
    const prevTouch = dom.style.touchAction;
    const prevCursor = dom.style.cursor;
    dom.style.touchAction = 'none';
    dom.style.cursor = 'grab';
    dom.tabIndex = 0;
    dom.focus({ preventScroll: true });

    const stepAlong = (delta: number) => {
      destinationRef.current = THREE.MathUtils.clamp(destinationRef.current + delta, 0, 1);
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const raw = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 360 : 1);
      stepAlong(THREE.MathUtils.clamp(raw, -220, 220) / 1500);
    };

    let activePointerId: number | null = null;
    let lastX = 0;
    let lastY = 0;

    const onDown = (e: PointerEvent) => {
      activePointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      try {
        dom.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };
    const onMove = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;

      yawOffsetRef.current = THREE.MathUtils.clamp(
        yawOffsetRef.current - dx * 0.0045,
        -Math.PI,
        Math.PI
      );
      if (e.pointerType === 'touch') {
        stepAlong(dy / 450);
      } else {
        pitchOffsetRef.current = THREE.MathUtils.clamp(
          pitchOffsetRef.current - dy * 0.0032,
          -0.48,
          0.48
        );
      }
    };
    const onUp = (e: PointerEvent) => {
      if (activePointerId === e.pointerId) {
        activePointerId = null;
        dom.style.cursor = 'grab';
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (['ArrowUp', 'w', 'W'].includes(e.key)) {
        e.preventDefault();
        stepAlong(0.055);
      } else if (['ArrowDown', 's', 'S'].includes(e.key)) {
        e.preventDefault();
        stepAlong(-0.055);
      } else if (['ArrowLeft', 'a', 'A'].includes(e.key)) {
        e.preventDefault();
        yawOffsetRef.current = THREE.MathUtils.clamp(yawOffsetRef.current + 0.12, -Math.PI, Math.PI);
      } else if (['ArrowRight', 'd', 'D'].includes(e.key)) {
        e.preventDefault();
        yawOffsetRef.current = THREE.MathUtils.clamp(yawOffsetRef.current - 0.12, -Math.PI, Math.PI);
      }
    };

    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('lostpointercapture', onUp);
    dom.addEventListener('keydown', onKey);
    return () => {
      dom.style.touchAction = prevTouch;
      dom.style.cursor = prevCursor;
      dom.removeAttribute('tabindex');
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('lostpointercapture', onUp);
      dom.removeEventListener('keydown', onKey);
    };
  }, [mode, gl]);

  const rawLook = useMemo(() => new THREE.Vector3(), []);
  const lookEuler = useMemo(() => new THREE.Euler(0, 0, 0, 'YXZ'), []);
  const lookQuat = useMemo(() => new THREE.Quaternion(), []);

  useFrame((_, rawDt) => {
    if (mode !== 'walkthrough') return;
    const dt = Math.min(rawDt, 0.08);

    if (autoWalk) {
      destinationRef.current = THREE.MathUtils.clamp(destinationRef.current + dt * 0.052, 0, 1);
      if (destinationRef.current >= 0.999) {
        destinationRef.current = 1;
        onReachEnd?.();
      }
    }

    const prevT = progressRef.current;
    const t = (progressRef.current = THREE.MathUtils.damp(
      progressRef.current,
      destinationRef.current,
      5.0,
      dt
    ));

    const velocity = Math.abs(t - prevT) / Math.max(0.001, dt);
    walkCadenceRef.current += velocity * dt * 20;

    walkCurve.getPointAt(t, camera.position);
    // Subtle natural human walking bob only while moving
    camera.position.y += Math.sin(walkCadenceRef.current) * Math.min(0.015, velocity * 0.028);

    // Compute forward tangent look point and blend smoothly toward curated room focal targets!
    walkCurve.getPointAt(Math.min(1, t + 0.085), rawLook);

    const wFacade = 1 - THREE.MathUtils.smoothstep(t, 0.14, 0.24);
    const wLiving = THREE.MathUtils.smoothstep(t, 0.23, 0.31) * (1 - THREE.MathUtils.smoothstep(t, 0.36, 0.43));
    const wDining = THREE.MathUtils.smoothstep(t, 0.38, 0.44) * (1 - THREE.MathUtils.smoothstep(t, 0.49, 0.55));
    const wKitchen = THREE.MathUtils.smoothstep(t, 0.50, 0.56) * (1 - THREE.MathUtils.smoothstep(t, 0.61, 0.67));
    const wGroundBed =
      THREE.MathUtils.smoothstep(t, 0.64, 0.70) *
      (1 - THREE.MathUtils.smoothstep(t, floors >= 2 ? 0.74 : 0.82, floors >= 2 ? 0.80 : 0.90));
    const wUpper =
      floors >= 2
        ? THREE.MathUtils.smoothstep(t, 0.88, 0.93) * (1 - THREE.MathUtils.smoothstep(t, 0.95, 0.98))
        : 0;
    const wBalcony = floors >= 2 ? THREE.MathUtils.smoothstep(t, 0.95, 0.99) : THREE.MathUtils.smoothstep(t, 0.88, 0.98);

    if (wFacade > 0.01) rawLook.lerp(gazePoints.facade, wFacade * 0.75);
    if (wLiving > 0.01) rawLook.lerp(gazePoints.living, wLiving * 0.88);
    if (wDining > 0.01) rawLook.lerp(gazePoints.dining, wDining * 0.88);
    if (wKitchen > 0.01) rawLook.lerp(gazePoints.kitchen, wKitchen * 0.9);
    if (wGroundBed > 0.01) rawLook.lerp(gazePoints.groundBed, wGroundBed * 0.9);
    if (wUpper > 0.01) rawLook.lerp(gazePoints.upperSuite, wUpper * 0.85);
    if (wBalcony > 0.01) rawLook.lerp(gazePoints.balconyView, wBalcony * 0.85);

    if (!lookInitRef.current) {
      smoothedLookRef.current.copy(rawLook);
      lookInitRef.current = true;
    } else {
      smoothedLookRef.current.x = THREE.MathUtils.damp(smoothedLookRef.current.x, rawLook.x, 7.2, dt);
      smoothedLookRef.current.y = THREE.MathUtils.damp(smoothedLookRef.current.y, rawLook.y, 7.2, dt);
      smoothedLookRef.current.z = THREE.MathUtils.damp(smoothedLookRef.current.z, rawLook.z, 7.2, dt);
    }

    camera.up.set(0, 1, 0);
    camera.lookAt(smoothedLookRef.current);

    // Apply user 360° drag/keyboard look cleanly in YXZ order (zero roll tilt!)
    lookEuler.setFromQuaternion(camera.quaternion, 'YXZ');
    lookEuler.y += yawOffsetRef.current;
    lookEuler.x = THREE.MathUtils.clamp(lookEuler.x + pitchOffsetRef.current, -Math.PI * 0.42, Math.PI * 0.42);
    lookEuler.z = 0;
    lookQuat.setFromEuler(lookEuler);
    camera.quaternion.copy(lookQuat);

    const pct = Math.round(t * 100);
    if (pct !== lastReportedPct.current) {
      lastReportedPct.current = pct;
      onWalkProgress?.(pct);
    }
  });

  if (mode === 'walkthrough') return null;

  return (
    <OrbitControls
      ref={orbitRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2 - 0.04}
      minDistance={3.5}
      maxDistance={span * 3.2}
    />
  );
}

export default function Estimation3DShowcase({
  plot,
  req,
  feasibility,
  styleIndex,
  viewMode,
  cameraPreset,
  selectedFloor,
  nightMode,
  rotationDeg,
  autoWalk,
  walkJumpTarget,
  lookResetToken = 0,
  onWalkProgress,
  onReachEnd,
  resetToken,
}: {
  plot: PlotInput;
  req: ConstructionRequirementsInput;
  feasibility: FeasibilityReport;
  styleIndex: number;
  viewMode: ShowcaseViewMode;
  cameraPreset: ShowcaseCameraPreset;
  selectedFloor: number | 'all';
  nightMode: boolean;
  rotationDeg: number;
  autoWalk: boolean;
  walkJumpTarget: { progress: number; token: number } | null;
  lookResetToken?: number;
  onWalkProgress?: (pct: number) => void;
  onReachEnd?: () => void;
  resetToken: number;
}) {
  const style = FACADE_STYLES[((styleIndex % FACADE_STYLES.length) + FACADE_STYLES.length) % FACADE_STYLES.length];
  const FT_M = 0.3048;

  const plotW = Math.min(55, Math.max(8, feasibility.widthFt * FT_M));
  const plotD = Math.min(65, Math.max(9, feasibility.lengthFt * FT_M));
  const bldgW = Math.max(6.2, plotW - (feasibility.leftSetbackFt + feasibility.rightSetbackFt) * FT_M);
  const bldgD = Math.max(7.2, plotD - (feasibility.frontSetbackFt + feasibility.rearSetbackFt) * FT_M);
  const floors = Math.min(5, Math.max(1, req.floors));
  const floorH = 3.15;
  const totalH = floors * floorH;

  const zones = useMemo(
    () => buildInteriorZones(bldgW, bldgD, floors, Math.max(1, req.bedrooms)),
    [bldgW, bldgD, floors, req.bedrooms]
  );

  const isDollhouse = viewMode === 'interior';
  const isWalkthrough = viewMode === 'walkthrough';
  const visibleFloors =
    selectedFloor === 'all' || isWalkthrough
      ? Array.from({ length: floors }, (_, i) => i)
      : [Math.min(floors - 1, selectedFloor)];

  const topVisibleFloor = Math.max(...visibleFloors);
  const leftWingW = bldgW * 0.54;
  const rightWingW = bldgW - leftWingW;
  const leftWingX = -bldgW / 2 + leftWingW / 2;
  const rightWingX = bldgW / 2 - rightWingW / 2;

  // Stairwell void coordinates along central foyer (x in [-0.68, +0.68], z in [-bldgD*0.38, -bldgD*0.04])
  const stairHalfW = 0.68;
  const stairZFront = -bldgD * 0.04;
  const stairZRear = -bldgD * 0.38;

  return (
    <ShowcaseErrorBoundary>
      <Canvas
        shadows
        gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        camera={{ position: [18, 12, 22], fov: 38, near: 0.06, far: 450 }}
        dpr={[1, 1.75]}
      >
        <color attach="background" args={[nightMode ? '#101928' : '#DAE5EC']} />
        <hemisphereLight
          args={[
            nightMode ? '#7A93B8' : '#FFF8EC',
            nightMode ? '#1F2732' : '#9E9484',
            isWalkthrough ? 0.92 : nightMode ? 0.36 : 0.68,
          ]}
        />
        <directionalLight
          position={[-16, 24, 18]}
          intensity={nightMode ? 0.52 : 2.4}
          color={nightMode ? '#A8C4F0' : '#FFF5E4'}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0002}
        />
        {nightMode && (
          <>
            <pointLight position={[0, 2.6, plotD / 2 - 0.8]} intensity={14} distance={18} color="#FFCC80" />
            <pointLight position={[bldgW * 0.25, totalH + 1.2, bldgD * 0.3]} intensity={12} distance={20} color="#FFD99B" />
          </>
        )}

        <Suspense fallback={null}>
          <Environment
            files="/materials/exterior-sky.hdr"
            ground={nightMode ? undefined : { height: 8, radius: 90, scale: 140 }}
            background={!nightMode}
            environmentIntensity={nightMode ? 0.28 : 0.82}
          />

          <group rotation={[0, (rotationDeg * Math.PI) / 180, 0]}>
            {/* Plot Plinth, Textured Lawn & Front Asphalt Road */}
            <GrassPlot width={plotW} depth={plotD} />
            <Solid
              at={[0, -0.16, 0]}
              size={[plotW + 0.2, 0.32, plotD + 0.2]}
              color="#B5AEA0"
              grain="mineral"
              roughness={0.88}
            />
            <Solid
              at={[0, -0.13, plotD / 2 + 2.2]}
              size={[plotW + 12, 0.24, 4.0]}
              color="#4D5052"
              grain="mineral"
              roughness={0.92}
            />

            {/* Granite Driveway Apron + Central Travertine Entrance Walkway (aligned at x = 0) */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[rightWingX + 0.35, 0.022, (plotD / 2 + bldgD / 2) / 2]} receiveShadow>
              <planeGeometry args={[Math.min(3.1, rightWingW * 0.82), Math.max(1.5, plotD / 2 - bldgD / 2 + 0.4)]} />
              <Surface grain="granite-floor" color="#9E9B95" repeat={[2, 2]} roughness={0.68} />
            </mesh>
            {Array.from({ length: 5 }, (_, idx) => {
              const zPos = bldgD / 2 + 0.45 + idx * ((plotD / 2 - bldgD / 2 - 0.5) / 5);
              return (
                <Solid
                  key={idx}
                  at={[0, 0.03, zPos]}
                  size={[1.45, 0.04, 0.46]}
                  color="#EDE5D6"
                  grain="marble"
                />
              );
            })}

            {/* Reflecting Water Feature / Planter Strip beside Courtyard Walkway */}
            <group position={[-bldgW * 0.32, 0.08, bldgD / 2 + 0.95]}>
              <Solid at={[0, 0, 0]} size={[1.45, 0.16, 1.85]} color={style.accentColor} grain={style.accentGrain} />
              <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
                <planeGeometry args={[1.25, 1.65]} />
                <meshPhysicalMaterial color="#4FA3B8" roughness={0.06} metalness={0.15} transmission={0.35} />
              </mesh>
            </group>

            {/* Boundary Compound Walls & Welcoming Gate (swings wide open during Walkthrough!) */}
            <Solid at={[-plotW / 2, 0.62, 0]} size={[0.18, 1.24, plotD]} color={style.wallColor} grain={style.wallGrain} />
            <Solid at={[plotW / 2, 0.62, 0]} size={[0.18, 1.24, plotD]} color={style.wallColor} grain={style.wallGrain} />
            <Solid at={[0, 0.62, -plotD / 2]} size={[plotW, 1.24, 0.18]} color={style.wallColor} grain={style.wallGrain} />
            {/* Front Compound Wall Left & Right Flanking Segments leaving central Gate opening at x = 0 */}
            <Solid
              at={[-plotW / 4 - 0.65, 0.62, plotD / 2]}
              size={[Math.max(1.2, plotW / 2 - 1.3), 1.24, 0.18]}
              color={style.wallColor}
              grain={style.wallGrain}
            />
            {!isWalkthrough && (
              <>
                <Solid at={[-0.58, 0.58, plotD / 2]} size={[1.1, 1.1, 0.07]} color={style.trimColor} grain="oak" />
                <Solid at={[0.58, 0.58, plotD / 2]} size={[1.1, 1.1, 0.07]} color={style.trimColor} grain="oak" />
              </>
            )}

            {/* Parked Car in Right-Wing Covered Porch */}
            {req.carParkingSpaces > 0 && (
              <LuxuryCar at={[rightWingX + 0.35, 0.02, bldgD / 2 - 0.55]} />
            )}

            {/* Ornamental Trees */}
            <OrnamentalTree at={[-plotW / 2 + 1.15, 0, -plotD / 2 + 1.25]} scale={1.05} />
            <OrnamentalTree at={[plotW / 2 - 1.1, 0, -plotD / 2 + 1.35]} scale={0.92} />
            <OrnamentalTree at={[-plotW / 2 + 1.05, 0, plotD / 2 - 1.2]} scale={0.78} />

            {/* ==============================================================
                DISTINCT ASYMMETRIC PAVILION VILLA MASSING & INTERIORS
               ============================================================== */}
            <group position={[0, 0.16, 0]}>
              {/* Raised Stone Plinth Base */}
              <Solid
                at={[0, -0.08, 0]}
                size={[bldgW + 0.5, 0.18, bldgD + 0.5]}
                color="#CFC7B8"
                grain="granite-floor"
              />

              {visibleFloors.map((fIdx) => {
                const yFloor = fIdx * floorH;
                const extWallH = isDollhouse ? 1.05 : floorH - 0.16;
                const intWallH = isDollhouse ? 1.55 : floorH - 0.18;
                const floorZones = zones.filter((z) => z.floor === fIdx);
                const hasStairCutout = fIdx > 0;

                return (
                  <group key={fIdx} position={[0, yFloor, 0]}>
                    {/* Structural Floor Slab — split cleanly around central stairwell void on upper floors! */}
                    {!hasStairCutout ? (
                      <Solid at={[0, 0, 0]} size={[bldgW, 0.16, bldgD]} color="#EDE7DC" grain="marble-floor" />
                    ) : (
                      <group>
                        {/* Left Slab Wing */}
                        <Solid
                          at={[(-bldgW / 2 - stairHalfW) / 2, 0, 0]}
                          size={[bldgW / 2 - stairHalfW, 0.16, bldgD]}
                          color="#EDE7DC"
                          grain="marble-floor"
                        />
                        {/* Right Slab Wing */}
                        <Solid
                          at={[(bldgW / 2 + stairHalfW) / 2, 0, 0]}
                          size={[bldgW / 2 - stairHalfW, 0.16, bldgD]}
                          color="#EDE7DC"
                          grain="marble-floor"
                        />
                        {/* Front Gallery Bridge Slab in front of stairwell */}
                        <Solid
                          at={[0, 0, (bldgD / 2 + stairZFront) / 2]}
                          size={[stairHalfW * 2, 0.16, bldgD / 2 - stairZFront]}
                          color="#EDE7DC"
                          grain="marble-floor"
                        />
                        {/* Rear Landing Slab behind stairwell */}
                        <Solid
                          at={[0, 0, (-bldgD / 2 + stairZRear) / 2]}
                          size={[stairHalfW * 2, 0.16, bldgD / 2 + stairZRear]}
                          color="#EDE7DC"
                          grain="marble-floor"
                        />
                      </group>
                    )}

                    {/* Central Foyer Marble Runner & Warm Foyer Chandelier Light */}
                    <pointLight
                      position={[0, 2.75, bldgD * 0.16]}
                      intensity={isWalkthrough ? 6.0 : 2.0}
                      distance={8}
                      color="#FFE8C2"
                    />

                    {/* Open Floating Oak Staircase leading up to next floor */}
                    {fIdx < floors - 1 && (
                      <OpenTimberStaircase
                        floorH={floorH}
                        zStart={stairZFront}
                        zEnd={stairZRear}
                        trimColor={style.trimColor}
                      />
                    )}

                    {/* Asymmetric Stepped Cantilever Balcony Slab on Upper Floors */}
                    {fIdx > 0 && (
                      <group position={[leftWingX, 0, bldgD / 2 + 0.72]}>
                        <Solid
                          at={[0, 0, 0]}
                          size={[leftWingW + 0.25, 0.16, 1.45]}
                          color={style.accentColor}
                          grain={style.accentGrain}
                        />
                        {!isDollhouse && (
                          <group position={[0, 0.08, 0.68]}>
                            <BalconyRailing
                              width={leftWingW + 0.2}
                              style={style.railingStyle}
                              trimColor={style.trimColor}
                            />
                          </group>
                        )}
                      </group>
                    )}

                    {/* Exterior Perimeter Walls */}
                    <Solid
                      at={[0, extWallH / 2 + 0.08, -bldgD / 2 + 0.11]}
                      size={[bldgW, extWallH, 0.22]}
                      color={style.wallColor}
                      grain={style.wallGrain}
                    />
                    <Solid
                      at={[-bldgW / 2 + 0.11, extWallH / 2 + 0.08, 0]}
                      size={[0.22, extWallH, bldgD]}
                      color={style.wallColor}
                      grain={style.wallGrain}
                    />
                    <Solid
                      at={[bldgW / 2 - 0.11, extWallH / 2 + 0.08, 0]}
                      size={[0.22, extWallH, bldgD]}
                      color={style.accentColor}
                      grain={style.accentGrain}
                    />

                    {/* Front Facade with Real Open Entrance / Balcony Portals during Walkthrough */}
                    {!isDollhouse ? (
                      <group>
                        {/* Left Wing Corner Pier */}
                        <Solid
                          at={[-bldgW / 2 + 0.42, extWallH / 2 + 0.08, bldgD / 2 - 0.1]}
                          size={[0.84, extWallH, 0.22]}
                          color={style.wallColor}
                          grain={style.wallGrain}
                        />

                        {/* Left Wing Panoramic Glazing (on Upper Floor during Walkthrough, leaves open 1.4m sliding portal at x = -1.05!) */}
                        {!(isWalkthrough && fIdx > 0) ? (
                          <mesh position={[leftWingX - 0.15, extWallH * 0.5 + 0.08, bldgD / 2 - 0.08]}>
                            <boxGeometry args={[Math.max(1.4, leftWingW - 1.65), extWallH * 0.82, 0.06]} />
                            <meshPhysicalMaterial
                              color={nightMode ? '#FFE6B8' : '#A9CBD8'}
                              transparent
                              opacity={nightMode ? 0.55 : 0.42}
                              roughness={0.07}
                              metalness={0.18}
                            />
                          </mesh>
                        ) : (
                          /* Open Sliding Balcony Glass Doorway on Upper Floor during Walkthrough */
                          <Solid
                            at={[-1.05, 2.38, bldgD / 2 - 0.08]}
                            size={[1.6, 0.14, 0.18]}
                            color={style.frameColor}
                          />
                        )}

                        {/* Window Transom Header */}
                        <Solid
                          at={[leftWingX - 0.15, extWallH - 0.05, bldgD / 2 - 0.06]}
                          size={[Math.max(1.45, leftWingW - 1.6), 0.12, 0.14]}
                          color={style.frameColor}
                        />

                        {/* Grand Entrance Double Teak Portal at x = 0 (Swings Open 85° Inward during Walkthrough!) */}
                        {fIdx === 0 && (
                          <group position={[0, 0, bldgD / 2 - 0.04]}>
                            {/* Carved Teak Portal Header & Side Jambs */}
                            <Solid at={[-0.82, 1.24, 0]} size={[0.12, 2.42, 0.22]} color="#5C3A1E" grain="oak" />
                            <Solid at={[0.82, 1.24, 0]} size={[0.12, 2.42, 0.22]} color="#5C3A1E" grain="oak" />
                            <Solid at={[0, 2.42, 0]} size={[1.76, 0.14, 0.24]} color="#5C3A1E" grain="oak" />

                            {!isWalkthrough ? (
                              <>
                                <Solid at={[-0.38, 1.18, 0]} size={[0.74, 2.3, 0.1]} color="#6E4728" grain="oak" />
                                <Solid at={[0.38, 1.18, 0]} size={[0.74, 2.3, 0.1]} color="#6E4728" grain="oak" />
                                <Solid at={[-0.12, 1.18, 0.07]} size={[0.04, 0.82, 0.04]} color="#D4AF37" metalness={0.85} roughness={0.2} />
                                <Solid at={[0.12, 1.18, 0.07]} size={[0.04, 0.82, 0.04]} color="#D4AF37" metalness={0.85} roughness={0.2} />
                              </>
                            ) : (
                              /* Swung-open Teak Door Leaves welcoming you inside! */
                              <>
                                <group position={[-0.76, 0, -0.05]} rotation={[0, Math.PI * 0.46, 0]}>
                                  <Solid at={[0.36, 1.18, 0]} size={[0.72, 2.3, 0.08]} color="#6E4728" grain="oak" />
                                </group>
                                <group position={[0.76, 0, -0.05]} rotation={[0, -Math.PI * 0.46, 0]}>
                                  <Solid at={[-0.36, 1.18, 0]} size={[0.72, 2.3, 0.08]} color="#6E4728" grain="oak" />
                                </group>
                              </>
                            )}
                          </group>
                        )}

                        {/* Right Wing Front Accent Facade + Vertical Louver Fins */}
                        <Solid
                          at={[rightWingX + rightWingW * 0.24, extWallH / 2 + 0.08, bldgD / 2 - 0.25]}
                          size={[rightWingW * 0.52, extWallH, 0.24]}
                          color={style.accentColor}
                          grain={style.accentGrain}
                        />
                        {style.louverCount > 0 &&
                          Array.from({ length: style.louverCount }, (_, lIdx) => {
                            const lx =
                              0.98 +
                              (lIdx * Math.max(0.8, rightWingW * 0.48)) / Math.max(1, style.louverCount - 1);
                            return (
                              <Solid
                                key={lIdx}
                                at={[lx, extWallH / 2 + 0.08, bldgD / 2 + 0.06]}
                                size={[0.07, extWallH, 0.22]}
                                color={style.trimColor}
                                grain="oak"
                              />
                            );
                          })}

                        {style.roofStyle === 'colonnade-cornice' && (
                          <>
                            <Turned
                              at={[-bldgW / 2 + 0.55, extWallH / 2 + 0.08, bldgD / 2 + 0.38]}
                              top={0.18}
                              base={0.22}
                              height={extWallH}
                              color="#EFE5D2"
                              grain="marble"
                            />
                            <Turned
                              at={[0.98, extWallH / 2 + 0.08, bldgD / 2 + 0.38]}
                              top={0.18}
                              base={0.22}
                              height={extWallH}
                              color="#EFE5D2"
                              grain="marble"
                            />
                          </>
                        )}
                      </group>
                    ) : (
                      <Solid
                        at={[0, 0.42, bldgD / 2 - 0.1]}
                        size={[bldgW, 0.68, 0.18]}
                        color={style.wallColor}
                        grain={style.wallGrain}
                      />
                    )}

                    {/* Interior Partition Walls with Open Doorway Thresholds (x in [-1.4..-0.75] and [+0.75..+1.4] kept OPEN!) */}
                    {/* Outer Left Cross Wall (leaves open doorway near central foyer at x = -1.35..-0.74) */}
                    <Solid
                      at={[(-bldgW / 2 + -1.45) / 2, intWallH / 2 + 0.08, -0.04]}
                      size={[Math.max(0.6, bldgW / 2 - 1.45), intWallH, 0.14]}
                      color="#F4F0E8"
                      grain="mineral"
                    />
                    {/* Outer Right Cross Wall (leaves open archway between Dining & Modular Kitchen at x = +0.74..+1.45) */}
                    <Solid
                      at={[(bldgW / 2 + 1.45) / 2, intWallH / 2 + 0.08, -0.04]}
                      size={[Math.max(0.6, bldgW / 2 - 1.45), intWallH, 0.14]}
                      color="#F4F0E8"
                      grain="mineral"
                    />
                    {/* Wooden Cased Doorway Headers over Left & Right Interior Thresholds */}
                    {!isDollhouse && (
                      <>
                        <Solid at={[-1.1, intWallH - 0.18, -0.04]} size={[0.76, 0.48, 0.16]} color="#F4F0E8" grain="mineral" />
                        <Solid at={[1.1, intWallH - 0.18, -0.04]} size={[0.76, 0.48, 0.16]} color="#F4F0E8" grain="mineral" />
                      </>
                    )}

                    {/* Realistic Furnished Interior Rooms */}
                    {floorZones.map((zone) => (
                      <RealisticRoomFurniture
                        key={zone.id}
                        zone={zone}
                        yBase={0.08}
                        showLabels={isDollhouse}
                        isWalkthrough={isWalkthrough}
                        nightMode={nightMode}
                      />
                    ))}
                  </group>
                );
              })}

              {/* ==============================================================
                  DISTINCT ROOF & SKY-TERRACE ARCHITECTURE (Hidden in Dollhouse Mode)
                 ============================================================== */}
              {!isDollhouse && selectedFloor === 'all' && (
                <group position={[0, (topVisibleFloor + 1) * floorH, 0]}>
                  <Solid
                    at={[0, 0.08, 0.25]}
                    size={[bldgW + 0.9, 0.22, bldgD + 1.2]}
                    color={style.roofColor}
                    grain="mineral"
                  />

                  {style.roofStyle === 'sloped-terracotta' ? (
                    <group>
                      <mesh position={[leftWingX, 1.35, 0.2]} rotation={[0, Math.PI / 4, 0]} castShadow>
                        <coneGeometry args={[Math.max(leftWingW, bldgD) * 0.76, 2.5, 4]} />
                        <Surface grain="brick" color={style.roofColor} repeat={[4, 3]} roughness={0.65} />
                      </mesh>
                      <mesh position={[rightWingX, 1.05, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
                        <coneGeometry args={[Math.max(rightWingW, bldgD) * 0.66, 1.9, 4]} />
                        <Surface grain="brick" color={style.roofColor} repeat={[3, 2]} roughness={0.65} />
                      </mesh>
                    </group>
                  ) : style.roofStyle === 'colonnade-cornice' ? (
                    <group>
                      <Solid
                        at={[0, 0.36, 0.25]}
                        size={[bldgW + 1.15, 0.34, bldgD + 1.35]}
                        color={style.accentColor}
                        grain="marble"
                      />
                      <group position={[0, 0.54, bldgD / 2 + 0.75]}>
                        <BalconyRailing width={bldgW + 0.6} style="stone-balustrade" trimColor={style.trimColor} />
                      </group>
                    </group>
                  ) : (
                    <group>
                      <group position={[0, 0.18, bldgD / 2 + 0.78]}>
                        <BalconyRailing
                          width={bldgW + 0.7}
                          style={style.railingStyle}
                          trimColor={style.trimColor}
                        />
                      </group>
                      <group position={[rightWingX, 0, 0.4]}>
                        {[-1, 1].flatMap((px) =>
                          [-1, 1].map((pz) => (
                            <Solid
                              key={`${px}-${pz}`}
                              at={[px * (rightWingW * 0.38), 1.25, pz * (bldgD * 0.28)]}
                              size={[0.14, 2.35, 0.14]}
                              color={style.trimColor}
                            />
                          ))
                        )}
                        {Array.from({ length: 8 }, (_, rIdx) => {
                          const rz = -bldgD * 0.32 + (rIdx * (bldgD * 0.64)) / 7;
                          return (
                            <Solid
                              key={rIdx}
                              at={[0, 2.45, rz]}
                              size={[rightWingW * 0.92, 0.08, 0.1]}
                              color={style.accentColor}
                              grain="oak"
                            />
                          );
                        })}
                      </group>
                    </group>
                  )}
                </group>
              )}
            </group>

            <ContactShadows
              position={[0, 0.02, 0]}
              opacity={nightMode ? 0.25 : 0.4}
              scale={Math.max(plotW, plotD) * 1.5}
              blur={2.0}
              far={18}
            />
          </group>
        </Suspense>

        <WalkthroughController
          mode={viewMode}
          preset={cameraPreset}
          plotW={plotW}
          plotD={plotD}
          bldgW={bldgW}
          bldgD={bldgD}
          floors={floors}
          floorH={floorH}
          rotationDeg={rotationDeg}
          autoWalk={autoWalk}
          walkJumpTarget={walkJumpTarget}
          lookResetToken={lookResetToken}
          onWalkProgress={onWalkProgress}
          onReachEnd={onReachEnd}
          resetToken={resetToken}
        />
      </Canvas>
    </ShowcaseErrorBoundary>
  );
}
