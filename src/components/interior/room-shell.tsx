'use client';

import { useGLTF, useTexture } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { Color, DoubleSide, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import type { RoomInteriorConfig } from '@/lib/interior-catalog';
import { Solid, Surface, Turned, type Grain } from './room-materials';

export function Curtain({ width, color }: { width: number; color: string }) {
  const cloth = useMemo(() => {
    const geo = new PlaneGeometry(width, 2.47, 84, 12);
    const vertices = geo.attributes.position;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i),
        y = vertices.getY(i);
      const u = x / width + 0.5,
        fall = (1.235 - y) / 2.47;
      const fold = Math.cos(u * Math.PI * 14 + fall * 0.42);
      vertices.setXYZ(i, x * (0.88 + 0.12 * fall), y + 0.009 * fold * fall, fold * (0.032 + 0.022 * fall));
    }
    geo.computeVertexNormals();
    return geo;
  }, [width]);
  useEffect(() => () => cloth.dispose(), [cloth]);
  return (
    <mesh geometry={cloth} castShadow receiveShadow>
      <Surface grain="linen" color={color} repeat={[1, 5]} roughness={0.95} />
    </mesh>
  );
}

export function Houseplant({
  x,
  z,
  color,
  scale = 0.94,
}: {
  x: number;
  z: number;
  color: string;
  scale?: number;
}) {
  const { scene } = useGLTF('/models/potted-plant/plant.gltf', false);
  const plant = useMemo(() => {
    const root = scene.clone(true);
    const pot = root.getObjectByName('potted_plant_01_pot') as Mesh;
    const material = (pot.material as MeshStandardMaterial).clone();
    pot.material = material;
    root.traverse((node) => {
      if (node instanceof Mesh) node.castShadow = node.receiveShadow = true;
    });
    return { root, material };
  }, [scene]);
  useLayoutEffect(() => {
    plant.material.color.set(color).lerp(new Color('#fff8ef'), 0.38);
  }, [plant, color]);
  useEffect(() => () => plant.material.dispose(), [plant]);
  return <primitive object={plant.root} position={[x, 0.017, z]} scale={scale} />;
}
function WindowWall({
  w,
  d,
  color,
  frame,
  curtain,
  night,
}: {
  w: number;
  d: number;
  color: string;
  frame: string;
  curtain?: string;
  night: boolean;
}) {
  const view = useTexture('/materials/lake-view.webp');
  view.colorSpace = SRGBColorSpace;
  const opening = d * 0.61,
    sill = 0.66,
    head = 2.4,
    height = head - sill;
  return (
    <group position={[-w / 2, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
      <Solid at={[0, sill / 2, 0]} size={[d, sill, 0.1]} color={color} />
      <Solid at={[0, (2.8 + head) / 2, 0]} size={[d, 2.8 - head, 0.1]} color={color} />
      {[-1, 1].map((sign) => (
        <Solid
          key={sign}
          at={[(sign * (d + opening)) / 4, (sill + head) / 2, 0]}
          size={[(d - opening) / 2, height, 0.1]}
          color={color}
        />
      ))}
      <mesh position={[0, (sill + head) / 2, -0.06]}>
        <planeGeometry args={[opening + 0.02, height + 0.02]} />
        <meshBasicMaterial
          map={view}
          color={night ? '#3a4960' : '#fff8ec'}
          toneMapped={false}
          side={DoubleSide}
        />
      </mesh>
      {[-0.5, 0, 0.5].map((n) => (
        <Solid
          key={n}
          at={[opening * n, (sill + head) / 2, 0.018]}
          size={[0.034, height, 0.06]}
          color={frame}
        />
      ))}
      {[sill, head].map((y) => (
        <Solid key={y} at={[0, y, 0.02]} size={[opening, 0.04, 0.06]} color={frame} />
      ))}
      <Solid
        at={[0, sill - 0.024, 0.045]}
        size={[opening + 0.14, 0.045, 0.18]}
        color="#ded5c5"
        grain="marble"
      />
      <Solid at={[0, 0.076, 0.057]} size={[d, 0.15, 0.025]} color="#d7cebf" />
      {curtain && (
        <>
          <Solid at={[0, 2.56, 0.12]} size={[opening + d * 0.22, 0.025, 0.03]} color="#53483c" />
          {[-1, 1].map((sign) => (
            <group key={sign} position={[sign * opening * 0.49, 1.29, 0.135]}>
              <Curtain width={d * 0.156} color={curtain} />
            </group>
          ))}
        </>
      )}
    </group>
  );
}

export function FramedPrint({ width, wood, abstract }: { width: number; wood: string; abstract: boolean }) {
  const map = useTexture(abstract ? '/materials/hills-print.webp' : '/materials/campagna.webp');
  map.colorSpace = SRGBColorSpace;
  const height = width * (abstract ? 0.56 : 0.74);
  return (
    <>
      <Solid at={[0, 0, 0]} size={[width, height, 0.045]} grain="oak" color={wood} />
      <Solid at={[0, 0, 0.024]} size={[width - 0.034, height - 0.034, 0.003]} color="#f5efdf" />
      <mesh position={[0, 0, 0.027]} receiveShadow>
        <planeGeometry args={[width * 0.91, width * (abstract ? 0.485 : 0.653)]} />
        <meshStandardMaterial map={map} roughness={1} />
      </mesh>
    </>
  );
}

export function RoomLights({
  cfg,
  w,
  d,
  light,
}: {
  cfg?: RoomInteriorConfig;
  w: number;
  d: number;
  light: string;
}) {
  const fixture = cfg?.lightingFixture ?? 'Pendant lights';
  const brass = '#98734b';
  if (fixture === 'Natural daylight') return null;
  const floorLamp = fixture === 'Floor lamps',
    tableLamp = fixture === 'Table lamps';
  const wallLamp = fixture === 'Wall lights';
  const hanging = ['Pendant lights', 'Decorative lights', 'Chandeliers'].includes(fixture);
  const count = fixture === 'Chandeliers' ? 3 : hanging ? 2 : 1;
  const baseY = floorLamp ? 1.5 : tableLamp ? 0.85 : wallLamp ? 1.85 : hanging ? 2.26 : 2.7;
  return (
    <group position={[w * (wallLamp ? 0.28 : -0.28), baseY, -d * (wallLamp ? 0.46 : 0.27)]}>
      {(floorLamp || tableLamp) && (
        <>
          <Turned at={[0, -baseY / 2, 0]} top={0.013} height={baseY} color={brass} metalness={0.65} />
          <Turned at={[0, -baseY + 0.04, 0]} top={0.15} height={0.05} color={brass} metalness={0.6} />
        </>
      )}
      {Array.from({ length: count }, (_, i) => (
        <group key={i} position={[(i - (count - 1) / 2) * 0.32, -i * 0.11, 0]}>
          {hanging && (
            <Turned
              at={[0, (2.8 - baseY + i * 0.11) / 2, 0]}
              height={2.8 - baseY + i * 0.11}
              top={0.006}
              color={brass}
            />
          )}
          {fixture === 'LED strip lights' ? (
            <mesh>
              <boxGeometry args={[w * 0.36, 0.018, 0.03]} />
              <meshBasicMaterial color={light} />
            </mesh>
          ) : (
            <>
              <mesh castShadow scale={[1, hanging || floorLamp || tableLamp ? 0.95 : 0.5, 1]}>
                <sphereGeometry args={[0.135, 32, 20]} />
                <meshStandardMaterial
                  color="#fff5e0"
                  emissive={light}
                  emissiveIntensity={0.64}
                  roughness={0.34}
                />
              </mesh>
              <Turned
                at={[0, 0.105, 0]}
                top={0.03}
                base={0.067}
                height={0.064}
                color={brass}
                metalness={0.7}
              />
            </>
          )}
        </group>
      ))}
    </group>
  );
}

export function RoomShell({
  w,
  d,
  cfg,
  wall,
  wood,
  stone,
  eye,
  night,
  bath,
  kitchen,
  light,
}: {
  w: number;
  d: number;
  cfg?: RoomInteriorConfig;
  wall: string;
  wood: string;
  stone: boolean;
  eye: boolean;
  night: boolean;
  bath: boolean;
  kitchen: boolean;
  light: string;
}) {
  const floor = cfg?.flooringMaterial ?? (stone ? 'Natural stone' : 'Oak flooring');
  const timber = /oak|wood|laminate|vinyl/i.test(floor);
  const finish = cfg?.floorFinish;
  const floorGrain: Grain = timber
    ? 'oak-floor'
    : /carpet/i.test(floor)
      ? 'woven-rug'
      : /granite/i.test(floor)
        ? 'granite-floor'
        : /tiles/i.test(floor)
          ? 'ceramic-floor'
          : 'marble-floor';
  const wallFinish = cfg?.wallTreatment;
  const wallGrain = bath
    ? cfg?.bathWallTiles === 'Terrazzo Accent'
      ? 'mineral'
      : 'marble-floor'
    : wallFinish === 'Wooden wall panels'
      ? 'oak'
      : wallFinish === 'Marble wall panels'
        ? 'marble'
        : wallFinish === 'Stone cladding'
          ? 'marble-floor'
          : wallFinish === 'Wallpaper'
            ? 'linen'
            : wallFinish === 'Textured walls'
              ? 'mineral'
              : undefined;
  const ceiling = cfg?.ceilingColor ?? '#f5f0e8';
  return (
    <>
      <Solid at={[0, -0.075, 0]} size={[w + 0.1, 0.14, d + 0.1]} color="#9e9588" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[w, d]} />
        <Surface
          grain={floorGrain}
          color={cfg?.floorColor ?? (timber ? '#d2b18d' : '#dfd9cf')}
          repeat={[w / (timber ? 2.6 : 2), d / (timber ? 1.5 : 2)]}
          roughness={finish === 'Glossy' ? 0.15 : finish === 'Textured' ? 0.9 : 0.52}
        />
      </mesh>
      <WindowWall
        w={w}
        d={d}
        color={cfg?.leftWallColor || cfg?.accentWallColor || wall}
        frame={cfg?.windowFrameColor ?? '#504a40'}
        night={night}
        curtain={cfg?.decor.curtains === false ? undefined : (cfg?.curtainColor ?? '#e2d9c8')}
      />
      <group position={[0, 0, -d / 2]}>
        <Solid
          at={[0, 1.4, 0]}
          size={[w + 0.1, 2.8, 0.1]}
          color={wallFinish === 'Wooden wall panels' ? wood : cfg?.backWallColor || wall}
          grain={wallGrain}
        />
        <Solid at={[0, 0.076, 0.057]} size={[w, 0.15, 0.025]} color="#d7cebf" />
        {(wallFinish === 'Wooden wall panels' || wallFinish === 'Decorative wall design') &&
          Array.from({ length: 17 }, (_, i) => (
            <Solid
              key={i}
              at={[((i - 8) * w) / 17, 1.4, 0.06]}
              size={[0.022, 2.8, 0.025]}
              color={wallFinish === 'Wooden wall panels' ? wood : wall}
            />
          ))}
        {!bath && !kitchen && cfg?.wallArt !== false && cfg?.decor.paintings !== false && (
          <group position={[0, 1.78, 0.088]}>
            <FramedPrint
              width={Math.min(w * 0.43, 1.48)}
              wood={wood}
              abstract={['Modern', 'Industrial', 'Minimalist'].includes(cfg?.style ?? '')}
            />
          </group>
        )}
      </group>
      {kitchen && cfg?.wallArt && cfg.decor.paintings && (
        <group position={[-w / 2 + 0.08, 1.69, d * 0.437]} rotation={[0, Math.PI / 2, 0]}>
          <FramedPrint width={Math.min(0.48, d * 0.1)} wood={wood} abstract />
        </group>
      )}
      {eye && (
        <Solid
          at={[0, 2.825, 0]}
          size={[w + 0.1, 0.05, d + 0.1]}
          color={cfg?.ceilingType === 'Wooden ceiling' ? wood : ceiling}
          grain={cfg?.ceilingType === 'Wooden ceiling' ? 'oak' : undefined}
        />
      )}
      {cfg?.ceilingType !== 'Plain ceiling' && (
        <>
          <Solid at={[0, 2.735, -d / 2 + 0.095]} size={[w, 0.09, 0.23]} color={ceiling} />
          <Solid at={[-w / 2 + 0.095, 2.735, 0]} size={[0.23, 0.09, d]} color={ceiling} />
          {cfg?.coveLighting && (
            <mesh position={[0, 2.71, -d / 2 + 0.213]}>
              <boxGeometry args={[w - 0.2, 0.012, 0.01]} />
              <meshBasicMaterial color={light} />
            </mesh>
          )}
        </>
      )}
      <RoomLights cfg={cfg} w={w} d={d} light={light} />
      {eye && cfg?.ceilingFan && (
        <group position={[0, 2.55, 0]}>
          <Turned at={[0, 0.13, 0]} top={0.018} height={0.25} color="#665747" />
          <Turned
            at={[0, 0.015, 0]}
            top={0.075}
            base={0.11}
            height={0.085}
            color="#665747"
            metalness={0.45}
          />
          {[0, 1, 2].map((i) => (
            <group rotation={[0, (i * Math.PI * 2) / 3, 0]} key={i}>
              <Solid
                at={[0.31, 0, 0]}
                size={[0.55, 0.029, 0.109]}
                radius={0.012}
                grain="oak"
                color={wood}
                rotation={[0.09, -0.12, 0]}
              />
            </group>
          ))}
        </group>
      )}
    </>
  );
}
