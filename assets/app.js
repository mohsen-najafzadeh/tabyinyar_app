/* ============================================================
   تبیین‌یار — تعامل‌ها، سطح کاربری و برنامک ایتا
   ============================================================ */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fa = function (n) {
    return String(n).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[+d]; });
  };
  var wa = null;

  /* ---------- نوار پیشرفت و سربرگ ---------- */
  var header = document.getElementById('siteHeader');
  var scrollBar = document.getElementById('scrollBar');
  var ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var pct = max > 0 ? (doc.scrollTop / max) * 100 : 0;
      if (scrollBar) scrollBar.style.width = pct + '%';
      if (header) header.classList.toggle('is-scrolled', doc.scrollTop > 8);
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- انیمیشن ورود ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll('.reveal'));

  function showAll() {
    reveals.forEach(function (el) { el.classList.add('in'); });
  }

  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });

    reveals.forEach(function (el) { io.observe(el); });
    setTimeout(showAll, 1400); /* پشتیبان برای مرورگرهای کند */
  } else {
    showAll();
  }

  /* ---------- پرسش‌های متداول (آکاردئون) ---------- */
  var faqs = Array.prototype.slice.call(document.querySelectorAll('.faq'));
  faqs.forEach(function (item) {
    item.addEventListener('toggle', function () {
      if (!item.open) return;
      faqs.forEach(function (other) { if (other !== item) other.open = false; });
    });
  });

  /* ---------- تم روشن/تیره ---------- */
  var THEME_KEY = 'tabyinyar:theme';
  var themeBtn = document.getElementById('themeBtn');
  var themeColorMeta = document.querySelector('meta[name="theme-color"]');

  function currentTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(mode, persist) {
    if (mode === 'dark') document.documentElement.dataset.theme = 'dark';
    else document.documentElement.removeAttribute('data-theme');

    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(mode === 'dark'));
      themeBtn.setAttribute('aria-label', mode === 'dark' ? 'تغییر به نمایش روشن' : 'تغییر به نمایش تیره');
    }

    if (themeColorMeta) {
      themeColorMeta.setAttribute('content', mode === 'dark' ? '#0a0d12' : '#f6f1e8');
    }

    if (persist) {
      try { localStorage.setItem(THEME_KEY, mode); } catch (e) {}
    }

    if (wa) {
      try {
        if (typeof wa.setHeaderColor === 'function') {
          wa.setHeaderColor(mode === 'dark' ? '#0a0d12' : '#f6f1e8');
        }
        if (typeof wa.setBackgroundColor === 'function') {
          wa.setBackgroundColor(mode === 'dark' ? '#0a0d12' : '#f6f1e8');
        }
      } catch (e) { /* خارج از ایتا */ }
    }
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', function () {
      applyTheme(currentTheme() === 'dark' ? 'light' : 'dark', true);
    });
  }

  /* ---------- توست مشترک ---------- */
  var toastEl = document.getElementById('toast');
  var toastTimer;

  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  /* ---------- بازخورد لمسی ایتا ---------- */
  function haptic(kind) {
    try {
      if (!wa || !wa.HapticFeedback) return;
      if (kind === 'success') wa.HapticFeedback.notificationOccurred('success');
      else if (kind === 'tap') wa.HapticFeedback.selectionChanged();
      else wa.HapticFeedback.impactOccurred('light');
    } catch (e) { /* خارج از ایتا */ }
  }

  /* ---------- اشتراک‌گذاری ---------- */
  function inEitaa() {
    return !!(wa && typeof wa.openEitaaLink === 'function' &&
              wa.initDataUnsafe && wa.initDataUnsafe.user);
  }

  function shareText(text, link) {
    if (inEitaa()) {
      try {
        wa.openEitaaLink(
          'https://eitaa.com/share/url?url=' + encodeURIComponent(link) +
          '&text=' + encodeURIComponent(text)
        );
        haptic('tap');
        return;
      } catch (e) { /* ادامه با مرورگر */ }
    }

    if (navigator.share) {
      navigator.share({ title: 'تبیین‌یار', text: text, url: link }).catch(function () {});
      return;
    }

    if (navigator.clipboard) {
      navigator.clipboard.writeText(text + ' ' + link)
        .then(function () { toast('متن اشتراک‌گذاری کپی شد'); })
        .catch(function () { toast('اشتراک‌گذاری در این مرورگر ممکن نیست'); });
      return;
    }

    toast('اشتراک‌گذاری در این مرورگر ممکن نیست');
  }

  /* ============================================================
     سطح کاربری و امتیاز
     ============================================================ */
  var LEVELS = [
    { min: 0,    name: 'رهرو' },
    { min: 100,  name: 'پرسشگر' },
    { min: 300,  name: 'پژوهشگر' },
    { min: 600,  name: 'تحلیل‌گر' },
    { min: 1000, name: 'تبیین‌گر' }
  ];

  var SCORE_API = ''; /* آدرس API ذخیره امتیاز — نمونه در server/worker.js */
  var STORE_KEY = 'tabyinyar:score:v2';

  /* کاربر تازه از سطح اول شروع می‌کند */
  var state = { points: 0, answered: 0, correct: 0 };

  var el = {
    card:     document.getElementById('levelCard'),
    avatar:   document.getElementById('avatar'),
    name:     document.getElementById('welcomeName'),
    levelTxt: document.getElementById('userLevel'),
    points:   document.getElementById('userPoints'),
    xpText:   document.getElementById('xpText'),
    xpPct:    document.getElementById('xpPct'),
    xpBar:    document.getElementById('xpBar'),
    xpWrap:   document.getElementById('xpWrap'),
    steps:    Array.prototype.slice.call(document.querySelectorAll('.step')),
    correct:  document.getElementById('statCorrect'),
    total:    document.getElementById('statTotal'),
    accuracy: document.getElementById('statAccuracy')
  };

  var countersDone = false;

  function levelIndex(points) {
    var i = 0;
    for (var k = 0; k < LEVELS.length; k++) {
      if (points >= LEVELS[k].min) i = k;
    }
    return i;
  }

  function animateNumber(node, value, suffix) {
    if (!node) return;
    if (reduceMotion) {
      node.textContent = fa(value) + (suffix || '');
      return;
    }
    var duration = 850;
    var start = null;
    function frame(ts) {
      if (start === null) start = ts;
      var p = Math.min((ts - start) / duration, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      node.textContent = fa(Math.round(value * eased)) + (suffix || '');
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function loadState() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      var saved = JSON.parse(raw);
      if (typeof saved.points === 'number' &&
          typeof saved.answered === 'number' &&
          typeof saved.correct === 'number') {
        state = saved;
        return true;
      }
      return false;
    } catch (e) { return false; }
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function syncScore(isCorrect) {
    if (!SCORE_API || !wa || !wa.initData) return;
    try {
      fetch(SCORE_API.replace(/\/+$/, '') + '/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initData: wa.initData, correct: isCorrect })
      }).catch(function () { /* آفلاین: امتیاز محلی معتبر است */ });
    } catch (e) {}
  }

  function render(animate) {
    var i = levelIndex(state.points);
    var cur = LEVELS[i];
    var next = LEVELS[i + 1];
    var pct;

    el.levelTxt.textContent = 'سطح ' + fa(i + 1) + ' · ' + cur.name;

    if (animate) animateNumber(el.points, state.points, ' امتیاز');
    else el.points.textContent = fa(state.points) + ' امتیاز';

    if (next) {
      pct = Math.round((state.points - cur.min) / (next.min - cur.min) * 100);
      el.xpText.textContent = fa(next.min - state.points) + ' امتیاز تا سطح ' + next.name;
    } else {
      pct = 100;
      el.xpText.textContent = 'بالاترین سطح را گرفته‌ای';
    }

    el.xpBar.style.width = pct + '%';
    el.xpPct.textContent = fa(pct) + '٪';
    el.xpWrap.setAttribute('aria-valuenow', String(pct));

    el.steps.forEach(function (step, k) {
      step.classList.toggle('done', k < i);
      step.classList.toggle('current', k === i);
      if (k === i) step.setAttribute('aria-current', 'step');
      else step.removeAttribute('aria-current');
      step.querySelector('.dot').textContent = k < i ? '✓' : fa(k + 1);
    });

    var accuracy = state.answered ? Math.round(state.correct / state.answered * 100) : 0;

    if (animate && !countersDone) {
      countersDone = true;
      animateNumber(el.correct, state.correct);
      animateNumber(el.total, state.answered);
      animateNumber(el.accuracy, accuracy, '٪');
    } else {
      el.correct.textContent = fa(state.correct);
      el.total.textContent = fa(state.answered);
      el.accuracy.textContent = fa(accuracy) + '٪';
    }

    var badge10 = document.getElementById('badge10');
    var badge50 = document.getElementById('badge50');
    if (badge10) badge10.classList.toggle('locked', state.correct < 10);
    if (badge50) badge50.classList.toggle('locked', state.correct < 50);
  }

  function answer(isCorrect) {
    var before = levelIndex(state.points);

    state.answered += 1;
    if (isCorrect) {
      state.correct += 1;
      state.points += 25;
    } else {
      state.points += 5;
    }

    saveState();
    syncScore(isCorrect);
    render(false);

    var after = levelIndex(state.points);
    if (after > before) {
      el.card.classList.remove('is-levelup');
      void el.card.offsetWidth;
      el.card.classList.add('is-levelup');
      haptic('success');
      toast('🎉 به سطح ' + LEVELS[after].name + ' رسیدی');
    } else {
      haptic('light');
      toast(isCorrect ? '+۲۵ امتیاز' : '+۵ امتیاز (تلاش)');
    }
  }

  var answerBtn = document.getElementById('answerBtn');
  var wrongBtn = document.getElementById('wrongBtn');
  var shareBtn = document.getElementById('shareBtn');

  if (answerBtn) answerBtn.addEventListener('click', function () { answer(true); });
  if (wrongBtn) wrongBtn.addEventListener('click', function () { answer(false); });

  if (shareBtn) {
    shareBtn.addEventListener('click', function () {
      var i = levelIndex(state.points);
      var text = 'من در تبیین‌یار به سطح «' + LEVELS[i].name + '» با ' +
                 fa(state.points) + ' امتیاز رسیدم. تو هم امتحان کن:';
      shareText(text, location.href.split('#')[0]);
    });
  }

  /* ============================================================
     نقشه، دسته‌ها و کارت جزئیات
     ============================================================ */
  var pins = Array.prototype.slice.call(document.querySelectorAll('.pin'));
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('.topic-card'));
  var note = document.getElementById('mapNote');

  var detail = {
    empty: document.getElementById('detailEmpty'),
    body:  document.getElementById('detailBody'),
    period: document.getElementById('detailPeriod'),
    title: document.getElementById('detailTitle'),
    meta:  document.getElementById('detailMeta'),
    text:  document.getElementById('detailText'),
    share: document.getElementById('detailShare')
  };

  var selected = null;
  var searchField = document.getElementById('q');
  var emptyMsg = document.getElementById('empty');

  function cardData(id) {
    var card = document.getElementById('card-' + id);
    if (!card) return null;

    var meta = (card.querySelector('.meta') || {}).textContent || '';
    var parts = meta.split('·');
    var period = (parts[0] || '').trim();
    var place = (parts[1] || '').trim();

    return {
      title: (card.querySelector('h3') || {}).textContent || '',
      period: period,
      place: place,
      text: (card.querySelector('.topic-text') || {}).textContent || ''
    };
  }

  function applyFilter(term) {
    var shown = 0;
    cards.forEach(function (card) {
      var hit = !term || card.textContent.toLowerCase().indexOf(term) > -1;
      card.hidden = !hit;
      if (hit) shown += 1;
    });
    if (emptyMsg) emptyMsg.hidden = shown > 0;
    return shown;
  }

  function selectCategory(id) {
    var next = selected === id ? null : id;
    selected = next;

    pins.concat(chips).forEach(function (item) {
      item.setAttribute('aria-pressed', String(item.dataset.cat === next));
    });

    cards.forEach(function (card) {
      card.classList.toggle('is-active', card.dataset.cat === next);
    });

    if (!next) {
      if (note) note.textContent = 'برای دیدن موضوع، یک نقطه روی نقشه را انتخاب کنید.';
      if (detail.body) detail.body.hidden = true;
      if (detail.empty) detail.empty.hidden = false;
      return;
    }

    /* اگر جست‌وجو کارت را پنهان کرده، فیلتر برداشته می‌شود */
    var target = document.getElementById('card-' + next);
    if (target && target.hidden && searchField) {
      searchField.value = '';
      applyFilter('');
    }

    var data = cardData(next);
    if (!data) return;

    if (note) note.textContent = 'موضوع انتخاب‌شده: ' + data.title;

    if (detail.period) detail.period.textContent = data.period || 'دوره تاریخی';
    if (detail.title) detail.title.textContent = data.title;
    if (detail.meta) detail.meta.textContent = data.place || '';
    if (detail.text) detail.text.textContent = data.text;
    if (detail.empty) detail.empty.hidden = true;
    if (detail.body) detail.body.hidden = false;

    haptic('tap');
  }

  pins.concat(chips).forEach(function (item) {
    item.addEventListener('click', function () { selectCategory(item.dataset.cat); });
  });

  if (detail.share) {
    detail.share.addEventListener('click', function () {
      if (!selected) return;
      var data = cardData(selected);
      if (!data) return;
      shareText('دسته «' + data.title + '» در تبیین‌یار — تاریخ ایران، ساده و دسته‌بندی‌شده:',
                location.href.split('#')[0] + '#topics');
    });
  }

  if (searchField) {
    searchField.addEventListener('input', function () {
      applyFilter(searchField.value.trim().toLowerCase());
    });
  }

  /* ============================================================
     کاربر ایتا
     ============================================================ */
  function setUser(fullName, initial, userId) {
    if (el.name) el.name.textContent = fullName;
    if (el.avatar) el.avatar.textContent = initial;

    var hName = document.getElementById('hName');
    var hAvatar = document.getElementById('hAvatar');
    if (hName) hName.textContent = fullName;
    if (hAvatar) {
      hAvatar.textContent = initial;
      if (userId) hAvatar.title = 'شناسه کاربر: ' + userId;
    }
  }

  function initEitaa(hasSaved) {
    try {
      wa = window.Eitaa && window.Eitaa.WebApp;
      if (!wa) return;

      var user = (wa.initDataUnsafe || {}).user;
      if (user) {
        var full = [user.first_name, user.last_name].filter(Boolean).join(' ').trim();
        if (full) {
          setUser(full, full.charAt(0), user.id);
          var dot = document.getElementById('hDot');
          if (dot) dot.hidden = false;
        }

        if (!hasSaved) {
          state = { points: 0, answered: 0, correct: 0 };
          saveState();
        }
      }

      if (typeof wa.setHeaderColor === 'function') {
        wa.setHeaderColor(currentTheme() === 'dark' ? '#0a0d12' : '#f6f1e8');
      }
      if (typeof wa.setBackgroundColor === 'function') {
        wa.setBackgroundColor(currentTheme() === 'dark' ? '#0a0d12' : '#f6f1e8');
      }
      if (typeof wa.expand === 'function') wa.expand();
      if (typeof wa.ready === 'function') wa.ready();
      if (typeof wa.enableClosingConfirmation === 'function') wa.enableClosingConfirmation();
    } catch (e) { /* خارج از ایتا */ }
  }

  var userChip = document.getElementById('huser');
  if (userChip) {
    userChip.addEventListener('click', function () {
      var user = wa && wa.initDataUnsafe && wa.initDataUnsafe.user;

      if (wa && user) {
        try {
          wa.showAlert(
            'نام: ' + [user.first_name, user.last_name].filter(Boolean).join(' ') +
            '\nشناسه: ' + user.id +
            '\nپلتفرم: ' + (wa.platform || '—') +
            '\nنسخه کیت: ' + (wa.version || '—')
          );
          return;
        } catch (e) { /* ادامه */ }
      }

      var dashboard = document.getElementById('dashboard');
      if (dashboard) dashboard.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* ---------- راه‌اندازی ---------- */
  applyTheme(currentTheme(), false);
  var hasSaved = loadState();
  initEitaa(hasSaved);
  render(true);
})();
