'use client';

import { useEffect, useMemo } from 'react';
import { BoxGeometry, BufferAttribute, BufferGeometry } from 'three';
import type { Design } from '@/lib/engine';
import type { StudioConfig, StudioRoomItem } from '@/lib/studio-architect';

import { Solid, Surface, type Grain } from './interior/room-materials';
import { Curtain, FramedPrint, Houseplant, RoomLights } from './interior/room-shell';
import { GardenShrub } from './garden-shrub';
import { Furniture } from './room-furniture';
import {
  createRoomInteriorConfig,
  INTERIOR_STYLES,
  type InteriorStyle,
  type RoomInteriorConfig,
} from '@/lib/interior-catalog';

export function baySplit(style: Design['style'], variant = 0) {
  const v = ((variant % 6) + 6) % 6;
  if (v === 2 || v === 3) return style === 'linear' ? -0.05 : -0.09;
  if (v === 4 || v === 5) return style === 'linear' ? 0.11 : 0.15;
  return style === 'linear' ? -0.16 : 0.08;
}

export function entranceFraction(style: Design['style'], variant = 0) {
  const v = ((variant % 6) + 6) % 6;
  return ((baySplit(style, v) + 0.5) / 2) * (v % 2 ? -1 : 1);
}

const defaultFinishes = {
  plaster: '#f1e5ce',
  stone: '#a59b89',
  oak: '#aa683b',
  bronze: '#3e3a35',
  glass: '#9ec0c5',
  interior: '#efe8dc',
  rail: '#a8cdd2',
  foliage: '#566746',
  tile: '#cdc2b2',
  shade: '#6e675c',
  solar: '#1e293b',
};

type Finish = keyof typeof defaultFinishes;
type Piece = [number, number, number, number, number, number];

function materialCladdingHex(config?: StudioConfig): string {
  if (!config) return defaultFinishes.stone;
  switch (config.exterior.material) {
    case 'Exposed Brick':
      return '#e8c4a8';
    case 'Architectural Concrete':
      return '#9da2a6';
    case 'Timber Louvers':
      return '#96633c';
    case 'Terracotta Cladding':
      return '#c87355';
    case 'Travertine Marble':
      return '#e5dccb';
    case 'Slate & Wood':
      return '#5c6368';
    case 'ACP & Glass Facade':
      return '#7d8c94';
    case 'Stucco Plaster':
      return config.exterior.wallColor;
    default:
      return '#b5aa97';
  }
}

/**
 * Merges axis-aligned box pieces into a single BufferGeometry with true world-space UVs
 * so brick, travertine, marble, oak, and stucco textures never stretch or squish regardless of box aspect ratio.
 */
function buildWorldUVGeometry(pieces: Piece[], tileMeters: number): BufferGeometry {
  const geometries: BoxGeometry[] = [];
  let totalVerts = 0;
  let totalIndices = 0;

  for (const [cx, cy, cz, w, h, d] of pieces) {
    const g = new BoxGeometry(w, h, d);
    g.translate(cx, cy, cz);
    const uv = g.attributes.uv;
    if (uv && tileMeters > 0) {
      // BoxGeometry face order: +X, -X (d x h), +Y, -Y (w x d), +Z, -Z (w x h)
      const scales: [number, number][] = [
        [d / tileMeters, h / tileMeters],
        [d / tileMeters, h / tileMeters],
        [w / tileMeters, d / tileMeters],
        [w / tileMeters, d / tileMeters],
        [w / tileMeters, h / tileMeters],
        [w / tileMeters, h / tileMeters],
      ];
      for (let face = 0; face < 6; face++) {
        const [su, sv] = scales[face];
        const baseIdx = face * 4;
        for (let k = 0; k < 4; k++) {
          const idx = baseIdx + k;
          uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
        }
      }
    }
    geometries.push(g);
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : 0;
  }

  const merged = new BufferGeometry();
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of geometries) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const idx = g.index;

    positions.set(pos.array as Float32Array, vOffset * 3);
    normals.set(norm.array as Float32Array, vOffset * 3);
    uvs.set(uv.array as Float32Array, vOffset * 2);

    if (idx) {
      for (let j = 0; j < idx.count; j++) {
        indices[iOffset + j] = idx.getX(j) + vOffset;
      }
      iOffset += idx.count;
    }
    vOffset += pos.count;
    g.dispose();
  }

  merged.setAttribute('position', new BufferAttribute(positions, 3));
  merged.setAttribute('normal', new BufferAttribute(normals, 3));
  merged.setAttribute('uv', new BufferAttribute(uvs, 2));
  merged.setIndex(new BufferAttribute(indices, 1));
  merged.computeBoundingSphere();
  return merged;
}

