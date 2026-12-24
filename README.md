# uri — portfolio

Sitio personal de Uriel Borits (director de arte). HTML, CSS y JavaScript
plano, sin framework ni build step obligatorio. Se publica con GitHub Pages.

## Estructura

```
index.html              página completa (generada por tools/build.js)
assets/
  css/site.css          estilos del landing
  css/topbar.css        estilos de la navbar
  img/                  imágenes (portadas, boards, logos, premios)
  video/                casos en video, ya comprimidos para web
src/                    fuentes: fragmentos de HTML y CSS
  asset-map.json        URL vieja de cargo -> ruta local
tools/
  build.js              arma index.html desde src/
  compress-video.sh     comprime los originales a tamaño web
site.config.json        URL del sitio, título y descripción
404.html                manda cualquier ruta suelta al hash correcto
_originales/            material pesado sin comprimir (fuera de git)
```

## Cómo editar

El contenido vive en `src/` (`landing.html`, `landing.css`, `topbar.html`,
`topbar.css`). Después de tocar cualquiera de esos:

```bash
node tools/build.js
```

Eso reescribe `index.html` y los CSS, y reemplaza cualquier URL remota por
su ruta local. Si alguna URL no tiene equivalente local, el script lo avisa.

Para editar algo chico y puntual, se puede tocar `index.html` directo —
pero ojo: el próximo `build.js` lo pisa.

## Videos

Los originales pesaban 939 MB en total, arriba del límite de 100 MB por
archivo de GitHub. Se recomprimen a 1080p H.264 con `faststart`:

```bash
FFBIN=/ruta/al/bin/de/ffmpeg bash tools/compress-video.sh
```

Los originales se guardan en `_originales/` y no se suben.

## Publicar

Cada push a `main` lo publica GitHub Pages automáticamente.

```bash
git add -A && git commit -m "..." && git push
```

El archivo `.nojekyll` evita que GitHub procese el sitio con Jekyll, que
si no ignora las carpetas que empiezan con guión bajo.
