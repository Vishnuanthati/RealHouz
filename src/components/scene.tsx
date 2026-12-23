'use client';

import { ContactShadows, Environment, useTexture } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { Component, Suspense, useEffect, useMemo } from 'react';
import { RepeatWrapping, SRGBColorSpace } from 'three';
import { type Design, type Feasibility, fit, geometry } from '@/lib/engine';
import type { StudioConfig } from '@/lib/studio-architect';
import type { RoomInteriorConfig } from '@/lib/interior-catalog';
import { entranceFraction, Residence } from './residence';
import { BuildingCamera } from './building-camera';
import { GardenShrub } from './garden-shrub';
import { Solid, Surface } from './interior/room-materials';

export type CameraViewPreset = 'perspective' | 'front' | 'rear' | 'left' | 'right' | 'top';

function Block({
  position,
  scale,
  color,
  roughness = 0.75,
  transparent = false,
  opacity = 1,
}: {
  position: [number, number, number];
  scale: [number, number, number];
  color: string;
  roughness?: number;
  transparent?: boolean;
  opacity?: number;
}) {
  return (
    <mesh position={position} castShadow={!transparent} receiveShadow>
      <boxGeometry args={scale} />
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        transparent={transparent}
        opacity={opacity}
      />
    </mesh>
  );
}

function House({
  design,
  result,
  config,
  floorFilter,
  exploded,
  interiorCutaway,
  walking,
  nightMode,
  interiorRooms,
}: {
  design: Design;
  result: Feasibility;
  config?: StudioConfig;
  floorFilter: number | 'all';
  exploded: boolean;
  interiorCutaway: boolean;
  nightMode: boolean;
  walking: boolean;
  interiorRooms?: Record<string, RoomInteriorConfig>;
}) {
  const g = geometry(result, design);
  return (
    <group
      position={[g.x + g.width / 2 - result.width / 2, 0.12, g.y + g.depth / 2 - result.depth / 2]}
      rotation={[0, (design.rotation * Math.PI) / 180, 0]}
    >
      <Residence
        design={design}
        nightMode={nightMode}
        walking={walking}
        interiorRooms={interiorRooms}
        config={config}
        floorFilter={floorFilter}
        exploded={exploded}
        interiorCutaway={interiorCutaway}
      />
    </group>
  );
}

function Lawn({ width, depth }: { width: number; depth: number }) {
  const source = useTexture('/materials/garden-ground.jpg');
  const map = useMemo(() => {
    const t = source.clone();
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(Math.max(2, width / 3.2), Math.max(2, depth / 3.2));
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  }, [source, width, depth]);
  useEffect(() => () => map.dispose(), [map]);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.014, 0]} receiveShadow>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial map={map} roughness={0.94} color="#dfe6d5" />
    </mesh>
  );
}

function ParkedCar() {
  return (
    <group>
      <Solid
        at={[0, 0.05, 0]}
        size={[1.66, 0.54, 3.58]}
        radius={0.18}
        color="#4a5b58"
        metalness={0.68}
        roughness={0.2}
      />
      <Solid
        at={[0, 0.43, -0.08]}
        size={[1.42, 0.57, 1.96]}
        radius={0.25}
        color="#2c3937"
        metalness={0.66}
        roughness={0.12}
      />
      <Solid
        at={[0, 0.71, -0.09]}
        size={[1.24, 0.055, 1.54]}
        radius={0.025}
        color="#586760"
        metalness={0.54}
        roughness={0.18}
      />
      {[-1, 1].flatMap((side) =>
        [-1, 1].map((end) => (
          <group key={side + ',' + end} position={[side * 0.78, -0.15, end * 1.08]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.29, 0.29, 0.19, 32]} />
              <meshStandardMaterial color="#272928" roughness={0.72} />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.17, 0.17, 0.2, 20]} />
              <meshStandardMaterial color="#b9bebc" metalness={0.8} roughness={0.22} />
            </mesh>
          </group>
        )),
      )}
      {[-1, 1].map((side) => (
        <Solid
          key={side}
          at={[side * 0.54, 0.12, 1.78]}
          size={[0.36, 0.068, 0.026]}
          color="#f1f3ea"
          roughness={0.14}
        />
      ))}
    </group>
  );
}

