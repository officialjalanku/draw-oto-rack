import type {
  FlangeParams,
  LBracketParams,
  PalletArrayParams,
  PalletGap,
  PalletLayoutGeometry,
  PalletRect,
  RackBaySegment,
  RackLayoutGeometry,
  RackingSystemParams,
  SpurGearParams,
  SteppedShaftParams,
  ValidationIssue,
} from '../types/cad';

export const DEFAULT_PALLET_PARAMS: PalletArrayParams = {
  depthPallet: 1000,
  lengthPallet: 1200,
  d1: 200,
  d2: 50,
  arrayDimensi: 1450,
  palletCountPerRow: 4,
  arrayRows: 2,
  arrayMode: 'leader',
  includeDimensions: true,
  layerObject: 'PALLET_OBJ',
  layerDim: 'PALLET_DIM',
};

export const DEFAULT_LIFO_RACK_PARAMS: RackingSystemParams = {
  systemType: 'LIFO',
  palletDeepCount: 5,
  depthPallet: 1000,
  lengthPallet: 1200,
  d1: 200,
  d2: 50,
  arrayDimensi: 1350,
  mpuSize: 80,
  spanBeam: 1350,
  firstFrameDepth: 1300,
  otherFrameDepth: 1200,
  spacerDim: 1200,
  aisleRows: 2,
  palletHeight: 1500,
  palletLoadKg: 1000,
  levelCount: 4,
  showBeams: true,
  includeDimensions: true,
  includeSectionDetails: true,
};

export const DEFAULT_FIFO_RACK_PARAMS: RackingSystemParams = {
  systemType: 'FIFO',
  palletDeepCount: 6,
  depthPallet: 1000,
  lengthPallet: 1200,
  d1: 200,
  d2: 50,
  arrayDimensi: 1350,
  mpuSize: 80,
  spanBeam: 1350,
  firstFrameDepth: 1300,
  otherFrameDepth: 1200,
  spacerDim: 1200,
  aisleRows: 2,
  palletHeight: 1500,
  palletLoadKg: 1000,
  levelCount: 4,
  showBeams: true,
  includeDimensions: true,
  includeSectionDetails: true,
};

export const DEFAULT_FLANGE_PARAMS: FlangeParams = {
  outerDiameter: 220,
  boreDiameter: 60,
  pcd: 170,
  boltCount: 8,
  boltHoleDiameter: 18,
  thickness: 22,
  hubDiameter: 105,
  includeDimensions: true,
};

export const DEFAULT_GEAR_PARAMS: SpurGearParams = {
  module: 4,
  teeth: 24,
  pressureAngle: 20,
  boreDiameter: 28,
  keywayWidth: 8,
  keywayDepth: 3.3,
  faceWidth: 25,
  includeDimensions: true,
};

export const DEFAULT_SHAFT_PARAMS: SteppedShaftParams = {
  totalLength: 260,
  d1: 30,
  l1: 70,
  d2: 45,
  l2: 110,
  d3: 35,
  chamfer: 2,
  keywayLength: 55,
  includeDimensions: true,
};

export const DEFAULT_BRACKET_PARAMS: LBracketParams = {
  baseLength: 140,
  verticalHeight: 120,
  width: 80,
  thickness: 12,
  holeDiameter: 14,
  holeCountPerLeg: 2,
  gussetSize: 55,
  includeDimensions: true,
};

