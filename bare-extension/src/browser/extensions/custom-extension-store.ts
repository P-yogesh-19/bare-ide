import { injectable } from 'inversify';
import { BareExtensionMetadata } from './extension-registry';

export interface CustomExtensionFile {
  mime: string;
  data: Uint8Array;
}

export interface CustomExtensionRecord {
  id: string;
  metadata: BareExtensionMetadata;
  entryHtmlPath: string;
  files: Record<string, CustomExtensionFile>;
  installedAt: number;
}

const DB_NAME = 'bare_ide_custom_extensions_v1';
const STORE_NAME = 'extensions';
const BUILTIN_IDS = new Set([
  'circuit-bench',
  'pinout-reference',
  'espconnect-tools',
  'memory-visualizer',
]);

const DEFAULT_CUSTOM_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48" fill="none">
  <rect x="2" y="2" width="44" height="44" rx="10" fill="#18222c" stroke="#38bdf8" stroke-width="1.8"/>
  <path d="M16 18h6v-3a3 3 0 1 1 6 0v3h4a2 2 0 0 1 2 2v5h-3a3 3 0 1 0 0 6h3v5a2 2 0 0 1-2 2H16a2 2 0 0 1-2-2V20a2 2 0 0 1 2-2z" fill="#38bdf8" fill-opacity="0.2" stroke="#38bdf8" stroke-width="1.8" stroke-linejoin="round"/>
