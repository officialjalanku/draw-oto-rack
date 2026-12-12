import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeGearGeometry,
  computePalletLayout,
  computeRackLayout,
  DEFAULT_BRACKET_PARAMS,
  DEFAULT_FIFO_RACK_PARAMS,
  DEFAULT_FLANGE_PARAMS,
  DEFAULT_GEAR_PARAMS,
  DEFAULT_LIFO_RACK_PARAMS,
  DEFAULT_PALLET_PARAMS,
  DEFAULT_SHAFT_PARAMS,
  validateBracketParams,
  validateFlangeParams,
  validateGearParams,
  validatePalletParams,
  validateRackParams,
  validateShaftParams,
} from './cadValidation';

test('default pallet layout matches attached blueprint dimensions', () => {
  const layout = computePalletLayout(DEFAULT_PALLET_PARAMS);
  // 4 pallets (1000 each) + 2*D1 (200 each) + 1*D2 (50) = 4450 mm
  assert.equal(layout.totalDimensi, 4450);
  assert.equal(layout.gaps.length, 3);
  assert.equal(layout.gaps[0].type, 'D1');
  assert.equal(layout.gaps[1].type, 'D2');
  assert.equal(layout.gaps[2].type, 'D1');
  // 4 base pallets + 1 leader arrayed pallet above column 0
  assert.equal(layout.rects.length, 5);
  assert.equal(layout.verticalClearance, 250);
  // (2 - 1) * 1450 + 1200 = 2650 mm
  assert.equal(layout.totalDimensiArray, 2650);
});

test('pallet validation enforces D1 >= 200mm, D2 >= 50mm, and Array Dimensi >= Length Pallet', () => {
  assert.equal(validatePalletParams(DEFAULT_PALLET_PARAMS).length, 0);

  const badD1 = validatePalletParams({ ...DEFAULT_PALLET_PARAMS, d1: 150 });
  assert.ok(badD1.some((i) => i.field === 'd1' && i.severity === 'error'));

  const badD2 = validatePalletParams({ ...DEFAULT_PALLET_PARAMS, d2: 40 });
  assert.ok(badD2.some((i) => i.field === 'd2' && i.severity === 'error'));

  const badArray = validatePalletParams({ ...DEFAULT_PALLET_PARAMS, arrayDimensi: 900 });
  assert.ok(badArray.some((i) => i.field === 'arrayDimensi' && i.severity === 'error'));
});

test('full-row pallet array generates rows * columns rectangles', () => {
  const layout = computePalletLayout({
    ...DEFAULT_PALLET_PARAMS,
    arrayRows: 3,
    palletCountPerRow: 4,
    arrayMode: 'full-row',
  });
  assert.equal(layout.rects.length, 12);
  assert.equal(layout.totalHeight, 2 * 1450 + 1200);
});

test('LIFO racking layout enforces Pallet & Rack Array rules (D1 >= 200, D2 >= 50) and merged middle frame', () => {
  assert.equal(validateRackParams(DEFAULT_LIFO_RACK_PARAMS).length, 0);
  const lifo = computeRackLayout(DEFAULT_LIFO_RACK_PARAMS);
  // 2 rows x 5 deep = 10 pallets
  assert.equal(lifo.pallets.length, 10);
  assert.equal(lifo.palletGaps.length, 4);
  assert.equal(lifo.palletGaps[0].type, 'D1');
  assert.equal(lifo.palletGaps[0].value, 200);
  assert.equal(lifo.palletGaps[1].type, 'D2');
  assert.equal(lifo.palletGaps[2].type, 'D2');
  assert.equal(lifo.palletGaps[3].type, 'D2');
  // 50 + 5*1000 + 200 + 3*50 + 50 = 5450 mm
  assert.equal(lifo.totalLength, 5450);
  assert.equal(lifo.frameCount, 3);
  // 3 frame columns x (2 rows + 1 shared rail levels) = 9 rail segments
  assert.equal(lifo.frames.length, 9);
  assert.equal(lifo.singleUprightCount, 0);
  assert.equal(lifo.beamWidth, 50);
  // spanBeam (1350 = 1200 + 2*75) is inner dim between rails -> rowPitchY = 1350 + 80 = 1430 mm
  assert.equal(lifo.rowPitchY, 1430);
  // Check exact 75 mm clearance between upright frame and pallet on both bottom and top
  assert.equal(lifo.pallets[0].y - DEFAULT_LIFO_RACK_PARAMS.mpuSize, 75);
  assert.equal(lifo.rowPitchY - (lifo.pallets[0].y + lifo.pallets[0].height), 75);
  // 2 rows sharing middle rail: total outer height = 2 * 1430 + 80 = 2940 mm
  assert.equal(lifo.totalDepthY, 2 * (1350 + 80) + 80);

  const badD1 = validateRackParams({ ...DEFAULT_LIFO_RACK_PARAMS, d1: 180 });
  assert.ok(badD1.some((i) => i.field === 'd1' && i.severity === 'error'));
  const badD2 = validateRackParams({ ...DEFAULT_LIFO_RACK_PARAMS, d2: 40 });
  assert.ok(badD2.some((i) => i.field === 'd2' && i.severity === 'error'));
  const badArray = validateRackParams({ ...DEFAULT_LIFO_RACK_PARAMS, arrayDimensi: 1000 });
  assert.ok(badArray.some((i) => i.field === 'arrayDimensi' && i.severity === 'error'));
  const badClearance = validateRackParams({ ...DEFAULT_LIFO_RACK_PARAMS, spanBeam: 1300 });
  assert.ok(badClearance.some((i) => i.field === 'spanBeam' && i.severity === 'error'));
});

