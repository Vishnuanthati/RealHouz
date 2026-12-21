'use client';

import { useMemo } from 'react';
import { useTexture } from '@react-three/drei';
import { DoubleSide, Vector2 } from 'three';
import { type FurniturePiece, type RoomInteriorConfig } from '@/lib/interior-catalog';
import { Cushion, ScannedSeat, Sofa } from './interior/seating';
import { Solid, Surface, Turned, type Vec3 } from './interior/room-materials';
import { Houseplant } from './interior/room-shell';

function Vessel({
  at,
  radius,
  height,
  color,
  bowl = false,
}: {
  at: Vec3;
  radius: number;
  height: number;
  color: string;
  bowl?: boolean;
}) {
  const profile = useMemo(
    () =>
      (bowl
        ? [
            [0.08, 0],
            [0.43, 0.02],
            [0.74, 0.31],
            [1, 0.97],
            [0.96, 1],
            [0.68, 0.4],
            [0.23, 0.16],
            [0.001, 0.16],
          ]
        : [
            [0.62, 0],
            [0.8, 0.04],
            [0.99, 0.28],
            [1, 0.55],
            [0.8, 0.78],
            [0.45, 0.9],
            [0.43, 1],
            [0.36, 1],
            [0.36, 0.89],
          ]
      ).map(([x, y]) => new Vector2(x * radius, y * height)),
    [radius, height, bowl],
  );
  return (
    <mesh position={at} castShadow receiveShadow>
      <latheGeometry args={[profile, 48]} />
      <meshStandardMaterial side={DoubleSide} color={color} roughness={0.33} />
    </mesh>
  );
}

function Books({ at, width }: { at: Vec3; width: number }) {
  return (
    <group position={at}>
      {['#494b44', '#e8dfcb'].map((c, i) => (
        <group key={c} position={[0, i * 0.036, 0]} rotation={[0, i * 0.13, 0]}>
          <Solid at={[0, 0.018, 0]} size={[width, 0.03, width * 0.72]} color="#d2c9b7" />
          {[0.003, 0.034].map((y) => (
            <Solid key={y} at={[0, y, 0]} size={[width * 1.02, 0.004, width * 0.75]} color={c} />
          ))}
        </group>
      ))}
    </group>
  );
}

function Cabinet({
  size: [w, h, d],
  color,
  style,
  shelf = false,
}: {
  size: Vec3;
  color: string;
  style?: string;
  shelf?: boolean;
}) {
  const doors = Math.max(2, Math.min(5, Math.round(w / 0.52)));
  return (
    <>
      <Solid at={[0, 0.055, 0]} size={[w * 0.92, 0.11, d * 0.88]} color="#51473d" />
      <Solid at={[0, h * 0.52, 0]} size={[w, h * 0.95, shelf ? d * 0.09 : d]} color={color} grain="oak" />
      {shelf ? (
        <>
          {[-1, 1].map((s) => (
            <Solid
              key={s}
              at={[(s * (w - 0.035)) / 2, h / 2, d * 0.45]}
              size={[0.035, h, d]}
              color={color}
              grain="oak"
            />
          ))}
          {[0.08, 0.36, 0.65, 0.98].map((n) => (
            <group key={n} position={[0, h * n, d * 0.45]}>
              <Solid at={[0, 0, 0]} size={[w, 0.035, d]} color={color} grain="oak" />
              {n < 0.98 && <Books at={[-w * 0.18, 0.02, 0]} width={Math.min(w * 0.4, 0.25)} />}
            </group>
          ))}
        </>
      ) : (
        Array.from({ length: doors }, (_, i) => (
          <group key={i} position={[((i - (doors - 1) / 2) * w) / doors, 0, d * 0.5]}>
            <Solid
              at={[0, h * 0.55, 0.012]}
              size={[w / doors - 0.009, h * 0.87, 0.025]}
              grain={style?.startsWith('Fluted') ? undefined : 'oak'}
              color={style?.startsWith('Fluted') ? '#848882' : color}
              roughness={style?.startsWith('Fluted') ? 0.12 : 0.54}
            />
            {style?.startsWith('Hinged') && (
              <Solid
                at={[0, h * 0.58, 0.03]}
                size={[(w / doors) * 0.81, h * 0.65, 0.016]}
                color={color}
                grain="oak"
              />
            )}
            <Solid
              at={[(((i % 2 === 0 ? 1 : -1) * w) / doors) * 0.33, h * 0.58, 0.04]}
              size={[0.014, Math.min(0.23, h * 0.26), 0.032]}
              color="#af9063"
              metalness={0.65}
            />
          </group>
        ))
      )}
    </>
  );
}

