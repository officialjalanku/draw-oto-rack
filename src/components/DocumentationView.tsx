import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import type {
  ComponentId,
  FlangeParams,
  LBracketParams,
  RackingSystemParams,
  SpurGearParams,
  SteppedShaftParams,
} from '../types/cad';
import { generatePythonScriptByComponent } from '../utils/pythonGenerators';
import { downloadTextFile } from '../utils/zipExport';

interface ApiEntry {
  name: string;
  signature: string;
  module: string;
  description: string;
  params: { name: string; type: string; desc: string }[];
}

const API_DOCS: ApiEntry[] = [
  {
    name: 'AcadEngine',
    signature: 'AcadEngine(auto_launch: bool = False)',
    module: 'acad_connector.py',
    description:
      'Kelas utama untuk menyambungkan Python ke sesi AutoCAD aktif via COM ActiveX dengan dukungan auto-retry RPC dan konversi koordinat VARIANT.',
    params: [
      { name: 'auto_launch', type: 'bool', desc: 'Jika True, otomatis membuka AutoCAD bila belum aktif.' },
      { name: 'pick_point_in_autocad()', type: 'Tuple[float, float]', desc: 'Meminta user mengklik titik koordinat di layar AutoCAD.' },
      { name: 'ensure_layer(name, color_index, linetype)', type: 'AcadLayer', desc: 'Membuat atau mengatur layer, warna ACI, dan tipe garis (CENTER/DASHED).' },
    ],
  },
  {
    name: 'build_pallet_rack_array',
    signature:
      'build_pallet_rack_array(engine, origin_x=0, origin_y=0, depth_pallet=1000, length_pallet=1200, d1=200, d2=50, array_dimensi=1450, pallet_count_per_row=4, array_rows=2, array_mode="leader")',
    module: 'mechanical_components.py',
    description:
      'Menggambar susunan pallet otomatis dengan validasi D1 >= 200 mm, D2 >= 50 mm, ArrayRectangular vertikal sesuai Array Dimensi, serta dimensi otomatis Depth Pallet, Length Pallet, D1, D2, Array Dimensi, Total Dimensi, dan Total Dimensi Array.',
    params: [
      { name: 'depth_pallet', type: 'float', desc: 'Lebar arah sumbu X tiap pallet (mm).' },
      { name: 'length_pallet', type: 'float', desc: 'Panjang arah sumbu Y tiap pallet (mm).' },
      { name: 'd1', type: 'float', desc: 'Jarak celah primer (minimal 200 mm).' },
      { name: 'd2', type: 'float', desc: 'Jarak celah back-to-back (minimal 50 mm).' },
      { name: 'array_dimensi', type: 'float', desc: 'Jarak pitch perintah Array vertikal AutoCAD (>= length_pallet).' },
    ],
  },
  {
    name: 'build_racking_system',
    signature:
      'build_racking_system(engine, origin_x=0, origin_y=0, system_type="LIFO", pallet_deep_count=5, depth_pallet=1000, length_pallet=1200, d1=200, d2=50, array_dimensi=1350, mpu_size=80, span_beam=1350, first_frame_depth=1300, other_frame_depth=1200, spacer_dim=1200, aisle_rows=2, pallet_height=1500, pallet_load_kg=1000, level_count=4, include_section_details=True)',
    module: 'mechanical_components.py',
    description:
      'Menggambar Racking System LIFO / FIFO lengkap dengan Denah (Top View) + Potongan Detail (Pallet Size & Load isometrik, Front View First/Other Frame, Side View HPL) dengan tiang MPU 80 (80x60x1.5 mm) serta bracing Horizontal + Diagonal L500/L600 mengikuti tinggi frame.',
    params: [
      { name: 'system_type', type: 'str', desc: 'Pilihan sistem rak: "LIFO" atau "FIFO".' },
      { name: 'pallet_deep_count', type: 'int', desc: 'Jumlah pallet deep per bay (LIFO 2–60, FIFO 3–60).' },
      { name: 'aisle_rows', type: 'int', desc: 'Jumlah baris array vertikal denah (1–50 baris).' },
      { name: 'pallet_height, level_count', type: 'float, int', desc: 'Tinggi pallet (default 1500 mm) dan jumlah level HPL ke atas (1–12); bracing 115(fix)/L500/L600 otomatis menyesuaikan tinggi rack.' },
      { name: 'd1, d2', type: 'float', desc: 'Celah antar pallet sesuai aturan Pallet Array (D1 >= 200 mm, D2 >= 50 mm).' },
      { name: 'mpu_size', type: 'float', desc: 'Lebar profil tiang upright standar MPU 11 (80 mm; 80x60.0x1.5 mm, pitch 50 mm).' },
      { name: 'span_beam', type: 'float', desc: 'Lebar dalam (inner) antar upright frame (minimal length_pallet + 150 mm, default 1350 mm).' },
    ],
  },
  {
    name: 'build_flange',
    signature:
      'build_flange(engine, cx=0, cy=0, outer_diameter=220, bore_diameter=60, pcd=170, bolt_count=8, bolt_hole_diameter=18, hub_diameter=105)',
    module: 'mechanical_components.py',
    description:
      'Menggambar flange mekanikal dengan lingkaran OD, Hub, Bore, centerline PCD, serta pola lubang baut otomatis menggunakan metode AutoCAD ArrayPolar.',
    params: [
      { name: 'outer_diameter', type: 'float', desc: 'Diameter luar flange (mm).' },
      { name: 'pcd', type: 'float', desc: 'Pitch Circle Diameter posisi baut (mm).' },
      { name: 'bolt_count', type: 'int', desc: 'Jumlah lubang baut yang didistribusikan 360 derajat.' },
    ],
  },
  {
    name: 'build_spur_gear',
    signature:
      'build_spur_gear(engine, cx=0, cy=0, module=4.0, teeth=24, bore_diameter=28, keyway_width=8, keyway_depth=3.3)',
    module: 'mechanical_components.py',
    description:
      'Menghasilkan profil gigi roda gigi lurus tertutup (LightWeightPolyline), lingkaran pitch, lubang poros, dan alur pasak (keyway).',
    params: [
      { name: 'module', type: 'float', desc: 'Modul standar metrik roda gigi (m = Pitch Diameter / Z).' },
      { name: 'teeth', type: 'int', desc: 'Jumlah gigi roda gigi (Z).' },
    ],
  },
  {
    name: 'build_stepped_shaft',
    signature:
      'build_stepped_shaft(engine, origin_x=0, origin_y=0, total_length=260, d1=30, l1=70, d2=45, l2=110, d3=35, chamfer=2, keyway_length=55)',
    module: 'mechanical_components.py',
    description:
      'Menggambar tampak samping poros bertingkat 3 tingkat lengkap dengan chamfer ujung, garis bahu, sumbu simetri, alur pasak, dan dimensi berurutan.',
    params: [
      { name: 'total_length', type: 'float', desc: 'Panjang total poros (L3 = total_length - l1 - l2).' },
      { name: 'd1, d2, d3', type: 'float', desc: 'Diameter masing-masing tingkat poros (mm).' },
    ],
  },
  {
    name: 'build_l_bracket',
    signature:
      'build_l_bracket(engine, origin_x=0, origin_y=0, base_length=140, vertical_height=120, width=80, thickness=12, hole_diameter=14, hole_count_per_leg=2, gusset_size=55)',
    module: 'mechanical_components.py',
    description:
      'Menggambar proyeksi ortogonal bracket siku (tampak samping dengan rusuk penguat gusset dan tampak atas dengan lubang baut).',
    params: [
      { name: 'gusset_size', type: 'float', desc: 'Ukuran rusuk segitiga penguat sudut dalam (mm).' },
      { name: 'hole_count_per_leg', type: 'int', desc: 'Jumlah lubang baut pada kaki mounting.' },
    ],
  },
];

