/* ============================================================
   Content Calendar Maker - app logic
   Vanilla JavaScript. No dependencies, no build step, no backend.

   Honest limits: this app PLANS content only. It never
   auto-publishes and has no account connections. All data is
   stored only in this browser via localStorage.
   ============================================================ */
'use strict';

(function () {

  // ---------- constants ----------

  var STORAGE_KEY = 'ccm:data:v1';
  var SETS_KEY = 'ccm:sets:v1';
  var PREFS_KEY = 'ccm:prefs:v1';

  var CHANNELS = [
    { id: 'instagram', label: 'Instagram', chip: 'IG', color: '#DB2777' },
    { id: 'tiktok',    label: 'TikTok',    chip: 'TT', color: '#0D9488' },
    { id: 'threads',   label: 'Threads',   chip: 'TH', color: '#2563EB' },
    { id: 'x',         label: 'X',         chip: 'X',  color: '#475569' },
    { id: 'linkedin',  label: 'LinkedIn',  chip: 'IN', color: '#7C3AED' },
    { id: 'youtube',   label: 'YouTube',   chip: 'YT', color: '#DC2626' }
  ];

  var STATUSES = [
    { id: 'idea',   label: 'Idea' },
    { id: 'draft',  label: 'Draft' },
    { id: 'ready',  label: 'Ready' },
    { id: 'posted', label: 'Posted' }
  ];

  var STATUS_COLORS = {
    idea: '#64748B',
    draft: '#D97706',
    ready: '#059669',
    posted: '#2563EB'
  };

  var MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  var WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // ---------- state ----------

  var posts = [];
  var sets = [];
  var prefs = {
    view: 'month',
    month: null,
    channel: 'all',
    status: 'all',
    search: '',
    sampleDismissed: false
  };
  var lastFocus = null;
  var viewBeforePrint = null;
  var toastTimer = null;

  // ---------- tiny helpers ----------

  function $(id) { return document.getElementById(id); }

  function uid() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function ymdOf(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function truncate(s, n) {
    s = String(s == null ? '' : s);
    return s.length > n ? s.slice(0, n - 1) + '...' : s;
  }

  function channelById(id) {
    for (var i = 0; i < CHANNELS.length; i++) {
      if (CHANNELS[i].id === id) return CHANNELS[i];
    }
    return { id: id, label: id, chip: '?', color: '#64748B' };
  }

  function statusById(id) {
    for (var i = 0; i < STATUSES.length; i++) {
      if (STATUSES[i].id === id) return STATUSES[i];
    }
    return { id: id, label: id };
  }

  function monthLabel(ym) {
    var parts = ym.split('-');
    return MONTH_NAMES[Number(parts[1]) - 1] + ' ' + parts[0];
  }

  function fmtHuman(dateStr) {
    var parts = dateStr.split('-');
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    try {
      return d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    } catch (e) {
      return dateStr;
    }
  }

  function byDateTime(a, b) {
    return ((a.date || '') + (a.time || '')).localeCompare((b.date || '') + (b.time || ''));
  }

  // Open on the upcoming (or current) January so the sample plan is
  // visible on first load. If today is in January, use this January.
  function defaultMonth() {
    var now = new Date();
    var y = now.getFullYear();
    if (now.getMonth() === 0) return y + '-01';
    return (y + 1) + '-01';
  }

  // ---------- normalization ----------

  function normalizePost(p) {
    p = (p && typeof p === 'object') ? p : {};
    var chOk = false;
    var stOk = false;
    var i;
    for (i = 0; i < CHANNELS.length; i++) { if (CHANNELS[i].id === p.channel) chOk = true; }
    for (i = 0; i < STATUSES.length; i++) { if (STATUSES[i].id === p.status) stOk = true; }
    return {
      id: (typeof p.id === 'string' && p.id) ? p.id : uid(),
      date: /^\d{4}-\d{2}-\d{2}$/.test(p.date || '') ? p.date : '',
      time: (typeof p.time === 'string') ? p.time : '',
      channel: chOk ? p.channel : 'instagram',
      status: stOk ? p.status : 'idea',
      title: (typeof p.title === 'string') ? p.title : '',
      caption: (typeof p.caption === 'string') ? p.caption : '',
      hashtags: (typeof p.hashtags === 'string') ? p.hashtags : '',
      bestTime: (typeof p.bestTime === 'string') ? p.bestTime : '',
      notes: (typeof p.notes === 'string') ? p.notes : '',
      sample: p.sample === true
    };
  }

  function normalizeSet(s) {
    s = (s && typeof s === 'object') ? s : {};
    return {
      id: (typeof s.id === 'string' && s.id) ? s.id : uid(),
      name: (typeof s.name === 'string') ? s.name : 'Untitled set',
      tags: (typeof s.tags === 'string') ? s.tags : '',
      sample: s.sample === true
    };
  }

  // ---------- sample data (clearly labelled, easy to clear) ----------

  function samplePostsFor(ym) {
    function d(day) { return ym + '-' + pad2(day); }
    function mk(day, time, channel, status, title, caption, hashtags, bestTime, notes) {
      return {
        id: uid(), date: d(day), time: time, channel: channel, status: status,
        title: title, caption: caption, hashtags: hashtags,
        bestTime: bestTime, notes: notes, sample: true
      };
    }
    return [
      mk(2, '09:30', 'instagram', 'posted', 'New year, new hair',
        'Fresh start, fresh color. January slots for balayage and gloss are open - book from the link in bio.',
        '#newyear #salon #balayage #localbusiness', 'Publish between 7 and 9 pm', 'Carousel: 3 before/after slides'),
      mk(5, '12:00', 'tiktok', 'draft', 'Behind the chair: blowout ASMR',
        'No talking, just the round brush and the shine. Text overlay: "January blowout week".',
        '#blowout #hairsalon #asmr', 'Lunch scroll window, 11 am - 1 pm', 'Film Friday, edit Saturday'),
      mk(8, '08:00', 'threads', 'idea', 'Poll: cold brew or cortado?',
        'Our cafe side needs a vote: cold brew or cortado? Winner becomes the January feature drink.',
        '#coffeelover #cafe #poll', 'Mornings before 9 am perform best', ''),
      mk(12, '17:30', 'x', 'idea', 'Tip thread: 5 winter hair mistakes',
        'Short thread: winter dryness, hot water, elastic dents, skipped trims, and flat-iron overload.',
        '#haircare #winter #tips', 'Weekday evenings around 6 pm', ''),
      mk(15, '10:00', 'linkedin', 'draft', 'We are hiring a junior stylist',
        'Growing team, busy chairs. Junior stylist position, salon + cafe culture, apply with your portfolio.',
        '#hiring #salon #careers', 'Tuesday or Wednesday morning', 'Link the careers page'),
      mk(19, '09:00', 'youtube', 'ready', 'Studio tour: salon plus cafe mashup',
        'Two-minute walkthrough: chairs in front, espresso bar in back. Explain why the combo works.',
        '#studiotour #salon #cafe', 'Weekend mornings', 'Thumbnail: wide shot of the espresso bar'),
      mk(22, '11:30', 'instagram', 'ready', 'Latte and lift combo launch',
        'New combo: a blowout and a latte for a fixed price, all January. Reserve at the front desk.',
        '#cafe #salon #januarydeals #supportlocal', 'Late morning around 11 am', 'Story version too'),
      mk(26, '18:00', 'tiktok', 'idea', 'Client transformation reel',
        'Cut and color transformation, one-minute reel, trending audio only.',
        '#transformation #hairtok #salon', 'Evenings 6 - 9 pm', 'Need client consent form signed')
    ];
  }

  function sampleSets() {
    return [
      { id: uid(), name: 'Salon local', tags: '#salon #hairstylist #balayage #localbusiness', sample: true },
      { id: uid(), name: 'Cafe morning', tags: '#cafe #coffeelover #morningritual #supportlocal', sample: true }
    ];
  }

  // ---------- storage ----------

  function savePosts() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ posts: posts })); }
    catch (e) { toast('Could not save data (storage unavailable or full).'); }
  }

  function saveSets() {
    try { localStorage.setItem(SETS_KEY, JSON.stringify(sets)); }
    catch (e) { /* covered by posts save warning */ }
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); }
    catch (e) { /* non-critical */ }
  }

  function loadState() {
    var raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }

    if (raw !== null) {
      try {
        var data = JSON.parse(raw);
        posts = Array.isArray(data && data.posts) ? data.posts.map(normalizePost) : [];
      } catch (e) {
        posts = [];
      }
    } else {
      // First run: preload the clearly-labelled sample plan.
      prefs.month = defaultMonth();
      posts = samplePostsFor(prefs.month);
      sets = sampleSets();
      savePosts();
      saveSets();
      savePrefs();
    }

    var rawSets = null;
    try { rawSets = localStorage.getItem(SETS_KEY); } catch (e) { rawSets = null; }
    if (rawSets !== null) {
      try {
        var parsedSets = JSON.parse(rawSets);
        sets = Array.isArray(parsedSets) ? parsedSets.map(normalizeSet) : [];
      } catch (e) {
        sets = [];
      }
    }

    var rawPrefs = null;
    try { rawPrefs = localStorage.getItem(PREFS_KEY); } catch (e) { rawPrefs = null; }
    if (rawPrefs !== null) {
      try {
        var parsedPrefs = JSON.parse(rawPrefs);
        if (parsedPrefs && typeof parsedPrefs === 'object') {
          prefs.view = parsedPrefs.view === 'list' ? 'list' : 'month';
          prefs.channel = parsedPrefs.channel || 'all';
          prefs.status = parsedPrefs.status || 'all';
          prefs.search = (typeof parsedPrefs.search === 'string') ? parsedPrefs.search : '';
          prefs.sampleDismissed = parsedPrefs.sampleDismissed === true;
          if (parsedPrefs.month) prefs.month = parsedPrefs.month;
        }
      } catch (e) { /* keep defaults */ }
    }
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(prefs.month || '')) prefs.month = defaultMonth();
  }

  // ---------- filtering ----------

  function visibleMonthPosts() {
    return posts.filter(function (p) { return p.date && p.date.slice(0, 7) === prefs.month; });
  }

  function filteredPosts() {
    var q = prefs.search.trim().toLowerCase();
    return visibleMonthPosts().filter(function (p) {
      if (prefs.channel !== 'all' && p.channel !== prefs.channel) return false;
      if (prefs.status !== 'all' && p.status !== prefs.status) return false;
      if (q) {
        var hay = (p.title + ' ' + p.caption + ' ' + p.hashtags + ' ' + p.bestTime + ' ' + p.notes).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    }).sort(byDateTime);
  }

  // ---------- rendering ----------

  function render() {
    renderStats();
    renderViewToggle();
    if (prefs.view === 'month') renderMonth(); else renderList();
    renderBanner();
    var pt = $('printTitle');
    if (pt) pt.textContent = 'Content Calendar Maker - ' + monthLabel(prefs.month);
  }

  function renderViewToggle() {
    $('monthView').hidden = prefs.view !== 'month';
    $('listView').hidden = prefs.view !== 'list';
    $('monthViewBtn').setAttribute('aria-pressed', prefs.view === 'month' ? 'true' : 'false');
    $('listViewBtn').setAttribute('aria-pressed', prefs.view === 'list' ? 'true' : 'false');
  }

  function renderStats() {
    var items = filteredPosts();
    var html = '';
    var i;

    html += '<div class="stat-group"><span class="stat-label">Status</span>';
    for (i = 0; i < STATUSES.length; i++) {
      var st = STATUSES[i];
      var n = 0;
      for (var j = 0; j < items.length; j++) { if (items[j].status === st.id) n++; }
      html += '<span class="stat-pill"><span class="stat-dot" style="background:' + STATUS_COLORS[st.id] + '"></span>' +
        esc(st.label) + ': <strong>' + n + '</strong></span>';
    }
    html += '</div>';

    html += '<div class="stat-group"><span class="stat-label">Channels</span>';
    for (i = 0; i < CHANNELS.length; i++) {
      var ch = CHANNELS[i];
      var m = 0;
      for (var k = 0; k < items.length; k++) { if (items[k].channel === ch.id) m++; }
      html += '<span class="stat-pill"><span class="stat-dot" style="background:' + ch.color + '"></span>' +
        esc(ch.label) + ': <strong>' + m + '</strong></span>';
    }
    html += '</div>';

    $('statsStrip').innerHTML = html;
    $('monthLabel').textContent = monthLabel(prefs.month) + ' - ' + items.length +
      (items.length === 1 ? ' post' : ' posts');
  }

  function renderBanner() {
    var hasSample = false;
    for (var i = 0; i < posts.length; i++) { if (posts[i].sample) { hasSample = true; break; } }
    $('sampleBanner').hidden = !(hasSample && !prefs.sampleDismissed);
  }

  function renderMonth() {
    var parts = prefs.month.split('-');
    var y = Number(parts[0]);
    var m = Number(parts[1]); // 1-12
    var first = new Date(y, m - 1, 1);
    var offset = (first.getDay() + 6) % 7; // Monday-start grid
    var start = new Date(y, m - 1, 1 - offset);
    var todayStr = ymdOf(new Date());

    var byDay = {};
    var items = filteredPosts();
    for (var i = 0; i < items.length; i++) {
      var key = items[i].date;
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(items[i]);
    }

    var html = '<div class="weekday-row" aria-hidden="true">';
    for (i = 0; i < WEEKDAYS.length; i++) {
      html += '<div class="weekday">' + WEEKDAYS[i] + '</div>';
    }
    html += '</div><div class="grid-rows">';

    for (var cell = 0; cell < 42; cell++) {
      var d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + cell);
      var dateKey = ymdOf(d);
      var inMonth = d.getMonth() === m - 1;
      var dayItems = (byDay[dateKey] || []).slice().sort(byDateTime);
      var shown = dayItems.slice(0, 3);

      var chips = '';
      for (var c = 0; c < shown.length; c++) {
        var p = shown[c];
        var ch = channelById(p.channel);
        chips += '<button type="button" class="post-chip" data-post-id="' + esc(p.id) +
          '" style="--c:' + ch.color + '" title="' + esc(p.time + ' ' + ch.label + ' - ' + p.title) + '">' +
          '<span class="chip-time">' + esc(p.time || '') + '</span>' +
          '<span class="chip-title">' + esc(p.title || '(untitled)') + '</span>' +
          (p.sample ? '<span class="chip-sample">Sample</span>' : '') +
          '</button>';
      }
      if (dayItems.length > 3) {
        chips += '<span class="chip-more">+' + (dayItems.length - 3) + ' more</span>';
      }

      html += '<div class="day-cell' + (inMonth ? '' : ' other') + (dateKey === todayStr ? ' today' : '') +
        '" data-date="' + dateKey + '">' +
        '<div class="day-head"><span class="day-num">' + d.getDate() + '</span>' +
        '<button type="button" class="day-add" data-add-date="' + dateKey +
        '" aria-label="Add post on ' + dateKey + '">+</button></div>' +
        '<div class="day-items">' + chips + '</div></div>';
    }

    html += '</div>';
    $('monthGrid').innerHTML = html;
  }

  function renderList() {
    var items = filteredPosts();
    var body = $('listBody');
    if (!items.length) {
      body.innerHTML = '<p class="empty-note">No posts match the current filters for ' +
        esc(monthLabel(prefs.month)) + '. Click "New post" or adjust the filters.</p>';
      return;
    }
    var html = '';
    for (var i = 0; i < items.length; i++) {
      var p = items[i];
      var ch = channelById(p.channel);
      var st = statusById(p.status);
      html += '<article class="list-row">' +
        '<div class="list-when"><span class="list-date">' + esc(fmtHuman(p.date)) + '</span>' +
        '<span class="list-time">' + esc(p.time || '') + '</span></div>' +
        '<div class="list-main">' +
        '<div class="list-title-line">' +
        '<span class="channel-dot" style="--c:' + ch.color + '">' + esc(ch.chip) + '</span>' +
        '<h3 class="list-title">' + esc(p.title || '(untitled)') + '</h3>' +
        '<span class="status-badge" style="--sc:' + (STATUS_COLORS[p.status] || '#64748B') + '">' + esc(st.label) + '</span>' +
        (p.sample ? '<span class="chip-sample">Sample</span>' : '') +
        '</div>' +
        (p.caption ? '<p class="list-caption">' + esc(truncate(p.caption, 160)) + '</p>' : '') +
        (p.hashtags ? '<p class="list-tags">' + esc(p.hashtags) + '</p>' : '') +
        '</div>' +
        '<div class="list-actions">' +
        '<button type="button" class="btn btn-small" data-action="edit" data-post-id="' + esc(p.id) + '">Edit</button>' +
        '<button type="button" class="btn btn-small" data-action="copy" data-post-id="' + esc(p.id) + '">Copy</button>' +
        '</div></article>';
    }
    body.innerHTML = html;
  }

  // ---------- editor ----------

  function openEditor(postId, dateStr) {
    lastFocus = document.activeElement;
    var form = $('postForm');
    form.reset();

    if (postId) {
      var p = null;
      for (var i = 0; i < posts.length; i++) { if (posts[i].id === postId) { p = posts[i]; break; } }
      if (!p) return;
      $('editorTitle').textContent = 'Edit post';
      $('postId').value = p.id;
      $('postDate').value = p.date;
      $('postTime').value = p.time || '';
      $('postChannel').value = p.channel;
      $('postStatus').value = p.status;
      $('postTitle').value = p.title || '';
      $('postCaption').value = p.caption || '';
      $('postHashtags').value = p.hashtags || '';
      $('postBestTime').value = p.bestTime || '';
      $('postNotes').value = p.notes || '';
      $('deletePostBtn').hidden = false;
      $('editorSampleNote').hidden = !p.sample;
    } else {
      $('editorTitle').textContent = 'New post';
      $('postId').value = '';
      $('postDate').value = dateStr || (prefs.month + '-01');
      $('postTime').value = '09:00';
      $('postChannel').value = 'instagram';
      $('postStatus').value = 'idea';
      $('deletePostBtn').hidden = true;
      $('editorSampleNote').hidden = true;
    }

    updateChannelDot();
    $('editorBackdrop').hidden = false;
    document.body.classList.add('modal-open');
    $('postTitle').focus();
  }

  function closeEditor() {
    $('editorBackdrop').hidden = true;
    document.body.classList.remove('modal-open');
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  }

  function updateChannelDot() {
    var ch = channelById($('postChannel').value);
    var dot = $('channelDot');
    dot.textContent = ch.chip;
    dot.style.setProperty('--c', ch.color);
  }

  function postFromForm() {
    return {
      date: $('postDate').value,
      time: $('postTime').value || '',
      channel: $('postChannel').value,
      status: $('postStatus').value,
      title: $('postTitle').value.trim(),
      caption: $('postCaption').value.trim(),
      hashtags: $('postHashtags').value.trim(),
      bestTime: $('postBestTime').value.trim(),
      notes: $('postNotes').value.trim()
    };
  }

  function saveFromForm() {
    var data = postFromForm();
    if (!data.date) { toast('Please pick a date.'); return; }
    var id = $('postId').value;
    if (id) {
      var p = null;
      for (var i = 0; i < posts.length; i++) { if (posts[i].id === id) { p = posts[i]; break; } }
      if (p) {
        for (var k in data) { if (Object.prototype.hasOwnProperty.call(data, k)) p[k] = data[k]; }
      }
    } else {
      var np = { id: uid(), sample: false };
      for (var k2 in data) { if (Object.prototype.hasOwnProperty.call(data, k2)) np[k2] = data[k2]; }
      posts.push(np);
    }
    prefs.month = data.date.slice(0, 7);
    savePosts();
    savePrefs();
    closeEditor();
    render();
    toast('Post saved.');
  }

  function deleteFromForm() {
    var id = $('postId').value;
    if (!id) return;
    if (window.confirm('Delete this post? This cannot be undone.')) {
      posts = posts.filter(function (p) { return p.id !== id; });
      savePosts();
      closeEditor();
      render();
      toast('Post deleted.');
    }
  }

  // ---------- clipboard ----------

  function buildPostText(p) {
    var text = '';
    if (p.title) text += p.title + '\n\n';
    if (p.caption) text += p.caption;
    if (p.hashtags) text += (text ? '\n\n' : '') + p.hashtags;
    return text.trim();
  }

  function fallbackCopy(text, doneMsg) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    if (ok) {
      toast(doneMsg || 'Copied to clipboard.');
    } else {
      toast('Copy failed. Your browser blocked clipboard access - select the text manually.');
    }
  }

  function copyText(text, doneMsg) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(text).then(
        function () { toast(doneMsg || 'Copied to clipboard.'); },
        function () { fallbackCopy(text, doneMsg); }
      );
    } else {
      fallbackCopy(text, doneMsg);
    }
  }

  function copyPostById(id) {
    for (var i = 0; i < posts.length; i++) {
      if (posts[i].id === id) { copyText(buildPostText(posts[i]), 'Post copied: caption + hashtags.'); return; }
    }
  }

  function copyFromForm() {
    var p = postFromForm();
    copyText(buildPostText(p), 'Caption + hashtags copied.');
  }

  // ---------- month navigation ----------

  function shiftMonth(delta) {
    var parts = prefs.month.split('-');
    var y = Number(parts[0]);
    var m = Number(parts[1]) + delta;
    if (m < 1) { m = 12; y--; }
    if (m > 12) { m = 1; y++; }
    prefs.month = y + '-' + pad2(m);
    savePrefs();
    render();
  }

  function goToday() {
    prefs.month = ymdOf(new Date()).slice(0, 7);
    savePrefs();
    render();
  }

  // ---------- exports ----------

  function downloadFile(name, content, mime) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function csvCell(v) {
    v = String(v == null ? '' : v);
    if (/[",\n\r]/.test(v)) v = '"' + v.replace(/"/g, '""') + '"';
    return v;
  }

  function exportCsv() {
    var rows = [['date', 'time', 'channel', 'title', 'status', 'hashtags', 'best_time', 'notes', 'caption']];
    var all = posts.slice().sort(byDateTime);
    for (var i = 0; i < all.length; i++) {
      var p = all[i];
      rows.push([p.date, p.time, p.channel, p.title, p.status, p.hashtags, p.bestTime, p.notes, p.caption]);
    }
    var csv = '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
    downloadFile('content-calendar-all-posts.csv', csv, 'text/csv;charset=utf-8');
    toast('CSV exported (' + posts.length + (posts.length === 1 ? ' post' : ' posts') + ').');
  }

  function exportJson() {
    var payload = {
      app: 'content-calendar-maker',
      version: 1,
      exportedAt: new Date().toISOString(),
      posts: posts,
      sets: sets
    };
    downloadFile('content-calendar-backup.json', JSON.stringify(payload, null, 2), 'application/json');
    toast('JSON backup exported.');
  }

  function importJson(file) {
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var data = JSON.parse(reader.result);
        var incoming = Array.isArray(data) ? data : data.posts;
        if (!Array.isArray(incoming)) throw new Error('no posts array');
        var incomingSets = (data && Array.isArray(data.sets)) ? data.sets : [];
        var msg = 'Import ' + incoming.length + (incoming.length === 1 ? ' post' : ' posts') +
          ' and ' + incomingSets.length + ' hashtag set' + (incomingSets.length === 1 ? '' : 's') +
          '? This REPLACES the data currently stored in this browser.';
        if (!window.confirm(msg)) return;
        posts = incoming.map(normalizePost);
        sets = incomingSets.map(normalizeSet);
        if (posts.length) {
          var dates = posts.map(function (p) { return p.date || '9999-99-99'; }).sort();
          prefs.month = dates[0].slice(0, 7);
          if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(prefs.month)) prefs.month = defaultMonth();
        }
        var hasSample = false;
        for (var i = 0; i < posts.length; i++) { if (posts[i].sample) { hasSample = true; break; } }
        prefs.sampleDismissed = !hasSample;
        savePosts();
        saveSets();
        savePrefs();
        render();
        toast('Import complete.');
      } catch (e) {
        toast('Import failed: not a valid backup file.');
      }
    };
    reader.onerror = function () { toast('Import failed: could not read the file.'); };
    reader.readAsText(file);
  }

  // ---------- hashtag sets ----------

  function renderSets() {
    var el = $('setsList');
    if (!sets.length) {
      el.innerHTML = '<p class="empty-note">No saved sets yet. Name a set, add hashtags, then press "Save set".</p>';
      return;
    }
    var html = '';
    for (var i = 0; i < sets.length; i++) {
      var s = sets[i];
      html += '<div class="set-row">' +
        '<div class="set-info"><strong>' + esc(s.name) + '</strong>' +
        (s.sample ? ' <span class="chip-sample">Sample</span>' : '') +
        '<p class="set-tags">' + esc(s.tags) + '</p></div>' +
        '<div class="set-actions">' +
        '<button type="button" class="btn btn-small" data-set-action="insert" data-set-id="' + esc(s.id) + '">Insert into editor</button>' +
        '<button type="button" class="btn btn-small" data-set-action="copy" data-set-id="' + esc(s.id) + '">Copy</button>' +
        '<button type="button" class="btn btn-small btn-danger-ghost" data-set-action="delete" data-set-id="' + esc(s.id) + '">Delete</button>' +
        '</div></div>';
    }
    el.innerHTML = html;
  }

  function openSets() {
    renderSets();
    $('setsBackdrop').hidden = false;
    $('setName').focus();
  }

  function closeSets() {
    $('setsBackdrop').hidden = true;
  }

  function saveSet() {
    var name = $('setName').value.trim();
    var tags = $('setContent').value.trim();
    if (!name) { toast('Give the set a name.'); $('setName').focus(); return; }
    if (!tags) { toast('Add at least one hashtag.'); $('setContent').focus(); return; }
    sets.push({ id: uid(), name: name, tags: tags, sample: false });
    $('setName').value = '';
    $('setContent').value = '';
    saveSets();
    renderSets();
    toast('Hashtag set saved.');
  }

  function setAction(action, id) {
    var s = null;
    for (var i = 0; i < sets.length; i++) { if (sets[i].id === id) { s = sets[i]; break; } }
    if (!s) return;
    if (action === 'insert') {
      if ($('editorBackdrop').hidden) {
        toast('Open a post first, then insert the set.');
        return;
      }
      var ta = $('postHashtags');
      var cur = ta.value.trim();
      ta.value = cur ? cur + ' ' + s.tags : s.tags;
      toast('Set inserted into the editor.');
    } else if (action === 'copy') {
      copyText(s.tags, 'Hashtag set copied.');
    } else if (action === 'delete') {
      if (window.confirm('Delete the hashtag set "' + s.name + '"?')) {
        sets = sets.filter(function (x) { return x.id !== id; });
        saveSets();
        renderSets();
        toast('Set deleted.');
      }
    }
  }

  // ---------- sample / clear ----------

  function clearSample() {
    var n = 0;
    for (var i = 0; i < posts.length; i++) { if (posts[i].sample) n++; }
    var ns = 0;
    for (var j = 0; j < sets.length; j++) { if (sets[j].sample) ns++; }
    if (!n && !ns) { toast('No sample data found.'); return; }
    var msg = 'Remove ' + n + (n === 1 ? ' sample post' : ' sample posts') +
      (ns ? ' and ' + ns + (ns === 1 ? ' sample hashtag set' : ' sample hashtag sets') : '') +
      '? Your own posts are kept.';
    if (window.confirm(msg)) {
      posts = posts.filter(function (p) { return !p.sample; });
      sets = sets.filter(function (s) { return !s.sample; });
      prefs.sampleDismissed = true;
      savePosts();
      saveSets();
      savePrefs();
      render();
      toast('Sample data removed.');
    }
  }

  function clearAll() {
    var msg = 'Delete ALL posts and hashtag sets stored in this browser? This cannot be undone. ' +
      'Export a JSON backup first if you need one.';
    if (window.confirm(msg)) {
      posts = [];
      sets = [];
      prefs.sampleDismissed = true;
      savePosts();
      saveSets();
      savePrefs();
      render();
      toast('All data cleared.');
    }
  }

  // ---------- toast ----------

  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 2800);
  }

  // ---------- select options ----------

  function populateSelects() {
    var i;
    var html = '<option value="all">All channels</option>';
    for (i = 0; i < CHANNELS.length; i++) {
      html += '<option value="' + CHANNELS[i].id + '">' + esc(CHANNELS[i].label) + '</option>';
    }
    $('channelFilter').innerHTML = html;
    $('channelFilter').value = CHANNELS.some(function (c) { return c.id === prefs.channel; }) ? prefs.channel : 'all';

    html = '<option value="all">All statuses</option>';
    for (i = 0; i < STATUSES.length; i++) {
      html += '<option value="' + STATUSES[i].id + '">' + esc(STATUSES[i].label) + '</option>';
    }
    $('statusFilter').innerHTML = html;
    $('statusFilter').value = STATUSES.some(function (s) { return s.id === prefs.status; }) ? prefs.status : 'all';

    html = '';
    for (i = 0; i < CHANNELS.length; i++) {
      html += '<option value="' + CHANNELS[i].id + '">' + esc(CHANNELS[i].label) + '</option>';
    }
    $('postChannel').innerHTML = html;

    html = '';
    for (i = 0; i < STATUSES.length; i++) {
      html += '<option value="' + STATUSES[i].id + '">' + esc(STATUSES[i].label) + '</option>';
    }
    $('postStatus').innerHTML = html;
  }

  // ---------- events ----------

  function bindEvents() {
    // Header
    $('newPostBtn').addEventListener('click', function () { openEditor(null, null); });
    $('printBtn').addEventListener('click', function () { window.print(); });

    // Sample banner
    $('clearSampleBtn').addEventListener('click', clearSample);
    $('dismissSampleBtn').addEventListener('click', function () {
      prefs.sampleDismissed = true;
      savePrefs();
      render();
    });

    // View toggle + month navigation
    $('monthViewBtn').addEventListener('click', function () {
      prefs.view = 'month'; savePrefs(); render();
    });
    $('listViewBtn').addEventListener('click', function () {
      prefs.view = 'list'; savePrefs(); render();
    });
    $('prevMonthBtn').addEventListener('click', function () { shiftMonth(-1); });
    $('nextMonthBtn').addEventListener('click', function () { shiftMonth(1); });
    $('todayBtn').addEventListener('click', goToday);

    // Filters + search
    $('channelFilter').addEventListener('change', function () {
      prefs.channel = this.value; savePrefs(); render();
    });
    $('statusFilter').addEventListener('change', function () {
      prefs.status = this.value; savePrefs(); render();
    });
    $('searchInput').addEventListener('input', function () {
      prefs.search = this.value; render();
    });

    // Data actions
    $('setsBtn').addEventListener('click', openSets);
    $('closeSetsBtn').addEventListener('click', closeSets);
    $('saveSetBtn').addEventListener('click', saveSet);
    $('exportCsvBtn').addEventListener('click', exportCsv);
    $('exportJsonBtn').addEventListener('click', exportJson);
    $('importJsonBtn').addEventListener('click', function () { $('importFile').click(); });
    $('importFile').addEventListener('change', function () {
      if (this.files && this.files[0]) {
        importJson(this.files[0]);
        this.value = '';
      }
    });
    $('clearAllBtn').addEventListener('click', clearAll);

    // Month grid delegation
    $('monthGrid').addEventListener('click', function (e) {
      var chip = e.target.closest('[data-post-id]');
      if (chip) { openEditor(chip.getAttribute('data-post-id'), null); return; }
      var add = e.target.closest('[data-add-date]');
      if (add) { openEditor(null, add.getAttribute('data-add-date')); return; }
      var cell = e.target.closest('.day-cell[data-date]');
      if (cell) { openEditor(null, cell.getAttribute('data-date')); }
    });

    // List view delegation
    $('listBody').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-action]');
      if (!btn) return;
      var id = btn.getAttribute('data-post-id');
      if (btn.getAttribute('data-action') === 'edit') openEditor(id, null);
      if (btn.getAttribute('data-action') === 'copy') copyPostById(id);
    });

    // Editor
    $('closeEditorBtn').addEventListener('click', closeEditor);
    $('cancelEditBtn').addEventListener('click', closeEditor);
    $('deletePostBtn').addEventListener('click', deleteFromForm);
    $('copyPostBtn').addEventListener('click', copyFromForm);
    $('postChannel').addEventListener('change', updateChannelDot);
    $('postForm').addEventListener('submit', function (e) {
      e.preventDefault();
      saveFromForm();
    });

    // Sets list delegation
    $('setsList').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-set-action]');
      if (btn) setAction(btn.getAttribute('data-set-action'), btn.getAttribute('data-set-id'));
    });

    // Keyboard: Escape closes the topmost modal
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        if (!$('setsBackdrop').hidden) {
          closeSets();
        } else if (!$('editorBackdrop').hidden) {
          closeEditor();
        }
      }
    });

    // Printing always prints the month view, then restores the active view
    window.addEventListener('beforeprint', function () {
      if (prefs.view !== 'month') {
        viewBeforePrint = prefs.view;
        prefs.view = 'month';
        render();
      }
    });
    window.addEventListener('afterprint', function () {
      if (viewBeforePrint) {
        prefs.view = viewBeforePrint;
        viewBeforePrint = null;
        render();
      }
    });
  }

  // ---------- init ----------

  function init() {
    loadState();
    populateSelects();
    $('searchInput').value = prefs.search;
    bindEvents();
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