function Worktop({ size: [w, h, d], color, cfg }: { size: Vec3; color: string; cfg: RoomInteriorConfig }) {
  const counter = h * 0.43;
  const layout = cfg.kitchenLayoutType;
  const sideRun = layout === 'U-shaped' ? [-1, 1] : layout === 'L-shaped modular' ? [-1] : [];
  return (
    <>
      <Cabinet size={[w, counter, d]} color={color} />
      <Solid
        at={[0, counter + 0.023, 0]}
        size={[w + 0.035, 0.046, d + 0.04]}
        color={cfg.kitchenCountertopColor}
        grain="marble"
      />
      <Solid
        at={[0, counter + h * 0.16, -d * 0.49]}
        size={[w, h * 0.34, 0.04]}
        color="#e8e0d4"
        grain="marble"
      />
      <group position={[-w * 0.25, h * 0.72, -d * 0.18]}>
        <Cabinet size={[w * 0.49, h * 0.27, d * 0.58]} color={color} />
      </group>
      <Solid
        at={[-w * 0.23, counter + 0.052, 0.04]}
        size={[w * 0.225, 0.012, d * 0.56]}
        color="#79817e"
        radius={0.005}
        metalness={0.68}
      />
      <Turned
        at={[-w * 0.23, counter + 0.18, -d * 0.28]}
        top={0.013}
        height={0.27}
        color="#a6a9a4"
        metalness={0.85}
      />
      <Solid
        at={[-w * 0.23, counter + 0.31, -d * 0.16]}
        size={[0.027, 0.025, d * 0.26]}
        color="#acb0a9"
        metalness={0.85}
      />
      {cfg.hasChimney && (
        <>
          <Solid
            at={[w * 0.25, counter + 0.052, 0]}
            size={[w * 0.28, 0.018, d * 0.77]}
            color="#292b2a"
            roughness={0.16}
          />
          {[-1, 1].map((n) => (
            <Turned
              key={n}
              at={[w * (0.25 + 0.065 * n), counter + 0.066, 0]}
              height={0.012}
              top={0.075}
              color="#484947"
            />
          ))}
          <Solid
            at={[w * 0.25, h * 0.75, -d * 0.15]}
            size={[w * 0.31, 0.08, d * 0.7]}
            color="#62645f"
            metalness={0.6}
          />
          <Solid
            at={[w * 0.25, h * 0.875, -d * 0.34]}
            size={[w * 0.12, h * 0.23, d * 0.29]}
            color="#777970"
            metalness={0.6}
          />
        </>
      )}
      {sideRun.map((sign) => (
        <group
          key={sign}
          position={[(sign * (w - d)) / 2, 0, d * 1.19]}
          rotation={[0, (sign * -Math.PI) / 2, 0]}
        >
          <Cabinet size={[d * 1.38, counter, d]} color={color} />
          <Solid
            at={[0, counter + 0.022, 0]}
            size={[d * 1.4, 0.044, d + 0.03]}
            color={cfg.kitchenCountertopColor}
            grain="marble"
          />
        </group>
      ))}
      {(cfg.hasIsland || layout === 'Island counter' || layout === 'Parallel') && (
        <group position={[0, 0, d * 2.5]}>
          <Cabinet size={[w * 0.57, counter, d * 0.82]} color={color} />
          <Solid
            at={[0, counter + 0.026, 0.04]}
            size={[w * 0.64, 0.052, d * 1.25]}
            color={cfg.kitchenCountertopColor}
            grain="marble"
          />
        </group>
      )}
    </>
  );
}