function buildResidence(
  { width: w, depth: d, floors, stilt, style, facadeVariant = 0 }: Design,
  config?: StudioConfig,
  floorFilter: number | 'all' = 'all',
  exploded = false,
  interiorCutaway = false,
  walking = false,
) {
  const variant = ((facadeVariant % 6) + 6) % 6;
  const mirror = variant % 2 ? -1 : 1;
  const batches = new Map<Finish, Piece[]>();
  function box(
    material: Finish,
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
  ) {
    if (width <= 0.001 || height <= 0.001 || depth <= 0.001) return;
    const pieces = batches.get(material) ?? [];
    pieces.push([mirror * x, y, z, width, height, depth]);
    batches.set(material, pieces);
  }

  const base = stilt ? 2.7 : 0;
  const split = baySplit(style, variant);
  const floorStride = exploded ? 4.4 : 3.1;

  // Ground plinth & entrance terrace steps (when not stilt)
  if (!stilt && (floorFilter === 'all' || floorFilter === 0)) {
    box('stone', 0, -0.02, 0.02 * d, w * 1.03, 0.16, d * 1.03);
    const left = split + 0.5;
    const right = 0.5 - split;
    const balcony = (split + right / 2) * w;
    // Stepped stone porch leading to the recessed entrance portal
    box('tile', balcony, 0.01, 0.38 * d, right * w * 0.92, 0.18, d * 0.24);
    box('stone', balcony, -0.04, 0.515 * d, right * w * 0.64, 0.1, 0.34);
    void left;
  }

  if (stilt && (floorFilter === 'all' || floorFilter === 0)) {
    for (const x of [-0.44, 0, 0.44]) {
      for (const z of [-0.44, 0, 0.44]) {
        if (x === 0 && z === 0.44) continue;
        box('stone', x * w, 1.35, z * d, 0.048 * w, 2.7, 0.048 * d);
      }
    }
    box('stone', -0.27 * w, 1.35, -0.24 * d, w * 0.34, 2.7, d * 0.43);
  }

  for (let floor = 0; floor < floors; floor++) {
    if (floorFilter !== 'all' && floor !== floorFilter) continue;

    const y = base + floor * floorStride;
    const left = split + 0.5;
    const right = 0.5 - split;
    const wing = (-0.5 + left / 2) * w;
    const balcony = (split + right / 2) * w;

    // Structural floor slab + subtle architectural drip edge
    box('tile', 0, y + 0.1, 0, w, 0.2, d);
    box('plaster', 0, y + 0.1, 0, w * 1.012, 0.07, d * 1.012);

    if (interiorCutaway) {
      box('plaster', 0, y + 1.4, -0.45 * d, w * 0.96, 2.5, d * 0.05);
      box('plaster', -0.47 * w, y + 1.4, 0, w * 0.04, 2.5, d * 0.9);
      box('interior', -0.22 * w, y + 1.25, -0.07 * d, w * 0.42, 2.2, 0.12);
      box('interior', 0.02 * w, y + 1.25, -0.28 * d, 0.12, 2.2, d * 0.34);
    } else {
      // Variant-responsive projecting wing depth (stepped or floating upper box)
      const stepFactor =
        (variant === 2 || variant === 3) && floor > 0
          ? 0.425
          : (variant === 4 || variant === 5) && floor > 0
            ? 0.515
            : 0.487;
      const frontZ = stepFactor * d;

      // Rear wall with 3 framed window bays (leaves real glass openings instead of solid block)
      const rearZ = -0.47 * d;
      box('plaster', 0, y + 0.47, rearZ, w * 0.96, 0.54, 0.15);
      box('plaster', 0, y + 2.66, rearZ, w * 0.96, 0.56, 0.15);
      for (const pierX of [-0.43, -0.145, 0.145, 0.43]) {
        box('plaster', pierX * w, y + 1.56, rearZ, w * 0.1, 1.66, 0.15);
      }
      for (const cx of [-0.29, 0, 0.29]) {
        const winW = w * 0.185;
        const winH = 1.62;
        // Hollow 4-bar bronze window frame so clear glass transmits real daylight & sky
        box('bronze', cx * w, y + 1.56 + winH / 2, rearZ - 0.01, winW + 0.06, 0.045, 0.09);
        box('bronze', cx * w, y + 1.56 - winH / 2, rearZ - 0.01, winW + 0.06, 0.045, 0.09);
        for (const s of [-1, 1]) {
          box('bronze', cx * w + (s * winW) / 2, y + 1.56, rearZ - 0.01, 0.045, winH, 0.09);
        }
        box('glass', cx * w, y + 1.56, rearZ - 0.01, winW - 0.02, winH - 0.04, 0.024);
        box('stone', cx * w, y + 0.71, rearZ - 0.05, winW + 0.09, 0.06, 0.2);
      }

      // Left & right side walls with architectural framed glazing bays
      for (const side of [-1, 1]) {
        const sideX = side * 0.472 * w;
        box('plaster', sideX, y + 0.46, -0.1 * d, 0.15, 0.52, d * 0.74);
        box('plaster', sideX, y + 2.66, -0.1 * d, 0.15, 0.56, d * 0.74);
        for (const zPier of [-0.43, -0.22, -0.01, 0.21]) {
          box('plaster', sideX, y + 1.56, zPier * d, 0.15, 1.68, d * 0.075);
        }
        for (let bay = 0; bay < 3; bay++) {
          const z = (-0.325 + bay * 0.21) * d;
          const bayD = d * 0.132;
          const winH = 1.64;
          // Hollow 4-bar bronze side window frame
          box('bronze', side * 0.478 * w, y + 1.56 + winH / 2, z, 0.09, 0.045, bayD + 0.05);
          box('bronze', side * 0.478 * w, y + 1.56 - winH / 2, z, 0.09, 0.045, bayD + 0.05);
          for (const s of [-1, 1]) {
            box('bronze', side * 0.478 * w, y + 1.56, z + (s * bayD) / 2, 0.09, winH, 0.045);
          }
          box('glass', side * 0.48 * w, y + 1.56, z, 0.022, winH - 0.04, bayD - 0.02);
          box('stone', side * 0.488 * w, y + 0.71, z, 0.18, 0.055, bayD + 0.08);
          box('oak', side * 0.492 * w, y + 2.44, z, 0.22, 0.07, bayD + 0.09);
        }
        // Projecting wing return cheek walls
        box(
          variant >= 4 ? 'oak' : 'stone',
          wing + side * left * w * 0.475,
          y + 1.56,
          (frontZ + 0.26 * d) / 2,
          0.17,
          2.75,
          Math.max(0.18, frontZ - 0.26 * d),
        );
      }

      // Interior room divider walls (creates warm depth from outside & realistic rooms inside!)
      // Wing-side partition separating front Living Lounge from rear Bedroom Suite, leaving open central gallery
      box('interior', -0.28 * w, y + 1.54, -0.07 * d, w * 0.36, 2.68, 0.12);
      box('oak', -0.1 * w, y + 1.54, -0.07 * d, 0.06, 2.68, 0.14);
      // Rear divider between Bedroom Suite and Kitchen/Dining gallery
      box('interior', -0.04 * w, y + 1.54, -0.31 * d, 0.12, 2.68, d * 0.29);
      box('oak', -0.04 * w, y + 1.54, -0.165 * d, 0.14, 2.68, 0.06);

      // Front projecting wing & recessed entrance/balcony glazing bays
      for (const [cx, bayWidth, face, recessed] of [
        [wing, left * w, frontZ, 0],
        [balcony, right * w, 0.266 * d, 1],
      ] as const) {
        const span =
          bayWidth *
          (config?.exterior.windowSize === 'Compact Slit' && !recessed
            ? 0.48
            : config?.exterior.windowSize === 'Large Panoramic'
              ? 0.86
              : 0.76);
        const pier = Math.max(0.14, (bayWidth - span) / 2);
        for (const side of [-1, 1]) {
          box(
            recessed ? 'plaster' : 'stone',
            cx + (side * (span + pier)) / 2,
            y + 1.56,
            face,
            pier,
            2.75,
            0.18,
          );
          box('bronze', cx + (side * span) / 2, y + 1.52, face, 0.055, 2.56, 0.09);
        }
        box('oak', cx, y + 2.84, face + 0.04, span + 0.08, 0.16, 0.24);
        box('bronze', cx, y + 0.245, face, span, 0.06, 0.09);

        const isMainEntranceBay = floor === 0 && recessed === 1;
        if (isMainEntranceBay) {
          // Frame a dedicated 1.18m main entrance doorway centered at cx with flanking glass sidelights
          const doorClearW = Math.min(1.18, span * 0.56);
          const sidelightW = Math.max(0.14, (span - doorClearW) / 2);
          for (const side of [-1, 1]) {
            const sx = cx + side * (doorClearW / 2 + sidelightW / 2);
            box('glass', sx, y + 1.48, face, sidelightW * 0.94, 2.42, 0.024);
            box('bronze', cx + (side * doorClearW) / 2, y + 1.48, face, 0.055, 2.46, 0.11);
          }
          // Transom header above main door
          box('oak', cx, y + 2.54, face, doorClearW + 0.1, 0.11, 0.16);
        } else {
          for (const side of [-1, 1]) {
            const paneWidth = span * 0.492;
            const px = cx + (side * (span - paneWidth)) / 2;
            box('glass', px, y + 1.51, face, paneWidth, 2.48, 0.024);
            box('bronze', px - (side * paneWidth) / 2, y + 1.51, face, 0.036, 2.5, 0.064);
          }
        }

        // Architectural canopy / warm wood soffit over recessed balcony & entrance
        if (recessed && (floor > 0 || variant >= 1)) {
          box('oak', cx, y + 2.8, face + 0.46, bayWidth * 0.95, 0.09, 0.98);
          box('bronze', cx, y + 2.81, face + 0.94, bayWidth * 0.96, 0.11, 0.05);
        }
      }

      // Variant-specific & filter-specific architectural feature elements
      // 1) Decorative timber louvers / travertine fins
      if (config?.exterior.decorativeWallPanels !== 'None') {
        const finFinish: Finish =
          config?.exterior.decorativeWallPanels === 'Fluted Travertine' ? 'stone' : 'oak';
        const finCount = variant >= 4 ? 11 : variant >= 2 ? 9 : 7;
        for (let i = 0; i < finCount; i++) {
          box(
            finFinish,
            wing - left * w * 0.45 + i * 0.095,
            y + 1.56,
            frontZ + 0.095,
            0.042,
            2.72,
            0.13,
          );
        }
      }

      // 2) Colonnade porch columns or Twin-Bay Portico pillars (variants 1, 3 or Colonnade Porch filter)
      if (config?.exterior.facadeDesign === 'Colonnade Porch' || variant === 3) {
        for (const side of [-1, 1]) {
          box('stone', balcony + side * right * w * 0.42, y + 1.54, 0.468 * d, 0.22, 2.72, 0.22);
          box('oak', balcony + side * right * w * 0.42, y + 2.82, 0.468 * d, 0.3, 0.12, 0.3);
        }
      }

      // 3) Courtyard & Jali screen accents
      if (config?.exterior.facadeDesign === 'Courtyard & Jali' || variant === 5) {
        for (let i = 0; i < 7; i++) {
          box('oak', balcony - right * w * 0.42 + i * 0.11, y + 1.55, 0.47 * d, 0.045, 2.45, 0.075);
        }
      }

      // 4) Architectural C-frame / Portal surround on variants 1, 4, 5
      if (variant === 1 || variant >= 4) {
        box('stone', wing - left * w * 0.48, y + 1.58, frontZ + 0.12, 0.18, 2.95, 0.32);
        box('stone', wing, y + 2.98, frontZ + 0.12, left * w * 1.02, 0.16, 0.34);
      }
    }

    // Upper floor & stilt balcony balustrades
    if ((floor > 0 || stilt) && !(walking && floor === 0)) {
      const railType = config?.exterior.balconyRailingMaterial ?? 'Toughened Glass';
      const isJali = railType === 'Traditional Jali';
      const isWoodSteel = railType === 'Mild Steel & Wood';
      if (isJali || isWoodSteel) {
        const slats = isJali ? 14 : 10;
        for (let i = 0; i < slats; i++) {
          const sx = (split + right * (0.06 + (i / (slats - 1)) * 0.88)) * w;
          box('oak', sx, y + 0.7, 0.479 * d, 0.055, 0.92, 0.04);
        }
        box('bronze', balcony, y + 1.19, 0.479 * d, right * w * 0.95, 0.06, 0.06);
      } else {
        box('rail', balcony, y + 0.72, 0.479 * d, right * w * 0.94, 0.94, 0.022);
        box('bronze', balcony, y + 1.2, 0.479 * d, right * w * 0.96, 0.05, 0.055);
        for (let i = 0; i < 4; i++) {
          box('bronze', (split + right * (0.03 + i * 0.31)) * w, y + 0.7, 0.48 * d, 0.038, 0.98, 0.045);
        }
      }
    }

    // Sculpted stone balcony planter box
    if (!interiorCutaway && !(walking && floor === 0)) {
      const planterX = balcony + right * w * 0.32;
      box('stone', planterX, y + 0.38, 0.395 * d, right * w * 0.22, 0.38, d * 0.095);
      box('foliage', planterX, y + 0.56, 0.395 * d, right * w * 0.19, 0.06, d * 0.075);
    }

    // Warm timber ceiling soffit & crown slab
    box('oak', 0, y + 2.93, 0, w * 0.99, 0.06, d * 0.99);
    box('shade', 0, y + 2.98, 0, w * 1.015, 0.07, d * 1.015);
    box('plaster', 0, y + 3.06, 0, w * 1.008, 0.13, d * 1.008);
  }

  // Roof Architecture (Flat Parapet, Pergola Terrace, Courtyard Overhang, Solar & Terrace Greens)
  if (floorFilter === 'all' || floorFilter === floors - 1) {
    const topIndex = floorFilter === 'all' ? floors : floorFilter + 1;
    const roof = base + topIndex * floorStride;
    const roofStyle = config?.exterior.roofType ?? 'Pergola Terrace';

    if (roofStyle !== 'Sloped Mangalore Tile') {
      const overhang = roofStyle === 'Courtyard Overhang' ? 1.08 : 1.01;
      if (roofStyle === 'Courtyard Overhang') {
        box('oak', 0, roof + 0.14, 0, w * overhang, 0.09, d * overhang);
        box('shade', 0, roof + 0.22, 0, w * (overhang + 0.01), 0.1, d * (overhang + 0.01));
      }
      for (const side of [-1, 1]) {
        box('plaster', side * w * 0.49, roof + 0.28, 0, 0.16, 0.52, d);
        box('stone', side * w * 0.49, roof + 0.56, 0, 0.22, 0.055, d * 1.01);
        box('plaster', 0, roof + 0.28, side * d * 0.49, w, 0.52, 0.16);
        box('stone', 0, roof + 0.56, side * d * 0.49, w * 1.01, 0.055, 0.22);
      }
      if (roofStyle === 'Pergola Terrace' || config?.outdoor.pergola) {
        const pxCenter = variant >= 4 ? 0.14 : -0.17;
        for (const x of [pxCenter - 0.22, pxCenter + 0.22]) {
          for (const z of [-0.34, 0.12]) {
            box('bronze', w * x, roof + 0.52, d * z, 0.09, 1.04, 0.09);
          }
          box('bronze', w * x, roof + 1.02, -0.11 * d, 0.09, 0.1, 0.52 * d);
        }
        for (let i = 0; i < 13; i++) {
          box('oak', w * (pxCenter - 0.24 + i * 0.04), roof + 1.09, -0.11 * d, 0.055, 0.09, 0.52 * d);
        }
      }
    }

    if (config?.sustainability.solarPanels) {
      for (let i = -2; i <= 2; i++) {
        box('solar', i * w * 0.16, roof + 0.32, -0.24 * d, w * 0.135, 0.07, d * 0.23);
        box('bronze', i * w * 0.16, roof + 0.24, -0.24 * d, w * 0.02, 0.14, d * 0.18);
      }
    }

    if (config?.outdoor.terraceGarden) {
      for (let i = -3; i <= 3; i++) {
        box('stone', i * w * 0.12, roof + 0.22, 0.34 * d, w * 0.105, 0.24, d * 0.13);
        box('foliage', i * w * 0.12, roof + 0.42, 0.34 * d, w * 0.095, 0.26, d * 0.11);
      }
    }
  }

  return batches;
}

