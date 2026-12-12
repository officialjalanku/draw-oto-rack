import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type {
  ComponentId,
  FlangeParams,
  LBracketParams,
  MpuSize,
  RackingSystemParams,
  SavedPreset,
  SpurGearParams,
  SteppedShaftParams,
  ValidationIssue,
} from '../types/cad';
import {
  computeGearGeometry,
  computeRackLayout,
  DEFAULT_BRACKET_PARAMS,
  DEFAULT_FIFO_RACK_PARAMS,
  DEFAULT_FLANGE_PARAMS,
  DEFAULT_GEAR_PARAMS,
  DEFAULT_LIFO_RACK_PARAMS,
  DEFAULT_SHAFT_PARAMS,
  validateBracketParams,
  validateFlangeParams,
  validateGearParams,
  validateRackParams,
  validateShaftParams,
} from '../utils/cadValidation';
import CadBlueprintCanvas from './CadBlueprintCanvas';

interface WorkbenchViewProps {
  activeComponent: ComponentId;
  onSelectComponent: (c: ComponentId) => void;
  lifoParams: RackingSystemParams;
  setLifoParams: React.Dispatch<React.SetStateAction<RackingSystemParams>>;
  fifoParams: RackingSystemParams;
  setFifoParams: React.Dispatch<React.SetStateAction<RackingSystemParams>>;
  flangeParams: FlangeParams;
  setFlangeParams: React.Dispatch<React.SetStateAction<FlangeParams>>;
  gearParams: SpurGearParams;
  setGearParams: React.Dispatch<React.SetStateAction<SpurGearParams>>;
  shaftParams: SteppedShaftParams;
  setShaftParams: React.Dispatch<React.SetStateAction<SteppedShaftParams>>;
  bracketParams: LBracketParams;
  setBracketParams: React.Dispatch<React.SetStateAction<LBracketParams>>;
  presets: SavedPreset[];
  onSavePreset: (name: string) => void;
  onLoadPreset: (preset: SavedPreset) => void;
  onDeletePreset: (id: string) => void;
}

const COMPONENT_TABS: { id: ComponentId; label: string; subtitle: string }[] = [
  { id: 'lifo-rack', label: 'LIFO System', subtitle: 'Drive-In / Push-Back Racking (5+ Deep)' },
  { id: 'fifo-rack', label: 'FIFO System', subtitle: 'Flow-Through Racking + Single Upright' },
  { id: 'flange', label: 'Flange Berlubang', subtitle: 'ANSI/DIN Slip-On Flange' },
  { id: 'spur-gear', label: 'Spur Gear', subtitle: 'Roda gigi lurus + alur pasak' },
  { id: 'stepped-shaft', label: 'Poros Bertingkat', subtitle: 'Stepped drive shaft + chamfer' },
  { id: 'l-bracket', label: 'L-Bracket', subtitle: 'Bracket siku + gusset penguat' },
];