export function validatePalletParams(p: PalletArrayParams): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!Number.isFinite(p.depthPallet) || p.depthPallet < 100) {
    issues.push({
      field: 'depthPallet',
      severity: 'error',
      message: 'Depth Pallet minimal 100 mm.',
    });
  }
  if (!Number.isFinite(p.lengthPallet) || p.lengthPallet < 100) {
    issues.push({
      field: 'lengthPallet',
      severity: 'error',
      message: 'Length Pallet minimal 100 mm.',
    });
  }
  if (!Number.isFinite(p.d1) || p.d1 < 200) {
    issues.push({
      field: 'd1',
      severity: 'error',
      message: 'Jarak D1 minimal 200 mm sesuai standar akses forklift.',
    });
  }
  if (!Number.isFinite(p.d2) || p.d2 < 50) {
    issues.push({
      field: 'd2',
      severity: 'error',
      message: 'Jarak D2 minimal 50 mm untuk celah back-to-back pallet.',
    });
  }
  if (!Number.isFinite(p.arrayDimensi) || p.arrayDimensi < p.lengthPallet) {
    issues.push({
      field: 'arrayDimensi',
      severity: 'error',
      message: `Array Dimensi (${p.arrayDimensi} mm) tidak boleh lebih kecil dari Length Pallet (${p.lengthPallet} mm).`,
    });
  } else if (p.arrayDimensi === p.lengthPallet && p.arrayRows > 1) {
    issues.push({
      field: 'arrayDimensi',
      severity: 'warning',
      message: 'Array Dimensi sama dengan Length Pallet (jarak antar baris = 0 mm).',
    });
  }
  if (p.palletCountPerRow < 1 || p.palletCountPerRow > 12) {
    issues.push({
      field: 'palletCountPerRow',
      severity: 'error',
      message: 'Jumlah pallet per baris harus antara 1 sampai 12.',
    });
  }
  if (p.arrayRows < 1 || p.arrayRows > 10) {
    issues.push({
      field: 'arrayRows',
      severity: 'error',
      message: 'Jumlah baris array harus antara 1 sampai 10.',
    });
  }

  return issues;
}

export function computePalletLayout(p: PalletArrayParams): PalletLayoutGeometry {
  const count = Math.max(1, Math.min(12, Math.round(p.palletCountPerRow || 4)));
  const rows = Math.max(1, Math.min(10, Math.round(p.arrayRows || 1)));
  const depth = Math.max(10, p.depthPallet || 1000);
  const length = Math.max(10, p.lengthPallet || 1200);
  const d1 = Math.max(0, p.d1 ?? 200);
  const d2 = Math.max(0, p.d2 ?? 50);
  const pitchY = Math.max(length, p.arrayDimensi ?? length + 250);

  const rects: PalletRect[] = [];
  const gaps: PalletGap[] = [];
  const colPositions: number[] = [];

  let cursorX = 0;
  for (let c = 0; c < count; c++) {
    colPositions.push(cursorX);
    cursorX += depth;
    if (c < count - 1) {
      // Pattern matches attached blueprint for 4 pallets: [P0] - D1 - [P1] - D2 - [P2] - D1 - [P3]
      const gapType: 'D1' | 'D2' = c % 2 === 0 ? 'D1' : 'D2';
      const gapVal = gapType === 'D1' ? d1 : d2;
      gaps.push({
        type: gapType,
        xStart: cursorX,
        xEnd: cursorX + gapVal,
        value: gapVal,
      });
      cursorX += gapVal;
    }
  }

  const totalDimensi = cursorX;

  // Base row (row 0)
  for (let c = 0; c < count; c++) {
    rects.push({
      id: `R0-C${c}`,
      row: 0,
      col: c,
      x: colPositions[c],
      y: 0,
      width: depth,
      height: length,
    });
  }

  // Arrayed upper rows (row 1 .. rows - 1)
  for (let r = 1; r < rows; r++) {
    const y = r * pitchY;
    const colsToDraw = p.arrayMode === 'leader' ? 1 : count;
    for (let c = 0; c < colsToDraw; c++) {
      rects.push({
        id: `R${r}-C${c}`,
        row: r,
        col: c,
        x: colPositions[c],
        y,
        width: depth,
        height: length,
      });
    }
  }

  const totalHeight = (rows - 1) * pitchY + length;
  const verticalClearance = Math.max(0, pitchY - length);

  return {
    rects,
    gaps,
    totalDimensi,
    totalHeight,
    totalDimensiArray: totalHeight,
    verticalClearance,
  };
}

export function validateFlangeParams(p: FlangeParams): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (p.boreDiameter >= p.hubDiameter) {
    issues.push({
      field: 'boreDiameter',
      severity: 'error',
      message: 'Diameter Bore harus lebih kecil dari Diameter Hub.',
    });
  }
  if (p.pcd <= p.hubDiameter + p.boltHoleDiameter) {
    issues.push({
      field: 'pcd',
      severity: 'error',
      message: 'PCD terlalu kecil; lubang baut beririsan dengan hub.',
    });
  }
  if (p.pcd + p.boltHoleDiameter >= p.outerDiameter) {
    issues.push({
      field: 'outerDiameter',
      severity: 'error',
      message: 'Outer Diameter terlalu kecil untuk ukuran PCD dan lubang baut.',
    });
  }
  if (p.boltCount < 3 || p.boltCount > 24) {
    issues.push({
      field: 'boltCount',
      severity: 'error',
      message: 'Jumlah baut harus antara 3 hingga 24.',
    });
  }
  return issues;
}

