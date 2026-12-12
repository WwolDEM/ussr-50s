/* Музей-квартира «СССР 50-е» — небольшие сценарии без зависимостей */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Сайт всегда открывается с самого верха (если в адресе нет #якоря):
     мобильные браузеры любят восстанавливать старую прокрутку, и тогда
     верх арки на первом экране уходит под «липкую» шапку. */
  if (!location.hash) {
    window.scrollTo(0, 0);
    window.addEventListener('load', function () {
      if (!location.hash && window.scrollY < 200) window.scrollTo(0, 0);
    });
  }

  /* ---------- Заголовки: разбиваем на буквы для анимации ----------
     Скринридер читает исходный текст из aria-label, буквы от него скрыты. */
  document.querySelectorAll('[data-reveal="title"]').forEach(function (title) {
    var text = title.textContent;
    title.setAttribute('aria-label', text);
    var wrap = document.createElement('span');
    wrap.setAttribute('aria-hidden', 'true');
    // буквы группируются по словам — перенос строки только между словами
    var i = 0;
    var lastChar = null;
    text.split(' ').forEach(function (word, w) {
      if (w > 0) {
        var space = document.createElement('span');
        space.className = 'char';
        space.style.setProperty('--i', i++);
        space.textContent = ' ';
        wrap.appendChild(space);
      }
      var wordEl = document.createElement('span');
      wordEl.className = 'word';
      Array.prototype.forEach.call(word, function (ch) {
        var c = document.createElement('span');
        c.className = 'char';
        c.style.setProperty('--i', i++);
        c.textContent = ch;
        wordEl.appendChild(c);
        lastChar = c;
      });
      wrap.appendChild(wordEl);
    });
    if (lastChar) lastChar.classList.add('char--last');
    title.textContent = '';
    title.appendChild(wrap);
  });

  /* подписи комнат на плане появляются по очереди */
  document.querySelectorAll('.plan__room').forEach(function (btn, i) {
    btn.style.setProperty('--i', i);
  });

  /* ---------- Появление при прокрутке ----------
     Элементы, попавшие в экран одновременно, появляются «лесенкой».
     Проверяем по getBoundingClientRect, а не IntersectionObserver:
     тот учитывает clip-path, и фото, закрытое «шторкой», для него невидимо. */
  var pendingReveal = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));

  function checkReveal() {
    if (!pendingReveal.length) return;
    // пока идёт переход между страницами — появление ждёт
    if (document.documentElement.classList.contains('tt-playing')) return;
    var atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    var line = atBottom ? Infinity : window.innerHeight * 0.9;
    var batch = [];
    pendingReveal = pendingReveal.filter(function (el) {
      var r = el.getBoundingClientRect();
      var visible = r.top < line && r.bottom > 0;
      if (visible) batch.push({ el: el, r: r });
      return !visible;
    });
    batch
      .sort(function (a, b) { return (a.r.top - b.r.top) || (a.r.left - b.r.left); })
      .forEach(function (item, i) {
        item.el.style.setProperty('--d', Math.min(i, 6) * 0.09 + 's');
        item.el.classList.add('is-in');
      });
  }

  if (reduceMotion) {
    pendingReveal.forEach(function (el) { el.classList.add('is-in'); });
    pendingReveal = [];
  }

  /* ---------- Проверка появления при прокрутке ---------- */
  var ticking = false;

  function requestReveal() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        checkReveal();
      });
    }
  }

  window.addEventListener('scroll', requestReveal, { passive: true });
  window.addEventListener('resize', requestReveal);
  window.addEventListener('load', requestReveal);
  checkReveal();

  /* ---------- Переход между белой и чёрной страницами ----------
     Ссылки с data-theme-link="dark|light" ведут на страницу другой темы.
     На чёрную: «диафрагма» сжимается к точке клика, на новой странице
     раскрывается из той же точки (координаты — долями экрана — передаются
     через sessionStorage). На белую: ламели-«жалюзи» закрываются,
     на новой странице открываются. Без вспышек и мигания.
     Класс tt-playing ставится ещё в <head>, чтобы страница не мелькнула. */
  var TT_KEY = 'theme-transition';
  var TT_AT = 'theme-transition-at';
  var SLATS = 10;
  var html = document.documentElement;
  var intro = html.classList.contains('tt-dark') ? 'dark'
            : html.classList.contains('tt-light') ? 'light' : null;
  var introAt = null;
  try {
    introAt = (sessionStorage.getItem(TT_AT) || '').split(',').map(parseFloat);
    sessionStorage.removeItem(TT_KEY);
    sessionStorage.removeItem(TT_AT);
  } catch (e) { /* хранилище недоступно */ }

  function endIntro() {
    html.classList.remove('tt-playing', 'tt-dark', 'tt-light');
    checkReveal();
  }

  function makeOverlay(cls) {
    var el = document.createElement('div');
    el.className = 'tt ' + cls;
    el.setAttribute('aria-hidden', 'true');
    if (cls.indexOf('tt--blinds') > -1) {
      for (var i = 0; i < SLATS; i++) {
        var slat = document.createElement('i');
        slat.className = 'tt__slat';
        slat.style.setProperty('--i', i);
        el.appendChild(slat);
      }
    }
    document.body.appendChild(el);
    return el;
  }

  // «диафрагма» с центром в (x, y): радиус до дальнего угла экрана
  function makeIris(cls, x, y) {
    var w = window.innerWidth;
    var h = window.innerHeight;
    var el = makeOverlay('tt--iris ' + cls);
    el.style.setProperty('--cx', x + 'px');
    el.style.setProperty('--cy', y + 'px');
    el.style.setProperty('--tt-rmax', Math.ceil(Math.hypot(Math.max(x, w - x), Math.max(y, h - y))) + 'px');
    return el;
  }

  if (intro) html.classList.add('tt-arrived');

  if (intro && reduceMotion) {
    endIntro();
  } else if (intro === 'dark') {
    var at = introAt && introAt.length === 2 && !isNaN(introAt[0]) ? introAt : [0.5, 0.5];
    var iris = makeIris('tt--iris-open', at[0] * window.innerWidth, at[1] * window.innerHeight);
    html.classList.remove('tt-dark');
    setTimeout(endIntro, 150);
    setTimeout(function () { iris.remove(); }, 800);
  } else if (intro === 'light') {
    var blinds = makeOverlay('tt--blinds tt--blinds-open');
    html.classList.remove('tt-light');
    setTimeout(endIntro, 150);
    setTimeout(function () { blinds.remove(); }, 900);
  }

  document.querySelectorAll('[data-theme-link]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (reduceMotion) return; // обычный переход
      e.preventDefault();
      var theme = link.dataset.themeLink;
      // точка, к которой сжимается диафрагма: клик или центр ссылки (клавиатура)
      var r = link.getBoundingClientRect();
      var x = e.clientX || r.left + r.width / 2;
      var y = e.clientY || r.top + r.height / 2;
      if (theme === 'dark') {
        makeIris('tt--iris-close', x, y);
      } else {
        makeOverlay('tt--blinds tt--blinds-close');
      }
      try {
        sessionStorage.setItem(TT_KEY, theme);
        sessionStorage.setItem(TT_AT, (x / window.innerWidth).toFixed(4) + ',' + (y / window.innerHeight).toFixed(4));
      } catch (err) { /* без вступления */ }
      setTimeout(function () { window.location.href = link.href; }, theme === 'dark' ? 580 : 620);
    });
  });

  // «назад» из кэша браузера: убрать закрывающий слой, если остался
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    document.querySelectorAll('.tt').forEach(function (el) { el.remove(); });
    html.classList.remove('tt-playing', 'tt-dark', 'tt-light');
  });

  /* ---------- Яндекс.Карта в контактах ----------
     JavaScript API Яндекс.Карт (без рекламы, в отличие от виджета-iframe).
     Скрипт грузится, только когда блок карты подходит к экрану.
     Колесо мыши страницу не перехватывает; на телефоне карту двигают
     двумя пальцами, одним — прокручивается страница.
     Ключ API (бесплатный, developer.tech.yandex.ru) можно добавить в YMAPS_KEY. */
  var YMAPS_KEY = '';
  var mapEl = document.querySelector('[data-yandex-map]');

  function initYandexMap() {
    var lat = parseFloat(mapEl.dataset.lat);
    var lon = parseFloat(mapEl.dataset.lon);
    var touch = window.matchMedia('(pointer: coarse)').matches;
    var map = new window.ymaps.Map(mapEl, {
      center: [lat, lon],
      zoom: 16,
      controls: []
    }, {
      suppressMapOpenBlock: true
    });
    // кнопки масштаба — справа: слева у рамки карты скругление
    map.controls.add('zoomControl', {
      size: 'small',
      position: { right: 16, top: Math.round(mapEl.clientHeight * 0.38) }
    });
    map.behaviors.disable('scrollZoom');
    if (touch) map.behaviors.disable('drag');
    map.geoObjects.add(new window.ymaps.Placemark([lat, lon], {
      iconCaption: 'Дом с лампочкой',
      hintContent: 'Музей-квартира «СССР 50-е», 2-я Парковая ул., 18, кв. 1'
    }, {
      preset: 'islands#dotIconWithCaption',
      iconColor: '#EF6406'
    }));
    mapEl.closest('.contacts__map').classList.add('is-loaded');
  }

  function loadYandexMap() {
    if (window.ymaps) { window.ymaps.ready(initYandexMap); return; }
    var s = document.createElement('script');
    s.src = 'https://api-maps.yandex.ru/2.1/?lang=ru_RU' + (YMAPS_KEY ? '&apikey=' + YMAPS_KEY : '');
    s.async = true;
    s.onload = function () { window.ymaps.ready(initYandexMap); };
    document.head.appendChild(s);
  }

  if (mapEl) {
    if ('IntersectionObserver' in window) {
      var mapObserver = new IntersectionObserver(function (entries) {
        if (entries.some(function (e) { return e.isIntersecting; })) {
          mapObserver.disconnect();
          loadYandexMap();
        }
      }, { rootMargin: '600px 0px' });
      mapObserver.observe(mapEl.closest('.contacts__map'));
    } else {
      loadYandexMap();
    }
  }

  /* ---------- Мобильное меню (бургер) ---------- */
  var siteHeader = document.querySelector('.header');
  var burger = siteHeader && siteHeader.querySelector('.header__burger');

  function setMenu(open) {
    if (!burger) return;
    siteHeader.classList.toggle('is-open', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    document.body.style.overflow = open ? 'hidden' : '';
  }

  if (burger) {
    burger.addEventListener('click', function () {
      setMenu(!siteHeader.classList.contains('is-open'));
    });
    siteHeader.querySelectorAll('.header__nav a, .header__rent').forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && siteHeader.classList.contains('is-open')) {
        setMenu(false);
        burger.focus();
      }
    });
    window.matchMedia('(min-width: 1280px)').addEventListener('change', function (e) {
      if (e.matches) setMenu(false);
    });
  }

  /* ---------- Слайдеры: «жильцы» и «события» ----------
     Разметка: [data-slider] > .slider__track > .slider__slide (+ .is-active),
     кнопки [data-slider-prev] / [data-slider-next].
     Чтобы добавить слайд, скопируйте <article class="slider__slide"> внутри трека. */
  document.querySelectorAll('[data-slider]').forEach(function (slider) {
    var slides = Array.prototype.slice.call(slider.querySelectorAll('.slider__slide'));
    // стрелки есть у каждого билета — уезжают и приезжают вместе с ним
    var arrows = Array.prototype.slice.call(slider.querySelectorAll('[data-slider-prev], [data-slider-next]'));
    var index = Math.max(0, slides.findIndex(function (s) { return s.classList.contains('is-active'); }));
    var single = slides.length < 2;

    var leaveTimer = null;

    /* dir: 1 — «вперёд» (→), -1 — «назад» (←), 0 — без анимации.
       Уходящий слайд получает .is-leaving, входящий — .is-entering;
       направление движения берётся из --dir (см. CSS «перелистывание»). */
    function show(i, dir) {
      var prevIndex = index;
      index = (i + slides.length) % slides.length;
      if (dir) {
        slider.style.setProperty('--dir', dir);
        clearTimeout(leaveTimer);
        slides.forEach(function (s) { s.classList.remove('is-leaving', 'is-entering'); });
        if (prevIndex !== index) slides[prevIndex].classList.add('is-leaving');
        slides[index].classList.add('is-entering');
        leaveTimer = setTimeout(function () {
          slides.forEach(function (s) { s.classList.remove('is-leaving', 'is-entering'); });
        }, 1200);
      }
      slides.forEach(function (slide, n) {
        var active = n === index;
        slide.classList.toggle('is-active', active);
        slide.setAttribute('aria-hidden', active ? 'false' : 'true');
        slide.setAttribute('aria-label', (n + 1) + ' из ' + slides.length);
        if ('inert' in slide) slide.inert = !active;
      });
    }

    arrows.forEach(function (btn) {
      if (single) btn.setAttribute('aria-disabled', 'true');
      btn.addEventListener('click', function () {
        if (single) return;
        var isPrev = btn.hasAttribute('data-slider-prev');
        var dir = isPrev ? -1 : 1;
        var hadFocus = document.activeElement === btn;
        slider.classList.add('is-switched');
        show(index + dir, reduceMotion ? 0 : dir);
        // фокус — на такую же стрелку нового билета (старая уехала и стала недоступной)
        if (hadFocus) {
          var twin = slides[index].querySelector(isPrev ? '[data-slider-prev]' : '[data-slider-next]');
          if (twin) twin.focus({ preventScroll: true });
        }
      });
    });

    slider.addEventListener('keydown', function (e) {
      if (single) return;
      var dir = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
      if (!dir) return;
      slider.classList.add('is-switched');
      show(index + dir, reduceMotion ? 0 : dir);
    });

    show(index, 0);
  });

  /* ---------- Рукописные цифры 1–3 в «интерьере» ----------
     Цифра — настоящий глиф Vasek, а «ручка» — толстая линия по середине штриха
     в маске: она прорисовывается по ходу письма (см. .pen-digit в CSS).
     Координаты — в единицах шрифта размером 400, (0,0) — левый верх строки.
     Без JS остаётся обычная цифра шрифтом Vasek. */
  var PEN_PATHS = {
    '1': 'M120.7,113.7 L123.2,112.1 L130.6,107.1 L140.6,100.6 L150.9,94.0 L161.0,87.8 L171.2,81.4 L181.4,75.1 L192.1,68.6 L206.5,63.0 L217.1,58.6 L221.6,54.3 L223.5,52.3 L222.1,53.9 L218.5,58.6 L215.3,69.3 L211.5,84.9 L206.1,97.4 L200.7,110.1 L195.2,123.2 L189.9,136.3 L184.6,149.5 L179.2,163.0 L173.9,176.3 L168.6,189.8 L163.2,203.1 L157.9,216.0 L152.5,228.6 L146.9,240.9 L141.4,252.7 L135.8,264.2 L130.4,274.8 L125.8,283.3 L123.2,289.2 L122.2,293.0 L121.4,295.9 L120.8,298.1 L120.3,299.4 L119.7,300.3 L119.2,300.7 L118.8,301.1 L118.3,301.3 L118.0,301.5 L117.5,301.6 L117.3,301.8 L116.8,301.9 L116.6,302.1 L116.2,302.2 L115.9,302.3 L115.5,302.4 L115.1,302.5 L114.6,302.6 L114.2,302.8 L114.2,302.8 M17.2,309.3 L20.3,309.2 L29.7,308.8 L41.9,308.4 L53.7,308.0 L65.9,307.4 L78.4,306.9 L90.7,306.3 L104.8,304.7 L115.0,302.6 L122.0,302.0 L136.6,304.9 L150.2,305.4 L162.6,305.0 L174.8,304.6 L186.3,304.3 L197.7,303.9 L203.6,303.7 L204.4,303.6',
    '2': 'M84.4,129.3 L84.8,127.2 L86.1,120.8 L88.4,112.8 L91.2,105.2 L94.5,98.3 L98.1,91.9 L101.9,86.1 L105.8,81.0 L110.0,76.1 L114.4,71.6 L119.2,67.4 L123.8,63.8 L128.4,60.5 L133.1,57.6 L138.2,54.9 L143.4,52.4 L148.7,50.2 L154.5,48.2 L160.5,46.6 L166.5,45.2 L173.2,44.1 L179.9,43.4 L186.4,43.2 L192.8,43.3 L199.3,44.0 L205.4,45.1 L211.2,46.5 L217.1,48.6 L222.6,51.2 L227.7,54.4 L232.6,58.2 L237.2,62.9 L240.9,68.0 L243.9,73.1 L246.1,78.4 L247.8,84.1 L248.9,90.1 L249.5,96.7 L249.6,104.0 L248.9,111.2 L247.8,117.9 L246.2,124.6 L243.9,131.6 L241.3,138.5 L238.2,145.3 L234.7,152.2 L230.8,158.9 L226.5,165.5 L221.9,172.0 L216.7,178.4 L211.1,184.9 L205.0,191.3 L198.3,197.7 L191.5,203.8 L184.3,209.6 L176.6,215.5 L168.7,221.0 L160.3,226.4 L151.7,231.8 L143.6,236.4 L137.0,240.1 L130.9,243.4 L124.8,246.6 L117.7,251.1 L110.3,257.8 L105.3,260.8 L99.6,261.2 L92.6,261.3 L87.4,261.3 L84.3,261.4 L81.8,262.6 L76.1,268.4 L68.1,274.4 L62.3,277.0 L56.9,278.9 L51.6,280.4 L46.8,281.2 L42.4,281.3 L38.8,281.1 L35.8,280.5 L33.6,279.8 L31.8,279.1 L30.3,278.3 L28.9,277.4 L27.6,276.3 L26.4,275.2 L25.4,274.1 L24.6,273.0 L23.8,271.6 L23.2,270.4 L22.7,269.0 L22.3,267.6 L22.0,265.9 L22.0,263.8 L22.2,261.4 L22.9,258.7 L24.0,255.9 L25.7,253.1 L28.0,250.4 L30.4,248.4 L33.2,246.4 L36.3,244.8 L39.6,243.7 L43.1,242.9 L46.5,242.6 L50.4,242.7 L54.3,243.3 L58.2,244.2 L62.0,245.5 L65.7,247.0 L70.1,249.1 L75.8,253.5 L80.7,258.4 L83.7,260.5 L86.7,261.0 L91.3,261.2 L96.9,261.3 L101.7,261.3 L104.8,261.3 L107.2,261.9 L114.5,268.6 L127.8,278.2 L139.0,284.3 L150.0,290.3 L161.3,296.6 L172.8,303.1 L184.4,309.5 L196.5,316.2 L209.1,322.9 L222.1,329.7 L235.4,336.4 L248.9,343.0 L262.7,349.4 L277.1,355.6 L292.2,361.6 L307.7,367.2 L323.8,372.1 L340.4,376.6 L354.6,379.9 L361.0,381.2 L361.0,381.2',
    '3': 'M141.3,57.9 L141.7,57.7 L143.0,56.7 L146.7,54.1 L152.1,50.9 L158.1,48.1 L164.3,45.9 L170.6,44.2 L177.4,42.8 L184.3,42.0 L190.7,41.8 L197.3,42.1 L203.4,43.0 L209.4,44.6 L215.0,46.9 L220.1,49.9 L224.7,53.9 L228.3,58.6 L230.9,63.7 L232.6,69.3 L233.4,75.2 L233.4,81.4 L232.6,87.5 L231.3,93.6 L229.6,99.4 L227.4,104.9 L224.8,110.4 L221.8,115.8 L218.1,121.2 L213.8,126.7 L209.0,132.1 L203.7,137.2 L197.7,142.1 L190.8,146.9 L181.6,154.1 L174.1,160.7 L169.1,162.2 L159.6,162.8 L146.8,164.0 L138.8,165.0 L136.2,165.4 L136.7,165.4 L139.4,165.0 L145.0,164.2 L153.7,163.2 L163.5,162.5 L169.6,162.3 L173.1,163.0 L177.7,167.1 L184.6,174.6 L190.5,179.7 L195.3,184.1 L199.5,188.6 L203.1,193.0 L206.3,197.7 L208.9,202.4 L211.0,207.3 L212.5,212.5 L213.5,217.8 L213.9,223.4 L213.6,229.9 L212.4,237.3 L210.4,244.2 L207.7,250.9 L204.5,257.2 L200.9,262.9 L197.1,268.0 L193.0,272.9 L188.6,277.5 L183.9,281.8 L179.3,285.6 L174.4,289.2 L169.1,292.5 L163.6,295.6 L157.8,298.3 L151.8,300.7 L145.6,302.6 L139.4,304.3 L133.0,305.5 L126.5,306.3 L119.9,306.8 L113.1,306.9 L106.4,306.6 L100.0,306.1 L93.6,305.2 L87.3,304.0 L80.7,302.4 L74.6,300.5 L68.6,298.4 L62.6,295.9 L56.9,293.3 L51.6,290.5 L46.5,287.5 L41.6,284.3 L37.0,281.0 L32.7,277.6 L28.7,274.3 L25.7,271.5 L24.5,270.3 L24.1,270.0 L23.9,269.8 L23.9,269.8'
  };
  var SVG_NS = 'http://www.w3.org/2000/svg';

  document.querySelectorAll('.exhibit__num').forEach(function (num, i) {
    var digit = num.textContent.trim();
    if (!PEN_PATHS[digit]) return;
    var id = 'pen-mask-' + i;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'pen-digit');
    svg.setAttribute('viewBox', '0 0 400 440');
    svg.setAttribute('focusable', 'false');
    var mask = document.createElementNS(SVG_NS, 'mask');
    mask.setAttribute('id', id);
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    mask.setAttribute('x', '-60');
    mask.setAttribute('y', '-60');
    mask.setAttribute('width', '520');
    mask.setAttribute('height', '560');
    var pen = document.createElementNS(SVG_NS, 'path');
    pen.setAttribute('class', 'pen-digit__pen');
    pen.setAttribute('pathLength', '1');
    pen.setAttribute('d', PEN_PATHS[digit]);
    mask.appendChild(pen);
    var text = document.createElementNS(SVG_NS, 'text');
    text.setAttribute('class', 'pen-digit__glyph');
    text.setAttribute('x', '0');
    text.setAttribute('y', '317');
    text.setAttribute('mask', 'url(#' + id + ')');
    text.textContent = digit;
    svg.appendChild(mask);
    svg.appendChild(text);
    num.textContent = '';
    num.appendChild(svg);
  });

  /* ---------- План квартиры: комната → предметы справа ----------
     Кнопка [data-room="id"] показывает панель [data-room-panel="id"] (главная)
     или карточку локации [data-room-card="id id2"] («съёмки»: одна карточка
     может объединять несколько комнат — тогда подсвечиваются все их подписи
     на плане). Срабатывает при наведении, фокусе с клавиатуры и клике/тапе.
     Выбранная комната остаётся активной, пока не выбрана другая. */
  var roomButtons = Array.prototype.slice.call(document.querySelectorAll('[data-room]'));
  var roomPanels = Array.prototype.slice.call(document.querySelectorAll('[data-room-panel]'));
  var roomCaptions = Array.prototype.slice.call(document.querySelectorAll('[data-room-caption]'));
  var roomCards = Array.prototype.slice.call(document.querySelectorAll('[data-room-card]'));
  var currentRoom = null;
  var hoverTimer = null;

  function cardRooms(card) {
    return card.dataset.roomCard.split(/\s+/);
  }

  function setRoom(id) {
    if (!id || id === currentRoom) return;
    var hasPanel = roomPanels.some(function (p) { return p.dataset.roomPanel === id; });
    var card = roomCards.filter(function (c) { return cardRooms(c).indexOf(id) > -1; })[0];
    if (!hasPanel && !card) return;
    currentRoom = id;
    var group = card ? cardRooms(card) : [id];

    roomButtons.forEach(function (btn) {
      var active = group.indexOf(btn.dataset.room) > -1;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    roomCards.forEach(function (c) {
      var active = c === card;
      c.classList.toggle('is-active', active);
      c.setAttribute('aria-hidden', active ? 'false' : 'true');
      if ('inert' in c) c.inert = !active;
    });
    roomPanels.forEach(function (panel) {
      var active = panel.dataset.roomPanel === id;
      panel.classList.toggle('is-active', active);
      panel.setAttribute('aria-hidden', active ? 'false' : 'true');
      if ('inert' in panel) panel.inert = !active;
    });
    roomCaptions.forEach(function (cap) {
      cap.classList.toggle('is-hidden', cap.dataset.roomCaption !== id);
    });
  }

  roomButtons.forEach(function (btn, i) {
    // небольшая задержка, чтобы панели не мигали, когда курсор проходит через план
    btn.addEventListener('mouseenter', function () {
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(function () { setRoom(btn.dataset.room); }, 80);
    });
    btn.addEventListener('mouseleave', function () { clearTimeout(hoverTimer); });
    btn.addEventListener('focus', function () { setRoom(btn.dataset.room); });
    btn.addEventListener('click', function () { setRoom(btn.dataset.room); });
    btn.addEventListener('keydown', function (e) {
      var step = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1
               : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      roomButtons[(i + step + roomButtons.length) % roomButtons.length].focus();
    });
  });

  // ссылка вида index.html?room=kitchen#interior сразу открывает нужную комнату
  var fromUrl = new URLSearchParams(location.search).get('room');
  var initial = roomButtons.filter(function (b) { return b.classList.contains('is-active'); })[0];
  setRoom(fromUrl);
  if (!currentRoom && initial) setRoom(initial.dataset.room);

  /* ---------- Заявка на съёмку ----------
     Ссылки [data-request] (mailto) открывают форму <dialog id="request">.
     Отправка собирает письмо и открывает почтовую программу —
     сервера у сайта нет. Без JS или без <dialog> остаётся обычный mailto. */
  var requestDialog = document.getElementById('request');

  if (requestDialog && typeof requestDialog.showModal === 'function') {
    var requestForm = requestDialog.querySelector('form');
    var requestError = requestDialog.querySelector('.request__error');
    var REQUEST_TO = 'museum50@mail.ru';

    document.querySelectorAll('[data-request]').forEach(function (link) {
      link.addEventListener('click', function (e) {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        setMenu(false);
        requestError.hidden = true;
        // кнопка на слайде «кино» / «мероприятие» сразу выбирает формат
        var format = link.dataset.requestFormat;
        var select = requestForm.querySelector('[name="format"]');
        if (format && select) select.value = format;
        requestDialog.showModal();
      });
    });

    // клик по затемнению вокруг формы — закрыть
    requestDialog.addEventListener('click', function (e) {
      if (e.target === requestDialog) requestDialog.close();
    });

    requestForm.addEventListener('submit', function (e) {
      var submitter = e.submitter;
      if (submitter && submitter.value === 'cancel') return; // кнопка «×»
      e.preventDefault();
      var f = {};
      ['name', 'contact', 'format', 'date', 'message'].forEach(function (n) {
        f[n] = requestForm.querySelector('[name="' + n + '"]');
      });
      var name = f.name.value.trim();
      var contact = f.contact.value.trim();
      if (!name || !contact) {
        requestError.hidden = false;
        (name ? f.contact : f.name).focus();
        return;
      }
      var lines = [
        'Имя: ' + name,
        'Контакт: ' + contact,
        'Формат: ' + f.format.value,
        'Дата и время: ' + (f.date.value.trim() || '—'),
        '',
        f.message.value.trim()
      ];
      var href = 'mailto:' + REQUEST_TO +
        '?subject=' + encodeURIComponent('Заявка на съёмку — ' + f.format.value) +
        '&body=' + encodeURIComponent(lines.join('\n').trim());
      requestDialog.close();
      window.location.href = href;
    });
  }
})();
