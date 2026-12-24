/* ============================================================
   BUILD — arma index.html autonomo desde los fragmentos.
   uso:  node tools/build.js
   ============================================================ */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const SRC  = path.resolve(ROOT, "src");               // fuentes, dentro del repo
const map  = JSON.parse(fs.readFileSync(path.join(SRC, "asset-map.json"), "utf8"));
const cfg  = JSON.parse(fs.readFileSync(path.join(ROOT, "site.config.json"), "utf8"));

const read = f => fs.readFileSync(path.join(SRC, f), "utf8");

/* --- 1. reemplazar URLs remotas por rutas locales ---------- */
let sinMapear = new Set();
function localizar(txt, prefijo) {
  return txt.replace(/https?:\/\/[^"'()\s<>\\]+/g, (u) => {
    if (!/freight\.cargo\.site|i\.ytimg\.com/.test(u)) return u;   // fuentes, redes: quedan
    if (map[u]) return prefijo + map[u];
    sinMapear.add(u);
    return u;
  });
}

/* --- 2. CSS ------------------------------------------------ */
// el CSS vive en assets/css/, los assets en assets/ -> subir un nivel
fs.writeFileSync(path.join(ROOT, "assets/css/site.css"),   localizar(read("landing.css"), "../"));
fs.writeFileSync(path.join(ROOT, "assets/css/topbar.css"), localizar(read("topbar.css"), "../"));

/* --- 3. fragmentos HTML ------------------------------------ */
// index.html esta en la raiz -> rutas tal cual
let topbar  = localizar(read("topbar.html"), "");
let landing = localizar(read("landing.html"), "");

// el topbar traia sus propios <link>: se izan al <head>
topbar = topbar.replace(/^[ \t]*<link[^>]*>[ \t]*\r?\n/gm, "");

/* --- 4. documento ------------------------------------------ */
const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>uri — Director de Arte</title>
<meta name="description" content="Portfolio de Uriel Borits, director de arte. Campañas, piezas y casos para Spotify, Converse, Budweiser, Duolingo y más.">
<meta name="theme-color" content="#0b0b0c">
<link rel="canonical" href="https://SITE_URL/">

<meta property="og:type" content="website">
<meta property="og:title" content="uri — Director de Arte">
<meta property="og:description" content="Portfolio de Uriel Borits, director de arte.">
<meta property="og:image" content="https://SITE_URL/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">

<link rel="icon" href="assets/img/favicon.png">
<link rel="apple-touch-icon" href="assets/img/favicon.png">

<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;700&display=swap" rel="stylesheet">

<link rel="stylesheet" href="assets/css/topbar.css">
<link rel="stylesheet" href="assets/css/site.css">
</head>
<body>

<!-- ══════════════ NAVBAR ══════════════ -->
${topbar}

<!-- ══════════════ LANDING ══════════════ -->
${landing}

</body>
</html>
`;

fs.writeFileSync(path.join(ROOT, "index.html"),
  html.replace(/https:\/\/SITE_URL/g, cfg.url.replace(/\/$/, "")));

/* --- 5. informe -------------------------------------------- */
const kb = f => Math.round(fs.statSync(path.join(ROOT, f)).size / 1024) + " KB";
console.log("index.html            " + kb("index.html"));
console.log("assets/css/site.css   " + kb("assets/css/site.css"));
console.log("assets/css/topbar.css " + kb("assets/css/topbar.css"));
if (sinMapear.size) {
  console.log("\n!! URLs remotas SIN mapear (" + sinMapear.size + "):");
  [...sinMapear].forEach(u => console.log("   " + u));
} else {
  console.log("\nOK: no quedo ninguna URL de cargo.site sin localizar.");
}
