/* ============================================================
   PNG -> JPEG para las que NO usan transparencia.
   Varias imagenes venian como PNG de 5-7 MB con el canal alfa
   entero opaco: puro peso al pedo. Esto las detecta mirando el
   alfa pixel por pixel, las convierte y actualiza src/asset-map.json
   para que build.js reescriba las rutas solo.

   uso:  FFBIN=/ruta/al/bin/de/ffmpeg node tools/png-to-jpg.js
   ============================================================ */
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");

const FFB = process.env.FFBIN;
if (!FFB) { console.error("Falta FFBIN"); process.exit(1); }
const FF = path.join(FFB, "ffmpeg.exe"), FP = path.join(FFB, "ffprobe.exe");

const ROOT = path.resolve(__dirname, "..");
const IMG  = path.join(ROOT, "assets/img");
const MAPF = path.join(ROOT, "src/asset-map.json");
const map  = JSON.parse(fs.readFileSync(MAPF, "utf8"));

const esOpaca = (f) => {
  const r = spawnSync(FF, ["-v","error","-i",f,"-vf","alphaextract,format=gray","-f","rawvideo","-"],
                      { maxBuffer: 1 << 30 });
  if (r.status !== 0 || !r.stdout.length) return false;
  for (const v of r.stdout) if (v !== 255) return false;
  return true;
};

let convertidas = [], ahorro = 0;
for (const f of fs.readdirSync(IMG).filter(f => /\.png$/i.test(f))) {
  if (f === "favicon.png") continue;
  const src = path.join(IMG, f);
  const antes = fs.statSync(src).size;
  if (antes < 150e3) continue;

  let pix = "";
  try { pix = JSON.parse(execFileSync(FP, ["-v","error","-select_streams","v:0",
        "-show_entries","stream=pix_fmt","-of","json", src], {encoding:"utf8"})).streams[0].pix_fmt; } catch { continue; }

  const tieneAlfa = /a$|rgba|ya|pal8/.test(pix);
  if (tieneAlfa && !esOpaca(src)) continue;      // transparencia de verdad: no se toca

  const jpg = f.replace(/\.png$/i, ".jpg");
  const dst = path.join(IMG, jpg);
  const r = spawnSync(FF, ["-y","-v","error","-i",src,"-q:v","4","-pix_fmt","yuvj420p",dst]);
  if (r.status !== 0 || !fs.existsSync(dst)) { console.log("FALLO " + f); continue; }

  const desp = fs.statSync(dst).size;
  if (desp >= antes) { fs.unlinkSync(dst); continue; }   // no mejoro: dejar el PNG

  fs.unlinkSync(src);
  for (const k of Object.keys(map)) if (map[k] === "assets/img/" + f) map[k] = "assets/img/" + jpg;
  convertidas.push([f, antes, desp]);
  ahorro += antes - desp;
}

fs.writeFileSync(MAPF, JSON.stringify(map, null, 1));
convertidas.forEach(([f,a,d]) =>
  console.log((a/1048576).toFixed(1).padStart(5) + " MB -> " + (d/1048576).toFixed(2).padStart(5) + " MB   " + f));
console.log("-".repeat(55));
console.log(convertidas.length + " convertidas, " + (ahorro/1048576).toFixed(1) + " MB ahorrados");
