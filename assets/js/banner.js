/* ============================================================
   BANNER — parallax al scrollear.

   El cielo, las nubes y el logo se mueven a distinta velocidad
   mientras baja la página. Todo con transform sobre un rAF, que
   es lo único que el navegador puede animar sin recalcular
   layout. Si el banner no está en pantalla no se calcula nada.
   ============================================================ */
(function () {
  'use strict';

  var banner = document.querySelector('.uri-banner');
  if (!banner) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var cielo = banner.querySelector('.uri-banner__cielo');
  var logo  = banner.querySelector('.uri-banner__logo');
  var nubes = Array.prototype.slice.call(banner.querySelectorAll('.uri-banner__nube'));
  if (!logo) return;

  /* Cada nube se mueve distinto segun su tamano: las grandes se leen
     como cercanas y van mas rapido que las chicas del fondo.

     El factor sale de la PROPORCION de la nube contra el alto del
     banner, no de su alto en pixeles. Con pixeles estaba mal: al
     achicar las nubes el factor se desplomaba al minimo y el parallax
     dejaba de notarse, que es exactamente lo que pasaba. */
  var capas = nubes.map(function (n, i) {
    var alto = parseFloat(getComputedStyle(n).height) || 40;
    var proporcion = Math.min(alto / Math.max(banner.offsetHeight, 1), 1);
    return { el: n, f: 0.26 + proporcion * 0.62 + (i % 3) * 0.03 };
  });

  var enPantalla = true;
  var actual = 0, objetivo = 0, corriendo = false;

  new IntersectionObserver(function (e) {
    enPantalla = e[0].isIntersecting;
    if (enPantalla) pedirFrame();
  }, { threshold: 0 }).observe(banner);

  function pedirFrame() {
    if (corriendo) return;
    corriendo = true;
    requestAnimationFrame(frame);
  }

  function frame() {
    /* lerp: el valor persigue al scroll en vez de saltar con él.
       Da la sensación de peso, igual que las nubes del banner. */
    actual += (objetivo - actual) * 0.12;
    var d = actual;

    if (cielo) cielo.style.transform = 'translate3d(0,' + (d * 0.26).toFixed(1) + 'px,0) scale(1.08)';
    logo.style.transform = 'translate(-50%,-50%) translate3d(0,' + (d * 0.42).toFixed(1) + 'px,0)';
    logo.style.opacity = Math.max(0, 1 - Math.abs(d) / 520).toFixed(3);

    for (var i = 0; i < capas.length; i++) {
      capas[i].el.style.setProperty('--parallax', (d * capas[i].f).toFixed(1) + 'px');
    }

    /* seguir sólo mientras falte distancia por recorrer */
    if (enPantalla && Math.abs(objetivo - actual) > 0.25) requestAnimationFrame(frame);
    else corriendo = false;
  }

  addEventListener('scroll', function () {
    objetivo = window.scrollY || 0;
    if (enPantalla) pedirFrame();
  }, { passive: true });

  pedirFrame();
})();