export function computeGearGeometry(p: SpurGearParams) {
  const pitchDiameter = p.module * p.teeth;
  const addendum = p.module;
  const dedendum = 1.25 * p.module;
  const outerDiameter = pitchDiameter + 2 * addendum;
  const rootDiameter = Math.max(10, pitchDiameter - 2 * dedendum);
  const circularPitch = Math.PI * p.module;
  return {
    pitchDiameter,
    outerDiameter,
    rootDiameter,
    addendum,
    dedendum,
    circularPitch,
  };
}

export function validateGearParams(p: SpurGearParams): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const geo = computeGearGeometry(p);
  if (p.teeth < 8 || p.teeth > 120) {
    issues.push({
      field: 'teeth',
      severity: 'error',
      message: 'Jumlah gigi (Z) disarankan antara 8 sampai 120.',
    });
  }
  if (p.module < 1 || p.module > 25) {
    issues.push({
      field: 'module',
      severity: 'error',
      message: 'Modul gigi (m) harus antara 1 sampai 25 mm.',
    });
  }
  if (p.boreDiameter + p.keywayDepth * 2 >= geo.rootDiameter - 6) {
    issues.push({
      field: 'boreDiameter',
      severity: 'error',
      message: 'Diameter lubang poros terlalu besar mendekati root diameter gigi.',
    });
  }
  return issues;
}

export function validateShaftParams(p: SteppedShaftParams): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const l3 = p.totalLength - p.l1 - p.l2;
  if (l3 < 15) {
    issues.push({
      field: 'totalLength',
      severity: 'error',
      message: `Panjang sisa segmen kanan (L3 = ${l3} mm) minimal 15 mm.`,
    });
  }
  if (p.keywayLength > l3 - 6) {
    issues.push({
      field: 'keywayLength',
      severity: 'warning',
      message: 'Panjang alur pasak mendekati batas segmen kanan.',
    });
  }
  return issues;
}

export function validateBracketParams(p: LBracketParams): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (p.thickness * 3 >= Math.min(p.baseLength, p.verticalHeight)) {
    issues.push({
      field: 'thickness',
      severity: 'error',
      message: 'Ketebalan plat terlalu besar dibanding panjang kaki bracket.',
    });
  }
  if (p.gussetSize > Math.min(p.baseLength, p.verticalHeight) - p.thickness) {
    issues.push({
      field: 'gussetSize',
      severity: 'error',
      message: 'Ukuran rusuk penguat (gusset) melebihi ruang dalam bracket.',
    });
  }
  return issues;
}

