/* WebRetro TV / TizenBrew remote navigation.
   Loaded after assets/base.js. Add ?notv to the URL to disable.
   Written in plain ES5-ish JS for older Tizen WebKit/Chromium builds. */
(function () {
  'use strict';
  if (/[?&]notv\b/.test(window.location.search)) return;

  var doc = document;
  var navMode = true;
  var lastFocused = null;
  var focusTimer = null;

  doc.documentElement.className += ' tv-mode tv-nav';

  function $(selector, root) {
    return (root || doc).querySelector(selector);
  }
  function $all(selector, root) {
    var nodes = (root || doc).querySelectorAll(selector);
    var out = [];
    for (var i = 0; i < nodes.length; i++) out.push(nodes[i]);
    return out;
  }
  function isVisible(el) {
    if (!el) return false;
    var style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }
  function isDisabled(el) {
    return !el || el.disabled ||
      (el.classList && el.classList.contains('disabled'));
  }
  function closestTag(el, tagName) {
    var node = el;
    while (node && node !== doc.body) {
      if (node.tagName === tagName) return node;
      node = node.parentNode;
    }
    return null;
  }
  function topMenuItem(el) {
    var node = el;
    while (node && node !== doc.body) {
      if (node.parentNode && node.parentNode.id === 'menu') return node;
      node = node.parentNode;
    }
    return null;
  }

  /* Webretro's clickable things are often <li class="pointer">, <img>
     upload icons and a <span> close button. None are focusable by
     default, so give them tabindex/role without touching index.html. */
  function makeFocusable() {
    var els = $all(
      '#menu > li, #menu .pointer, .uploadimage, #managerclose, ' +
      '#pause, #menubutton, #resume'
    );
    els.forEach(function (el) {
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
      if (el.tagName === 'IMG') {
        el.setAttribute('role', 'button');
        if (el.title) el.setAttribute('aria-label', el.title);
      }
    });
    var canvas = $('#canvas');
    if (canvas && !canvas.hasAttribute('tabindex')) {
      canvas.setAttribute('tabindex', '-1');
    }
  }

  function focusables() {
    makeFocusable();
    return $all('a[href], button, input, select, textarea, [tabindex="0"]')
      .filter(function (el) {
        if (el.id === 'menuhider') return false;
        if (el.type === 'hidden') return false;
        if (isDisabled(el)) return false;
        return isVisible(el);
      });
  }

  function markFocused() {
    $all('.tv-focused').forEach(function (el) {
      el.classList.remove('tv-focused');
    });
    var active = doc.activeElement;
    if (active && active !== doc.body) {
      active.classList.add('tv-focused');
      lastFocused = active;
    }
    var top = active ? topMenuItem(active) : null;
    $all('#menu > li').forEach(function (li) {
      if (li === top) li.classList.add('tv-open');
      else li.classList.remove('tv-open');
    });
  }

  function focusEl(el) {
    if (!el) return false;
    el.focus();
    try {
      el.scrollIntoView({ block: 'center', inline: 'nearest' });
    } catch (e) {
      el.scrollIntoView(false);
    }
    markFocused();
    return true;
  }

  function modalOpen() {
    return isVisible($('#modals')) && isVisible($('#managers'));
  }
  function gameVisible() {
    var canvas = $('#canvas');
    var front = $('#ffd');
    return !!(canvas && isVisible(canvas) && canvas.width > 0 &&
      (!front || !isVisible(front)));
  }

  function preferred() {
    var candidates = [];
    if (modalOpen()) {
      candidates = $all(
        '#managers input[type="button"], #managers button, ' +
        '#managers a[href], #managerclose'
      );
    } else if (isVisible($('#startbutton'))) {
      candidates = [$('#startbutton')];
    } else if (isVisible($('#uploadarea')) && isVisible($('#upload'))) {
      candidates = [$('#upload')];
    } else {
      candidates = [$('#corelist a'), $('.corelistul a'), $('#coreorder')];
    }
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i] && !isDisabled(candidates[i]) &&
          isVisible(candidates[i])) {
        return candidates[i];
      }
    }
    var list = focusables();
    return list.length ? list[0] : null;
  }

  /* Spatial navigation: nearest focusable in the pressed direction,
     penalising sideways drift so Up/Down stays in the same column. */
  function move(direction) {
    var list = focusables();
    if (!list.length) return;
    var current = doc.activeElement;
    if (!current || list.indexOf(current) === -1) {
      focusEl(preferred() || list[0]);
      return;
    }
    var cr = current.getBoundingClientRect();
    var cx = cr.left + cr.width / 2;
    var cy = cr.top + cr.height / 2;
    var best = null;
    var bestScore = Infinity;

    list.forEach(function (el) {
      if (el === current) return;
      var r = el.getBoundingClientRect();
      var dx = (r.left + r.width / 2) - cx;
      var dy = (r.top + r.height / 2) - cy;
      var primary = null;
      var perpendicular = 0;
      if (direction === 'left' && dx < -8) {
        primary = -dx; perpendicular = Math.abs(dy);
      } else if (direction === 'right' && dx > 8) {
        primary = dx; perpendicular = Math.abs(dy);
      } else if (direction === 'up' && dy < -8) {
        primary = -dy; perpendicular = Math.abs(dx);
      } else if (direction === 'down' && dy > 8) {
        primary = dy; perpendicular = Math.abs(dx);
      }
      if (primary === null) return;
      var score = primary + perpendicular * 2.5;
      if (perpendicular > primary + 120) score += 1000;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    });

    if (best) focusEl(best);
  }

  function updateHint() {
    var hint = $('#tv-hint');
    if (!hint) return;
    hint.innerHTML = navMode
      ? 'Arrows move &middot; OK select &middot; Back &middot; ' +
        '<span class="tv-key-yellow">Yellow</span> menu &middot; ' +
        '<span class="tv-key-green">Green</span> game controls &middot; ' +
        '<span class="tv-key-blue">Blue</span> fullscreen'
      : 'Game controls &middot; Back / ' +
        '<span class="tv-key-yellow">Yellow</span> menu &middot; ' +
        '<span class="tv-key-green">Green</span> remote navigation';
  }

  function setNavMode(on) {
    navMode = !!on;
    doc.documentElement.classList.toggle('tv-nav', navMode);
    doc.documentElement.classList.toggle('tv-game', !navMode);
    updateHint();
    if (navMode) {
      var target = (lastFocused && isVisible(lastFocused) &&
        !isDisabled(lastFocused)) ? lastFocused : preferred();
      focusEl(target);
    } else {
      var canvas = $('#canvas');
      if (canvas) {
        canvas.setAttribute('tabindex', '-1');
        canvas.focus();
      }
    }
  }

  function openMenu() {
    setNavMode(true);
    var items = $all('#menu > li').filter(function (li) {
      return !li.classList.contains('menuback') && isVisible(li);
    });
    if (items.length) focusEl(items[0]);
  }

  function clickEl(el) {
    if (el && !isDisabled(el)) el.click();
  }

  function goToCoreSelect() {
    if (window.location.search) {
      window.location.href = window.location.pathname;
      return true;
    }
    return false;
  }

  /* Returns true when Back was handled inside the app. At core
     selection it returns false so Tizen/TizenBrew can exit normally. */
  function handleBack() {
    if (modalOpen()) {
      clickEl($('#managerclose'));
      window.setTimeout(function () { focusEl(preferred()); }, 60);
      return true;
    }
    var active = doc.activeElement;
    var top = active ? topMenuItem(active) : null;
    if (navMode && top && active !== top) {
      focusEl(top);
      return true;
    }
    if (!navMode && gameVisible()) {
      openMenu();
      return true;
    }
    if (navMode && gameVisible()) {
      setNavMode(false);
      return true;
    }
    return goToCoreSelect();
  }

  function togglePause() {
    var pause = $('#pause');
    if (pause && !isDisabled(pause) && isVisible(pause)) {
      clickEl(pause);
    } else if (isVisible($('#resume'))) {
      clickEl($('#resume'));
      window.setTimeout(function () { setNavMode(false); }, 120);
    }
  }

  function activateFocused() {
    var el = doc.activeElement;
    if (!el || el === doc.body) {
      focusEl(preferred());
      return true;
    }
    var top = topMenuItem(el);
    var submenu = null;
    try { submenu = el.querySelector(':scope > ul'); } catch (e) {
      submenu = el.getElementsByTagName('ul')[0] || null;
    }
    if (top === el && submenu) {
      el.classList.add('tv-open');
      var first = $all('a[href], .pointer, input, select', submenu)
        .filter(function (item) {
          return !isDisabled(item) && isVisible(item);
        })[0];
      if (first) {
        focusEl(first);
        return true;
      }
    }
    if (el.tagName === 'LI' || el.tagName === 'IMG' ||
        el.tagName === 'SPAN' || el.tagName === 'DIV' ||
        el.id === 'startbutton') {
      var wasStart = el.id === 'startbutton';
      clickEl(el);
      if (wasStart) {
        window.setTimeout(function () {
          if (gameVisible()) setNavMode(false);
        }, 900);
      }
      return true;
    }
    return false; /* links/buttons/inputs/selects: native Enter is fine */
  }

  function registerTizenKeys() {
    var keys = [
      'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
      'MediaRewind', 'MediaFastForward',
      'ColorF0Red', 'ColorF1Green', 'ColorF2Yellow', 'ColorF3Blue',
      'ChannelUp', 'ChannelDown', 'Info', 'Menu', 'Tools'
    ];
    try {
      if (window.tizen && window.tizen.tvinputdevice) {
        keys.forEach(function (key) {
          try { window.tizen.tvinputdevice.registerKey(key); } catch (e) {}
        });
      }
    } catch (e) {}
  }

  function injectHint() {
    if ($('#tv-hint')) return;
    var hint = doc.createElement('div');
    hint.id = 'tv-hint';
    doc.body.appendChild(hint);
    updateHint();
  }

  function scheduleInitialFocus() {
    window.clearTimeout(focusTimer);
    focusTimer = window.setTimeout(function () {
      makeFocusable();
      if (navMode && (!doc.activeElement || doc.activeElement === doc.body)) {
        focusEl(preferred());
      }
    }, 250);
  }

  doc.addEventListener('focusin', markFocused, true);

  doc.addEventListener('click', function (event) {
    var target = event.target;
    var start = closestTag(target, 'INPUT');
    if ((start && start.id === 'startbutton') ||
        target.id === 'canvas' || target.id === 'resume' ||
        closestTag(target, 'DIV') && closestTag(target, 'DIV').id === 'resume') {
      window.setTimeout(function () {
        if (gameVisible()) setNavMode(false);
      }, 900);
    }
  }, true);

  /* Samsung keyCodes: arrows 37-40, Enter 13, Back 10009,
     red/green/yellow/blue 403-406, play-pause 10252. */
  doc.addEventListener('keydown', function (event) {
    var code = event.keyCode || event.which;
    var key = event.key || '';

    if (code === 10009 || key === 'XF86Back' || key === 'GoBack') {
      if (handleBack()) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (code === 403) { /* Red */
      event.preventDefault();
      if (!goToCoreSelect()) focusEl(preferred());
      return;
    }
    if (code === 404) { /* Green */
      event.preventDefault();
      setNavMode(!navMode);
      return;
    }
    if (code === 405 || code === 18 || code === 10135) { /* Yellow/Menu/Tools */
      event.preventDefault();
      openMenu();
      return;
    }
    if (code === 406) { /* Blue */
      event.preventDefault();
      clickEl($('#fullscreenbutton'));
      return;
    }
    if (code === 10252 || code === 415 || code === 19) {
      event.preventDefault();
      togglePause();
      return;
    }

    if (!navMode) return; /* arrows/Enter belong to the emulator now */

    var direction = null;
    if (code === 37 || key === 'ArrowLeft') direction = 'left';
    else if (code === 38 || key === 'ArrowUp') direction = 'up';
    else if (code === 39 || key === 'ArrowRight') direction = 'right';
    else if (code === 40 || key === 'ArrowDown') direction = 'down';

    if (direction) {
      event.preventDefault();
      event.stopPropagation();
      move(direction);
    } else if (code === 13 || key === 'Enter') {
      if (activateFocused()) {
        event.preventDefault();
        event.stopPropagation();
      }
    } else if (code === 427 || code === 33) { /* ChannelUp / PageUp */
      event.preventDefault();
      for (var i = 0; i < 6; i++) move('up');
    } else if (code === 428 || code === 34) { /* ChannelDown / PageDown */
      event.preventDefault();
      for (var j = 0; j < 6; j++) move('down');
    }
  }, true);

  function init() {
    registerTizenKeys();
    injectHint();
    makeFocusable();
    scheduleInitialFocus();
    window.setTimeout(scheduleInitialFocus, 1200);

    if (window.MutationObserver) {
      var observer = new MutationObserver(function () {
        makeFocusable();
        if (navMode && (!doc.activeElement ||
            doc.activeElement === doc.body)) {
          scheduleInitialFocus();
        }
      });
      observer.observe(doc.body, { childList: true, subtree: true });
    }
  }

  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.WebRetroTV = {
    setNavMode: setNavMode,
    openMenu: openMenu,
    focusPreferred: function () { return focusEl(preferred()); }
  };
})();