function PathwayBollard({
  at,
  nightMode,
}: {
  at: [number, number, number];
  nightMode: boolean;
}) {
  return (
    <group position={at}>
      <Solid at={[0, 0.24, 0]} size={[0.09, 0.48, 0.09]} radius={0.02} color="#3a3630" metalness={0.5} />
      <mesh position={[0, 0.5, 0]}>
        <boxGeometry args={[0.075, 0.08, 0.075]} />
        <meshStandardMaterial
          color="#fff4db"
          emissive="#ffc475"
          emissiveIntensity={nightMode ? 3.2 : 0.45}
        />
      </mesh>
    </group>
  );
}

class SceneBoundary extends Component<{ children: React.ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="scene-fallback">
        3D is unavailable on this device. Open the 2D plan in Building Studio.
      </div>
    ) : (
      this.props.children
    );
  }
}

export default function Scene({
  result,
  design,
  top = false,
  frontage = 'South',
  presentation = false,
  config,
  viewPreset,
  floorFilter = 'all',
  exploded = false,
  interiorCutaway = false,
  nightMode = false,
  walking = false,
  autoWalk = false,
  walkJumpTarget,
  onWalkProgress,
  redesignAngleOffset = 0,
  interiorRooms,
  cameraResetToken = 0,
}: {
  result: Feasibility;
  design: Design;
  top?: boolean;
  frontage?: string;
  presentation?: boolean;
  config?: StudioConfig;
  viewPreset?: CameraViewPreset;
  floorFilter?: number | 'all';
  exploded?: boolean;
  interiorCutaway?: boolean;
  nightMode?: boolean;
  walking?: boolean;
  autoWalk?: boolean;
  walkJumpTarget?: { progress: number; token: number } | null;
  onWalkProgress?: (progress: number) => void;
  redesignAngleOffset?: number;
  interiorRooms?: Record<string, RoomInteriorConfig>;
  cameraResetToken?: number;
}) {
  const bad = fit(result, design) === 'Exceeds Checked Limits';
  const baseHeight = geometry(result, design).height;
  const height = exploded ? baseHeight * 1.35 : baseHeight;
  const span = Math.max(result.width, result.depth, design.width, design.depth, height, 8);
  const targetY = presentation ? height * 0.44 : height * 0.36;

  const activePreset: CameraViewPreset = viewPreset ?? (top ? 'top' : 'perspective');

  // Compute world X of the building entrance when rotation === 0 so stone footpath & gate align cleanly
  const yaw = (design.rotation * Math.PI) / 180;
  const localEntryX = design.width * entranceFraction(design.style, design.facadeVariant);
  const localFrontZ = design.depth * 0.48;
  const worldEntryX = design.x + localEntryX * Math.cos(yaw) + localFrontZ * Math.sin(yaw);
  const clampedGateX = Math.max(
    -result.width * 0.32,
    Math.min(result.width * 0.34, design.rotation === 0 ? worldEntryX : result.width * 0.08),
  );

  const wallGrain =
    config?.exterior.compoundWallDesign === 'Exposed Brick & Grill'
      ? 'brick'
      : config?.exterior.compoundWallDesign === 'Stone Plinth + Iron'
        ? 'marble'
        : 'mineral';
  const wallTint =
    config?.exterior.compoundWallDesign === 'Exposed Brick & Grill'
      ? '#dfc1a7'
      : config?.exterior.wallColor ?? '#e9e2d4';

  const gateWidth = Math.min(3.4, result.width * 0.26);
  const leftFrontSegW = Math.max(0.4, clampedGateX - gateWidth / 2 - -result.width / 2);
  const leftFrontSegX = -result.width / 2 + leftFrontSegW / 2;
  const rightFrontSegW = Math.max(0.4, result.width / 2 - (clampedGateX + gateWidth / 2));
  const rightFrontSegX = result.width / 2 - rightFrontSegW / 2;

  return (
    <SceneBoundary>
      <Canvas
        frameloop="demand"
        shadows
        gl={{ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        camera={{
          position: [16, 10, 22],
          fov: 37,
          near: 0.045,
          far: Math.max(400, span * 10),
        }}
        dpr={[1, 1.65]}
      >
        <color attach="background" args={[nightMode ? '#141f30' : '#dce6ea']} />
        <hemisphereLight
          args={[
            nightMode ? '#7c93b5' : '#fff7ea',
            nightMode ? '#222b35' : '#a89d8e',
            nightMode ? 0.32 : 0.62,
          ]}
        />
        <directionalLight
          position={[-15, 21, 16]}
          intensity={nightMode ? 0.48 : 2.35}
          color={nightMode ? '#a5c4f3' : '#fff6e6'}
          shadow-bias={-0.00018}
          shadow-normalBias={0.014}
          shadow-camera-left={-span * 1.15}
          shadow-camera-right={span * 1.15}
          shadow-camera-top={span * 1.15}
          shadow-camera-bottom={-span * 1.15}
          shadow-camera-near={0.5}
          shadow-camera-far={span * 5}
          castShadow
          shadow-mapSize={[2048, 2048]}
        />
        {nightMode && (
          <>
            <pointLight
              position={[clampedGateX, 2.4, result.depth * 0.46]}
              intensity={16}
              distance={20}
              color="#ffcf87"
            />
            <pointLight
              position={[0, height * 0.62, 0]}
              intensity={12}
              distance={18}
              color="#ffdf9e"
            />
          </>
        )}

        <Suspense fallback={null}>
          <Environment
            files="/materials/exterior-sky.hdr"
            ground={nightMode ? undefined : { height: 8, radius: 85, scale: 150 }}
            background={!nightMode}
            environmentIntensity={nightMode ? 0.24 : 0.82}
            backgroundIntensity={0.88}
          />
          <group>
            <Lawn width={result.width} depth={result.depth} />

            {/* Plot ground plinth with textured stone border */}
            <Solid
              at={[0, -0.17, 0]}
              size={[result.width + 0.14, 0.34, result.depth + 0.14]}
              color={config?.outdoor.privateGarden ? '#98a18c' : '#afa99b'}
              grain="mineral"
              roughness={0.88}
            />

            {/* Front Road, Sidewalk Curbs & Crisp Lane Markings */}
            <Solid
              at={[0, -0.14, result.depth / 2 + 2.25]}
              size={[result.width + 12, 0.24, 4.1]}
              color="#636360"
              grain="mineral"
              roughness={0.92}
            />
            {/* Pedestrian sidewalk & granite road curb */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.008, result.depth / 2 + 0.25]}
              receiveShadow
            >
              <planeGeometry args={[result.width + 12, 0.52]} />
              <Surface
                grain="granite-floor"
                color="#cbc5b9"
                repeat={[(result.width + 12) / 1.5, 0.4]}
                roughness={0.76}
              />
            </mesh>
            {[-6, -3, 0, 3, 6].map((lx) => (
              <Block
                key={lx}
                position={[lx, 0.002, result.depth / 2 + 2.25]}
                scale={[1.55, 0.015, 0.095]}
                color="#fbfaf3"
              />
            ))}

            {/* Granite Driveway Apron under Car Parking */}
            {config?.outdoor.carParking && design.stilt && !presentation && (
              <mesh
                rotation={[-Math.PI / 2, 0, 0]}
                position={[-result.width * 0.23, 0.022, result.depth / 2 - 1.45]}
                receiveShadow
              >
                <planeGeometry args={[Math.min(4.2, result.width * 0.36), 3.4]} />
                <Surface grain="granite-floor" color="#b8b3aa" repeat={[2.6, 2.2]} roughness={0.72} />
              </mesh>
            )}

            {/* Travertine Stepping-Stone Garden Footpath from Gate to Main Entrance */}
            {!presentation &&
              Array.from({ length: 6 }, (_, idx) => {
                const t = idx / 5;
                const pz = (result.depth / 2 - 0.15) * (1 - t) + (design.depth * 0.36 + design.y) * t;
                const px = clampedGateX * (1 - t) + worldEntryX * t;
                return (
                  <mesh
                    key={idx}
                    rotation={[-Math.PI / 2, 0, 0]}
                    position={[px, 0.024, pz]}
                    receiveShadow
                  >
                    <planeGeometry args={[1.18, 0.56]} />
                    <Surface grain="marble-floor" color="#dfd7c8" repeat={[1, 0.5]} roughness={0.54} />
                  </mesh>
                );
              })}

            {/* Garden Pathway Bollard Lights */}
            {!presentation && (
              <>
                <PathwayBollard
                  at={[clampedGateX - 0.85, 0.02, result.depth / 2 - 0.85]}
                  nightMode={nightMode}
                />
                <PathwayBollard
                  at={[clampedGateX + 0.85, 0.02, result.depth / 2 - 2.1]}
                  nightMode={nightMode}
                />
              </>
            )}

            {/* Architectural Boundary Compound Wall, Stone Coping, Lantern Pillars & Automated Gate */}
            {config?.outdoor.boundaryWall && !presentation && (
              <group>
                {/* Left, Right & Rear compound walls */}
                <Solid
                  at={[-result.width / 2, 0.58, 0]}
                  size={[0.18, 1.16, result.depth]}
                  color={wallTint}
                  grain={wallGrain}
                />
                <Solid
                  at={[-result.width / 2, 1.19, 0]}
                  size={[0.24, 0.06, result.depth + 0.06]}
                  color="#cfc7b8"
                  grain="marble"
                />
                <Solid
                  at={[result.width / 2, 0.58, 0]}
                  size={[0.18, 1.16, result.depth]}
                  color={wallTint}
                  grain={wallGrain}
                />
                <Solid
                  at={[result.width / 2, 1.19, 0]}
                  size={[0.24, 0.06, result.depth + 0.06]}
                  color="#cfc7b8"
                  grain="marble"
                />
                <Solid
                  at={[0, 0.58, -result.depth / 2]}
                  size={[result.width, 1.16, 0.18]}
                  color={wallTint}
                  grain={wallGrain}
                />
                <Solid
                  at={[0, 1.19, -result.depth / 2]}
                  size={[result.width + 0.06, 0.06, 0.24]}
                  color="#cfc7b8"
                  grain="marble"
                />

                {/* Front compound wall segments flanking the entrance gate */}
                {leftFrontSegW > 0.45 && (
                  <>
                    <Solid
                      at={[leftFrontSegX, 0.58, result.depth / 2]}
                      size={[leftFrontSegW, 1.16, 0.18]}
                      color={wallTint}
                      grain={wallGrain}
                    />
                    <Solid
                      at={[leftFrontSegX, 1.19, result.depth / 2]}
                      size={[leftFrontSegW, 0.06, 0.24]}
                      color="#cfc7b8"
                      grain="marble"
                    />
                  </>
                )}
                {rightFrontSegW > 0.45 && (
                  <>
                    <Solid
                      at={[rightFrontSegX, 0.58, result.depth / 2]}
                      size={[rightFrontSegW, 1.16, 0.18]}
                      color={wallTint}
                      grain={wallGrain}
                    />
                    <Solid
                      at={[rightFrontSegX, 1.19, result.depth / 2]}
                      size={[rightFrontSegW, 0.06, 0.24]}
                      color="#cfc7b8"
                      grain="marble"
                    />
                  </>
                )}

                {/* Twin Entrance Gate Pillars with Warm Architectural Lanterns */}
                {[-1, 1].map((side) => {
                  const px = clampedGateX + side * (gateWidth / 2 + 0.16);
                  return (
                    <group key={side} position={[px, 0, result.depth / 2]}>
                      <Solid
                        at={[0, 0.68, 0]}
                        size={[0.34, 1.36, 0.34]}
                        color="#ddd5c5"
                        grain="marble"
                      />
                      <Solid
                        at={[0, 1.39, 0]}
                        size={[0.42, 0.07, 0.42]}
                        color="#c4baa7"
                        grain="marble"
                      />
                      {/* Warm Lantern Crown */}
                      <Solid
                        at={[0, 1.47, 0]}
                        size={[0.16, 0.1, 0.16]}
                        color="#3b3630"
                        metalness={0.6}
                      />
                      <mesh position={[0, 1.56, 0]}>
                        <boxGeometry args={[0.12, 0.12, 0.12]} />
                        <meshStandardMaterial
                          color="#fff3d6"
                          emissive="#ffc270"
                          emissiveIntensity={nightMode ? 3.5 : 0.55}
                        />
                      </mesh>
                    </group>
                  );
                })}

                {/* Automated Timber & Bronze-Steel Sliding Gate (slides open smoothly during Walkthrough!) */}
                <group
                  position={[
                    clampedGateX - (walking ? gateWidth * 0.92 : 0),
                    0,
                    result.depth / 2 - 0.04,
                  ]}
                >
                  <Solid
                    at={[0, 0.58, 0]}
                    size={[gateWidth - 0.08, 1.06, 0.055]}
                    color="#38342f"
                    metalness={0.55}
                    roughness={0.35}
                  />
                  {Array.from({ length: 7 }, (_, sIdx) => (
                    <Solid
                      key={sIdx}
                      at={[0, 0.18 + sIdx * 0.135, 0.015]}
                      size={[gateWidth - 0.22, 0.085, 0.05]}
                      color="#8f5d38"
                      grain="oak"
                    />
                  ))}
                </group>
              </group>
            )}

            {/* Realistic Swimming Pool with Travertine Deck, Crystal Water & Teak Loungers */}
            {config?.outdoor.swimmingPool && !presentation && (
              <group position={[result.width * 0.22, 0.03, -result.depth / 2 + 1.55]}>
                <Solid
                  at={[0, 0.03, 0]}
                  size={[3.75, 0.1, 2.3]}
                  color="#e2dbd0"
                  grain="marble-floor"
                  roughness={0.42}
                />
                <Block position={[0, 0.045, 0]} scale={[3.15, 0.08, 1.75]} color="#166a8f" roughness={0.5} />
                <mesh position={[0, 0.09, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <planeGeometry args={[3.12, 1.72]} />
                  <meshPhysicalMaterial
                    color="#38bdf8"
                    roughness={0.05}
                    metalness={0.05}
                    ior={1.333}
                    reflectivity={0.92}
                    clearcoat={1}
                    clearcoatRoughness={0.04}
                    transparent
                    opacity={0.82}
                  />
                </mesh>
                {/* Poolside Teak Sun Lounger */}
                <Solid
                  at={[-1.48, 0.18, 0]}
                  size={[0.58, 0.12, 1.48]}
                  radius={0.03}
                  color="#9e6d45"
                  grain="oak"
                />
                <Solid
                  at={[-1.48, 0.26, -0.38]}
                  size={[0.52, 0.08, 0.56]}
                  radius={0.03}
                  rotation={[0.38, 0, 0]}
                  color="#f2ede2"
                  grain="linen"
                />
                {nightMode && (
                  <pointLight position={[0, 0.35, 0]} intensity={6} distance={5} color="#38bdf8" />
                )}
              </group>
            )}

            {/* Parked Car Pavilion (only when stilt parking & car parking are enabled so it never clips into ground-floor rooms) */}
            {config?.outdoor.carParking && design.stilt && !presentation && (
              <group
                rotation={[0, 0, 0]}
                position={[-result.width * 0.24, 0.45, result.depth / 2 - 1.95]}
              >
                <ParkedCar />
              </group>
            )}

            {/* Subtle Architectural Buildable Setback Border (keeps grass texture clean!) */}
            {!walking && !presentation && result.footprint !== undefined && (
              <group position={[0, 0.024, (result.rear! - result.front!) / 2]}>
                {[-1, 1].map((side) => (
                  <Block
                    key={'x' + side}
                    position={[side * (result.buildWidth! / 2), 0, 0]}
                    scale={[0.06, 0.012, result.buildDepth!]}
                    color={bad ? '#dc6b57' : '#2d8a7e'}
                    transparent
                    opacity={0.65}
                  />
                ))}
                {[-1, 1].map((side) => (
                  <Block
                    key={'z' + side}
                    position={[0, 0, side * (result.buildDepth! / 2)]}
                    scale={[result.buildWidth!, 0.012, 0.06]}
                    color={bad ? '#dc6b57' : '#2d8a7e'}
                    transparent
                    opacity={0.65}
                  />
                ))}
              </group>
            )}
            {!walking && !presentation && result.maxHeight !== undefined && bad && (
              <mesh position={[0, result.maxHeight / 2, (result.rear! - result.front!) / 2]}>
                <boxGeometry args={[result.buildWidth, result.maxHeight, result.buildDepth]} />
                <meshBasicMaterial color="#dc6b57" wireframe transparent opacity={0.28} />
              </mesh>
            )}

            <House
              design={design}
              nightMode={nightMode}
              walking={walking}
              interiorRooms={interiorRooms}
              result={result}
              config={config}
              floorFilter={floorFilter}
              exploded={exploded}
              interiorCutaway={interiorCutaway}
            />

            {/* Landscaped Corner & Garden Shrubs */}
            {[-1, 1].map((s) => (
              <GardenShrub
                height={2.85}
                key={s}
                at={[s * (result.width / 2 - 0.92), 0, -result.depth / 2 + 0.96]}
                angle={s}
              />
            ))}
            <GardenShrub
              height={1.35}
              at={[result.width / 2 - 0.88, 0, result.depth / 2 - 1.1]}
              angle={2.1}
            />
            {config?.outdoor.privateGarden && (
              <>
                <GardenShrub
                  height={1.52}
                  at={[-result.width / 2 + 1.25, 0, -result.depth / 2 + 2.65]}
                  angle={0.7}
                />
                <GardenShrub
                  height={1.15}
                  at={[clampedGateX - 1.35, 0, result.depth / 2 - 1.15]}
                  angle={1.4}
                />
              </>
            )}

            {/* Soft Grounding Contact Shadows */}
            <ContactShadows
              position={[0, 0.028, 0]}
              frames={1}
              key={`${design.width}-${design.depth}-${design.rotation}-${design.facadeVariant ?? 0}-${exploded}-${walking}`}
              opacity={nightMode ? 0.24 : 0.36}
              scale={Math.max(result.width, result.depth) * 1.45}
              blur={2.1}
              far={16}
            />

            {/* North Compass */}
            <group
              position={[-result.width / 2 - 1.8, 0.05, -result.depth / 2]}
              rotation={[
                0,
                (
                  { South: 0, North: Math.PI, East: -Math.PI / 2, West: Math.PI / 2 } as Record<
                    string,
                    number
                  >
                )[frontage] ?? 0,
                0,
              ]}
            >
              <Block position={[0, 0, 0]} scale={[0.08, 0.05, 1.5]} color="#926C15" />
              <mesh position={[0, 0, -0.95]} rotation={[-Math.PI / 2, 0, 0]}>
                <coneGeometry args={[0.25, 0.5, 3]} />
                <meshStandardMaterial color="#926C15" />
              </mesh>
            </group>
          </group>
        </Suspense>
        <BuildingCamera
          design={design}
          preset={activePreset}
          span={span}
          targetY={targetY}
          walking={walking}
          autoWalk={autoWalk}
          walkJumpTarget={walkJumpTarget}
          onWalkProgress={onWalkProgress}
          redesignAngleOffset={redesignAngleOffset}
          reset={cameraResetToken}
        />
      </Canvas>
    </SceneBoundary>
  );
}
