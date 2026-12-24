/* ============================================================
   Deja cada imagen del tamaño en que realmente se muestra.

   El problema que resuelve: el navegador decodifica la imagen
   ENTERA a memoria, al tamaño del archivo, no al tamaño en que la
   dibuja. Una imagen de 3775x3285 que se ve a 40px ocupa los
   mismos 49 MB de RAM que si se viera a pantalla completa, y hay
   que volver a muestrearla en cada pintada.

   Los "max en pantalla" salen de medir la pagina con el visor
   abierto en un viewport de 1920, que es cuando todo tiene layout.
   Se multiplican por 2,5: 2x para pantallas retina y un margen
   para monitores mas anchos.

   uso:  node tools/ajustar-tamanos.js [--aplicar]
   ============================================================ */
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const FF = "C:/Users/urika/AppData/Local/Programs/Stremio/ffmpeg.exe";
const DIR = path.resolve(__dirname, "../assets/img");
const APLICAR = process.argv.includes("--aplicar");
const FACTOR = 2.5;

const MEDIDO = {
  "pushbudtwins.png": 40,
  "cpabudtwins.png": 40,
  "recurso-1automostornve.png": 82,
  "asset-1emperador.png": 384,
  "pngimg.com-cloud_png112251.png": 317,
  "recurso-3budtwins.png": 285,
  "logo-bud-twinleon.png": 374,
  "recurso-6.png": 384,
  "realistic_cloud_png_transparent_clip_art_image.png": 422,
  "andapidiendo_cuadrados_soloblanco.png": 384,
  "pngimg.com-cloud_png112271.png": 538,
  "mesa_cuaderno_verde_grande_3000-recuperado.jpg": 579,
  "budtwin.jpg": 579,
  "capa-3-copia.jpg": 579,
  "2206b-uriel-borits-antonella-paglionidffk.png": 240,
  "mesa_cuaderno_verde_grande_3000-2.jpg": 579,
  "sin-ttulo-1-3_0000_relleno-de-color-2.jpg": 579,
  "2206b-uriel-borits-antonella-paglionidff.png": 317,
  "2206b-uriel-borits-antonella-paglionid.png": 422,
  "sin-ttulo-4.png": 384,
  "mesa-de-trabajo-2-copia-3miniaturas-carpeta.jpg": 579,
  "mesa-de-trabajo-2-copia-7miniaturas-carpeta.jpg": 579,
  "mesa-de-trabajo-2-copia-6miniaturas-carpeta.jpg": 579,
  "image-2.jpeg": 579,
  "mesa-de-trabajo-2-copia-4miniaturas-carpeta.jpg": 579,
  "mucha-merd-board.jpg": 1106,
  "anda-pidiendo-board.webp": 1106,
  "recurso-42leon.png": 490,
};

/* dimensiones leidas del encabezado: sin lanzar un proceso por archivo
   (28 ffprobe en Windows tardaban minutos; esto tarda milisegundos) */
function medidas(f) {
  const b = fs.readFileSync(f);
  if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b[0] === 0x52 && b.slice(8, 12).toString() === "WEBP") {
    const t = b.slice(12, 16).toString();
    if (t === "VP8X") return { w: (b.readUIntLE(24, 3) & 0xffffff) + 1, h: (b.readUIntLE(27, 3) & 0xffffff) + 1 };
    if (t === "VP8 ") return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (t === "VP8L") { const n = b.readUInt32LE(21); return { w: (n & 0x3fff) + 1, h: ((n >> 14) & 0x3fff) + 1 }; }
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc)
        return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}

let antes = 0, despues = 0, tocadas = 0, bytesAntes = 0, bytesDespues = 0;
for (const [nombre, maxPx] of Object.entries(MEDIDO)) {
  const f = path.join(DIR, nombre);
  if (!fs.existsSync(f)) { console.log("  FALTA  " + nombre); continue; }
  const { w, h } = medidas(f);
  const objetivo = Math.min(w, Math.ceil(maxPx * FACTOR / 2) * 2);
  antes += w * h;
  bytesAntes += fs.statSync(f).size;

  const nuevoH0 = Math.round(h * objetivo / w);
  const ganancia = 1 - (objetivo * nuevoH0) / (w * h);
  /* si la mejora es chica no vale recomprimir: se pierde calidad a cambio
     de casi nada */
  if (objetivo >= w || ganancia < 0.35) {
    despues += w * h; bytesDespues += fs.statSync(f).size;
    if (objetivo < w) console.log("  (salteada, gana solo " + Math.round(ganancia*100) + "%)  " + nombre);
    continue;
  }

  const nuevoH = nuevoH0;
  despues += objetivo * nuevoH;
  tocadas++;
  console.log("  " + nombre.padEnd(48) + w + " -> " + objetivo + "px   " +
              Math.round((1 - objetivo * nuevoH / (w * h)) * 100) + "% menos pixeles");

  if (!APLICAR) { bytesDespues += fs.statSync(f).size; continue; }

  const ext = path.extname(f).toLowerCase();
  const tmp = f + ".tmp" + ext;
  const args = ["-v", "error", "-y", "-i", f, "-vf", "scale=" + objetivo + ":-2:flags=lanczos"];
  if (ext === ".png") args.push("-compression_level", "100");
  else if (ext === ".webp") args.push("-c:v", "libwebp", "-quality", "88");
  else args.push("-q:v", "4");
  args.push(tmp);
  execFileSync(FF, args);
  if (fs.statSync(tmp).size < fs.statSync(f).size) fs.renameSync(tmp, f); else fs.unlinkSync(tmp);
  bytesDespues += fs.statSync(f).size;
}

const MB = (b) => Math.round(b / 1048576 * 10) / 10 + " MB";
console.log("\nmegapixeles a decodificar: " + Math.round(antes / 1e6) + " -> " + Math.round(despues / 1e6));
console.log("memoria de bitmaps:        " + MB(antes * 4) + " -> " + MB(despues * 4));
console.log("peso en disco:             " + MB(bytesAntes) + " -> " + MB(bytesDespues));
console.log("archivos tocados: " + tocadas);
if (!APLICAR) console.log("\n(simulacion: corre con --aplicar para escribir)");
