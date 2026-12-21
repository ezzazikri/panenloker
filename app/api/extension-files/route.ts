import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';

const EXTENSION_FILES = [
  { path: 'manifest.json', label: 'manifest.json', category: 'Manifest V3' },
  { path: 'registry/sites.js', label: 'registry/sites.js', category: 'Registry 12 Situs' },
  { path: 'background/background.js', label: 'background/background.js', category: 'Orkestrator Sesi' },
  { path: 'content/content-script.js', label: 'content/content-script.js', category: 'Engine Ekstraksi' },
  { path: 'content/adapters/linkedin.js', label: 'content/adapters/linkedin.js', category: 'Adapter LinkedIn' },
  { path: 'popup/popup.html', label: 'popup/popup.html', category: 'Popup UI' },
  { path: 'popup/popup.css', label: 'popup/popup.css', category: 'Popup UI' },
  { path: 'popup/popup.js', label: 'popup/popup.js', category: 'Popup UI' },
  { path: 'options/options.html', label: 'options/options.html', category: 'Pengaturan & Data' },
  { path: 'options/options.css', label: 'options/options.css', category: 'Pengaturan & Data' },
  { path: 'options/options.js', label: 'options/options.js', category: 'Pengaturan & Data' },
  { path: 'apps-script/Code.gs', label: 'apps-script/Code.gs', category: 'Google Apps Script' },
  { path: 'README.md', label: 'README.md', category: 'Dokumentasi' },
];

export async function GET() {
  const baseDir = path.join(process.cwd(), 'panenloker');
  const files = await Promise.all(
    EXTENSION_FILES.map(async (item) => {
      try {
        const fullPath = path.join(baseDir, item.path);
        const content = await fs.readFile(fullPath, 'utf-8');
        return {
          ...item,
          content,
          sizeBytes: Buffer.byteLength(content, 'utf-8'),
        };
      } catch {
        return {
          ...item,
          content: '',
          sizeBytes: 0,
        };
      }
    })
  );

  return NextResponse.json({ files });
}