const LAYER_STANDARDS = [
  { layer: 'PALLET_OBJ', aci: '3 (Hijau)', linetype: 'Continuous', usage: 'Kontur persegi panjang pallet' },
  { layer: 'RACK_FRAME', aci: '4 (Cyan)', linetype: 'Continuous', usage: 'Upright Frame & Tiang MPU 11 (80×60×1.5 mm) + Bracing Horizontal/Diagonal L500/L600' },
  { layer: 'RACK_BEAM', aci: '30 (Orange)', linetype: 'Continuous', usage: 'Beam Racking penumpu pallet' },
  { layer: 'RACK_ANCHOR', aci: '1 (Merah)', linetype: 'Continuous', usage: 'Baseplate & baut angkur tiang upright' },
  { layer: 'PALLET_DIM / RACK_DIM', aci: '7 (Putih)', linetype: 'Continuous', usage: 'Dimensi First Frame, Spacer, Span Beam, Total' },
  { layer: 'MECH_OBJ / GEAR_OBJ', aci: '3 (Hijau)', linetype: 'Continuous', usage: 'Garis objek utama komponen mekanikal' },
  { layer: 'MECH_CENTER / RACK_CENTER', aci: '4 / 7', linetype: 'CENTER', usage: 'Garis sumbu simetri dan Pitch Circle (PCD)' },
  { layer: 'BRACKET_HIDDEN', aci: '4 (Cyan)', linetype: 'DASHED', usage: 'Garis tersembunyi pada proyeksi ortogonal' },
];