export function validateRackParams(p: RackingSystemParams): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const minCount = p.systemType === 'FIFO' ? 3 : 2;
  if (!Number.isFinite(p.palletDeepCount) || p.palletDeepCount < minCount || p.palletDeepCount > 60) {
    issues.push({
      field: 'palletDeepCount',
      severity: 'error',
      message: `Jumlah pallet ${p.systemType} harus antara ${minCount} sampai 60.`,
    });
  }
  if (!Number.isFinite(p.aisleRows) || p.aisleRows < 1 || p.aisleRows > 50) {
    issues.push({
      field: 'aisleRows',
      severity: 'error',
      message: 'Jumlah baris rack (array) harus antara 1 sampai 50.',
    });
  }
  if (!Number.isFinite(p.depthPallet) || p.depthPallet < 100) {
    issues.push({
      field: 'depthPallet',
      severity: 'error',
      message: 'Depth Pallet minimal 100 mm.',
    });
  }
  if (!Number.isFinite(p.lengthPallet) || p.lengthPallet < 100) {
    issues.push({
      field: 'lengthPallet',
      severity: 'error',
      message: 'length Pallet minimal 100 mm.',
    });
  }
  const palHeight = p.palletHeight ?? 1500;
  if (!Number.isFinite(palHeight) || palHeight < 200 || palHeight > 5000) {
    issues.push({
      field: 'palletHeight',
      severity: 'error',
      message: 'Tinggi Pallet + Beban harus antara 200 sampai 5000 mm.',
    });
  }
  const loadKg = p.palletLoadKg ?? 1000;
  if (!Number.isFinite(loadKg) || loadKg < 50 || loadKg > 10000) {
    issues.push({
      field: 'palletLoadKg',
      severity: 'error',
      message: 'Beban Pallet harus antara 50 sampai 10000 Kg.',
    });
  }
  const hpl = p.levelCount ?? 4;
  if (!Number.isFinite(hpl) || hpl < 1 || hpl > 12) {
    issues.push({
      field: 'levelCount',
      severity: 'error',
      message: 'Jumlah Level (HPL) ke atas harus antara 1 sampai 12.',
    });
  }
  if (!Number.isFinite(p.d1) || p.d1 < 200) {
    issues.push({
      field: 'd1',
      severity: 'error',
      message: 'Ketentuan Pallet Array: Jarak D1 minimal 200 mm.',
    });
  }
  if (!Number.isFinite(p.d2) || p.d2 < 50) {
    issues.push({
      field: 'd2',
      severity: 'error',
      message: 'Ketentuan Pallet Array: Jarak D2 minimal 50 mm.',
    });
  }
  if (!Number.isFinite(p.arrayDimensi) || p.arrayDimensi < p.lengthPallet) {
    issues.push({
      field: 'arrayDimensi',
      severity: 'error',
      message: `Array Dimensi (${p.arrayDimensi} mm) harus >= length Pallet (${p.lengthPallet} mm).`,
    });
  }
  const minSpanForClearance = p.lengthPallet + 150; // Minimal 75 mm jarak upright ke pallet per sisi
  if (p.spanBeam < minSpanForClearance) {
    issues.push({
      field: 'spanBeam',
      severity: 'error',
      message: `Jarak upright ke pallet minimal 75 mm per sisi: Span Beam Inner (${p.spanBeam} mm) minimal ${minSpanForClearance} mm.`,
    });
  }
  if (p.firstFrameDepth < p.depthPallet) {
    issues.push({
      field: 'firstFrameDepth',
      severity: 'error',
      message: `Depth First Frame (${p.firstFrameDepth} mm) lebih kecil dari Depth Pallet (${p.depthPallet} mm).`,
    });
  }
  if (p.otherFrameDepth < p.depthPallet) {
    issues.push({
      field: 'otherFrameDepth',
      severity: 'error',
      message: `Depth Other Frame (${p.otherFrameDepth} mm) lebih kecil dari Depth Pallet (${p.depthPallet} mm).`,
    });
  }
  if (p.spacerDim < 400) {
    issues.push({
      field: 'spacerDim',
      severity: 'error',
      message: 'Spacer 1 dim minimal 400 mm.',
    });
  }
  return issues;
}

export function computeBracingLayout(uprightHeight: number) {
  const fixBase = 115;
  const firstL500 = 500;
  const stepL600 = 600;
  const topInset = 75;
  const minVar = 250;
  const topBraceY = Math.max(fixBase + 250, uprightHeight - topInset);

  const diagonalSegments: {
    y1: number;
    y2: number;
    dir: 'LtoR' | 'RtoL';
    label: string;
  }[] = [];

  let curY = fixBase;
  let stepIdx = 0;

  // Bay 1: L500 diagonal above 115(fix) bottom horizontal brace
  if (curY + firstL500 <= topBraceY - minVar) {
    diagonalSegments.push({
      y1: curY,
      y2: curY + firstL500,
      dir: 'LtoR',
      label: '500',
    });
    curY += firstL500;
    stepIdx += 1;

    // Subsequent repeating L600 diagonal bays adapting to frame height
    while (curY + stepL600 <= topBraceY - minVar) {
      diagonalSegments.push({
        y1: curY,
        y2: curY + stepL600,
        dir: stepIdx % 2 === 0 ? 'LtoR' : 'RtoL',
        label: '600',
      });
      curY += stepL600;
      stepIdx += 1;
    }
  } else {
    const halfY = Math.round((fixBase + topBraceY) / 2);
    diagonalSegments.push({
      y1: fixBase,
      y2: halfY,
      dir: 'LtoR',
      label: `${halfY - fixBase}`,
    });
    curY = halfY;
  }

  const l600Count = Math.max(0, stepIdx - 1);
  const varTop = Math.max(0, topBraceY - curY);
  // Horizontal braces: bottom (115 fix), top of zigzag zone, and top of frame (forming VAR bay)
  const horizontalYs = Array.from(new Set([fixBase, curY, topBraceY]));

  return {
    fixBase,
    firstL500,
    stepL600,
    l600Count,
    varTop,
    topBraceY,
    horizontalYs,
    diagonalSegments,
  };
}