function NumberField({
  id,
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  unit = 'mm',
  hint,
  hasError = false,
}: {
  id: string;
  label: string;
  value: number;
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  hint?: string;
  hasError?: boolean;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-slate-700">
          {label}
        </label>
        {hint && <span className="text-[11px] text-slate-500 tabular-nums">{hint}</span>}
      </div>
      <div
        className={`flex items-center rounded-md border bg-white focus-within:ring-2 ${
          hasError
            ? 'border-amber-500 focus-within:ring-amber-500/30'
            : 'border-slate-300 focus-within:border-blue-600 focus-within:ring-blue-600/20'
        }`}
      >
        <input
          id={id}
          type="number"
          value={Number.isFinite(value) ? value : 0}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const parsed = parseFloat(e.target.value);
            onChange(Number.isNaN(parsed) ? 0 : parsed);
          }}
          className="w-full min-w-0 flex-1 bg-transparent pl-3 pr-1.5 py-1.5 text-sm font-mono tabular-nums text-slate-900 focus:outline-none"
        />
        {unit && (
          <span className="shrink-0 select-none pr-2.5 pl-1 text-xs font-mono text-slate-400">
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

export default function WorkbenchView({
  activeComponent,
  onSelectComponent,
  lifoParams,
  setLifoParams,
  fifoParams,
  setFifoParams,
  flangeParams,
  setFlangeParams,
  gearParams,
  setGearParams,
  shaftParams,
  setShaftParams,
  bracketParams,
  setBracketParams,
  presets,
  onSavePreset,
  onLoadPreset,
  onDeletePreset,
}: WorkbenchViewProps) {
  const [presetName, setPresetName] = useState('');

  const issues: ValidationIssue[] = useMemo(() => {
    switch (activeComponent) {
      case 'lifo-rack':
        return validateRackParams(lifoParams);
      case 'fifo-rack':
        return validateRackParams(fifoParams);
      case 'flange':
        return validateFlangeParams(flangeParams);
      case 'spur-gear':
        return validateGearParams(gearParams);
      case 'stepped-shaft':
        return validateShaftParams(shaftParams);
      case 'l-bracket':
        return validateBracketParams(bracketParams);
    }
  }, [activeComponent, lifoParams, fifoParams, flangeParams, gearParams, shaftParams, bracketParams]);

  const rackLayout = useMemo(
    () => computeRackLayout(activeComponent === 'fifo-rack' ? fifoParams : lifoParams),
    [activeComponent, lifoParams, fifoParams]
  );
  const gearGeo = useMemo(() => computeGearGeometry(gearParams), [gearParams]);

  const hasFieldError = (field: string) =>
    issues.some((i) => i.field === field && i.severity === 'error');

  const handleReset = () => {
    if (activeComponent === 'lifo-rack') setLifoParams(DEFAULT_LIFO_RACK_PARAMS);
    if (activeComponent === 'fifo-rack') setFifoParams(DEFAULT_FIFO_RACK_PARAMS);
    if (activeComponent === 'flange') setFlangeParams(DEFAULT_FLANGE_PARAMS);
    if (activeComponent === 'spur-gear') setGearParams(DEFAULT_GEAR_PARAMS);
    if (activeComponent === 'stepped-shaft') setShaftParams(DEFAULT_SHAFT_PARAMS);
    if (activeComponent === 'l-bracket') setBracketParams(DEFAULT_BRACKET_PARAMS);
  };

  const handleSavePresetSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = presetName.trim();
    if (!clean) return;
    onSavePreset(clean);
    setPresetName('');
  };

  return (
    <div className="space-y-6">
      {/* Component Selector Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
          {COMPONENT_TABS.map((tab) => {
            const active = activeComponent === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectComponent(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-500 flex items-center gap-2 whitespace-nowrap">
          <span>Engine: pywin32 COM</span>
          <span aria-hidden="true">·</span>
          <span>AutoCAD 2018–2026</span>
          <span aria-hidden="true">·</span>
          <span>Unit: Milimeter</span>
        </div>
      </div>

      {/* Main 12-col CAD Workbench Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Parameter Controls (4 cols) */}
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {COMPONENT_TABS.find((t) => t.id === activeComponent)?.label}
              </h2>
              <p className="text-xs text-slate-500">
                {COMPONENT_TABS.find((t) => t.id === activeComponent)?.subtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              aria-label="Reset parameter ke standar"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>

          {/* Validation Alerts */}
          {issues.length > 0 && (
            <div
              role="alert"
              className="rounded-md border border-amber-300 bg-amber-50 p-3 space-y-1.5"
            >
              {issues.map((issue, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <span>{issue.message}</span>
                </div>
              ))}
            </div>
          )}

          {/* Dynamic Parameter Fields */}

          {(activeComponent === 'lifo-rack' || activeComponent === 'fifo-rack') && (() => {
            const rackParams = activeComponent === 'fifo-rack' ? fifoParams : lifoParams;
            const setRack = activeComponent === 'fifo-rack' ? setFifoParams : setLifoParams;
            return (
              <div className="space-y-3.5">
                <div className="rounded-md bg-slate-50 border border-slate-200 p-3 space-y-2.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                    Ketentuan Pallet & Rack Array
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <NumberField
                      id="rack-pal-depth"
                      label="Depth Pallet"
                      value={rackParams.depthPallet}
                      min={100}
                      step={50}
                      hasError={hasFieldError('depthPallet')}
                      onChange={(v) => setRack((p) => ({ ...p, depthPallet: v }))}
                    />
                    <NumberField
                      id="rack-pal-len"
                      label="length Pallet"
                      value={rackParams.lengthPallet}
                      min={100}
                      step={50}
                      hasError={hasFieldError('lengthPallet')}
                      onChange={(v) =>
                        setRack((p) => {
                          const oldLen = Math.max(100, p.lengthPallet);
                          const prevGapTotal = Math.max(150, p.spanBeam - oldLen);
                          const nextSpan = Math.max(100, v) + prevGapTotal;
                          const nextArr =
                            p.arrayDimensi <= oldLen + prevGapTotal
                              ? nextSpan
                              : Math.max(p.arrayDimensi, v);
                          return {
                            ...p,
                            lengthPallet: v,
                            spanBeam: nextSpan,
                            arrayDimensi: nextArr,
                          };
                        })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <NumberField
                      id="rack-pallet-height"
                      label="Tinggi Pallet"
                      hint="default 1500"
                      value={rackParams.palletHeight}
                      min={200}
                      max={5000}
                      step={50}
                      hasError={hasFieldError('palletHeight')}
                      onChange={(v) => setRack((p) => ({ ...p, palletHeight: v }))}
                    />
                    <NumberField
                      id="rack-pallet-load"
                      label="Beban Pallet"
                      value={rackParams.palletLoadKg}
                      min={50}
                      max={10000}
                      step={100}
                      unit="Kg"
                      hasError={hasFieldError('palletLoadKg')}
                      onChange={(v) => setRack((p) => ({ ...p, palletLoadKg: v }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <NumberField
                      id="rack-d1"
                      label="Jarak D1"
                      hint="min 200mm"
                      value={rackParams.d1}
                      min={0}
                      step={10}
                      hasError={hasFieldError('d1')}
                      onChange={(v) => setRack((p) => ({ ...p, d1: v }))}
                    />
                    <NumberField
                      id="rack-d2"
                      label="Jarak D2"
                      hint="min 50mm"
                      value={rackParams.d2}
                      min={0}
                      step={10}
                      hasError={hasFieldError('d2')}
                      onChange={(v) => setRack((p) => ({ ...p, d2: v }))}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <NumberField
                      id="rack-array-dimensi"
                      label="Array Dimensi"
                      hint={`min ${rackParams.lengthPallet}mm`}
                      value={rackParams.arrayDimensi}
                      min={100}
                      step={50}
                      hasError={hasFieldError('arrayDimensi')}
                      onChange={(v) => setRack((p) => ({ ...p, arrayDimensi: v }))}
                    />
                    <NumberField
                      id="rack-level-count"
                      label="Level Atas"
                      hint="max 12"
                      value={rackParams.levelCount}
                      min={1}
                      max={12}
                      unit="HPL"
                      hasError={hasFieldError('levelCount')}
                      onChange={(v) => setRack((p) => ({ ...p, levelCount: Math.round(v) }))}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-slate-700">
                      MPU Upright Post
                    </span>
                    <a
                      href="/assets/aistudio/CAD_Lisp_Otomasi_Upright_atau_MPU_80_2ee64a6b.pdf"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-medium text-blue-700 hover:underline"
                    >
                      Detail MPU 80 PDF
                    </a>
                  </div>
                  <div className="flex items-center justify-between px-3 py-2 bg-slate-100 rounded-md border border-slate-200 text-xs">
                    <span className="font-mono font-semibold text-slate-900">
                      80 mm (MPU 11 · 80×60×1.5)
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      Pitch 50 · Ø11
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <NumberField
                    id="rack-pallet-count"
                    label="Pallet Deep"
                    hint="max 60"
                    value={rackParams.palletDeepCount}
                    min={rackParams.systemType === 'FIFO' ? 3 : 2}
                    max={60}
                    unit="pallet"
                    hasError={hasFieldError('palletDeepCount')}
                    onChange={(v) => setRack((p) => ({ ...p, palletDeepCount: Math.round(v) }))}
                  />
                  <NumberField
                    id="rack-span-beam"
                    label="Span Beam Inner"
                    hint={`min ${rackParams.lengthPallet + 150} (75/sisi)`}
                    value={rackParams.spanBeam}
                    min={rackParams.lengthPallet + 150}
                    step={50}
                    hasError={hasFieldError('spanBeam')}
                    onChange={(v) => setRack((p) => ({ ...p, spanBeam: v }))}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <NumberField
                    id="rack-first-frame"
                    label="First Frame"
                    hint="default 1300"
                    value={rackParams.firstFrameDepth}
                    min={500}
                    step={50}
                    hasError={hasFieldError('firstFrameDepth')}
                    onChange={(v) => setRack((p) => ({ ...p, firstFrameDepth: v }))}
                  />
                  <NumberField
                    id="rack-other-frame"
                    label="Other Frame"
                    hint="default 1200"
                    value={rackParams.otherFrameDepth}
                    min={500}
                    step={50}
                    hasError={hasFieldError('otherFrameDepth')}
                    onChange={(v) => setRack((p) => ({ ...p, otherFrameDepth: v }))}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <NumberField
                    id="rack-spacer"
                    label="Spacer 1 Dim"
                    hint="default 1200"
                    value={rackParams.spacerDim}
                    min={400}
                    step={50}
                    hasError={hasFieldError('spacerDim')}
                    onChange={(v) => setRack((p) => ({ ...p, spacerDim: v }))}
                  />
                  <NumberField
                    id="rack-aisle-rows"
                    label="Baris Rack (Array)"
                    hint="max 50"
                    value={rackParams.aisleRows}
                    min={1}
                    max={50}
                    unit="baris"
                    hasError={hasFieldError('aisleRows')}
                    onChange={(v) => setRack((p) => ({ ...p, aisleRows: Math.round(v) }))}
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rackParams.showBeams}
                      onChange={(e) => setRack((p) => ({ ...p, showBeams: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                    />
                    <span>Tampilkan Beam Rack 50 mm (Orange)</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rackParams.includeSectionDetails}
                      onChange={(e) =>
                        setRack((p) => ({ ...p, includeSectionDetails: e.target.checked }))
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span>Sertakan Potongan Detail di Script AutoCAD</span>
                  </label>
                </div>

                <div className="border-t border-slate-200 pt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Total Panjang {rackParams.systemType}</span>
                    <span
                      className="font-mono font-semibold text-sm text-slate-900 tabular-nums"
                      data-testid="rack-total-length-readout"
                    >
                      {rackLayout.totalLength.toLocaleString('id-ID')} mm
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Jarak Upright–Pallet</span>
                    <span
                      className="font-mono font-semibold text-sm text-slate-900 tabular-nums"
                      data-testid="rack-clearance-readout"
                    >
                      {Math.round((rackLayout.rowPitchY - rackParams.mpuSize - rackParams.lengthPallet) / 2)} mm / sisi
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Tinggi Frame / Total ({rackLayout.section.levelCount} HPL)</span>
                    <span
                      className="font-mono font-semibold text-xs text-slate-900 tabular-nums"
                      data-testid="rack-section-height-readout"
                    >
                      {rackLayout.section.uprightHeight.toLocaleString('id-ID')} / {rackLayout.section.totalHeight.toLocaleString('id-ID')} mm
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Pitch Level Atas</span>
                    <span
                      className="font-mono font-semibold text-xs text-slate-900 tabular-nums"
                      data-testid="rack-level-pitch-readout"
                    >
                      {rackLayout.section.levelPitchY.toLocaleString('id-ID')} mm ({rackLayout.section.palletHeight}+350)
                    </span>
                  </div>
                  {rackParams.aisleRows > 1 && (
                    <>
                      <div>
                        <span className="text-slate-500 block">Total Array Rack</span>
                        <span
                          className="font-mono font-semibold text-sm text-slate-900 tabular-nums"
                          data-testid="rack-total-depth-readout"
                        >
                          {rackLayout.totalDepthY.toLocaleString('id-ID')} mm
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Komponen Upright</span>
                        <span className="font-mono font-semibold text-xs text-slate-700 tabular-nums">
                          {rackLayout.frameCount} Frame · {rackLayout.singleUprightCount} Single ({rackParams.aisleRows + 1} Rail)
                        </span>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {activeComponent === 'flange' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="flange-od"
                  label="Outer Diameter"
                  value={flangeParams.outerDiameter}
                  min={50}
                  hasError={hasFieldError('outerDiameter')}
                  onChange={(v) => setFlangeParams((p) => ({ ...p, outerDiameter: v }))}
                />
                <NumberField
                  id="flange-id"
                  label="Bore Diameter"
                  value={flangeParams.boreDiameter}
                  min={10}
                  hasError={hasFieldError('boreDiameter')}
                  onChange={(v) => setFlangeParams((p) => ({ ...p, boreDiameter: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="flange-pcd"
                  label="PCD Baut"
                  value={flangeParams.pcd}
                  min={30}
                  hasError={hasFieldError('pcd')}
                  onChange={(v) => setFlangeParams((p) => ({ ...p, pcd: v }))}
                />
                <NumberField
                  id="flange-hub"
                  label="Hub Diameter"
                  value={flangeParams.hubDiameter}
                  min={20}
                  onChange={(v) => setFlangeParams((p) => ({ ...p, hubDiameter: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="flange-bolts"
                  label="Jumlah Baut"
                  value={flangeParams.boltCount}
                  min={3}
                  max={24}
                  unit="pcs"
                  hasError={hasFieldError('boltCount')}
                  onChange={(v) => setFlangeParams((p) => ({ ...p, boltCount: Math.round(v) }))}
                />
                <NumberField
                  id="flange-hole"
                  label="Lubang Baut"
                  value={flangeParams.boltHoleDiameter}
                  min={4}
                  onChange={(v) => setFlangeParams((p) => ({ ...p, boltHoleDiameter: v }))}
                />
              </div>
            </div>
          )}

          {activeComponent === 'spur-gear' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="gear-mod"
                  label="Modul Gigi (m)"
                  value={gearParams.module}
                  min={1}
                  max={25}
                  step={0.5}
                  hasError={hasFieldError('module')}
                  onChange={(v) => setGearParams((p) => ({ ...p, module: v }))}
                />
                <NumberField
                  id="gear-teeth"
                  label="Jumlah Gigi (Z)"
                  value={gearParams.teeth}
                  min={8}
                  max={120}
                  unit="gigi"
                  hasError={hasFieldError('teeth')}
                  onChange={(v) => setGearParams((p) => ({ ...p, teeth: Math.round(v) }))}
                />
              </div>
              <NumberField
                id="gear-bore"
                label="Diameter Bore Poros"
                value={gearParams.boreDiameter}
                min={6}
                hasError={hasFieldError('boreDiameter')}
                onChange={(v) => setGearParams((p) => ({ ...p, boreDiameter: v }))}
              />
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="gear-kw"
                  label="Lebar Pasak"
                  value={gearParams.keywayWidth}
                  min={2}
                  onChange={(v) => setGearParams((p) => ({ ...p, keywayWidth: v }))}
                />
                <NumberField
                  id="gear-kd"
                  label="Dalam Pasak"
                  value={gearParams.keywayDepth}
                  min={1}
                  step={0.1}
                  onChange={(v) => setGearParams((p) => ({ ...p, keywayDepth: v }))}
                />
              </div>
              <div className="border-t border-slate-200 pt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <span className="text-slate-500 block">Pitch Dia</span>
                  <span className="font-mono font-semibold tabular-nums">{gearGeo.pitchDiameter} mm</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Outer Dia</span>
                  <span className="font-mono font-semibold tabular-nums">{gearGeo.outerDiameter} mm</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Root Dia</span>
                  <span className="font-mono font-semibold tabular-nums">{gearGeo.rootDiameter} mm</span>
                </div>
              </div>
            </div>
          )}

          {activeComponent === 'stepped-shaft' && (
            <div className="space-y-3.5">
              <NumberField
                id="shaft-total"
                label="Panjang Total Shaft"
                value={shaftParams.totalLength}
                min={60}
                hasError={hasFieldError('totalLength')}
                onChange={(v) => setShaftParams((p) => ({ ...p, totalLength: v }))}
              />
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="shaft-d1"
                  label="Diameter D1"
                  value={shaftParams.d1}
                  min={10}
                  onChange={(v) => setShaftParams((p) => ({ ...p, d1: v }))}
                />
                <NumberField
                  id="shaft-l1"
                  label="Panjang L1"
                  value={shaftParams.l1}
                  min={15}
                  onChange={(v) => setShaftParams((p) => ({ ...p, l1: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="shaft-d2"
                  label="Diameter D2"
                  value={shaftParams.d2}
                  min={12}
                  onChange={(v) => setShaftParams((p) => ({ ...p, d2: v }))}
                />
                <NumberField
                  id="shaft-l2"
                  label="Panjang L2"
                  value={shaftParams.l2}
                  min={15}
                  onChange={(v) => setShaftParams((p) => ({ ...p, l2: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="shaft-d3"
                  label="Diameter D3"
                  value={shaftParams.d3}
                  min={10}
                  onChange={(v) => setShaftParams((p) => ({ ...p, d3: v }))}
                />
                <NumberField
                  id="shaft-kw"
                  label="Panjang Pasak"
                  value={shaftParams.keywayLength}
                  min={10}
                  onChange={(v) => setShaftParams((p) => ({ ...p, keywayLength: v }))}
                />
              </div>
            </div>
          )}

          {activeComponent === 'l-bracket' && (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="bracket-base"
                  label="Panjang Kaki"
                  value={bracketParams.baseLength}
                  min={40}
                  onChange={(v) => setBracketParams((p) => ({ ...p, baseLength: v }))}
                />
                <NumberField
                  id="bracket-height"
                  label="Tinggi Vertikal"
                  value={bracketParams.verticalHeight}
                  min={40}
                  onChange={(v) => setBracketParams((p) => ({ ...p, verticalHeight: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="bracket-width"
                  label="Lebar Plat"
                  value={bracketParams.width}
                  min={25}
                  onChange={(v) => setBracketParams((p) => ({ ...p, width: v }))}
                />
                <NumberField
                  id="bracket-thick"
                  label="Tebal Plat"
                  value={bracketParams.thickness}
                  min={3}
                  hasError={hasFieldError('thickness')}
                  onChange={(v) => setBracketParams((p) => ({ ...p, thickness: v }))}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <NumberField
                  id="bracket-gusset"
                  label="Ukuran Gusset"
                  value={bracketParams.gussetSize}
                  min={0}
                  hasError={hasFieldError('gussetSize')}
                  onChange={(v) => setBracketParams((p) => ({ ...p, gussetSize: v }))}
                />
                <NumberField
                  id="bracket-holes"
                  label="Lubang / Sisi"
                  value={bracketParams.holeCountPerLeg}
                  min={1}
                  max={6}
                  unit="lubang"
                  onChange={(v) => setBracketParams((p) => ({ ...p, holeCountPerLeg: Math.round(v) }))}
                />
              </div>
            </div>
          )}

          {/* Save Preset Control */}
          <div className="border-t border-slate-200 pt-4 space-y-2.5">
            <form onSubmit={handleSavePresetSubmit} className="flex gap-2">
              <input
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="Nama preset konfigurasi..."
                aria-label="Nama preset konfigurasi"
                className="flex-1 min-w-0 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Simpan
              </button>
            </form>

            {presets.length > 0 && (
              <ul className="space-y-1 max-h-36 overflow-y-auto">
                {presets.map((preset) => (
                  <li
                    key={preset.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => onLoadPreset(preset)}
                      className="text-left font-medium text-slate-700 hover:text-blue-700 truncate flex-1"
                    >
                      {preset.name}
                    </button>
                    <span className="text-[11px] text-slate-400 whitespace-nowrap">{preset.component}</span>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      aria-label={`Hapus preset ${preset.name}`}
                      className="text-slate-400 hover:text-red-600 p-0.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Right Area: Large CAD Drawing Viewport (8 cols) */}
        <div className="lg:col-span-8 lg:sticky lg:top-20">
          <CadBlueprintCanvas
            component={activeComponent}
            lifoParams={lifoParams}
            fifoParams={fifoParams}
            flangeParams={flangeParams}
            gearParams={gearParams}
            shaftParams={shaftParams}
            bracketParams={bracketParams}
          />
        </div>
      </div>
    </div>
  );
}