function PieceModel({ piece, cfg }: { piece: FurniturePiece; cfg: RoomInteriorConfig }) {
  const w = Math.max(0.18, piece.widthFt * 0.3048),
    h = Math.max(0.16, piece.heightFt * 0.3048),
    d = Math.max(0.16, piece.depthFt * 0.3048);
  const size: Vec3 = [w, h, d];
  const color = piece.color,
    wood = cfg.furnitureColor;
  switch (piece.category) {
    case 'Sofas':
    case 'Recliners':
      return (
        <Sofa size={size} cfg={cfg} color={color} wood={wood} recliner={piece.category === 'Recliners'} />
      );
    case 'Chairs':
      return <ScannedSeat chair size={size} color={color} wood={wood} pillows={false} pillowColor={color} />;
    case 'Coffee tables':
    case 'Side tables':
    case 'Dining tables': {
      const dining = piece.category === 'Dining tables',
        side = piece.category === 'Side tables';
      const round = side || (dining && cfg.diningShape.startsWith('Round'));
      const stone = !dining || cfg.diningShape.startsWith('Marble');
      const top = stone ? (dining ? color : cfg.kitchenCountertopColor) : color;
      return (
        <>
          {(round ? [0] : [-0.28, 0.28]).map((n) => (
            <Turned
              key={n}
              at={[n * w, h * 0.46, 0]}
              top={Math.min(w, d) * (round ? 0.22 : 0.19)}
              base={Math.min(w, d) * 0.24}
              height={h * 0.92}
              color={color}
              grain="oak"
            />
          ))}
          {round ? (
            <Turned
              at={[0, h - 0.025, 0]}
              top={Math.min(w, d) * 0.5}
              height={0.05}
              color={top}
              grain={stone ? 'marble' : 'oak'}
            />
          ) : (
            <Solid
              at={[0, h - 0.03, 0]}
              size={[w, 0.06, d]}
              radius={0.027}
              color={top}
              grain={stone ? 'marble' : 'oak'}
              roughness={0.29}
            />
          )}
          {cfg.decor.showpieces && (
            <>
              <Vessel
                at={[side ? 0 : w * 0.17, h, 0]}
                radius={Math.min(d * 0.18, 0.145)}
                height={side ? 0.17 : 0.088}
                color={cfg.decorColor}
                bowl={!side}
              />
              {!side && <Books at={[-w * 0.2, h, 0]} width={Math.min(0.27, w * 0.27)} />}
            </>
          )}
        </>
      );
    }
    case 'TV units':
      return (
        <>
          <Cabinet size={[w, h * 0.27, d]} color={color} />
          <Turned at={[0, h * 0.31, 0]} top={0.029} height={h * 0.09} color="#353431" />
          <Solid at={[0, h * 0.275, 0]} size={[w * 0.3, 0.025, d * 0.45]} color="#494741" />
          <Solid at={[0, h * 0.56, 0]} size={[w * 0.86, w * 0.484, 0.047]} radius={0.016} color="#292b29" />
          <Solid
            at={[0, h * 0.56, 0.025]}
            size={[w * 0.846, w * 0.473, 0.003]}
            color="#21272a"
            roughness={0.095}
            metalness={0.38}
          />
        </>
      );
    case 'Beds': {
      const low = cfg.bedType === 'Platform Low',
        y = low ? 0.29 : 0.44;
      return (
        <>
          <Solid at={[0, y * 0.39, 0]} size={[w, y * 0.75, d]} grain="oak" color={color} radius={0.045} />
          {cfg.bedType === 'King Upholstered' ? (
            <Cushion at={[0, h * 0.55, -d * 0.48]} size={[w * 1.04, h, 0.16]} color={color} />
          ) : (
            <Solid
              at={[0, h * 0.53, -d * 0.49]}
              size={[w * 1.02, h, 0.09]}
              color={color}
              grain="oak"
              radius={0.03}
            />
          )}
          {cfg.bedType === 'Hydraulic Storage' && (
            <Solid at={[0, y * 0.68, d * 0.49]} size={[w * 0.94, 0.014, 0.028]} color="#6d6053" />
          )}
          <Solid
            at={[0, y, 0]}
            size={[w * 0.98, 0.2, d * 0.97]}
            radius={0.065}
            color="#f1ede2"
            grain="linen"
          />
          <Cushion at={[0, y + 0.13, d * 0.12]} size={[w * 1.02, 0.16, d * 0.78]} color="#f6f1e5" />
          <Solid
            at={[0, y + 0.2, d * 0.27]}
            size={[w * 1.025, 0.052, d * 0.28]}
            radius={0.024}
            color={color}
            grain="linen"
          />
          {[-1, 1].map((s) => (
            <Cushion
              key={s}
              at={[s * w * 0.235, y + 0.19, -d * 0.335]}
              size={[w * 0.45, 0.19, d * 0.23]}
              rotation={[-0.12, 0, s * 0.026]}
              color="#e6e0d3"
            />
          ))}
        </>
      );
    }
    case 'Kitchen cabinets':
      return <Worktop size={size} color={color} cfg={cfg} />;
    case 'Wardrobes':
    case 'Storage units':
    case 'Bookshelves':
      return (
        <Cabinet
          size={size}
          color={color}
          style={piece.category === 'Wardrobes' ? cfg.wardrobeStyle : undefined}
          shelf={piece.category === 'Bookshelves'}
        />
      );
    case 'Study tables':
    case 'Office desks':
    case 'Dressing tables': {
      const dresser = piece.category === 'Dressing tables',
        top = dresser ? h * 0.46 : h;
      return (
        <>
          <Solid at={[0, top - 0.026, 0]} size={[w, 0.052, d]} color={color} grain="oak" radius={0.016} />
          {[-1, 1].flatMap((s) =>
            [-1, 1].map((t) => (
              <Turned
                key={s + ',' + t}
                at={[s * w * 0.43, top / 2, t * d * 0.38]}
                top={0.028}
                base={0.017}
                height={top}
                color={color}
                grain="oak"
              />
            )),
          )}
          {dresser ? (
            <mesh position={[0, h * 0.75, -d * 0.42]}>
              <circleGeometry args={[Math.min(w * 0.39, h * 0.23), 64]} />
              <meshStandardMaterial color="#c7d1cf" metalness={0.95} roughness={0.08} />
            </mesh>
          ) : (
            <>
              <Solid
                at={[0, top + 0.2, -d * 0.26]}
                size={[Math.min(w * 0.51, 0.56), 0.32, 0.026]}
                color="#363c3e"
                roughness={0.22}
              />
              <Turned at={[0, top + 0.035, -d * 0.26]} top={0.018} height={0.07} color="#777771" />
              <Books at={[-w * 0.31, top, 0]} width={w * 0.19} />
            </>
          )}
        </>
      );
    }
  }
}

