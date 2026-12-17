/* Angel HQ shared usage tracker (visits, play starts, listen milestones 25/50/90%).
   Sends small anonymous beacons to the analytics-collect Edge Function. No cookies, no GPS.
   Include with: <script src="../assets/track.js" defer data-app="APP_ID"></script>
   data-app is optional; if absent the app is inferred from the URL folder. */
(function () {
  'use strict';
  try {
    var ENDPOINT = 'https://rxzxcmttbfwtffgcjgzs.supabase.co/functions/v1/analytics-collect';
    var me = document.currentScript;
    var FOLDERS = {
      'ventanita-fae0f29fc198bf5019c2': 'ventanita',
      'app-152d086fd6e4': 'briefs',
      'baby-d12cd852cfe6c9ac9ae8': 'little-steps',
      'homemap-bec6a57fe710f5f3c477': 'homemap',
      'radio-f520183111e4c21aafd98d60': 'radio',
      'pw-8dc2c25971bb39a91f49b9bb': 'parallel-witness',
      'danny-rent-ffe4006c140f163d369a': 'danny-rent'
    };
    var parts = location.pathname.split('/').filter(Boolean);
    var folder = parts.length >= 2 ? parts[parts.length - (parts[parts.length - 1].indexOf('.html') >= 0 ? 2 : 1)] : '';
    var app = (me && me.getAttribute('data-app')) || FOLDERS[folder];
    if (!app) return;
    if (navigator.webdriver) return; // skip automated browsers

    var standalone = !!(navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches));
    var tz = null; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch (e) {}

    function showFor(src) {
      src = src || '';
      if (src.indexOf('e3be17b285832ee8cf1c74da') >= 0 || /x-briefing/.test(src)) return 'mrx';
      if (src.indexOf('6a43a82a2a28f2f3d3a26f1e') >= 0 || /market-analyst/.test(src)) return 'market-analyst';
      if (src.indexOf('ventanita-fae0f29fc198bf5019c2') >= 0) return 'ventanita';
      if (src.indexOf('baby-d12cd852cfe6c9ac9ae8') >= 0) return 'little-steps';
      return null;
    }
    function send(event, extra) {
      var body = { app: app, event: event, path: location.pathname.slice(0, 200), tz: tz, standalone: standalone };
      if (extra) for (var k in extra) if (extra[k] != null) body[k] = extra[k];
      var data = JSON.stringify(body);
      try {
        // text/plain keeps this a "simple" CORS request (no preflight); works with sendBeacon on page hide.
        if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([data], { type: 'text/plain' }))) return;
      } catch (e) {}
      try { fetch(ENDPOINT, { method: 'POST', body: data, headers: { 'Content-Type': 'text/plain' }, keepalive: true, mode: 'cors', credentials: 'omit' }).catch(function () {}); } catch (e) {}
    }
    window.AHQTrack = { send: send, app: app };

    // one visit per page load (sessionStorage guards against double-injection)
    var vk = 'ahq_visit:' + location.pathname;
    var seen = false; try { seen = sessionStorage.getItem(vk) === '1'; sessionStorage.setItem(vk, '1'); } catch (e) {}
    if (!seen) send('visit');

    // ---- media tracking (podcast players) ----
    var state = new WeakMap();
    function info(el) {
      var src = el.currentSrc || el.src || '';
      var file = src.split('?')[0].split('#')[0].split('/').pop() || null;
      var title = null;
      try { title = (navigator.mediaSession && navigator.mediaSession.metadata && navigator.mediaSession.metadata.title) || null; } catch (e) {}
      if (!title) {
        var t = document.querySelector('#now-title, #pt, #p-title, .player-title');
        if (t && t.textContent.trim()) title = t.textContent.trim();
      }
      return { episode_id: file, episode_title: title, show: showFor(src) };
    }
    function onPlay(e) {
      var el = e.target; if (!(el instanceof HTMLMediaElement)) return;
      var src = el.currentSrc || el.src || '';
      if (!src || el.dataset.ahqLive === '1') { /* still count radio streams */ }
      var s = state.get(el) || { src: null, started: false, hit: {} };
      if (s.src !== src) { s = { src: src, started: false, hit: {} }; }
      state.set(el, s);
      if (s.started) return; // resume after pause is not a new play
      s.started = true;
      send('play_start', info(el));
    }
    function onTime(e) {
      var el = e.target; if (!(el instanceof HTMLMediaElement)) return;
      var d = el.duration; if (!d || !isFinite(d)) return;
      var s = state.get(el); if (!s || !s.started) return;
      var p = el.currentTime / d;
      var marks = [[0.25, 'milestone_25'], [0.5, 'milestone_50'], [0.9, 'milestone_90']];
      for (var i = 0; i < marks.length; i++) {
        if (p >= marks[i][0] && !s.hit[marks[i][1]]) { s.hit[marks[i][1]] = true; send(marks[i][1], info(el)); }
      }
    }
    function onEnded(e) {
      var el = e.target; if (!(el instanceof HTMLMediaElement)) return;
      var s = state.get(el); if (!s) return;
      if (s.started && !s.hit.milestone_90) { s.hit.milestone_90 = true; send('milestone_90', info(el)); }
    }
    document.addEventListener('play', onPlay, true);
    document.addEventListener('timeupdate', onTime, true);
    document.addEventListener('ended', onEnded, true);
  } catch (e) { /* never break the page */ }
})();
