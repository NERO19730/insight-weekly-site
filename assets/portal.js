(function () {
  "use strict";

  var cfg = window.__SITE_CONFIG__ || {};
  var catalog = null;
  var activeTab = "latest";
  var archiveWeek = "all";
  var archiveTag = "all";
  var deferredPrompt = null;

  var els = {
    brandHome: document.getElementById("brandHome"),
    searchToggleBtn: document.getElementById("searchToggleBtn"),
    settingsToggleBtn: document.getElementById("settingsToggleBtn"),
    searchBarWrap: document.getElementById("searchBarWrap"),
    searchInput: document.getElementById("searchInput"),
    searchClearBtn: document.getElementById("searchClearBtn"),
    viewSearch: document.getElementById("viewSearch"),
    searchCount: document.getElementById("searchCount"),
    searchResults: document.getElementById("searchResults"),
    viewLatest: document.getElementById("viewLatest"),
    viewRadar: document.getElementById("viewRadar"),
    viewArchive: document.getElementById("viewArchive"),
    issueBanner: document.getElementById("issueBanner"),
    weeklyHeroSlot: document.getElementById("weeklyHeroSlot"),
    latestCount: document.getElementById("latestCount"),
    latestList: document.getElementById("latestList"),
    activeRadarCount: document.getElementById("activeRadarCount"),
    activeRadarList: document.getElementById("activeRadarList"),
    archivedRadarWrap: document.getElementById("archivedRadarWrap"),
    archivedRadarCount: document.getElementById("archivedRadarCount"),
    archivedRadarList: document.getElementById("archivedRadarList"),
    radarBadge: document.getElementById("radarBadge"),
    weekFilterRow: document.getElementById("weekFilterRow"),
    tagFilterRow: document.getElementById("tagFilterRow"),
    archiveCount: document.getElementById("archiveCount"),
    archiveList: document.getElementById("archiveList"),
    settingsBackdrop: document.getElementById("settingsBackdrop"),
    settingsSheet: document.getElementById("settingsSheet"),
    watchBackdrop: document.getElementById("watchBackdrop"),
    watchSheet: document.getElementById("watchSheet"),
    watchSheetTitle: document.getElementById("watchSheetTitle"),
    watchSheetBody: document.getElementById("watchSheetBody"),
    iframeCallout: document.getElementById("iframeCallout"),
    openStandaloneLink: document.getElementById("openStandaloneLink"),
    pwaInstallGroup: document.getElementById("pwaInstallGroup"),
    pwaInstallBtn: document.getElementById("pwaInstallBtn"),
    buildMetaFoot: document.getElementById("buildMetaFoot"),
    toast: document.getElementById("toast")
  };

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlight(text, query) {
    var safe = esc(text);
    if (!query) return safe;
    var q = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return safe.replace(new RegExp("(" + q + ")", "gi"), '<mark class="hl">$1</mark>');
  }

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () {
      els.toast.hidden = true;
    }, 2200);
  }

  /* Theme & Font Scale */
  function applyTheme(pref) {
    try { localStorage.setItem("insight_theme", pref); } catch (e) {}
    var isDark = pref === "dark" || (pref === "system" && window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
    if (isDark) {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    var meta = document.getElementById("metaThemeColor");
    if (meta) {
      meta.setAttribute("content", isDark ? (cfg.theme_color_dark || "#141311") : (cfg.theme_color_light || "#FAF9F6"));
    }
    document.querySelectorAll("#themeSeg button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-theme-val") === pref);
    });
  }

  function applyScale(val) {
    try { localStorage.setItem("insight_font_scale", val); } catch (e) {}
    document.documentElement.style.setProperty("--reader-scale", val);
    document.querySelectorAll("#fontSeg button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-scale-val") === val);
    });
  }

  /* Sheets */
  function openSheet(sheetEl, backdropEl) {
    backdropEl.hidden = false;
    sheetEl.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeSheet(sheetEl, backdropEl) {
    backdropEl.hidden = true;
    sheetEl.hidden = true;
    document.body.style.overflow = "";
  }

  /* Tab Switching */
  function setTab(tab) {
    activeTab = tab;
    try { sessionStorage.setItem("insight_portal_tab", tab); } catch (e) {}
    els.viewSearch.hidden = true;
    els.viewLatest.hidden = tab !== "latest";
    els.viewRadar.hidden = tab !== "radar";
    els.viewArchive.hidden = tab !== "archive";

    document.querySelectorAll(".nav-tab").forEach(function (btn) {
      var isCurrent = btn.getAttribute("data-tab") === tab;
      btn.classList.toggle("active", isCurrent);
      if (isCurrent) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function extractSnippet(text, query) {
    if (!text || !query) return "";
    var idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return "";
    var start = Math.max(0, idx - 32);
    var end = Math.min(text.length, idx + query.length + 52);
    var prefix = start > 0 ? "…" : "";
    var suffix = end < text.length ? "…" : "";
    return prefix + text.slice(start, end) + suffix;
  }

  /* Article Card Renderer */
  function renderArticleCard(item, query) {
    var scoreBadge = "";
    if (item.watch && typeof item.watch.score === "number") {
      var st = item.watch.status || "normal";
      var cls = st === "active" ? "active" : (st === "archived" ? "archived" : "normal");
      var dot = st === "active" ? '<span class="pulse-dot"></span>' : "";
      var label = st === "active"
        ? item.watch.score.toFixed(1) + " 分 · 持续追踪"
        : (st === "archived" ? item.watch.score.toFixed(1) + " 分 · 已结案" : item.watch.score.toFixed(1) + " 分");
      scoreBadge = '<button type="button" class="score-pill ' + cls + '" data-watch-id="' + esc(item.id) + '">' + dot + esc(label) + "</button>";
    } else if (item.kind === "weekly") {
      scoreBadge = '<span class="score-pill normal">周度总报</span>';
    }

    var tagsHtml = (item.tags || []).map(function (t) {
      return '<span class="tag-chip">' + highlight(t, query) + "</span>";
    }).join("");

    var snippetHtml = "";
    if (query) {
      var sn = extractSnippet(item.search_text || "", query);
      if (sn) {
        snippetHtml = '<div class="ac-snippet">正文命中：' + highlight(sn, query) + "</div>";
      }
    }

    var metaText = [item.date || "", item.read_minutes ? ("约 " + item.read_minutes + " 分钟") : ""].filter(Boolean).join(" · ");
    var weekLabel = item.kind === "weekly" ? (item.week + " · 周度总报") : (item.week + " · #" + item.event_no);

    var coverHtml = item.cover
      ? '<a class="ac-cover-wrap" href="' + esc(item.url) + '"><img class="ac-cover" src="' + esc(item.cover) + '" alt="' + esc(item.short_title || item.title) + '" loading="lazy" /></a>'
      : "";

    return (
      '<article class="article-card' + (coverHtml ? ' has-cover' : '') + '">' +
        coverHtml +
        '<div class="ac-body">' +
        '<div class="ac-top">' +
          '<span class="ac-week">' + esc(weekLabel) + "</span>" +
          scoreBadge +
        "</div>" +
        '<a class="ac-link" href="' + esc(item.url) + '">' +
          '<h3 class="ac-title">' + highlight(item.title, query) + "</h3>" +
          '<p class="ac-dek">' + highlight(item.dek, query) + "</p>" +
        "</a>" +
        snippetHtml +
        (tagsHtml ? '<div class="ac-tags">' + tagsHtml + "</div>" : "") +
        '<div class="ac-foot">' +
          "<span>" + esc(metaText) + "</span>" +
          '<a class="ac-cta" href="' + esc(item.url) + '">阅读特稿 →</a>' +
        "</div>" +
        "</div>" +
      "</article>"
    );
  }

  /* Radar Card Renderer */
  function renderRadarCard(item) {
    var w = item.watch || {};
    var dims = w.dimensions || [];
    var dimsHtml = dims.length ? (
      '<div class="dim-bars">' +
      dims.map(function (d) {
        var pct = Math.min(100, Math.round((d.score / d.max) * 100));
        return (
          '<div class="dim-item">' +
            '<div class="di-top"><span>' + esc(d.name) + '</span><strong>' + d.score.toFixed(1) + "/" + d.max + "</strong></div>" +
            '<div class="dim-track"><div class="dim-fill" style="width:' + pct + '%"></div></div>' +
          "</div>"
        );
      }).join("") +
      "</div>"
    ) : "";

    var milestones = (w.milestones || []).slice(0, 3);
    var msHtml = milestones.length ? (
      '<ul class="milestone-preview">' +
      milestones.map(function (m) {
        return "<li><strong>" + esc(m.title) + "：</strong>" + esc(m.detail) + "</li>";
      }).join("") +
      "</ul>"
    ) : "";

    var statusText = w.status === "active"
      ? (w.schedule ? ("追踪节奏：" + w.schedule) : "活跃滚动追踪中")
      : "已结案归档";

    return (
      '<article class="radar-card">' +
        '<div class="radar-score-row">' +
          '<div>' +
            '<div class="ac-week">' + esc(item.week + " · #" + item.event_no) + "</div>" +
            '<div style="font-size:12px;color:var(--ink-muted);margin-top:2px;">' + esc(statusText) + "</div>" +
          "</div>" +
          '<div class="radar-big-score">' + (typeof w.score === "number" ? w.score.toFixed(1) : "-") + "<small> / 10</small></div>" +
        "</div>" +
        '<a class="ac-link" href="' + esc(item.url) + '">' +
          '<h3 class="ac-title">' + esc(item.title) + "</h3>" +
        "</a>" +
        dimsHtml +
        msHtml +
        '<div class="radar-actions">' +
          '<a class="btn-primary" href="' + esc(item.url) + '">阅读特稿</a>' +
          '<button type="button" class="btn-secondary" data-watch-id="' + esc(item.id) + '">追踪日志</button>' +
        "</div>" +
      "</article>"
    );
  }

  /* Open Watch Sheet */
  function openWatchDetail(itemId) {
    if (!catalog) return;
    var item = catalog.articles.find(function (a) { return a.id === itemId; });
    if (!item || !item.watch) return;
    var w = item.watch;
    els.watchSheetTitle.textContent = "评分与跟踪动态 · " + item.short_title;

    var dimsHtml = (w.dimensions || []).length ? (
      '<div class="dim-bars">' +
      w.dimensions.map(function (d) {
        var pct = Math.min(100, Math.round((d.score / d.max) * 100));
        return (
          '<div class="dim-item">' +
            '<div class="di-top"><span>' + esc(d.name) + '</span><strong>' + d.score.toFixed(1) + "/" + d.max + "</strong></div>" +
            '<div class="dim-track"><div class="dim-fill" style="width:' + pct + '%"></div></div>' +
          "</div>"
        );
      }).join("") +
      "</div>"
    ) : "";

    var msHtml = (w.milestones || []).length ? (
      '<div class="watch-section-title">重点监测里程碑</div>' +
      '<ul class="milestone-preview">' +
      w.milestones.map(function (m) {
        return "<li><strong>" + esc(m.title) + "：</strong>" + esc(m.detail) + "</li>";
      }).join("") +
      "</ul>"
    ) : "";

    var clHtml = (w.changelog || []).length ? (
      '<div class="watch-section-title">报告演进与修订记录</div>' +
      '<ul class="changelog-list">' +
      w.changelog.map(function (c) {
        return (
          "<li>" +
            '<div class="cl-date">' + esc(c.date) + "</div>" +
            '<div class="cl-op">' + esc(c.action) + "</div>" +
            '<div class="cl-summary">' + esc(c.summary) + "</div>" +
          "</li>"
        );
      }).join("") +
      "</ul>"
    ) : "";

    var statusLabel = w.status === "active" ? "活跃追踪（> 8.0 分）" : (w.status === "archived" ? "已结案归档" : "单次深研");
    els.watchSheetBody.innerHTML =
      '<div class="radar-score-row">' +
        '<div>' +
          '<div style="font-size:13px;font-weight:700;color:var(--ink);">' + esc(statusLabel) + "</div>" +
          (w.schedule ? '<div style="font-size:12px;color:var(--ink-muted);margin-top:2px;">' + esc(w.schedule) + "</div>" : "") +
        "</div>" +
        '<div class="radar-big-score">' + (typeof w.score === "number" ? w.score.toFixed(1) : "-") + "<small> / 10</small></div>" +
      "</div>" +
      (w.rationale ? '<p style="font-size:13.2px;color:var(--ink-soft);margin:8px 0 12px;line-height:1.6;">' + esc(w.rationale) + "</p>" : "") +
      dimsHtml +
      msHtml +
      clHtml +
      '<div style="margin-top:16px;"><a class="btn-primary" style="width:100%;" href="' + esc(item.url) + '">打开深度洞察特稿 →</a></div>';

    openSheet(els.watchSheet, els.watchBackdrop);
  }

  /* Render Views */
  function renderLatest() {
    var weeks = catalog.weeks || [];
    var latestWeek = weeks[0] || "";
    var articles = catalog.articles || [];
    var weeklyReports = articles.filter(function (a) { return a.kind === "weekly"; });
    var eventReports = articles.filter(function (a) { return a.kind === "event"; });

    els.issueBanner.innerHTML =
      '<span class="issue-pill">当前刊期 ' + esc(latestWeek || "-") + "</span>" +
      "<span>已收录 " + articles.length + " 篇成品特稿</span>";

    if (weeklyReports.length > 0) {
      var hero = weeklyReports[0];
      els.weeklyHeroSlot.innerHTML =
        '<a class="weekly-hero" href="' + esc(hero.url) + '">' +
          '<div class="wh-kicker">WEEKLY EDITION · ' + esc(hero.week) + "</div>" +
          "<h2>" + esc(hero.title) + "</h2>" +
          "<p>" + esc(hero.dek) + "</p>" +
          '<div class="wh-foot"><span>' + esc(hero.date) + " · 约 " + hero.read_minutes + " 分钟</span><span>阅读周度总报 →</span></div>" +
        "</a>";
    } else {
      els.weeklyHeroSlot.innerHTML = "";
    }

    els.latestCount.textContent = eventReports.length + " 篇";
    if (eventReports.length === 0) {
      els.latestList.innerHTML = '<div class="empty-state">本周深度特稿正在撰写中，敬请稍候。</div>';
    } else {
      els.latestList.innerHTML = eventReports.map(function (a) { return renderArticleCard(a, ""); }).join("");
    }
  }

  function renderRadar() {
    var tracked = (catalog.articles || []).filter(function (a) { return a.watch && typeof a.watch.score === "number"; });
    var active = tracked.filter(function (a) { return a.watch.status === "active"; })
      .sort(function (a, b) { return b.watch.score - a.watch.score; });
    var archived = tracked.filter(function (a) { return a.watch.status === "archived"; });

    els.activeRadarCount.textContent = active.length + " 项";
    if (active.length > 0) {
      els.radarBadge.textContent = String(active.length);
      els.radarBadge.hidden = false;
      els.activeRadarList.innerHTML = active.map(renderRadarCard).join("");
    } else {
      els.radarBadge.hidden = true;
      els.activeRadarList.innerHTML = '<div class="empty-state">当前暂无高于 8.0 分的活跃持续追踪事件。</div>';
    }

    if (archived.length > 0) {
      els.archivedRadarWrap.hidden = false;
      els.archivedRadarCount.textContent = archived.length + " 项";
      els.archivedRadarList.innerHTML = archived.map(renderRadarCard).join("");
    } else {
      els.archivedRadarWrap.hidden = true;
    }
  }

  function renderArchiveFilters() {
    var weeks = ["all"].concat(catalog.weeks || []);
    els.weekFilterRow.innerHTML = weeks.map(function (w) {
      var label = w === "all" ? "全部周次" : w;
      return '<button type="button" class="filter-chip ' + (archiveWeek === w ? "active" : "") + '" data-filter-week="' + esc(w) + '">' + esc(label) + "</button>";
    }).join("");

    var tags = ["all"].concat(catalog.tags || []);
    els.tagFilterRow.innerHTML = tags.map(function (t) {
      var label = t === "all" ? "全部领域" : t;
      return '<button type="button" class="filter-chip ' + (archiveTag === t ? "active" : "") + '" data-filter-tag="' + esc(t) + '">' + esc(label) + "</button>";
    }).join("");
  }

  function renderArchiveList() {
    var list = (catalog.articles || []).filter(function (a) {
      var okWeek = archiveWeek === "all" || a.week === archiveWeek;
      var okTag = archiveTag === "all" || (a.tags || []).indexOf(archiveTag) !== -1;
      return okWeek && okTag;
    });
    els.archiveCount.textContent = list.length + " 篇";
    if (list.length === 0) {
      els.archiveList.innerHTML = '<div class="empty-state">当前筛选条件下暂无已成稿特稿。</div>';
    } else {
      els.archiveList.innerHTML = list.map(function (a) { return renderArticleCard(a, ""); }).join("");
    }
  }

  function runSearch(raw) {
    var q = (raw || "").trim();
    els.searchClearBtn.hidden = !q;
    if (!q) {
      setTab(activeTab);
      return;
    }
    var ql = q.toLowerCase();
    var hits = (catalog.articles || []).filter(function (a) {
      var hay = [a.title, a.short_title, a.dek, a.week, (a.tags || []).join(" "), a.search_text || ""].join(" ").toLowerCase();
      return hay.indexOf(ql) !== -1;
    });

    els.viewLatest.hidden = true;
    els.viewRadar.hidden = true;
    els.viewArchive.hidden = true;
    els.viewSearch.hidden = false;
    els.searchCount.textContent = hits.length + " 篇匹配";
    if (hits.length === 0) {
      els.searchResults.innerHTML = '<div class="empty-state">未找到包含「' + esc(q) + '」的报告，试试换个关键词。</div>';
    } else {
      els.searchResults.innerHTML = hits.map(function (a) { return renderArticleCard(a, q); }).join("");
    }
  }

  /* Event Bindings */
  function bindEvents() {
    els.brandHome.addEventListener("click", function () {
      els.searchInput.value = "";
      els.searchClearBtn.hidden = true;
      els.searchBarWrap.hidden = true;
      els.searchToggleBtn.classList.remove("active");
      setTab("latest");
    });

    els.searchToggleBtn.addEventListener("click", function () {
      var willOpen = els.searchBarWrap.hidden;
      els.searchBarWrap.hidden = !willOpen;
      els.searchToggleBtn.classList.toggle("active", willOpen);
      if (willOpen) {
        els.searchInput.focus();
      } else {
        els.searchInput.value = "";
        els.searchClearBtn.hidden = true;
        setTab(activeTab);
      }
    });

    els.searchInput.addEventListener("input", function () {
      runSearch(els.searchInput.value);
    });

    els.searchClearBtn.addEventListener("click", function () {
      els.searchInput.value = "";
      els.searchClearBtn.hidden = true;
      els.searchInput.focus();
      setTab(activeTab);
    });

    els.settingsToggleBtn.addEventListener("click", function () {
      openSheet(els.settingsSheet, els.settingsBackdrop);
    });

    els.settingsBackdrop.addEventListener("click", function () {
      closeSheet(els.settingsSheet, els.settingsBackdrop);
    });
    els.watchBackdrop.addEventListener("click", function () {
      closeSheet(els.watchSheet, els.watchBackdrop);
    });

    document.querySelectorAll("[data-close-sheet]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-close-sheet");
        if (id === "settingsSheet") closeSheet(els.settingsSheet, els.settingsBackdrop);
        if (id === "watchSheet") closeSheet(els.watchSheet, els.watchBackdrop);
      });
    });

    document.querySelectorAll(".nav-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        els.searchInput.value = "";
        els.searchClearBtn.hidden = true;
        setTab(btn.getAttribute("data-tab"));
      });
    });

    document.querySelectorAll("#themeSeg button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyTheme(btn.getAttribute("data-theme-val"));
      });
    });

    document.querySelectorAll("#fontSeg button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        applyScale(btn.getAttribute("data-scale-val"));
      });
    });

    document.addEventListener("click", function (ev) {
      var wBtn = ev.target.closest("[data-watch-id]");
      if (wBtn) {
        ev.preventDefault();
        openWatchDetail(wBtn.getAttribute("data-watch-id"));
        return;
      }
      var wf = ev.target.closest("[data-filter-week]");
      if (wf) {
        archiveWeek = wf.getAttribute("data-filter-week");
        renderArchiveFilters();
        renderArchiveList();
        return;
      }
      var tf = ev.target.closest("[data-filter-tag]");
      if (tf) {
        archiveTag = tf.getAttribute("data-filter-tag");
        renderArchiveFilters();
        renderArchiveList();
      }
    });

    /* Detect Google Sites iframe */
    var inIframe = false;
    try { inIframe = window.self !== window.top; } catch (e) { inIframe = true; }
    if (inIframe) {
      els.iframeCallout.hidden = false;
      els.openStandaloneLink.href = cfg.canonical_base_url || window.location.href;
    }

    /* PWA Install */
    window.addEventListener("beforeinstallprompt", function (e) {
      e.preventDefault();
      deferredPrompt = e;
      if (!inIframe) {
        els.pwaInstallGroup.hidden = false;
      }
    });

    els.pwaInstallBtn.addEventListener("click", function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      deferredPrompt.userChoice.then(function () {
        deferredPrompt = null;
        els.pwaInstallGroup.hidden = true;
      });
    });

    /* Register Service Worker */
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }
  }

  /* Init */
  function init() {
    var savedTheme = "light";
    var savedScale = "1";
    var savedTab = "latest";
    try {
      savedTheme = localStorage.getItem("insight_theme") || "light";
      savedScale = localStorage.getItem("insight_font_scale") || "1";
      savedTab = sessionStorage.getItem("insight_portal_tab") || "latest";
      if (savedTab === "radar") savedTab = "latest";
    } catch (e) {}

    applyTheme(savedTheme);
    applyScale(savedScale);
    bindEvents();

    fetch("data/catalog.json", { cache: "no-cache" })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        catalog = data;
        els.buildMetaFoot.textContent = "最近构建同步：" + (data.built_at || "-") + " · 已发布 " + (data.articles || []).length + " 篇";
        renderLatest();
        renderRadar();
        renderArchiveFilters();
        renderArchiveList();
        setTab(savedTab);
      })
      .catch(function () {
        els.latestList.innerHTML = '<div class="empty-state">加载报告目录失败，请下拉刷新重试。</div>';
      });
  }

  init();
})();