function FinishBatch({
  finish,
  pieces,
  color,
  glassOpacity,
  cladding,
}: {
  finish: Finish;
  pieces: Piece[];
  color: string;
  glassOpacity?: number;
  cladding: Grain;
}) {
  const tileScale =
    finish === 'tile'
      ? 1.35
      : finish === 'oak'
        ? 1.4
        : finish === 'stone'
          ? cladding === 'brick'
            ? 1.15
            : 1.85
          : 2.2;

  const geometry = useMemo(() => buildWorldUVGeometry(pieces, tileScale), [pieces, tileScale]);
  useEffect(() => () => geometry.dispose(), [geometry]);

  const isPhysicalGlass = finish === 'glass' || finish === 'rail';
  const isSolar = finish === 'solar';

  if (isPhysicalGlass) {
    return (
      <mesh geometry={geometry} receiveShadow>
        <meshPhysicalMaterial
          color={color}
          roughness={0.05}
          metalness={0.05}
          ior={1.5}
          reflectivity={0.9}
          clearcoat={1}
          clearcoatRoughness={0.04}
          envMapIntensity={1.5}
          transparent
          opacity={finish === 'rail' ? 0.38 : (glassOpacity ?? 0.28)}
          depthWrite={false}
        />
      </mesh>
    );
  }

  return (
    <mesh geometry={geometry} castShadow={!isSolar} receiveShadow>
      {['plaster', 'stone', 'oak', 'tile', 'interior'].includes(finish) ? (
        <Surface
          color={color}
          grain={
            finish === 'oak'
              ? 'oak'
              : finish === 'tile'
                ? 'marble-floor'
                : finish === 'stone'
                  ? cladding
                  : 'mineral'
          }
          repeat={[1, 1]}
          roughness={
            finish === 'tile'
              ? 0.34
              : finish === 'oak'
                ? 0.52
                : finish === 'stone' && cladding === 'marble'
                  ? 0.38
                  : 0.74
          }
          relief={finish === 'stone' && cladding === 'brick' ? 0.0028 : 0.0016}
        />
      ) : (
        <meshStandardMaterial
          color={color}
          roughness={isSolar ? 0.14 : finish === 'bronze' ? 0.32 : 0.78}
          metalness={isSolar ? 0.72 : finish === 'bronze' ? 0.58 : 0.05}
        />
      )}
    </mesh>
  );
}

