import { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { downloadModuleZip } from '../utils/zipExport';

interface InstallStep {
  id: string;
  number: string;
  title: string;
  summary: string;
  commands?: string;
  details: string[];
}

const INSTALL_STEPS: InstallStep[] = [
  {
    id: 'step-1',
    number: '01',
    title: 'Instal Python 3.10+ untuk Windows',
    summary:
      'Pastikan Python terinstal pada sistem Windows yang sama dengan AutoCAD Anda (COM automation hanya bekerja secara lokal di Windows).',
    commands: 'python --version\n# Output yang diharapkan: Python 3.10.x / 3.11.x / 3.12.x',
    details: [
      'Unduh installer resmi dari python.org (64-bit Windows installer).',
      'Saat instalasi, WAJIB centang opsi "Add python.exe to PATH" di halaman pertama.',
      'Pastikan Tkinter ikut terinstal (sudah aktif secara default pada installer resmi Windows).',
    ],
  },
  {
    id: 'step-2',
    number: '02',
    title: 'Ekstrak Paket Modul ke Folder Tetap',
    summary:
      'Letakkan seluruh file Python dan AutoLISP dalam satu folder kerja permanen agar AutoCAD selalu menemukan lokasinya.',
    commands: 'mkdir C:\\AutoCAD_PyStudio\ncd C:\\AutoCAD_PyStudio',
    details: [
      'Klik tombol Unduh Modul (.zip) lalu ekstrak ke C:\\AutoCAD_PyStudio.',
      'Pastikan file acad_connector.py, mechanical_components.py, acad_gui_palette.py, dan acad_pymenu.lsp berada sejajar di folder tersebut.',
    ],
  },
  {
    id: 'step-3',
    number: '03',
    title: 'Instal Library pywin32 (COM Interface)',
    summary:
      'Modul ini menggunakan win32com.client langsung dari pywin32 agar stabil di semua versi AutoCAD 2018 hingga 2026 tanpa bug comtypes.',
    commands: 'pip install -r C:\\AutoCAD_PyStudio\\requirements.txt\n# atau langsung:\npip install pywin32',
    details: [
      'Buka Command Prompt (CMD) atau PowerShell lalu jalankan perintah di atas.',
      'Uji import modul dengan menjalankan: python -c "import win32com.client; print(\'OK\')"',
    ],
  },
  {
    id: 'step-4',
    number: '04',
    title: 'Daftarkan Trusted Path & Startup Suite di AutoCAD',
    summary:
      'Agar perintah PYMENU otomatis aktif setiap kali Anda membuka AutoCAD tanpa peringatan keamanan berulang.',
    commands: 'OPTIONS -> Files -> Trusted Locations -> Add: C:\\AutoCAD_PyStudio',
    details: [
      'Buka aplikasi AutoCAD dan buka satu gambar baru (.dwg).',
      'Ketik OPTIONS pada command bar, masuk tab Files -> Trusted Locations, tambahkan C:\\AutoCAD_PyStudio.',
      'Ketik APPLOAD pada command bar AutoCAD, arahkan ke C:\\AutoCAD_PyStudio\\acad_pymenu.lsp, lalu klik Load.',
      'Tambahkan acad_pymenu.lsp ke bagian Startup Suite (tombol Contents...) agar otomatis termuat setiap AutoCAD dibuka.',
    ],
  },
  {
    id: 'step-5',
    number: '05',
    title: 'Jalankan Menu Otomasi Langsung dari AutoCAD',
    summary:
      'Panggil antarmuka visual Python langsung dari baris perintah AutoCAD dan mulai menggambar komponen mekanikal atau pallet array.',
    commands: 'PYMENU\n# Perintah pintasan lain:\nPYLIFO | PYFIFO | PYFLANGE | PYGEAR | PYSHAFT',
    details: [
      'Ketik PYMENU di Command Line AutoCAD lalu tekan Enter.',
      'Jendela AutoCAD PyStudio Menu akan muncul mengambang di atas AutoCAD.',
      'Gunakan tombol "Klik di AutoCAD" untuk memilih titik koordinat sisip, atur parameter, lalu klik Gambar di AutoCAD.',
    ],
  },
];

const TROUBLESHOOTING = [
  {
    symptom: 'Error: (-2147221021, "Operation unavailable") atau AcadConnectionError',
    cause: 'AutoCAD belum dijalankan atau tidak ada dokumen .dwg yang sedang terbuka (masih di Start Tab).',
    fix: 'Buka aplikasi AutoCAD dan buka minimal satu file .dwg (Drawing1.dwg) sebelum menjalankan script.',
  },
  {
    symptom: 'Error: RPC_E_CALL_REJECTED (-2147418111)',
    cause: 'AutoCAD sedang berada di dalam perintah aktif (misal sedang mengetik command atau membuka dialog modal).',
    fix: 'Tekan ESC dua kali di jendela AutoCAD. Modul acad_connector.py juga sudah dilengkapi auto-retry 10x.',
  },
  {
    symptom: 'Ketik PYMENU muncul "Unknown command"',
    cause: 'File acad_pymenu.lsp belum dimuat melalui APPLOAD atau folder *PYSTUDIO-DIR* berbeda.',
    fix: 'Jalankan APPLOAD -> pilih acad_pymenu.lsp, lalu pastikan variabel *PYSTUDIO-DIR* di baris 5 sesuai lokasi folder Anda.',
  },
  {
    symptom: 'Perintah PYMENU tidak merespons saat memanggil pythonw.exe',
    cause: 'PATH Python Windows belum terdaftar di Environment Variables.',
    fix: 'Ganti *PYTHON-EXE* di acad_pymenu.lsp dengan path lengkap, misal "C:\\\\Users\\\\Nama\\\\AppData\\\\Local\\\\Programs\\\\Python\\\\Python312\\\\pythonw.exe".',
  },
];

const STORAGE_KEY = 'autocad_pystudio_install_progress_v1';

export default function InstallGuideView() {
  const [completed, setCompleted] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(completed));
    } catch {
      // Ignore storage quota errors
    }
  }, [completed]);

  const completedCount = INSTALL_STEPS.filter((s) => completed[s.id]).length;

  const toggleStep = (id: string) => {
    setCompleted((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copyCmd = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Panduan Instalasi Langkah Demi Langkah
          </h1>
          <p className="text-sm text-slate-600">
            Ikuti 5 langkah terstruktur berikut untuk memasang modul Python dan mengintegrasikan
            perintah <span className="font-mono font-medium text-slate-900">PYMENU</span> ke
            AutoCAD Desktop (Windows 10/11, AutoCAD 2018–2026).
          </p>
        </div>

        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <span className="block text-xs text-slate-500">Progres Instalasi</span>
            <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
              {completedCount} / {INSTALL_STEPS.length} langkah
            </span>
          </div>
          <button
            type="button"
            onClick={() => downloadModuleZip()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Unduh Paket (.zip)
          </button>
        </div>
      </section>

      {/* Steps List */}
      <section className="space-y-4">
        {INSTALL_STEPS.map((step) => {
          const isDone = !!completed[step.id];
          return (
            <article
              key={step.id}
              className={`bg-white border rounded-lg p-5 transition-colors ${
                isDone ? 'border-emerald-300 bg-emerald-50/20' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                      {step.number}.
                    </span>
                    <h2 className="text-base font-semibold text-slate-900">{step.title}</h2>
                  </div>
                  <p className="text-sm text-slate-600">{step.summary}</p>
                  <ul className="space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                    {step.details.map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                  </ul>
                  {step.commands && (
                    <div className="relative bg-[#0F172A] rounded-md p-3.5 pr-20 font-mono text-xs text-slate-100 overflow-x-auto">
                      <pre>{step.commands}</pre>
                      <button
                        type="button"
                        onClick={() => copyCmd(step.id, step.commands!)}
                        className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 text-slate-200 hover:bg-slate-700 text-[11px] font-sans font-medium"
                      >
                        {copiedId === step.id ? (
                          <Check className="w-3 h-3 text-emerald-400" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        {copiedId === step.id ? 'Disalin' : 'Salin'}
                      </button>
                    </div>
                  )}
                </div>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none shrink-0 pt-1">
                  <input
                    type="checkbox"
                    checked={isDone}
                    onChange={() => toggleStep(step.id)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span>Tandai selesai</span>
                </label>
              </div>
            </article>
          );
        })}
      </section>

      {/* Troubleshooting Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50">
          <h2 className="text-base font-semibold text-slate-900">
            Pemecahan Masalah (Troubleshooting COM & AutoLISP)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 bg-slate-50/50">
                <th className="py-3 px-4">Gejala / Pesan Error</th>
                <th className="py-3 px-4">Penyebab Umum</th>
                <th className="py-3 px-4">Solusi Cepat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {TROUBLESHOOTING.map((row, idx) => (
                <tr key={idx} className="hover:bg-slate-50/70">
                  <td className="py-3 px-4 font-mono text-xs text-slate-900 align-top">
                    {row.symptom}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 align-top">{row.cause}</td>
                  <td className="py-3 px-4 text-xs text-slate-800 align-top">{row.fix}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