test('FIFO racking layout enforces D1 on both ends, merged middle frame, and auto Single Upright Rack', () => {
  assert.equal(validateRackParams(DEFAULT_FIFO_RACK_PARAMS).length, 0);
  const fifo = computeRackLayout(DEFAULT_FIFO_RACK_PARAMS);
  // 2 rows x 6 deep = 12 pallets
  assert.equal(fifo.pallets.length, 12);
  assert.equal(fifo.palletGaps.length, 5);
  assert.equal(fifo.palletGaps[0].type, 'D1');
  assert.equal(fifo.palletGaps[1].type, 'D2');
  assert.equal(fifo.palletGaps[2].type, 'D2');
  assert.equal(fifo.palletGaps[3].type, 'D2');
  assert.equal(fifo.palletGaps[4].type, 'D1');
  // 50 + 6*1000 + 2*200 + 3*50 + 50 = 6650 mm
  assert.equal(fifo.totalLength, 6650);
  assert.equal(fifo.frameCount, 3);
  assert.equal(fifo.singleUprightCount, 1);
  // 1 single upright column x (2 rows + 1 shared rail levels) = 3 shared posts
  assert.equal(fifo.singleUprights.length, 3);

  const badSpan = validateRackParams({ ...DEFAULT_FIFO_RACK_PARAMS, spanBeam: 1300 });
  assert.ok(badSpan.some((i) => i.field === 'spanBeam' && i.severity === 'error'));
});

test('racking supports up to 60 pallet deep and 50 array rows, rejecting values above max', () => {
  const maxConfig = {
    ...DEFAULT_FIFO_RACK_PARAMS,
    palletDeepCount: 60,
    aisleRows: 50,
  };
  assert.equal(validateRackParams(maxConfig).length, 0);
  const maxLayout = computeRackLayout(maxConfig);
  assert.equal(maxLayout.pallets.length, 60 * 50);
  assert.equal(maxLayout.totalDepthY, 50 * 1430 + 80);

  const overDeep = validateRackParams({ ...DEFAULT_FIFO_RACK_PARAMS, palletDeepCount: 61 });
  assert.ok(overDeep.some((i) => i.field === 'palletDeepCount' && i.severity === 'error'));

  const overRows = validateRackParams({ ...DEFAULT_FIFO_RACK_PARAMS, aisleRows: 51 });
  assert.ok(overRows.some((i) => i.field === 'aisleRows' && i.severity === 'error'));
});

test('racking section elevation array follows palletHeight and levelCount dynamically', () => {
  const def = computeRackLayout(DEFAULT_LIFO_RACK_PARAMS);
  assert.equal(def.section.levelPitchY, 1850);
  assert.deepEqual(def.section.levelElevations, [431, 2281, 4131, 5981]);
  assert.equal(def.section.uprightHeight, 6250);
  assert.equal(def.section.totalHeight, 7481);

  const taller = computeRackLayout({
    ...DEFAULT_LIFO_RACK_PARAMS,
    palletHeight: 1800,
    levelCount: 5,
  });
  assert.equal(taller.section.levelPitchY, 2150);
  assert.deepEqual(taller.section.levelElevations, [431, 2581, 4731, 6881, 9031]);
  assert.equal(taller.section.uprightHeight, 9300);
  assert.equal(taller.section.totalHeight, 10831);

  // Check L500/L600/115(fix)/VAR horizontal & diagonal bracing adapts to frame height
  assert.equal(def.section.bracing.fixBase, 115);
  assert.equal(def.section.bracing.firstL500, 500);
  assert.equal(def.section.bracing.stepL600, 600);
  assert.equal(def.section.bracing.diagonalSegments[0].label, '500');
  assert.equal(def.section.bracing.diagonalSegments[1].label, '600');
  assert.equal(def.section.bracing.horizontalYs.length, 3);
  assert.ok(taller.section.bracing.l600Count > def.section.bracing.l600Count);
  assert.ok(taller.section.bracing.varTop >= 250);
});

test('mechanical component defaults pass validation and compute accurate geometry', () => {
  assert.equal(validateFlangeParams(DEFAULT_FLANGE_PARAMS).length, 0);
  assert.equal(validateGearParams(DEFAULT_GEAR_PARAMS).length, 0);
  assert.equal(validateShaftParams(DEFAULT_SHAFT_PARAMS).length, 0);
  assert.equal(validateBracketParams(DEFAULT_BRACKET_PARAMS).length, 0);

  const gear = computeGearGeometry(DEFAULT_GEAR_PARAMS);
  assert.equal(gear.pitchDiameter, 96);
  assert.equal(gear.outerDiameter, 104);
  assert.equal(gear.rootDiameter, 86);
});
