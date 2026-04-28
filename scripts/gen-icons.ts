import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const ICONS_DIR = path.resolve("public/icons");
fs.mkdirSync(ICONS_DIR, { recursive: true });

const baseSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#0f172a"/>
  <circle cx="256" cy="256" r="200" fill="#06b6d4"/>
  <text x="256" y="320" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif"
        font-size="200" font-weight="800" fill="#0f172a" text-anchor="middle">ES</text>
</svg>`;

const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#06b6d4"/>
  <text x="256" y="305" font-family="-apple-system, BlinkMacSystemFont, Inter, sans-serif"
        font-size="180" font-weight="800" fill="#0f172a" text-anchor="middle">ES</text>
</svg>`;

const targets: { name: string; size: number; svg: string }[] = [
  { name: "icon-192.png", size: 192, svg: baseSvg },
  { name: "icon-512.png", size: 512, svg: baseSvg },
  { name: "icon-512-maskable.png", size: 512, svg: maskableSvg },
  { name: "apple-touch-icon.png", size: 180, svg: baseSvg },
];

for (const t of targets) {
  const out = path.join(ICONS_DIR, t.name);
  await sharp(Buffer.from(t.svg)).resize(t.size, t.size).png().toFile(out);
  console.log(`wrote ${out}`);
}