export function computeRackLayout(p: RackingSystemParams): RackLayoutGeometry {
  const minCount = p.systemType === 'FIFO' ? 3 : 2;
  const count = Math.max(minCount, Math.min(60, Math.round(p.palletDeepCount || minCount)));
  const rows = Math.max(1, Math.min(50, Math.round(p.aisleRows || 1)));
  const mpu = p.mpuSize || 80;
  const beamW = 50; // Per detail sketch: BEAM RACK width = 50 mm
  const depthPallet = Math.max(100, p.depthPallet || 1000);
  const lengthPallet = Math.max(100, p.lengthPallet || 1200);
  const d1 = Math.max(0, p.d1 ?? 200);
  const d2 = Math.max(0, p.d2 ?? 50);
  const spanBeam = Math.max(lengthPallet + 150, p.spanBeam || lengthPallet + 150);
  const firstW = Math.max(200, p.firstFrameDepth || 1300);
  const otherW = Math.max(200, p.otherFrameDepth || 1200);
  const maxSpacer = Math.max(400, p.spacerDim || 1200);

  // 1. Lay out pallets strictly per Pallet & Rack Array rules (D1 >= 200, D2 >= 50)
  // Entry margin = 50mm beam rack width; exit margin = 50mm beam rack width.
  const colPositions: number[] = [];
  const palletGaps: PalletGap[] = [];
  let cursorX = beamW;
  for (let i = 0; i < count; i++) {
    colPositions.push(cursorX);
    cursorX += depthPallet;
    if (i < count - 1) {
      const isPrimaryGap =
        p.systemType === 'LIFO' ? i === 0 : i === 0 || i === count - 2;
      const gapType: 'D1' | 'D2' = isPrimaryGap ? 'D1' : 'D2';
      const gapVal = isPrimaryGap ? d1 : d2;
      palletGaps.push({
        type: gapType,
        xStart: cursorX,
        xEnd: cursorX + gapVal,
        value: gapVal,
      });
      cursorX += gapVal;
    }
  }
  const totalPalletSpan = cursorX - beamW;
  const totalLength = cursorX + beamW;

  // 2. Pack Cyan Frames & Spacers + automatic Single Upright Rack over totalLength
  const leftFrameW = Math.min(firstW, Math.floor(totalLength / 2));
  const rightFrameW =
    p.systemType === 'FIFO'
      ? Math.min(firstW, totalLength - leftFrameW)
      : Math.min(otherW, totalLength - leftFrameW);

  const interiorStart = leftFrameW;
  const interiorEnd = totalLength - rightFrameW;
  const segments: RackBaySegment[] = [];
  let segIdx = 0;

  segments.push({
    index: segIdx++,
    kind: 'first-frame',
    label: `First Frame (${leftFrameW})`,
    xStart: 0,
    width: leftFrameW,
    hasSingleUprightAfter: false,
  });

  if (interiorEnd > interiorStart) {
    let cur = interiorStart;
    const nomSpacer = Math.round(maxSpacer * 0.72);
    const minTail = Math.round(maxSpacer * 0.55);

    while (interiorEnd - (cur + nomSpacer + otherW) >= minTail) {
      // Check if only ONE interior frame will fit and we can center it symmetrically (LIFO 5-pallet behavior)
      const remAfterOne = interiorEnd - (cur + nomSpacer + otherW);
      if (remAfterOne <= maxSpacer && interiorEnd - (cur + nomSpacer + otherW + nomSpacer + otherW) < minTail) {
        const balancedSpacer = Math.round((interiorEnd - cur - otherW) / 2);
        const tailSpacer = interiorEnd - (cur + balancedSpacer + otherW);
        segments.push({
          index: segIdx++,
          kind: 'spacer',
          label: `Spacer (${balancedSpacer})`,
          xStart: cur,
          width: balancedSpacer,
          hasSingleUprightAfter: false,
        });
        cur += balancedSpacer;
        segments.push({
          index: segIdx++,
          kind: 'other-frame',
          label: `Other Frame (${otherW})`,
          xStart: cur,
          width: otherW,
          hasSingleUprightAfter: false,
        });
        cur += otherW;
        if (tailSpacer > 0) {
          segments.push({
            index: segIdx++,
            kind: 'spacer',
            label: `Spacer (${tailSpacer})`,
            xStart: cur,
            width: tailSpacer,
            hasSingleUprightAfter: false,
          });
          cur = interiorEnd;
        }
        break;
      }

      segments.push({
        index: segIdx++,
        kind: 'spacer',
        label: `Spacer (${nomSpacer})`,
        xStart: cur,
        width: nomSpacer,
        hasSingleUprightAfter: false,
      });
      cur += nomSpacer;
      segments.push({
        index: segIdx++,
        kind: 'other-frame',
        label: `Other Frame (${otherW})`,
        xStart: cur,
        width: otherW,
        hasSingleUprightAfter: false,
      });
      cur += otherW;
    }

    const rem = interiorEnd - cur;
    if (rem > 0) {
      if (rem > maxSpacer) {
        const subSpans = Math.ceil(rem / maxSpacer);
        let subCursor = cur;
        for (let s = 0; s < subSpans; s++) {
          const isLast = s === subSpans - 1;
          const w = isLast ? interiorEnd - subCursor : Math.round(rem / subSpans);
          segments.push({
            index: segIdx++,
            kind: 'spacer',
            label: !isLast ? `Spacer+Single (${w})` : `Spacer (${w})`,
            xStart: subCursor,
            width: w,
            hasSingleUprightAfter: !isLast,
          });
          subCursor += w;
        }
      } else {
        segments.push({
          index: segIdx++,
          kind: 'spacer',
          label: `Spacer (${rem})`,
          xStart: cur,
          width: rem,
          hasSingleUprightAfter: false,
        });
      }
    }
  }

  if (rightFrameW > 0) {
    segments.push({
      index: segIdx++,
      kind: p.systemType === 'FIFO' ? 'first-frame' : 'other-frame',
      label:
        p.systemType === 'FIFO'
          ? `First Frame (${rightFrameW})`
          : `Other Frame (${rightFrameW})`,
      xStart: interiorEnd,
      width: rightFrameW,
      hasSingleUprightAfter: false,
    });
  }

  // 3. Build shared-rail array geometry ("upright frame jadi 1"):
  //    spanBeam is INNER clear dimension between adjacent cyan rails -> center/rail pitch = spanBeam + mpu.
  //    Rail levels l = 0 .. rows at y = l * rowPitchY (middle frames merge into a single shared frame).
  //    Bays r = 0 .. rows - 1 span vertically from rail r to rail r + 1.
  const arrayDimensi = Math.max(lengthPallet, p.arrayDimensi || lengthPallet + 150);
  const rowPitchY = Math.max(spanBeam + mpu, arrayDimensi);

  const pallets: RackLayoutGeometry['pallets'] = [];
  const frames: RackLayoutGeometry['frames'] = [];
  const singleUprights: RackLayoutGeometry['singleUprights'] = [];
  const beams: RackLayoutGeometry['beams'] = [];

  // Shared horizontal upright frame lines (rows + 1 levels)
  for (let lvl = 0; lvl <= rows; lvl++) {
    const railY = lvl * rowPitchY;
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const isLeftMost = sIdx === 0;
      const isRightMost = sIdx === segments.length - 1;
      const side: RackLayoutGeometry['frames'][number]['side'] = isLeftMost
        ? 'left-entry'
        : isRightMost
        ? p.systemType === 'FIFO'
          ? 'right-exit'
          : 'right-end'
        : 'interior';

      if (seg.kind === 'first-frame' || seg.kind === 'other-frame') {
        frames.push({
          x: seg.xStart,
          y: railY,
          railLevel: lvl,
          width: seg.width,
          mpu,
          isFirstFrame: seg.kind === 'first-frame',
          side,
        });
      }

      if (seg.hasSingleUprightAfter) {
        singleUprights.push({
          x: seg.xStart + seg.width - mpu / 2,
          y: railY,
          railLevel: lvl,
          mpu,
        });
      }
    }
  }

  // Bay rows (pallets + 50mm orange beams per bay r = 0 .. rows - 1)
  for (let r = 0; r < rows; r++) {
    const baseY = r * rowPitchY;
    const palletY = baseY + mpu + (rowPitchY - mpu - lengthPallet) / 2;

    for (let i = 0; i < count; i++) {
      pallets.push({
        id: `R${r}-P${i}`,
        row: r,
        col: i,
        x: colPositions[i],
        y: palletY,
        width: depthPallet,
        height: lengthPallet,
      });
    }

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      const isLeftMost = sIdx === 0;
      const isRightMost = sIdx === segments.length - 1;
      const side: RackLayoutGeometry['frames'][number]['side'] = isLeftMost
        ? 'left-entry'
        : isRightMost
        ? p.systemType === 'FIFO'
          ? 'right-exit'
          : 'right-end'
        : 'interior';

      if ((seg.kind === 'first-frame' || seg.kind === 'other-frame') && p.showBeams) {
        const beamInnerH = Math.max(200, rowPitchY - mpu);
        const stubH = Math.min(220, Math.round(beamInnerH * 0.17));

        if (side === 'left-entry') {
          beams.push({ x: seg.xStart, y: baseY + mpu, width: beamW, height: stubH, isStub: true });
          beams.push({
            x: seg.xStart,
            y: baseY + rowPitchY - stubH,
            width: beamW,
            height: stubH,
            isStub: true,
          });
        } else {
          beams.push({ x: seg.xStart, y: baseY + mpu, width: beamW, height: beamInnerH });
        }

        const rightBeamX = seg.xStart + seg.width - beamW;
        if (side === 'right-exit') {
          beams.push({ x: rightBeamX, y: baseY + mpu, width: beamW, height: stubH, isStub: true });
          beams.push({
            x: rightBeamX,
            y: baseY + rowPitchY - stubH,
            width: beamW,
            height: stubH,
            isStub: true,
          });
        } else {
          beams.push({ x: rightBeamX, y: baseY + mpu, width: beamW, height: beamInnerH });
        }
      }

      if (seg.hasSingleUprightAfter && p.showBeams) {
        beams.push({
          x: seg.xStart + seg.width - beamW / 2,
          y: baseY + mpu,
          width: beamW,
          height: Math.max(200, rowPitchY - mpu),
        });
      }
    }
  }

  const totalDepthY = rows * rowPitchY + mpu;
  const totalDimensiArray = (rows - 1) * rowPitchY + lengthPallet;
  const frameColumnCount = segments.filter(
    (s) => s.kind === 'first-frame' || s.kind === 'other-frame'
  ).length;
  const singleColumnCount = segments.filter((s) => s.hasSingleUprightAfter).length;

  // 4. Vertical Potongan Detail / Section Elevations driven by palletHeight & levelCount (HPL)
  const palletHeight = Math.max(200, p.palletHeight || 1500);
  const palletLoadKg = Math.max(50, p.palletLoadKg || 1000);
  const levelCount = Math.max(1, Math.min(12, Math.round(p.levelCount || 4)));
  const baseElevation = 431;
  const levelClearance = 350;
  const levelPitchY = palletHeight + levelClearance;
  const levelElevations = Array.from(
    { length: levelCount },
    (_, idx) => baseElevation + idx * levelPitchY
  );
  const topBeamElevation = levelElevations[levelCount - 1];
  const uprightHeight = topBeamElevation + 269;
  const totalHeight = topBeamElevation + palletHeight;

  return {
    segments,
    pallets,
    palletGaps,
    frames,
    singleUprights,
    beams,
    beamWidth: beamW,
    rowPitchY,
    totalPalletSpan,
    totalLength,
    totalDepthY,
    totalDimensiArray,
    singleUprightCount: singleColumnCount,
    frameCount: frameColumnCount,
    beamPairCount: Math.ceil(beams.length / 2),
    section: {
      palletHeight,
      palletLoadKg,
      levelCount,
      baseElevation,
      levelClearance,
      levelPitchY,
      levelElevations,
      uprightHeight,
      totalHeight,
      bracing: computeBracingLayout(uprightHeight),
    },
  };
}