function resolveRoomConfig(
  room: StudioRoomItem | undefined,
  fallbackLabel: string,
  fallbackType: StudioRoomItem['type'],
  wM: number,
  dM: number,
  floorIndex: number,
  interiorRooms: Record<string, RoomInteriorConfig> | undefined,
  archStyle: string | undefined,
): RoomInteriorConfig {
  const style: InteriorStyle =
    archStyle && archStyle in INTERIOR_STYLES ? (archStyle as InteriorStyle) : 'Contemporary';
  if (room && interiorRooms?.[room.id]) {
    return interiorRooms[room.id];
  }
  const target: StudioRoomItem = room ?? {
    id: `auto-${fallbackType}-${floorIndex}`,
    label: fallbackLabel,
    type: fallbackType,
    floorIndex,
    widthFt: Math.max(9, Math.round(wM / 0.3048)),
    depthFt: Math.max(9, Math.round(dM / 0.3048)),
    preferredZone: 'Center',
  };
  return createRoomInteriorConfig(target, style);
}

function floorGrainFromConfig(cfg: RoomInteriorConfig, config?: StudioConfig): Grain {
  const mat = cfg.flooringMaterial || config?.materials.flooringMaterial || 'Italian Marble';
  if (/oak|wood|teak|laminate|vinyl/i.test(mat)) return 'oak-floor';
  if (/granite/i.test(mat)) return 'granite-floor';
  if (/tile|vitrified/i.test(mat)) return 'ceramic-floor';
  return 'marble-floor';
}

