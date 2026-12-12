import { useState } from 'react';
import { Grid3X3, Maximize2, ZoomIn, ZoomOut, Eye } from 'lucide-react';
import type {
  ComponentId,
  FlangeParams,
  LBracketParams,
  RackingSystemParams,
  SpurGearParams,
  SteppedShaftParams,
} from '../types/cad';
import { computeGearGeometry, computeRackLayout } from '../utils/cadValidation';

interface CadBlueprintCanvasProps {
  component: ComponentId;
  lifoParams: RackingSystemParams;
  fifoParams: RackingSystemParams;
  flangeParams: FlangeParams;
  gearParams: SpurGearParams;
  shaftParams: SteppedShaftParams;
  bracketParams: LBracketParams;
}

function DimArrowH({
  x1,
  x2,
  y,
  extY1,
  extY2,
  label,
  color = '#F1F5F9',
  fontSize = 26,
}: {
  x1: number;
  x2: number;
  y: number;
  extY1: number;
  extY2: number;
  label: string;
  color?: string;
  fontSize?: number;
}) {
  const span = Math.abs(x2 - x1);
  const strokeW = Math.max(0.65, fontSize * 0.055);
  const arrow = Math.min(fontSize * 0.6, Math.max(fontSize * 0.25, span * 0.18));
  const tickH = arrow * 0.38;
  const mid = (x1 + x2) / 2;
  const dir = x2 >= x1 ? 1 : -1;
  const isTight = span < fontSize * Math.max(3.6, label.length * 0.56);

  return (
    <g stroke={color} fill={color} strokeWidth={strokeW}>
      <line
        x1={x1}
        y1={extY1}
        x2={x1}
        y2={y + fontSize * 0.45 * (y >= extY1 ? 1 : -1)}
        strokeOpacity={0.65}
      />
      <line
        x1={x2}
        y1={extY2}
        x2={x2}
        y2={y + fontSize * 0.45 * (y >= extY2 ? 1 : -1)}
        strokeOpacity={0.65}
      />
      {isTight ? (
        <>
          {/* External inward arrows + side leader label for narrow gaps like D2 */}
          <line x1={x1 - arrow * 1.9 * dir} y1={y} x2={x2 + arrow * 2.2 * dir} y2={y} />
          <polyline
            points={`${x1 - arrow * dir},${y - tickH} ${x1},${y} ${x1 - arrow * dir},${y + tickH}`}
            fill="none"
          />
          <polyline
            points={`${x2 + arrow * dir},${y - tickH} ${x2},${y} ${x2 + arrow * dir},${y + tickH}`}
            fill="none"
          />
          <text
            x={x2 + arrow * 2.5 * dir}
            y={y + fontSize * 0.32}
            textAnchor="start"
            stroke="none"
            fill={color}
            fontSize={fontSize}
            fontFamily="JetBrains Mono, monospace"
          >
            {label}
          </text>
        </>
      ) : (
        <>
          <line x1={x1} y1={y} x2={x2} y2={y} />
          <polyline
            points={`${x1 + arrow * dir},${y - tickH} ${x1},${y} ${x1 + arrow * dir},${y + tickH}`}
            fill="none"
          />
          <polyline
            points={`${x2 - arrow * dir},${y - tickH} ${x2},${y} ${x2 - arrow * dir},${y + tickH}`}
            fill="none"
          />
          <text
            x={mid}
            y={y - fontSize * 0.36}
            textAnchor="middle"
            stroke="none"
            fill={color}
            fontSize={fontSize}
            fontFamily="JetBrains Mono, monospace"
          >
            {label}
          </text>
        </>
      )}
    </g>
  );
}

function DimArrowV({
  y1,
  y2,
  x,
  extX1,
  extX2,
  label,
  color = '#F1F5F9',
  fontSize = 26,
  labelSide = 'left',
  tightLabelSide = 'below',
  tightLabelPad = 0,
}: {
  y1: number;
  y2: number;
  x: number;
  extX1: number;
  extX2: number;
  label: string;
  color?: string;
  fontSize?: number;
  labelSide?: 'left' | 'right';
  tightLabelSide?: 'below' | 'above';
  tightLabelPad?: number;
}) {
  const span = Math.abs(y2 - y1);
  const strokeW = Math.max(0.65, fontSize * 0.055);
  const arrow = Math.min(fontSize * 0.6, Math.max(fontSize * 0.25, span * 0.22));
  const tickW = arrow * 0.38;
  const mid = (y1 + y2) / 2;
  const dir = y2 >= y1 ? 1 : -1;
  const textOffset = labelSide === 'left' ? -fontSize * 0.55 : fontSize * 0.92;
  const yMin = Math.min(y1, y2);
  const yMax = Math.max(y1, y2);
  const isTight = span < fontSize * Math.max(3.6, label.length * 0.58);
  const shaftStart =
    tightLabelSide === 'above' ? yMin - arrow * 2.2 - tightLabelPad : yMin - arrow * 1.6;
  const shaftEnd =
    tightLabelSide === 'above' ? yMax + arrow * 1.6 : yMax + arrow * 2.2 + tightLabelPad;
  const tightTextY =
    tightLabelSide === 'above' ? yMin - arrow * 2.4 - tightLabelPad : yMax + arrow * 2.4 + tightLabelPad;
  const tightAnchor = tightLabelSide === 'above' ? 'start' : 'end';

  return (
    <g stroke={color} fill={color} strokeWidth={strokeW}>
      <line x1={extX1} y1={y1} x2={x + fontSize * 0.45 * (x >= extX1 ? 1 : -1)} y2={y1} strokeOpacity={0.65} />
      <line x1={extX2} y1={y2} x2={x + fontSize * 0.45 * (x >= extX2 ? 1 : -1)} y2={y2} strokeOpacity={0.65} />
      {isTight ? (
        <>
          <line x1={x} y1={shaftStart} x2={x} y2={shaftEnd} />
          <polyline
            points={`${x - tickW},${yMin - arrow} ${x},${yMin} ${x + tickW},${yMin - arrow}`}
            fill="none"
          />
          <polyline
            points={`${x - tickW},${yMax + arrow} ${x},${yMax} ${x + tickW},${yMax + arrow}`}
            fill="none"
          />
          <text
            x={x + textOffset}
            y={tightTextY}
            textAnchor={tightAnchor}
            transform={`rotate(-90 ${x + textOffset} ${tightTextY})`}
            stroke="none"
            fill={color}
            fontSize={fontSize}
            fontFamily="JetBrains Mono, monospace"
          >
            {label}
          </text>
        </>
      ) : (
        <>
          <line x1={x} y1={y1} x2={x} y2={y2} />
          <polyline
            points={`${x - tickW},${y1 + arrow * dir} ${x},${y1} ${x + tickW},${y1 + arrow * dir}`}
            fill="none"
          />
          <polyline
            points={`${x - tickW},${y2 - arrow * dir} ${x},${y2} ${x + tickW},${y2 - arrow * dir}`}
            fill="none"
          />
          <text
            x={x + textOffset}
            y={mid}
            textAnchor="middle"
            transform={`rotate(-90 ${x + textOffset} ${mid})`}
            stroke="none"
            fill={color}
            fontSize={fontSize}
            fontFamily="JetBrains Mono, monospace"
          >
            {label}
          </text>
        </>
      )}
    </g>
  );
}

