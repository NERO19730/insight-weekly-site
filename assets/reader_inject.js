(function () {
  "use strict";

  var meta = window.__READER_META__ || {};
  var watchEl = document.getElementById("watch-data");
  var watchData = null;
  if (watchEl) {
    try { watchData = JSON.parse(watchEl.textContent || "null"); } catch (e) {}
  }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* Theme & Font Scale sync */
  function applyTheme(pref) {
    try { localStorage.setItem("insight_theme", pref); } catch (e) {}
    var isDark = pref === "dark" || (pref === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute("content", isDark ? "#141311" : "#FAF9F6");
    document.querySelectorAll("#rThemeSeg button").forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-val") === pref);
    });
  }

  function applyScale(val) {
    try { localStorage.setItem("insight_font_scale", val); } catch (e) {}
    document.documentElement.style.setProperty("--reader-scale", val);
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

  /* Inject breadcrumb bar into masthead or WhyNot hero */
  var mastheadInner = document.querySelector(".masthead-inner, .hero-content");
  if (mastheadInner) {
    var crumb = document.createElement("div");
    crumb.className = "r-crumb-bar";
    var watchPillHtml = "";
    if (watchData && typeof watchData.score === "number") {
      var st = watchData.status || "normal";
      var dot = st === "active" ? '<span class="r-pulse"></span>' : "";
      var lbl = st === "active"
        ? watchData.score.toFixed(1) + " 分 · 持续追踪"
        : (st === "archived" ? watchData.score.toFixed(1) + " 分 · 已结案" : watchData.score.toFixed(1) + " 分");
      watchPillHtml = '<button type="button" class="r-watch-pill ' + esc(st) + '" data-open-watch="true">' + dot + esc(lbl) + "</button>";
    }
    crumb.innerHTML =
      '<a class="r-crumb-link" href="' + esc(meta.home_url || "../../index.html") + '">← 返回 ' + esc(meta.site_short_name || "What Now") + "</a>" +
      watchPillHtml;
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
        closeSheet();
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  /* Watch & Changelog Sheet */
  function openWatchSheet() {
    if (!watchData) return;
    var w = watchData;
    var dimsHtml = (w.dimensions || []).length ? (
      '<div class="r-dim-grid">' +
      w.dimensions.map(function (d) {
        var pct = Math.min(100, Math.round((d.score / d.max) * 100));
        return (
          "<div>" +
            '<div class="r-dim-top"><span>' + esc(d.name) + '</span><strong>' + d.score.toFixed(1) + "/" + d.max + "</strong></div>" +
            '<div class="r-dim-track"><div class="r-dim-fill" style="width:' + pct + '%"></div></div>' +
          "</div>"
        );
      }).join("") +
      "</div>"
    ) : "";

    var msHtml = (w.milestones || []).length ? (
      '<div class="r-sub-title">重点监测里程碑</div>' +
      '<ul class="r-ms-list">' +
      w.milestones.map(function (m) {
        return "<li><strong>" + esc(m.title) + "：</strong>" + esc(m.detail) + "</li>";
      }).join("") +
      "</ul>"
    ) : "";

    var clHtml = (w.changelog || []).length ? (
      '<div class="r-sub-title">报告修订与更新日志</div>' +
      '<ul class="r-cl-list">' +
      w.changelog.map(function (c) {
        return (
          "<li>" +
            '<div style="font-size:11.5px;font-weight:700;color:var(--ink-muted);">' + esc(c.date) + "</div>" +
            '<div style="font-size:13px;font-weight:700;color:var(--ink);margin:2px 0;">' + esc(c.action) + "</div>" +
            '<div style="font-size:12.8px;color:var(--ink-soft);line-height:1.55;">' + esc(c.summary) + "</div>" +
          "</li>"
        );
      }).join("") +
      "</ul>"
    ) : "";

    var statusText = w.status === "active"
      ? "活跃滚动追踪（> 8.0 分）"
      : (w.status === "archived" ? "已结案归档" : "单次深度洞察");

    var html =
      '<div class="r-watch-score-head">' +
        '<div><div style="font-size:13.5px;font-weight:700;">' + esc(statusText) + "</div>" +
        (w.schedule ? '<div style="font-size:12px;color:var(--ink-muted);margin-top:2px;">' + esc(w.schedule) + "</div>" : "") +
        "</div>" +
        '<div class="r-watch-big">' + (typeof w.score === "number" ? w.score.toFixed(1) : "-") + "<small> / 10</small></div>" +
      "</div>" +
      (w.rationale ? '<p style="font-size:13.2px;color:var(--ink-soft);line-height:1.65;margin:8px 0 10px;">' + esc(w.rationale) + "</p>" : "") +
      dimsHtml + msHtml + clHtml;

    openSheet("重要性评分与持续跟踪", html);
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
      var directUrl = meta.canonical_url || window.location.href;
      standaloneHtml =
        '<div style="background:var(--navy-soft);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-bottom:14px;">' +
          '<div style="font-size:12.5px;font-weight:700;color:var(--navy);margin-bottom:4px;">当前在 Google Sites 嵌入视图中</div>' +
          '<a href="' + esc(directUrl) + '" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;justify-content:center;width:100%;min-height:36px;border-radius:8px;background:var(--navy);color:#fff;font-size:13px;font-weight:600;text-decoration:none;margin-top:4px;">在独立全屏窗口阅读 ↗</a>' +
        "</div>";
    }

    var html =
      standaloneHtml +
      '<div class="r-setting-group">' +
        '<div class="r-setting-label">外观主题</div>' +
        '<div class="r-seg" id="rThemeSeg">' +
          '<button type="button" data-val="light">暖白纸媒</button>' +
          '<button type="button" data-val="dark">护眼夜间</button>' +
          '<button type="button" data-val="system">跟随系统</button>' +
        "</div>" +
      "</div>" +
      '<div class="r-setting-group">' +
        '<div class="r-setting-label">正文字号</div>' +
        '<div class="r-seg" id="rFontSeg">' +
          '<button type="button" data-val="0.94">偏小</button>' +
          '<button type="button" data-val="1">标准</button>' +
          '<button type="button" data-val="1.1">偏大</button>' +
          '<button type="button" data-val="1.22">超大</button>' +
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
  }

  /* Share Canonical Direct Link */
  function shareArticle() {
    var url = meta.canonical_url || window.location.href;
    var title = meta.title || document.title;
    if (navigator.share) {
      navigator.share({ title: title, url: url }).catch(function () {});
      return;
    }
    var text = title + "\n" + url;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        showToast("已复制文章直达链接");
      }).catch(function () {
        fallbackCopy(text);
      });
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast("已复制文章直达链接");
    } catch (e) {
      showToast("请复制当前链接分享");
    }
    document.body.removeChild(ta);
  }

  /* Single-Handed Floating Bottom Dock */
  var dock = document.createElement("nav");
  dock.className = "r-dock";
  dock.setAttribute("aria-label", "阅读工具栏");
  dock.innerHTML =
    '<a class="r-dock-btn" href="' + esc(meta.home_url || "../../index.html") + '" aria-label="返回首页">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>' +
      "<span>首页</span>" +
    "</a>" +
    '<button type="button" class="r-dock-btn" id="rDockToc" aria-label="章节目录">' +
      '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>' +
      "<span>目录</span>" +
    "</button>" +
    (watchData ? (
      '<button type="button" class="r-dock-btn" id="rDockWatch" aria-label="评分与追踪">' +
        '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="M12 12 18 6"/></svg>' +
        "<span>追踪</span>" +
      "</button>"
    ) : "") +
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
  if (watchData) {
    document.getElementById("rDockWatch").addEventListener("click", openWatchSheet);
  }
  document.getElementById("rDockType").addEventListener("click", openTypeSheet);
  document.getElementById("rDockShare").addEventListener("click", shareArticle);

  /* Global watch trigger handler */
  document.addEventListener("click", function (ev) {
    var wt = ev.target.closest("[data-open-watch]");
    if (wt) {
      ev.preventDefault();
      openWatchSheet();
    }
  });

  /* Mobile auto-scroll detailPanel when tapping SVG node/edge */
  var detailPanel = document.getElementById("detailPanel");
  if (detailPanel) {
    document.querySelectorAll(".svg-node, .svg-edge").forEach(function (el) {
      el.addEventListener("click", function () {
        if (window.innerWidth <= 820) {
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

  /* Attach Zoom Button to every Chart SVG */
  document.querySelectorAll(".chart-card svg, .graph-stage svg").forEach(function (svg) {
    var host = svg.closest(".graph-stage") || svg.parentElement;
    if (!host || host.querySelector(".r-zoom-btn")) return;
    host.classList.add("r-svg-host");
    var card = svg.closest(".chart-card");
    var titleEl = card ? card.querySelector(".chart-title") : null;
    var titleText = titleEl ? titleEl.textContent.trim() : "图表放大检视";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "r-zoom-btn";
    btn.textContent = "⤢ 放大查看";
    btn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      openLightbox(svg, titleText);
    });
    host.appendChild(btn);
  });

  /* Scroll listener for reading progress & dock compact state */
  var lastY = window.scrollY;
  window.addEventListener("scroll", function () {
    var docH = document.documentElement.scrollHeight - window.innerHeight;
    var pct = docH > 0 ? Math.min(100, Math.max(0, (window.scrollY / docH) * 100)) : 0;
    progFill.style.width = pct.toFixed(1) + "%";

    var curY = window.scrollY;
    if (curY > lastY + 18 && curY > 140) dock.classList.add("compact");
    else if (curY < lastY - 10 || curY < 80) dock.classList.remove("compact");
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
