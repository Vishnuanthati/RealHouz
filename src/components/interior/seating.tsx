'use client';

import { useGLTF } from '@react-three/drei';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { Box3, Light, Mesh, MeshPhysicalMaterial, SphereGeometry, Vector3 } from 'three';
import type { RoomInteriorConfig } from '@/lib/interior-catalog';
import { Solid, Surface, Turned, type Vec3 } from './room-materials';

export function Cushion({
  at,
  size,
  color,
  rotation,
  leather = false,
  velvet = false,
}: {
  at: Vec3;
  size: Vec3;
  color: string;
  rotation?: Vec3;
  leather?: boolean;
  velvet?: boolean;
}) {
  const geometry = useMemo(() => {
    const g = new SphereGeometry(1, 48, 28);
    const pos = g.attributes.position;
    // A superellipsoid gives the cushion a crowned top and softly compressed corners.
    const shape = (n: number, e: number) => Math.sign(n) * Math.pow(Math.abs(n), e);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const crease = 1 - 0.027 * Math.exp(-Math.abs(y) * 24);
      pos.setXYZ(i, shape(x, 0.39) * crease * 0.5, shape(y, 0.54) * 0.5, shape(z, 0.4) * crease * 0.5);
    }
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return (
    <mesh geometry={geometry} position={at} scale={size} rotation={rotation} castShadow receiveShadow>
      <Surface
        color={color}
        grain={leather ? 'mineral' : 'linen'}
        repeat={[3, 2]}
        roughness={leather ? 0.35 : velvet ? 0.64 : 0.94}
        relief={leather ? 0.0005 : 0.0017}
      />
    </mesh>
  );
}

export function ScannedSeat({
  chair,
  tufted,
  size,
  color,
  wood,
  pillows,
  pillowColor,
  upholstery,
}: {
  chair: boolean;
  tufted?: boolean;
  size: Vec3;
  color: string;
  wood: string;
  pillows: boolean;
  pillowColor: string;
  upholstery?: string;
}) {
  const file = chair ? 'SheenChair' : tufted ? 'GlamVelvetSofa' : 'SheenWoodLeatherSofa';
  const { scene } = useGLTF('/models/' + file + '.glb', false);
  const model = useMemo(() => {
    const root = scene.clone(true);
    const materials: MeshPhysicalMaterial[] = [];
    root.traverse((node) => {
      if (node instanceof Light) node.visible = false;
      if (!(node instanceof Mesh)) return;
      node.castShadow = node.receiveShadow = true;
      node.material = node.material.clone();
      materials.push(node.material);
    });
    const bounds = new Box3().setFromObject(root);
    return {
      root,
      materials,
      center: bounds.getCenter(new Vector3()),
      extent: bounds.getSize(new Vector3()),
      bottom: bounds.min.y,
    };
  }, [scene]);
  useEffect(() => () => model.materials.forEach((m) => m.dispose()), [model]);
  useLayoutEffect(() => {
    model.root.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      const m = node.material as MeshPhysicalMaterial;
      if (chair || tufted) {
        if (/fabric/.test(node.name)) {
          m.color.set(color);
          m.sheenColor?.set(color);
          if (tufted) {
            m.roughness = upholstery === 'Leather' ? 0.36 : 0.84;
            m.sheen = upholstery === 'Velvet' ? 0.9 : upholstery === 'Leather' ? 0.07 : 0.3;
          }
        } else if (/wood|legs/.test(node.name)) m.color.set(wood);
      } else {
        const pillow = /Brown|Fringe|Stripes/i.test(node.name);
        node.visible = !pillow || pillows;
        m.color.set(pillow ? pillowColor : node.name === 'Frame' ? wood : color);
      }
    });
  }, [chair, tufted, upholstery, color, wood, pillows, pillowColor, model]);
  return (
    <group scale={[size[0] / model.extent.x, size[1] / model.extent.y, size[2] / model.extent.z]}>
      <primitive object={model.root} position={[-model.center.x, -model.bottom, -model.center.z]} />
    </group>
  );
}

