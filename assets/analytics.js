(function () {
  "use strict";

  var CLARITY_ID = "zsac0wiafq";
  var UMAMI_ID = "5dd69fd7-e9e8-4ded-bf0b-024f559d8a32";
  var UMAMI_SRC = "https://cloud.umami.is/script.js";
  var NOTRACK_KEY = "whatnow_notrack";

  /* Support ?notrack=1 (opt-out own devices) and ?notrack=0 (re-enable) */
  try {
    var params = new URLSearchParams(window.location.search || "");
    var nt = params.get("notrack");
    if (nt === "1" || nt === "true") {
      localStorage.setItem(NOTRACK_KEY, "1");
    } else if (nt === "0" || nt === "false") {
      localStorage.removeItem(NOTRACK_KEY);
    }
  } catch (e) {}

  function shouldDisableTracking() {
    try {
      if (localStorage.getItem(NOTRACK_KEY) === "1") return true;
    } catch (e) {}
    var proto = window.location.protocol;
    if (proto !== "http:" && proto !== "https:") return true;
    var host = (window.location.hostname || "").toLowerCase();
    if (
      !host ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local")
    ) {
      return true;
    }
    return false;
  }

  var disabled = shouldDisableTracking();
  var pendingEvents = [];
  var umamiReady = false;

  function redactSensitiveText(str) {
    return String(str || "")
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[redacted-email]")
      .replace(/\b\d{7,}\b/g, "[redacted-num]");
  }

  function sanitizeProps(props) {
    if (!props || typeof props !== "object") return undefined;
    var out = {};
    var keys = Object.keys(props);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      var v = props[k];
      if (v === undefined || v === null || v === "") continue;
      if (typeof v === "string") {
        var cleanStr = redactSensitiveText(v);
        out[k] = cleanStr.length > 120 ? cleanStr.slice(0, 120) : cleanStr;
      } else if (typeof v === "number" || typeof v === "boolean") {
        out[k] = v;
      } else {
        var coerced = redactSensitiveText(String(v));
        out[k] = coerced.slice(0, 120);
      }
    }
    return Object.keys(out).length ? out : undefined;
  }

  window.__WHATNOW_IS_TRACKING_ENABLED__ = function () {
    try {
      return localStorage.getItem(NOTRACK_KEY) !== "1";
    } catch (e) {
      return !disabled;
    }
  };

  window.__WHATNOW_SET_TRACKING__ = function (enabled) {
    try {
      if (enabled) {
        localStorage.removeItem(NOTRACK_KEY);
      } else {
        localStorage.setItem(NOTRACK_KEY, "1");
      }
    } catch (e) {}
    disabled = shouldDisableTracking();
    if (disabled) {
      pendingEvents = [];
      try {
        if (typeof window.clarity === "function") {
          window.clarity("consent", false);
          window.clarity("stop");
        }
      } catch (e) {}
    }
  };

  function flushUmamiQueue() {
    if (disabled || !window.umami || typeof window.umami.track !== "function") return;
    umamiReady = true;
    while (pendingEvents.length) {
      var item = pendingEvents.shift();
      try {
        if (item.props) window.umami.track(item.name, item.props);
        else window.umami.track(item.name);
      } catch (e) {}
    }
  }

  window.__WHATNOW_TRACK__ = function (eventName, props) {
    if (disabled || !eventName) return;
    var clean = sanitizeProps(props);
    if (window.umami && typeof window.umami.track === "function") {
      try {
        if (clean) window.umami.track(eventName, clean);
        else window.umami.track(eventName);
      } catch (e) {}
    } else if (pendingEvents.length < 30) {
      pendingEvents.push({ name: eventName, props: clean });
    }
  };

  window.__WHATNOW_CLARITY_TAG__ = function (key, value) {
    if (disabled || !key || value === undefined || value === null || value === "") return;
    try {
      if (typeof window.clarity === "function") {
        window.clarity("set", String(key), String(value).slice(0, 120));
      }
    } catch (e) {}
  };

  if (disabled) return;

  /* 1. Microsoft Clarity (Heatmaps, Scroll Depth Maps, Session Replay) */
  (function (c, l, a, r, i, t, y) {
    c[a] =
      c[a] ||
      function () {
        (c[a].q = c[a].q || []).push(arguments);
      };
    t = l.createElement(r);
    t.async = 1;
    t.src = "https://www.clarity.ms/tag/" + i;
    y = l.getElementsByTagName(r)[0];
    if (y && y.parentNode) y.parentNode.insertBefore(t, y);
    else l.head.appendChild(t);
  })(window, document, "clarity", "script", CLARITY_ID);

  /* Tag basic context in Clarity */
  try {
    var inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch (e) {
      inIframe = true;
    }
    window.__WHATNOW_CLARITY_TAG__("in_iframe", inIframe ? "yes" : "no");
  } catch (e) {}

  /* 2. Umami Cloud (Unified Global + China Traffic & Custom Events) */
  var uScript = document.createElement("script");
  uScript.defer = true;
  uScript.async = true;
  uScript.src = UMAMI_SRC;
  uScript.setAttribute("data-website-id", UMAMI_ID);
  uScript.addEventListener("load", function () {
    flushUmamiQueue();
    setTimeout(flushUmamiQueue, 300);
  });
  (document.head || document.documentElement).appendChild(uScript);

  /* Safety flush in case load event fired before listener or deferred init finished */
  var pollCount = 0;
  var pollTimer = setInterval(function () {
    pollCount++;
    if (window.umami && typeof window.umami.track === "function") {
      flushUmamiQueue();
      clearInterval(pollTimer);
    } else if (pollCount >= 20 || umamiReady) {
      clearInterval(pollTimer);
    }
  }, 400);
})();
