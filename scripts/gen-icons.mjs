import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const svg = fs.readFileSync(path.join(root, "public/favicon.svg"));

const standard = [
  { out: "public/icons/apple-touch-icon.png", size: 180 },
  { out: "public/icons/icon-192.png", size: 192 },
  { out: "public/icons/icon-512.png", size: 512 },
];

for (const { out, size } of standard) {
  await sharp(svg)
    .resize(size, size)
    .png()
    .toFile(path.join(root, out));
  console.log(`wrote ${out} @ ${size}px`);
}

const maskableSize = 512;
const safeZoneRatio = 0.8;
const inner = Math.round(maskableSize * safeZoneRatio);
const offset = Math.round((maskableSize - inner) / 2);

const innerPng = await sharp(svg).resize(inner, inner).png().toBuffer();

await sharp({
  create: {
    width: maskableSize,
    height: maskableSize,
    channels: 4,
    background: { r: 250, g: 246, b: 236, alpha: 1 },
  },
})
  .composite([{ input: innerPng, top: offset, left: offset }])
  .png()
  .toFile(path.join(root, "public/icons/icon-512-maskable.png"));
console.log("wrote public/icons/icon-512-maskable.png @ 512px (safe zone 80%)");
