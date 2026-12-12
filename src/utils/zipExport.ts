import JSZip from 'jszip';
import { MODULE_BUNDLE_FILES } from './pythonModuleBundle';

export async function downloadModuleZip(customScript?: {
  filename: string;
  content: string;
}): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder('AutoCAD_PyStudio');
  if (!folder) return;

  for (const file of MODULE_BUNDLE_FILES) {
    folder.file(file.filename, file.content);
  }

  if (customScript) {
    folder.file(customScript.filename, customScript.content);
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'AutoCAD_PyStudio_Module.zip';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
