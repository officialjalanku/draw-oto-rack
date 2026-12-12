import { useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderTree, MousePointerClick } from 'lucide-react';
import { MODULE_BUNDLE_FILES } from '../utils/pythonModuleBundle';
import { downloadModuleZip, downloadTextFile } from '../utils/zipExport';

export default function AutocadModuleView() {
  const [selectedId, setSelectedId] = useState(MODULE_BUNDLE_FILES[2].id); // acad_gui_palette.py
  const [copied, setCopied] = useState(false);

  const selectedFile =
    MODULE_BUNDLE_FILES.find((f) => f.id === selectedId) ?? MODULE_BUNDLE_FILES[0];

  const handleCopy = async () => {
    await navigator.clipboard.writeText(selectedFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-8">
      {/* Intro + Native AutoCAD Workflow Architecture */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="space-y-1">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Modul Antarmuka Langsung di AutoCAD
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Selain script per-komponen, paket ini menyertakan modul desktop Python (
              <code className="font-mono text-slate-800">acad_gui_palette.py</code>) yang terhubung
              langsung ke aplikasi AutoCAD aktif melalui ActiveX COM serta loader AutoLISP (
              <code className="font-mono text-slate-800">acad_pymenu.lsp</code>) agar menu bisa
              dipanggil langsung dari Command Line AutoCAD.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="border border-slate-200 rounded-md p-4 bg-slate-50 space-y-1.5">
              <h2 className="text-sm font-semibold text-slate-900">Perintah Langsung AutoCAD</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Setelah dimuat via <span className="font-mono font-medium">APPLOAD</span>, cukup
                ketik <span className="font-mono font-medium text-blue-700">PYMENU</span>,{' '}
                <span className="font-mono font-medium text-blue-700">PYLIFO</span>,{' '}
                <span className="font-mono font-medium text-blue-700">PYFIFO</span>,{' '}
                <span className="font-mono font-medium text-blue-700">PYFLANGE</span>, atau{' '}
                <span className="font-mono font-medium text-blue-700">PYGEAR</span> di AutoCAD.
              </p>
            </div>
            <div className="border border-slate-200 rounded-md p-4 bg-slate-50 space-y-1.5">
              <h2 className="text-sm font-semibold text-slate-900">Klik Titik Sisip di Layar</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tombol <span className="font-medium">Klik di AutoCAD</span> memanggil{' '}
                <span className="font-mono">doc.Utility.GetPoint()</span> sehingga Anda bisa
                menentukan posisi gambar langsung dari kursor AutoCAD.
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => downloadModuleZip()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Unduh Semua File Modul (.zip)
            </button>
            <span className="text-xs text-slate-500">
              Berisi 5 file siap ekstrak ke C:\AutoCAD_PyStudio
            </span>
          </div>
        </div>

        {/* Visual Representation of the Floating Palette inside AutoCAD */}
        <div className="lg:col-span-5 bg-[#161D24] border border-slate-800 rounded-lg p-5 text-slate-100 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <span className="text-xs font-medium text-slate-300">
              Pratinjau Jendela Palette di AutoCAD
            </span>
            <span className="text-[11px] font-mono text-slate-400">Always on Top</span>
          </div>

          <div className="bg-[#0F172A] border border-slate-700 rounded-md p-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-semibold text-white">AutoCAD PyStudio Menu</span>
              <span className="text-[11px] text-slate-400">Selalu di Atas</span>
            </div>
            <div className="flex items-center justify-between gap-2 bg-slate-800/70 rounded px-2.5 py-2">
              <span className="text-slate-300">Titik Sisip:</span>
              <span className="font-mono text-slate-100 tabular-nums">X: 0.0 · Y: 0.0</span>
              <span className="inline-flex items-center gap-1 bg-slate-700 px-2 py-1 rounded text-[11px] text-white">
                <MousePointerClick className="w-3 h-3" />
                Klik CAD
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1 text-center font-medium text-[11px]">
              <div className="bg-orange-600 text-white py-1.5 rounded">LIFO / FIFO</div>
              <div className="bg-slate-800 text-slate-400 py-1.5 rounded">Flange</div>
              <div className="bg-slate-800 text-slate-400 py-1.5 rounded">Gear</div>
              <div className="bg-slate-800 text-slate-400 py-1.5 rounded">Shaft</div>
            </div>
            <div className="space-y-1.5 text-slate-300 font-mono text-[11px] tabular-nums">
              <div className="flex justify-between">
                <span>Depth / Length Pallet</span>
                <span className="text-white">1000 × 1200 mm</span>
              </div>
              <div className="flex justify-between">
                <span>D1 (min 200) / D2 (min 50)</span>
                <span className="text-white">200 / 50 mm</span>
              </div>
              <div className="flex justify-between">
                <span>Span Beam Inner / MPU</span>
                <span className="text-white">1350 / 95 mm</span>
              </div>
              <div className="flex justify-between pt-1 border-t border-slate-800 text-emerald-400 font-semibold">
                <span>Total Panjang LIFO</span>
                <span>5450 mm</span>
              </div>
            </div>
          </div>

          <div className="bg-black/50 border border-slate-800 rounded px-3 py-2 font-mono text-[11px] text-slate-300">
            Command: <span className="text-emerald-400">PYMENU</span> ↵
          </div>
        </div>
      </section>

      {/* File Explorer + Source Code Viewer */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center gap-2">
            <FolderTree className="w-4 h-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">Struktur Paket Modul</h2>
          </div>
          <div className="divide-y divide-slate-200">
            {MODULE_BUNDLE_FILES.map((file) => {
              const active = file.id === selectedId;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedId(file.id)}
                  className={`w-full text-left px-4 py-3 transition-colors space-y-1 ${
                    active ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-mono text-xs font-semibold text-slate-900">
                      <FileCode2 className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                      {file.filename}
                    </span>
                    <span className="text-[11px] text-slate-500 uppercase">{file.language}</span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{file.title}</p>
                </button>
              );
            })}
          </div>
        </aside>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50">
            <div className="min-w-0">
              <h3 className="font-mono text-sm font-semibold text-slate-900">
                {selectedFile.filename}
              </h3>
              <p className="text-xs text-slate-600">{selectedFile.description}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Tersalin' : 'Salin'}
              </button>
              <button
                type="button"
                onClick={() => downloadTextFile(selectedFile.filename, selectedFile.content)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh File
              </button>
            </div>
          </div>
          <pre className="p-4 bg-[#0F172A] text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[540px]">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