export function Sofa({
  size,
  color,
  cfg,
  wood,
  recliner = false,
}: {
  size: Vec3;
  color: string;
  cfg: RoomInteriorConfig;
  wood: string;
  recliner?: boolean;
}) {
  const [w, h, d] = size;
  const type = cfg.sofaType;
  const seats = recliner ? 1 : type === 'Two-seater sofa' || type === 'Recliner sofa' ? 2 : 3;
  const leather = cfg.sofaUpholstery === 'Leather',
    velvet = cfg.sofaUpholstery === 'Velvet';
  const pillowColor = cfg.sofaCushionColor;
  if (type === 'Traditional wooden sofa' && !recliner)
    return (
      <ScannedSeat
        chair={false}
        size={size}
        color={color}
        wood={wood}
        pillows={cfg.decor.cushions}
        pillowColor={pillowColor}
      />
    );
  if (type === 'Three-seater sofa' && !recliner)
    return (
      <>
        <ScannedSeat
          chair={false}
          tufted
          size={size}
          color={color}
          wood={wood}
          pillows={false}
          pillowColor={pillowColor}
          upholstery={cfg.sofaUpholstery}
        />
        {cfg.decor.cushions &&
          [-1, 1].map((side) => (
            <Cushion
              key={side}
              at={[side * w * 0.318, h * 0.77, -d * 0.14]}
              size={[Math.min(0.42, w * 0.23), h * 0.46, 0.15]}
              rotation={[-0.32, side * -0.24, side * 0.19]}
              color={pillowColor}
            />
          ))}
      </>
    );
  const width = (w * 0.87) / seats;
  return (
    <>
      {[-1, 1].flatMap((x) =>
        [-1, 1].map((z) => (
          <Turned
            key={x + ',' + z}
            at={[x * w * 0.4, h * 0.075, z * d * 0.36]}
            top={0.034}
            base={0.024}
            height={h * 0.15}
            color={wood}
          />
        )),
      )}
      <Solid
        at={[0, h * 0.17, 0]}
        size={[w * 0.96, h * 0.07, d * 0.93]}
        color={wood}
        grain="oak"
        radius={0.018}
      />
      <Solid
        at={[0, h * 0.3, 0]}
        size={[w, h * 0.24, d]}
        color={color}
        grain={leather ? 'mineral' : 'linen'}
        radius={0.077}
      />
      <Solid
        at={[0, h * 0.64, -d * 0.394]}
        size={[w * 0.98, h * 0.59, d * 0.2]}
        color={color}
        grain="linen"
        radius={0.075}
      />
      {[-1, 1].map((side) => (
        <Cushion
          key={side}
          at={[side * w * 0.46, h * 0.52, 0]}
          size={[w * 0.098, h * 0.49, d * 0.99]}
          color={color}
          leather={leather}
          velvet={velvet}
        />
      ))}
      {Array.from({ length: seats }, (_, i) => {
        const x = width * (i - (seats - 1) / 2);
        const chaise =
          !recliner &&
          ((i === 0 && ['Sectional sofa', 'U-shaped sofa', 'L-shaped sofa'].includes(type)) ||
            (i === seats - 1 && type === 'U-shaped sofa'));
        return (
          <group key={i} position={[x, 0, 0]}>
            {chaise && (
              <Solid
                at={[0, h * 0.29, d * 0.61]}
                size={[width * 0.99, h * 0.23, d * 0.74]}
                color={color}
                grain="linen"
                radius={0.064}
              />
            )}
            <Cushion
              at={[0, h * 0.445, d * (chaise ? 0.3 : 0.07)]}
              size={[width, h * 0.2, d * (chaise ? 1.36 : 0.83)]}
              color={color}
              leather={leather}
              velvet={velvet}
            />
            <Cushion
              at={[0, h * 0.747, -d * 0.276]}
              size={[width * 1.01, h * 0.51, d * 0.22]}
              rotation={[-0.15, 0, 0]}
              color={color}
              leather={leather}
              velvet={velvet}
            />
            {(recliner || type === 'Recliner sofa') && (
              <Cushion
                at={[0, h * 0.98, -d * 0.31]}
                size={[width * 0.9, h * 0.19, d * 0.24]}
                color={color}
                leather={leather}
              />
            )}
          </group>
        );
      })}
      {cfg.decor.cushions &&
        [-1, 1]
          .slice(0, seats === 1 ? 1 : 2)
          .map((side) => (
            <Cushion
              key={side}
              at={[side * w * 0.32, h * 0.72, -d * 0.103]}
              size={[Math.min(0.42, w * 0.23), h * 0.45, 0.15]}
              rotation={[-0.22, side * -0.16, side * 0.19]}
              color={pillowColor}
            />
          ))}
    </>
  );
}
