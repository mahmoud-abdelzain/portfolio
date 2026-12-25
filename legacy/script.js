/* Portfolio behaviour — no dependencies, works from file:// and static hosts. */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var root = document.documentElement;
  var reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var reduceMotion = reduceQuery.matches;

  var I18N = window.I18N || {};
  var currentLang = 'en';
  var copyIsOn = false;
  var copyResetTimer = null;
  var toastTimer = null;

  var header = document.getElementById('siteHeader');
  var hero = document.getElementById('top');
  var mainEl = document.getElementById('main');
  var footerEl = document.querySelector('.site-footer');
  var mobileMenu = document.getElementById('mobileMenu');
  var menuToggle = document.getElementById('menuToggle');
  var menuClose = document.getElementById('menuClose');
  var toast = document.getElementById('toast');

  var heroName = document.querySelector('.hero-name');
  var heroWrap = document.querySelector('.hero-name-wrap');
  var signatureSvg = document.getElementById('heroSignature');
  var signatureText = document.getElementById('signatureText');

  var copyBtn = document.getElementById('copyEmail');
  var copyLabel = copyBtn ? copyBtn.querySelector('.copy-btn-label') : null;
  var copyStatus = document.getElementById('copyStatus');
  var emailLink = document.querySelector('.contact-email');

  var menuOpen = false;
  var lastFocused = null;

  /* ------------------------------------------------------------------ utils */
  function safeStorageGet(store, key) {
    try { return window[store].getItem(key); } catch (err) { return null; }
  }

  function safeStorageSet(store, key, value) {
    try { window[store].setItem(key, value); } catch (err) { /* private mode / file:// */ }
  }

  function lookup(key) {
    var table = I18N[currentLang] || {};
    var value = table[key];
    if (typeof value === 'string') return value;
    var fallback = (I18N.en || {})[key];
    if (typeof fallback === 'string') return fallback;
    if (window.console && console.warn) console.warn('Missing i18n key: ' + key);
    return null;
  }

  function t(key) {
    var value = lookup(key);
    return value === null ? key : value;
  }

  /* [[text]] becomes an isolated <bdi> so Latin tech words survive Arabic bidi. */
  function format(value) {
    return String(value).replace(/\[\[(.+?)\]\]/g, '<bdi>$1</bdi>');
  }

  function plain(value) {
    return String(value).replace(/\[\[(.+?)\]\]/g, '$1').replace(/<[^>]*>/g, '');
  }

  function forEachNode(list, fn) { Array.prototype.forEach.call(list, fn); }

  /* ------------------------------------------------------------- language */
  function detectLanguage() {
    var params = new URLSearchParams(window.location.search);
    var fromQuery = params.get('lang');
    if (fromQuery === 'ar' || fromQuery === 'en') return fromQuery;

    var saved = safeStorageGet('localStorage', 'portfolio-lang');
    if (saved === 'ar' || saved === 'en') return saved;

    var navLang = (navigator.language || 'en').toLowerCase();
    return navLang.indexOf('ar') === 0 ? 'ar' : 'en';
  }

  function setMeta(selector, value) {
    var el = document.querySelector(selector);
    if (el) el.setAttribute('content', value);
  }

  function renderTranslations() {
    forEachNode(document.querySelectorAll('[data-i18n]'), function (el) {
      var key = el.getAttribute('data-i18n');
      var value = lookup(key);
      if (value === null) return;
      if (el.namespaceURI === SVG_NS) {
        el.textContent = plain(value);
      } else {
        el.innerHTML = format(value);
      }
    });

    forEachNode(document.querySelectorAll('[data-i18n-attr]'), function (el) {
      var spec = el.getAttribute('data-i18n-attr') || '';
      spec.split(/[;,]/).forEach(function (part) {
        var splitAt = part.indexOf(':');
        if (splitAt === -1) return;
        var attr = part.slice(0, splitAt).trim();
        var key = part.slice(splitAt + 1).trim();
        var value = lookup(key);
        if (value === null) return;
        el.setAttribute(attr, plain(value));
      });
    });
  }

  function applyLanguage(lang, options) {
    options = options || {};
    currentLang = lang === 'ar' ? 'ar' : 'en';

    root.setAttribute('lang', currentLang);
    root.setAttribute('dir', currentLang === 'ar' ? 'rtl' : 'ltr');

    document.title = plain(t('meta.title'));
    setMeta('meta[name="description"]', plain(t('meta.description')));
    setMeta('meta[property="og:title"]', plain(t('meta.title')));
    setMeta('meta[property="og:description"]', plain(t('meta.description')));
    setMeta('meta[property="og:locale"]', currentLang === 'ar' ? 'ar_AR' : 'en_US');

    renderTranslations();

    if (copyBtn) copyBtn.classList.toggle('is-copied', copyIsOn);
    if (copyStatus) copyStatus.textContent = copyIsOn ? plain(t('contact.copiedStatus')) : '';

    hideToast();
    fitHeroName();
    fitSignature();

    if (!options.initial) {
      window.requestAnimationFrame(fitHeroName);
    }
  }

  function toggleLanguage() {
    var next = currentLang === 'en' ? 'ar' : 'en';
    safeStorageSet('localStorage', 'portfolio-lang', next);
    applyLanguage(next);
  }

  /* ------------------------------------------------------ hero name fitting */
  function fitHeroName() {
    if (!heroName || !heroWrap) return;
    heroName.style.setProperty('--hero-fit', '1');
    var available = heroWrap.clientWidth;
    var needed = heroName.getBoundingClientRect().width;
    if (!available || !needed) return;
    var factor = Math.min(1, (available * 0.992) / needed);
    factor = Math.max(0.2, factor);
    heroName.style.setProperty('--hero-fit', factor.toFixed(4));
  }

  function fitSignature() {
    if (!signatureSvg || !signatureText) return 0;
    signatureText.removeAttribute('textLength');
    signatureText.removeAttribute('lengthAdjust');

    var length = 0;
    try { length = signatureText.getComputedTextLength(); } catch (err) { length = 0; }

    var maxLength = 400;
    if (length > maxLength) {
      signatureText.setAttribute('textLength', maxLength);
      signatureText.setAttribute('lengthAdjust', 'spacingAndGlyphs');
      length = maxLength;
    }
    if (length > 0) signatureSvg.style.setProperty('--sig-len', Math.ceil(length));
    return length;
  }

  /* ------------------------------------------------------------- topo field */
  var topo = (function () {
    var svg = document.getElementById('topo');
    var group = document.getElementById('topoLines');
    if (!svg || !group) return { start: function () {}, stop: function () {}, redraw: function () {} };

    var RINGS = 22;
    var POINTS = 84;
    var paths = [];
    var frames = [];
    var rafId = null;
    var lastStamp = 0;
    var running = false;
    var onScreen = true;
    var coveredByPaper = false;

    for (var i = 0; i < RINGS; i++) {
      var p = document.createElementNS(SVG_NS, 'path');
      group.appendChild(p);
      paths.push(p);
      frames.push(i);
    }

    function buildPathAt(ring, time) {
      var cx = 600 + 16 * Math.sin(time * 0.05);
      var cy = 430 + 11 * Math.cos(time * 0.042);
      var baseR = 40 + ring * 34;
      var d = '';
      for (var k = 0; k < POINTS; k++) {
        var a = (k / POINTS) * Math.PI * 2;
        var wobble = 1
          + 0.105 * Math.sin(3 * a + 0.5 + ring * 0.07 + time * 0.062)
          + 0.052 * Math.cos(5 * a - 0.8 + ring * 0.11 - time * 0.047)
          + 0.028 * Math.sin(8 * a + ring * 0.17 + time * 0.071);
        var breathe = 1 + 0.012 * Math.sin(time * 0.085 + ring * 0.31);
        var r = baseR * wobble * breathe;
        var x = cx + Math.cos(a) * r * 1.2;
        var y = cy + Math.sin(a) * r * 0.88;
        d += (k === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
      }
      return d + 'Z';
    }

    function draw(time) {
      for (var i = 0; i < RINGS; i++) {
        paths[i].setAttribute('d', buildPathAt(i, time));
      }
    }

    function canRun() {
      return !reduceMotion && onScreen && !coveredByPaper && !document.hidden;
    }

    function tick(stamp) {
      if (!canRun()) { rafId = null; running = false; return; }
      rafId = window.requestAnimationFrame(tick);
      if (stamp - lastStamp < 33) return;
      lastStamp = stamp;
      draw(stamp / 1000);
    }

    function start() {
      if (!canRun() || running) return;
      running = true;
      lastStamp = 0;
      rafId = window.requestAnimationFrame(tick);
    }

    function stop() {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      running = false;
    }

    function redraw() {
      if (reduceMotion) draw(0);
    }

    draw(0);

    if ('IntersectionObserver' in window) {
      var svgObserver = new IntersectionObserver(function (entries) {
        onScreen = entries[0].isIntersecting;
        if (onScreen) start(); else stop();
      }, { threshold: 0.01 });
      svgObserver.observe(svg);

      var paper = document.getElementById('experience');
      if (paper) {
        var paperObserver = new IntersectionObserver(function (entries) {
          coveredByPaper = entries[0].intersectionRatio > 0.985;
          if (coveredByPaper) stop(); else start();
        }, { threshold: [0, 0.5, 0.985, 1] });
        paperObserver.observe(paper);
      }
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop(); else start();
    });

    return {
      start: start,
      stop: stop,
      redraw: function () { draw(0); if (canRun()) start(); else stop(); }
    };
  })();

  /* ------------------------------------------------------------- sticky nav */
  var scrollTicking = false;

  function updateHeader() {
    scrollTicking = false;
    if (!header || !hero) return;
    var threshold = Math.max(120, hero.offsetHeight - header.offsetHeight * 0.75);
    header.classList.toggle('is-scrolled', window.scrollY > threshold);
    // The hero chips retire as soon as the page moves: the header is still
    // transparent over the hero, so drifting chips would slide under it and
    // collide with the brand.
    root.classList.toggle('is-past-hero-top', window.scrollY > 8);
  }

  function requestHeaderUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateHeader);
  }

  window.addEventListener('scroll', requestHeaderUpdate, { passive: true });
  window.addEventListener('resize', requestHeaderUpdate, { passive: true });

  /* ------------------------------------------------------------ mobile menu */
  function menuFocusable() {
    if (!mobileMenu) return [];
    return Array.prototype.slice.call(
      mobileMenu.querySelectorAll('a[href], button:not([disabled])')
    ).filter(function (el) {
      return !el.hasAttribute('hidden') && el.offsetParent !== null;
    });
  }

  function onMenuKeydown(event) {
    if (event.key === 'Escape' || event.key === 'Esc') {
      event.preventDefault();
      closeMenu(true);
      return;
    }
    if (event.key !== 'Tab') return;
    var items = menuFocusable();
    if (!items.length) { event.preventDefault(); return; }
    var first = items[0];
    var last = items[items.length - 1];
    var active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !mobileMenu.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else if (active === last || !mobileMenu.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  }

  function setBackgroundInert(state) {
    [header, mainEl, footerEl].forEach(function (el) {
      if (!el) return;
      if ('inert' in el) el.inert = state;
    });
  }

  function openMenu() {
    if (!mobileMenu || menuOpen) return;
    menuOpen = true;
    lastFocused = document.activeElement;
    mobileMenu.hidden = false;
    document.body.classList.add('menu-open');
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'true');
    setBackgroundInert(true);
    document.addEventListener('keydown', onMenuKeydown);
    if (menuClose) menuClose.focus();
  }

  function closeMenu(restoreFocus) {
    if (!mobileMenu || !menuOpen) return;
    menuOpen = false;
    mobileMenu.hidden = true;
    document.body.classList.remove('menu-open');
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
    setBackgroundInert(false);
    document.removeEventListener('keydown', onMenuKeydown);
    if (restoreFocus && lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus();
    }
  }

  if (menuToggle) menuToggle.addEventListener('click', openMenu);
  if (menuClose) menuClose.addEventListener('click', function () { closeMenu(true); });
  window.addEventListener('resize', function () {
    if (menuOpen && window.innerWidth > 900) closeMenu(false);
  }, { passive: true });

  /* --------------------------------------------------------- language toggle */
  forEachNode(document.querySelectorAll('[data-lang-toggle]'), function (btn) {
    btn.addEventListener('click', toggleLanguage);
  });

  /* -------------------------------------------------------- smooth scrolling */
  forEachNode(document.querySelectorAll('a[data-scroll-link]'), function (link) {
    link.addEventListener('click', function (event) {
      var href = link.getAttribute('href') || '';
      if (href.length < 2 || href.charAt(0) !== '#') return;
      var target = document.getElementById(href.slice(1));
      if (!target) return;

      event.preventDefault();
      if (menuOpen) closeMenu(true);

      try { window.history.replaceState(null, '', href); } catch (err) { /* file:// */ }

      target.scrollIntoView({
        behavior: reduceMotion ? 'auto' : 'smooth',
        block: 'start'
      });

      if (!reduceMotion) {
        target.classList.remove('crash-zoom');
        void target.offsetWidth;
        target.classList.add('crash-zoom');
        window.setTimeout(function () { target.classList.remove('crash-zoom'); }, 440);
      }
    });
  });

  /* ------------------------------------------------------- placeholder links */
  function hideToast() {
    if (toastTimer) { window.clearTimeout(toastTimer); toastTimer = null; }
    if (toast) toast.hidden = true;
  }

  function showToast(message) {
    if (!toast) return;
    if (toastTimer) window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = window.setTimeout(function () {
      toast.hidden = true;
      toastTimer = null;
    }, 2800);
  }

  forEachNode(document.querySelectorAll('a[data-fill][href="#"]'), function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      showToast(plain(t('toast.placeholder')));
    });
  });

  /* ---------------------------------------------------------------- reveal */
  function initReveal() {
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    items.forEach(function (el) {
      var parent = el.parentElement;
      if (!parent) return;
      var siblings = Array.prototype.filter.call(parent.children, function (child) {
        return child.hasAttribute && child.hasAttribute('data-reveal');
      });
      var index = siblings.indexOf(el);
      el.style.setProperty('--reveal-delay', (Math.min(index, 6) * 60) + 'ms');
    });

    if (reduceMotion || !('IntersectionObserver' in window)) {
      items.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }

    var observer = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -6% 0px' });

    items.forEach(function (el) { observer.observe(el); });
  }

  /* -------------------------------------------------------------- intro/signature */
  function clearSignatureAnimation() {
    if (!signatureSvg) return;
    signatureSvg.classList.remove('will-sign', 'is-signing');
  }

  function playSignatureDraw() {
    if (!signatureSvg) return;
    fitSignature();
    signatureSvg.classList.add('will-sign');
    void signatureSvg.getBoundingClientRect();
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        signatureSvg.classList.add('is-signing');
      });
    });
  }

  function initIntro() {
    var chips = Array.prototype.slice.call(document.querySelectorAll('.hero-chip'));
    chips.forEach(function (chip, index) { chip.style.setProperty('--i', index); });

    if (!root.classList.contains('intro') || reduceMotion) {
      root.classList.remove('intro');
      clearSignatureAnimation();
      return;
    }

    playSignatureDraw();

    window.setTimeout(function () {
      root.classList.remove('intro');
      clearSignatureAnimation();
      safeStorageSet('sessionStorage', 'portfolio-intro-seen', '1');
    }, 1950);
  }

  /* --------------------------------------------------------------- accordion */
  function initAccordion() {
    var items = Array.prototype.slice.call(document.querySelectorAll('.exp-item'));
    if (!items.length) return;

    function setItem(item, open) {
      var trigger = item.querySelector('.exp-trigger');
      var panel = item.querySelector('.exp-panel');
      item.classList.toggle('is-open', open);
      if (trigger) trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (panel) panel.setAttribute('aria-hidden', open ? 'false' : 'true');
    }

    items.forEach(function (item) {
      var trigger = item.querySelector('.exp-trigger');
      if (!trigger) return;
      trigger.addEventListener('click', function () {
        var willOpen = !item.classList.contains('is-open');
        items.forEach(function (other) { setItem(other, other === item ? willOpen : false); });
      });
    });
  }

  /* --------------------------------------------------------------- copy email */
  function legacyCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.insetBlockStart = '0';
    area.style.insetInlineStart = '0';
    document.body.appendChild(area);
    area.select();
    area.setSelectionRange(0, text.length);
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(area);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(
        function () { return true; },
        function () { return legacyCopy(text); }
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function paintCopyState() {
    if (!copyBtn) return;
    copyBtn.classList.toggle('is-copied', copyIsOn);
    if (copyLabel) {
      var key = copyIsOn ? 'contact.copied' : 'contact.copy';
      copyLabel.setAttribute('data-i18n', key);
      copyLabel.textContent = plain(t(key));
    }
    if (copyStatus) copyStatus.textContent = copyIsOn ? plain(t('contact.copiedStatus')) : '';
  }

  function initCopy() {
    if (!copyBtn || !emailLink) return;
    copyBtn.addEventListener('click', function () {
      var value = (emailLink.textContent || '').trim();
      if (!value) return;
      copyText(value).then(function (ok) {
        if (!ok) return;
        copyIsOn = true;
        paintCopyState();
        if (copyResetTimer) window.clearTimeout(copyResetTimer);
        copyResetTimer = window.setTimeout(function () {
          copyIsOn = false;
          paintCopyState();
          copyResetTimer = null;
        }, 2000);
      });
    });
  }

  /* ------------------------------------------------------------- hero parallax */
  function initParallax() {
    if (!hero) return;
    var chips = Array.prototype.slice.call(hero.querySelectorAll('.hero-chip'));
    if (!chips.length) return;

    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    var targetX = 0, targetY = 0, currentX = 0, currentY = 0;
    var rafId = null;

    function apply() {
      var magnitude = Math.sqrt(currentX * currentX + currentY * currentY);
      var scale = magnitude > 1 ? 1 / magnitude : 1;
      chips.forEach(function (chip) {
        var depth = parseFloat(chip.style.getPropertyValue('--depth')) || 12;
        chip.style.setProperty('--tx', (currentX * scale * depth).toFixed(2));
        chip.style.setProperty('--ty', (currentY * scale * depth).toFixed(2));
      });
    }

    function reset() {
      targetX = 0; targetY = 0;
      if (!rafId) rafId = window.requestAnimationFrame(step);
    }

    function step() {
      rafId = null;
      if (reduceMotion) {
        currentX = 0; currentY = 0;
        apply();
        return;
      }
      currentX += (targetX - currentX) * 0.14;
      currentY += (targetY - currentY) * 0.14;
      apply();
      if (Math.abs(targetX - currentX) > 0.002 || Math.abs(targetY - currentY) > 0.002) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentX = targetX; currentY = targetY;
        apply();
      }
    }

    function wake() { if (!rafId) rafId = window.requestAnimationFrame(step); }

    hero.addEventListener('pointermove', function (event) {
      if (reduceMotion || !finePointer.matches) return;
      var rect = hero.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      var nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      var ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      targetX = Math.max(-1, Math.min(1, nx));
      targetY = Math.max(-1, Math.min(1, ny));
      wake();
    }, { passive: true });

    hero.addEventListener('pointerleave', reset, { passive: true });
    hero.addEventListener('pointercancel', reset, { passive: true });
    window.addEventListener('blur', reset);

    return function resetParallax() {
      targetX = 0; targetY = 0; currentX = 0; currentY = 0;
      apply();
    };
  }

  /* --------------------------------------------------------------- motion pref */
  var resetParallax = null;

  function handleMotionChange() {
    reduceMotion = reduceQuery.matches;
    if (reduceMotion) {
      root.classList.remove('intro');
      clearSignatureAnimation();
      topo.redraw();
      if (resetParallax) resetParallax();
    } else {
      topo.redraw();
    }
    fitHeroName();
    fitSignature();
  }

  if (typeof reduceQuery.addEventListener === 'function') {
    reduceQuery.addEventListener('change', handleMotionChange);
  } else if (typeof reduceQuery.addListener === 'function') {
    reduceQuery.addListener(handleMotionChange);
  }

  /* --------------------------------------------------------------------- boot */
  function initYear() {
    var year = document.getElementById('year');
    if (year) year.textContent = String(new Date().getFullYear());
  }

  function boot() {
    initYear();
    applyLanguage(detectLanguage(), { initial: true });

    if (header && hero) updateHeader();
    resetParallax = initParallax();
    initReveal();
    initAccordion();
    initCopy();
    initIntro();

    window.addEventListener('resize', fitHeroName, { passive: true });
    window.addEventListener('orientationchange', fitHeroName, { passive: true });

    if ('ResizeObserver' in window && heroWrap) {
      var ro = new ResizeObserver(function () { fitHeroName(); });
      ro.observe(heroWrap);
    }

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () {
        fitHeroName();
        fitSignature();
      });
    }

    // A late font swap or viewport UI change should never let the wordmark overflow.
    window.setTimeout(fitHeroName, 400);
    window.setTimeout(fitHeroName, 1600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