export default function CadBlueprintCanvas({
  component,
  lifoParams,
  fifoParams,
  flangeParams,
  gearParams,
  shaftParams,
  bracketParams,
}: CadBlueprintCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [showGrid, setShowGrid] = useState(true);
  const [showReference, setShowReference] = useState(false);
  const [rackViewMode, setRackViewMode] = useState<'plan' | 'section'>('plan');

  const renderFlangeSvg = () => {
    const od = flangeParams.outerDiameter;
    const id = flangeParams.boreDiameter;
    const hub = flangeParams.hubDiameter;
    const pcd = flangeParams.pcd;
    const rOuter = od / 2;
    const pad = od * 0.45;
    const size = od + pad * 2;
    const holes = Array.from({ length: flangeParams.boltCount }, (_, idx) => {
      const angle = (idx * 2 * Math.PI) / flangeParams.boltCount;
      return {
        cx: (pcd / 2) * Math.cos(angle),
        cy: (pcd / 2) * Math.sin(angle),
      };
    });

    return (
      <svg
        viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
        className="w-full h-full select-none"
        data-testid="cad-svg-viewport"
      >
        {showGrid && (
          <defs>
            <pattern id="acad-grid-mech" width="25" height="25" patternUnits="userSpaceOnUse">
              <path d="M 25 0 L 0 0 0 25" fill="none" stroke="#253240" strokeWidth={0.6} />
            </pattern>
          </defs>
        )}
        {showGrid && <rect x={-size / 2} y={-size / 2} width={size} height={size} fill="url(#acad-grid-mech)" />}

        {/* Centerlines */}
        <g stroke="#38BDF8" strokeWidth={1} strokeDasharray="10 4 2 4">
          <line x1={-rOuter * 1.18} y1={0} x2={rOuter * 1.18} y2={0} />
          <line x1={0} y1={-rOuter * 1.18} x2={0} y2={rOuter * 1.18} />
          <circle cx={0} cy={0} r={pcd / 2} fill="none" />
        </g>

        {/* Flange Geometry */}
        <g stroke="#22E538" strokeWidth={1.8} fill="none">
          <circle cx={0} cy={0} r={rOuter} fill="rgba(34,229,56,0.04)" />
          <circle cx={0} cy={0} r={hub / 2} />
          <circle cx={0} cy={0} r={id / 2} fill="#161D24" />
          {holes.map((h, i) => (
            <circle key={i} cx={h.cx} cy={h.cy} r={flangeParams.boltHoleDiameter / 2} fill="#161D24" />
          ))}
        </g>

        {flangeParams.includeDimensions && (
          <g>
            <DimArrowH
              x1={-rOuter}
              x2={rOuter}
              y={rOuter + pad * 0.55}
              extY1={0}
              extY2={0}
              label={`OD ${od} mm`}
              fontSize={Math.max(8, od * 0.045)}
            />
            <DimArrowH
              x1={-pcd / 2}
              x2={pcd / 2}
              y={-rOuter - pad * 0.35}
              extY1={0}
              extY2={0}
              label={`PCD ${pcd} (${flangeParams.boltCount}x Ø${flangeParams.boltHoleDiameter})`}
              fontSize={Math.max(8, od * 0.045)}
            />
          </g>
        )}
      </svg>
    );
  };

  const renderGearSvg = () => {
    const geo = computeGearGeometry(gearParams);
    const outerR = geo.outerDiameter / 2;
    const rootR = geo.rootDiameter / 2;
    const pitchR = geo.pitchDiameter / 2;
    const pad = outerR * 0.65;
    const size = outerR * 2 + pad * 2;
    const step = (2 * Math.PI) / gearParams.teeth;

    const points: string[] = [];
    for (let i = 0; i < gearParams.teeth; i++) {
      const a0 = i * step;
      const verts: [number, number][] = [
        [rootR, a0 - step * 0.24],
        [pitchR, a0 - step * 0.17],
        [outerR, a0 - step * 0.1],
        [outerR, a0 + step * 0.1],
        [pitchR, a0 + step * 0.17],
        [rootR, a0 + step * 0.24],
      ];
      for (const [r, ang] of verts) {
        points.push(`${(r * Math.cos(ang)).toFixed(2)},${(r * Math.sin(ang)).toFixed(2)}`);
      }
    }

    const boreR = gearParams.boreDiameter / 2;
    return (
      <svg
        viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`}
        className="w-full h-full select-none"
        data-testid="cad-svg-viewport"
      >
        {showGrid && (
          <defs>
            <pattern id="acad-grid-gear" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#253240" strokeWidth={0.5} />
            </pattern>
          </defs>
        )}
        {showGrid && <rect x={-size / 2} y={-size / 2} width={size} height={size} fill="url(#acad-grid-gear)" />}

        <g stroke="#38BDF8" strokeWidth={0.9} strokeDasharray="8 3 2 3" fill="none">
          <circle cx={0} cy={0} r={pitchR} />
          <line x1={-outerR * 1.15} y1={0} x2={outerR * 1.15} y2={0} />
          <line x1={0} y1={-outerR * 1.15} x2={0} y2={outerR * 1.15} />
        </g>

        <polygon
          points={points.join(' ')}
          fill="rgba(34,229,56,0.05)"
          stroke="#22E538"
          strokeWidth={1.3}
        />
        <circle cx={0} cy={0} r={boreR} fill="#161D24" stroke="#22E538" strokeWidth={1.3} />
        <rect
          x={-gearParams.keywayWidth / 2}
          y={-boreR - gearParams.keywayDepth}
          width={gearParams.keywayWidth}
          height={gearParams.keywayDepth + 0.8}
          fill="#161D24"
          stroke="#22E538"
          strokeWidth={1.2}
        />

        {gearParams.includeDimensions && (
          <DimArrowH
            x1={-outerR}
            x2={outerR}
            y={outerR + pad * 0.55}
            extY1={0}
            extY2={0}
            label={`OD ${geo.outerDiameter.toFixed(1)} | PCD ${geo.pitchDiameter.toFixed(1)} (Z=${gearParams.teeth}, m=${gearParams.module})`}
            fontSize={Math.max(5.5, outerR * 0.11)}
          />
        )}
      </svg>
    );
  };

  const renderShaftSvg = () => {
    const { totalLength, d1, l1, d2, l2, d3, chamfer, keywayLength } = shaftParams;
    const l3 = Math.max(15, totalLength - l1 - l2);
    const maxD = Math.max(d1, d2, d3);
    const padX = 55;
    const padY = 65;
    const r1 = d1 / 2;
    const r2 = d2 / 2;
    const r3 = d3 / 2;
    const c = Math.min(chamfer, r1 * 0.4, r3 * 0.4);
    const x0 = 0;
    const x1 = l1;
    const x2 = l1 + l2;
    const x3 = totalLength;

    const poly = [
      `${x0 + c},${-r1}`,
      `${x1},${-r1}`,
      `${x1},${-r2}`,
      `${x2},${-r2}`,
      `${x2},${-r3}`,
      `${x3 - c},${-r3}`,
      `${x3},${-r3 + c}`,
      `${x3},${r3 - c}`,
      `${x3 - c},${r3}`,
      `${x2},${r3}`,
      `${x2},${r2}`,
      `${x1},${r2}`,
      `${x1},${r1}`,
      `${x0 + c},${r1}`,
      `${x0},${r1 - c}`,
      `${x0},${-r1 + c}`,
    ].join(' ');

    return (
      <svg
        viewBox={`${-padX} ${-maxD / 2 - padY} ${totalLength + padX * 2} ${maxD + padY * 2}`}
        className="w-full h-full select-none"
        data-testid="cad-svg-viewport"
      >
        {showGrid && (
          <defs>
            <pattern id="acad-grid-shaft" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#253240" strokeWidth={0.5} />
            </pattern>
          </defs>
        )}
        {showGrid && (
          <rect
            x={-padX}
            y={-maxD / 2 - padY}
            width={totalLength + padX * 2}
            height={maxD + padY * 2}
            fill="url(#acad-grid-shaft)"
          />
        )}

        <line
          x1={-15}
          y1={0}
          x2={totalLength + 15}
          y2={0}
          stroke="#38BDF8"
          strokeWidth={1}
          strokeDasharray="10 3 2 3"
        />

        <polygon points={poly} fill="rgba(34,229,56,0.05)" stroke="#22E538" strokeWidth={1.6} />
        <line x1={x1} y1={-r1} x2={x1} y2={r1} stroke="#22E538" strokeWidth={1.4} />
        <line x1={x2} y1={-r2} x2={x2} y2={r2} stroke="#22E538" strokeWidth={1.4} />
        <rect
          x={x3 - keywayLength - 6}
          y={-r3 * 0.22}
          width={Math.max(10, keywayLength)}
          height={r3 * 0.44}
          rx={2}
          fill="#161D24"
          stroke="#22E538"
          strokeWidth={1.2}
        />

        {shaftParams.includeDimensions && (
          <g>
            <DimArrowH x1={x0} x2={x1} y={maxD / 2 + 22} extY1={r1} extY2={r2} label={`L1=${l1}`} fontSize={8.5} />
            <DimArrowH x1={x1} x2={x2} y={maxD / 2 + 22} extY1={r2} extY2={r2} label={`L2=${l2}`} fontSize={8.5} />
            <DimArrowH x1={x2} x2={x3} y={maxD / 2 + 22} extY1={r3} extY2={r3} label={`L3=${l3}`} fontSize={8.5} />
            <DimArrowH
              x1={x0}
              x2={x3}
              y={maxD / 2 + 46}
              extY1={r1}
              extY2={r3}
              label={`Total = ${totalLength} mm`}
              fontSize={9.5}
            />
            <DimArrowV y1={-r2} y2={r2} x={x1 + l2 / 2} extX1={x1} extX2={x2} label={`Ø${d2}`} fontSize={8.5} />
          </g>
        )}
      </svg>
    );
  };

  const renderBracketSvg = () => {
    const { baseLength, verticalHeight, width, thickness, holeDiameter, holeCountPerLeg, gussetSize } =
      bracketParams;
    const gapBetweenViews = 36;
    const totalH = verticalHeight + gapBetweenViews + width;
    const pad = 45;
    const planTop = verticalHeight + gapBetweenViews;

    const frontPts = [
      `0,0`,
      `${thickness},0`,
      `${thickness},${verticalHeight - thickness}`,
      `${baseLength},${verticalHeight - thickness}`,
      `${baseLength},${verticalHeight}`,
      `0,${verticalHeight}`,
    ].join(' ');

    const hx = thickness + (baseLength - thickness) * 0.55;
    const stepY = width / (holeCountPerLeg + 1);

    return (
      <svg
        viewBox={`${-pad} ${-pad} ${baseLength + pad * 2} ${totalH + pad * 2}`}
        className="w-full h-full select-none"
        data-testid="cad-svg-viewport"
      >
        {showGrid && (
          <defs>
            <pattern id="acad-grid-bracket" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#253240" strokeWidth={0.5} />
            </pattern>
          </defs>
        )}
        {showGrid && (
          <rect
            x={-pad}
            y={-pad}
            width={baseLength + pad * 2}
            height={totalH + pad * 2}
            fill="url(#acad-grid-bracket)"
          />
        )}

        {/* Front Elevation */}
        <polygon points={frontPts} fill="rgba(34,229,56,0.05)" stroke="#22E538" strokeWidth={1.6} />
        {gussetSize > 0 && (
          <line
            x1={thickness}
            y1={verticalHeight - thickness - gussetSize}
            x2={thickness + gussetSize}
            y2={verticalHeight - thickness}
            stroke="#22E538"
            strokeWidth={1.4}
          />
        )}

        {/* Plan View */}
        <rect
          x={0}
          y={planTop}
          width={baseLength}
          height={width}
          fill="rgba(34,229,56,0.04)"
          stroke="#22E538"
          strokeWidth={1.5}
        />
        <rect x={0} y={planTop} width={thickness} height={width} fill="none" stroke="#22E538" strokeWidth={1.3} />
        {Array.from({ length: holeCountPerLeg }, (_, i) => (
          <circle
            key={i}
            cx={hx}
            cy={planTop + (i + 1) * stepY}
            r={holeDiameter / 2}
            fill="#161D24"
            stroke="#22E538"
            strokeWidth={1.3}
          />
        ))}

        {bracketParams.includeDimensions && (
          <g>
            <DimArrowH
              x1={0}
              x2={baseLength}
              y={verticalHeight + 20}
              extY1={verticalHeight}
              extY2={verticalHeight}
              label={`Base ${baseLength} mm`}
              fontSize={8.5}
            />
            <DimArrowV
              y1={0}
              y2={verticalHeight}
              x={-22}
              extX1={0}
              extX2={0}
              label={`H ${verticalHeight}`}
              fontSize={8.5}
            />
            <DimArrowV
              y1={planTop}
              y2={planTop + width}
              x={-22}
              extX1={0}
              extX2={0}
              label={`W ${width}`}
              fontSize={8.5}
            />
          </g>
        )}
      </svg>
    );
  };

  const renderRackingSvg = (params: RackingSystemParams) => {
    const layout = computeRackLayout(params);
    const totalW = layout.totalLength;
    const totalH = layout.totalDepthY;
    const maxSpan = Math.max(totalW, totalH);
    const dimScale = Math.min(115, Math.max(36, Math.round(totalW / 54)));
    const overviewScale = Math.max(dimScale, Math.round(maxSpan / 48));
    const totalArrayX = -Math.max(500, 320 + overviewScale * 1.5);
    const totalDimY = Math.max(565, 410 + overviewScale * 1.45);
    const padLeft = params.aisleRows > 1 ? Math.max(820, Math.abs(totalArrayX) + overviewScale * 2.2) : 620;
    const padRight = Math.max(320, Math.round(overviewScale * 2.2));
    const padTop = Math.max(260, Math.round(overviewScale * 2.4));
    const padBottom = Math.max(740, totalDimY + Math.round(overviewScale * 1.8));

    const vbX = -padLeft;
    const vbY = -(totalH + padTop);
    const vbW = totalW + padLeft + padRight;
    const vbH = totalH + padTop + padBottom;
    const toSvgY = (cadY: number) => -cadY;
    const strokeW = Math.max(3, Math.min(26, maxSpan / 680));
    const gridStep = maxSpan > 15000 ? 1000 : 250;

    const drawFootplate = (px: number, pyCad: number, mpu: number, key: string) => {
      const ySvg = toSvgY(pyCad + mpu);
      const plateW = mpu + 44;
      const plateH = mpu + 35;
      const plateX = px - 22;
      const plateYSvg = toSvgY(pyCad + mpu + 17.5);
      const boltX = px + mpu + 8;
      const cyMid = toSvgY(pyCad + mpu / 2);
      return (
        <g key={key}>
          {/* Inner upright post */}
          <rect
            x={px}
            y={ySvg}
            width={mpu}
            height={mpu}
            fill="rgba(34, 211, 238, 0.08)"
            stroke="#22D3EE"
            strokeWidth={strokeW}
          />
          {/* Outer cyan baseplate */}
          <rect
            x={plateX}
            y={plateYSvg}
            width={plateW}
            height={plateH}
            fill="none"
            stroke="#22D3EE"
            strokeWidth={strokeW * 0.85}
          />
          {/* 3 vertical Red anchor bolt details */}
          {[-mpu * 0.34, 0, mpu * 0.34].map((dy, i) => (
            <circle
              key={i}
              cx={boltX}
              cy={cyMid + dy}
              r={Math.max(5, strokeW * 1.15)}
              fill="#EF4444"
            />
          ))}
        </g>
      );
    };

    return (
      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="w-full h-full select-none"
        data-testid="cad-svg-viewport"
      >
        {showGrid && (
          <defs>
            <pattern id="acad-grid-rack" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
              <path
                d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
                fill="none"
                stroke="#253240"
                strokeWidth={Math.max(1.5, maxSpan / 2400)}
              />
            </pattern>
          </defs>
        )}
        {showGrid && <rect x={vbX} y={vbY} width={vbW} height={vbH} fill="url(#acad-grid-rack)" />}

        {/* System Title inside ModelSpace */}
        <text
          x={0}
          y={toSvgY(totalH + Math.max(95, overviewScale * 0.85))}
          fill="#E2E8F0"
          fontSize={overviewScale * 1.02}
          fontFamily="JetBrains Mono, monospace"
          fontWeight={600}
        >
          {params.systemType} System · MPU {params.mpuSize} mm · Beam Rack 50 mm (Orange) · D1={params.d1} / D2={params.d2}
        </text>

        {/* Horizontal dashed centerline per aisle row */}
        {Array.from({ length: params.aisleRows }, (_, r) => {
          const cy = r * layout.rowPitchY + (layout.rowPitchY + params.mpuSize) / 2;
          return (
            <line
              key={`cl-${r}`}
              x1={-120}
              y1={toSvgY(cy)}
              x2={totalW + 120}
              y2={toSvgY(cy)}
              stroke="#94A3B8"
              strokeWidth={strokeW * 0.65}
              strokeDasharray="65 35"
            />
          );
        })}

        {/* Cyan Upright Frames & Footplates + Red Anchor Bolts (Shared middle frame merged into 1) */}
        {layout.frames.map((f, idx) => (
          <g key={`frame-${idx}`}>
            <rect
              x={f.x}
              y={toSvgY(f.y + f.mpu)}
              width={f.width}
              height={f.mpu}
              fill="rgba(34, 211, 238, 0.06)"
              stroke="#22D3EE"
              strokeWidth={strokeW}
            />
            {drawFootplate(f.x, f.y, f.mpu, `fl-${idx}`)}
            {drawFootplate(f.x + f.width - f.mpu, f.y, f.mpu, `fr-${idx}`)}
          </g>
        ))}

        {/* Single Upright Rack Posts on shared rails (when interior span isn't covered by Other Frame) */}
        {layout.singleUprights.map((u, idx) => (
          <g key={`single-${idx}`}>
            {drawFootplate(u.x, u.y, u.mpu, `s-${idx}`)}
          </g>
        ))}

        {/* Orange Beam Racking 50 mm (ACI 30) */}
        {layout.beams.map((b, idx) => (
          <rect
            key={`beam-${idx}`}
            x={b.x}
            y={toSvgY(b.y + b.height)}
            width={b.width}
            height={b.height}
            fill="rgba(249, 115, 22, 0.22)"
            stroke="#F97316"
            strokeWidth={strokeW}
          />
        ))}

        {/* Green Pallets laid out by Pallet & Rack Array rules (D1 >= 200, D2 >= 50) */}
        {layout.pallets.map((pal) => (
          <rect
            key={pal.id}
            x={pal.x}
            y={toSvgY(pal.y + pal.height)}
            width={pal.width}
            height={pal.height}
            fill="rgba(34, 229, 56, 0.04)"
            stroke="#22E538"
            strokeWidth={strokeW}
          />
        ))}

        {/* Rack & Pallet Dimensions */}
        {params.includeDimensions && (
          <g>
            {/* Segment widths: First Frame / Spacer / Other Frame / Single Upright */}
            {layout.segments.map((seg) => (
              <DimArrowH
                key={`rdim-${seg.index}`}
                x1={seg.xStart}
                x2={seg.xStart + seg.width}
                y={190}
                extY1={0}
                extY2={0}
                label={
                  seg.kind === 'first-frame'
                    ? `First Frame (${seg.width})`
                    : seg.kind === 'other-frame'
                    ? `Other Frame (${seg.width})`
                    : seg.hasSingleUprightAfter
                    ? `Spacer+Single (${seg.width})`
                    : `Spacer (${seg.width})`
                }
                fontSize={dimScale * 0.72}
              />
            ))}

            {/* D1 & D2 Pallet Gap rules directly underneath */}
            {layout.palletGaps.map((gap, gIdx) => {
              const bad =
                (gap.type === 'D1' && gap.value < 200) || (gap.type === 'D2' && gap.value < 50);
              const palletBottomY = toSvgY(
                params.mpuSize + (layout.rowPitchY - params.mpuSize - params.lengthPallet) / 2
              );
              return (
                <DimArrowH
                  key={`pgap-${gIdx}`}
                  x1={gap.xStart}
                  x2={gap.xEnd}
                  y={365}
                  extY1={palletBottomY}
                  extY2={palletBottomY}
                  label={`${gap.type}:${gap.value}`}
                  color={bad ? '#F59E0B' : '#94A3B8'}
                  fontSize={dimScale * 0.68}
                />
              );
            })}

            <DimArrowH
              x1={0}
              x2={totalW}
              y={totalDimY}
              extY1={0}
              extY2={0}
              label={`Total Dimensi ${params.systemType} = ${totalW} mm (${layout.segments.length ? params.palletDeepCount : 0} Pallet · Beam 50)`}
              fontSize={overviewScale * 0.8}
            />

            {/* Span Beam vertical INNER dimension (top edge of bottom rail to bottom edge of shared middle rail) */}
            <DimArrowV
              y1={toSvgY(params.mpuSize)}
              y2={toSvgY(layout.rowPitchY)}
              x={-210}
              extX1={0}
              extX2={0}
              label={`span beam INNER (${layout.rowPitchY - params.mpuSize})`}
              fontSize={dimScale * 0.82}
              labelSide="left"
            />

            {/* MPU upright dimension */}
            <DimArrowV
              y1={0}
              y2={toSvgY(params.mpuSize)}
              x={-210}
              extX1={0}
              extX2={0}
              label={`MPU ${params.mpuSize}`}
              fontSize={dimScale * 0.72}
              labelSide="left"
            />

            {/* Upright-to-Pallet vertical clearance dimensions (min 75 mm top & bottom) */}
            {(() => {
              const innerSpan = layout.rowPitchY - params.mpuSize;
              const sideClearance = (innerSpan - params.lengthPallet) / 2;
              const palBottomY = params.mpuSize + sideClearance;
              const palTopY = palBottomY + params.lengthPallet;
              const clearanceX = (layout.pallets[0]?.x ?? 50) + 190;
              const extLeftX = clearanceX - 80;
              const clearanceLabel = `${Math.round(sideClearance)}`;
              const clearanceColor = sideClearance < 75 ? '#F59E0B' : '#CBD5E1';
              return (
                <>
                  <DimArrowV
                    y1={toSvgY(params.mpuSize)}
                    y2={toSvgY(palBottomY)}
                    x={clearanceX}
                    extX1={extLeftX}
                    extX2={extLeftX}
                    label={clearanceLabel}
                    color={clearanceColor}
                    fontSize={dimScale * 0.56}
                    labelSide="right"
                    tightLabelSide="below"
                    tightLabelPad={params.mpuSize * 0.9}
                  />
                  <DimArrowV
                    y1={toSvgY(palTopY)}
                    y2={toSvgY(layout.rowPitchY)}
                    x={clearanceX}
                    extX1={extLeftX}
                    extX2={extLeftX}
                    label={clearanceLabel}
                    color={clearanceColor}
                    fontSize={dimScale * 0.56}
                    labelSide="right"
                    tightLabelSide="above"
                    tightLabelPad={params.mpuSize * 0.9}
                  />
                </>
              );
            })()}

            {params.aisleRows > 1 && (
              <DimArrowV
                y1={0}
                y2={toSvgY(layout.totalDepthY)}
                x={totalArrayX}
                extX1={0}
                extX2={0}
                label={`Total Array Rack = ${layout.totalDepthY} mm (${params.aisleRows} Baris)`}
                fontSize={overviewScale * 0.78}
                labelSide="left"
              />
            )}
          </g>
        )}
      </svg>
    );
  };

  const renderRackingSectionSvg = (params: RackingSystemParams) => {
    const layout = computeRackLayout(params);
    const sec = layout.section;
    const bracing = sec.bracing;
    const mpu = params.mpuSize || 80;
    const innerBay = Math.max(params.lengthPallet + 150, params.spanBeam);
    const frontBayCount = Math.min(params.aisleRows, 3);
    const frontBayGroupW = frontBayCount * innerBay + (frontBayCount + 1) * mpu;
    const firstSideTrussW = Math.min(params.firstFrameDepth, 1500);
    const otherSideTrussW = Math.min(params.otherFrameDepth, 1500);

    // Coordinate layout across sheet (floor datum cadY = 0) with collision-free spacing
    const isoOriginX = 150;
    const frontFirstX = 4350;
    const frontFirstSideX = frontFirstX + frontBayGroupW + 1080;
    const frontOtherX = frontFirstSideX + firstSideTrussW + 2450;
    const frontOtherSideX = frontOtherX + frontBayGroupW + 1080;
    const sideViewX = frontOtherSideX + otherSideTrussW + 3150;

    // For very deep racks (> 14 deep), use condensed break view on Side View like PDF 25Deep
    const isCondensedSide = params.palletDeepCount > 14;
    const sideVisW = isCondensedSide ? 11500 : layout.totalLength;
    const sheetW = sideViewX + sideVisW + 1350;
    const sheetH = Math.max(sec.totalHeight, 4800) + 3600;

    const toSvgY = (cadY: number) => -cadY;
    const vbX = -450;
    const vbY = -(sec.totalHeight + 2100);
    const vbW = sheetW + 900;
    const vbH = sheetH;

    const strokeW = Math.max(8, sheetW / 1450);
    const lblScale = Math.max(170, Math.round(sheetW / 108));
    const dimFont = Math.max(150, Math.round(sheetW / 118));
    const skidH = Math.max(85, Math.round(sec.palletHeight * 0.085));
    const beamThick = 120;

    // Helper: Perforated MPU 80 (80x60x1.5, 50mm pitch punch) column + baseplate
    const renderMpuColumn = (cx: number, keyPrefix: string) => {
      const punchStep = 180;
      const punchCount = Math.max(4, Math.floor((sec.uprightHeight - 180) / punchStep));
      return (
        <g key={keyPrefix}>
          <rect
            x={cx}
            y={toSvgY(sec.uprightHeight)}
            width={mpu}
            height={sec.uprightHeight}
            fill="rgba(34,211,238,0.08)"
            stroke="#22D3EE"
            strokeWidth={strokeW}
          />
          {Array.from({ length: punchCount }, (_, pi) => {
            const py = 120 + pi * punchStep;
            return (
              <circle
                key={`${keyPrefix}-p-${pi}`}
                cx={cx + mpu / 2}
                cy={toSvgY(py)}
                r={Math.max(10, mpu * 0.14)}
                fill="#22D3EE"
                fillOpacity={0.7}
              />
            );
          })}
          <rect
            x={cx - 35}
            y={toSvgY(35)}
            width={mpu + 70}
            height={35}
            fill="none"
            stroke="#22D3EE"
            strokeWidth={strokeW}
          />
        </g>
      );
    };

    // Helper: Horizontal + Diagonal bracing matching L500, L600, 115(fix), VAR spec
    const renderBracedFrame = (
      xFrameLeft: number,
      frameW: number,
      keyPrefix: string,
      opts?: { showBracingDims?: boolean; realDepthLabel?: number; showLeader?: boolean }
    ) => {
      const xInL = xFrameLeft + mpu;
      const xInR = xFrameLeft + frameW - mpu;
      const braceColor = '#E2E8F0';
      const midDiagIdx = Math.max(1, Math.floor(bracing.diagonalSegments.length / 2));
      const sampleL600Seg = bracing.diagonalSegments[midDiagIdx];
      const topBraceSvgY = toSvgY(bracing.topBraceY);

      return (
        <g key={keyPrefix}>
          {renderMpuColumn(xFrameLeft, `${keyPrefix}-cl`)}
          {renderMpuColumn(xFrameLeft + frameW - mpu, `${keyPrefix}-cr`)}

          {/* Horizontal Braces (115 fix bottom + top of diagonal zone + top VAR chord) */}
          {bracing.horizontalYs.map((hy, hi) => (
            <g key={`${keyPrefix}-hb-${hi}`}>
              <line
                x1={xInL}
                y1={toSvgY(hy + 12)}
                x2={xInR}
                y2={toSvgY(hy + 12)}
                stroke={braceColor}
                strokeWidth={strokeW * 0.8}
              />
              <line
                x1={xInL}
                y1={toSvgY(hy - 12)}
                x2={xInR}
                y2={toSvgY(hy - 12)}
                stroke={braceColor}
                strokeWidth={strokeW * 0.8}
              />
              <circle cx={xInL} cy={toSvgY(hy)} r={18} fill={braceColor} />
              <circle cx={xInR} cy={toSvgY(hy)} r={18} fill={braceColor} />
            </g>
          ))}

          {/* Diagonal L500 + L600 Zigzag Bracing */}
          {bracing.diagonalSegments.map((seg, di) => {
            const x1 = seg.dir === 'LtoR' ? xInL : xInR;
            const x2 = seg.dir === 'LtoR' ? xInR : xInL;
            const y1 = toSvgY(seg.y1);
            const y2 = toSvgY(seg.y2);
            return (
              <g key={`${keyPrefix}-db-${di}`}>
                <line
                  x1={x1}
                  y1={y1 - 11}
                  x2={x2}
                  y2={y2 - 11}
                  stroke={braceColor}
                  strokeWidth={strokeW * 0.72}
                />
                <line
                  x1={x1}
                  y1={y1 + 11}
                  x2={x2}
                  y2={y2 + 11}
                  stroke={braceColor}
                  strokeWidth={strokeW * 0.72}
                />
                <circle cx={x2} cy={y2} r={16} fill={braceColor} />
              </g>
            );
          })}

          {opts?.showLeader && (
            <g stroke="#E2E8F0" fill="#E2E8F0" strokeWidth={strokeW * 0.7}>
              <polyline
                points={`${xFrameLeft + frameW * 0.45},${topBraceSvgY} ${xFrameLeft + frameW * 0.45},${topBraceSvgY - 560} ${xFrameLeft + frameW + 80},${topBraceSvgY - 560}`}
                fill="none"
              />
              <line
                x1={xFrameLeft + frameW * 0.45 - 65}
                y1={topBraceSvgY + 65}
                x2={xFrameLeft + frameW * 0.45 + 65}
                y2={topBraceSvgY - 65}
              />
              <text
                x={xFrameLeft + frameW + 120}
                y={topBraceSvgY - 500}
                stroke="none"
                fontSize={dimFont * 0.92}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={600}
              >
                BRACING
              </text>
            </g>
          )}

          {opts?.showBracingDims && params.includeDimensions && (
            <>
              <DimArrowH
                x1={xFrameLeft}
                x2={xFrameLeft + frameW}
                y={420}
                extY1={0}
                extY2={0}
                label={`${opts.realDepthLabel ?? frameW}`}
                fontSize={dimFont * 0.85}
              />
              {/* 115(fix) bottom dim */}
              <DimArrowV
                y1={0}
                y2={toSvgY(bracing.fixBase)}
                x={xFrameLeft + frameW + 260}
                extX1={xFrameLeft + frameW}
                extX2={xFrameLeft + frameW}
                label={`${bracing.fixBase}(fix)`}
                fontSize={dimFont * 0.76}
                labelSide="right"
                tightLabelSide="below"
                tightLabelPad={50}
              />
              {/* L500 first bracing dim */}
              {bracing.diagonalSegments[0] && (
                <DimArrowV
                  y1={toSvgY(bracing.diagonalSegments[0].y1)}
                  y2={toSvgY(bracing.diagonalSegments[0].y2)}
                  x={xFrameLeft + frameW + 260}
                  extX1={xFrameLeft + frameW}
                  extX2={xFrameLeft + frameW}
                  label={bracing.diagonalSegments[0].label}
                  fontSize={dimFont * 0.76}
                  labelSide="right"
                />
              )}
              {/* L600 intermediate bracing dim */}
              {sampleL600Seg && sampleL600Seg.label === '600' && (
                <DimArrowV
                  y1={toSvgY(sampleL600Seg.y1)}
                  y2={toSvgY(sampleL600Seg.y2)}
                  x={xFrameLeft + frameW + 260}
                  extX1={xFrameLeft + frameW}
                  extX2={xFrameLeft + frameW}
                  label="600"
                  fontSize={dimFont * 0.76}
                  labelSide="right"
                />
              )}
              {/* Top VAR bracing dim */}
              {bracing.varTop > 0 && (
                <DimArrowV
                  y1={toSvgY(bracing.topBraceY - bracing.varTop)}
                  y2={toSvgY(bracing.topBraceY)}
                  x={xFrameLeft + frameW + 260}
                  extX1={xFrameLeft + frameW}
                  extX2={xFrameLeft + frameW}
                  label="VAR"
                  fontSize={dimFont * 0.76}
                  labelSide="right"
                />
              )}
            </>
          )}
        </g>
      );
    };

    // Helper: Draw a front-view frame block (either First Frame or Other Frame)
    const renderFrontViewBlock = (
      startX: number,
      sideTrussX: number,
      sideTrussW: number,
      realFrameDepth: number,
      isFirst: boolean
    ) => {
      const bayXs = Array.from({ length: frontBayCount }, (_, b) => startX + mpu + b * (innerBay + mpu));
      const bayW = frontBayGroupW;
      const rightEdgeX = startX + bayW;
      const frameColor = '#22D3EE';
      const beamColor = '#F97316';
      const palColor = '#22E538';

      // Upright columns (frontBayCount + 1 columns)
      const colXs = Array.from({ length: frontBayCount + 1 }, (_, c) => startX + c * (innerBay + mpu));

      return (
        <g>
          {/* Perforated MPU 80 Upright vertical posts */}
          {colXs.map((cx, ci) => renderMpuColumn(cx, `fcol-${ci}`))}

          {/* First Frame extra portal tie-beams at bottom/top */}
          {isFirst &&
            bayXs.map((bx, bi) => (
              <g key={`fportal-${bi}`} stroke={frameColor} strokeWidth={strokeW * 0.85} fill="none">
                <line x1={bx} y1={toSvgY(911)} x2={bx + innerBay} y2={toSvgY(911)} />
                <line x1={bx} y1={toSvgY(1051)} x2={bx + innerBay} y2={toSvgY(1051)} />
                <line x1={bx} y1={toSvgY(sec.uprightHeight - 160)} x2={bx + innerBay} y2={toSvgY(sec.uprightHeight - 160)} />
              </g>
            ))}

          {/* Arrayed HPL Levels (bottom to top) */}
          {sec.levelElevations.map((ey, li) => (
            <g key={`flvl-${li}`}>
              {/* Beam rails across each bay */}
              {bayXs.map((bx, bi) => {
                const px = bx + (innerBay - params.lengthPallet) / 2;
                const boxH = sec.palletHeight - skidH;
                return (
                  <g key={`fbay-${li}-${bi}`}>
                    {/* Orange shuttle beam under pallet */}
                    <rect
                      x={bx}
                      y={toSvgY(ey)}
                      width={innerBay}
                      height={beamThick}
                      fill="rgba(249,115,22,0.28)"
                      stroke={beamColor}
                      strokeWidth={strokeW}
                    />
                    {/* Green pallet load box */}
                    <rect
                      x={px}
                      y={toSvgY(ey + sec.palletHeight)}
                      width={params.lengthPallet}
                      height={boxH}
                      fill="rgba(34,229,56,0.06)"
                      stroke={palColor}
                      strokeWidth={strokeW}
                    />
                    {/* Wooden pallet deck + 3 runner blocks */}
                    <rect
                      x={px}
                      y={toSvgY(ey + skidH)}
                      width={params.lengthPallet}
                      height={skidH}
                      fill="rgba(34,229,56,0.12)"
                      stroke={palColor}
                      strokeWidth={strokeW * 0.85}
                    />
                    {[0.05, 0.48, 0.9].map((ratio, ri) => (
                      <rect
                        key={ri}
                        x={px + params.lengthPallet * ratio}
                        y={toSvgY(ey + skidH * 0.65)}
                        width={params.lengthPallet * 0.06}
                        height={skidH * 0.65}
                        fill="none"
                        stroke={palColor}
                        strokeWidth={strokeW * 0.6}
                      />
                    ))}
                    <text
                      x={px + params.lengthPallet / 2}
                      y={toSvgY(ey + sec.palletHeight * 0.62)}
                      textAnchor="middle"
                      fill="#E2E8F0"
                      fontSize={dimFont * 0.85}
                      fontFamily="JetBrains Mono, monospace"
                      fontWeight={600}
                    >
                      {li + 1}
                    </text>
                    <text
                      x={px + params.lengthPallet / 2}
                      y={toSvgY(ey + sec.palletHeight * 0.36)}
                      textAnchor="middle"
                      fill="#22E538"
                      fontSize={dimFont * 0.82}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {sec.palletLoadKg}Kg
                    </text>
                  </g>
                );
              })}

              {/* Elevation callout on right of bay (cleanly clear of side truss) */}
              <line
                x1={rightEdgeX}
                y1={toSvgY(ey)}
                x2={rightEdgeX + 160}
                y2={toSvgY(ey)}
                stroke="#94A3B8"
                strokeWidth={strokeW * 0.6}
              />
              <text
                x={rightEdgeX + 200}
                y={toSvgY(ey) + dimFont * 0.32}
                fill="#E2E8F0"
                fontSize={dimFont * 0.85}
                fontFamily="JetBrains Mono, monospace"
              >
                {ey}
              </text>
            </g>
          ))}

          {/* Upright side-truss profile beside front view (115(fix), L500, L600, VAR Horizontal+Diagonal) */}
          {renderBracedFrame(sideTrussX, sideTrussW, `fside-${isFirst ? 'first' : 'other'}`, {
            showBracingDims: true,
            realDepthLabel: realFrameDepth,
            showLeader: !isFirst,
          })}

          {/* Left vertical dims + bottom bay dims */}
          {params.includeDimensions && (
            <>
              <DimArrowV
                y1={0}
                y2={toSvgY(sec.uprightHeight)}
                x={startX - 580}
                extX1={startX}
                extX2={startX}
                label={`${sec.uprightHeight}`}
                fontSize={dimFont * 0.9}
                labelSide="left"
              />
              <DimArrowV
                y1={0}
                y2={toSvgY(sec.totalHeight)}
                x={startX - 960}
                extX1={startX}
                extX2={bayXs[0] + (innerBay - params.lengthPallet) / 2}
                label={`${sec.totalHeight}`}
                fontSize={dimFont * 0.9}
                labelSide="left"
              />
              {sec.levelCount > 1 && (
                <DimArrowV
                  y1={toSvgY(sec.levelElevations[0])}
                  y2={toSvgY(sec.levelElevations[1])}
                  x={startX - 240}
                  extX1={startX}
                  extX2={startX}
                  label={`${sec.levelPitchY}`}
                  color="#94A3B8"
                  fontSize={dimFont * 0.76}
                  labelSide="left"
                />
              )}
              {bayXs.map((bx, bi) => (
                <DimArrowH
                  key={`bdim-${bi}`}
                  x1={bx}
                  x2={bx + innerBay}
                  y={420}
                  extY1={0}
                  extY2={0}
                  label={`${innerBay}`}
                  fontSize={dimFont * 0.85}
                />
              ))}
              <DimArrowH
                x1={bayXs[0] + (innerBay - params.lengthPallet) / 2}
                x2={bayXs[0] + (innerBay + params.lengthPallet) / 2}
                y={-(sec.totalHeight + 280)}
                extY1={toSvgY(sec.totalHeight)}
                extY2={toSvgY(sec.totalHeight)}
                label={`${params.lengthPallet}`}
                fontSize={dimFont * 0.82}
              />
            </>
          )}

          {/* Titles */}
          <text
            x={startX}
            y={1040}
            fill="#F8FAFC"
            fontSize={lblScale * 1.02}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={700}
            textDecoration="underline"
          >
            {isFirst ? 'FRONT VIEW - FIRST FRAME' : 'FRONT VIEW - OTHER FRAME'}
          </text>
          <text
            x={startX}
            y={1310}
            fill="#94A3B8"
            fontSize={lblScale * 0.86}
            fontFamily="JetBrains Mono, monospace"
          >
            {sec.levelCount} HPL{params.aisleRows > 3 ? ` (Menampilkan ${frontBayCount} dr ${params.aisleRows} Bay)` : ''}
          </text>
        </g>
      );
    };

    // Helper: Side View (either full 1:1 segments or condensed left+break+right when > 14 deep)
    const renderSideView = () => {
      const colsToRender = isCondensedSide
        ? [
            ...Array.from({ length: 6 }, (_, idx) => ({
              realIdx: idx,
              x: sideViewX + 50 + idx * (params.depthPallet + (idx === 0 ? params.d1 : params.d2) * 0.9),
            })),
            ...Array.from({ length: 4 }, (_, k) => {
              const realIdx = params.palletDeepCount - 4 + k;
              return {
                realIdx,
                x: sideViewX + sideVisW - 50 - (4 - k) * (params.depthPallet + params.d2 * 0.9) - (k < 3 ? 0 : params.d1),
              };
            }),
          ]
        : (() => {
            const firstPalX = layout.pallets[0]?.x ?? 50;
            return Array.from({ length: params.palletDeepCount }, (_, idx) => {
              const colPal = layout.pallets.find((p) => p.row === 0 && p.col === idx);
              return {
                realIdx: idx,
                x: sideViewX + (colPal ? colPal.x : firstPalX + idx * (params.depthPallet + params.d2)),
              };
            });
          })();

      const sideSegments = isCondensedSide
        ? [
            { xStart: 0, width: Math.min(params.firstFrameDepth, 1500), kind: 'first-frame' as const, label: `${params.firstFrameDepth}` },
            { xStart: 2500, width: Math.min(params.otherFrameDepth, 1400), kind: 'other-frame' as const, label: `${params.otherFrameDepth}` },
            { xStart: 4800, width: Math.min(params.otherFrameDepth, 1400), kind: 'other-frame' as const, label: `${params.otherFrameDepth}` },
            { xStart: sideVisW - Math.min(params.firstFrameDepth, 1500), width: Math.min(params.firstFrameDepth, 1500), kind: (params.systemType === 'FIFO' ? 'first-frame' : 'other-frame') as 'first-frame' | 'other-frame', label: `${params.systemType === 'FIFO' ? params.firstFrameDepth : params.otherFrameDepth}` },
          ]
        : layout.segments;

      return (
        <g>
          {/* Perforated MPU 80 columns + Horizontal & Diagonal L500/L600/VAR bracing */}
          {sideSegments.map((seg, si) => {
            if (seg.kind === 'spacer') {
              return seg.hasSingleUprightAfter
                ? renderMpuColumn(sideViewX + seg.xStart + seg.width - mpu / 2, `ssingle-${si}`)
                : null;
            }
            return renderBracedFrame(sideViewX + seg.xStart, seg.width, `sframe-${si}`);
          })}

          {/* Continuous Orange Shuttle Rails + Green Pallet Loads per HPL Level */}
          {sec.levelElevations.map((ey, li) => (
            <g key={`slvl-${li}`}>
              {/* Horizontal Beam Rail */}
              <rect
                x={sideViewX}
                y={toSvgY(ey)}
                width={sideVisW}
                height={beamThick}
                fill="rgba(249,115,22,0.28)"
                stroke="#F97316"
                strokeWidth={strokeW}
              />

              {/* Pallets along bay depth */}
              {colsToRender.map((col, ci) => {
                const boxH = sec.palletHeight - skidH;
                return (
                  <g key={`spal-${li}-${ci}`}>
                    <rect
                      x={col.x}
                      y={toSvgY(ey + sec.palletHeight)}
                      width={params.depthPallet}
                      height={boxH}
                      fill="rgba(34,229,56,0.05)"
                      stroke="#22E538"
                      strokeWidth={strokeW}
                    />
                    <rect
                      x={col.x}
                      y={toSvgY(ey + skidH)}
                      width={params.depthPallet}
                      height={skidH}
                      fill="rgba(34,229,56,0.12)"
                      stroke="#22E538"
                      strokeWidth={strokeW * 0.85}
                    />
                    <text
                      x={col.x + params.depthPallet / 2}
                      y={toSvgY(ey + sec.palletHeight * 0.46)}
                      textAnchor="middle"
                      fill="#E2E8F0"
                      fontSize={dimFont * 0.72}
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {sec.palletLoadKg}Kg
                    </text>
                    {/* Pallet deep number on top row */}
                    {li === sec.levelCount - 1 && (
                      <text
                        x={col.x + params.depthPallet / 2}
                        y={toSvgY(ey + sec.palletHeight * 0.8)}
                        textAnchor="middle"
                        fill="#22E538"
                        fontSize={dimFont * 0.82}
                        fontFamily="JetBrains Mono, monospace"
                        fontWeight={700}
                      >
                        {col.realIdx + 1}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* IN / OUT Indicators */}
              <text
                x={sideViewX - 180}
                y={toSvgY(ey + sec.palletHeight * 0.5)}
                textAnchor="end"
                fill="#38BDF8"
                fontSize={dimFont * 0.72}
                fontFamily="JetBrains Mono, monospace"
                fontWeight={600}
              >
                {params.systemType === 'FIFO' ? 'IN →' : 'IN/OUT ↔'}
              </text>
              {params.systemType === 'FIFO' && (
                <text
                  x={sideViewX + sideVisW + 180}
                  y={toSvgY(ey + sec.palletHeight * 0.5)}
                  textAnchor="start"
                  fill="#F97316"
                  fontSize={dimFont * 0.72}
                  fontFamily="JetBrains Mono, monospace"
                  fontWeight={600}
                >
                  → OUT
                </text>
              )}
            </g>
          ))}

          {/* Break symbol when condensed > 14 deep */}
          {isCondensedSide && (
            <g stroke="#94A3B8" strokeWidth={strokeW * 1.1} fill="#161D24">
              <rect
                x={sideViewX + sideVisW * 0.54}
                y={toSvgY(sec.totalHeight + 250)}
                width={380}
                height={sec.totalHeight + 500}
                stroke="none"
                fill="#161D24"
              />
              <line
                x1={sideViewX + sideVisW * 0.54}
                y1={toSvgY(sec.totalHeight + 200)}
                x2={sideViewX + sideVisW * 0.54}
                y2={200}
                strokeDasharray="160 90"
              />
              <line
                x1={sideViewX + sideVisW * 0.54 + 380}
                y1={toSvgY(sec.totalHeight + 200)}
                x2={sideViewX + sideVisW * 0.54 + 380}
                y2={200}
                strokeDasharray="160 90"
              />
            </g>
          )}

          {/* Side View Dimensions */}
          {params.includeDimensions && (
            <>
              <DimArrowV
                y1={0}
                y2={toSvgY(sec.uprightHeight)}
                x={sideViewX - 960}
                extX1={sideViewX}
                extX2={sideViewX}
                label={`${sec.uprightHeight}`}
                fontSize={dimFont * 0.9}
                labelSide="left"
              />
              <DimArrowV
                y1={0}
                y2={toSvgY(sec.totalHeight)}
                x={sideViewX - 1340}
                extX1={sideViewX}
                extX2={sideViewX}
                label={`${sec.totalHeight}`}
                fontSize={dimFont * 0.9}
                labelSide="left"
              />
              <DimArrowH
                x1={sideViewX}
                x2={sideViewX + sideVisW}
                y={640}
                extY1={0}
                extY2={0}
                label={`Total = ${layout.totalLength} mm (${params.palletDeepCount} Deep)`}
                fontSize={dimFont * 0.92}
              />
              {!isCondensedSide &&
                layout.segments.map((seg, si) => (
                  <DimArrowH
                    key={`sdim-${si}`}
                    x1={sideViewX + seg.xStart}
                    x2={sideViewX + seg.xStart + seg.width}
                    y={320}
                    extY1={0}
                    extY2={0}
                    label={`${seg.width}`}
                    fontSize={dimFont * 0.78}
                  />
                ))}
              {colsToRender.length >= 2 && (
                <>
                  <DimArrowH
                    x1={colsToRender[0].x}
                    x2={colsToRender[0].x + params.depthPallet}
                    y={-(sec.totalHeight + 280)}
                    extY1={toSvgY(sec.totalHeight)}
                    extY2={toSvgY(sec.totalHeight)}
                    label={`${params.depthPallet}`}
                    fontSize={dimFont * 0.78}
                  />
                  <DimArrowH
                    x1={colsToRender[0].x + params.depthPallet}
                    x2={colsToRender[1].x}
                    y={-(sec.totalHeight + 280)}
                    extY1={toSvgY(sec.totalHeight)}
                    extY2={toSvgY(sec.totalHeight)}
                    label={`D1:${params.d1}`}
                    fontSize={dimFont * 0.74}
                    color="#94A3B8"
                  />
                </>
              )}
            </>
          )}

          {/* Side View Title */}
          <text
            x={sideViewX}
            y={1040}
            fill="#F8FAFC"
            fontSize={lblScale * 1.02}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={700}
            textDecoration="underline"
          >
            SIDE VIEW - {params.systemType}
          </text>
          <text
            x={sideViewX}
            y={1310}
            fill="#94A3B8"
            fontSize={lblScale * 0.86}
            fontFamily="JetBrains Mono, monospace"
          >
            {sec.levelCount} HPL ({params.palletDeepCount} Deep · Pitch Level {sec.levelPitchY} mm)
          </text>
        </g>
      );
    };

    // Isometric Pallet Size & Load Block (matches image_85909a01.png)
    const renderIsoPalletLoad = () => {
      const s = 1.05;
      const dx = params.depthPallet * 0.86 * s;
      const dyX = params.depthPallet * 0.45 * s;
      const lx = params.lengthPallet * 0.86 * s;
      const dyL = params.lengthPallet * 0.45 * s;
      const h = sec.palletHeight * 1.15 * s;

      // Origin corner at front-bottom vertex (SVG Y downward -> higher CAD Y means lower SVG Y)
      const fx = isoOriginX + dx + 120;
      const fy = toSvgY(750);
      const lxPt = { x: fx - dx, y: fy - dyX };
      const rxPt = { x: fx + lx, y: fy - dyL };
      const bxPt = { x: fx - dx + lx, y: fy - dyX - dyL };

      const fTop = { x: fx, y: fy - h };
      const lTop = { x: lxPt.x, y: lxPt.y - h };
      const rTop = { x: rxPt.x, y: rxPt.y - h };
      const bTop = { x: bxPt.x, y: bxPt.y - h };
      const palletDeckH = Math.max(120, h * 0.11);

      return (
        <g>
          <text
            x={isoOriginX}
            y={bTop.y - 380}
            fill="#F8FAFC"
            fontSize={lblScale * 1.08}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={600}
          >
            Pallet Size &amp; load.
          </text>

          {/* Main 3D Box faces */}
          <polygon
            points={`${fx},${fy} ${lxPt.x},${lxPt.y} ${lTop.x},${lTop.y} ${fTop.x},${fTop.y}`}
            fill="rgba(34,229,56,0.05)"
            stroke="#E2E8F0"
            strokeWidth={strokeW}
          />
          <polygon
            points={`${fx},${fy} ${rxPt.x},${rxPt.y} ${rTop.x},${rTop.y} ${fTop.x},${fTop.y}`}
            fill="rgba(34,229,56,0.08)"
            stroke="#E2E8F0"
            strokeWidth={strokeW}
          />
          <polygon
            points={`${fTop.x},${fTop.y} ${lTop.x},${lTop.y} ${bTop.x},${bTop.y} ${rTop.x},${rTop.y}`}
            fill="rgba(226,232,240,0.05)"
            stroke="#E2E8F0"
            strokeWidth={strokeW}
          />

          {/* Pallet deck base band */}
          <line x1={lxPt.x} y1={lxPt.y - palletDeckH} x2={fx} y2={fy - palletDeckH} stroke="#22E538" strokeWidth={strokeW} />
          <line x1={fx} y1={fy - palletDeckH} x2={rxPt.x} y2={rxPt.y - palletDeckH} stroke="#22E538" strokeWidth={strokeW} />

          {/* 1000Kg skewed text on front-left face */}
          <text
            x={(fx + lxPt.x) / 2}
            y={(fy + lxPt.y) / 2 - h * 0.42}
            textAnchor="middle"
            transform={`rotate(27 ${(fx + lxPt.x) / 2} ${(fy + lxPt.y) / 2 - h * 0.42})`}
            fill="#F8FAFC"
            fontSize={lblScale * 1.15}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={600}
          >
            {sec.palletLoadKg}Kg
          </text>

          {/* Depth Pallet Dim (left slope) */}
          <line x1={lxPt.x - 210} y1={lxPt.y + 115} x2={fx - 210} y2={fy + 115} stroke="#CBD5E1" strokeWidth={strokeW * 0.75} />
          <line x1={lxPt.x} y1={lxPt.y} x2={lxPt.x - 250} y2={lxPt.y + 135} stroke="#94A3B8" strokeWidth={strokeW * 0.6} />
          <line x1={fx} y1={fy} x2={fx - 250} y2={fy + 135} stroke="#94A3B8" strokeWidth={strokeW * 0.6} />
          <text
            x={(lxPt.x + fx) / 2 - 260}
            y={(lxPt.y + fy) / 2 + 280}
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize={dimFont * 0.9}
            fontFamily="JetBrains Mono, monospace"
          >
            {params.depthPallet}
          </text>

          {/* Length Pallet Dim (right slope) */}
          <line x1={fx + 210} y1={fy + 115} x2={rxPt.x + 210} y2={rxPt.y + 115} stroke="#CBD5E1" strokeWidth={strokeW * 0.75} />
          <line x1={fx} y1={fy} x2={fx + 250} y2={fy + 135} stroke="#94A3B8" strokeWidth={strokeW * 0.6} />
          <line x1={rxPt.x} y1={rxPt.y} x2={rxPt.x + 250} y2={rxPt.y + 135} stroke="#94A3B8" strokeWidth={strokeW * 0.6} />
          <text
            x={(fx + rxPt.x) / 2 + 260}
            y={(fy + rxPt.y) / 2 + 280}
            textAnchor="middle"
            fill="#F8FAFC"
            fontSize={dimFont * 0.9}
            fontFamily="JetBrains Mono, monospace"
          >
            {params.lengthPallet}
          </text>

          {/* FORK indicator arrow */}
          <text
            x={(fx + rxPt.x) / 2 + 430}
            y={(fy + rxPt.y) / 2 + 540}
            textAnchor="middle"
            fill="#38BDF8"
            fontSize={dimFont * 0.88}
            fontFamily="JetBrains Mono, monospace"
            fontWeight={600}
          >
            ↔ FORK
          </text>

          {/* Red-highlighted Pallet Height vertical dimension (matching red circle in image_85909a01.png) */}
          <DimArrowV
            y1={rxPt.y}
            y2={rTop.y}
            x={rxPt.x + 260}
            extX1={rxPt.x}
            extX2={rTop.x}
            label={`${sec.palletHeight}`}
            color="#EF4444"
            fontSize={dimFont * 1.02}
            labelSide="right"
          />
        </g>
      );
    };

    const gridStep = 1000;
    return (
      <svg
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className="w-full h-full select-none"
        data-testid="cad-svg-section-viewport"
      >
        {showGrid && (
          <defs>
            <pattern id="acad-grid-section" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
              <path
                d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`}
                fill="none"
                stroke="#253240"
                strokeWidth={Math.max(3, sheetW / 4200)}
              />
            </pattern>
          </defs>
        )}
        {showGrid && <rect x={vbX} y={vbY} width={vbW} height={vbH} fill="url(#acad-grid-section)" />}

        {/* Top Engineering Header */}
        <text
          x={0}
          y={toSvgY(sec.totalHeight + 1150)}
          fill="#E2E8F0"
          fontSize={lblScale * 1.15}
          fontFamily="JetBrains Mono, monospace"
          fontWeight={600}
        >
          Potongan Detail {params.systemType} · {sec.levelCount} HPL · Tinggi Pallet {sec.palletHeight} mm ({sec.palletLoadKg}Kg) · Upright {sec.uprightHeight} / Total {sec.totalHeight} mm
        </text>

        {/* Ground datum line */}
        <line
          x1={frontFirstX - 300}
          y1={0}
          x2={sideViewX + sideVisW + 300}
          y2={0}
          stroke="#475569"
          strokeWidth={strokeW * 0.75}
        />

        {renderIsoPalletLoad()}
        {renderFrontViewBlock(frontFirstX, frontFirstSideX, firstSideTrussW, params.firstFrameDepth, true)}
        {renderFrontViewBlock(frontOtherX, frontOtherSideX, otherSideTrussW, params.otherFrameDepth, false)}
        {renderSideView()}
      </svg>
    );
  };

  const supportsReference =
    component === 'lifo-rack' || component === 'fifo-rack';

  const activeRackRows =
    component === 'fifo-rack' ? fifoParams.aisleRows : lifoParams.aisleRows;

  return (
    <div
      data-testid="cad-viewport-container"
      className="relative flex flex-col bg-[#161D24] border border-slate-800 rounded-lg overflow-hidden h-[560px] lg:h-[calc(100vh-180px)] lg:min-h-[700px] lg:max-h-[880px]"
    >
      {/* Viewport toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 bg-[#10161C] border-b border-slate-800/90 text-xs text-slate-300">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <span className="font-mono font-medium text-slate-100 whitespace-nowrap truncate">ModelSpace (1:1 mm)</span>
          <span className="hidden sm:inline text-slate-600" aria-hidden="true">·</span>
          <span className="hidden sm:inline font-mono text-slate-400 tabular-nums whitespace-nowrap">
            Zoom {(zoom * 100).toFixed(0)}%
          </span>
          {supportsReference && (
            <div className="inline-flex items-center rounded bg-slate-800 p-0.5 border border-slate-700/80">
              <button
                type="button"
                data-testid="toggle-plan-view"
                onClick={() => {
                  setShowReference(false);
                  setRackViewMode('plan');
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  !showReference && rackViewMode === 'plan'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Denah (Top)
              </button>
              <button
                type="button"
                data-testid="toggle-section-view"
                onClick={() => {
                  setShowReference(false);
                  setRackViewMode('section');
                }}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors whitespace-nowrap ${
                  !showReference && rackViewMode === 'section'
                    ? 'bg-orange-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Potongan Detail
              </button>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {supportsReference && (
            <>
              <a
                href="/assets/aistudio/CAD_Lisp_Otomasi_Upright_atau_MPU_80_2ee64a6b.pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                MPU 80
              </a>
              <a
                href={
                  rackViewMode === 'section'
                    ? '/assets/aistudio/CAD_Lisp_Otomasi_Model_potongan_detail_80920358.pdf'
                    : '/assets/aistudio/CAD_Lisp_Otomasi_Model_172377ff.pdf'
                }
                target="_blank"
                rel="noopener noreferrer"
                className="hidden sm:inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-slate-800 text-slate-200 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0"
              >
                {rackViewMode === 'section' ? 'PDF Potongan' : 'PDF Spec'}
              </a>
            </>
          )}
          {supportsReference && (
            <button
              type="button"
              onClick={() => setShowReference((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                showReference
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              {showReference ? 'CAD Live' : 'Sketsa Asli'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowGrid((g) => !g)}
            aria-label="Toggle CAD Grid"
            className={`p-1.5 rounded transition-colors ${
              showGrid ? 'bg-slate-700 text-white' : 'bg-slate-800/70 text-slate-400 hover:text-white'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
            aria-label="Perkecil viewport"
            className="p-1.5 rounded bg-slate-800/70 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.5, +(z + 0.15).toFixed(2)))}
            aria-label="Perbesar viewport"
            className="p-1.5 rounded bg-slate-800/70 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            aria-label="Reset zoom"
            className="p-1.5 rounded bg-slate-800/70 text-slate-300 hover:bg-slate-700 hover:text-white transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Main Drawing Surface */}
      <div className="relative flex-1 overflow-hidden flex items-center justify-center p-3">
        {showReference && supportsReference ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-2">
            <img
              src={
                rackViewMode === 'section'
                  ? '/assets/aistudio/image_85909a01.png'
                  : activeRackRows > 1
                  ? '/assets/aistudio/image_d0445e69.png'
                  : '/assets/aistudio/image_b40edb0b.png'
              }
              alt="Sketsa referensi AutoCAD Racking System"
              referrerPolicy="no-referrer"
              className="max-h-[640px] w-auto object-contain rounded border border-slate-700"
            />
            <p className="text-xs text-slate-400 text-center">
              {rackViewMode === 'section'
                ? 'Referensi Pallet Size & Load (1000x1200x1500 mm, 1000Kg) + Potongan Front/Side View HPL · MPU 80 (80×60×1.5)'
                : activeRackRows > 1
                ? 'Konsep Array (Upright Frame Tengah Menyatu Jadi 1) · Span Beam Inner · Beam Rack 50mm (Orange) · MPU 80 mm (80×60×1.5)'
                : 'Sketsa LIFO/FIFO · Span Beam Inner · D1>=200, D2>=50 · Beam Rack 50mm (Orange) · MPU 80 mm (80×60×1.5)'}
            </p>
          </div>
        ) : (
          <div
            className="w-full h-full transition-transform duration-150 ease-out"
            style={{ transform: `scale(${zoom})` }}
          >
            {component === 'lifo-rack' &&
              (rackViewMode === 'section'
                ? renderRackingSectionSvg(lifoParams)
                : renderRackingSvg(lifoParams))}
            {component === 'fifo-rack' &&
              (rackViewMode === 'section'
                ? renderRackingSectionSvg(fifoParams)
                : renderRackingSvg(fifoParams))}
            {component === 'flange' && renderFlangeSvg()}
            {component === 'spur-gear' && renderGearSvg()}
            {component === 'stepped-shaft' && renderShaftSvg()}
            {component === 'l-bracket' && renderBracketSvg()}
          </div>
        )}
      </div>
    </div>
  );
}
