/* ============================================================
   BUILD — arma index.html y los assets servibles desde src/.
   uso:  node tools/build.js
   ============================================================ */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC  = path.resolve(ROOT, "src");
const map  = JSON.parse(fs.readFileSync(path.join(SRC, "asset-map.json"), "utf8"));
const cfg  = JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8"));

const leer = (f) => fs.readFileSync(path.join(SRC, f), "utf8");

/* --- 1. URLs remotas -> rutas locales ---------------------- */
const sinMapear = new Set();
function localizar(txt, prefijo) {
  return txt.replace(/https?:\/\/[^"'()\s<>\\]+/g, (u) => {
    if (!/freight\.cargo\.site|i\.ytimg\.com/.test(u)) return u;   // fuentes y redes quedan
    if (map[u]) return prefijo + map[u];
    sinMapear.add(u);
    return u;
  });
}
/* Los CSS se sirven desde assets/css/, asi que un "assets/img/x" escrito a mano
   hay que volverlo "../img/x": subir un nivel ya deja parado en assets/.
   Poner "../assets/" daba "/assets/assets/", que es el 404 que tenia antes. */
const subirUnNivel = (css) => css.replace(/url\((['"]?)assets\//g, "url($1../");

/* --- 2. CSS ------------------------------------------------ */
const hojas = {
  "grano.css":  "grano.css",     // variables y paleta: va primero
  "banner.css": "banner.css",
  "site.css":   "landing.css",
  "topbar.css": "topbar.css",
  "estilo.css": "estilo.css",    // capa de identidad: va ultima, pisa los fondos
};
for (const [destino, origen] of Object.entries(hojas)) {
  fs.writeFileSync(path.join(ROOT, "assets/css", destino),
                   subirUnNivel(localizar(leer(origen), "")));
}

/* --- 3. JS ------------------------------------------------- */
const guiones = ["banner.js", "site.js"];
for (const g of guiones) {
  fs.writeFileSync(path.join(ROOT, "assets/js", g), localizar(leer("js/" + g), ""));
}

/* --- 4. fragmentos HTML ------------------------------------ */
let topbar  = localizar(leer("topbar.html"), "");
let landing = localizar(leer("landing.html"), "");
topbar = topbar.replace(/^[ \t]*<link[^>]*>[ \t]*\r?\n/gm, "");   // sus <link> se izan al <head>

/* --- 5. documento ------------------------------------------ */
const url = cfg.url.replace(/\/$/, "");
const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${cfg.title}</title>
<meta name="description" content="${cfg.description}">
<meta name="theme-color" content="#7fa2da">
<link rel="canonical" href="${url}/">

<meta property="og:type" content="website">
<meta property="og:title" content="${cfg.title}">
<meta property="og:description" content="${cfg.description}">
<meta property="og:image" content="${url}/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">

<link rel="icon" href="assets/img/favicon.png">
<link rel="apple-touch-icon" href="assets/img/favicon.png">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=swap" rel="stylesheet">

<link rel="preload" as="image" href="assets/img/banner/cielo.webp">

<link rel="stylesheet" href="assets/css/grano.css">
<link rel="stylesheet" href="assets/css/banner.css">
<link rel="stylesheet" href="assets/css/topbar.css">
<link rel="stylesheet" href="assets/css/site.css">
<link rel="stylesheet" href="assets/css/estilo.css">
</head>
<body>

<!-- ══════════════ NAVBAR ══════════════ -->
${topbar}

<!-- ══════════════ LANDING ══════════════ -->
${landing}

<script src="assets/js/banner.js" defer></script>
<script src="assets/js/site.js" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, "index.html"), html);

/* --- 6. informe -------------------------------------------- */
const kb = (f) => String(Math.round(fs.statSync(path.join(ROOT, f)).size / 1024)).padStart(4) + " KB";
console.log("index.html             " + kb("index.html"));
for (const d of Object.keys(hojas)) console.log("assets/css/" + d.padEnd(11) + kb("assets/css/" + d));
for (const g of guiones)            console.log("assets/js/" + g.padEnd(12) + kb("assets/js/" + g));
if (sinMapear.size) {
  console.log("\n!! URLs remotas SIN mapear (" + sinMapear.size + "):");
  [...sinMapear].forEach((u) => console.log("   " + u));
} else {
  console.log("\nOK: no quedo ninguna URL de cargo.site sin localizar.");
}
