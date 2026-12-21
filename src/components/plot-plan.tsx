'use client';

import { Expand, Minus, Plus, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { type Design, type Feasibility, fit, geometry } from '@/lib/engine';
import {
  generateSynchronizedFloorPlan,
  type PositionedRoom2D,
  type StudioConfig,
} from '@/lib/studio-architect';

function fmtFeetInches(ft: number): string {
  const whole = Math.floor(ft);
  const inches = Math.round((ft - whole) * 12);
  if (inches === 12) return `${whole + 1}'-0"`;
  return `${whole}'-${inches}"`;
}

function CadCar({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const cw = Math.min(w * 0.62, 34);
  const ch = Math.min(h * 0.78, 66);
  const lx = cx - cw / 2;
  const ty = cy - ch / 2;
  return (
    <g stroke="#1C1710" strokeWidth="0.9" fill="#FFFFFF">
      <rect x={lx} y={ty} width={cw} height={ch} rx={cw * 0.28} />
      <rect x={lx + cw * 0.14} y={ty + ch * 0.22} width={cw * 0.72} height={ch * 0.54} rx={cw * 0.15} fill="#FAF7EF" />
      <path d={`M${lx + cw * 0.18} ${ty + ch * 0.26} Q${cx} ${ty + ch * 0.18} ${lx + cw * 0.82} ${ty + ch * 0.26}`} fill="none" />
      <path d={`M${lx + cw * 0.2} ${ty + ch * 0.72} Q${cx} ${ty + ch * 0.8} ${lx + cw * 0.8} ${ty + ch * 0.72}`} fill="none" />
      {/* Side mirrors */}
      <rect x={lx - 2.5} y={ty + ch * 0.26} width="2.5" height="5" rx="1" />
      <rect x={lx + cw} y={ty + ch * 0.26} width="2.5" height="5" rx="1" />
    </g>
  );
}

function RoomCadFurniture({
  rm,
  rx,
  ry,
  rw,
  rd,
}: {
  rm: PositionedRoom2D;
  rx: number;
  ry: number;
  rw: number;
  rd: number;
}) {
  const lower = rm.type.toLowerCase();
  const labelLower = rm.label.toLowerCase();

  // Bedroom / Master Bedroom / Guest Bedroom
  if (lower.includes('bedroom') || labelLower.includes('bedroom')) {
    const bw = Math.min(rw * 0.48, 36);
    const bh = Math.min(rd * 0.48, 34);
    const bx = rx + 6;
    const by = ry + (rd - bh) / 2 - 4;
    return (
      <g stroke="#1C1710" strokeWidth="0.75" fill="#FFFFFF">
        {/* Bed */}
        <rect x={bx} y={by} width={bw} height={bh} />
        {/* Pillows */}
        <rect x={bx + 2} y={by + 3} width={bw * 0.22} height={bh * 0.36} rx="1" />
        <rect x={bx + 2} y={by + bh - bh * 0.36 - 3} width={bw * 0.22} height={bh * 0.36} rx="1" />
        {/* Blanket fold */}
        <line x1={bx + bw * 0.35} y1={by} x2={bx + bw * 0.35} y2={by + bh} strokeDasharray="2 1" />
        {/* Nightstands */}
        <rect x={bx} y={Math.max(ry + 3, by - 7)} width="7" height="5" />
        <rect x={bx} y={Math.min(ry + rd - 10, by + bh + 2)} width="7" height="5" />
        {/* Wardrobe along bottom wall */}
        <rect x={rx + 5} y={ry + rd - 9} width={Math.min(rw * 0.56, 44)} height="6" fill="#FAF7EF" />
        <line x1={rx + 5} y1={ry + rd - 6} x2={rx + 5 + Math.min(rw * 0.56, 44)} y2={ry + rd - 6} strokeWidth="0.5" />
      </g>
    );
  }

  // Bathroom / Attached Toilet
  if (lower.includes('bath') || lower.includes('toilet')) {
    return (
      <g stroke="#1C1710" strokeWidth="0.75" fill="#FFFFFF">
        {/* Toilet */}
        <rect x={rx + rw - 13} y={ry + 4} width="9" height="4" />
        <ellipse cx={rx + rw - 8.5} cy={ry + 12} rx="4" ry="5" />
        {/* Washbasin */}
        <rect x={rx + rw - 13} y={ry + rd - 14} width="9" height="10" rx="2" />
        <circle cx={rx + rw - 8.5} cy={ry + rd - 9} r="2" />
      </g>
    );
  }

  // Kitchen / Dining
  if (lower.includes('kitchen') || lower.includes('dining')) {
    const tableW = Math.min(rw * 0.4, 24);
    const tableH = Math.min(rd * 0.28, 16);
    const tx = rx + (rw - tableW) / 2 - 4;
    const ty = ry + rd * 0.42;
    return (
      <g stroke="#1C1710" strokeWidth="0.75" fill="#FFFFFF">
        {/* L-shaped kitchen counter */}
        <path
          d={`M${rx + 4} ${ry + 3} H${rx + rw - 4} V${ry + rd * 0.45} H${rx + rw - 13} V${ry + 12} H${rx + 4} Z`}
          fill="#FAF7EF"
        />
        {/* Sink */}
        <rect x={rx + rw * 0.3} y={ry + 4.5} width="10" height="6" />
        <line x1={rx + rw * 0.3 + 5} y1={ry + 4.5} x2={rx + rw * 0.3 + 5} y2={ry + 10.5} strokeWidth="0.5" />
        {/* Stove 4-burner */}
        <rect x={rx + rw - 11.5} y={ry + rd * 0.22} width="6.5" height="9" />
        <circle cx={rx + rw - 9.5} cy={ry + rd * 0.22 + 2.5} r="1" />
        <circle cx={rx + rw - 6.8} cy={ry + rd * 0.22 + 2.5} r="1" />
        <circle cx={rx + rw - 9.5} cy={ry + rd * 0.22 + 6.5} r="1" />
        <circle cx={rx + rw - 6.8} cy={ry + rd * 0.22 + 6.5} r="1" />
        {/* Dining table & chairs */}
        {rw > 42 && rd > 42 && (
          <g>
            <rect x={tx} y={ty} width={tableW} height={tableH} rx="1" />
            <rect x={tx + 3} y={ty - 3.5} width="5" height="3" />
            <rect x={tx + tableW - 8} y={ty - 3.5} width="5" height="3" />
            <rect x={tx + 3} y={ty + tableH + 0.5} width="5" height="3" />
            <rect x={tx + tableW - 8} y={ty + tableH + 0.5} width="5" height="3" />
          </g>
        )}
      </g>
    );
  }

  // Living Room / Family Lounge
  if (lower.includes('living') || lower.includes('lounge')) {
    const sw = Math.min(rw * 0.52, 42);
    const cx = rx + rw / 2;
    const cy = ry + rd / 2;
    return (
      <g stroke="#1C1710" strokeWidth="0.75" fill="#FFFFFF">
        {/* Top sofa */}
        <rect x={cx - sw / 2} y={ry + 5} width={sw} height="9" rx="1.5" />
        <line x1={cx - sw / 2 + 2} y1={ry + 7.5} x2={cx + sw / 2 - 2} y2={ry + 7.5} strokeWidth="0.5" />
        {/* Bottom sofa */}
        <rect x={cx - sw / 2} y={ry + rd - 14} width={sw} height="9" rx="1.5" />
        {/* Coffee table */}
        <rect x={cx - 8} y={cy - 5} width="16" height="10" rx="1" fill="#FAF7EF" />
        {/* Side TV console */}
        <rect x={rx + 4} y={cy - 12} width="5" height="24" />
      </g>
    );
  }

  // Balcony
  if (lower.includes('balcony')) {
    return (
      <g stroke="#1C1710" strokeWidth="0.75" fill="#FFFFFF">
        <circle cx={rx + rw * 0.35} cy={ry + rd / 2} r="4.5" />
        <circle cx={rx + rw * 0.65} cy={ry + rd / 2} r="4.5" />
        <circle cx={rx + rw * 0.5} cy={ry + rd / 2} r="3" fill="#FAF7EF" />
      </g>
    );
  }

  return null;
}

export default function PlotPlan({
  result: r,
  design,
  frontage = 'South',
  config,
  interactive = false,
  selectedFloorIndex,
  onSelectFloor,
  onRoomResize,
}: {
  result: Feasibility;
  design: Design;
  frontage?: string;
  config?: StudioConfig;
  interactive?: boolean;
  selectedFloorIndex?: number;
  onSelectFloor?: (floor: number) => void;
  onRoomResize?: (roomId: string, widthFt: number, depthFt: number) => void;
}) {
  const [localFloor, setLocalFloor] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);

  const floorIdx = selectedFloorIndex ?? localFloor;
  const setFloor = (f: number) => {
    setLocalFloor(f);
    onSelectFloor?.(f);
  };

  const scale = Math.min(300 / r.width, 320 / r.depth);
  const w = r.width * scale;
  const d = r.depth * scale;
  const x = (520 - w) / 2;
  const y = 58;
  const g = geometry(r, design);
  const failed = fit(r, design) === 'Exceeds Checked Limits';

  const gWidthFt = g.width / 0.3048;
  const gDepthFt = g.depth / 0.3048;
  const plotWidthFt = config?.plot.width ?? Math.round(r.width / 0.3048);
  const plotDepthFt = config?.plot.depth ?? Math.round(r.depth / 0.3048);
  const plotSqFt = Math.round(plotWidthFt * plotDepthFt);

  const planData = config
    ? generateSynchronizedFloorPlan(config, floorIdx, gWidthFt, gDepthFt)
    : null;

  const floorsTotal = config?.floors.count ?? design.floors;
  const activeRoom: PositionedRoom2D | undefined = planData?.rooms2D.find(
    (rm) => rm.id === selectedRoomId,
  );

  const bx = x + g.x * scale;
  const by = y + g.y * scale;
  const bw = g.width * scale;
  const bd = g.depth * scale;
  const hasPorch = Boolean(config?.outdoor.carParking || design.stilt);

  const floorTitle =
    floorIdx === 0
      ? 'GROUND FLOOR PLAN'
      : floorIdx === 1
        ? 'FIRST FLOOR PLAN'
        : `FLOOR ${floorIdx} PLAN`;

  const renderSvg = () => (
    <svg
      viewBox="0 0 540 540"
      role="img"
      aria-label={`Dimensioned plot ${r.width.toFixed(2)} by ${r.depth.toFixed(2)} metres. Road at ${frontage} frontage. Drawing coordinates follow frontage.`}
      className="plot-plan transition-transform duration-200"
      style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
    >
      {/* Clean CAD Blueprint Background */}
      <rect width="540" height="540" fill="#FFFFFF" />

      {/* Outer Plot Boundary */}
      <rect
        x={x}
        y={y}
        width={w}
        height={d}
        fill="#FFFFFF"
        stroke="#1C1710"
        strokeWidth="1.5"
      />

      {/* Setback Envelope Line */}
      {r.footprint !== undefined && (
        <rect
          x={x + r.side! * scale}
          y={y + r.rear! * scale}
          width={r.buildWidth! * scale}
          height={r.buildDepth! * scale}
          fill="none"
          stroke="#926C15"
          strokeWidth="0.7"
          strokeDasharray="4 3"
        />
      )}

      {/* Private Garden strip in rear/front setback when enabled */}
      {config?.outdoor.privateGarden && (
        <g>
          <rect
            x={x + 4}
            y={y + 4}
            width={Math.max(40, w - 8)}
            height={Math.max(14, (r.rear ?? 1.5) * scale * 0.72)}
            fill="#F4F7F0"
            stroke="#4F5A45"
            strokeWidth="0.7"
          />
          {[0.15, 0.35, 0.65, 0.85].map((f) => (
            <circle
              key={f}
              cx={x + w * f}
              cy={y + 11}
              r="3.5"
              fill="#A6B59E"
              stroke="#4F5A45"
              strokeWidth="0.6"
            />
          ))}
          <text x={x + w / 2} y={y + 14} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#2F3D27">
            PRIVATE GARDEN
          </text>
        </g>
      )}

      {/* Swimming Pool when enabled */}
      {config?.outdoor.swimmingPool && (
        <g>
          <rect
            x={x + w - 68}
            y={y + 5}
            width="62"
            height="24"
            rx={config.outdoor.poolShape === 'Plunge Lap' ? '8' : '2'}
            fill="#E0F2FE"
            stroke="#0284C7"
            strokeWidth="1"
          />
          <text x={x + w - 37} y={y + 19} textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#0369A1">
            POOL
          </text>
        </g>
      )}

      {/* Double-line CAD Structural Footprint */}
      <rect
        x={bx}
        y={by}
        width={bw}
        height={bd}
        fill={failed ? '#FDECEC' : '#FFFFFF'}
        stroke={failed ? '#B91C1C' : '#1C1710'}
        strokeWidth="3.2"
      />
      <rect
        x={bx + 2.5}
        y={by + 2.5}
        width={Math.max(10, bw - 5)}
        height={Math.max(10, bd - 5)}
        fill="none"
        stroke="#1C1710"
        strokeWidth="0.8"
      />

      {/* Synchronized Architectural CAD Rooms */}
      {planData ? (
        <g>
          {planData.rooms2D.map((rm) => {
            const rx = bx + (rm.xFt / gWidthFt) * bw;
            const ry = by + (rm.yFt / gDepthFt) * bd;
            const rw = Math.max(18, (rm.widthFt / gWidthFt) * bw);
            const rd = Math.max(18, (rm.depthFt / gDepthFt) * bd);
            const isSel = rm.id === selectedRoomId;
            const shortTitle = rm.label.toUpperCase();
            return (
              <g
                key={rm.id}
                onClick={interactive ? () => setSelectedRoomId(rm.id) : undefined}
                style={{ cursor: interactive ? 'pointer' : 'default' }}
              >
                <rect
                  x={rx}
                  y={ry}
                  width={rw}
                  height={rd}
                  fill={isSel ? '#FAF7EF' : '#FFFFFF'}
                  stroke={isSel ? '#926C15' : '#1C1710'}
                  strokeWidth={isSel ? '1.8' : '1.15'}
                />
                {/* CAD Furniture & Fixtures inside room */}
                <RoomCadFurniture rm={rm} rx={rx} ry={ry} rw={rw} rd={rd} />

                {/* CAD Door Swing Arc + Label */}
                <path
                  d={`M${rx + 4} ${ry + rd} L${rx + 4} ${ry + rd - 10} A 10 10 0 0 1 ${rx + 14} ${ry + rd}`}
                  fill="none"
                  stroke="#1C1710"
                  strokeWidth="0.65"
                />
                <text x={rx + 13} y={ry + rd - 3} fontSize="5.5" fontWeight="700" fill="#6B5E48">
                  {rm.type.toLowerCase().includes('bath') ? 'D2' : 'D1'}
                </text>

                {/* CAD Window Bar + Label */}
                <g>
                  <rect x={rx + rw * 0.34} y={ry - 1.5} width={rw * 0.32} height="3" fill="#FFFFFF" stroke="#1C1710" strokeWidth="0.7" />
                  <line x1={rx + rw * 0.34} y1={ry} x2={rx + rw * 0.66} y2={ry} stroke="#1C1710" strokeWidth="0.6" />
                  <text x={rx + rw * 0.5} y={ry - 3} textAnchor="middle" fontSize="5.2" fontWeight="700" fill="#1C1710">
                    {rm.type === 'Kitchen' ? 'W2' : rm.type.toLowerCase().includes('bath') ? 'V' : 'W1'}
                  </text>
                </g>

                {/* Room Label & Exact Feet-Inches Dimensions */}
                <rect
                  x={rx + rw / 2 - Math.min(rw * 0.44, 34)}
                  y={ry + rd / 2 - 8}
                  width={Math.min(rw * 0.88, 68)}
                  height="16"
                  fill="#FFFFFF"
                  fillOpacity="0.86"
                />
                <text
                  x={rx + rw / 2}
                  y={ry + rd / 2 - 1}
                  textAnchor="middle"
                  fontSize="6.4"
                  fontWeight="800"
                  fill="#1C1710"
                >
                  {shortTitle.length > 15 ? shortTitle.slice(0, 14) + '…' : shortTitle}
                </text>
                <text
                  x={rx + rw / 2}
                  y={ry + rd / 2 + 6.5}
                  textAnchor="middle"
                  fontSize="5.6"
                  fontWeight="600"
                  fill="#4A4236"
                >
                  {fmtFeetInches(rm.widthFt)} × {fmtFeetInches(rm.depthFt)}
                </text>
              </g>
            );
          })}

          {/* Architectural Staircase Block with UP Arrow */}
          <g transform={`translate(${bx + bw - 34}, ${by + bd * 0.42})`}>
            <rect width="30" height="36" fill="#FFFFFF" stroke="#1C1710" strokeWidth="1.1" />
            {Array.from({ length: 8 }, (_, si) => (
              <line key={si} x1="0" y1={4 + si * 4} x2="30" y2={4 + si * 4} stroke="#1C1710" strokeWidth="0.6" />
            ))}
            <line x1="15" y1="0" x2="15" y2="36" stroke="#1C1710" strokeWidth="0.8" />
            <path d="M7.5 28 V8 M4.5 12 L7.5 8 L10.5 12" fill="none" stroke="#1C1710" strokeWidth="0.9" />
            <text x="15" y="-3" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#1C1710">
              UP
            </text>
          </g>
        </g>
      ) : (
        <text x="260" y={y + d / 2} textAnchor="middle" fontSize="12" fontWeight="700" fill="#1C1710">
          {design.name} ({g.width.toFixed(1)} × {g.depth.toFixed(1)} m)
        </text>
      )}

      {/* Ground Floor Front Porch + CAD Car + Balcony + Main Door (MD) */}
      {floorIdx === 0 && (
        <g>
          {/* Porch / Car Parking Bay when parking or stilt is active */}
          {hasPorch && (
            <g>
              <rect
                x={bx + bw * 0.52}
                y={by + bd - 2}
                width={bw * 0.48}
                height={Math.max(36, Math.min(54, y + d - (by + bd) + 22))}
                fill="#FFFFFF"
                stroke="#1C1710"
                strokeWidth="1.3"
              />
              <CadCar
                x={bx + bw * 0.52}
                y={by + bd - 2}
                w={bw * 0.48}
                h={Math.max(36, Math.min(54, y + d - (by + bd) + 22))}
              />
              <text
                x={bx + bw * 0.76}
                y={by + bd + 10}
                textAnchor="middle"
                fontSize="5.8"
                fontWeight="800"
                fill="#1C1710"
              >
                PORCH
              </text>
            </g>
          )}
          {/* Main Door (MD) & Entry Steps */}
          <g>
            <path
              d={`M${bx + bw * 0.36} ${by + bd} L${bx + bw * 0.36} ${by + bd - 12} A 12 12 0 0 1 ${bx + bw * 0.36 + 12} ${by + bd}`}
              fill="none"
              stroke="#926C15"
              strokeWidth="1"
            />
            <text x={bx + bw * 0.36 + 5} y={by + bd - 3} fontSize="6" fontWeight="800" fill="#926C15">
              MD
            </text>
          </g>
        </g>
      )}

      {/* Plot Exterior CAD Dimension Callouts (Top & Left) */}
      <g stroke="#1C1710" strokeWidth="0.8">
        <line x1={x} y1={34} x2={x + w} y2={34} />
        <line x1={x} y1={29} x2={x} y2={39} />
        <line x1={x + w} y1={29} x2={x + w} y2={39} />
        <line x1={x - 24} y1={y} x2={x - 24} y2={y + d} />
        <line x1={x - 29} y1={y} x2={x - 19} y2={y} />
        <line x1={x - 29} y1={y + d} x2={x - 19} y2={y + d} />
      </g>
      <text x={x + w / 2} y={28} textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#1C1710">
        {fmtFeetInches(plotWidthFt)}
      </text>
      <text
        transform={`translate(${x - 30} ${y + d / 2}) rotate(-90)`}
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="700"
        fill="#1C1710"
      >
        {fmtFeetInches(plotDepthFt)}
      </text>

      {/* Main Gate & Road Frontage */}
      <line x1={x + w * 0.52} y1={y + d} x2={x + w * 0.92} y2={y + d} stroke="#926C15" strokeWidth="2.4" />
      <text x={x + w * 0.72} y={y + d - 4} textAnchor="middle" fontSize="6.2" fontWeight="800" fill="#1C1710">
        MAIN GATE
      </text>
      <line x1="60" y1={y + d + 20} x2="460" y2={y + d + 20} stroke="#1C1710" strokeWidth="0.9" strokeDasharray="8 6" />
      <text x={x + w / 2} y={y + d + 34} textAnchor="middle" fontSize="9.5" fontWeight="700" letterSpacing="4" fill="#1C1710">
        ROAD ({frontage.toUpperCase()} · {r.road.toFixed(1)} M)
      </text>

      {/* Bottom Legend Box */}
      <g transform="translate(422, 412)">
        <rect width="108" height="72" fill="#FFFFFF" stroke="#1C1710" strokeWidth="0.8" />
        <text x="6" y="11" fontSize="6.5" fontWeight="800" fill="#1C1710">
          LEGEND:
        </text>
        {[
          ['MD', 'Main Door'],
          ['D1', 'Room Door'],
          ['D2', 'Toilet Door'],
          ['W1', 'Window'],
          ['W2', 'Kitchen Window'],
          ['V', 'Ventilator'],
        ].map(([code, desc], idx) => (
          <text key={code} x="6" y={21 + idx * 8.2} fontSize="5.6" fill="#4A4236">
            {code} — {desc}
          </text>
        ))}
      </g>

      {/* North Compass Arrow (Bottom-Right) */}
      <g transform={`translate(492, 510) rotate(${({ South: 0, North: 180, East: 90, West: 270 }[frontage] ?? 0)})`}>
        <polygon points="0,-14 -7,5 0,0 7,5" fill="#1C1710" />
        <text x="0" y="-17" textAnchor="middle" fontSize="9" fontWeight="800" fill="#1C1710">
          N
        </text>
      </g>

      {/* Architectural Drawing Title Block */}
      <text x="260" y="506" textAnchor="middle" fontSize="13" fontWeight="800" fill="#1C1710">
        {floorTitle}
      </text>
      <line x1="175" y1="510" x2="345" y2="510" stroke="#1C1710" strokeWidth="1" />
      <text x="260" y="523" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#4A4236">
        PLOT SIZE - {plotWidthFt}&apos; × {plotDepthFt}&apos; ({plotSqFt.toLocaleString('en-IN')} SQ.FT.) · {config?.architecturalStyle ?? 'Contemporary'}
      </text>
    </svg>
  );

  if (!interactive) {
    return renderSvg();
  }

  return (
    <div
      className={
        fullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#FFFFFF] p-5'
          : 'flex h-full w-full flex-col'
      }
    >
      {/* Top Interactive Controls */}
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex flex-wrap items-center gap-1">
          {Array.from({ length: floorsTotal }, (_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setFloor(idx)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                floorIdx === idx
                  ? 'bg-[#926C15] text-white'
                  : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
              }`}
            >
              {idx === 0 ? 'Ground Floor' : `Floor ${idx}`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Zoom out 2D plan"
            onClick={() => setZoom((z) => Math.max(0.8, Number((z - 0.15).toFixed(2))))}
            className="rounded-lg border border-[#E6DEC8] bg-white p-1.5 text-[#1C1710] hover:border-[#926C15]"
          >
            <Minus size={13} />
          </button>
          <span className="min-w-10 text-center text-[11px] font-bold text-[#1C1710]">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            aria-label="Zoom in 2D plan"
            onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
            className="rounded-lg border border-[#E6DEC8] bg-white p-1.5 text-[#1C1710] hover:border-[#926C15]"
          >
            <Plus size={13} />
          </button>
          <button
            type="button"
            aria-label="Reset 2D zoom"
            onClick={() => setZoom(1)}
            className="rounded-lg border border-[#E6DEC8] bg-white p-1.5 text-[#6B5E48] hover:text-[#926C15]"
          >
            <RotateCcw size={13} />
          </button>
          <button
            type="button"
            aria-label={fullscreen ? 'Exit 2D fullscreen' : 'Fullscreen 2D plan'}
            onClick={() => setFullscreen((f) => !f)}
            className="rounded-lg border border-[#E6DEC8] bg-white px-2 py-1 text-[11px] font-semibold text-[#1C1710] hover:border-[#926C15]"
          >
            <Expand size={13} className="mr-1 inline" />
            {fullscreen ? 'Exit' : 'Fullscreen'}
          </button>
        </div>
      </div>

      <div className="relative flex-1 overflow-auto rounded-xl border border-[#E6DEC8] bg-white">
        {renderSvg()}
      </div>

      {activeRoom && onRoomResize && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#926C15]/40 bg-white px-3 py-2 text-xs">
          <span>
            Editing <strong>{activeRoom.label}</strong> ({activeRoom.widthFt} × {activeRoom.depthFt}{' '}
            ft)
          </span>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1 text-[11px]">
              Width
              <input
                type="number"
                min="4"
                max="30"
                step=".5"
                value={activeRoom.widthFt}
                onChange={(e) =>
                  onRoomResize(activeRoom.id, +e.target.value || activeRoom.widthFt, activeRoom.depthFt)
                }
                className="!w-16 !px-1.5 !py-0.5 text-xs"
              />
            </label>
            <label className="inline-flex items-center gap-1 text-[11px]">
              Depth
              <input
                type="number"
                min="4"
                max="30"
                step=".5"
                value={activeRoom.depthFt}
                onChange={(e) =>
                  onRoomResize(activeRoom.id, activeRoom.widthFt, +e.target.value || activeRoom.depthFt)
                }
                className="!w-16 !px-1.5 !py-0.5 text-xs"
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}
