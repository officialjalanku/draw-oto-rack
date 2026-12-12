import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import type {
  ActiveTab,
  ComponentId,
  FlangeParams,
  LBracketParams,
  RackingSystemParams,
  SavedPreset,
  SpurGearParams,
  SteppedShaftParams,
} from './types/cad';
import {
  DEFAULT_BRACKET_PARAMS,
  DEFAULT_FIFO_RACK_PARAMS,
  DEFAULT_FLANGE_PARAMS,
  DEFAULT_GEAR_PARAMS,
  DEFAULT_LIFO_RACK_PARAMS,
  DEFAULT_SHAFT_PARAMS,
} from './utils/cadValidation';
import { generatePythonScriptByComponent } from './utils/pythonGenerators';
import { downloadModuleZip } from './utils/zipExport';
import WorkbenchView from './components/WorkbenchView';
import AutocadModuleView from './components/AutocadModuleView';
import InstallGuideView from './components/InstallGuideView';
import DocumentationView from './components/DocumentationView';

const PRESETS_STORAGE_KEY = 'autocad_pystudio_presets_v1';

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'workbench', label: 'Workbench' },
  { id: 'module', label: 'Modul AutoCAD' },
  { id: 'install', label: 'Instalasi' },
  { id: 'docs', label: 'Dokumentasi' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('workbench');
  const [activeComponent, setActiveComponent] = useState<ComponentId>('lifo-rack');

  const [lifoParams, setLifoParams] = useState<RackingSystemParams>(DEFAULT_LIFO_RACK_PARAMS);
  const [fifoParams, setFifoParams] = useState<RackingSystemParams>(DEFAULT_FIFO_RACK_PARAMS);
  const [flangeParams, setFlangeParams] = useState<FlangeParams>(DEFAULT_FLANGE_PARAMS);
  const [gearParams, setGearParams] = useState<SpurGearParams>(DEFAULT_GEAR_PARAMS);
  const [shaftParams, setShaftParams] = useState<SteppedShaftParams>(DEFAULT_SHAFT_PARAMS);
  const [bracketParams, setBracketParams] = useState<LBracketParams>(DEFAULT_BRACKET_PARAMS);

  const [presets, setPresets] = useState<SavedPreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedPreset[];
        const cleaned = parsed.filter((p) => (p.component as string) !== 'pallet-array');
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      // Fallback to default seed presets
    }
    return [
      {
        id: 'seed-lifo-rack',
        name: 'LIFO 5-Deep (Array Frame Menyatu)',
        component: 'lifo-rack',
        createdAt: '2026-12-11',
        data: DEFAULT_LIFO_RACK_PARAMS,
      },
      {
        id: 'seed-flange-dn65',
        name: 'Flange DN65 PN16 (8 Baut)',
        component: 'flange',
        createdAt: '2026-12-11',
        data: DEFAULT_FLANGE_PARAMS,
      },
    ];
  });

  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(presets));
    } catch {
      // Ignore storage write error
    }
  }, [presets]);

  const handleSavePreset = (name: string) => {
    const dataMap = {
      'lifo-rack': lifoParams,
      'fifo-rack': fifoParams,
      flange: flangeParams,
      'spur-gear': gearParams,
      'stepped-shaft': shaftParams,
      'l-bracket': bracketParams,
    };
    const next: SavedPreset = {
      id: `preset-${Date.now()}`,
      name,
      component: activeComponent,
      createdAt: new Date().toISOString().slice(0, 10),
      data: dataMap[activeComponent],
    };
    setPresets((prev) => [next, ...prev]);
  };

  const handleLoadPreset = (preset: SavedPreset) => {
    setActiveComponent(preset.component);
    if (preset.component === 'lifo-rack') {
      setLifoParams({ ...DEFAULT_LIFO_RACK_PARAMS, ...(preset.data as Partial<RackingSystemParams>) });
    }
    if (preset.component === 'fifo-rack') {
      setFifoParams({ ...DEFAULT_FIFO_RACK_PARAMS, ...(preset.data as Partial<RackingSystemParams>) });
    }
    if (preset.component === 'flange') setFlangeParams(preset.data as FlangeParams);
    if (preset.component === 'spur-gear') setGearParams(preset.data as SpurGearParams);
    if (preset.component === 'stepped-shaft') setShaftParams(preset.data as SteppedShaftParams);
    if (preset.component === 'l-bracket') setBracketParams(preset.data as LBracketParams);
  };

  const handleDeletePreset = (id: string) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
  };

  const getComponentParams = (comp: ComponentId) =>
    comp === 'lifo-rack'
      ? lifoParams
      : comp === 'fifo-rack'
      ? fifoParams
      : comp === 'flange'
      ? flangeParams
      : comp === 'spur-gear'
      ? gearParams
      : comp === 'stepped-shaft'
      ? shaftParams
      : bracketParams;

  const handleDownloadBundle = async () => {
    const activeData = getComponentParams(activeComponent);
    const scriptContent = generatePythonScriptByComponent(activeComponent, activeData);
    await downloadModuleZip({
      filename: `custom_${activeComponent.replace('-', '_')}.py`,
      content: scriptContent,
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="md:sticky md:top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 md:py-0 md:h-16 flex flex-wrap md:flex-nowrap items-center justify-between gap-x-8 gap-y-2">
          {/* Zone 1: Single-line Wordmark */}
          <a
            href="#workbench"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('workbench');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            AutoCAD PyStudio
          </a>

          {/* Zone 2: 4 single-line text nav links */}
          <nav className="order-3 md:order-2 w-full md:w-auto flex items-center justify-between md:justify-start gap-3 sm:gap-7 border-t border-slate-100 pt-2 md:border-t-0 md:pt-0">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`text-xs sm:text-sm font-medium transition-colors py-1 border-b-2 whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-blue-700 border-blue-700'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary CTA */}
          <div className="order-2 md:order-3 flex items-center shrink-0">
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 rounded-md bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Unduh Modul .zip</span>
              <span className="sm:hidden">Unduh .zip</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'workbench' && (
          <WorkbenchView
            activeComponent={activeComponent}
            onSelectComponent={setActiveComponent}
            lifoParams={lifoParams}
            setLifoParams={setLifoParams}
            fifoParams={fifoParams}
            setFifoParams={setFifoParams}
            flangeParams={flangeParams}
            setFlangeParams={setFlangeParams}
            gearParams={gearParams}
            setGearParams={setGearParams}
            shaftParams={shaftParams}
            setShaftParams={setShaftParams}
            bracketParams={bracketParams}
            setBracketParams={setBracketParams}
            presets={presets}
            onSavePreset={handleSavePreset}
            onLoadPreset={handleLoadPreset}
            onDeletePreset={handleDeletePreset}
          />
        )}
        {activeTab === 'module' && <AutocadModuleView />}
        {activeTab === 'install' && <InstallGuideView />}
        {activeTab === 'docs' && (
          <DocumentationView
            activeComponent={activeComponent}
            onSelectComponent={setActiveComponent}
            lifoParams={lifoParams}
            fifoParams={fifoParams}
            flangeParams={flangeParams}
            gearParams={gearParams}
            shaftParams={shaftParams}
            bracketParams={bracketParams}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>AutoCAD PyStudio · Otomasi Gambar Teknik Python & AutoLISP</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setActiveTab('install')}
              className="hover:text-slate-900 transition-colors"
            >
              Panduan Instalasi
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('docs')}
              className="hover:text-slate-900 transition-colors"
            >
              Referensi API
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
