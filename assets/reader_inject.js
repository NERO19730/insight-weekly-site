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

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { toastEl.hidden = true; }, 2200);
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
      if (sec.offsetTop <= scrollPos) currentId = sec.id;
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

  /* Expand collapsible appendices automatically when headless browser renders static PDF */
  if (window.location.search && window.location.search.indexOf("print_render=1") !== -1) {
    document.querySelectorAll("details.audit-drawer").forEach(function (d) { d.open = true; });
  }
  window.addEventListener("beforeprint", function () {
    document.querySelectorAll("details.audit-drawer").forEach(function (d) { d.open = true; });
  });

  /* Detect mobile / PWA / in-app WebView environment for PDF print handling */
  function getPrintEnv() {
    var ua = navigator.userAgent || "";
    var isIOS = /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(ua);
    var isMobile = isIOS || isAndroid || /Mobile/i.test(ua);
    var isStandalone = Boolean(window.navigator.standalone) ||
      Boolean(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    var isInAppWebView = /MicroMessenger|QQ\/|Weibo|DingTalk|Lark|Feishu|AliApp|XiaoHongShu|BytedanceWebview|Douyin|Toutiao|Line\//i.test(ua);
    var isIOSNonSafari = isIOS && /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
    return {
      isIOS: isIOS,
      isAndroid: isAndroid,
      isMobile: isMobile,
      isStandalone: isStandalone,
      isInAppWebView: isInAppWebView,
      isIOSNonSafari: isIOSNonSafari
    };
  }

  /* Static pre-rendered PDF helpers (works natively in iOS/Android Home Screen PWA & all browsers) */
  var staticPdfUrl = meta.pdf_url ? safeUrl(meta.pdf_url, "") : "";
  var cachedPdfFile = null;
  var pdfFetchPromise = null;

  function buildPdfFilename() {
    var clean = String(articleTitle || "WhatNow_Report")
      .replace(/[\\/:*?"<>|\r\n]+/g, "_")
      .trim()
      .slice(0, 80);
    return (clean || "WhatNow_Report") + ".pdf";
  }

  function prefetchStaticPdf() {
    if (!staticPdfUrl) return Promise.resolve(null);
    if (cachedPdfFile) return Promise.resolve(cachedPdfFile);
    if (pdfFetchPromise) return pdfFetchPromise;
    pdfFetchPromise = fetch(staticPdfUrl, { credentials: "same-origin" })
      .then(function (res) {
        if (!res || !res.ok) throw new Error("PDF HTTP " + (res ? res.status : "err"));
        return res.blob();
      })
      .then(function (blob) {
        if (!blob || blob.size === 0) throw new Error("Empty PDF");
        var fname = buildPdfFilename();
        var file = null;
        try {
          file = new File([blob], fname, { type: "application/pdf" });
        } catch (e) {
          blob.name = fname;
          file = blob;
        }
        cachedPdfFile = file;
        return file;
      })
      .catch(function () {
        pdfFetchPromise = null;
        return null;
      });
    return pdfFetchPromise;
  }

  function downloadPdfDirect(url, filename) {
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  function canShareFile(file) {
    if (!file || typeof navigator.share !== "function" || typeof navigator.canShare !== "function") return false;
    try {
      return navigator.canShare({ files: [file] });
    } catch (e) {
      return false;
    }
  }

  function triggerStaticPdfSave(btnEl) {
    var env = getPrintEnv();
    var fname = buildPdfFilename();

    /* Desktop: instant 1-click file download */
    if (!env.isMobile) {
      downloadPdfDirect(staticPdfUrl, fname);
      showToast("正在下载 PDF 文件…");
      closeSheet();
      return;
    }

    /* Mobile (including iOS/Android Home Screen PWA): native Share Sheet with real PDF File */
    if (cachedPdfFile && canShareFile(cachedPdfFile)) {
      navigator.share({ files: [cachedPdfFile], title: articleTitle }).then(function () {
        closeSheet();
      }).catch(function (err) {
        if (err && err.name === "AbortError") return;
        downloadPdfDirect(staticPdfUrl, fname);
        closeSheet();
      });
      return;
    }

    /* If prefetch hasn't finished yet, load it first */
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = "正在准备 PDF…";
    }
    prefetchStaticPdf().then(function (file) {
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = "下载 / 保存 PDF";
      }
      if (!file) {
        downloadPdfDirect(staticPdfUrl, fname);
        closeSheet();
        return;
      }
      if (canShareFile(file)) {
        navigator.share({ files: [file], title: articleTitle }).then(function () {
          closeSheet();
        }).catch(function (err) {
          if (err && err.name === "AbortError") return;
          if (err && err.name === "NotAllowedError") {
            /* User gesture expired during network fetch; file is now cached so next tap is 0ms instant */
            showToast("PDF 已就绪，请再点一次「下载 / 保存 PDF」");
            return;
          }
          downloadPdfDirect(staticPdfUrl, fname);
          closeSheet();
        });
      } else {
        downloadPdfDirect(staticPdfUrl, fname);
        closeSheet();
      }
    });
  }

  function showManualPdfGuide(env) {
    var url = safeUrl(meta.canonical_url, window.location.href);
    var tip = "";
    if (env.isIOS) {
      tip = env.isIOSNonSafari
        ? "当前 iOS 浏览器未响应自动打印。请点浏览器底部或右上角「分享」→「打印」→ 双指放大预览图后存储为 PDF；或复制链接到 Safari 打开导出。"
        : "当前浏览器未响应自动打印。请点底部「分享」图标 → 选择「打印」→ 在预览页双指放大（或点右上角分享）→「存储到文件」即可保存 PDF。";
    } else if (env.isAndroid) {
      tip = "当前浏览器未响应自动打印。请点浏览器右上角菜单「⋮」→「分享」→「打印」（或直接点「打印」）→ 将打印机选为「另存为 PDF」即可保存。";
    } else {
      tip = "未检测到打印对话框，请直接使用快捷键 Ctrl+P（macOS 按 ⌘+P），并将目标设为「另存为 PDF」。";
    }

    var html =
      '<div class="r-share-card">' +
        '<div class="r-share-head">' +
          '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>' +
          '<span>手动导出 PDF 指引</span>' +
        '</div>' +
        '<p class="r-share-desc">' + esc(tip) + '</p>' +
        '<div class="r-share-actions">' +
          '<button type="button" class="r-share-btn primary" id="rManualCopyBtn">复制本文链接</button>' +
          '<button type="button" class="r-share-btn" id="rManualRetryBtn">重试自动打印</button>' +
        '</div>' +
      '</div>';

    openSheet("导出 PDF 指引", html);
    var copyBtn = document.getElementById("rManualCopyBtn");
    var retryBtn = document.getElementById("rManualRetryBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        copyTextReliable(url, null, function () {
          showToast("已复制链接，可粘贴到 Safari / Chrome 打开导出");
        });
      });
    }
    if (retryBtn) {
      retryBtn.addEventListener("click", function () {
        triggerPdfExport();
      });
    }
  }

  /* Prepare editorial print view & trigger Save as PDF */
  function triggerPdfExport() {
    var env = getPrintEnv();
    var inIframe = false;
    try { inIframe = window.self !== window.top; } catch (e) { inIframe = true; }

    var directUrl = safeUrl(meta.canonical_url, window.location.href);
    if (inIframe || (env.isIOS && env.isStandalone)) {
      var sep = directUrl.indexOf("?") === -1 ? "?" : "&";
      var exportUrl = directUrl + sep + "export=pdf";
      closeSheet();
      var win = window.open(exportUrl, "_blank", "noopener");
      if (!win) {
        showToast("浏览器拦截了新窗口，请复制链接在 Safari / Chrome 中打开导出");
      } else {
        showToast(env.isMobile ? "已在浏览器中打开，请点击「导出 PDF」" : "已在新窗口打开打印导出视图");
      }
      return;
    }

    if (env.isInAppWebView) {
      copyTextReliable(directUrl, null, function () {
        showToast("应用内浏览器不支持打印，已复制链接，请用 Safari / Chrome 打开");
      });
      return;
    }

    if (typeof window.print !== "function") {
      showManualPdfGuide(env);
      return;
    }

    closeSheet();
    var drawers = Array.prototype.slice.call(document.querySelectorAll("details.audit-drawer"));
    var prevStates = drawers.map(function (d) { return d.open; });
    drawers.forEach(function (d) { d.open = true; });

    var printTriggered = false;
    var restored = false;

    function onPrintSignal() {
      printTriggered = true;
    }

    function onVisibilityChange() {
      if (document.hidden) printTriggered = true;
    }

    function cleanupListeners() {
      window.removeEventListener("beforeprint", onPrintSignal);
      window.removeEventListener("blur", onPrintSignal);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    }

    function restoreAfterPrint() {
      if (restored) return;
      restored = true;
      printTriggered = true;
      drawers.forEach(function (d, i) { d.open = prevStates[i]; });
      window.removeEventListener("afterprint", restoreAfterPrint);
      cleanupListeners();
    }

    window.addEventListener("beforeprint", onPrintSignal);
    window.addEventListener("afterprint", restoreAfterPrint);
    window.addEventListener("blur", onPrintSignal);
    document.addEventListener("visibilitychange", onVisibilityChange);

    /* Call window.print() synchronously inside the user gesture so mobile browsers don't ignore it */
    var t0 = Date.now();
    var printError = false;
    try {
      window.print();
    } catch (e) {
      printError = true;
    }
    var elapsed = Date.now() - t0;
    if (elapsed > 120) {
      printTriggered = true;
    }

    if (printError) {
      cleanupListeners();
      drawers.forEach(function (d, i) { d.open = prevStates[i]; });
      window.removeEventListener("afterprint", restoreAfterPrint);
      showManualPdfGuide(env);
      return;
    }

    /* Detect silent no-op on mobile browsers that ignore window.print() without throwing */
    if (env.isMobile) {
      setTimeout(function () {
        if (!printTriggered) {
          cleanupListeners();
          drawers.forEach(function (d, i) { d.open = prevStates[i]; });
          window.removeEventListener("afterprint", restoreAfterPrint);
          showManualPdfGuide(env);
        }
      }, 700);
    }

    setTimeout(restoreAfterPrint, 1800);
  }

  /* Interactive Share & PDF Export Sheet */
  function openShareSheet() {
    var url = safeUrl(meta.canonical_url, window.location.href);
    var title = meta.title || document.title;
    var env = getPrintEnv();
    var inIframe = false;
    try { inIframe = window.self !== window.top; } catch (e) { inIframe = true; }
    var canNativeShare = typeof navigator.share === "function" && !inIframe;

    var pdfDesc = "";
    var pdfActionHtml = "";
    if (staticPdfUrl) {
      prefetchStaticPdf();
      if (env.isMobile) {
        pdfDesc = "已预生成特稿排版 PDF（保留封面、彩色图表、时间线与全部引用信源）。点击后可直接保存到「文件」或转发给好友。";
        pdfActionHtml = '<button type="button" class="r-share-btn primary" id="rStaticPdfBtn">下载 / 保存 PDF</button>';
      } else {
        pdfDesc = "已预生成特稿排版 PDF（保留封面、彩色图表、时间线与全部引用信源），点击即可直接下载。";
        pdfActionHtml =
          '<button type="button" class="r-share-btn primary" id="rStaticPdfBtn">下载 PDF</button>' +
          '<button type="button" class="r-share-btn" id="rExportPdfBtn">浏览器打印…</button>';
      }
    } else if (env.isIOS && env.isStandalone) {
      var sep = url.indexOf("?") === -1 ? "?" : "&";
      var safariExportUrl = url + sep + "export=pdf";
      pdfDesc = "主屏幕独立应用模式下 iOS 限制直接调用打印。请先在浏览器视图中打开本文，再点击「导出 / 下载 PDF」或使用底部「分享 → 打印 → 存储到文件」。";
      pdfActionHtml = '<a class="r-share-btn primary" id="rOpenBrowserPdfBtn" href="' + esc(safariExportUrl) + '" target="_blank" rel="noopener">在浏览器中打开并导出 PDF ↗</a>';
    } else if (env.isInAppWebView) {
      pdfDesc = "当前在应用内浏览器中打开，系统不支持直接导出 PDF。请点右上角「⋯」选择「在默认浏览器中打开」（Safari / Chrome），再点击导出 PDF。";
      pdfActionHtml = '<button type="button" class="r-share-btn" id="rExportPdfBtn">复制链接，去浏览器导出 PDF</button>';
    } else if (env.isIOS) {
      pdfDesc = "已针对特稿打印排版优化（保留封面与彩色图表、自动展开文末附录）。在弹出的打印预览中双指放大或点右上角「分享 → 存储到文件」即可保存 PDF。";
      pdfActionHtml = '<button type="button" class="r-share-btn" id="rExportPdfBtn">导出 / 下载 PDF</button>';
    } else {
      pdfDesc = "已针对特稿打印排版优化（保留封面与彩色图表、自动展开文末附录）。在弹出的打印对话框中将目标选为「另存为 PDF」即可保存。";
      pdfActionHtml = '<button type="button" class="r-share-btn" id="rExportPdfBtn">导出 / 下载 PDF</button>';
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
      '<div class="r-share-card">' +
        '<div class="r-share-head">' +
          '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 18 15 15"/></svg>' +
          '<span>下载为 PDF</span>' +
        '</div>' +
        '<p class="r-share-desc">' + esc(pdfDesc) + '</p>' +
        '<div class="r-share-actions">' +
          pdfActionHtml +
        '</div>' +
      '</div>';

    openSheet("分享与导出", html);

    var urlInput = document.getElementById("rShareUrlInput");
    var copyBtn = document.getElementById("rCopyLinkBtn");
    var staticPdfBtn = document.getElementById("rStaticPdfBtn");
    var pdfBtn = document.getElementById("rExportPdfBtn");
    var openBrowserPdfBtn = document.getElementById("rOpenBrowserPdfBtn");
    var nativeBtn = document.getElementById("rNativeShareBtn");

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
    if (staticPdfBtn) {
      staticPdfBtn.addEventListener("click", function () {
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "download_pdf" });
        triggerStaticPdfSave(staticPdfBtn);
      });
    }
    if (openBrowserPdfBtn) {
      openBrowserPdfBtn.addEventListener("click", function () {
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "export_pdf_open_browser" });
        closeSheet();
      });
    }
    if (pdfBtn) {
      pdfBtn.addEventListener("click", function () {
        trackEvent("share_action", { id: articleId, title: articleTitle, action: "export_pdf" });
        triggerPdfExport();
      });
    }
  }

  function shareArticle() {
    openShareSheet();
  }

  /* Auto-trigger print dialog (desktop) or open export sheet (mobile, needs user tap) if opened with ?export=pdf */
  if (window.location.search && window.location.search.indexOf("export=pdf") !== -1) {
    window.addEventListener("load", function () {
      var env = getPrintEnv();
      try {
        var cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState(null, "", cleanUrl);
      } catch (e) {}
      if (env.isMobile) {
        setTimeout(function () {
          openShareSheet();
          showToast("请点击「导出 / 下载 PDF」唤起打印");
        }, 250);
      } else {
        setTimeout(function () {
          triggerPdfExport();
        }, 450);
      }
    });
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
  var detailPanel = document.getElementById("detailPanel");
  if (detailPanel) {
    document.querySelectorAll(".svg-node, .svg-edge").forEach(function (el) {
      el.addEventListener("click", function () {
        var nodeLabel = el.getAttribute("data-label") || el.getAttribute("data-id") || (el.textContent || "").trim().slice(0, 40);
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

  /* Place Zoom Button cleanly inside .chart-header (never overlaps SVG nodes!) */
  document.querySelectorAll(".chart-card svg, .explorer-card .graph-stage svg").forEach(function (svg) {
    var card = svg.closest(".explorer-card, .chart-card");
    if (!card || card.querySelector(".r-zoom-btn")) return;
    var header = card.querySelector(".chart-header");
    var titleEl = card.querySelector(".chart-title");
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
    }

    /* Mobile scroll hint below interactive graph stage */
    var stage = svg.closest(".graph-stage");
    if (stage && !stage.nextElementSibling?.classList.contains("r-graph-hint")) {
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
      if (sec.offsetTop <= pos) activeId = sec.id;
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
      if (!lb.hidden) closeLightbox();
      else if (!sheet.hidden) closeSheet();
    }
  });

  /* Register PWA Service Worker from article page too */
  if ("serviceWorker" in navigator && meta.sw_url) {
    navigator.serviceWorker.register(meta.sw_url).catch(function () {});
  }
})();
