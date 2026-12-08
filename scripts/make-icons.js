#!/usr/bin/env node
/**
 * Generate Bare-IDE icons from branding/ SVGs:
 *   - branding/logo-mark-small.svg (used for 16, 24, 32, 48 px)
 *   - branding/logo-mark.svg       (used for 64, 128, 256, 512, 1024 px + ide-logo.png 104x104)
 *   - branding/logo-full.svg       (used for installerSidebar.bmp 165x314 on #f1ecdf)
 *
 * Requires: npm install --no-save sharp png-to-ico bmp-js
 */
const fs = require('fs');
const path = require('path');

async function main() {
  const root = path.resolve(__dirname, '..');
  const brandingDir = path.join(root, 'branding');
  const markSvg = path.join(brandingDir, 'logo-mark.svg');
  const smallSvg = path.join(brandingDir, 'logo-mark-small.svg');
  const fullSvg = path.join(brandingDir, 'logo-full.svg');

  for (const f of [markSvg, smallSvg, fullSvg]) {
    if (!fs.existsSync(f)) {
      console.error(`Missing required SVG: ${f}`);
      process.exit(1);
    }
  }

  const sharp = require('sharp');
  const pngToIcoMod = require('png-to-ico');
  const pngToIco = pngToIcoMod.default || pngToIcoMod;

  const outDir = path.join(brandingDir, 'generated');
  fs.mkdirSync(outDir, { recursive: true });

  const sizes = [16, 24, 32, 48, 64, 128, 256, 512, 1024];
  const pngBuffers = {};

  for (const size of sizes) {
    const srcSvg = size <= 48 ? smallSvg : markSvg;
    const inner = Math.round(size * 0.8); // ~10% padding on each side
    const pad = Math.floor((size - inner) / 2);
    const resized = await sharp(srcSvg)
      .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    const outBuf = await sharp({
      create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: resized, left: pad, top: pad }])
      .png()
      .toBuffer();

    pngBuffers[size] = outBuf;
    fs.writeFileSync(path.join(outDir, `icon-${size}.png`), outBuf);
  }

  // icon.ico (16, 32, 48, 64, 128, 256)
  const icoBuf = await pngToIco([16, 32, 48, 64, 128, 256].map((s) => pngBuffers[s]));
  fs.writeFileSync(path.join(root, 'electron-app', 'resources', 'icon.ico'), icoBuf);

  // 512x512.png
  fs.writeFileSync(path.join(root, 'electron-app', 'resources', 'icons', '512x512.png'), pngBuffers[512]);

  // ide-logo.png (104x104)
  const ideLogo = await sharp(markSvg)
    .resize(104, 104, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  fs.writeFileSync(path.join(root, 'arduino-ide-extension', 'src', 'browser', 'style', 'ide-logo.png'), ideLogo);

  // installerSidebar.bmp (165x314 on #f1ecdf)
  const fullOverlay = await sharp(fullSvg)
    .resize(140, 280, { fit: 'contain', background: { r: 0xf1, g: 0xec, b: 0xdf, alpha: 1 } })
    .png()
    .toBuffer();
  const sidebarRaw = await sharp({
    create: { width: 165, height: 314, channels: 4, background: { r: 0xf1, g: 0xec, b: 0xdf, alpha: 1 } },
  })
    .composite([{ input: fullOverlay, gravity: 'center' }])
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Write 24-bit BMP
  const { width, height } = sidebarRaw.info;
  const rowSize = Math.ceil((width * 3) / 4) * 4;
  const pixelSize = rowSize * height;
  const bmp = Buffer.alloc(54 + pixelSize);
  bmp.write('BM', 0);
  bmp.writeUInt32LE(54 + pixelSize, 2);
  bmp.writeUInt32LE(54, 10);
  bmp.writeUInt32LE(40, 14);
  bmp.writeInt32LE(width, 18);
  bmp.writeInt32LE(height, 22);
  bmp.writeUInt16LE(1, 26);
  bmp.writeUInt16LE(24, 28);
  bmp.writeUInt32LE(pixelSize, 34);
  for (let y = 0; y < height; y++) {
    const srcY = height - 1 - y;
    for (let x = 0; x < width; x++) {
      const si = (srcY * width + x) * 4;
      const di = 54 + y * rowSize + x * 3;
      bmp[di] = sidebarRaw.data[si + 2];     // B
      bmp[di + 1] = sidebarRaw.data[si + 1]; // G
      bmp[di + 2] = sidebarRaw.data[si];     // R
    }
  }
  fs.writeFileSync(path.join(root, 'electron-app', 'resources', 'installerSidebar.bmp'), bmp);
  console.log('Generated all Bare-IDE icons successfully.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
