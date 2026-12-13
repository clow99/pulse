import { resolve } from 'node:path';
import sharp from 'sharp';

// Render the static contour artwork once. No canvas or animation on the page.
const width = 1600;
const height = 560;
const amplitude = width * 0.165;
const curves = 61;
let seed = 47851;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
function ridge(x, t) {
  const left = Math.cos(8 * x - 2.24 + t * 2.5);
  const right = Math.sin(x * 13 - 1.31 + t * 2.33);
  const peak = Math.exp(-((x - 0.525 - 0.2 * t) ** 2) * 17);
  const tail = Math.exp(-((x - 0.99) ** 2) * 66);
  return height - 128 + amplitude * (
    0.64 * t + 0.147 * left + 0.12 * right - 0.56 * peak - 0.34 * tail - 0.012 * Math.sin(x * 35 + t * 3)
  );
}

const marks = [];
for (let i = 0; i < curves; i++) {
  const points = [];
  for (let x = 0; x <= width; x += 4) {
    points.push(x + ',' + ridge(x / width, i / curves).toFixed(2));
  }
  const opacity = (i % 12 === 0 ? 0.94 : 0.45) * (0.75 + 0.25 * Math.sin(i * 0.16));
  marks.push('<polyline points="' + points.join(' ') + '" stroke="url(#wave)" opacity="' + opacity +
    '" stroke-width="' + (i % 12 ? 0.94 : 1.5) + '"/>');
}
for (let i = 0; i < 700; i++) {
  const x = random();
  const y = ridge(x, random()) - random() ** 6 * amplitude * 0.59;
  marks.push('<circle cx="' + x * width + '" cy="' + y + '" r="' + (random() + 0.25) + '" opacity="' + (random() * 0.6 + 0.14) + '"/>');
}
for (const x of [0.067, 0.325, 0.467, 0.967]) {
  const y = ridge(x, 12 / curves);
  for (const r of [3, 7, 12]) {
    marks.push('<circle cx="' + x * width + '" cy="' + y + '" r="' + r + '" opacity="' + (3 / r) ** 3 + '"/>');
  }
}
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="560">' +
  '<defs><linearGradient id="wave" x1="0" x2="100%" stop-color="#ff8a52">' +
  [0.68, 0.33, 0.88, 0.21, 0.93].map((a, i) =>
    '<stop offset="' + [0, 0.21, 0.45, 0.87, 1][i] + '" stop-color="#ff8a52" stop-opacity="' + a + '"/>'
  ).join('') + '</linearGradient></defs>' +
  '<g fill="none">' + marks.slice(0, curves).join('') + '</g>' +
  '<g fill="#ff8a52">' + marks.slice(curves).join('') + '</g></svg>';
await sharp(Buffer.from(svg), { density: 144 })
  .resize(2560)
  .webp({ quality: 86, alphaQuality: 78, effort: 5 })
  .toFile(resolve(import.meta.dirname, '../public/landing/ember-wave.webp'));