</svg>`;

function guessMime(path: string): string {
  const lower = path.toLowerCase();
  if (lower.endsWith('.html') || lower.endsWith('.htm')) return 'text/html';
  if (lower.endsWith('.js') || lower.endsWith('.mjs')) return 'application/javascript';
  if (lower.endsWith('.css')) return 'text/css';
  if (lower.endsWith('.json')) return 'application/json';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'application/octet-stream';
}

function sanitizeId(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const id = cleaned || `custom-ext-${Date.now()}`;
  return BUILTIN_IDS.has(id) ? `${id}-custom` : id;
}

function stripCommonRoot(paths: string[]): string {
  if (paths.length === 0) return '';
  const manifest = paths.find((p) => p.toLowerCase().endsWith('/bare-extension.json') || p.toLowerCase() === 'bare-extension.json');
  if (manifest && manifest.includes('/')) {
    return manifest.slice(0, manifest.lastIndexOf('/') + 1);
  }
  const firstSlash = paths[0].indexOf('/');
  if (firstSlash > 0) {
    const prefix = paths[0].slice(0, firstSlash + 1);
    if (paths.every((p) => p.startsWith(prefix))) {
      return prefix;
    }
  }
  return '';
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser DecompressionStream is unavailable for compressed ZIP entries.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const abPromise = new Response(ds.readable).arrayBuffer();
  const writer = ds.writable.getWriter();
  await writer.write(new Uint8Array(compressed));
  await writer.close();
  const ab = await abPromise;
  return new Uint8Array(ab);
}

export async function parseZipArchive(buffer: ArrayBuffer): Promise<Record<string, CustomExtensionFile>> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder('utf-8');

  // Locate End of Central Directory (PK\x05\x06)
  let eocdOffset = -1;
  const minOffset = Math.max(0, bytes.length - 65557);
  for (let i = bytes.length - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Invalid ZIP/BAREX archive (missing central directory).');
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true);
  let cdOffset = view.getUint32(eocdOffset + 16, true);
  const rawFiles: Record<string, CustomExtensionFile> = {};

  for (let i = 0; i < totalEntries; i++) {
    if (
      bytes[cdOffset] !== 0x50 ||
      bytes[cdOffset + 1] !== 0x4b ||
      bytes[cdOffset + 2] !== 0x01 ||
      bytes[cdOffset + 3] !== 0x02
    ) {
      break;
    }
    const method = view.getUint16(cdOffset + 10, true);
    const compressedSize = view.getUint32(cdOffset + 20, true);
    const nameLen = view.getUint16(cdOffset + 28, true);
    const extraLen = view.getUint16(cdOffset + 30, true);
    const commentLen = view.getUint16(cdOffset + 32, true);
    const localHeaderOffset = view.getUint32(cdOffset + 42, true);

    const name = decoder
      .decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen))
      .replace(/\\/g, '/');
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (name.endsWith('/')) {
      continue;
    }

    const localNameLen = view.getUint16(localHeaderOffset + 26, true);
    const localExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
    const rawSlice = bytes.subarray(dataStart, dataStart + compressedSize);

    let data: Uint8Array;
    if (method === 0) {
      data = new Uint8Array(rawSlice);
    } else if (method === 8) {
      data = await inflateRaw(rawSlice);
    } else {
      throw new Error(`Unsupported ZIP compression method (${method}) for ${name}.`);
    }

    rawFiles[name] = { mime: guessMime(name), data };
  }

  const rootPrefix = stripCommonRoot(Object.keys(rawFiles));
  const normalized: Record<string, CustomExtensionFile> = {};
  for (const [k, v] of Object.entries(rawFiles)) {
    const rel = rootPrefix && k.startsWith(rootPrefix) ? k.slice(rootPrefix.length) : k;
    if (rel) {
      normalized[rel] = v;
    }
  }
  return normalized;
}

export function buildRecordFromFiles(
  files: Record<string, CustomExtensionFile>,
  fallbackName: string
): CustomExtensionRecord {
  const decoder = new TextDecoder('utf-8');
  const keys = Object.keys(files);
  if (keys.length === 0) {
    throw new Error('No files found in extension package.');
  }

  const manifestKey = keys.find((k) => k.toLowerCase() === 'bare-extension.json');
  let manifest: Record<string, unknown> = {};
  if (manifestKey) {
    try {
      manifest = JSON.parse(decoder.decode(files[manifestKey].data)) as Record<string, unknown>;
    } catch {
      throw new Error('bare-extension.json is not valid JSON.');
    }
  }

  // Locate entry HTML or synthesize one for JS-entry (.barex) packages
  const requestedEntry = typeof manifest.entry === 'string' ? manifest.entry.replace(/^\.\//, '') : '';
  const htmlCandidates = keys.filter((k) => /\.(html|htm)$/i.test(k));
  let entryHtmlPath = '';
  if (requestedEntry && files[requestedEntry] && /\.(html|htm)$/i.test(requestedEntry)) {
    entryHtmlPath = requestedEntry;
  } else if (htmlCandidates.length > 0) {
    entryHtmlPath =
      htmlCandidates.find((k) => k.toLowerCase() === 'index.html') ??
      htmlCandidates[0];
  } else {
    const jsEntry =
      (requestedEntry && files[requestedEntry] && /\.m?js$/i.test(requestedEntry) ? requestedEntry : '') ||
      keys.find((k) => k.toLowerCase() === 'index.js') ||
      keys.find((k) => /\.m?js$/i.test(k)) ||
      '';
    if (jsEntry) {
      const stylePath =
        (typeof manifest.styles === 'string' && files[manifest.styles.replace(/^\.\//, '')]
          ? manifest.styles.replace(/^\.\//, '')
          : '') ||
        (files['panel.css'] ? 'panel.css' : '');
      const styleTag = stylePath ? `<link rel="stylesheet" href="${stylePath}" />\n` : '';
      const hostHtml = `<!doctype html><html><head><meta charset="utf-8" />${styleTag}</head><body><div id="app"></div><script src="${jsEntry}"></script></body></html>`;
      entryHtmlPath = '__bare_entry__.html';
      files[entryHtmlPath] = {
        mime: 'text/html',
        data: new TextEncoder().encode(hostHtml),
      };
    }
  }

  if (!entryHtmlPath) {
    throw new Error('Extension must contain an HTML or JS entry file (e.g. index.html or index.js).');
  }

  const rawTitle = fallbackName.replace(/\.(barex\.zip|barex|zip|html|htm)$/i, '');
  const id = sanitizeId(typeof manifest.id === 'string' ? manifest.id : rawTitle);
  const name = typeof manifest.name === 'string' && manifest.name.trim() ? manifest.name.trim() : rawTitle;
  const version = typeof manifest.version === 'string' && manifest.version.trim() ? manifest.version.trim() : '1.0.0';
  const publisher = typeof manifest.publisher === 'string' && manifest.publisher.trim() ? manifest.publisher.trim() : 'Custom Add-On';
  const shortDescription =
    typeof manifest.shortDescription === 'string' && manifest.shortDescription.trim()
      ? manifest.shortDescription.trim()
      : 'User-installed custom Bare-IDE extension.';
  const description =
    typeof manifest.description === 'string' && manifest.description.trim()
      ? manifest.description.trim()
      : shortDescription;

  let iconSvg = DEFAULT_CUSTOM_ICON_SVG;
  if (typeof manifest.iconSvg === 'string' && manifest.iconSvg.includes('<svg')) {
    iconSvg = manifest.iconSvg;
  } else {
    const iconPath = typeof manifest.icon === 'string' ? manifest.icon.replace(/^\.\//, '') : 'icon.svg';
    const iconFile = files[iconPath] ?? files['icon.svg'];
    if (iconFile) {
      const svgText = decoder.decode(iconFile.data);
      if (svgText.includes('<svg')) {
        iconSvg = svgText;
      }
    }
  }

  const toStringArray = (val: unknown, def: string[]): string[] =>
    Array.isArray(val) && val.length > 0 ? val.map((v) => String(v)) : def;

  const metadata: BareExtensionMetadata = {
    id,
    name,
    version,
    publisher,
    shortDescription,
    description,
    iconSvg,
    features: toStringArray(manifest.features, ['Custom HTML/JS workspace panel', `Entry: ${entryHtmlPath}`]),
    supportedBoards: toStringArray(manifest.supportedBoards, ['All Arduino & ESP32 Boards']),
    permissions: toStringArray(manifest.permissions, ['Custom extension panel']),
    defaultInstalled: true,
    isCustom: true,
  };

  return {
    id,
    metadata,
    entryHtmlPath,
    files,
    installedAt: Date.now(),
  };
}

export function buildLaunchBlobUrl(record: CustomExtensionRecord): { url: string; revoke: () => void } {
  const decoder = new TextDecoder('utf-8');
  const entryFile = record.files[record.entryHtmlPath];
  if (!entryFile) {
    const fallback = new Blob(['<h3>Extension entry HTML missing.</h3>'], { type: 'text/html' });
    const url = URL.createObjectURL(fallback);
    return { url, revoke: () => URL.revokeObjectURL(url) };
  }

  const createdUrls: string[] = [];
  const fileUrlMap = new Map<string, string>();
  for (const [path, file] of Object.entries(record.files)) {
    if (path === record.entryHtmlPath) continue;
    const blob = new Blob([new Uint8Array(file.data)], { type: file.mime });
    const url = URL.createObjectURL(blob);
    createdUrls.push(url);
    fileUrlMap.set(path, url);
    fileUrlMap.set(`./${path}`, url);
  }

  let html = decoder.decode(entryFile.data);
  for (const [relPath, blobUrl] of fileUrlMap.entries()) {
    const escaped = relPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(`(["'])${escaped}\\1`, 'g'), `$1${blobUrl}$1`);
  }

  const mainBlob = new Blob([html], { type: 'text/html' });
  const mainUrl = URL.createObjectURL(mainBlob);
  createdUrls.push(mainUrl);
  return {
    url: mainUrl,
    revoke: () => createdUrls.forEach((u) => URL.revokeObjectURL(u)),
  };
}