function Vanity({ piece }: { piece: FurniturePiece }) {
  const w = Math.max(0.3, piece.widthFt * 0.3048),
    d = Math.max(0.22, piece.depthFt * 0.3048);
  const counter = Math.min(1, Math.max(0.65, piece.heightFt * 0.3048 * 0.56));
  return (
    <>
      <group position={[0, 0.22, 0]}>
        <Cabinet size={[w, counter - 0.22, d]} color={piece.color} />
      </group>
      <Solid at={[0, counter + 0.022, 0]} size={[w + 0.02, 0.044, d + 0.02]} color="#e7dfd1" grain="marble" />
      <Vessel
        at={[0, counter + 0.045, 0.035]}
        radius={Math.min(d * 0.38, 0.195)}
        height={0.12}
        color="#f4f0e9"
        bowl
      />
      <Turned
        at={[0, counter + 0.16, -d * 0.36]}
        top={0.012}
        height={0.24}
        color="#a2a5a0"
        metalness={0.86}
      />
      <Solid
        at={[0, counter + 0.275, -d * 0.22]}
        size={[0.025, 0.021, d * 0.31]}
        color="#acafa9"
        metalness={0.86}
      />
      <mesh position={[0, counter + 0.76, -d * 0.46]}>
        <circleGeometry args={[Math.min(0.34, w * 0.38), 64]} />
        <meshStandardMaterial color="#bfcccb" metalness={0.87} roughness={0.12} />
      </mesh>
    </>
  );
}

