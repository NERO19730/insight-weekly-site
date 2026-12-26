(function () {
  "use strict";

  var meta = window.__READER_META__ || {};

  function trackEvent(name, props) {
    if (typeof window.__WHATNOW_TRACK__ === "function") {
      window.__WHATNOW_TRACK__(name, props);
    }
  }

  function tagClarity(key, val) {
    if (typeof window.__WHATNOW_CLARITY_TAG__ === "function") {
      window.__WHATNOW_CLARITY_TAG__(key, val);
    }
  }

  var articleId = meta.id || window.location.pathname;
  var articleKind = meta.kind || "event";
  var articleWeek = meta.week || "";
  var articleTitle = meta.title || document.title || "";

  tagClarity("page_type", articleKind);
  tagClarity("article_id", articleId);
  if (articleWeek) tagClarity("week", articleWeek);
  if (articleTitle) tagClarity("article_title", articleTitle);

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeUrl(raw, fallback) {
    var u = String(raw || "").trim();
    if (!u) return fallback || "#";
    if (/^(?:https:\/\/|mailto:|#|\.\.\/\.\.\/index\.html|\.\.\/index\.html|\.\/|index\.html|reports\/|assets\/)/i.test(u)) {
      return u;
    }
    if (/^http:\/\//i.test(u) && /^(?:localhost|127\.0\.0\.1)$/i.test(window.location.hostname || "")) {
      return u;
    }
    return fallback || "#";
  }

  /* Theme & Font Scale sync */
  function applyTheme(pref) {
    try { localStorage.setItem("insight_theme", pref); } catch (e) {}
    var isDark = pref === "dark" || (pref === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", isDark ? "#121211" : "#F7F6F2");
    document.querySelectorAll("#rThemeSeg button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-val") === pref);
    });
  }

  if (window.matchMedia) {
    try {
      var darkMq = window.matchMedia("(prefers-color-scheme: dark)");
      var onSysThemeChange = function () {
        if (document.documentElement.classList.contains("r-share-capture")) return;
        try {
          if ((localStorage.getItem("insight_theme") || "light") === "system") {
            applyTheme("system");
          }
        } catch (e) {}
      };
      if (darkMq.addEventListener) darkMq.addEventListener("change", onSysThemeChange);
      else if (darkMq.addListener) darkMq.addListener(onSysThemeChange);
    } catch (e) {}
  }

  function applyScale(val) {
    try { localStorage.setItem("insight_font_scale", val); } catch (e) {}
    document.documentElement.style.setProperty("--reader-scale", val);
    var pctEl = document.getElementById("rFontScalePct");
    if (pctEl) {
      var num = parseFloat(val);
      pctEl.textContent = (isFinite(num) ? Math.round(num * 100) : 100) + "%";
    }
    document.querySelectorAll("#rFontSeg button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-val") === val);
    });
  }

  /* Toast */
  var toastEl = document.createElement("div");
  toastEl.className = "r-toast";
  toastEl.hidden = true;
  document.body.appendChild(toastEl);

  function showToast(msg, durationMs) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { toastEl.hidden = true; }, durationMs || 2500);
  }

  /* Reading Progress Bar */
  var progTrack = document.createElement("div");
  progTrack.className = "r-progress-track";
  progTrack.innerHTML = '<div class="r-progress-fill" id="rProgFill"></div>';
  document.body.appendChild(progTrack);
  var progFill = document.getElementById("rProgFill");

  /* Inject breadcrumb bar with w? brand mark into masthead or hero */
  var LOGO_SVG =
    '<svg viewBox="0 0 492 310" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path fill="currentColor" d="M410.2 224.5 L368.5 224.7 C367.5 208.1 369.6 190.8 377.5 176.0 L390.7 158.2 C408.0 139.7 433.5 127.2 436.7 99.4 L435.6 82.9 L428.9 68.6 C409.7 43.0 367.6 47.6 350.7 73.2 C344.6 82.4 341.3 92.9 337.7 103.2 L328.1 130.6 L271.7 288.2 C266.2 298.5 256.0 299.5 245.5 299.6 C238.1 299.7 230.6 298.9 225.0 293.5 C217.7 286.2 215.2 274.0 212.0 264.5 L197.2 222.3 L175.5 159.9 L174.3 160.8 L161.7 196.3 L140.1 257.6 L132.3 279.8 C130.3 285.4 128.3 291.1 123.3 294.8 C117.6 299.1 111.5 299.6 104.5 299.7 C93.1 299.7 82.4 297.8 77.0 286.5 L9.8 96.5 L55.5 95.8 L104.5 239.3 L141.0 134.5 L146.7 118.3 C149.7 109.8 152.5 100.7 161.7 97.2 L174.5 95.9 C183.8 95.8 192.2 96.4 197.9 104.6 L213.3 146.2 L245.5 238.9 L292.7 101.2 C301.4 76.2 309.0 51.2 329.6 33.1 C368.0 -0.6 437.6 2.3 467.8 45.7 C472.6 52.5 476.2 59.9 478.6 67.8 C481.5 77.1 482.6 86.8 482.3 96.5 C481.3 121.0 470.1 141.4 452.4 157.9 C440.3 169.2 424.4 179.0 416.3 193.7 C410.9 203.4 411.0 213.8 410.2 224.5 Z"/>' +
      '<circle fill="currentColor" cx="389.4" cy="273.9" r="26.0"/>' +
    '</svg>';

  var mastheadInner = document.querySelector(".masthead-inner, .hero-content");
  if (mastheadInner) {
    var crumb = document.createElement("div");
    crumb.className = "r-crumb-bar";
    crumb.innerHTML =
      '<a class="r-crumb-link" href="' + esc(safeUrl(meta.home_url, "../../index.html")) + '">' +
        '<span class="r-crumb-arrow" aria-hidden="true">←</span>' +
        '<span class="r-crumb-logo">' + LOGO_SVG + "</span>" +
        '<span>' + esc(meta.site_short_name || "What Now") + "</span>" +
      "</a>";
    mastheadInner.insertBefore(crumb, mastheadInner.firstChild);
  }

  /* Build Bottom Sheet Backdrop + Container */
  var backdrop = document.createElement("div");
  backdrop.className = "r-backdrop";
  backdrop.hidden = true;
  document.body.appendChild(backdrop);

  var sheet = document.createElement("aside");
  sheet.className = "r-sheet";
  sheet.hidden = true;
  sheet.innerHTML =
    '<div class="r-sheet-handle"></div>' +
    '<div class="r-sheet-head"><h3 id="rSheetTitle"></h3><button type="button" class="r-sheet-close" id="rSheetClose" aria-label="关闭">&times;</button></div>' +
    '<div class="r-sheet-body" id="rSheetBody"></div>';
  document.body.appendChild(sheet);

  var sheetTitle = document.getElementById("rSheetTitle");
  var sheetBody = document.getElementById("rSheetBody");

  function openSheet(title, html) {
    sheetTitle.textContent = title;
    sheetBody.innerHTML = html;
    backdrop.hidden = false;
    sheet.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeSheet() {
    backdrop.hidden = true;
    sheet.hidden = true;
    document.body.style.overflow = "";
  }

  backdrop.addEventListener("click", closeSheet);
  document.getElementById("rSheetClose").addEventListener("click", closeSheet);

  /* TOC Sheet */
  function openTocSheet() {
    var chapters = Array.prototype.slice.call(document.querySelectorAll("section.chapter"));
    var currentId = "";
    var scrollPos = window.scrollY + 120;
    chapters.forEach(function (sec) {
      if ((sec.getBoundingClientRect().top + window.scrollY) <= scrollPos) currentId = sec.id;
    });
    var items = chapters.map(function (sec, idx) {
      var h2 = sec.querySelector("h2.chapter-title, h2");
      var text = h2 ? h2.textContent.trim() : ("章节 " + (idx + 1));
      var id = sec.id || ("sec_" + idx);
      if (!sec.id) sec.id = id;
      return '<li><a href="#' + esc(id) + '" class="' + (id === currentId ? "active" : "") + '" data-toc-jump="' + esc(id) + '">' + esc(text) + "</a></li>";
    }).join("");
    openSheet("文章章节目录", '<ul class="r-toc-list">' + items + "</ul>");
    sheetBody.querySelectorAll("[data-toc-jump]").forEach(function (a) {
      a.addEventListener("click", function (ev) {
        ev.preventDefault();
        var target = document.getElementById(a.getAttribute("data-toc-jump"));
        trackEvent("toc_jump", { id: articleId, section: a.textContent.trim(), device: "mobile" });
        closeSheet();
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  /* Typography & Theme Sheet */
  function openTypeSheet() {
    var curTheme = "light";
    var curScale = "1";
    try {
      curTheme = localStorage.getItem("insight_theme") || "light";
      curScale = localStorage.getItem("insight_font_scale") || "1";
    } catch (e) {}

    var inIframe = false;
    try { inIframe = window.self !== window.top; } catch (e) { inIframe = true; }
    var standaloneHtml = "";
    if (inIframe) {
      var directUrl = safeUrl(meta.canonical_url, window.location.href);
      standaloneHtml =
        '<div style="background:var(--navy-soft);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:14px;">' +
          '<div style="font-size:12.5px;font-weight:700;color:var(--navy);margin-bottom:4px;">当前在 Google Sites 嵌入视图中</div>' +
          '<a href="' + esc(directUrl) + '" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:36px;border-radius:8px;background:var(--navy);color:#fff;font-size:13px;font-weight:600;text-decoration:none;margin-top:4px;">在独立全屏窗口阅读 ↗</a>' +
        "</div>";
    }

    var trackOn = true;
    try {
      if (typeof window.__WHATNOW_IS_TRACKING_ENABLED__ === "function") {
        trackOn = window.__WHATNOW_IS_TRACKING_ENABLED__();
      } else {
        trackOn = localStorage.getItem("whatnow_notrack") !== "1";
      }
    } catch (e) {}

    var html =
      standaloneHtml +
      '<div class="r-setting-group">' +
        '<div class="r-setting-label">外观主题</div>' +
        '<div class="r-seg" id="rThemeSeg">' +
          '<button type="button" data-val="light">素纸浅色</button>' +
          '<button type="button" data-val="dark">墨色夜间</button>' +
          '<button type="button" data-val="system">跟随系统</button>' +
        "</div>" +
      "</div>" +
      '<div class="r-setting-group">' +
        '<div class="r-setting-label-row">' +
          '<div class="r-setting-label">全局阅读字号</div>' +
          '<span class="r-setting-scope">同步应用于主页与正文</span>' +
        "</div>" +
        '<div class="r-seg" id="rFontSeg">' +
          '<button type="button" data-val="0.94">偏小</button>' +
          '<button type="button" data-val="1">标准</button>' +
          '<button type="button" data-val="1.1">偏大</button>' +
          '<button type="button" data-val="1.22">超大</button>' +
        "</div>" +
        '<div class="r-font-preview" aria-live="polite">' +
          '<div class="r-fp-meta"><span>实时预览</span><span id="rFontScalePct">100%</span></div>' +
          '<p class="r-fp-body">天天大事看累了，挑几件拆开细看。主页卡片与文章正文将按此比例同步缩放。</p>' +
        "</div>" +
      "</div>" +
      '<div class="r-setting-group">' +
        '<div class="r-setting-label-row">' +
          '<div class="r-setting-label">阅读统计与隐私</div>' +
          '<span class="r-setting-scope">匿名统计阅读进度，可随时关闭</span>' +
        "</div>" +
        '<div class="r-seg" id="rTrackSeg">' +
          '<button type="button" data-track="on"' + (trackOn ? ' class="active"' : "") + ">开启匿名统计</button>" +
          '<button type="button" data-track="off"' + (!trackOn ? ' class="active"' : "") + ">关闭追踪</button>" +
        "</div>" +
      "</div>";

    openSheet("排版与护眼模式", html);
    applyTheme(curTheme);
    applyScale(curScale);

    document.querySelectorAll("#rThemeSeg button").forEach(function (b) {
      b.addEventListener("click", function () { applyTheme(b.getAttribute("data-val")); });
    });
    document.querySelectorAll("#rFontSeg button").forEach(function (b) {
      b.addEventListener("click", function () { applyScale(b.getAttribute("data-val")); });
    });
    document.querySelectorAll("#rTrackSeg button").forEach(function (b) {
      b.addEventListener("click", function () {
        var enable = b.getAttribute("data-track") === "on";
        if (typeof window.__WHATNOW_SET_TRACKING__ === "function") {
          window.__WHATNOW_SET_TRACKING__(enable);
        } else {
          try {
            if (enable) localStorage.removeItem("whatnow_notrack");
            else localStorage.setItem("whatnow_notrack", "1");
          } catch (e) {}
        }
        document.querySelectorAll("#rTrackSeg button").forEach(function (btn) {
          btn.classList.toggle("active", (btn.getAttribute("data-track") === "on") === enable);
        });
        showToast(enable ? "已开启匿名阅读统计（刷新后生效）" : "已关闭本设备的统计追踪");
      });
    });
  }

  /* Copy helper with reliable input fallback inside sandboxed iframes */
  function copyTextReliable(text, inputEl, onSuccess) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        if (onSuccess) onSuccess();
      }).catch(function () {
        fallbackCopy(text, inputEl, onSuccess);
      });
    } else {
      fallbackCopy(text, inputEl, onSuccess);
    }
  }

  function fallbackCopy(text, inputEl, onSuccess) {
    var target = inputEl;
    var temp = null;
    if (!target) {
      temp = document.createElement("textarea");
      temp.value = text;
      temp.style.position = "fixed";
      temp.style.opacity = "0";
      document.body.appendChild(temp);
      target = temp;
    }
    target.focus();
    target.select();
    if (target.setSelectionRange) {
      try { target.setSelectionRange(0, text.length); } catch (e) {}
    }
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {}
    if (temp) document.body.removeChild(temp);
    if (ok) {
      if (onSuccess) onSuccess();
    } else {
      showToast("已选中链接，请按 Ctrl+C / 长按复制");
    }
  }

  /* Long-image capture mode (?share_img=1): force clean light editorial layout & expand ALL interactive content */
  var isShareImgCapture = Boolean(window.location.search && window.location.search.indexOf("share_img=1") !== -1);
  if (isShareImgCapture) {
    document.documentElement.classList.add("r-share-capture");
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.style.setProperty("--reader-scale", "1");

    /* 1. Expand all myth-busting accordions */
    document.querySelectorAll(".myth-item").forEach(function (item) {
      item.classList.add("is-open");
      var trig = item.querySelector(".myth-trigger");
      if (trig) trig.setAttribute("aria-expanded", "true");
    });

    /* 2. Feature reports: expand ALL relationship / stakeholder explorer cards */
    (function expandExplorerCardsForShare() {
      var detailEl = document.querySelector(".detail-panel, .detail-pane");
      var cardsWrap = document.querySelector("#edgeCards, #relCards, #rel-cards, .edge-cards, .rel-cards");
      if (!detailEl || !cardsWrap) return;

      var getCardItems = function () {
        return Array.prototype.slice.call(cardsWrap.children || []).filter(function (el) {
          return el.nodeType === 1;
        });
      };

      var count = getCardItems().length;
      if (count <= 1) return;

      var expandedList = document.createElement("div");
      expandedList.className = "r-share-expanded-list";

      for (var ci = 0; ci < count; ci++) {
        var curItems = getCardItems();
        if (!curItems[ci]) break;
        try { curItems[ci].click(); } catch (e) {}

        var clone = detailEl.cloneNode(true);
        clone.removeAttribute("id");
        clone.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
        clone.querySelectorAll(".dp-pager, .detail-pager, .pager, .pager-btn").forEach(function (n) { n.remove(); });
        clone.classList.add("r-share-exp-card");

        /* Add a crisp 01 / N index pill if no counter remains */
        if (!clone.querySelector(".dp-counter, .r-exp-counter")) {
          var head = clone.querySelector(".dp-head, .detail-top");
          if (head) {
            var counterEl = document.createElement("span");
            counterEl.className = "r-exp-counter";
            counterEl.textContent = (ci + 1) + " / " + count;
            head.appendChild(counterEl);
          }
        }
        expandedList.appendChild(clone);
      }

      if (expandedList.children.length > 0) {
        /* Reset interactive graph highlight back to item 0 after cloning all cards */
        var resetItems = getCardItems();
        if (resetItems[0]) {
          try { resetItems[0].click(); } catch (e) {}
        }
        var anchor = detailEl.parentNode;
        if (anchor) {
          anchor.insertBefore(expandedList, detailEl.nextSibling);
        }
        detailEl.classList.add("r-share-hide");
        cardsWrap.classList.add("r-share-hide");
        document.querySelectorAll(".rel-cards-heading").forEach(function (el) {
          el.classList.add("r-share-hide");
        });
      }
    })();

    /* 3. Weekly reports (Option A): expand ALL events (5 or 7) + BOTH key evidences per event */
    (function expandWeeklyForShare() {
      var switcher = document.getElementById("wkSwitcher");
      var board = document.getElementById("wkBoard");
      if (!switcher || !board) return;

      var evCount = switcher.querySelectorAll("[data-ev-select]").length;
      if (evCount === 0) return;

      var wkList = document.createElement("div");
      wkList.className = "r-share-wk-list";

      for (var ei = 0; ei < evCount; ei++) {
        var tabBtn = switcher.querySelector('[data-ev-select="' + ei + '"]');
        if (!tabBtn) continue;
        try { tabBtn.click(); } catch (e) {}

        var stage = board.querySelector(".wk-stage");
        if (!stage) continue;

        /* Collect all sub-evidence cards by clicking each [data-sub-ev] tab */
        var subCount = board.querySelectorAll("[data-sub-ev]").length;
        var evClones = [];
        for (var si = 0; si < subCount; si++) {
          var subBtn = board.querySelector('[data-sub-ev="' + si + '"]');
          if (!subBtn) continue;
          try { subBtn.click(); } catch (e) {}
          var evCard = board.querySelector(".wk-ev-card");
          if (evCard) {
            var evClone = evCard.cloneNode(true);
            evClone.removeAttribute("id");
            evClones.push(evClone);
          }
        }

        var stageClone = board.querySelector(".wk-stage");
        if (!stageClone) continue;
        stageClone = stageClone.cloneNode(true);
        stageClone.removeAttribute("id");
        stageClone.querySelectorAll("[id]").forEach(function (n) { n.removeAttribute("id"); });
        stageClone.querySelectorAll(".wk-stage-foot, .wk-pager").forEach(function (n) { n.remove(); });

        /* Clean interactive hint text "关键证据（点击切换）" -> "关键证据" */
        stageClone.querySelectorAll(".wk-flow-label span").forEach(function (sp) {
          if (sp.textContent && sp.textContent.indexOf("点击切换") !== -1) {
            sp.textContent = sp.textContent.replace(/[（(][^）)]*点击[^）)]*[）)]/g, "").trim() || "关键证据";
          }
        });

        /* Replace single evidence tab+card with stacked dual evidence cards */
        if (evClones.length > 0) {
          var tabsEl = stageClone.querySelector(".wk-ev-tabs");
          var singleCardEl = stageClone.querySelector(".wk-ev-card");
          var stack = document.createElement("div");
          stack.className = "r-share-wk-ev-stack";
          evClones.forEach(function (c) { stack.appendChild(c); });
          if (singleCardEl && singleCardEl.parentNode) {
            singleCardEl.parentNode.replaceChild(stack, singleCardEl);
          }
          if (tabsEl) tabsEl.remove();
        }

        stageClone.classList.add("r-share-wk-stage");
        wkList.appendChild(stageClone);
      }

      if (wkList.children.length > 0) {
        board.innerHTML = "";
        board.appendChild(wkList);
        var briefSub = document.querySelector("#brief .chapter-sub");
        if (briefSub) briefSub.classList.add("r-share-hide");
      }
    })();

    /* 4. Strip web-only click/tap interaction hints so static long-images read cleanly */
    (function cleanInteractiveHintsForShare() {
      document.querySelectorAll(".ch2-subhead .sub-hint, .sub-hint").forEach(function (el) {
        el.classList.add("r-share-hide");
      });
      document.querySelectorAll("main p, .chapter-sub, .viz-sub, .chart-sub").forEach(function (el) {
        if (el.children && el.children.length > 0) return;
        var txt = (el.textContent || "").trim();
        if (!txt) return;
        if (/^(?:点击任意|点选下方|下滑阅读)/.test(txt)) {
          el.classList.add("r-share-hide");
          return;
        }
        if (/点击(?:图中|下方)[^。！？\n]*(?:查看|展开|细看|切换)/.test(txt)) {
          el.textContent = txt
            .replace(/点击(?:图中|下方)[^，。！？\n]*[，、]\s*(?:逐组)?(?:查看|展开细看|细看|了解)/g, "以下逐组拆解")
            .replace(/点击(?:图中|下方)[^。！？\n]*[。！？]?$/g, "")
            .trim();
        }
      });
    })();
  }

  function isInIframe() {
    try {
      return window.self !== window.top;
    } catch (e) {
      return true;
    }
  }

  /* Detect mobile / in-app WebView environment for long-image sharing */
  function getShareEnv() {
    var ua = navigator.userAgent || "";
    var isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(ua);
    var isMobile = isIOS || isAndroid || /Mobile/i.test(ua);
    var isWeChat = /MicroMessenger/i.test(ua);
    var isInAppWebView = /MicroMessenger|QQ\/|TIM\/|Weibo|DingTalk|Lark|Feishu|AliApp|xhsdiscover|XiaoHongShu|BytedanceWebview|Douyin|Toutiao|baiduboxapp|Quark|UCBrowser|Instagram|FBAN|FBAV|Line\//i.test(ua);
    return {
      isIOS: isIOS,
      isAndroid: isAndroid,
      isMobile: isMobile,
      isWeChat: isWeChat,
      isInAppWebView: isInAppWebView,
      inIframe: isInIframe()
    };
  }

  /* Resolve share image URLs robustly across .html, Cloudflare Pages extensionless URLs, and trailing slashes */
  function getSitePaths() {
    var locPath = window.location.pathname || "";
    var m = locPath.match(/^(.*\/)reports\/([^\/]+)(?:\/|$)/);
    if (m) {
      return {
        siteRoot: m[1],
        weekDir: m[1] + "reports/" + m[2] + "/"
      };
    }
    if (articleWeek && window.location.protocol !== "file:") {
      return {
        siteRoot: "/",
        weekDir: "/reports/" + articleWeek + "/"
      };
    }
    return null;
  }

  function resolveShareImgUrl(raw) {
    var clean = safeUrl(raw, "");
    if (!clean) return "";
    if (/^https?:\/\//i.test(clean) || window.location.protocol === "file:") {
      return clean;
    }
    var paths = getSitePaths();
    if (!paths) return clean;
    var stripped = clean.replace(/^\.\//, "");
    if (/^reports\//i.test(stripped)) {
      return paths.siteRoot + stripped;
    }
    if (/^assets\//i.test(stripped)) {
      return paths.weekDir + stripped;
    }
    return clean;
  }

  function toAbsoluteUrl(u) {
    try {
      return new URL(u, window.location.href).href;
    } catch (e) {
      return u;
    }
  }

  /* Pre-rendered multi-long-image export helpers */
  var shareImages = Array.isArray(meta.share_images)
    ? meta.share_images.map(resolveShareImgUrl).filter(Boolean)
    : [];
  var cachedImageBlobs = null;
  var cachedImageFiles = null;
  var imageFetchPromise = null;
  var catalogRecoverPromise = null;
  var prefetchListeners = [];

  function notifyPrefetchProgress(done, total) {
    for (var i = 0; i < prefetchListeners.length; i++) {
      try { prefetchListeners[i](done, total); } catch (e) {}
    }
  }

  /* Hot-recover share_images from catalog.json if page HTML came from a stale offline/CDN cache */
  function recoverShareImagesFromCatalog() {
    if (isShareImgCapture || shareImages.length > 0) return Promise.resolve(shareImages);
    if (catalogRecoverPromise) return catalogRecoverPromise;
    var paths = getSitePaths();
    var catUrl = (paths ? (paths.siteRoot + "data/catalog.json") : "../../data/catalog.json") + "?t=" + Date.now();
    catalogRecoverPromise = fetch(catUrl, { cache: "no-store", credentials: "same-origin" })
      .then(function (r) {
        if (!r || !r.ok) throw new Error("Catalog HTTP " + (r ? r.status : "err"));
        return r.json();
      })
      .then(function (cat) {
        var list = (cat && Array.isArray(cat.articles)) ? cat.articles : [];
        var hit = null;
        for (var i = 0; i < list.length; i++) {
          var a = list[i];
          if (meta.id && a.id === meta.id) {
            hit = a;
            break;
          }
          if (articleWeek && a.week === articleWeek && a.kind === articleKind && articleTitle && a.title === articleTitle) {
            hit = a;
            break;
          }
        }
        if (hit && Array.isArray(hit.share_images) && hit.share_images.length > 0) {
          shareImages = hit.share_images.map(resolveShareImgUrl).filter(Boolean);
          if (!sheet.hidden && document.getElementById("rReloadForImgBtn")) {
            openShareSheet();
          }
        }
        return shareImages;
      })
      .catch(function () {
        catalogRecoverPromise = null;
        return shareImages;
      });
    return catalogRecoverPromise;
  }

  if (!isShareImgCapture && shareImages.length === 0 && window.location.protocol !== "file:") {
    recoverShareImagesFromCatalog();
  }

  function cleanTitleBase() {
    var clean = String(articleTitle || "WhatNow_Report")
      .replace(/[\\/:*?"<>|\r\n]+/g, "_")
      .trim()
      .slice(0, 68);
    return clean || "WhatNow_Report";
  }

  function buildShareImgFilename(idx, total) {
    var base = cleanTitleBase();
    if (total <= 1) return base + ".jpg";
    var pad = idx + 1 < 10 ? "0" + (idx + 1) : String(idx + 1);
    return base + "_" + pad + "of" + total + ".jpg";
  }

  function buildShareZipFilename(total) {
    return cleanTitleBase() + "_阅读长图_" + total + "张.zip";
  }

  function prefetchShareImages(onProgress) {
    if (!shareImages.length) return Promise.resolve(null);
    if (cachedImageFiles && cachedImageBlobs && cachedImageFiles.length === shareImages.length) {
      if (onProgress) onProgress(shareImages.length, shareImages.length);
      return Promise.resolve(cachedImageFiles);
    }
    if (onProgress) prefetchListeners.push(onProgress);
    if (imageFetchPromise) return imageFetchPromise;

    var total = shareImages.length;
    var doneCount = 0;
    var blobs = new Array(total);
    var files = new Array(total);
    notifyPrefetchProgress(0, total);

    imageFetchPromise = Promise.all(
      shareImages.map(function (url, idx) {
        return fetch(url, { credentials: "same-origin" })
          .then(function (res) {
            if (!res || !res.ok) throw new Error("Image HTTP " + (res ? res.status : "err"));
            return res.blob();
          })
          .then(function (blob) {
            if (!blob || blob.size === 0) throw new Error("Empty image");
            var jpegBlob = blob.type === "image/jpeg" ? blob : new Blob([blob], { type: "image/jpeg" });
            blobs[idx] = jpegBlob;
            var fname = buildShareImgFilename(idx, total);
            try {
              files[idx] = new File([jpegBlob], fname, { type: "image/jpeg", lastModified: Date.now() });
            } catch (e) {
              jpegBlob.name = fname;
              files[idx] = jpegBlob;
            }
            doneCount++;
            notifyPrefetchProgress(doneCount, total);
          });
      })
    ).then(function () {
      cachedImageBlobs = blobs;
      cachedImageFiles = files;
      prefetchListeners = [];
      return files;
    }).catch(function () {
      imageFetchPromise = null;
      prefetchListeners = [];
      return null;
    });
    return imageFetchPromise;
  }

  /* Zero-dependency Stored ZIP builder (method 0, UTF-8 filenames, zero JPEG recompression) */
  var crcTable = null;
  function getCrc32Table() {
    if (crcTable) return crcTable;
    crcTable = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) {
        c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      }
      crcTable[n] = c >>> 0;
    }
    return crcTable;
  }

  function computeCrc32(u8) {
    var table = getCrc32Table();
    var crc = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) {
      crc = table[(crc ^ u8[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
  }

  function encodeUtf8Bytes(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    var utf8 = unescape(encodeURIComponent(str));
    var arr = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) arr[i] = utf8.charCodeAt(i);
    return arr;
  }

  function buildStoredZipBlob(blobs, total) {
    return Promise.all(
      blobs.map(function (b) {
        if (b.arrayBuffer) return b.arrayBuffer();
        return new Response(b).arrayBuffer();
      })
    ).then(function (buffers) {
      var localParts = [];
      var centralParts = [];
      var offset = 0;
      var now = new Date();
      var dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
      var dosDate = (((Math.max(1980, now.getFullYear()) - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;

      for (var i = 0; i < buffers.length; i++) {
        var data = new Uint8Array(buffers[i]);
        var nameBytes = encodeUtf8Bytes(buildShareImgFilename(i, total));
        var crc = computeCrc32(data);
        var size = data.length;

        var lh = new Uint8Array(30 + nameBytes.length);
        var lv = new DataView(lh.buffer);
        lv.setUint32(0, 0x04034b50, true);
        lv.setUint16(4, 20, true);
        lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
        lv.setUint16(8, 0, true);      // Store (no recompression)
        lv.setUint16(10, dosTime, true);
        lv.setUint16(12, dosDate, true);
        lv.setUint32(14, crc, true);
        lv.setUint32(18, size, true);
        lv.setUint32(22, size, true);
        lv.setUint16(26, nameBytes.length, true);
        lv.setUint16(28, 0, true);
        lh.set(nameBytes, 30);

        localParts.push(lh, data);

        var ch = new Uint8Array(46 + nameBytes.length);
        var cv = new DataView(ch.buffer);
        cv.setUint32(0, 0x02014b50, true);
        cv.setUint16(4, 20, true);
        cv.setUint16(6, 20, true);
        cv.setUint16(8, 0x0800, true);
        cv.setUint16(10, 0, true);
        cv.setUint16(12, dosTime, true);
        cv.setUint16(14, dosDate, true);
        cv.setUint32(16, crc, true);
        cv.setUint32(20, size, true);
        cv.setUint32(24, size, true);
        cv.setUint16(28, nameBytes.length, true);
        cv.setUint16(30, 0, true);
        cv.setUint16(32, 0, true);
        cv.setUint16(34, 0, true);
        cv.setUint16(36, 0, true);
        cv.setUint32(38, 0, true);
        cv.setUint32(42, offset, true);
        ch.set(nameBytes, 46);

        centralParts.push(ch);
        offset += lh.length + size;
      }

      var centralSize = 0;
      for (var c = 0; c < centralParts.length; c++) centralSize += centralParts[c].length;

      var eocd = new Uint8Array(22);
      var ev = new DataView(eocd.buffer);
      ev.setUint32(0, 0x06054b50, true);
      ev.setUint16(4, 0, true);
      ev.setUint16(6, 0, true);
      ev.setUint16(8, buffers.length, true);
      ev.setUint16(10, buffers.length, true);
      ev.setUint32(12, centralSize, true);
      ev.setUint32(16, offset, true);
      ev.setUint16(20, 0, true);

      return new Blob(localParts.concat(centralParts, [eocd]), { type: "application/zip" });
    });
  }

  function triggerBrowserDownload(href, filename) {
    var a = document.createElement("a");
    a.href = href;
    a.download = filename;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 200);
  }

  function downloadBlobWithFallback(blob, fallbackUrl, filename) {
    if (blob && typeof URL !== "undefined" && URL.createObjectURL) {
      var objUrl = URL.createObjectURL(blob);
      triggerBrowserDownload(objUrl, filename);
      setTimeout(function () {
        try { URL.revokeObjectURL(objUrl); } catch (e) {}
      }, 15000);
      return;
    }
    if (fallbackUrl) {
      triggerBrowserDownload(fallbackUrl, filename);
    }
  }

  function tryWeChatImagePreview(startIdx) {
    if (typeof window.WeixinJSBridge === "object" && window.WeixinJSBridge && typeof window.WeixinJSBridge.invoke === "function") {
      var absUrls = shareImages.map(toAbsoluteUrl);
      var cur = absUrls[startIdx] || absUrls[0];
      if (cur && absUrls.length) {
        try {
          window.WeixinJSBridge.invoke("imagePreview", {
            current: cur,
            urls: absUrls
          });
          return true;
        } catch (e) {}
      }
    }
    return false;
  }

  function canShareFiles(files) {
    if (isInIframe()) return false;
    if (!files || !files.length || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") {
      return false;
    }
    try {
      return navigator.canShare({ files: files });
    } catch (e) {
      return false;
    }
  }

  function triggerZipDownload(btnEl) {
    if (!shareImages.length) return;
    var total = shareImages.length;
    if (total === 1) {
      triggerSaveSingleImage(0, btnEl);
      return;
    }
    if (isInIframe()) {
      var standaloneUrl = safeUrl(meta.canonical_url, window.location.href);
      window.open(standaloneUrl, "_blank", "noopener");
      showToast("当前嵌入视图受沙箱下载限制，已在新窗口打开本文", 3600);
      return;
    }
    var origText = btnEl ? btnEl.textContent : "";
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.classList.remove("is-ready");
      btnEl.textContent = "正在打包 (0/" + total + ")…";
    }
    prefetchShareImages(function (done, count) {
      if (btnEl && btnEl.disabled) {
        btnEl.textContent = done < count
          ? ("正在准备 (" + done + "/" + count + ")…")
          : "正在生成 ZIP…";
      }
    }).then(function () {
      if (!cachedImageBlobs || cachedImageBlobs.length !== total) {
        throw new Error("图片加载未完成");
      }
      return buildStoredZipBlob(cachedImageBlobs, total);
    }).then(function (zipBlob) {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = origText;
      }
      downloadBlobWithFallback(zipBlob, "", buildShareZipFilename(total));
      showToast("已打包下载全部 " + total + " 张高清长图（ZIP）", 3200);
    }).catch(function () {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = origText;
      }
      showToast("打包失败，请检查网络或点击单张下载", 3200);
    });
  }

  function downloadAllImagesSequentially() {
    var total = shareImages.length;
    shareImages.forEach(function (url, idx) {
      setTimeout(function () {
        var blob = cachedImageBlobs && cachedImageBlobs[idx];
        downloadBlobWithFallback(blob, url, buildShareImgFilename(idx, total));
      }, idx * 280);
    });
    showToast(total > 1 ? ("正在依次下载 " + total + " 张长图（若浏览器拦截多文件，请用 ZIP 打包下载）") : "正在下载长图…", 3600);
  }

  function triggerSaveAllImages(btnEl) {
    if (!shareImages.length) return;
    var env = getShareEnv();
    var total = shareImages.length;

    if (!env.isMobile) {
      if (total > 1) {
        triggerZipDownload(btnEl);
      } else {
        triggerSaveSingleImage(0, btnEl);
      }
      return;
    }

    if (env.inIframe) {
      if (imgModal.hidden) openLongImageModal(0);
      showToast("嵌入视图内请直接长按图片保存，或前往独立窗口分享", 3600);
      return;
    }

    if (env.isWeChat) {
      if (tryWeChatImagePreview(0)) return;
      if (imgModal.hidden) openLongImageModal(0);
      showToast("微信内请直接长按任意长图保存到手机相册", 3600);
      return;
    }

    if (env.isInAppWebView) {
      if (imgModal.hidden) openLongImageModal(0);
      showToast("应用内浏览请直接长按下方任意长图保存到相册", 3600);
      return;
    }

    /* Fast synchronous path: preserves browser transient user activation!
       Pass ONLY { files } (omitting title fixes iOS Safari 'Save N Images' & WeChat multi-image share). */
    if (cachedImageFiles && cachedImageFiles.length === total && canShareFiles(cachedImageFiles)) {
      if (btnEl) btnEl.classList.remove("is-ready");
      navigator.share({ files: cachedImageFiles }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        /* Fallback if multi-file share rejected by OS target: try single or open modal */
        if (imgModal.hidden) openLongImageModal(0);
        showToast("当前系统面板不支持一次转发 " + total + " 张，可点单张「保存此张」或长按图片保存", 4000);
      });
      return;
    }

    var origText = btnEl ? (btnEl.getAttribute("data-orig-label") || btnEl.textContent) : "";
    if (btnEl) {
      btnEl.setAttribute("data-orig-label", origText);
      btnEl.disabled = true;
      btnEl.textContent = "正在准备 (0/" + total + ")…";
    }
    prefetchShareImages(function (done, count) {
      if (btnEl && btnEl.disabled) {
        btnEl.textContent = "正在准备 (" + done + "/" + count + ")…";
      }
    }).then(function (files) {
      if (!files || !files.length) {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.textContent = origText;
        }
        showToast("长图加载失败，请检查网络连接后重试", 3400);
        return;
      }
      if (canShareFiles(files)) {
        navigator.share({ files: files }).then(function () {
          if (btnEl) {
            btnEl.disabled = false;
            btnEl.classList.remove("is-ready");
            btnEl.textContent = origText;
          }
        }).catch(function (err) {
          if (btnEl) btnEl.disabled = false;
          if (err && err.name === "AbortError") {
            if (btnEl) btnEl.textContent = origText;
            return;
          }
          if (err && err.name === "NotAllowedError") {
            if (btnEl) {
              btnEl.classList.add("is-ready");
              btnEl.textContent = "✓ 已就绪，点此立即分享";
            }
            showToast("全部长图已准备就绪，请再点一次绿色按钮即可分享", 4200);
            return;
          }
          if (btnEl) btnEl.textContent = origText;
          if (imgModal.hidden) openLongImageModal(0);
          showToast("可直接点单张「保存此张」或长按图片保存到相册", 3800);
        });
      } else {
        if (btnEl) {
          btnEl.disabled = false;
          btnEl.textContent = origText;
        }
        if (imgModal.hidden) openLongImageModal(0);
        showToast("当前浏览器不支持批量调用系统分享，请长按图片或逐张保存", 3800);
      }
    });
  }

  function triggerSaveSingleImage(idx, btnEl) {
    if (idx < 0 || idx >= shareImages.length) return;
    var env = getShareEnv();
    var url = shareImages[idx];
    var total = shareImages.length;
    var fname = buildShareImgFilename(idx, total);

    if (!env.isMobile) {
      if (env.inIframe) {
        window.open(toAbsoluteUrl(url), "_blank", "noopener");
        showToast("已在新标签页打开高清原图，右键另存为即可", 3400);
        return;
      }
      var cachedBlob = cachedImageBlobs && cachedImageBlobs[idx];
      if (cachedBlob) {
        downloadBlobWithFallback(cachedBlob, url, fname);
        showToast("已下载第 " + (idx + 1) + " 张长图");
        return;
      }
      fetch(url, { credentials: "same-origin" })
        .then(function (r) { return r && r.ok ? r.blob() : null; })
        .then(function (b) { downloadBlobWithFallback(b, url, fname); })
        .catch(function () { triggerBrowserDownload(url, fname); });
      showToast("正在下载第 " + (idx + 1) + " 张长图…");
      return;
    }

    if (env.isWeChat) {
      if (tryWeChatImagePreview(idx)) return;
      showToast("请直接长按下方图片保存到手机相册", 3200);
      return;
    }

    if (env.isInAppWebView || env.inIframe) {
      showToast("请直接长按下方图片保存到手机相册", 3200);
      return;
    }

    if (cachedImageFiles && cachedImageFiles[idx] && canShareFiles([cachedImageFiles[idx]])) {
      if (btnEl) btnEl.classList.remove("is-ready");
      navigator.share({ files: [cachedImageFiles[idx]] }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        downloadBlobWithFallback(cachedImageBlobs && cachedImageBlobs[idx], url, fname);
      });
      return;
    }

    var origText = btnEl ? (btnEl.getAttribute("data-orig-label") || btnEl.textContent) : "";
    if (btnEl) {
      btnEl.setAttribute("data-orig-label", origText);
      btnEl.disabled = true;
      btnEl.textContent = "准备中…";
    }
    prefetchShareImages().then(function (files) {
      if (btnEl) btnEl.disabled = false;
      var f = files && files[idx];
      var b = cachedImageBlobs && cachedImageBlobs[idx];
      if (f && canShareFiles([f])) {
        navigator.share({ files: [f] }).then(function () {
          if (btnEl) {
            btnEl.classList.remove("is-ready");
            btnEl.textContent = origText;
          }
        }).catch(function (err) {
          if (err && err.name === "AbortError") {
            if (btnEl) btnEl.textContent = origText;
            return;
          }
          if (err && err.name === "NotAllowedError") {
            if (btnEl) {
              btnEl.classList.add("is-ready");
              btnEl.textContent = "✓ 点此保存";
            }
            showToast("图片已就绪，请再点一次「✓ 点此保存」或直接长按图片", 3800);
            return;
          }
          if (btnEl) btnEl.textContent = origText;
          downloadBlobWithFallback(b, url, fname);
        });
      } else {
        if (btnEl) btnEl.textContent = origText;
        downloadBlobWithFallback(b, url, fname);
      }
    });
  }

  /* Fullscreen Long-Image Preview & Export Modal */
  var imgModal = document.createElement("div");
  imgModal.className = "r-img-modal";
  imgModal.hidden = true;
  imgModal.innerHTML =
    '<div class="r-im-bar">' +
      '<div class="r-im-title" id="rImTitle">长图预览</div>' +
      '<button type="button" class="r-im-close" id="rImClose" aria-label="关闭">&times;</button>' +
    '</div>' +
    '<div class="r-im-list" id="rImList"></div>' +
    '<div class="r-im-foot">' +
      '<div class="r-im-foot-actions">' +
        '<button type="button" class="r-share-btn primary" id="rImSaveAllBtn"></button>' +
        '<button type="button" class="r-share-btn" id="rImSeqBtn" hidden></button>' +
      '</div>' +
      '<div class="r-im-tip" id="rImTip"></div>' +
    '</div>';
  document.body.appendChild(imgModal);

  var imTitle = document.getElementById("rImTitle");
  var imList = document.getElementById("rImList");
  var imSaveAllBtn = document.getElementById("rImSaveAllBtn");
  var imSeqBtn = document.getElementById("rImSeqBtn");
  var imTip = document.getElementById("rImTip");

  function closeLongImageModal() {
    imgModal.hidden = true;
    document.body.style.overflow = "";
  }

  document.getElementById("rImClose").addEventListener("click", closeLongImageModal);

  function openLongImageModal(focusIdx) {
    if (!shareImages.length) {
      showToast("正在同步最新长图列表，请稍候重试…");
      recoverShareImagesFromCatalog().then(function (imgs) {
        if (imgs && imgs.length) openLongImageModal(focusIdx);
      });
      return;
    }
    closeSheet();
    prefetchShareImages();
    var total = shareImages.length;
    var env = getShareEnv();
    imTitle.textContent = total > 1 ? ("阅读长图预览 · 共 " + total + " 张") : "阅读长图预览";

    imSaveAllBtn.classList.remove("is-ready");
    imSaveAllBtn.disabled = false;
    imSeqBtn.hidden = true;

    if (env.isWeChat) {
      imSaveAllBtn.hidden = false;
      imSaveAllBtn.textContent = "微信全屏看图（左右滑动保存）";
      imTip.textContent = "提示：直接长按上方任意长图即可保存到手机相册或发给朋友";
    } else if (env.isMobile && (env.isInAppWebView || env.inIframe)) {
      imSaveAllBtn.hidden = true;
      imTip.textContent = "提示：请直接长按任意长图保存到手机相册";
    } else if (env.isMobile) {
      imSaveAllBtn.hidden = false;
      imSaveAllBtn.textContent = total > 1 ? ("系统分享 / 保存全部 " + total + " 张") : "分享 / 保存长图";
      imTip.textContent = "提示：可直接长按任意图片保存到相册，或点上方按钮调用系统分享";
    } else {
      imSaveAllBtn.hidden = false;
      imSaveAllBtn.textContent = total > 1 ? ("打包下载 ZIP（共 " + total + " 张）") : "下载高清长图";
      if (total > 1 && !env.inIframe) {
        imSeqBtn.hidden = false;
        imSeqBtn.textContent = "逐张下载 JPG";
      }
      imTip.textContent = env.inIframe
        ? "提示：点击单张右上角可在新标签页打开高清原图另存为"
        : "提示：推荐一键打包下载 ZIP（不被浏览器拦截），或点单张右上角单独保存 JPG";
    }
    imSaveAllBtn.setAttribute("data-orig-label", imSaveAllBtn.textContent);

    var showOneBtn = !env.isMobile || (!env.isInAppWebView && !env.inIframe) || env.isWeChat;
    imList.innerHTML = shareImages.map(function (url, idx) {
      var label = total > 1 ? ("第 " + (idx + 1) + " / " + total + " 张") : "完整阅读长图";
      var btnHtml = "";
      if (showOneBtn) {
        var btnLabel = env.isWeChat
          ? "全屏看图"
          : (env.isMobile ? "保存此张" : (env.inIframe ? "打开原图 ↗" : "下载此张"));
        btnHtml = '<button type="button" class="r-im-one-btn" data-save-one="' + idx + '">' + esc(btnLabel) + '</button>';
      } else {
        btnHtml = '<span class="r-im-badge">长按图片保存</span>';
      }
      return (
        '<div class="r-im-card" data-im-idx="' + idx + '">' +
          '<div class="r-im-card-head">' +
            '<span class="r-im-badge">' + esc(label) + '</span>' +
            btnHtml +
          '</div>' +
          '<img class="r-im-img" data-im-tap="' + idx + '" src="' + esc(url) + '" alt="' + esc(articleTitle + " " + label) + '" loading="eager" />' +
        '</div>'
      );
    }).join("");

    imList.querySelectorAll("[data-save-one]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = parseInt(btn.getAttribute("data-save-one"), 10);
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "save_long_image_one", index: i + 1 });
        triggerSaveSingleImage(i, btn);
      });
    });

    if (env.isWeChat) {
      imList.querySelectorAll("[data-im-tap]").forEach(function (imgEl) {
        imgEl.addEventListener("click", function () {
          var i = parseInt(imgEl.getAttribute("data-im-tap"), 10);
          tryWeChatImagePreview(isNaN(i) ? 0 : i);
        });
      });
    }

    imgModal.hidden = false;
    document.body.style.overflow = "hidden";

    if (typeof focusIdx === "number" && focusIdx > 0) {
      var targetCard = imList.querySelector('[data-im-idx="' + focusIdx + '"]');
      if (targetCard) {
        setTimeout(function () {
          targetCard.scrollIntoView({ behavior: "instant", block: "start" });
        }, 30);
      }
    } else {
      imList.scrollTop = 0;
    }
  }

  imSaveAllBtn.addEventListener("click", function () {
    trackEvent("share_action", { id: articleId, title: articleTitle, action: "save_long_image_all", count: shareImages.length });
    triggerSaveAllImages(imSaveAllBtn);
  });

  imSeqBtn.addEventListener("click", function () {
    trackEvent("share_action", { id: articleId, title: articleTitle, action: "save_long_image_seq", count: shareImages.length });
    downloadAllImagesSequentially();
  });

  /* Interactive Share & Long-Image Export Sheet */
  function openShareSheet() {
    var url = safeUrl(meta.canonical_url, window.location.href);
    var title = meta.title || document.title;
    var env = getShareEnv();
    var canNativeShare = typeof navigator.share === "function" && !env.inIframe;

    var imgCardHtml = "";
    if (shareImages.length > 0) {
      prefetchShareImages();
      var count = shareImages.length;
      var imgDesc = count > 1
        ? ("已按章节与段落智能切分为 " + count + " 张手机阅读长图（保留封面、图表与完整排版），不截断文字与图表，适配微信与手机端分享。")
        : "已生成手机阅读长图（保留封面、图表与完整排版），适配微信与手机端分享。";

      var stripHtml =
        '<div class="r-img-strip">' +
          shareImages.map(function (imgUrl, idx) {
            return (
              '<button type="button" class="r-img-thumb" data-open-im="' + idx + '" aria-label="预览第 ' + (idx + 1) + ' 张长图">' +
                '<img src="' + esc(imgUrl) + '" alt="第 ' + (idx + 1) + ' 张" loading="lazy" />' +
                '<span>' + (count > 1 ? ("第 " + (idx + 1) + " 张") : "长图") + '</span>' +
              '</button>'
            );
          }).join("") +
        '</div>';

      var showSecondarySaveAll = !(env.isMobile && (env.isInAppWebView || env.inIframe));
      var quickAllLabel = env.isMobile
        ? (count > 1 ? ("分享全部 " + count + " 张") : "保存长图")
        : (count > 1 ? ("打包下载 ZIP（" + count + " 张）") : "下载长图");

      imgCardHtml =
        '<div class="r-share-card">' +
          '<div class="r-share-head">' +
            '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>' +
            '<span>导出阅读长图' + (count > 1 ? ('（' + count + ' 张）') : '') + '</span>' +
          '</div>' +
          '<p class="r-share-desc">' + esc(imgDesc) + '</p>' +
          stripHtml +
          '<div class="r-share-actions">' +
            '<button type="button" class="r-share-btn primary" id="rPreviewImgBtn">' + (env.isMobile && (env.isInAppWebView || env.inIframe) ? "打开长图（长按保存）" : "预览并保存长图") + '</button>' +
            (showSecondarySaveAll ? ('<button type="button" class="r-share-btn" id="rSaveAllImgBtn">' + esc(quickAllLabel) + '</button>') : '') +
          '</div>' +
        '</div>';
    } else {
      recoverShareImagesFromCatalog();
      imgCardHtml =
        '<div class="r-share-card">' +
          '<div class="r-share-head">' +
            '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>' +
            '<span>导出阅读长图</span>' +
          '</div>' +
          '<p class="r-share-desc">正在从最新目录加载本文阅读长图；若当前处于旧版离线缓存，点击下方按钮即可强制刷新缓存。</p>' +
          '<div class="r-share-actions">' +
            '<button type="button" class="r-share-btn primary" id="rReloadForImgBtn">刷新加载长图</button>' +
          '</div>' +
        '</div>';
    }

    var html =
      '<div class="r-share-card">' +
        '<div class="r-share-head">' +
          '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>' +
          '<span>分享文章链接</span>' +
        '</div>' +
        '<p class="r-share-desc">复制本文直达网址，可发给朋友或在任意设备直接打开阅读。</p>' +
        '<div class="r-share-url-row">' +
          '<input type="text" class="r-share-input" id="rShareUrlInput" readonly value="' + esc(url) + '" aria-label="文章直达链接" />' +
        '</div>' +
        '<div class="r-share-actions">' +
          '<button type="button" class="r-share-btn primary" id="rCopyLinkBtn">复制链接</button>' +
          (canNativeShare ? '<button type="button" class="r-share-btn" id="rNativeShareBtn">系统分享…</button>' : '') +
        '</div>' +
      '</div>' +
      imgCardHtml;

    openSheet("分享与导出", html);

    var urlInput = document.getElementById("rShareUrlInput");
    var copyBtn = document.getElementById("rCopyLinkBtn");
    var nativeBtn = document.getElementById("rNativeShareBtn");
    var previewImgBtn = document.getElementById("rPreviewImgBtn");
    var saveAllImgBtn = document.getElementById("rSaveAllImgBtn");
    var reloadForImgBtn = document.getElementById("rReloadForImgBtn");

    if (urlInput) {
      urlInput.addEventListener("click", function () { urlInput.select(); });
    }
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "copy_link" });
        copyTextReliable(url, urlInput, function () {
          copyBtn.classList.add("copied");
          copyBtn.textContent = "✓ 已复制链接";
          showToast("已复制文章直达链接");
          setTimeout(function () {
            copyBtn.classList.remove("copied");
            copyBtn.textContent = "复制链接";
          }, 2200);
        });
      });
    }
    if (nativeBtn) {
      nativeBtn.addEventListener("click", function () {
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "native_share" });
        navigator.share({ title: title, url: url }).catch(function (err) {
          if (err && err.name === "AbortError") return;
          copyTextReliable(url, urlInput, function () {
            showToast("系统分享不可用，已为你复制链接");
          });
        });
      });
    }
    if (previewImgBtn) {
      previewImgBtn.addEventListener("click", function () {
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "preview_long_image", count: shareImages.length });
        openLongImageModal(0);
      });
    }
    if (saveAllImgBtn) {
      saveAllImgBtn.setAttribute("data-orig-label", saveAllImgBtn.textContent);
      saveAllImgBtn.addEventListener("click", function () {
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "save_long_image_all", count: shareImages.length });
        triggerSaveAllImages(saveAllImgBtn);
      });
    }
    if (reloadForImgBtn) {
      reloadForImgBtn.addEventListener("click", function () {
        reloadForImgBtn.disabled = true;
        reloadForImgBtn.textContent = "正在更新缓存…";
        recoverShareImagesFromCatalog().then(function (imgs) {
          if (imgs && imgs.length > 0) return;
          var reloaded = false;
          var forceHardReload = function () {
            if (reloaded) return;
            reloaded = true;
            var cleanHref = window.location.href.split("#")[0].replace(/([?&])_r=\d+&?/, "$1").replace(/[?&]$/, "");
            var sep = cleanHref.indexOf("?") === -1 ? "?" : "&";
            window.location.replace(cleanHref + sep + "_r=" + Date.now() + (window.location.hash || ""));
          };
          setTimeout(forceHardReload, 1500);
          var clearCaches = ("caches" in window && caches.keys)
            ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); })
            : Promise.resolve();
          var updateSw = ("serviceWorker" in navigator && navigator.serviceWorker.getRegistration)
            ? navigator.serviceWorker.getRegistration().then(function (reg) { if (reg && reg.update) return reg.update(); })
            : Promise.resolve();
          Promise.all([clearCaches, updateSw]).catch(function () {}).finally(forceHardReload);
        });
      });
    }
    sheetBody.querySelectorAll("[data-open-im]").forEach(function (thumb) {
      thumb.addEventListener("click", function () {
        var idx = parseInt(thumb.getAttribute("data-open-im"), 10);
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "preview_long_image", index: idx + 1 });
        openLongImageModal(isNaN(idx) ? 0 : idx);
      });
    });
  }

  function shareArticle() {
    openShareSheet();
  }

  /* Inject Desktop Utility Tools into Sticky TOC Bar (replaces bottom dock on desktop) */
  var tocInner = document.querySelector(".toc-bar .toc-inner");
  if (tocInner) {
    var tools = document.createElement("div");
    tools.className = "r-toc-tools";
    tools.innerHTML =
      '<button type="button" class="r-toc-tool-btn" id="rTocType" aria-label="排版与护眼模式">Aa 排版</button>' +
      '<button type="button" class="r-toc-tool-btn" id="rTocShare" aria-label="分享文章链接">分享</button>';
    tocInner.appendChild(tools);
    document.getElementById("rTocType").addEventListener("click", openTypeSheet);
    document.getElementById("rTocShare").addEventListener("click", shareArticle);
  }

  /* Single-Handed Floating Bottom Dock (Mobile / Tablet) */
  var dock = document.createElement("nav");
  dock.className = "r-dock";
  dock.setAttribute("aria-label", "阅读工具栏");
  dock.innerHTML =
    '<a class="r-dock-btn" href="' + esc(safeUrl(meta.home_url, "../../index.html")) + '" aria-label="返回首页">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>' +
      "<span>首页</span>" +
    "</a>" +
    '<button type="button" class="r-dock-btn" id="rDockToc" aria-label="章节目录">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>' +
      "<span>目录</span>" +
    "</button>" +
    '<button type="button" class="r-dock-btn" id="rDockType" aria-label="字号与夜间模式">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7V4h16v3"/><path d="M9 20h6"/><path d="M12 4v16"/></svg>' +
      "<span>排版</span>" +
    "</button>" +
    '<button type="button" class="r-dock-btn" id="rDockShare" aria-label="分享文章链接">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>' +
      "<span>分享</span>" +
    "</button>";
  document.body.appendChild(dock);

  document.getElementById("rDockToc").addEventListener("click", openTocSheet);
  document.getElementById("rDockType").addEventListener("click", openTypeSheet);
  document.getElementById("rDockShare").addEventListener("click", shareArticle);

  /* Mobile visual flash on detailPanel when tapping SVG node/edge */
  var detailPanel = document.getElementById("detailPanel") || document.getElementById("detailPane") || document.querySelector(".detail-panel, .detail-pane");
  if (detailPanel) {
    document.querySelectorAll(".svg-node, .svg-edge, .node-g, .edge-group").forEach(function (el) {
      el.addEventListener("click", function () {
        var nodeLabel =
          el.getAttribute("data-label") ||
          el.getAttribute("data-id") ||
          el.getAttribute("data-node") ||
          el.getAttribute("data-edge") ||
          (el.textContent || "").trim().slice(0, 40);
        if (nodeLabel) {
          trackEvent("graph_interact", { id: articleId, node: nodeLabel });
        }
        if (window.innerWidth <= 860) {
          detailPanel.classList.remove("r-detail-flash");
          void detailPanel.offsetWidth;
          detailPanel.classList.add("r-detail-flash");
          setTimeout(function () { detailPanel.classList.remove("r-detail-flash"); }, 900);
        }
      });
    });
  }

  /* SVG Lightbox with Zoom Controls */
  var lb = document.createElement("div");
  lb.className = "r-lightbox";
  lb.hidden = true;
  lb.innerHTML =
    '<div class="r-lb-bar">' +
      '<div class="r-lb-title" id="rLbTitle">图表放大检视</div>' +
      '<div class="r-lb-controls">' +
        '<button type="button" class="r-lb-btn" id="rLbOut" aria-label="缩小">−</button>' +
        '<button type="button" class="r-lb-btn" id="rLbReset" aria-label="重置缩放">100%</button>' +
        '<button type="button" class="r-lb-btn" id="rLbIn" aria-label="放大">+</button>' +
        '<button type="button" class="r-lb-btn" id="rLbClose" aria-label="关闭">&times;</button>' +
      "</div>" +
    "</div>" +
    '<div class="r-lb-stage" id="rLbStage"><div class="r-lb-canvas" id="rLbCanvas"></div></div>' +
    '<div class="r-lb-hint">支持按钮缩放、双指缩放与滑动查看细节</div>';
  document.body.appendChild(lb);

  var lbZoom = 1;
  var lbCanvas = document.getElementById("rLbCanvas");
  var lbTitle = document.getElementById("rLbTitle");
  var lbReset = document.getElementById("rLbReset");

  function setLbZoom(z) {
    lbZoom = Math.max(0.8, Math.min(3.0, z));
    lbCanvas.style.transform = "scale(" + lbZoom.toFixed(2) + ")";
    lbReset.textContent = Math.round(lbZoom * 100) + "%";
  }

  function openLightbox(svgEl, title) {
    trackEvent("chart_zoom", { id: articleId, chart: title || "图表放大检视" });
    var clone = svgEl.cloneNode(true);
    clone.removeAttribute("id");
    lbCanvas.innerHTML = "";
    lbCanvas.appendChild(clone);
    lbTitle.textContent = title || "图表放大检视";
    setLbZoom(1);
    lb.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lb.hidden = true;
    document.body.style.overflow = "";
  }

  document.getElementById("rLbIn").addEventListener("click", function () { setLbZoom(lbZoom + 0.35); });
  document.getElementById("rLbOut").addEventListener("click", function () { setLbZoom(lbZoom - 0.35); });
  lbReset.addEventListener("click", function () { setLbZoom(1); });
  document.getElementById("rLbClose").addEventListener("click", closeLightbox);
  lb.addEventListener("click", function (ev) {
    if (ev.target === document.getElementById("rLbStage")) closeLightbox();
  });

  /* Place Zoom Button cleanly inside .chart-header or .graph-canvas-wrap toolbar (never overlaps SVG nodes!) */
  document.querySelectorAll(".chart-card svg, .explorer-card .graph-stage svg, .graph-shell svg, .viz-card svg").forEach(function (svg) {
    var card = svg.closest(".explorer-card, .chart-card, .graph-shell, .viz-card");
    if (!card || card.querySelector(".r-zoom-btn")) return;
    var header = card.querySelector(".chart-header");
    var titleEl = card.querySelector(".chart-title, .viz-title");
    if (!titleEl) {
      var chSec = card.closest("section.chapter");
      if (chSec) titleEl = chSec.querySelector("h2.chapter-title, h2");
    }
    var titleText = titleEl ? titleEl.textContent.trim() : "图表放大检视";

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "r-zoom-btn";
    btn.textContent = "⤢ 放大查看";
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openLightbox(svg, titleText);
    });

    if (header) {
      var tag = header.querySelector(".chart-tag");
      var wrap = document.createElement("div");
      wrap.className = "r-chart-tools";
      if (tag) {
        header.insertBefore(wrap, tag);
        wrap.appendChild(tag);
        wrap.appendChild(btn);
      } else {
        wrap.appendChild(btn);
        header.appendChild(wrap);
      }
    } else {
      var host = svg.closest(".graph-canvas-wrap") || svg.parentNode;
      if (host && !host.querySelector(".r-graph-toolbar")) {
        var bar = document.createElement("div");
        bar.className = "r-graph-toolbar";
        bar.appendChild(btn);
        host.insertBefore(bar, host.firstChild);
      }
    }

    /* Mobile scroll hint below W50 explorer-card graph stage */
    var stage = svg.closest(".explorer-card .graph-stage");
    if (stage && (!stage.nextElementSibling || !stage.nextElementSibling.classList.contains("r-graph-hint"))) {
      var hint = document.createElement("div");
      hint.className = "r-graph-hint";
      hint.textContent = "← 左右滑动查看完整关系网 · 点击节点或下方卡片切换解读 →";
      stage.parentNode.insertBefore(hint, stage.nextSibling);
    }
  });

  /* Scroll listener: reading progress, active TOC chapter highlight, & mobile dock auto-hide */
  var lastY = window.scrollY;
  var chapters = Array.prototype.slice.call(document.querySelectorAll("section.chapter"));
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll(".toc-bar .toc-inner a[href^='#']"));

  tocLinks.forEach(function (a) {
    a.addEventListener("click", function () {
      trackEvent("toc_jump", { id: articleId, section: a.textContent.trim(), device: "desktop" });
    });
  });

  /* Scroll Depth Milestones (25% / 50% / 75% / 90%) */
  var depthMilestones = [25, 50, 75, 90];
  var depthFired = {};

  function checkDepthMilestones(pct) {
    for (var i = 0; i < depthMilestones.length; i++) {
      var m = depthMilestones[i];
      if (!depthFired[m] && pct >= m) {
        depthFired[m] = true;
        trackEvent("read_progress", {
          id: articleId,
          title: articleTitle,
          kind: articleKind,
          week: articleWeek,
          depth: m
        });
      }
    }
  }

  /* Active Reading Time Milestones (30s / 60s / 180s, pauses in background tabs) */
  var engagedMilestones = [30, 60, 180];
  var engagedFired = {};
  var engagedSec = 0;
  var engagedTimer = setInterval(function () {
    if (document.visibilityState !== "visible") return;
    engagedSec++;
    for (var i = 0; i < engagedMilestones.length; i++) {
      var sec = engagedMilestones[i];
      if (!engagedFired[sec] && engagedSec >= sec) {
        engagedFired[sec] = true;
        trackEvent("read_engaged", {
          id: articleId,
          title: articleTitle,
          kind: articleKind,
          week: articleWeek,
          seconds: sec
        });
      }
    }
    if (engagedSec >= 180) clearInterval(engagedTimer);
  }, 1000);

  /* Outbound External Reference Link Clicks */
  document.addEventListener("click", function (ev) {
    var link = ev.target.closest("a[href]");
    if (!link) return;
    var href = link.getAttribute("href") || "";
    if (!/^https?:\/\//i.test(href)) return;
    try {
      var u = new URL(href, window.location.href);
      if (u.hostname === window.location.hostname) return;
      trackEvent("outbound_click", {
        id: articleId,
        host: u.hostname,
        label: (link.textContent || "").trim().slice(0, 60) || u.hostname
      });
    } catch (e) {}
  });

  function updateTocActive() {
    if (!chapters.length || !tocLinks.length) return;
    var pos = window.scrollY + 120;
    var activeId = chapters[0].id;
    chapters.forEach(function (sec) {
      if ((sec.getBoundingClientRect().top + window.scrollY) <= pos) activeId = sec.id;
    });
    tocLinks.forEach(function (a) {
      a.classList.toggle("r-toc-active", a.getAttribute("href") === "#" + activeId);
    });
  }

  updateTocActive();
  window.addEventListener("scroll", function () {
    var docH = document.documentElement.scrollHeight - window.innerHeight;
    var pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
    progFill.style.width = pct.toFixed(1) + "%";
    checkDepthMilestones(pct);
    updateTocActive();

    var curY = window.scrollY;
    var nearBottom = docH > 0 && (docH - curY) < 120;
    if (curY > lastY + 18 && curY > 160 && !nearBottom) {
      dock.classList.add("compact");
    } else if (curY < lastY - 8 || curY < 80 || nearBottom) {
      dock.classList.remove("compact");
    }
    lastY = curY;
  }, { passive: true });

  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape") {
      if (!imgModal.hidden) closeLongImageModal();
      else if (!lb.hidden) closeLightbox();
      else if (!sheet.hidden) closeSheet();
    }
  });

  /* Register PWA Service Worker from article page too */
  if ("serviceWorker" in navigator && meta.sw_url) {
    navigator.serviceWorker.register(meta.sw_url).catch(function () {});
  }
})();
