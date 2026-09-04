import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PUBLIC_DIR = path.resolve(__dirname, '../public');
const SOURCE_SVG = path.join(PUBLIC_DIR, 'brand/Slatebase_App_Icon.svg');

if (!fs.existsSync(SOURCE_SVG)) {
  console.error(`[Favicon Generator] Error: Source SVG not found at ${SOURCE_SVG}`);
  process.exit(1);
}

/**
 * Builds a standard Windows/Browser ICO binary container containing multiple PNG resolutions.
 */
function createIco(entries) {
  const count = entries.length;
  const headerSize = 6 + count * 16;
  let currentOffset = headerSize;

  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // Reserved
  header.writeUInt16LE(1, 2); // ICO format type
  header.writeUInt16LE(count, 4); // Number of images

  const directoryEntries = [];
  for (const entry of entries) {
    const dir = Buffer.alloc(16);
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, 0); // Width
    dir.writeUInt8(entry.size >= 256 ? 0 : entry.size, 1); // Height
    dir.writeUInt8(0, 2); // Colors
    dir.writeUInt8(0, 3); // Reserved
    dir.writeUInt16LE(1, 4); // Color planes
    dir.writeUInt16LE(32, 6); // Bits per pixel
    dir.writeUInt32LE(entry.buffer.length, 8); // Size in bytes
    dir.writeUInt32LE(currentOffset, 12); // Offset in file
    directoryEntries.push(dir);
    currentOffset += entry.buffer.length;
  }

  return Buffer.concat([
    header,
    ...directoryEntries,
    ...entries.map((e) => e.buffer),
  ]);
}

async function generateFavicons() {
  console.log(`[Favicon Generator] Generating favicon set from ${path.basename(SOURCE_SVG)}...`);
  const svgBuffer = fs.readFileSync(SOURCE_SVG);

  // Targets
  const targets = [
    { name: 'favicon-16x16.png', size: 16 },
    { name: 'favicon-32x32.png', size: 32 },
    { name: 'favicon-48x48.png', size: 48 },
    { name: 'apple-touch-icon.png', size: 180 },
    { name: 'icon-192.png', size: 192 },
    { name: 'icon-512.png', size: 512 },
  ];

  const icoEntries = [];

  for (const target of targets) {
    const outputPath = path.join(PUBLIC_DIR, target.name);
    const pngBuffer = await sharp(svgBuffer)
      .resize(target.size, target.size)
      .png({ quality: 100, compressionLevel: 9 })
      .toBuffer();

    fs.writeFileSync(outputPath, pngBuffer);
    console.log(`  ✓ Generated ${target.name} (${target.size}x${target.size})`);

    // Use 16, 32, and 48 for the .ico file
    if ([16, 32, 48].includes(target.size)) {
      icoEntries.push({ size: target.size, buffer: pngBuffer });
    }
  }

  // Generate multi-size favicon.ico
  const icoBuffer = createIco(icoEntries);
  const icoPath = path.join(PUBLIC_DIR, 'favicon.ico');
  fs.writeFileSync(icoPath, icoBuffer);
  console.log(`  ✓ Generated favicon.ico (multi-size 16/32/48px, ${icoBuffer.length} bytes)`);

  console.log('[Favicon Generator] Favicon pipeline completed successfully.');
}

generateFavicons().catch((err) => {
  console.error('[Favicon Generator] Error generating favicons:', err);
  process.exit(1);
});