function Mandir({ piece, cfg }: { piece: FurniturePiece; cfg: RoomInteriorConfig }) {
  const w = Math.max(0.35, piece.widthFt * 0.3048),
    d = Math.max(0.25, piece.depthFt * 0.3048);
  const h = Math.max(0.6, piece.heightFt * 0.3048),
    shelf = h * 0.29;
  const timber = cfg.mandirDesign.startsWith('Carved'),
    stoneArch = cfg.mandirDesign.startsWith('Stone');
  const surface = timber ? piece.color : '#d5c7ad';
  return (
    <>
      <Cabinet size={[w, shelf, d]} color={piece.color} />
      <Solid
        at={[0, h * 0.62, -d * 0.42]}
        size={[w * 0.94, h * 0.65, 0.052]}
        color={surface}
        grain={timber ? 'oak' : 'marble'}
      />
      {[-1, 1].map((sign) => (
        <Turned
          key={sign}
          at={[sign * w * 0.43, h * 0.62, d * 0.32]}
          top={0.026}
          base={0.044}
          height={h * 0.67}
          color={timber ? piece.color : '#b59152'}
          metalness={timber ? 0 : 0.68}
        />
      ))}
      <Solid
        at={[0, h * 0.96, 0]}
        size={[w * 1.04, h * 0.085, d * 1.04]}
        color={surface}
        grain={timber ? 'oak' : 'marble'}
      />
      {stoneArch && (
        <mesh position={[0, h * 0.65, -d * 0.34]}>
          <torusGeometry args={[w * 0.28, 0.025, 12, 48, Math.PI]} />
          <meshStandardMaterial color="#ab9f87" />
        </mesh>
      )}
      {timber &&
        [-1, 0, 1].map((n) => (
          <Turned
            key={n}
            at={[n * w * 0.23, h * 0.86, d * 0.25]}
            top={0.009}
            base={0.037}
            height={0.09}
            color="#bc985d"
            metalness={0.76}
          />
        ))}
      <Vessel
        at={[0, shelf + 0.01, 0.025]}
        radius={Math.min(0.13, w * 0.14)}
        height={0.13}
        color="#b79755"
        bowl
      />
    </>
  );
}
function BathFixtures({ w, d, cfg }: { w: number; d: number; cfg: RoomInteriorConfig }) {
  return (
    <group position={[0, 0, -d * 0.29]}>
      {cfg.hasShowerEnclosure && (
        <mesh position={[w * 0.14, 1.04, 0.17 * d]}>
          <boxGeometry args={[0.014, 2.08, d * 0.56]} />
          <meshPhysicalMaterial
            color="#b8d5ce"
            transparent
            opacity={0.22}
            depthWrite={false}
            roughness={0.06}
            metalness={0.18}
          />
        </mesh>
      )}
      <Turned at={[w * 0.32, 1.75, -d * 0.16]} top={0.011} height={0.72} color="#a5a69f" metalness={0.9} />
      <Turned at={[w * 0.32, 2.1, -d * 0.12]} top={0.089} height={0.026} color="#acada6" metalness={0.9} />
      {cfg.hasBathtub && (
        <group position={[-w * 0.17, 0.05, d * 0.51]} scale={[1, 1, 0.57]}>
          <Vessel at={[0, 0, 0]} radius={w * 0.28} height={0.47} color="#eeeae1" bowl />
        </group>
      )}
    </group>
  );
}