interface DocumentationViewProps {
  activeComponent: ComponentId;
  onSelectComponent: (c: ComponentId) => void;
  lifoParams: RackingSystemParams;
  fifoParams: RackingSystemParams;
  flangeParams: FlangeParams;
  gearParams: SpurGearParams;
  shaftParams: SteppedShaftParams;
  bracketParams: LBracketParams;
}

const SCRIPT_COMPONENT_OPTIONS: { id: ComponentId; label: string }[] = [
  { id: 'lifo-rack', label: 'LIFO System' },
  { id: 'fifo-rack', label: 'FIFO System' },
  { id: 'flange', label: 'Flange Berlubang' },
  { id: 'spur-gear', label: 'Spur Gear' },
  { id: 'stepped-shaft', label: 'Poros Bertingkat' },
  { id: 'l-bracket', label: 'L-Bracket' },
];

export default function DocumentationView({
  activeComponent,
  onSelectComponent,
  lifoParams,
  fifoParams,
  flangeParams,
  gearParams,
  shaftParams,
  bracketParams,
}: DocumentationViewProps) {
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const currentParams = useMemo(() => {
    switch (activeComponent) {
      case 'lifo-rack':
        return lifoParams;
      case 'fifo-rack':
        return fifoParams;
      case 'flange':
        return flangeParams;
      case 'spur-gear':
        return gearParams;
      case 'stepped-shaft':
        return shaftParams;
      case 'l-bracket':
        return bracketParams;
    }
  }, [activeComponent, lifoParams, fifoParams, flangeParams, gearParams, shaftParams, bracketParams]);

  const pythonCode = useMemo(
    () => generatePythonScriptByComponent(activeComponent, currentParams),
    [activeComponent, currentParams]
  );

  const scriptFilename = `autocad_${activeComponent.replace('-', '_')}.py`;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(pythonCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const filteredDocs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return API_DOCS;
    return API_DOCS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.module.toLowerCase().includes(q)
    );
  }, [query]);

  return (
    <div className="space-y-8">
      {/* Header + Search */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Dokumentasi Teknis & Referensi API
          </h1>
          <p className="text-sm text-slate-600">
            Referensi fungsi Python, standar layer AutoCAD, script siap jalan sesuai parameter Workbench, dan spesifikasi aturan gambar teknik.
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari fungsi atau parameter..."
            aria-label="Cari dokumentasi API"
            className="w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
          />
        </div>
      </section>

      {/* Live Generated Python Script Panel (moved from Workbench) */}
      <section
        data-testid="docs-python-script-panel"
        className="bg-white border border-slate-200 rounded-lg overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {SCRIPT_COMPONENT_OPTIONS.map((opt) => {
              const isSelected = activeComponent === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectComponent(opt.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900 font-mono truncate">
              {scriptFilename}
            </h2>
            <p className="text-xs text-slate-500">
              Script Python siap jalan — buka AutoCAD lalu jalankan script ini di Windows.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Tersalin' : 'Salin Script'}
            </button>
            <button
              type="button"
              onClick={() => downloadTextFile(scriptFilename, pythonCode)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-blue-700 text-xs font-medium text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh .py
            </button>
          </div>
        </div>
        <pre className="p-4 bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[420px]">
          <code>{pythonCode}</code>
        </pre>
      </section>

      {/* Sketch Blueprint Specification */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Spesifikasi Aturan Tata Letak Pallet & Array
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Berdasarkan sketsa referensi teknik yang dilampirkan, modul{' '}
            <code className="font-mono text-slate-900">build_pallet_rack_array</code> menerapkan
            validasi otomatis sebelum mengirim perintah ke AutoCAD ModelSpace:
          </p>
          <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
            <li>
              <span className="font-mono font-semibold text-slate-900">D1 (min 200 mm)</span> —
              Jarak celah primer antar kelompok pallet (aisle / ruang manuver forklift).
            </li>
            <li>
              <span className="font-mono font-semibold text-slate-900">D2 (min 50 mm)</span> —
              Jarak celah sekunder back-to-back pada pasangan rak tengah.
            </li>
            <li>
              <span className="font-mono font-semibold text-slate-900">
                Depth Pallet & length Pallet
              </span>{' '}
              — Dimasukkan manual sesuai dimensi aktual pallet (contoh: 1000 × 1200 mm).
            </li>
            <li>
              <span className="font-mono font-semibold text-slate-900">Array Dimensi</span> —
              Menggunakan metode <code className="font-mono">ArrayRectangular</code> AutoCAD dengan
              jarak pitch vertikal yang diinput manual (minimal sama dengan{' '}
              <code className="font-mono">length Pallet</code>).
            </li>
            <li>
              <span className="font-mono font-semibold text-slate-900">Total Dimensi</span> —
              Dihitung otomatis: <code className="font-mono">4 × Depth + 2 × D1 + D2</code> untuk
              konfigurasi 4 pallet per baris.
            </li>
            <li>
              <span className="font-mono font-semibold text-slate-900">Total Dimensi Array</span>{' '}
              — Tinggi keseluruhan bentangan array vertikal:{' '}
              <code className="font-mono">(Baris - 1) × Array Dimensi + length Pallet</code>.
            </li>
          </ul>
        </div>
        <div className="lg:col-span-5 bg-[#161D24] border border-slate-800 rounded-md p-3">
          <img
            src="/assets/aistudio/image_e18b0145.png"
            alt="Referensi sketsa dimensi pallet array AutoCAD"
            referrerPolicy="no-referrer"
            className="w-full h-auto rounded object-contain"
          />
        </div>
      </section>

      {/* API Reference Cards */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Referensi Fungsi Python</h2>
        {filteredDocs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
            Tidak ditemukan fungsi yang cocok dengan "{query}".
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDocs.map((api) => (
              <article
                key={api.name}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-mono text-base font-semibold text-slate-900">{api.name}</h3>
                  <span className="font-mono text-xs text-slate-500">{api.module}</span>
                </div>
                <div className="bg-slate-900 text-slate-100 font-mono text-xs rounded-md px-3.5 py-2.5 overflow-x-auto">
                  {api.signature}
                </div>
                <p className="text-sm text-slate-600">{api.description}</p>
                <div className="border-t border-slate-200 pt-3">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-500 border-b border-slate-200">
                        <th className="py-1.5 pr-4 font-medium">Parameter / Metode</th>
                        <th className="py-1.5 pr-4 font-medium">Tipe</th>
                        <th className="py-1.5 font-medium">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {api.params.map((p) => (
                        <tr key={p.name}>
                          <td className="py-2 pr-4 font-mono text-slate-900">{p.name}</td>
                          <td className="py-2 pr-4 font-mono text-blue-700">{p.type}</td>
                          <td className="py-2 text-slate-600">{p.desc}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Layer Standards Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-base font-semibold text-slate-900">
            Standar Layer & AutoCAD Color Index (ACI)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/50">
                <th className="py-3 px-4">Nama Layer</th>
                <th className="py-3 px-4">Warna ACI</th>
                <th className="py-3 px-4">Tipe Garis</th>
                <th className="py-3 px-4">Penggunaan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {LAYER_STANDARDS.map((item) => (
                <tr key={item.layer}>
                  <td className="py-3 px-4 font-mono font-semibold text-slate-900">{item.layer}</td>
                  <td className="py-3 px-4 font-mono text-slate-700">{item.aci}</td>
                  <td className="py-3 px-4 font-mono text-slate-700">{item.linetype}</td>
                  <td className="py-3 px-4 text-slate-600">{item.usage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
