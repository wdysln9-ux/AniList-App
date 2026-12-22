(function () {
  if (window.__alNativeInitialized) {
    if (typeof window.__alRehydrate === 'function') {
      window.__alRehydrate();
    }
    return;
  }
  window.__alNativeInitialized = true;

  function getBridge() {
    return window.AniListBridge || null;
  }

  var DARK_PRESETS = [
    { id: 'amoled', label: 'AMOLED', mode: 'dark', bg: '#000000', accent: '#02A9FF', border: 'rgba(255,255,255,0.24)', ring: 'rgba(2,169,255,0.34)' },
    { id: 'catppuccin', label: 'Catppuccin', mode: 'dark', bg: '#14111A', accent: '#C19FE9', border: 'rgba(193,159,233,0.34)', ring: 'rgba(193,159,233,0.34)' },
    { id: 'espresso', label: 'Smoked Espresso', mode: 'dark', bg: '#13100E', accent: '#E58553', border: 'rgba(229,133,83,0.32)', ring: 'rgba(229,133,83,0.34)' },
    { id: 'vice', label: 'Vice City', mode: 'dark', bg: '#1C1C34', accent: '#FFB2C6', border: 'rgba(255,178,198,0.34)', ring: 'rgba(255,178,198,0.34)' },
    { id: 'noir', label: 'Noir', mode: 'dark', bg: '#0D0D0D', accent: '#FF507C', border: 'rgba(255,80,124,0.34)', ring: 'rgba(255,80,124,0.34)' },
    { id: 'velvet', label: 'Velvet', mode: 'dark', bg: '#212121', accent: '#FFC17B', border: 'rgba(255,193,123,0.32)', ring: 'rgba(255,193,123,0.34)' },
    { id: 'umi', label: 'Ume', mode: 'dark', bg: '#191213', accent: '#D66879', border: 'rgba(214,104,121,0.34)', ring: 'rgba(214,104,121,0.34)' },
    { id: 'cybermatcha', label: 'Cyber', mode: 'dark', bg: '#0B0E0C', accent: '#3DE689', border: 'rgba(61,230,137,0.34)', ring: 'rgba(61,230,137,0.34)' },
    { id: 'mono', label: 'Mono', mode: 'dark', bg: '#101010', accent: '#EEEEEE', border: 'rgba(238,238,238,0.32)', ring: 'rgba(238,238,238,0.34)' },
    { id: 'kintsugi', label: 'Kintsugi', mode: 'dark', bg: '#141414', accent: '#DFC69B', border: 'rgba(223,198,155,0.34)', ring: 'rgba(223,198,155,0.34)' },
    { id: 'glacier', label: 'Glacier', mode: 'dark', bg: '#0F141B', accent: '#7DD3E8', border: 'rgba(125,211,232,0.34)', ring: 'rgba(125,211,232,0.34)' },
    { id: 'crimson', label: 'Crimson', mode: 'dark', bg: '#120D0F', accent: '#F05454', border: 'rgba(240,84,84,0.34)', ring: 'rgba(240,84,84,0.34)' }
  ];

  var LIGHT_PRESETS = [
    { id: 'sticky', label: 'Pastel', mode: 'light', bg: '#FBF7EC', accent: '#9E3B42', border: 'rgba(158,59,66,0.34)', ring: 'rgba(158,59,66,0.28)' },
    { id: 'paper', label: 'Paper', mode: 'light', bg: '#F8F4E8', accent: '#2B6E6E', border: 'rgba(43,110,110,0.34)', ring: 'rgba(43,110,110,0.28)' },
    { id: 'matcha', label: 'Matcha', mode: 'light', bg: '#EEF7EC', accent: '#29633F', border: 'rgba(41,99,63,0.34)', ring: 'rgba(41,99,63,0.28)' },
    { id: 'momiji', label: 'Momiji — Autumn', mode: 'light', bg: '#FDEEE1', accent: '#994D22', border: 'rgba(153,77,34,0.34)', ring: 'rgba(153,77,34,0.28)' },
    { id: 'sakura', label: 'Sakura — Spring', mode: 'light', bg: '#F7EFE6', accent: '#B54557', border: 'rgba(181,69,87,0.34)', ring: 'rgba(181,69,87,0.28)' },
    { id: 'bara', label: 'Bara', mode: 'light', bg: '#FCEEEC', accent: '#8F4876', border: 'rgba(143,72,118,0.34)', ring: 'rgba(143,72,118,0.28)' },
    { id: 'haze', label: 'Haze', mode: 'light', bg: '#F0E9E0', accent: '#5B4894', border: 'rgba(91,72,148,0.34)', ring: 'rgba(91,72,148,0.28)' },
    { id: 'pastel', label: 'Snax Box', mode: 'light', bg: '#FAF7F0', accent: '#1C6350', border: 'rgba(28,99,80,0.34)', ring: 'rgba(28,99,80,0.28)' }
  ];

  var PRESET_MAP = {};
  for (var di = 0; di < DARK_PRESETS.length; di++) {
    PRESET_MAP[DARK_PRESETS[di].id] = DARK_PRESETS[di];
  }
  for (var li = 0; li < LIGHT_PRESETS.length; li++) {
    PRESET_MAP[LIGHT_PRESETS[li].id] = LIGHT_PRESETS[li];
  }

  var STORAGE_THEME_COLLAPSED = 'al_footer_theme_collapsed';
  var STORAGE_LINKS_COLLAPSED = 'al_footer_links_collapsed';

  var activeCustomTheme = window.__alActiveCustomTheme || 'none';
  var swapForumNotif = !!window.__alSwapForumNotif;
  var autoHideNavbar = !!window.__alAutoHideNavbar;
  var lastShowTopSpace = false;
  var lastIsLandingState = false;
  var pendingNonHomeUntil = 0;
  var nativeTopAllowed = false;
  var nativeBottomAllowed = true;
  var lastTopRect = { left: 0, top: 0, width: 0, height: 0 };
  var lastBottomRect = { left: 0, top: 0, width: 0, height: 0 };
  var topDisableTimer = null;
  var bottomDisableTimer = null;

  function isHomeRoutePath(rawPath) {
    var src = typeof rawPath === 'string' ? rawPath : (window.location.pathname || '/');
    var qIdx = src.indexOf('?');
    if (qIdx !== -1) src = src.substring(0, qIdx);
    var hIdx = src.indexOf('#');
    if (hIdx !== -1) src = src.substring(0, hIdx);
    var p = src.toLowerCase().replace(/\/+$/, '');
    return p === '' || p === '/home';
  }

  function isTopBarAllowedNow() {
    if (pendingNonHomeUntil > Date.now()) return false;
    return isHomeRoutePath();
  }

  function readCollapsedPref(key, defaultCollapsed) {
    try {
      var val = window.localStorage.getItem(key);
      if (val === '1') return true;
      if (val === '0') return false;
    } catch (_) {}
    return defaultCollapsed;
  }

  function writeCollapsedPref(key, collapsed) {
    try {
      window.localStorage.setItem(key, collapsed ? '1' : '0');
    } catch (_) {}
  }

  function createChevronSvg() {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.6');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'al-collapse-chevron');
    var poly = document.createElementNS(ns, 'polyline');
    poly.setAttribute('points', '9 6 15 12 9 18');
    svg.appendChild(poly);
    return svg;
  }

  function ensureBlurElements() {
    if (!document.body) return;
    var ids = ['al-top-blur-veil', 'al-bottom-blur-veil', 'al-top-pill-blur', 'al-bottom-pill-blur'];
    for (var i = 0; i < ids.length; i++) {
      if (!document.getElementById(ids[i])) {
        var el = document.createElement('div');
        el.id = ids[i];
        if (ids[i] === 'al-top-pill-blur' || ids[i] === 'al-bottom-pill-blur') {
          el.className = 'al-pill-hidden al-pill-disabled';
        } else if (ids[i] === 'al-top-blur-veil') {
          el.className = 'al-veil-compact';
        }
        document.body.appendChild(el);
      }
    }
  }

  function recolorSpaLoadingBars() {
    if (activeCustomTheme === 'none') return;
    try {
      var candidates = document.querySelectorAll('body > div, #app > div, [class*="progress"], [class*="load-bar"], [class*="loading-bar"]');
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (!el || !el.style || (el.id && el.id.indexOf('al-') === 0)) continue;
        var st = window.getComputedStyle(el);
        if (st.position === 'fixed' && parseFloat(st.top || '99') <= 4) {
          var h = parseFloat(st.height || '0');
          if (h > 0 && h <= 8) {
            el.setAttribute('data-al-spa-loader', '1');
          }
        }
      }
    } catch (_) {}
  }

  function ensurePreconnectHints() {
    var head = document.head || document.documentElement;
    if (!head || document.getElementById('al-preconnect-hints')) return;
    var marker = document.createElement('meta');
    marker.id = 'al-preconnect-hints';
    head.appendChild(marker);
    var hosts = ['https://graphql.anilist.co', 'https://s4.anilist.co'];
    for (var i = 0; i < hosts.length; i++) {
      var pc = document.createElement('link');
      pc.rel = 'preconnect';
      pc.href = hosts[i];
      pc.crossOrigin = 'anonymous';
      head.appendChild(pc);
      var dp = document.createElement('link');
      dp.rel = 'dns-prefetch';
      dp.href = hosts[i];
      head.appendChild(dp);
    }
  }

  function applyCustomThemeDom(themeId) {
    var normalized = themeId === 'budou' ? 'catppuccin' : (themeId === 'midnight' ? 'kintsugi' : (themeId || 'none'));
    activeCustomTheme = normalized;
    window.__alActiveCustomTheme = activeCustomTheme;
    var root = document.documentElement;
    var body = document.body;
    var preset = PRESET_MAP[activeCustomTheme];

    if (preset) {
      if (root) {
        root.setAttribute('data-al-theme', preset.id);
        root.setAttribute('data-al-mode', preset.mode);
      }
      if (body) {
        body.setAttribute('data-al-theme', preset.id);
        body.setAttribute('data-al-mode', preset.mode);
        if (preset.mode === 'dark') {
          body.classList.add('site-theme-dark');
        } else {
          body.classList.remove('site-theme-dark');
        }
        body.classList.remove('site-theme-contrast');
      }
      recolorSpaLoadingBars();
    } else {
      if (root) {
        root.removeAttribute('data-al-theme');
        root.removeAttribute('data-al-mode');
      }
      if (body) {
        body.removeAttribute('data-al-theme');
        body.removeAttribute('data-al-mode');
      }
    }

    var tiles = document.querySelectorAll('.al-custom-theme-tile');
    for (var i = 0; i < tiles.length; i++) {
      var tile = tiles[i];
      var id = tile.getAttribute('data-al-custom-theme');
      tile.classList.toggle('al-tile-active', id === activeCustomTheme);
    }
  }

  window.__alApplyCustomTheme = function (themeId) {
    applyCustomThemeDom(themeId);
    ensureCustomThemeColumns();
  };

  function syncSwapTogglesDom(swapped) {
    swapForumNotif = !!swapped;
    window.__alSwapForumNotif = swapForumNotif;
    var rows = document.querySelectorAll('.al-swap-toggle-row[data-al-toggle="swap"]');
    for (var i = 0; i < rows.length; i++) {
      rows[i].setAttribute('aria-checked', swapForumNotif ? 'true' : 'false');
      var sw = rows[i].querySelector('.al-swap-switch');
      if (sw) sw.classList.toggle('al-switch-on', swapForumNotif);
    }
  }

  window.__alApplySwapForumNotification = function (swapped) {
    syncSwapTogglesDom(swapped);
    ensureCustomThemeColumns();
  };

  function toggleSwapForumNotification() {
    var next = !swapForumNotif;
    syncSwapTogglesDom(next);
    var bridge = getBridge();
    if (bridge && typeof bridge.haptic === 'function') {
      try { bridge.haptic('confirm'); } catch (_) {}
    }
    if (bridge && typeof bridge.onSwapForumNotificationChanged === 'function') {
      try { bridge.onSwapForumNotificationChanged(next); } catch (_) {}
    }
  }

  function syncAutoHideTogglesDom(enabled) {
    autoHideNavbar = !!enabled;
    window.__alAutoHideNavbar = autoHideNavbar;
    var rows = document.querySelectorAll('.al-swap-toggle-row[data-al-toggle="autohide"]');
    for (var i = 0; i < rows.length; i++) {
      rows[i].setAttribute('aria-checked', autoHideNavbar ? 'true' : 'false');
      var sw = rows[i].querySelector('.al-swap-switch');
      if (sw) sw.classList.toggle('al-switch-on', autoHideNavbar);
    }
  }

  window.__alApplyAutoHideNavbar = function (enabled) {
    syncAutoHideTogglesDom(enabled);
    ensureCustomThemeColumns();
  };

  function toggleAutoHideNavbar() {
    var next = !autoHideNavbar;
    syncAutoHideTogglesDom(next);
    downScrollAccum = 0;
    upScrollAccum = 0;
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    lastTopBarScrollVisible = true;
    syncBlurVisibilityImmediate(true);
    var bridge = getBridge();
    if (bridge && typeof bridge.haptic === 'function') {
      try { bridge.haptic('confirm'); } catch (_) {}
    }
    if (bridge && typeof bridge.onAutoHideNavbarChanged === 'function') {
      try { bridge.onAutoHideNavbarChanged(next); } catch (_) {}
    }
  }

  function selectCustomTheme(themeId) {
    applyCustomThemeDom(themeId);
    var bridge = getBridge();
    if (bridge && typeof bridge.haptic === 'function') {
      try { bridge.haptic('confirm'); } catch (_) {}
    }
    if (bridge && typeof bridge.onCustomThemeSelected === 'function') {
      try { bridge.onCustomThemeSelected(themeId); } catch (_) {}
    }
    if (!themeId || themeId === 'none') {
      lastThemeSig = '';
      setTimeout(function () {
        if (typeof syncTheme === 'function') syncTheme();
      }, 90);
    }
  }

  function buildPresetGroup(title, presets) {
    var group = document.createElement('div');
    group.className = 'al-custom-group';

    var groupTitle = document.createElement('div');
    groupTitle.className = 'al-custom-group-label';
    groupTitle.textContent = title;
    group.appendChild(groupTitle);

    var grid = document.createElement('div');
    grid.className = 'al-custom-theme-grid';

    for (var i = 0; i < presets.length; i++) {
      (function (preset) {
        var wrap = document.createElement('div');
        wrap.className = 'al-custom-tile-wrap';
        wrap.setAttribute('role', 'button');
        wrap.setAttribute('tabindex', '0');
        wrap.setAttribute('data-al-custom-theme', preset.id);

        var tile = document.createElement('div');
        tile.className = 'al-custom-theme-tile';
        tile.setAttribute('data-al-custom-theme', preset.id);
        tile.style.setProperty('--tile-bg', preset.bg);
        tile.style.setProperty('--tile-accent', preset.accent);
        tile.style.setProperty('--tile-border', preset.border);
        tile.style.setProperty('--tile-ring', preset.ring);
        if (activeCustomTheme === preset.id) {
          tile.classList.add('al-tile-active');
        }
        tile.textContent = 'A';

        var lbl = document.createElement('span');
        lbl.className = 'al-custom-tile-label';
        lbl.textContent = preset.label;

        wrap.appendChild(tile);
        wrap.appendChild(lbl);

        wrap.addEventListener('click', function (ev) {
          ev.preventDefault();
          ev.stopPropagation();
          selectCustomTheme(preset.id);
        });

        grid.appendChild(wrap);
      })(presets[i]);
    }

    group.appendChild(grid);
    return group;
  }

  function buildSwapToggleRow() {
    var row = document.createElement('div');
    row.className = 'al-swap-toggle-row';
    row.setAttribute('data-al-toggle', 'swap');
    row.setAttribute('role', 'switch');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-checked', swapForumNotif ? 'true' : 'false');

    var label = document.createElement('span');
    label.className = 'al-swap-toggle-label';
    label.textContent = 'Swap Forum & Notification';

    var sw = document.createElement('div');
    sw.className = 'al-swap-switch' + (swapForumNotif ? ' al-switch-on' : '');
    var thumb = document.createElement('div');
    thumb.className = 'al-swap-switch-thumb';
    sw.appendChild(thumb);

    row.appendChild(label);
    row.appendChild(sw);

    row.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggleSwapForumNotification();
    });

    return row;
  }

  function buildAutoHideToggleRow() {
    var row = document.createElement('div');
    row.className = 'al-swap-toggle-row';
    row.setAttribute('data-al-toggle', 'autohide');
    row.setAttribute('role', 'switch');
    row.setAttribute('tabindex', '0');
    row.setAttribute('aria-checked', autoHideNavbar ? 'true' : 'false');

    var label = document.createElement('span');
    label.className = 'al-swap-toggle-label';
    label.textContent = 'Auto-hide Navbar on Scroll';

    var sw = document.createElement('div');
    sw.className = 'al-swap-switch' + (autoHideNavbar ? ' al-switch-on' : '');
    var thumb = document.createElement('div');
    thumb.className = 'al-swap-switch-thumb';
    sw.appendChild(thumb);

    row.appendChild(label);
    row.appendChild(sw);

    row.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      toggleAutoHideNavbar();
    });

    return row;
  }

  function buildCustomThemeSection() {
    var section = document.createElement('div');
    section.className = 'al-custom-theme-section';
    section.setAttribute('data-al-custom-col', '1');

    var heading = document.createElement('h2');
    heading.className = 'al-custom-theme-heading';
    heading.textContent = 'Custom Theme';
    section.appendChild(heading);

    section.appendChild(buildPresetGroup('Dark', DARK_PRESETS));
    section.appendChild(buildPresetGroup('Light', LIGHT_PRESETS));
    section.appendChild(buildSwapToggleRow());
    section.appendChild(buildAutoHideToggleRow());
    return section;
  }

  function setupCollapsibleThemeSelector(selectorBox) {
    if (!selectorBox || selectorBox.getAttribute('data-al-theme-collapsible') === '1') return;
    selectorBox.setAttribute('data-al-theme-collapsible', '1');

    var collapsed = readCollapsedPref(STORAGE_THEME_COLLAPSED, false);
    var toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'al-collapse-toggle';
    toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    toggleBtn.appendChild(createChevronSvg());
    var titleSpan = document.createElement('span');
    titleSpan.textContent = 'Theme';
    toggleBtn.appendChild(titleSpan);

    var existingHeading = selectorBox.querySelector(':scope > h2');
    if (existingHeading && existingHeading.className.indexOf('al-custom-theme-heading') === -1) {
      existingHeading.textContent = 'Site Theme';
    }

    selectorBox.insertBefore(toggleBtn, selectorBox.firstChild);
    selectorBox.classList.toggle('al-theme-collapsed', collapsed);

    toggleBtn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      var nextCollapsed = !selectorBox.classList.contains('al-theme-collapsed');
      selectorBox.classList.toggle('al-theme-collapsed', nextCollapsed);
      toggleBtn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
      writeCollapsedPref(STORAGE_THEME_COLLAPSED, nextCollapsed);
      triggerHaptic('key');
    });
  }

  function ensureFooterLinksCollapsible() {
    try {
      var footer = document.querySelector('.footer');
      if (!footer) return;
      var linksEl = footer.querySelector('.links');
      if (!linksEl || linksEl.getAttribute('data-al-links-collapsible') === '1') return;
      linksEl.setAttribute('data-al-links-collapsible', '1');

      var collapsed = readCollapsedPref(STORAGE_LINKS_COLLAPSED, true);
      var wrapper = document.createElement('div');
      wrapper.className = 'al-footer-links-section';

      var toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'al-collapse-toggle';
      toggleBtn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      toggleBtn.appendChild(createChevronSvg());
      var titleSpan = document.createElement('span');
      titleSpan.textContent = 'Links';
      toggleBtn.appendChild(titleSpan);

      var bodyWrap = document.createElement('div');
      bodyWrap.className = 'al-collapse-body' + (collapsed ? ' al-collapsed' : '');

      var parent = linksEl.parentElement;
      if (!parent) return;
      parent.insertBefore(wrapper, linksEl);
      wrapper.appendChild(toggleBtn);
      bodyWrap.appendChild(linksEl);
      wrapper.appendChild(bodyWrap);

      toggleBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        var nextCollapsed = !bodyWrap.classList.contains('al-collapsed');
        bodyWrap.classList.toggle('al-collapsed', nextCollapsed);
        toggleBtn.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
        writeCollapsedPref(STORAGE_LINKS_COLLAPSED, nextCollapsed);
        triggerHaptic('key');
      });
    } catch (_) {}
  }

  function ensureCustomThemeColumns() {
    try {
      var previews = document.querySelectorAll('.theme-preview:not([data-al-custom-theme])');
      if (previews && previews.length > 0) {
        var handledContainers = [];
        for (var i = 0; i < previews.length; i++) {
          var p = previews[i];
          if (!p.getAttribute('data-al-builtin-wired')) {
            p.setAttribute('data-al-builtin-wired', '1');
            p.addEventListener('click', function () {
              if (activeCustomTheme !== 'none') {
                selectCustomTheme('none');
              }
            }, true);
          }

          var selectorBox = p.closest('.theme-selector, .setting');
          if (!selectorBox) selectorBox = p.parentElement;
          if (!selectorBox) continue;

          if (handledContainers.indexOf(selectorBox) !== -1) continue;
          handledContainers.push(selectorBox);

          var isFooter = !!selectorBox.closest('.footer');
          var alreadyInBox = !!selectorBox.querySelector('[data-al-custom-col="1"]');
          var alreadySibling = !!(
            selectorBox.nextElementSibling &&
            selectorBox.nextElementSibling.getAttribute('data-al-custom-col') === '1'
          );

          // Keep the injected custom-theme controls out of AniList's footer.
          // They remain available beside theme selectors elsewhere in the site.
          if (!isFooter && !alreadyInBox && !alreadySibling) {
            var customSection = buildCustomThemeSection();
            selectorBox.insertAdjacentElement('afterend', customSection);
          }
        }
      }
      // Keep the original AniList footer links without custom expand/collapse UI.
    } catch (_) {}
  }

  function updateBodyLayoutClasses(hasTopSpace, isLanding) {
    if (!document.body) return;
    var path = (window.location.pathname || '/').toLowerCase().replace(/\/+$/, '');
    var isHeroPage =
      /^\/anime\/\d+/.test(path) ||
      /^\/manga\/\d+/.test(path) ||
      (/^\/user\/[^\/]+$/.test(path) && !path.endsWith('/animelist') && !path.endsWith('/mangalist'));

    document.body.classList.toggle('al-has-hero', isHeroPage);
    document.body.classList.toggle('al-landing-page', !!isLanding);
    document.body.classList.toggle('al-top-bar-space', !!hasTopSpace && !isHeroPage && !isLanding);
  }

  function setPillBlurVisibility(which, visible, immediateDisable) {
    var isTop = which === 'top';
    var el = document.getElementById(isTop ? 'al-top-pill-blur' : 'al-bottom-pill-blur');
    if (!el) return;
    var rect = isTop ? lastTopRect : lastBottomRect;

    if (isTop && topDisableTimer) {
      clearTimeout(topDisableTimer);
      topDisableTimer = null;
    } else if (!isTop && bottomDisableTimer) {
      clearTimeout(bottomDisableTimer);
      bottomDisableTimer = null;
    }

    if (visible && rect.width > 0 && rect.height > 0) {
      var l = rect.left + 'px';
      var t = rect.top + 'px';
      var w = rect.width + 'px';
      var h = rect.height + 'px';
      if (el.style.left !== l) el.style.left = l;
      if (el.style.top !== t) el.style.top = t;
      if (el.style.width !== w) el.style.width = w;
      if (el.style.height !== h) el.style.height = h;
      if (el.classList.contains('al-pill-disabled')) {
        el.classList.add('al-pill-hidden');
        el.classList.remove('al-pill-disabled');
        void el.offsetWidth;
      }
      el.classList.remove('al-pill-hidden');
      return;
    }

    if (immediateDisable || rect.width <= 0 || rect.height <= 0) {
      el.classList.add('al-pill-hidden');
      el.classList.add('al-pill-disabled');
      el.style.width = '0px';
      el.style.height = '0px';
      return;
    }

    el.classList.add('al-pill-hidden');
    var timer = setTimeout(function () {
      if (isTop) {
        topDisableTimer = null;
      } else {
        bottomDisableTimer = null;
      }
      if (el.classList.contains('al-pill-hidden')) {
        el.classList.add('al-pill-disabled');
      }
    }, 200);
    if (isTop) {
      topDisableTimer = timer;
    } else {
      bottomDisableTimer = timer;
    }
  }

  function syncBlurVisibilityImmediate(scrollVisible) {
    try {
      var onHome = isTopBarAllowedNow();
      var topAllowed = onHome && nativeTopAllowed;
      var showTop = topAllowed && !!lastShowTopSpace && !!scrollVisible;
      var showBottom = nativeBottomAllowed && (!autoHideNavbar || !!scrollVisible);
      var topVeil = document.getElementById('al-top-blur-veil');
      if (topVeil) {
        topVeil.classList.toggle('al-veil-compact', !showTop);
      }
      setPillBlurVisibility('top', showTop, !topAllowed);
      var bottomVeil = document.getElementById('al-bottom-blur-veil');
      if (bottomVeil) {
        bottomVeil.classList.toggle('al-veil-compact', !showBottom);
      }
      setPillBlurVisibility('bottom', showBottom, !nativeBottomAllowed);
    } catch (_) {}
  }

  window.__alUpdateInsets = function (statusDp, topBarDp, bottomBarDp, topBarVisible, hasTopSpace, isLanding, bottomBarVisible, navDp) {
    try {
      var root = document.documentElement;
      root.style.setProperty('--al-status-inset', statusDp + 'px');
      root.style.setProperty('--al-top-inset', topBarDp + 'px');
      root.style.setProperty('--al-bottom-inset', bottomBarDp + 'px');
      if (typeof navDp === 'number') {
        root.style.setProperty('--al-nav-inset', navDp + 'px');
      }
      var onHome = isTopBarAllowedNow();
      nativeTopAllowed = !!hasTopSpace;
      var effectiveHasTop = nativeTopAllowed && onHome;
      var effectiveTopVisible = !!topBarVisible && effectiveHasTop;
      lastShowTopSpace = effectiveHasTop;
      lastIsLandingState = !!isLanding;
      var showBottom = typeof bottomBarVisible === 'boolean' ? bottomBarVisible : true;
      nativeBottomAllowed = showBottom || autoHideNavbar;
      ensureBlurElements();
      updateBodyLayoutClasses(effectiveHasTop, isLanding);
      var topVeil = document.getElementById('al-top-blur-veil');
      if (topVeil) {
        topVeil.classList.toggle('al-veil-compact', !effectiveTopVisible);
      }
      var bottomVeil = document.getElementById('al-bottom-blur-veil');
      if (bottomVeil) {
        bottomVeil.classList.toggle('al-veil-compact', !showBottom);
      }
      setPillBlurVisibility('top', effectiveTopVisible, !effectiveHasTop);
      setPillBlurVisibility('bottom', showBottom, !nativeBottomAllowed);
    } catch (_) {}
  };

  window.__alUpdatePillRect = function (which, leftDp, topDp, widthDp, heightDp, visible) {
    try {
      ensureBlurElements();
      var isTop = which === 'top';
      if (widthDp > 0 && heightDp > 0) {
        var targetRect = isTop ? lastTopRect : lastBottomRect;
        targetRect.left = leftDp;
        targetRect.top = topDp;
        targetRect.width = widthDp;
        targetRect.height = heightDp;
      }
      if (isTop) {
        var topAllowed = isTopBarAllowedNow() && nativeTopAllowed;
        var effectiveVisible = !!visible && topAllowed;
        setPillBlurVisibility('top', effectiveVisible, !topAllowed);
      } else {
        setPillBlurVisibility('bottom', !!visible, !nativeBottomAllowed);
      }
    } catch (_) {}
  };

  window.__alNavigate = function (path) {
    var targetIsHome = isHomeRoutePath(path);
    pendingNonHomeUntil = targetIsHome ? 0 : (Date.now() + 2500);
    nativeTopAllowed = targetIsHome;
    lastShowTopSpace = targetIsHome;
    if (!targetIsHome) {
      updateBodyLayoutClasses(false, false);
      syncBlurVisibilityImmediate(true);
    }
    try {
      var appEl = document.querySelector('#app');
      var router = null;
      if (appEl && appEl.__vue__ && appEl.__vue__.$router) {
        router = appEl.__vue__.$router;
      } else if (
        appEl &&
        appEl.__vue_app__ &&
        appEl.__vue_app__.config &&
        appEl.__vue_app__.config.globalProperties &&
        appEl.__vue_app__.config.globalProperties.$router
      ) {
        router = appEl.__vue_app__.config.globalProperties.$router;
      }
      if (router && typeof router.push === 'function') {
        var res = router.push(path);
        if (res && typeof res.catch === 'function') {
          res.catch(function () {});
        }
        return 'SPA';
      }
    } catch (_) {}
    window.location.assign('https://anilist.co' + path);
    return 'FULL';
  };

  window.__alScrollTop = function () {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (_) {
      window.scrollTo(0, 0);
    }
  };

  window.__alRehydrate = function () {
    activeCustomTheme = window.__alActiveCustomTheme || activeCustomTheme || 'none';
    if (typeof window.__alSwapForumNotif === 'boolean') swapForumNotif = window.__alSwapForumNotif;
    if (typeof window.__alAutoHideNavbar === 'boolean') autoHideNavbar = window.__alAutoHideNavbar;
    applyCustomThemeDom(activeCustomTheme);
    syncSwapTogglesDom(swapForumNotif);
    syncAutoHideTogglesDom(autoHideNavbar);
    ensureBlurElements();
    ensureBodyObserver();
    ensureCustomThemeColumns();
    recolorSpaLoadingBars();
    if (typeof window.__alSyncAll === 'function') {
      window.__alSyncAll();
    }
  };

  var canvas = null;
  var ctx = null;

  function resolveCssColorToHex(cssColor, fallbackHex) {
    if (!cssColor || cssColor === 'transparent' || cssColor === 'rgba(0, 0, 0, 0)') {
      return fallbackHex;
    }
    try {
      if (!canvas) {
        canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        ctx = canvas.getContext('2d', { willReadFrequently: true });
      }
      if (!ctx) return fallbackHex;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000000';
      ctx.fillStyle = cssColor;
      ctx.fillRect(0, 0, 1, 1);
      var d = ctx.getImageData(0, 0, 1, 1).data;
      if (d[3] === 0) return fallbackHex;
      var toHex = function (n) {
        return ('0' + n.toString(16)).slice(-2);
      };
      return '#' + toHex(d[0]) + toHex(d[1]) + toHex(d[2]);
    } catch (_) {
      return fallbackHex;
    }
  }

  function resolveRgbToken(varName, fallbackHex) {
    try {
      var val = window.getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
      if (!val && document.body) {
        val = window.getComputedStyle(document.body).getPropertyValue(varName).trim();
      }
      if (!val) return fallbackHex;
      if (/^\d+\s*,\s*\d+\s*,\s*\d+$/.test(val)) {
        return resolveCssColorToHex('rgb(' + val + ')', fallbackHex);
      }
      return resolveCssColorToHex(val, fallbackHex);
    } catch (_) {
      return fallbackHex;
    }
  }

  function isDarkHex(hex) {
    try {
      var clean = hex.replace('#', '');
      if (clean.length !== 6) return true;
      var r = parseInt(clean.substring(0, 2), 16);
      var g = parseInt(clean.substring(2, 4), 16);
      var b = parseInt(clean.substring(4, 6), 16);
      var luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return luminance < 0.5;
    } catch (_) {
      return true;
    }
  }

  var lastThemeSig = '';
  function syncTheme() {
    if (activeCustomTheme !== 'none') return;
    var bridge = getBridge();
    if (!bridge || typeof bridge.onThemeChanged !== 'function') return;
    if (!document.body) return;

    var hasDarkClass = document.body.classList.contains('site-theme-dark');
    var defaultBg = hasDarkClass ? '#0b1622' : '#edf1f5';
    var defaultSurface = hasDarkClass ? '#151f2e' : '#fafafa';
    var defaultPrimary = '#02a9ff';

    var bodyBg = window.getComputedStyle(document.body).backgroundColor;
    var bgHex = resolveCssColorToHex(bodyBg, resolveRgbToken('--color-background', defaultBg));
    var surfaceHex = resolveRgbToken('--color-foreground', defaultSurface);
    var primaryHex = resolveRgbToken('--color-blue', defaultPrimary);
    var isDark = hasDarkClass || isDarkHex(bgHex);

    var sig = bgHex + '|' + surfaceHex + '|' + primaryHex + '|' + isDark;
    if (sig !== lastThemeSig) {
      lastThemeSig = sig;
      bridge.onThemeChanged(bgHex, surfaceHex, primaryHex, isDark);
    }
  }

  var lastRoute = '';
  function syncRoute() {
    var bridge = getBridge();
    if (!bridge || typeof bridge.onRouteChanged !== 'function') return;
    var href = window.location.href || '';
    if (href && href !== lastRoute) {
      lastRoute = href;
      bridge.onRouteChanged(href);
    }
  }

  var lastUserSig = '';
  function syncUserState() {
    var bridge = getBridge();
    if (!bridge || typeof bridge.onUserStateChanged !== 'function') return;
    var username = '';
    var avatarUrl = '';
    var unreadCount = 0;
    var isSignedIn = false;

    try {
      var appEl = document.querySelector('#app');
      var store = appEl && appEl.__vue__ && appEl.__vue__.$store;
      var auth = store && store.state && store.state.auth;
      if (auth && (auth.id || auth.name)) {
        isSignedIn = true;
        if (auth.name) username = String(auth.name);
        if (auth.avatar) {
          avatarUrl = String(auth.avatar.medium || auth.avatar.large || '');
        }
        if (typeof auth.unreadNotificationCount === 'number' && auth.unreadNotificationCount > 0) {
          unreadCount = auth.unreadNotificationCount;
        } else if (auth.user && typeof auth.user.unreadNotificationCount === 'number' && auth.user.unreadNotificationCount > 0) {
          unreadCount = auth.user.unreadNotificationCount;
        }
      }
      if (unreadCount === 0 && store && store.state && store.state.notifications) {
        var notifState = store.state.notifications;
        var nc = notifState.unreadCount || notifState.unreadNotificationCount || notifState.count || 0;
        if (typeof nc === 'number' && nc > 0) unreadCount = nc;
      }
    } catch (_) {}

    if (!username) {
      try {
        var listLink = document.querySelector('#nav a[href*="/animelist"], .mobile-nav a[href*="/animelist"], a[href*="/animelist"]');
        if (listLink) {
          var href = listLink.getAttribute('href') || '';
          var match = href.match(/\/user\/([^\/]+)\//);
          if (match && match[1]) {
            username = decodeURIComponent(match[1]);
            isSignedIn = true;
          }
        }
      } catch (_) {}
    }

    if (!avatarUrl && isSignedIn) {
      try {
        var navAvatar = document.querySelector('#nav .avatar, .user .avatar');
        if (navAvatar) {
          if (navAvatar.tagName && navAvatar.tagName.toLowerCase() === 'img' && navAvatar.src) {
            avatarUrl = navAvatar.src;
          } else {
            var bg = window.getComputedStyle(navAvatar).backgroundImage || '';
            var urlMatch = bg.match(/url\(["']?([^"')]+)["']?\)/);
            if (urlMatch && urlMatch[1]) {
              avatarUrl = urlMatch[1];
            }
          }
        }
      } catch (_) {}
    }

    if (unreadCount === 0 && isSignedIn) {
      try {
        var dots = document.querySelectorAll('.notification-dot, .notifications .count');
        for (var di = 0; di < dots.length; di++) {
          var dot = dots[di];
          if (!dot || (dot.style && dot.style.display === 'none')) continue;
          var txt = (dot.textContent || '').trim();
          var n = parseInt(txt, 10);
          if (!isNaN(n) && n > 0) {
            unreadCount = n;
            break;
          }
          if (dot.classList && dot.classList.contains('notification-dot')) {
            unreadCount = 1;
            break;
          }
        }
      } catch (_) {}
    }

    var path = (window.location.pathname || '/').toLowerCase().replace(/\/+$/, '');
    var hasLandingEl = !!document.querySelector('.landing, .landing-section, .hero');
    var hasHomeFeedEl = !!document.querySelector('.home, .activity-feed-wrap');
    if (hasHomeFeedEl && path === '/home') {
      isSignedIn = true;
    }
    var isLandingPage = !isSignedIn && (hasLandingEl || path === '' || path === '/');

    var sig = username + '|' + avatarUrl + '|' + unreadCount + '|' + isSignedIn + '|' + isLandingPage;
    if (sig !== lastUserSig) {
      lastUserSig = sig;
      bridge.onUserStateChanged(username, avatarUrl, unreadCount, isSignedIn, isLandingPage);
    }
  }

  function isElementTrulyVisible(el) {
    if (!el || el.nodeType !== 1 || !document.documentElement.contains(el)) return false;
    var cur = el;
    while (cur && cur.nodeType === 1) {
      var st = window.getComputedStyle(cur);
      if (
        st.display === 'none' ||
        st.visibility === 'hidden' ||
        st.visibility === 'collapse' ||
        parseFloat(st.opacity || '1') <= 0.05
      ) {
        return false;
      }
      cur = cur.parentElement;
    }
    var selfStyle = window.getComputedStyle(el);
    if (selfStyle.pointerEvents === 'none') return false;
    var rects = el.getClientRects();
    if (!rects || rects.length === 0) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return false;
    return rect.bottom > 0 && rect.top < (window.innerHeight || 2000);
  }

  function findVisibleOverlay() {
    try {
      var selectors = [
        '.el-dialog__wrapper',
        '.el-message-box__wrapper',
        '.quick-search',
        '.list-editor-wrap',
        '.v-modal'
      ];
      for (var i = 0; i < selectors.length; i++) {
        var nodes = document.querySelectorAll(selectors[i]);
        for (var j = 0; j < nodes.length; j++) {
          var el = nodes[j];
          if (!isElementTrulyVisible(el)) continue;
          if (selectors[i] === '.el-dialog__wrapper') {
            var innerDialog = el.querySelector('.el-dialog');
            if (innerDialog && !isElementTrulyVisible(innerDialog)) continue;
          }
          return el;
        }
      }
    } catch (_) {}
    return null;
  }

  function hasOpenOverlay() {
    return !!findVisibleOverlay();
  }

  var lastCanPull = null;
  var lastScrollY = 0;
  var downScrollAccum = 0;
  var upScrollAccum = 0;
  var hideTimer = null;
  var lastTopBarScrollVisible = true;
  var lastDismissedOverlayEl = null;
  var lastDismissedOverlayAt = 0;

  function getVerticalScrollTop() {
    return Math.max(
      window.scrollY || 0,
      document.scrollingElement ? document.scrollingElement.scrollTop : 0,
      document.documentElement ? document.documentElement.scrollTop : 0,
      document.body ? document.body.scrollTop : 0
    );
  }

  function setTopBarScrollVisible(visible, force) {
    if (!force && visible === lastTopBarScrollVisible) return;
    lastTopBarScrollVisible = visible;
    syncBlurVisibilityImmediate(visible);
    var bridge = getBridge();
    if (bridge && typeof bridge.onTopBarScrollChanged === 'function') {
      bridge.onTopBarScrollChanged(visible);
    }
  }

  function resetScrollBarState() {
    lastScrollY = getVerticalScrollTop();
    downScrollAccum = 0;
    upScrollAccum = 0;
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
    setTopBarScrollVisible(true, true);
  }

  function handleScrollAndPull() {
    var bridge = getBridge();
    var scrollTop = getVerticalScrollTop();

    var overlayOpen = hasOpenOverlay();
    if (bridge && typeof bridge.onPullToRefreshGateChanged === 'function') {
      var canPull = scrollTop <= 2 && !overlayOpen;
      if (canPull !== lastCanPull) {
        lastCanPull = canPull;
        bridge.onPullToRefreshGateChanged(canPull);
      }
    }

    var delta = scrollTop - lastScrollY;
    if (scrollTop <= 48) {
      downScrollAccum = 0;
      upScrollAccum = 0;
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      setTopBarScrollVisible(true, false);
    } else if (delta > 0) {
      upScrollAccum = 0;
      if (!overlayOpen) {
        downScrollAccum += delta;
        if (downScrollAccum > 140 && scrollTop > 180 && lastTopBarScrollVisible && !hideTimer) {
          hideTimer = setTimeout(function () {
            hideTimer = null;
            var currentY = getVerticalScrollTop();
            if (currentY > 150 && downScrollAccum > 120 && !hasOpenOverlay()) {
              setTopBarScrollVisible(false, false);
            }
          }, 220);
        }
      }
    } else if (delta < 0) {
      downScrollAccum = 0;
      if (hideTimer) {
        clearTimeout(hideTimer);
        hideTimer = null;
      }
      upScrollAccum += Math.abs(delta);
      if (upScrollAccum > 16) {
        setTopBarScrollVisible(true, !lastTopBarScrollVisible);
      }
    }
    lastScrollY = scrollTop;
  }

  window.__alHandleBack = function () {
    var activeOverlay = findVisibleOverlay();
    if (!activeOverlay) {
      lastDismissedOverlayEl = null;
      return 'NO_OVERLAY';
    }
    var now = Date.now();
    if (activeOverlay === lastDismissedOverlayEl && now - lastDismissedOverlayAt < 1500) {
      lastDismissedOverlayEl = null;
      return 'NO_OVERLAY';
    }
    lastDismissedOverlayEl = activeOverlay;
    lastDismissedOverlayAt = now;
    try {
      var escEvent = new KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        keyCode: 27,
        which: 27,
        bubbles: true,
        cancelable: true
      });
      document.dispatchEvent(escEvent);
      window.dispatchEvent(escEvent);

      setTimeout(function () {
        var stillOpen = findVisibleOverlay();
        if (!stillOpen) {
          lastDismissedOverlayEl = null;
          handleScrollAndPull();
          return;
        }
        var closeBtns = document.querySelectorAll(
          '.el-dialog__headerbtn, .el-message-box__headerbtn, .close-btn, [role="dialog"] button[aria-label*="Close" i]'
        );
        var clicked = false;
        for (var i = 0; i < closeBtns.length; i++) {
          if (isElementTrulyVisible(closeBtns[i])) {
            closeBtns[i].click();
            clicked = true;
            break;
          }
        }
        if (!clicked && isElementTrulyVisible(stillOpen)) {
          stillOpen.click();
        }
        setTimeout(handleScrollAndPull, 120);
      }, 60);
      return 'DISMISSED_OVERLAY';
    } catch (_) {
      return 'NO_OVERLAY';
    }
  };

  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var bridge = getBridge();
    var href = this.getAttribute('href') || this.href || '';
    var downloadName = this.getAttribute('download') || '';
    if (bridge && typeof bridge.onBlobDownload === 'function' && (href.indexOf('blob:') === 0 || (href.indexOf('data:') === 0 && downloadName))) {
      var fileName = downloadName || ('anilist-export-' + Date.now());
      if (href.indexOf('data:') === 0) {
        var commaIdx = href.indexOf(',');
        var meta = commaIdx > 0 ? href.substring(5, commaIdx) : 'application/octet-stream';
        var mime = meta.split(';')[0] || 'application/octet-stream';
        var payload = commaIdx > 0 ? href.substring(commaIdx + 1) : '';
        var isBase64 = meta.indexOf(';base64') !== -1;
        bridge.onBlobDownload(fileName, mime, isBase64 ? payload : btoa(unescape(encodeURIComponent(decodeURIComponent(payload)))));
        return;
      }
      fetch(href)
        .then(function (res) { return res.blob(); })
        .then(function (blob) {
          var reader = new FileReader();
          reader.onloadend = function () {
            var result = typeof reader.result === 'string' ? reader.result : '';
            var idx = result.indexOf(',');
            if (idx > 0) {
              bridge.onBlobDownload(fileName, blob.type || 'application/octet-stream', result.substring(idx + 1));
            }
          };
          reader.readAsDataURL(blob);
        })
        .catch(function () {
          origClick.apply(this, arguments);
        });
      return;
    }
    return origClick.apply(this, arguments);
  };

  var origPushState = history.pushState;
  history.pushState = function () {
    var ret = origPushState.apply(this, arguments);
    resetScrollBarState();
    scheduleSync();
    return ret;
  };

  var origReplaceState = history.replaceState;
  history.replaceState = function () {
    var ret = origReplaceState.apply(this, arguments);
    scheduleSync();
    return ret;
  };

  var syncRaf = null;
  function scheduleSync() {
    if (syncRaf) cancelAnimationFrame(syncRaf);
    syncRaf = requestAnimationFrame(function () {
      if (!isHomeRoutePath()) {
        pendingNonHomeUntil = 0;
      }
      var topAllowed = isTopBarAllowedNow() && nativeTopAllowed;
      lastShowTopSpace = topAllowed;
      applyCustomThemeDom(activeCustomTheme);
      syncSwapTogglesDom(swapForumNotif);
      syncAutoHideTogglesDom(autoHideNavbar);
      ensureBlurElements();
      ensureBodyObserver();
      updateBodyLayoutClasses(topAllowed, lastIsLandingState);
      syncBlurVisibilityImmediate(lastTopBarScrollVisible);
      ensureCustomThemeColumns();
      recolorSpaLoadingBars();
      syncTheme();
      syncRoute();
      ensureAniWatchTab();
      syncUserState();
      handleScrollAndPull();
    });
  }
  window.__alSyncAll = scheduleSync;

  var touchStartX = 0;
  var touchStartY = 0;
  var touchMoved = false;
  var lastHapticAt = 0;

  function triggerHaptic(kind) {
    var bridge = getBridge();
    if (!bridge || typeof bridge.haptic !== 'function') return;
    var now = Date.now();
    if (now - lastHapticAt < 75) return;
    lastHapticAt = now;
    try {
      bridge.haptic(kind);
    } catch (_) {}
  }

  var INTERACTIVE_SELECTOR = [
    'button',
    'a',
    'summary',
    'label',
    'select',
    '[role="button"]',
    '[role="tab"]',
    '[role="switch"]',
    '[role="checkbox"]',
    '[role="radio"]',
    '[role="menuitem"]',
    '[role="option"]',
    '.button',
    '.btn',
    '.action',
    '.actions > *',
    '.like-wrap',
    '.like',
    '.reply-wrap',
    '.replies',
    '.favourite',
    '.add',
    '.list',
    '.edit',
    '.save-btn',
    '.delete-btn',
    '.plus-progress',
    '.progress',
    '.score',
    '.status',
    '.media-card',
    '.cover',
    '.entry',
    '.row',
    '.notification',
    '.tab',
    '.tabs > *',
    '.nav > *',
    '.filter',
    '.filters > *',
    '.tag',
    '.genre',
    '.option',
    '.dropdown',
    '.load-more',
    '.theme-preview',
    '[data-al-custom-theme]',
    '.markdown-editor .actions > *',
    '.el-button',
    '.el-switch',
    '.el-checkbox',
    '.el-radio',
    '.el-select',
    '.el-select-dropdown__item',
    '.el-dropdown',
    '.el-dropdown-menu__item',
    '.el-input-number__increase',
    '.el-input-number__decrease',
    '.el-dialog__headerbtn',
    '.el-tabs__item',
    '.el-slider__button',
    '.el-tag',
    'input[type="checkbox"]',
    'input[type="radio"]',
    'input[type="submit"]',
    'input[type="button"]'
  ].join(', ');

  function classifyHapticElement(el) {
    if (!el) return null;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return null;

    var tag = (el.tagName || '').toLowerCase();
    var role = (el.getAttribute('role') || '').toLowerCase();
    var cls = typeof el.className === 'string' ? el.className.toLowerCase() : '';
    var label = ((el.getAttribute('aria-label') || '') + ' ' + (el.textContent || '')).trim().toLowerCase();

    if (
      cls.indexOf('delete') !== -1 ||
      cls.indexOf('danger') !== -1 ||
      /(^|\s)(delete|remove|logout|sign out|drop|unfollow)(\s|$)/.test(label)
    ) {
      return 'reject';
    }

    if (
      cls.indexOf('save') !== -1 ||
      cls.indexOf('plus-progress') !== -1 ||
      cls.indexOf('favourite') !== -1 ||
      cls.indexOf('like-wrap') !== -1 ||
      cls.indexOf('theme-preview') !== -1 ||
      el.hasAttribute('data-al-custom-theme') ||
      el.getAttribute('type') === 'submit' ||
      label === '+' ||
      label === '+1' ||
      /(^|\s)(save|publish|submit|add to list|follow|login|sign in)(\s|$)/.test(label)
    ) {
      return 'confirm';
    }

    if (
      tag === 'button' ||
      role === 'button' ||
      cls.indexOf('button') !== -1 ||
      cls.indexOf('el-button') !== -1 ||
      cls.indexOf('action') !== -1 ||
      cls.indexOf('add') !== -1 ||
      cls.indexOf('edit') !== -1 ||
      cls.indexOf('load-more') !== -1
    ) {
      return 'key';
    }

    return 'tick';
  }

  function classifyFallbackClickable(target) {
    var el = target;
    var depth = 0;
    while (el && el.nodeType === 1 && el !== document.body && el !== document.documentElement && depth < 7) {
      var tag = (el.tagName || '').toLowerCase();
      if (tag === 'textarea' || tag === 'input' || tag === 'select') return null;
      if (el.hasAttribute('onclick') || tag === 'label') return 'tick';
      try {
        if (window.getComputedStyle(el).cursor === 'pointer') return 'tick';
      } catch (_) {}
      el = el.parentElement;
      depth++;
    }
    return null;
  }

  function handleInteractiveTap(target) {
    if (!target || typeof target.closest !== 'function') return;
    var interactive = target.closest(INTERACTIVE_SELECTOR);
    var kind = classifyHapticElement(interactive);
    if (!kind && !interactive) {
      kind = classifyFallbackClickable(target);
    }
    if (kind) triggerHaptic(kind);
  }

  document.addEventListener('click', function (e) {
    if (touchMoved) return;
    handleInteractiveTap(e.target);
  }, true);

  document.addEventListener('touchend', function (e) {
    if (touchMoved) return;
    if (e.changedTouches && e.changedTouches.length === 1) {
      handleInteractiveTap(e.target);
    }
  }, { capture: true, passive: true });

  var lastTouchY = 0;
  var touchUpDragAccum = 0;
  var touchDownDragAccum = 0;

  window.addEventListener('scroll', handleScrollAndPull, { passive: true });
  document.addEventListener('scroll', function (e) {
    if (e.target === document || e.target === document.documentElement || e.target === document.body) {
      handleScrollAndPull();
    }
  }, { capture: true, passive: true });
  window.addEventListener('touchstart', function (e) {
    handleScrollAndPull();
    if (e.touches && e.touches.length === 1) {
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      lastTouchY = touchStartY;
      touchUpDragAccum = 0;
      touchDownDragAccum = 0;
      touchMoved = false;
    }
  }, { passive: true });
  window.addEventListener('touchmove', function (e) {
    if (!e.touches || e.touches.length !== 1) return;
    var cx = e.touches[0].clientX;
    var cy = e.touches[0].clientY;
    var dxTotal = Math.abs(cx - touchStartX);
    var dyTotal = Math.abs(cy - touchStartY);
    if (!touchMoved && (dxTotal > 20 || dyTotal > 20)) {
      touchMoved = true;
    }
    var stepY = cy - lastTouchY;
    lastTouchY = cy;
    if (dyTotal > dxTotal * 1.15) {
      if (stepY > 0) {
        touchDownDragAccum = 0;
        touchUpDragAccum += stepY;
        if (touchUpDragAccum > 24 && !hasOpenOverlay()) {
          downScrollAccum = 0;
          if (hideTimer) {
            clearTimeout(hideTimer);
            hideTimer = null;
          }
          setTopBarScrollVisible(true, !lastTopBarScrollVisible);
        }
      } else if (stepY < 0) {
        touchUpDragAccum = 0;
        touchDownDragAccum += Math.abs(stepY);
      }
    }
  }, { passive: true });
  window.addEventListener('popstate', function () {
    resetScrollBarState();
    scheduleSync();
  }, { passive: true });

  var bodyObserver = new MutationObserver(scheduleSync);
  var observedBody = null;
  function ensureBodyObserver() {
    if (document.body && observedBody !== document.body) {
      observedBody = document.body;
      bodyObserver.observe(document.body, {
        attributes: true,
        attributeFilter: ['class', 'style'],
        childList: true,
        subtree: true
      });
    }
  }
  ensureBodyObserver();
  document.addEventListener('DOMContentLoaded', function () {
    ensureBodyObserver();
    scheduleSync();
  }, { passive: true });


  // AniZip-backed watch tab: episode metadata only; playback is handled by the CloudStream bridge.
  var alWatchState = { animeId: 0, episodes: [], page: 0, loaded: false, loading: false, error: '' };
  function alWatchToast(message) {
    var toast = document.getElementById('al-watch-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'al-watch-toast';
      toast.style.cssText = 'position:fixed;z-index:99999;left:50%;bottom:24px;transform:translateX(-50%);max-width:88vw;padding:11px 15px;border-radius:12px;background:#24242b;color:#fff;font:13px/1.4 Arial,sans-serif;box-shadow:0 5px 24px #0008;display:none;text-align:center';
      document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.style.display = 'block';
    clearTimeout(toast.__hideTimer);
    toast.__hideTimer = setTimeout(function () { toast.style.display = 'none'; }, 2400);
  }
  function alWatchDate(value) {
    if (!value) return 'Tanggal belum tersedia';
    var date = new Date(value.length === 10 ? value + 'T00:00:00' : value);
    if (isNaN(date.getTime())) return value;
    try { return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }).format(date); }
    catch (_) { return value; }
  }
  function alWatchTitle(title, number) {
    if (typeof title === 'string' && title.trim()) return title;
    if (title && typeof title === 'object') {
      return title.en || title['x-jat'] || title.ja || title['pt-BR'] || title.ru || 'Episode ' + number;
    }
    return 'Episode ' + number;
  }
  function alWatchStyles() {
    if (document.getElementById('al-watch-style')) return;
    var style = document.createElement('style');
    style.id = 'al-watch-style';
    style.textContent = [
      '.al-watch-tab{border:0!important;background:transparent!important;color:inherit!important;font:inherit!important;cursor:pointer!important;padding:12px 14px!important;border-bottom:2px solid transparent!important;white-space:nowrap!important}',
      '.al-watch-tab.al-active{color:var(--color-blue,#02a9ff)!important;border-bottom-color:var(--color-blue,#02a9ff)!important}',
      '#al-watch-panel{margin:18px 0 32px;padding:16px;border-radius:14px;background:var(--color-foreground,rgba(128,128,128,.08));color:var(--color-text,inherit);font:inherit;box-sizing:border-box}',
      '#al-watch-panel[hidden]{display:none!important}',
      '.al-watch-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px}',
      '.al-watch-actions{display:flex;gap:8px;flex-wrap:wrap}',
      '.al-watch-action{border:1px solid var(--color-foreground-grey,rgba(128,128,128,.2));background:var(--color-background,rgba(128,128,128,.1));color:inherit;border-radius:9px;padding:8px 11px;font:600 12px Arial,sans-serif}',
      '.al-watch-action.primary{background:var(--color-blue,#02a9ff);color:#fff;border-color:transparent}',
      '.al-watch-pages{display:flex;gap:7px;overflow-x:auto;padding:2px 0 12px;scrollbar-width:thin}',
      '.al-watch-page{flex:0 0 auto;border:1px solid var(--color-foreground-grey,rgba(128,128,128,.2));background:transparent;color:inherit;border-radius:8px;padding:7px 11px;font:600 12px Arial,sans-serif}',
      '.al-watch-page.al-active{background:var(--color-blue,#02a9ff);color:#fff;border-color:transparent}',
      '.al-watch-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(145px,1fr));gap:12px}',
      '.al-watch-episode{min-width:0;border-radius:11px;overflow:hidden;background:var(--color-foreground-grey,rgba(128,128,128,.09));border:1px solid var(--color-foreground-grey,rgba(128,128,128,.15))}',
      '.al-watch-thumb{width:100%;aspect-ratio:16/9;object-fit:cover;display:block;background:rgba(128,128,128,.14)}',
      '.al-watch-episode-info{padding:9px 10px}',
      '.al-watch-episode-number{font-size:11px;font-weight:700;opacity:.7;margin-bottom:4px}',
      '.al-watch-episode-title{font-size:13px;font-weight:600;line-height:1.35;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:35px}',
      '.al-watch-episode-date{font-size:11px;opacity:.65;margin-top:7px}',
      '.al-watch-status{padding:22px 8px;text-align:center;opacity:.7;font-size:13px}',
      '@media(max-width:480px){.al-watch-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#al-watch-panel{padding:12px}}'
    ].join('\n');
    document.head.appendChild(style);
  }
  function alWatchRender() {
    var panel = document.getElementById('al-watch-panel');
    if (!panel) return;
    var count = alWatchState.episodes.length;
    var pages = Math.max(1, Math.ceil(count / 12));
    var start = alWatchState.page * 12;
    var slice = alWatchState.episodes.slice(start, start + 12);
    var html = '<div class="al-watch-toolbar"><div><strong style="font-size:17px">Tonton</strong><div style="font-size:11px;opacity:.65;margin-top:3px">Episode dari AniZip</div></div><div class="al-watch-actions"><button class="al-watch-action" data-al-watch-action="extensions">Kelola ekstensi</button><button class="al-watch-action" data-al-watch-action="wrong-title">Judul salah?</button><button class="al-watch-action" data-al-watch-action="sources">Sumber</button><button class="al-watch-action primary" data-al-watch-action="resolve">Auto Resolve</button></div></div>';
    if (alWatchState.loading) {
      html += '<div class="al-watch-status">Memuat daftar episode…</div>';
    } else if (alWatchState.error) {
      html += '<div class="al-watch-status">' + alWatchState.error + '</div><div style="text-align:center"><button class="al-watch-action" data-al-watch-action="retry">Coba lagi</button></div>';
    } else if (!count) {
      html += '<div class="al-watch-status">Metadata episode belum tersedia di AniZip.</div>';
    } else {
      html += '<div class="al-watch-pages">';
      for (var p = 0; p < pages; p++) {
        var from = p * 12 + 1, to = Math.min((p + 1) * 12, count);
        html += '<button class="al-watch-page' + (p === alWatchState.page ? ' al-active' : '') + '" data-al-watch-page="' + p + '">' + from + '–' + to + '</button>';
      }
      html += '</div><div class="al-watch-grid">';
      for (var i = 0; i < slice.length; i++) {
        var ep = slice[i];
        var image = ep.image || '';
        html += '<article class="al-watch-episode"><img class="al-watch-thumb" loading="lazy" src="' + image.replace(/"/g, '&quot;') + '" alt="" onerror="this.style.visibility=\'hidden\'"><div class="al-watch-episode-info"><div class="al-watch-episode-number">Episode ' + ep.number + '</div><div class="al-watch-episode-title">' + String(ep.title).replace(/[&<>"]/g, function (c) { return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]); }) + '</div><div class="al-watch-episode-date">' + alWatchDate(ep.airDate) + '</div></div></article>';
      }
      html += '</div>';
    }
    panel.innerHTML = html;
  }
  function alWatchLoad(force) {
    var match = (window.location.pathname || '').match(/^\/anime\/(\d+)/i);
    var id = match ? Number(match[1]) : 0;
    if (!id) return;
    if (!force && alWatchState.animeId === id && (alWatchState.loading || alWatchState.loaded)) return;
    alWatchState = { animeId: id, episodes: [], page: 0, loaded: false, loading: true, error: '' };
    alWatchRender();
    fetch('https://api.ani.zip/v1/episodes?anilist_id=' + encodeURIComponent(id), { headers: { 'Accept': 'application/json' } })
      .then(function (response) { if (!response.ok) throw new Error('HTTP ' + response.status); return response.json(); })
      .then(function (data) {
        var source = data && data.episodes ? data.episodes : {};
        var list = Object.keys(source).map(function (key) {
          var item = source[key] || {};
          var number = Number(item.episodeNumber || item.episode || key);
          return { number: number, title: alWatchTitle(item.title, number), airDate: item.airDate || item.airDateUtc || item.airdate || '', image: item.image || '' };
        }).filter(function (item) { return Number.isFinite(item.number) && item.number > 0; }).sort(function (a, b) { return a.number - b.number; });
        alWatchState.episodes = list;
        alWatchState.loaded = true;
        alWatchState.loading = false;
        alWatchRender();
      })
      .catch(function () {
        alWatchState.loading = false;
        alWatchState.error = 'Gagal memuat AniZip. Periksa koneksi lalu coba lagi.';
        alWatchRender();
      });
  }
  function ensureAniWatchTab() {
    var match = (window.location.pathname || '').match(/^\/anime\/(\d+)/i);
    if (!match || !document.body) {
      var oldPanel = document.getElementById('al-watch-panel');
      if (oldPanel) oldPanel.remove();
      var oldTab = document.getElementById('al-watch-tab');
      if (oldTab) oldTab.remove();
      return;
    }
    alWatchStyles();
    var content = document.querySelector('.media .content') || document.querySelector('.page-content .media') || document.querySelector('#app .media');
    if (!content) return;
    var nav = content.querySelector('.nav, .nav-wrap, .media-nav, [role="tablist"]');
    if (!nav) {
      nav = document.createElement('div');
      nav.className = 'al-watch-nav';
      nav.style.cssText = 'display:flex;align-items:center;border-bottom:1px solid rgba(128,128,128,.18);margin:12px 0';
      content.insertBefore(nav, content.firstChild);
    }
    var tab = document.getElementById('al-watch-tab');
    if (!tab) {
      tab = document.createElement('button');
      tab.id = 'al-watch-tab';
      tab.type = 'button';
      tab.className = 'al-watch-tab';
      tab.textContent = 'Tonton';
      tab.setAttribute('role', 'tab');
      nav.appendChild(tab);
      tab.addEventListener('click', function () {
        var panel = document.getElementById('al-watch-panel');
        if (!panel) return;
        panel.hidden = false;
        tab.classList.add('al-active');
        tab.setAttribute('aria-selected', 'true');
        alWatchLoad(false);
        panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else if (tab.parentElement !== nav) {
      nav.appendChild(tab);
    }
    var panel = document.getElementById('al-watch-panel');
    if (!panel) {
      panel = document.createElement('section');
      panel.id = 'al-watch-panel';
      panel.hidden = true;
      content.appendChild(panel);
      panel.addEventListener('click', function (event) {
        var pageButton = event.target.closest('[data-al-watch-page]');
        if (pageButton) {
          alWatchState.page = Number(pageButton.getAttribute('data-al-watch-page')) || 0;
          alWatchRender();
          return;
        }
        var action = event.target.closest('[data-al-watch-action]');
        if (!action) return;
        var kind = action.getAttribute('data-al-watch-action');
        if (kind === 'retry') { alWatchLoad(true); return; }
        if (kind === 'extensions') { var bridge = getBridge(); if (bridge && typeof bridge.openCloudStreamManager === 'function') bridge.openCloudStreamManager(); else alWatchToast('Pengelola ekstensi belum tersedia.'); }
        else if (kind === 'wrong-title') alWatchToast('Pelaporan judul akan dihubungkan setelah bridge provider selesai.');
        else if (kind === 'sources') alWatchToast('Pemilihan sumber menunggu runtime CloudStream.');
        else if (kind === 'resolve') alWatchToast('Auto Resolve menunggu runtime CloudStream.');
      });
    }
    if (alWatchState.animeId !== Number(match[1])) alWatchLoad(false);
  }

  ensurePreconnectHints();
  applyCustomThemeDom(activeCustomTheme);
  scheduleSync();
  setTimeout(scheduleSync, 400);
  setTimeout(scheduleSync, 1400);
})();