export function Residence({
  design,
  config,
  floorFilter = 'all',
  exploded = false,
  interiorCutaway = false,
  walking = false,
  nightMode = false,
  interiorRooms,
}: {
  design: Design;
  config?: StudioConfig;
  floorFilter?: number | 'all';
  exploded?: boolean;
  interiorCutaway?: boolean;
  nightMode?: boolean;
  walking?: boolean;
  interiorRooms?: Record<string, RoomInteriorConfig>;
}) {
  const variant = ((design.facadeVariant ?? 0) % 6 + 6) % 6;
  const mirror = variant % 2 ? -1 : 1;

  const palette: Record<Finish, string> = useMemo(
    () => ({
      ...defaultFinishes,
      plaster: config?.exterior.wallColor ?? defaultFinishes.plaster,
      shade: config?.exterior.roofColor ?? defaultFinishes.shade,
      bronze: config?.exterior.windowFrameColor ?? defaultFinishes.bronze,
      stone: materialCladdingHex(config),
      glass:
        config?.exterior.glassType === 'Tinted Heat-Reflective'
          ? '#2c4f60'
          : config?.exterior.glassType === 'Frosted Acoustic'
            ? '#9eb7c2'
            : defaultFinishes.glass,
    }),
    [config],
  );

  const batches = useMemo(
    () => buildResidence(design, config, floorFilter, exploded, interiorCutaway, walking),
    [design, config, floorFilter, exploded, interiorCutaway, walking],
  );

  // Ground floor rooms synced with Interior Design Studio
  const livingRoomItem =
    config?.rooms.find((r) => r.floorIndex === 0 && /living|lounge/i.test(r.type)) ??
    config?.rooms.find((r) => r.floorIndex === 0);
  const kitchenRoomItem = config?.rooms.find(
    (r) => r.floorIndex === 0 && /kitchen|dining/i.test(r.type),
  );
  const groundBedItem = config?.rooms.find(
    (r) => r.floorIndex === 0 && /bedroom|study|office/i.test(r.type),
  );

  const livingCfg = useMemo(
    () =>
      resolveRoomConfig(
        livingRoomItem,
        'Living room',
        'Living room',
        design.width * 0.5,
        design.depth * 0.42,
        0,
        interiorRooms,
        config?.architecturalStyle,
      ),
    [livingRoomItem, design.width, design.depth, interiorRooms, config?.architecturalStyle],
  );

  const kitchenCfg = useMemo(
    () =>
      resolveRoomConfig(
        kitchenRoomItem,
        'Kitchen',
        'Kitchen',
        design.width * 0.42,
        design.depth * 0.34,
        0,
        interiorRooms,
        config?.architecturalStyle,
      ),
    [kitchenRoomItem, design.width, design.depth, interiorRooms, config?.architecturalStyle],
  );

  const groundBedCfg = useMemo(
    () =>
      resolveRoomConfig(
        groundBedItem,
        'Master bedroom',
        'Master bedroom',
        design.width * 0.42,
        design.depth * 0.34,
        0,
        interiorRooms,
        config?.architecturalStyle,
      ),
    [groundBedItem, design.width, design.depth, interiorRooms, config?.architecturalStyle],
  );

  const entry = entranceFraction(design.style, variant) * design.width;
  const split = baySplit(design.style, variant);
  const leftFrac = split + 0.5;
  const rightFrac = 0.5 - split;
  const rightW = rightFrac * design.width;
  const leftW = leftFrac * design.width;
  const wingCenterX = mirror * (-0.5 + leftFrac / 2) * design.width;
  const base = design.stilt ? 2.7 : 0;
  const floorStride = exploded ? 4.4 : 3.1;
  const mainFloorGrain = floorGrainFromConfig(livingCfg, config);

  return (
    <group>
      {/* Sloped Mangalore Clay Tile Roof with Ridge Beam & Timber Eaves */}
      {config?.exterior.roofType === 'Sloped Mangalore Tile' &&
        (floorFilter === 'all' || floorFilter === design.floors - 1) && (
          <group>
            {[-1, 1].map((side) => (
              <Solid
                key={side}
                at={[
                  side * design.width * 0.268,
                  base + design.floors * floorStride + design.width * 0.268 * Math.tan(0.32) + 0.08,
                  0,
                ]}
                rotation={[0, 0, -side * 0.32]}
                size={[(design.width * 0.55) / Math.cos(0.32), 0.14, design.depth * 1.08]}
                color={palette.shade}
                grain="brick"
                roughness={0.62}
              />
            ))}
            <Solid
              at={[0, base + design.floors * floorStride + design.width * 0.536 * Math.tan(0.32) + 0.12, 0]}
              size={[0.24, 0.14, design.depth * 1.09]}
              color={palette.bronze}
              radius={0.04}
            />
          </group>
        )}

      {/* Per-Floor Realistic Architectural Details, Curtains, Warm Lighting & Furnished Rooms */}
      {Array.from({ length: design.floors }, (_, floor) => {
        if (floorFilter !== 'all' && floorFilter !== floor) return null;
        const y = base + floor * floorStride;
        const stepFactor =
          (variant === 2 || variant === 3) && floor > 0
            ? 0.425
            : (variant === 4 || variant === 5) && floor > 0
              ? 0.515
              : 0.487;
        const frontFaceZ = stepFactor * design.depth;

        const upperRoomItem =
          floor > 0
            ? (config?.rooms.find((r) => r.floorIndex === floor && /lounge|bedroom/i.test(r.type)) ??
              config?.rooms.find((r) => r.floorIndex === floor))
            : undefined;
        const upperCfg =
          floor > 0
            ? resolveRoomConfig(
                upperRoomItem,
                `Floor ${floor} Suite`,
                'Bedroom',
                leftW * 0.82,
                design.depth * 0.4,
                floor,
                interiorRooms,
                config?.architecturalStyle,
              )
            : livingCfg;

        return (
          <group key={floor} position={[0, y, 0]}>
            {/* Full-span textured interior flooring (Oak / Italian Marble / Granite) */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, 0.206, -design.depth * 0.09]}
              receiveShadow
            >
              <planeGeometry args={[design.width * 0.93, design.depth * 0.72]} />
              <Surface
                grain={floor === 0 ? mainFloorGrain : floorGrainFromConfig(upperCfg, config)}
                color={upperCfg.floorColor || '#dfd8cc'}
                repeat={[design.width / 2.1, design.depth / 2.1]}
                roughness={0.34}
              />
            </mesh>
            {/* Front projecting wing interior floor extension */}
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[wingCenterX, 0.206, (frontFaceZ + 0.26 * design.depth) / 2]}
              receiveShadow
            >
              <planeGeometry
                args={[leftW * 0.9, Math.max(0.4, frontFaceZ - 0.26 * design.depth - 0.14)]}
              />
              <Surface
                grain={floor === 0 ? mainFloorGrain : floorGrainFromConfig(upperCfg, config)}
                color={upperCfg.floorColor || '#dfd8cc'}
                repeat={[leftW / 2.1, 1.2]}
                roughness={0.34}
              />
            </mesh>

            {/* Plastered False Ceiling & Warm Recessed Cove LED Strips */}
            {!interiorCutaway && (
              <>
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.89, -design.depth * 0.08]}>
                  <planeGeometry args={[design.width * 0.92, design.depth * 0.7]} />
                  <meshStandardMaterial color={upperCfg.ceilingColor || '#f7f2e9'} roughness={0.85} />
                </mesh>
                <mesh position={[0, 2.86, -design.depth * 0.06]}>
                  <boxGeometry args={[design.width * 0.68, 0.015, 0.04]} />
                  <meshStandardMaterial
                    color="#fff4dc"
                    emissive="#ffca80"
                    emissiveIntensity={nightMode || walking ? 2.4 : 0.85}
                  />
                </mesh>
              </>
            )}

            {/* Pleated Linen Curtains behind Panoramic Glazing + Soffit Entrance Strip */}
            {!interiorCutaway && (
              <>
                {upperCfg.decor.curtains !== false &&
                  [-1, 1].map((side) => (
                    <group
                      key={side}
                      position={[wingCenterX + side * leftW * 0.34, 1.5, frontFaceZ - 0.17]}
                    >
                      <Curtain
                        width={Math.max(0.42, leftW * 0.16)}
                        color={upperCfg.curtainColor ?? '#e3dac9'}
                      />
                    </group>
                  ))}
                <mesh position={[entry, 2.75, design.depth * 0.266 + 0.14]}>
                  <boxGeometry args={[rightW * 0.68, 0.022, 0.055]} />
                  <meshStandardMaterial
                    color="#f6ebd0"
                    emissive="#ffc47d"
                    emissiveIntensity={nightMode ? 3.2 : 0.55}
                  />
                </mesh>
              </>
            )}

            {/* Warm Interior & Porch Point Lights (gives rich realistic depth through glass & during Walkthrough) */}
            {(nightMode || walking || floor === 0) && (
              <pointLight
                position={[wingCenterX * 0.5, 2.55, design.depth * 0.04]}
                intensity={walking ? 12 : nightMode ? 16 : 3.5}
                color="#ffd9a8"
                distance={design.depth * 1.1}
                decay={2}
              />
            )}
            {walking && floor === 0 && (
              <>
                <pointLight
                  position={[0, 2.52, -design.depth * 0.24]}
                  intensity={11}
                  color="#ffe0b5"
                  distance={design.depth * 0.95}
                  decay={2}
                />
                <pointLight
                  position={[mirror * (-design.width * 0.25), 2.52, -design.depth * 0.26]}
                  intensity={11}
                  color="#ffe0b5"
                  distance={design.depth * 0.85}
                  decay={2}
                />
              </>
            )}

            {/* Balcony Shrub Planters & Potted Entrance Plants */}
            {!interiorCutaway && !(walking && floor === 0) && (
              <GardenShrub
                at={[entry + mirror * rightW * 0.32, 0.56, design.depth * 0.395]}
                height={Math.min(0.76, rightW * 0.24)}
                angle={floor * 0.85}
              />
            )}

            {/* Ground Floor Multi-Zone Realistic Furnished Rooms (Living + Kitchen/Dining + Master Suite) */}
            {floor === 0 && design.furnished !== false && (
              <group position={[0, 0.21, 0]}>
                {/* Zone 1: Front Living Lounge in Projecting Wing */}
                <group
                  position={[wingCenterX * 0.92, 0, design.depth * 0.13]}
                  scale={Math.min(
                    0.96,
                    (leftW * 0.86) / Math.max(3.2, (livingRoomItem?.widthFt ?? 15) * 0.3048),
                    (design.depth * 0.36) / Math.max(3.0, (livingRoomItem?.depthFt ?? 13) * 0.3048),
                  )}
                >
                  <Furniture
                    name={livingRoomItem?.label ?? 'Living room'}
                    w={(livingRoomItem?.widthFt ?? 15) * 0.3048}
                    d={(livingRoomItem?.depthFt ?? 13) * 0.3048}
                    cfg={livingCfg}
                  />
                </group>
                <RoomLights
                  cfg={livingCfg}
                  w={design.width * 0.5}
                  d={design.depth * 0.4}
                  light="#ffd8a6"
                />
                {!interiorCutaway && (
                  <group position={[wingCenterX, 1.72, -design.depth * 0.06 + 0.08]}>
                    <FramedPrint
                      width={Math.min(1.35, leftW * 0.36)}
                      wood={livingCfg.furnitureColor}
                      abstract={['Modern', 'Minimalist', 'Industrial'].includes(livingCfg.style)}
                    />
                  </group>
                )}

                {/* Zone 2: Open-Plan Dining & Modular Kitchen in Rear-Side Gallery */}
                <group
                  position={[mirror * design.width * 0.22, 0, -design.depth * 0.25]}
                  scale={Math.min(
                    0.92,
                    (design.width * 0.42) / Math.max(2.8, (kitchenRoomItem?.widthFt ?? 12) * 0.3048),
                    (design.depth * 0.32) / Math.max(2.8, (kitchenRoomItem?.depthFt ?? 11) * 0.3048),
                  )}
                >
                  <Furniture
                    name={kitchenRoomItem?.label ?? 'Kitchen'}
                    w={(kitchenRoomItem?.widthFt ?? 12) * 0.3048}
                    d={(kitchenRoomItem?.depthFt ?? 11) * 0.3048}
                    cfg={kitchenCfg}
                  />
                </group>

                {/* Zone 3: Master Bedroom Suite behind Open Archway Partition */}
                <group
                  position={[mirror * (-design.width * 0.25), 0, -design.depth * 0.27]}
                  scale={Math.min(
                    0.9,
                    (design.width * 0.4) / Math.max(3.0, (groundBedItem?.widthFt ?? 13) * 0.3048),
                    (design.depth * 0.31) / Math.max(3.0, (groundBedItem?.depthFt ?? 12) * 0.3048),
                  )}
                >
                  <Furniture
                    name={groundBedItem?.label ?? 'Master bedroom'}
                    w={(groundBedItem?.widthFt ?? 13) * 0.3048}
                    d={(groundBedItem?.depthFt ?? 12) * 0.3048}
                    cfg={groundBedCfg}
                  />
                </group>
                {!interiorCutaway && (
                  <group position={[mirror * (-design.width * 0.25), 1.72, -design.depth * 0.455]}>
                    <FramedPrint
                      width={Math.min(1.2, design.width * 0.24)}
                      wood={groundBedCfg.furnitureColor}
                      abstract={false}
                    />
                  </group>
                )}
              </group>
            )}

            {/* Upper Floor Realistic Visible Suite (so upper panoramic windows show furnished rooms & warm lights!) */}
            {floor > 0 && design.furnished !== false && (
              <group position={[0, 0.21, 0]}>
                <group
                  position={[wingCenterX * 0.9, 0, design.depth * 0.11]}
                  scale={Math.min(
                    0.92,
                    (leftW * 0.82) / Math.max(3.0, (upperRoomItem?.widthFt ?? 14) * 0.3048),
                    (design.depth * 0.34) / Math.max(3.0, (upperRoomItem?.depthFt ?? 12) * 0.3048),
                  )}
                >
                  <Furniture
                    name={upperRoomItem?.label ?? `Floor ${floor} Bedroom`}
                    w={(upperRoomItem?.widthFt ?? 14) * 0.3048}
                    d={(upperRoomItem?.depthFt ?? 12) * 0.3048}
                    cfg={upperCfg}
                  />
                </group>
                <RoomLights cfg={upperCfg} w={leftW * 0.7} d={design.depth * 0.36} light="#ffd7a2" />
              </group>
            )}
          </group>
        );
      })}

      {/* Sculpted Main Entrance Door (swings open smoothly during Walkthrough!) + Potted Planter Welcome */}
      {!interiorCutaway && (floorFilter === 'all' || floorFilter === 0) && (
        <>
          <group
            position={[entry + 0.51, base + 0.21, design.depth * 0.266]}
            rotation={[0, walking ? Math.PI * 0.52 : 0, 0]}
          >
            <Solid
              at={[-0.51, 1.16, 0]}
              size={[1.02, 2.32, 0.068]}
              radius={0.015}
              grain={config?.exterior.mainDoorStyle === 'Glass & Steel Pivot' ? undefined : 'oak'}
              color={
                config?.exterior.mainDoorStyle === 'Glass & Steel Pivot'
                  ? '#384b4e'
                  : config?.exterior.mainDoorStyle === 'Brass Studded Traditional'
                    ? '#73482a'
                    : '#8f633e'
              }
              roughness={0.42}
            />
            {/* Brass designer pull handle */}
            <Solid
              at={[-0.88, 1.12, 0.056]}
              size={[0.026, 0.58, 0.038]}
              radius={0.01}
              color="#c8a86b"
              metalness={0.82}
              roughness={0.22}
            />
            <Solid
              at={[-0.88, 1.12, -0.056]}
              size={[0.026, 0.58, 0.038]}
              radius={0.01}
              color="#c8a86b"
              metalness={0.82}
              roughness={0.22}
            />
          </group>
          <Houseplant
            x={entry + mirror * 0.82}
            z={design.depth * 0.34}
            color={livingCfg.decorColor || '#c5b49a'}
            scale={0.88}
          />

          {/* Stilt Access Staircase (tucked cleanly inside the stilt ground-floor bay, never on the road) */}
          {design.stilt &&
            Array.from({ length: 14 }, (_, i) => (
              <Solid
                key={i}
                at={[entry, ((i + 1) * 2.7) / 28, design.depth * 0.36 - i * 0.24]}
                size={[1.18, ((i + 1) * 2.7) / 14, 0.24]}
                color="#d4c9ba"
                grain="marble"
              />
            ))}
        </>
      )}

      {/* World-UV Merged Architectural Finish Batches */}
      {[...batches.entries()].map(([finish, pieces]) => (
        <FinishBatch
          cladding={
            config?.exterior.material === 'Exposed Brick'
              ? 'brick'
              : config?.exterior.material === 'Timber Louvers'
                ? 'oak'
                : config?.exterior.material === 'Stone Cladding'
                  ? 'marble'
                  : 'mineral'
          }
          key={finish}
          finish={finish}
          pieces={pieces}
          color={palette[finish]}
          glassOpacity={config?.exterior.glassType === 'Tinted Heat-Reflective' ? 0.54 : 0.34}
        />
      ))}
    </group>
  );
}
