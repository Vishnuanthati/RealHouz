'use client';

import { RoundedBox, useTexture } from '@react-three/drei';
import { useEffect, useMemo } from 'react';
import { RepeatWrapping, SRGBColorSpace } from 'three';

export type Vec3 = [number, number, number];
export type Grain =
  | 'brick'
  | 'oak'
  | 'marble'
  | 'linen'
  | 'mineral'
  | 'oak-floor'
  | 'marble-floor'
  | 'woven-rug'
  | 'ceramic-floor'
  | 'granite-floor';

export function Surface({
  grain,
  color,
  repeat = [1, 1],
  roughness = 0.68,
  relief = 0.0015,
}: {
  grain: Grain;
  color: string;
  repeat?: [number, number];
  roughness?: number;
  relief?: number;
}) {
  const source = useTexture('/materials/' + grain + '.webp');
  const [u, v] = repeat;
  const texture = useMemo(() => {
    const t = source.clone();
    t.colorSpace = SRGBColorSpace;
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(u, v);
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }, [source, u, v]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <meshStandardMaterial
      color={color}
      map={texture}
      bumpMap={texture}
      bumpScale={relief}
      roughness={roughness}
    />
  );
}

export function Solid({
  at,
  size,
  color,
  radius = 0,
  grain,
  roughness = 0.64,
  metalness = 0,
  rotation,
}: {
  at: Vec3;
  size: Vec3;
  color: string;
  radius?: number;
  grain?: Grain;
  roughness?: number;
  metalness?: number;
  rotation?: Vec3;
}) {
  const material = grain ? (
    <Surface grain={grain} color={color} roughness={roughness} />
  ) : (
    <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
  );
  return radius > 0 ? (
    <RoundedBox
      args={size}
      position={at}
      rotation={rotation}
      radius={Math.min(radius, ...size.map((n) => n * 0.48))}
      smoothness={3}
      castShadow
      receiveShadow
    >
      {material}
    </RoundedBox>
  ) : (
    <mesh position={at} rotation={rotation} castShadow receiveShadow>
      <boxGeometry args={size} />
      {material}
    </mesh>
  );
}

export function Turned({
  at,
  top,
  base = top,
  height,
  color,
  metalness = 0,
  grain,
}: {
  at: Vec3;
  top: number;
  base?: number;
  height: number;
  color: string;
  metalness?: number;
  grain?: Grain;
}) {
  return (
    <mesh position={at} castShadow receiveShadow>
      <cylinderGeometry args={[top, base, height, 48]} />
      {grain ? (
        <Surface grain={grain} color={color} />
      ) : (
        <meshStandardMaterial color={color} metalness={metalness} roughness={metalness ? 0.32 : 0.63} />
      )}
    </mesh>
  );
}
