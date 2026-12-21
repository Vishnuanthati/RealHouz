'use client';
import { useGLTF } from '@react-three/drei';
import { useMemo } from 'react';
import { Box3, Vector3 } from 'three';

export function GardenShrub({
  at,
  height,
  angle = 0,
}: {
  at: [number, number, number];
  height: number;
  angle?: number;
}) {
  const { scene } = useGLTF('/models/garden-shrub/shrub.gltf', false);
  const model = useMemo(() => {
    const plant = scene.children[0].clone(true);
    plant.position.set(0, 0, 0);
    plant.traverse((node) => {
      node.castShadow = true;
      node.receiveShadow = true;
    });
    const bounds = new Box3().setFromObject(plant),
      center = bounds.getCenter(new Vector3());
    plant.position.set(-center.x, -bounds.min.y, -center.z);
    return { plant, height: Math.max(0.01, bounds.max.y - bounds.min.y) };
  }, [scene]);
  return (
    <group position={at} scale={height / model.height} rotation={[0, angle, 0]}>
      <primitive object={model.plant} />
    </group>
  );
}