function createStoredZip(entries: Array<{ name: string; content: string }>): Blob {
  const encoder = new TextEncoder();
  const crcTable = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    crcTable[i] = c >>> 0;
  }
  const crc32 = (buf: Uint8Array): number => {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  };

  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const crc = crc32(dataBytes);

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);

    localParts.push(local, dataBytes);
    cdParts.push(cd);
    offset += local.length + dataBytes.length;
  }

  const cdSize = cdParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);

  return new Blob([...localParts, ...cdParts, eocd], { type: 'application/zip' });
}

export function downloadStarterTemplate(): void {
  const manifest = {
    id: 'my-custom-tool',
    name: 'My Custom Tool',
    version: '1.0.0',
    publisher: 'Your Name',
    shortDescription: 'Custom Bare-IDE add-on extension template.',
    description: 'Edit index.html and bare-extension.json, zip them as .barex.zip, and load into Bare-IDE Extensions.',
    entry: 'index.html',
    icon: 'icon.svg',
    features: ['Runs inside Bare-IDE main workspace', 'Offline HTML/CSS/JS panel'],
    supportedBoards: ['Arduino Uno', 'ESP32 Dev Module'],
    permissions: ['Local panel UI'],
  };

  const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48"><rect x="2" y="2" width="44" height="44" rx="8" fill="#18222c" stroke="#5df72e" stroke-width="2"/><path d="M16 24l6 6 10-12" fill="none" stroke="#5df72e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  const indexHtml = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>My Custom Bare-IDE Extension</title>
<style>
  body { font-family: Consolas, monospace; background: #f7f3e8; color: #1f2a37; margin: 0; padding: 24px; }
  .card { max-width: 640px; background: #fff; border: 1px solid #d8cfbc; padding: 20px; }
  h1 { margin: 0 0 8px; font-size: 20px; }
  button { padding: 8px 14px; background: #1f2a37; color: #fff; border: 0; cursor: pointer; font-family: inherit; }
</style>
</head>
<body>
  <div class="card">
    <h1>My Custom Bare-IDE Extension</h1>
    <p>Edit <code>index.html</code> and <code>bare-extension.json</code>, then re-import via <b>+ Add Custom</b> in Bare-IDE Extensions.</p>
    <button onclick="document.getElementById('out').textContent = 'Running at ' + new Date().toLocaleTimeString()">Test Action</button>
    <p id="out"></p>
  </div>
</body>
</html>`;

  const blob = createStoredZip([
    { name: 'bare-extension.json', content: JSON.stringify(manifest, null, 2) },
    { name: 'icon.svg', content: iconSvg },
    { name: 'index.html', content: indexHtml },
  ]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'my-custom-tool-1.0.0.barex.zip';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

@injectable()
export class CustomExtensionStore {
  private openDb(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB is unavailable.'));
        return;
      }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Failed to open custom extension store.'));
    });
  }

  async getAll(): Promise<CustomExtensionRecord[]> {
    try {
      const db = await this.openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as CustomExtensionRecord[]) ?? []);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  async getById(id: string): Promise<CustomExtensionRecord | undefined> {
    try {
      const db = await this.openDb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(id);
        req.onsuccess = () => resolve(req.result as CustomExtensionRecord | undefined);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return undefined;
    }
  }

  async save(record: CustomExtensionRecord): Promise<void> {
    const db = await this.openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async remove(id: string): Promise<void> {
    const db = await this.openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async importFromFileList(fileList: FileList | File[]): Promise<CustomExtensionRecord> {
    const arr = Array.from(fileList);
    if (arr.length === 0) {
      throw new Error('No files selected.');
    }

    // Single .zip / .barex package
    if (arr.length === 1 && /\.(zip|barex)$/i.test(arr[0].name)) {
      const buf = await arr[0].arrayBuffer();
      const files = await parseZipArchive(buf);
      const record = buildRecordFromFiles(files, arr[0].name);
      await this.save(record);
      return record;
    }

    // Folder or multiple files
    const rawFiles: Record<string, CustomExtensionFile> = {};
    for (const f of arr) {
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name;
      const cleanRel = rel.replace(/\\/g, '/');
      rawFiles[cleanRel] = {
        mime: f.type || guessMime(cleanRel),
        data: new Uint8Array(await f.arrayBuffer()),
      };
    }

    const rootPrefix = stripCommonRoot(Object.keys(rawFiles));
    const normalized: Record<string, CustomExtensionFile> = {};
    for (const [k, v] of Object.entries(rawFiles)) {
      const rel = rootPrefix && k.startsWith(rootPrefix) ? k.slice(rootPrefix.length) : k;
      if (rel) {
        normalized[rel] = v;
      }
    }

    const fallbackName = rootPrefix ? rootPrefix.replace(/\/$/, '') : arr[0].name;
    const record = buildRecordFromFiles(normalized, fallbackName);
    await this.save(record);
    return record;
  }
}
