export type ComponentId =
  | 'lifo-rack'
  | 'fifo-rack'
  | 'flange'
  | 'spur-gear'
  | 'stepped-shaft'
  | 'l-bracket';

export type ActiveTab = 'workbench' | 'module' | 'install' | 'docs';

export interface PalletArrayParams {
  depthPallet: number; // Width along X axis (mm)
  lengthPallet: number; // Height along Y axis (mm)
  d1: number; // Aisle / primary gap >= 200 mm
  d2: number; // Back-to-back flue gap >= 50 mm
  arrayDimensi: number; // Vertical array pitch distance >= lengthPallet (mm)
  palletCountPerRow: number; // Default 4 matching blueprint [P1]-D1-[P2]-D2-[P3]-D1-[P4]
  arrayRows: number; // Number of vertical rows in AutoCAD array (default 2)
  arrayMode: 'leader' | 'full-row'; // 'leader' matches attached sketch (column 1 arrayed), 'full-row' arrays all columns
  includeDimensions: boolean;
  layerObject: string;
  layerDim: string;
}

export type MpuSize = 80 | 85 | 95 | 115;

export interface RackingSystemParams {
  systemType: 'LIFO' | 'FIFO';
  palletDeepCount: number; // Default 5 for LIFO, 6 for FIFO
  depthPallet: number; // Default 1000 mm (from Pallet & Rack Array rule)
  lengthPallet: number; // Default 1200 mm (from Pallet & Rack Array rule)
  d1: number; // Minimal 200 mm — primary gap (Pallet & Rack Array rule)
  d2: number; // Minimal 50 mm — interior gap (Pallet & Rack Array rule)
  arrayDimensi: number; // Vertical AutoCAD Array pitch >= lengthPallet (default 1450 mm)
  mpuSize: MpuSize; // MPU 11 standard 80 mm (80x60.0x1.5 mm)
  spanBeam: number; // Default 1450 mm
  firstFrameDepth: number; // Default 1300 mm
  otherFrameDepth: number; // Default 1200 mm
  spacerDim: number; // Max spacer span (default 1200 mm)
  aisleRows: number; // Number of racking rows arrayed vertically (default 2, max 50)
  palletHeight: number; // Pallet + load height (mm, default 1500)
  palletLoadKg: number; // Load weight per pallet (Kg, default 1000)
  levelCount: number; // Number of vertical HPL levels (default 4, max 12)
  showBeams: boolean; // Beam Rack 50 mm in Orange
  includeDimensions: boolean;
  includeSectionDetails: boolean; // Generate Front & Side elevation views + Pallet Size & Load
}

export interface FlangeParams {
  outerDiameter: number; // OD (mm)
  boreDiameter: number; // ID (mm)
  pcd: number; // Pitch Circle Diameter (mm)
  boltCount: number; // Number of bolt holes
  boltHoleDiameter: number; // Diameter of each bolt hole (mm)
  thickness: number; // Flange thickness (mm)
  hubDiameter: number; // Raised hub diameter (mm)
  includeDimensions: boolean;
}

export interface SpurGearParams {
  module: number; // Gear module m (mm)
  teeth: number; // Number of teeth Z
  pressureAngle: number; // 20 deg standard
  boreDiameter: number; // Shaft bore (mm)
  keywayWidth: number; // Keyway width (mm)
  keywayDepth: number; // Keyway depth (mm)
  faceWidth: number; // Gear thickness (mm)
  includeDimensions: boolean;
}

export interface SteppedShaftParams {
  totalLength: number; // Total shaft length (mm)
  d1: number; // Left journal diameter (mm)
  l1: number; // Left journal length (mm)
  d2: number; // Center shoulder diameter (mm)
  l2: number; // Center shoulder length (mm)
  d3: number; // Right drive diameter (mm)
  chamfer: number; // End chamfer (mm)
  keywayLength: number; // Keyway on right end (mm)
  includeDimensions: boolean;
}

export interface LBracketParams {
  baseLength: number; // Horizontal leg length (mm)
  verticalHeight: number; // Vertical leg height (mm)
  width: number; // Extrusion depth/width (mm)
  thickness: number; // Plate thickness (mm)
  holeDiameter: number; // Mounting hole diameter (mm)
  holeCountPerLeg: number; // Holes per leg
  gussetSize: number; // Triangle rib size (mm)
  includeDimensions: boolean;
}

export type AnyComponentParams =
  | { component: 'lifo-rack'; params: RackingSystemParams }
  | { component: 'fifo-rack'; params: RackingSystemParams }
  | { component: 'flange'; params: FlangeParams }
  | { component: 'spur-gear'; params: SpurGearParams }
  | { component: 'stepped-shaft'; params: SteppedShaftParams }
  | { component: 'l-bracket'; params: LBracketParams };

export interface ValidationIssue {
  field: string;
  severity: 'error' | 'warning';
  message: string;
}

export interface PalletRect {
  id: string;
  row: number;
  col: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PalletGap {
  type: 'D1' | 'D2';
  xStart: number;
  xEnd: number;
  value: number;
}

export interface PalletLayoutGeometry {
  rects: PalletRect[];
  gaps: PalletGap[];
  totalDimensi: number;
  totalHeight: number;
  totalDimensiArray: number;
  verticalClearance: number;
}

export interface RackBaySegment {
  index: number;
  kind: 'first-frame' | 'other-frame' | 'spacer';
  label: string;
  xStart: number;
  width: number;
  hasSingleUprightAfter: boolean;
}

export interface RackLayoutGeometry {
  segments: RackBaySegment[];
  pallets: { id: string; row: number; col: number; x: number; y: number; width: number; height: number }[];
  palletGaps: PalletGap[];
  frames: {
    x: number;
    y: number;
    railLevel: number;
    width: number;
    mpu: number;
    isFirstFrame: boolean;
    side: 'left-entry' | 'interior' | 'right-exit' | 'right-end';
  }[];
  singleUprights: { x: number; y: number; railLevel: number; mpu: number }[];
  beams: { x: number; y: number; width: number; height: number; isStub?: boolean }[];
  beamWidth: number;
  rowPitchY: number;
  totalPalletSpan: number;
  totalLength: number;
  totalDepthY: number;
  totalDimensiArray: number;
  singleUprightCount: number;
  frameCount: number;
  beamPairCount: number;
  section: {
    palletHeight: number;
    palletLoadKg: number;
    levelCount: number;
    baseElevation: number;
    levelClearance: number;
    levelPitchY: number;
    levelElevations: number[];
    uprightHeight: number;
    totalHeight: number;
    bracing: {
      fixBase: number;
      firstL500: number;
      stepL600: number;
      l600Count: number;
      varTop: number;
      topBraceY: number;
      horizontalYs: number[];
      diagonalSegments: {
        y1: number;
        y2: number;
        dir: 'LtoR' | 'RtoL';
        label: string;
      }[];
    };
  };
}

export interface SavedPreset {
  id: string;
  name: string;
  component: ComponentId;
  createdAt: string;
  data:
    | PalletArrayParams
    | RackingSystemParams
    | FlangeParams
    | SpurGearParams
    | SteppedShaftParams
    | LBracketParams;
}
