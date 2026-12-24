
(function () {
  'use strict';
  if (window.__uriLandingInit) return;
  window.__uriLandingInit = true;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(pointer: fine)').matches;

  /* ════════════════════════════════════════════
     A. VISOR — gallery horizontal de paneles reales
     ════════════════════════════════════════════ */
  var viewer = document.getElementById('viewer');
  var track = document.getElementById('viewerTrack');
  var closeBtn = document.getElementById('viewerClose');
  var backdrop = document.getElementById('viewerBackdrop');
  var site = document.getElementById('site');
  var panels = Array.prototype.slice.call(track.querySelectorAll('.viewer-panel'));
  var slugs = panels.map(function (p) { return p.getAttribute('data-project'); });

  /* El visor es position:fixed y .site se desenfoca cuando esta abierto.
     Un ancestro con filter o transform rompe las dos cosas, asi que el
     visor vive colgado del <body>. */
  if (viewer.parentNode !== document.body) document.body.appendChild(viewer);

  var savedScroll = 0;
  var activeIndex = -1;
  var viewerOpen = false;
  var isOpening = false;
  var scrollTicking = false;
  var openedAt = 0;

  viewer.setAttribute('inert', '');

  function centerLeft(panel) {
    return panel.offsetLeft - (track.clientWidth - panel.offsetWidth) / 2;
  }

  /* iframes (ej. playlist de Spotify) — livianos, se cargan en activo + vecinos */
  function loadMedia(panel) {
    if (!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll('iframe[data-src]'), function (f) {
      f.src = f.getAttribute('data-src');
      f.removeAttribute('data-src');
    });
  }

  /* el <video> se carga SOLO en el panel activo (data-src se mantiene para
     poder recargarlo). preload="none" → no descarga hasta que se da play. */
  /* mode: 'auto' = bufferea ya (panel activo, así play arranca al toque);
     'metadata' = solo la cabecera (paneles vecinos, listos sin bajar el video) */
  function loadVideo(panel, mode) {
    if (!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll('video'), function (v) {
      var ds = v.getAttribute('data-src');
      if (ds && !v.getAttribute('src')) { v.setAttribute('src', ds); }
      if (mode) { try { v.preload = mode; } catch (e) {} }
    });
  }

  /* al salir de un panel, libera el video (buffers + memoria) */
  function unloadVideo(panel) {
    if (!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll('video'), function (v) {
      if (!v.getAttribute('src')) return;
      try {
        v.pause();
        v.removeAttribute('src');
        v.load();
        var p = v.closest ? v.closest('.uri-vplayer') : null;
        if (p) p.classList.remove('is-playing', 'is-ended', 'is-buffering');
      } catch (e) {}
    });
  }

  function pauseMedia(panel) {
    if (!panel) return;
    Array.prototype.forEach.call(panel.querySelectorAll('iframe'), function (f) {
      if (f.src && f.src.indexOf('player.vimeo') > -1) {
        try { f.contentWindow.postMessage('{"method":"pause"}', '*'); } catch (e) {}
      }
    });
    Array.prototype.forEach.call(panel.querySelectorAll('video'), function (v) {
      try { v.pause(); } catch (e) {}
    });
  }

  /* ── reproductor de video custom (controles glassmorphic unificados) ── */
  var VP_ICON = {
    play: '<svg class="uri-vplayer__ic-play" viewBox="0 0 24 24"><path d="M8 5 L19 12 L8 19 Z" fill="currentColor"></path></svg>',
    pause: '<svg class="uri-vplayer__ic-pause" viewBox="0 0 24 24"><path d="M7 5 H10 V19 H7 Z M14 5 H17 V19 H14 Z" fill="currentColor"></path></svg>',
    replay: '<svg class="uri-vplayer__ic-replay" viewBox="0 0 24 24"><path d="M3 12 a9 9 0 1 0 2.6-6.3 M3 4 V8.5 H7.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg>',
    vol: '<svg class="uri-vplayer__ic-vol" viewBox="0 0 24 24"><path d="M4 9 H7 L12 5 V19 L7 15 H4 Z" fill="currentColor"></path><path d="M16 9 a4 4 0 0 1 0 6 M18.6 6.4 a8 8 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>',
    muted: '<svg class="uri-vplayer__ic-muted" viewBox="0 0 24 24"><path d="M4 9 H7 L12 5 V19 L7 15 H4 Z" fill="currentColor"></path><path d="M16.5 9.5 L21.5 14.5 M21.5 9.5 L16.5 14.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"></path></svg>',
    fs: '<svg class="uri-vplayer__ic-fs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 3 H21 V9 M21 3 L14 10 M9 21 H3 V15 M3 21 L10 14"></path></svg>',
    fsexit: '<svg class="uri-vplayer__ic-fsexit" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14 H10 V20 M20 10 H14 V4 M14 10 L21 3 M3 21 L10 14"></path></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19.43 12.98 c.04-.32.07-.64.07-.98 0-.34-.03-.66-.07-.98 l2.11-1.65 c.19-.15.24-.42.12-.64 l-2-3.46 c-.12-.22-.39-.3-.61-.22 l-2.49 1 c-.52-.4-1.08-.73-1.69-.98 l-.38-2.65 C14.46 2.18 14.25 2 14 2 h-4 c-.25 0-.46.18-.49.42 l-.38 2.65 c-.61.25-1.17.59-1.69.98 l-2.49-1 c-.23-.09-.49 0-.61.22 l-2 3.46 c-.13.22-.07.49.12.64 l2.11 1.65 c-.04.32-.07.65-.07.98 0 .33.03.66.07.98 l-2.11 1.65 c-.19.15-.24.42-.12.64 l2 3.46 c.12.22.39.3.61.22 l2.49-1 c.52.4 1.08.73 1.69.98 l.38 2.65 c.03.24.24.42.49.42 h4 c.25 0 .46-.18.49-.42 l.38-2.65 c.61-.25 1.17-.59 1.69-.98 l2.49 1 c.23.09.49 0 .61-.22 l2-3.46 c.12-.22.07-.49-.12-.64 l-2.11-1.65 z M12 15.5 c-1.93 0-3.5-1.57-3.5-3.5 s1.57-3.5 3.5-3.5 3.5 1.57 3.5 3.5-1.57 3.5-3.5 3.5 z"></path></svg>'
  };

  /* construye los controles (una sola plantilla) y conecta todo */
  function initVideoPlayer(root) {
    var video = root.querySelector('.uri-vplayer__video');
    if (!video || root.querySelector('.uri-vplayer__controls')) return;

    /* pastilla de marca: logo uri + nombre del proyecto (personalidad) */
    var vpanel = root.closest ? root.closest('.viewer-panel') : null;
    var pname = vpanel ? (vpanel.getAttribute('aria-label') || '') : '';
    root.insertAdjacentHTML('afterbegin',
      '<div class="uri-vplayer__brand"><img class="uri-vplayer__brand-logo" src="https://freight.cargo.site/t/original/i/G2803263940093839576217518797294/Recurso-1automostornve.png" alt="" decoding="async"><span class="uri-vplayer__brand-name">' + pname + '</span></div>'
    );

    /* miniatura: la imagen del banner recortada (cover) + scrim para contraste;
       desubicado suma un tinte verde via data-tint */
    var posterUrl = root.getAttribute('data-poster');
    var posterStyle = '';
    if (posterUrl) {
      var tint = root.getAttribute('data-tint');
      posterStyle = ' style="background-image:linear-gradient(180deg, rgba(0,0,0,0.1), rgba(0,0,0,0.36))' +
        (tint ? ', linear-gradient(' + tint + ', ' + tint + ')' : '') +
        ', url(\'' + posterUrl + '\')"';
    }

    root.insertAdjacentHTML('beforeend',
      '<button class="uri-vplayer__poster" type="button" aria-label="reproducir"' + posterStyle + '><span class="uri-vplayer__bigplay"><svg viewBox="0 0 24 24"><path d="M9 6 L18 12 L9 18 Z"></path></svg></span></button>' +
      '<div class="uri-vplayer__loading" aria-hidden="true"><img class="uri-vplayer__loading-logo" src="https://freight.cargo.site/t/original/i/G2803263940093839576217518797294/Recurso-1automostornve.png" alt="" decoding="async"></div>' +
      '<div class="uri-vplayer__controls">' +
        '<div class="uri-vplayer__scrub">' +
          '<span class="uri-vplayer__t uri-vplayer__cur">0:00</span>' +
          '<div class="uri-vplayer__bar uri-vplayer__seek"><div class="uri-vplayer__fill"></div></div>' +
          '<span class="uri-vplayer__t uri-vplayer__dur">0:00</span>' +
        '</div>' +
        '<div class="uri-vplayer__row">' +
          '<div class="uri-vplayer__group">' +
            '<button class="uri-vplayer__btn js-play" type="button" aria-label="play/pausa">' + VP_ICON.play + VP_ICON.pause + VP_ICON.replay + '</button>' +
            '<button class="uri-vplayer__btn js-mute" type="button" aria-label="silenciar">' + VP_ICON.vol + VP_ICON.muted + '</button>' +
            '<div class="uri-vplayer__bar uri-vplayer__vol"><div class="uri-vplayer__vfill"></div></div>' +
          '</div>' +
          '<div class="uri-vplayer__group">' +
            '<div class="uri-vplayer__settings">' +
              '<button class="uri-vplayer__btn js-settings" type="button" aria-label="velocidad">' + VP_ICON.gear + '</button>' +
              '<div class="uri-vplayer__menu">' +
                '<span class="uri-vplayer__menu-label">Velocidad</span>' +
                '<button class="uri-vplayer__menu-item js-speed" type="button" data-speed="0.5">0.5×</button>' +
                '<button class="uri-vplayer__menu-item js-speed is-active" type="button" data-speed="1">1×</button>' +
                '<button class="uri-vplayer__menu-item js-speed" type="button" data-speed="1.5">1.5×</button>' +
                '<button class="uri-vplayer__menu-item js-speed" type="button" data-speed="2">2×</button>' +
              '</div>' +
            '</div>' +
            '<button class="uri-vplayer__btn js-fs" type="button" aria-label="pantalla completa">' + VP_ICON.fs + VP_ICON.fsexit + '</button>' +
          '</div>' +
        '</div>' +
      '</div>'
    );

    var fill = root.querySelector('.uri-vplayer__fill');
    var seek = root.querySelector('.uri-vplayer__seek');
    var volBar = root.querySelector('.uri-vplayer__vol');
    var vfill = root.querySelector('.uri-vplayer__vfill');
    var curEl = root.querySelector('.uri-vplayer__cur');
    var durEl = root.querySelector('.uri-vplayer__dur');
    var muteBtn = root.querySelector('.js-mute');
    var fsBtn = root.querySelector('.js-fs');
    var speedBtns = root.querySelectorAll('.js-speed');

    function fmt(s) {
      s = Math.floor(isFinite(s) ? s : 0);
      var m = Math.floor(s / 60), r = s % 60;
      return m + ':' + (r < 10 ? '0' : '') + r;
    }
    function toggle() {
      if (root.classList.contains('is-ended')) {
        video.currentTime = 0;
        root.classList.remove('is-ended');
      }
      if (video.paused) {
        buzz(10);
        sfx.play();
        /* si todavía no hay data suficiente, mostrar la carga al instante */
        if (video.readyState < 3) root.classList.add('is-buffering');
        try { video.play(); } catch (e) {}
      }
      else video.pause();
    }

    Array.prototype.forEach.call(root.querySelectorAll('.js-play, .uri-vplayer__poster'), function (b) {
      b.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    });
    video.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
    /* is-started: una vez que arrancó, el poster NO vuelve al pausar
       (así ves el frame donde pausaste). Solo reaparece al terminar (replay). */
    video.addEventListener('play', function () { root.classList.add('is-playing', 'is-started'); root.classList.remove('is-ended'); });
    video.addEventListener('pause', function () { root.classList.remove('is-playing'); });
    video.addEventListener('ended', function () { root.classList.add('is-ended'); root.classList.remove('is-playing', 'is-started'); });

    /* estados de carga → overlay con el logo uri */
    video.addEventListener('waiting', function () { root.classList.add('is-buffering'); });
    video.addEventListener('stalled', function () { root.classList.add('is-buffering'); });
    video.addEventListener('playing', function () { root.classList.remove('is-buffering'); });
    video.addEventListener('canplay', function () { root.classList.remove('is-buffering'); });

    video.addEventListener('timeupdate', function () {
      var p = video.duration ? (video.currentTime / video.duration) * 100 : 0;
      if (fill) fill.style.width = p + '%';
      if (curEl) curEl.textContent = fmt(video.currentTime);
    });
    video.addEventListener('loadedmetadata', function () {
      if (durEl) durEl.textContent = fmt(video.duration);
      if (vfill) vfill.style.width = (video.volume * 100) + '%';
    });
    video.addEventListener('volumechange', function () {
      root.classList.toggle('is-muted', video.muted || video.volume === 0);
      if (vfill && !video.muted) vfill.style.width = (video.volume * 100) + '%';
    });

    if (seek) seek.addEventListener('click', function (e) {
      e.stopPropagation();
      var r = seek.getBoundingClientRect();
      var p = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      if (video.duration) video.currentTime = p * video.duration;
      if (fill) fill.style.width = (p * 100) + '%';
    });

    if (volBar) volBar.addEventListener('click', function (e) {
      e.stopPropagation();
      var r = volBar.getBoundingClientRect();
      var p = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
      video.volume = p;
      video.muted = (p === 0);
      if (vfill) vfill.style.width = (p * 100) + '%';
    });

    if (muteBtn) muteBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      video.muted = !video.muted;
      if (vfill) vfill.style.width = (video.muted ? 0 : video.volume * 100) + '%';
    });

    Array.prototype.forEach.call(speedBtns, function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        video.playbackRate = parseFloat(b.getAttribute('data-speed'));
        Array.prototype.forEach.call(speedBtns, function (x) { x.classList.remove('is-active'); });
        b.classList.add('is-active');
        root.classList.remove('is-menu');
      });
    });

    var settingsBtn = root.querySelector('.js-settings');
    if (settingsBtn) settingsBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      root.classList.toggle('is-menu');
    });
    document.addEventListener('click', function (e) {
      if (!root.contains(e.target)) root.classList.remove('is-menu');
    });

    if (fsBtn) fsBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var active = document.fullscreenElement || document.webkitFullscreenElement;
      if (active) {
        (document.exitFullscreen || document.webkitExitFullscreen || function () {}).call(document);
      } else if (root.requestFullscreen) {
        root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
      } else if (video.webkitEnterFullscreen) {
        /* iOS: el contenedor no puede ir a fullscreen, solo el <video> */
        try { video.webkitEnterFullscreen(); } catch (e2) {}
      }
    });
    function syncFs() {
      var active = document.fullscreenElement || document.webkitFullscreenElement;
      root.classList.toggle('is-fs', active === root);
    }
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
  }

  /* EmperaGOAT: la img (base64 en la card) se copia a la portada y al poster */
  Array.prototype.forEach.call(document.querySelectorAll('.uri-vplayer'), initVideoPlayer);

  function setActivePanel(i) {
    if (i === activeIndex || i < 0 || i >= panels.length) return;
    if (activeIndex > -1) {
      panels[activeIndex].classList.remove('is-active');
      pauseMedia(panels[activeIndex]);
      /* whoosh solo al deslizar entre paneles (no en la apertura inicial) */
      if (viewerOpen && !isOpening) sfx.slide();
    }
    activeIndex = i;
    panels[i].classList.add('is-active');

    /* Solo los paneles cerca del activo pintan su lava. La lava es la
       capa de manchas de color del encabezado, y aunque ya esta
       rebajada sigue siendo lo mas caro de dibujar del panel.
       De los diez paneles nunca se ven mas de tres a la vez, asi que
       pintar las diez al abrir era tirar siete a la basura.
       Uso un margen de dos para que la de al lado ya este lista antes
       de asomar al deslizar. */
    for (var p = 0; p < panels.length; p++) {
      panels[p].classList.toggle("cerca", Math.abs(p - i) <= 2);
    }
    /* deep link: la URL siempre refleja el proyecto activo (compartible).
       Sin acentos → links limpios: #mas-alla-de-lo-visible, #no-me-bano */
    if (viewerOpen) {
      try { history.replaceState(null, '', '#' + asciiSlug(slugs[i])); } catch (e) {}
    }
    loadMedia(panels[i]);
    loadMedia(panels[i - 1]);
    loadMedia(panels[i + 1]);
    /* precarga: el activo bufferea ya (play instantáneo), vecinos solo
       metadata, y los lejanos se liberan (memoria) */
    for (var k = 0; k < panels.length; k++) {
      if (k === i) loadVideo(panels[k], 'auto');
      else if (Math.abs(k - i) === 1) loadVideo(panels[k], 'metadata');
      else unloadVideo(panels[k]);
    }
  }

  function goTo(i, instant) {
    if (i < 0 || i >= panels.length) return;
    var x = centerLeft(panels[i]);
    /* instant: para el loop (último→primero) — salto directo, sin cruzar
       todos los paneles con un scroll largo y janky */
    if (reduceMotion || instant) {
      track.scrollLeft = x;
      setActivePanel(i);
      return;
    }
    try {
      track.scrollTo({ left: x, behavior: 'smooth' });
    } catch (e) {
      track.scrollLeft = x;
    }
  }

  /* háptica: mini vibración en mobile (Android; iOS no expone la API) */
  function buzz(ms) {
    if (navigator.vibrate) { try { navigator.vibrate(ms || 12); } catch (e) {} }
  }

  /* slug sin acentos para URLs limpias: "más-allá" → "mas-alla" */
  function asciiSlug(s) {
    try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
    return s.replace(/[^a-zA-Z0-9-]+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
  }

  /* ── SFX (solo desktop): samples MP3 reales de uri, tocados con Web Audio.
     Clicks "creamy" con pitch levemente aleatorio para que nunca suenen igual. */
  var sfx = (function () {
    /* audio también en mobile (open/close/slide/play por touch); el hover
       queda solo en desktop porque en touch no existe */
    var enabled = !reduceMotion && !!(window.AudioContext || window.webkitAudioContext);
    var RUTA = "assets/audio/";
    var ctx = null, master = null, lastHover = 0, lastClick = -1, decoded = false;
    var buf = { open: null, close: null, slide: null, clicks: [] };

    /* cada sample se baja una sola vez y se decodifica a AudioBuffer */
    function dec(archivo, set) {
      if (!ctx) return;
      fetch(RUTA + archivo)
        .then(function (r) { return r.ok ? r.arrayBuffer() : Promise.reject(); })
        .then(function (bytes) { ctx.decodeAudioData(bytes, set, function () {}); })
        .catch(function () {});
    }
    function ensure() {
      if (!enabled) return null;
      if (!ctx) {
        try {
          ctx = new (window.AudioContext || window.webkitAudioContext)();
          master = ctx.createGain();
          master.gain.value = 0.9;
          master.connect(ctx.destination);
        } catch (e) { enabled = false; return null; }
      }
      if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
      if (!decoded) {
        decoded = true;
        dec("open.mp3",  function (d) { buf.open = d; });
        dec("close.mp3", function (d) { buf.close = d; });
        dec("slide.mp3", function (d) { buf.slide = d; });
        [1, 2, 3, 4].forEach(function (n, i) {
          dec("click-" + n + ".mp3", function (d) { buf.clicks[i] = d; });
        });
      }
      return ctx;
    }
    function playBuf(b, vol, jitter) {
      if (!b) return;
      var c = ensure();
      if (!c || c.state !== 'running') return;
      try {
        var s = c.createBufferSource();
        s.buffer = b;
        if (jitter) s.playbackRate.value = 1 + (Math.random() * 2 - 1) * jitter;
        var g = c.createGain();
        g.gain.value = vol;
        s.connect(g); g.connect(master);
        s.onended = function () { try { s.disconnect(); g.disconnect(); } catch (e) {} };
        s.start(0);
      } catch (e) {}
    }
    /* reintento único: si el sample todavía se está decodificando en la 1ra
       interacción, lo toca apenas está listo (evita el primer disparo mudo) */
    function playSoon(getter, vol) {
      var b = getter();
      if (b) { playBuf(b, vol); return; }
      window.setTimeout(function () { var b2 = getter(); if (b2) playBuf(b2, vol); }, 130);
    }
    function clickBuf() {
      var arr = buf.clicks.filter(Boolean);
      if (!arr.length) return null;
      var i; do { i = Math.floor(Math.random() * arr.length); } while (arr.length > 1 && i === lastClick);
      lastClick = i;
      return arr[i];
    }
    return {
      unlock: ensure,
      hover: function () {
        if (!finePointer) return;           /* hover-click: solo desktop */
        var now = Date.now();
        if (now - lastHover < 65) return;   /* throttle: teclado, no metralleta */
        lastHover = now;
        playBuf(clickBuf(), 0.55, 0.11);
      },
      open:  function () { playSoon(function () { return buf.open; }, 0.95); },
      close: function () { playSoon(function () { return buf.close; }, 0.95); },
      slide: function () { playSoon(function () { return buf.slide; }, 0.9); },
      play:  function () { playBuf(clickBuf(), 0.7, 0.05); }
    };
  })();

  /* desbloquea el audio con el primer gesto real (requisito del navegador).
     Escucha varios tipos de gesto y reintenta hasta que el contexto quede
     "running" — así el 1er click ya deja los sonidos listos, sin tener que
     abrir/cerrar un proyecto primero. */
  (function () {
    var evs = ['pointerdown', 'mousedown', 'touchstart', 'keydown', 'click'];
    function unlock() {
      var ctx = sfx.unlock();
      if (ctx && ctx.state === 'running') {
        evs.forEach(function (ev) { document.removeEventListener(ev, unlock, true); });
      }
    }
    evs.forEach(function (ev) { document.addEventListener(ev, unlock, true); });
  })();

  /* ── DEEP LINKS ──
     tudominio.com/#spotifuck abre el visor directo en ese proyecto.
     Acepta el slug con o sin acentos (#mas-alla-de-lo-visible ≡ #más-allá…).
     (#proyectos y #yo no son slugs → siguen siendo anclas de scroll) */
  (function () {
    function slugFromHash() {
      var h = (location.hash || '').replace('#', '');
      try { h = decodeURIComponent(h); } catch (e) {}
      h = asciiSlug(h);
      for (var si = 0; si < slugs.length; si++) {
        if (asciiSlug(slugs[si]) === h) return slugs[si];
      }
      return null;
    }
    var initial = slugFromHash();
    if (initial) {
      /* esperar a que el layout asiente antes de abrir */
      window.setTimeout(function () {
        openProject(initial);
        /* re-asegurar la posición: en la primera carga, imágenes/fuentes
           pueden mover el track y devolverlo al panel 0 */
        window.setTimeout(function () {
          var ti = slugs.indexOf(initial);
          if (viewerOpen && ti > -1 && activeIndex !== ti) {
            track.scrollLeft = centerLeft(panels[ti]);
            setActivePanel(ti);
          }
        }, 900);
      }, 300);
    }
    window.addEventListener('hashchange', function () {
      var s = slugFromHash();
      if (s) openProject(s);   /* si ya está abierto, goTo() desliza */
    });
  })();

  function openProject(slug) {
    var i = slugs.indexOf(slug);
    if (i < 0) return;
    if (viewerOpen) { goTo(i); return; }

    buzz(12);
    sfx.open();
    viewerOpen = true;
    isOpening = true;
    openedAt = Date.now();
    savedScroll = window.scrollY || window.pageYOffset || 0;

    document.body.style.top = (-savedScroll) + 'px';
    document.body.classList.add('is-viewer-lock');
    if (site) site.classList.add('is-dimmed');

    viewer.removeAttribute('inert');
    viewer.classList.add('is-open');
    if (!reduceMotion) viewer.classList.add('is-opening');
    viewer.setAttribute('aria-hidden', 'false');

    var x = centerLeft(panels[i]);
    try {
      track.scrollTo({ left: x, behavior: 'instant' });
    } catch (e) {
      track.scrollLeft = x;
    }
    setActivePanel(i);

    window.setTimeout(function () {
      isOpening = false;
      viewer.classList.remove('is-opening');
    }, 760);

    try { closeBtn.focus({ preventScroll: true }); } catch (e) {}
  }

  function closeViewer() {
    if (!viewerOpen) return;
    viewerOpen = false;
    buzz(8);
    sfx.close();

    if (activeIndex > -1) pauseMedia(panels[activeIndex]);
    panels.forEach(unloadVideo);           /* libera TODOS los videos al cerrar */
    activeIndex = -1;                      /* reabrir vuelve a activar/cargar */

    viewer.classList.remove('is-open', 'is-opening');
    viewer.setAttribute('aria-hidden', 'true');
    viewer.setAttribute('inert', '');
    if (site) site.classList.remove('is-dimmed');

    document.body.classList.remove('is-viewer-lock');
    document.body.style.top = '';
    window.scrollTo(0, savedScroll);

    /* deep link: al cerrar, la URL vuelve a limpia */
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
  }

  /* tracking del panel activo según el scroll real del track */
  track.addEventListener('scroll', function () {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(function () {
      scrollTicking = false;
      if (!viewerOpen || isOpening) return;
      var center = track.scrollLeft + track.clientWidth / 2;
      var best = 0;
      var bd = Infinity;
      for (var i = 0; i < panels.length; i++) {
        var c = panels[i].offsetLeft + panels[i].offsetWidth / 2;
        var d = Math.abs(c - center);
        if (d < bd) { bd = d; best = i; }
      }
      if (best !== activeIndex) setActivePanel(best);
    });
  }, { passive: true });

  /* click en el vidrio de un panel lateral → navegar hasta él */
  panels.forEach(function (panel, i) {
    var glass = panel.querySelector('.viewer-panel__glass');
    if (glass) {
      glass.addEventListener('click', function (e) {
        e.stopPropagation();
        goTo(i);
      });
    }
  });

  /* guard: un doble-click sobre la card no debe abrir y cerrar al instante */
  function safeClose() {
    if (Date.now() - openedAt < 400) return;
    closeViewer();
  }

  closeBtn.addEventListener('click', closeViewer);
  backdrop.addEventListener('click', safeClose);
  track.addEventListener('click', function (e) {
    if (e.target === track) safeClose();
  });

  document.addEventListener('keydown', function (e) {
    if (!viewerOpen) return;
    if (e.key === 'Escape') {
      /* en pantalla completa, Esc sale del fullscreen (no cierra el visor) */
      if (document.fullscreenElement || document.webkitFullscreenElement) return;
      closeViewer();
    }
    else if (e.key === 'ArrowRight') { var nR = activeIndex + 1; goTo(nR % panels.length, nR >= panels.length); }
    else if (e.key === 'ArrowLeft') { var nL = activeIndex - 1; goTo((nL + panels.length) % panels.length, nL < 0); }
  });

  /* en resize/rotación el snap nativo puede re-snapear a otro panel:
     recentrar dos veces (próximo frame + 250ms) al panel que estaba activo */
  window.addEventListener('resize', function () {
    if (!viewerOpen || activeIndex < 0) return;
    var keep = activeIndex;
    var recenter = function () {
      var x = centerLeft(panels[keep]);
      try {
        track.scrollTo({ left: x, behavior: 'instant' });
      } catch (e) {
        track.scrollLeft = x;
      }
    };
    requestAnimationFrame(recenter);
    window.setTimeout(recenter, 250);
  });

  /* reveal de bloques internos al scrollear dentro de cada panel */
  if ('IntersectionObserver' in window && !reduceMotion) {
    panels.forEach(function (panel) {
      var scrollEl = panel.querySelector('.viewer-panel__scroll');
      var items = panel.querySelectorAll('.project-block, .project-caption, .project-section-title, .vimeo-wrapper, .clari-playlist-section');
      if (!scrollEl || !items.length) return;

      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            io.unobserve(entry.target);
          }
        });
      }, { root: scrollEl, threshold: 0.06, rootMargin: '0px 0px -8% 0px' });

      Array.prototype.forEach.call(items, function (el) {
        el.classList.add('v-anim');
        io.observe(el);
      });
    });
  }

  /* ════════════════════════════════════════════
     B. GRILLA — reveal stagger + click→visor + micro-tilt
     ════════════════════════════════════════════ */
  var projectLinks = Array.prototype.slice.call(document.querySelectorAll('.project-link'));

  if ('IntersectionObserver' in window) {
    var gridObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          gridObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.07, rootMargin: '0px 0px -24px 0px' });

    projectLinks.forEach(function (project, index) {
      project.style.setProperty('--i', index);
      gridObserver.observe(project);
    });
  } else {
    projectLinks.forEach(function (project) {
      project.classList.add('is-visible');
    });
  }

  projectLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      var slug = link.getAttribute('href');
      if (slug) {
        e.preventDefault();
        openProject(slug);
      }
    });

    if (finePointer && !reduceMotion) {
      var card = link.querySelector('.glass-card');
      if (!card) return;

      /* tick ASMR al posar el mouse sobre una card */
      link.addEventListener('mouseenter', function () { sfx.hover(); });

      link.addEventListener('mousemove', function (e) {
        var r = card.getBoundingClientRect();
        var rx = ((e.clientY - r.top) / r.height - 0.5) * -3.2;
        var ry = ((e.clientX - r.left) / r.width - 0.5) * 3.2;
        card.style.setProperty('--rx', rx.toFixed(2) + 'deg');
        card.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      });

      link.addEventListener('mouseleave', function () {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    }
  });

  /* ════════════════════════════════════════════
     C. PARALLAX DEL BLOQUE YO (nubes + floats + fade)
     ════════════════════════════════════════════ */
  var yoFloats = Array.prototype.slice.call(document.querySelectorAll(".yo-float"));
  var yoClouds = Array.prototype.slice.call(document.querySelectorAll(".yo-cloud"));
  var yoHero = document.querySelector(".yo-hero");
  var yoCenter = document.querySelector(".yo-center");
  var yoPage = document.querySelector(".yo-page");

  if ((yoFloats.length || yoClouds.length) && !reduceMotion) {

    /* Todo lo que no cambia se lee UNA vez.
       Antes cada cuadro hacia getAttribute + parseFloat por elemento, y
       sobre todo llamaba a getBoundingClientRect() DESPUES de escribir
       los 14 transforms: eso obliga al navegador a rehacer el layout ahi
       mismo, sincrono, en cada cuadro del scroll. Es el error clasico de
       leer geometria despues de escribir estilos.
       Ahora el cuadro solo ESCRIBE; lo que hay que leer esta cacheado y
       se recalcula al cambiar el tamano de la ventana. */
    var rotaciones = [-7, 8, -10, 6, -5, 10];

    var floats = yoFloats.map(function (el, i) {
      return {
        el: el,
        depth: parseFloat(el.getAttribute("data-depth")) || 0.5,
        drift: parseFloat(el.getAttribute("data-drift")) || 0,
        rot: rotaciones[i] || 0,
        fase: i * 0.8
      };
    });

    var clouds = yoClouds.map(function (el, i) {
      var v = parseFloat(el.getAttribute("data-speed")) || 0.1;
      return { el: el, x: v * 1.2 * (i % 2 === 0 ? 1 : -1), y: v * 2.6 };
    });

    var heroTop = 0, heroAlto = 1;
    function medir() {
      if (!yoHero) return;
      var r = yoHero.getBoundingClientRect();
      heroTop = r.top + (window.scrollY || 0);
      heroAlto = Math.max(r.height * 0.72, 1);
    }
    medir();
    window.addEventListener("resize", medir);

    /* con el bloque fuera de pantalla no hay nada que mover */
    var aLaVista = true;
    if ("IntersectionObserver" in window && yoPage) {
      new IntersectionObserver(function (e) {
        aLaVista = e[0].isIntersecting;
        if (aLaVista) pedir();
      }, { rootMargin: "200px" }).observe(yoPage);
    }

    function pintar() {
      yoTicking = false;
      if (!aLaVista) return;
      var s = window.scrollY || window.pageYOffset;

      for (var i = 0; i < floats.length; i++) {
        var f = floats[i];
        var x = Math.sin(s * 0.0025 + f.fase) * f.drift;
        f.el.style.transform = "translate3d(" + x.toFixed(1) + "px," +
          (s * f.depth).toFixed(1) + "px,0) rotate(" + f.rot + "deg)";
      }

      for (var k = 0; k < clouds.length; k++) {
        var c = clouds[k];
        c.el.style.transform = "translate3d(" + (s * c.x).toFixed(1) + "px," +
          (s * c.y).toFixed(1) + "px,0)";
      }

      if (yoCenter) {
        /* el progreso sale de valores cacheados: sin tocar el DOM para leer */
        var p = Math.min(Math.max((s - heroTop) / heroAlto, 0), 1);
        yoCenter.style.opacity = Math.max(1 - p * 1.15, 0).toFixed(3);
        yoCenter.style.transform = "translate3d(0," + (p * 36).toFixed(1) + "px,0)";
      }
    }

    var yoTicking = false;
    function pedir() {
      if (yoTicking) return;
      yoTicking = true;
      requestAnimationFrame(pintar);
    }

    pintar();
    window.addEventListener("scroll", pedir, { passive: true });
  }

})();