export function Furniture({
  name,
  w,
  d,
  cfg,
  selectedFurnitureId,
  onSelectFurniture,
}: {
  name: string;
  w: number;
  d: number;
  cfg: RoomInteriorConfig;
  selectedFurnitureId?: string | null;
  onSelectFurniture?: (id: string) => void;
}) {
  const bath = /bath/i.test(name),
    pooja = /pooja/i.test(name);
  const contact = useTexture('/materials/contact.png');
  return (
    <>
      {cfg.decor.rugs && (
        <group position={[0, 0.012, 0.045 * d]}>
          <Solid at={[0, 0, 0]} size={[w * 0.73, 0.018, d * 0.64]} color={cfg.carpetColor} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
            <planeGeometry args={[w * 0.73, d * 0.64]} />
            <Surface grain="woven-rug" repeat={[w * 0.48, d * 0.45]} color={cfg.carpetColor} roughness={1} />
          </mesh>
          {[-1, 1].map((s) => (
            <Solid
              key={s}
              at={[0, 0.011, s * d * 0.291]}
              size={[w * 0.73, 0.001, 0.018]}
              color={cfg.curtainColor}
              grain="linen"
            />
          ))}
        </group>
      )}
      {bath && <BathFixtures w={w} d={d} cfg={cfg} />}
      {cfg.furniture.map((piece) => {
        if (piece.category === 'TV units' && !cfg.tvWallUnit && !piece.id.startsWith('piece-')) return null;
        const selected = selectedFurnitureId === piece.id;
        return (
          <group
            key={piece.id}
            position={[piece.xOffsetFt * 0.3048, 0.022, piece.zOffsetFt * 0.3048]}
            rotation={[0, (piece.rotationDeg * Math.PI) / 180, 0]}
            onClick={
              onSelectFurniture
                ? (e) => {
                    e.stopPropagation();
                    onSelectFurniture(piece.id);
                  }
                : undefined
            }
          >
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 0]} raycast={() => null}>
              <planeGeometry
                args={[Math.max(0.18, piece.widthFt * 0.38), Math.max(0.18, piece.depthFt * 0.4)]}
              />
              <meshBasicMaterial
                map={contact}
                transparent
                opacity={0.43}
                depthWrite={false}
                toneMapped={false}
              />
            </mesh>
            {bath && piece.id.endsWith('-storage') ? (
              <Vanity piece={piece} />
            ) : pooja && piece.id.endsWith('-storage') ? (
              <Mandir piece={piece} cfg={cfg} />
            ) : (
              <PieceModel piece={piece} cfg={cfg} />
            )}
            {selected && (
              <mesh
                position={[0, 0.015, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
                scale={[Math.max(0.3, piece.widthFt * 0.171), Math.max(0.3, piece.depthFt * 0.19), 1]}
              >
                <ringGeometry args={[1, 1.025, 80]} />
                <meshBasicMaterial color="#ba9a56" />
              </mesh>
            )}
          </group>
        );
      })}
      {cfg.decor.indoorPlants && (
        <Houseplant
          x={w * 0.37}
          z={/bath|kitchen|laundry|utility/i.test(name) ? d * 0.32 : -d * 0.36}
          color={cfg.decorColor}
          scale={bath ? 0.42 : 0.94}
        />
      )}
    </>
  );
}
