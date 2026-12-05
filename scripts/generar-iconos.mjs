// Genera los iconos PNG a partir del SVG. Uso: node scripts/generar-iconos.mjs
// (usa «sharp», que ya se instala junto con Next.js).
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const carpeta = new URL("../public/icons/", import.meta.url);
const svg = await readFile(new URL("icono.svg", carpeta), "utf8");
// Variante a sangre completa, con el dibujo dentro de la zona segura (maskable e iOS).
const completo = svg
  .replace('rx="112" ', "")
  .replace(/(<rect[^>]*\/>)([\s\S]*)<\/svg>/, '$1<g transform="translate(51.2 51.2) scale(0.8)">$2</g></svg>');

const salidas = [
  ["icono-192.png", svg, 192],
  ["icono-512.png", svg, 512],
  ["icono-maskable-512.png", completo, 512],
  ["apple-touch-icon.png", completo, 180],
];

for (const [nombre, origen, lado] of salidas) {
  await sharp(Buffer.from(origen)).resize(lado, lado).png().toFile(new URL(nombre, carpeta).pathname.replace(/^\/(\w:)/, "$1"));
  console.log("creado", nombre);
}
