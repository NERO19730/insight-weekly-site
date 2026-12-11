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
    viewArchive: document.getElementById("viewArchive"),
    issueBanner: document.getElementById("issueBanner"),
    weeklyHeroSlot: document.getElementById("weeklyHeroSlot"),
    latestCount: document.getElementById("latestCount"),
    latestList: document.getElementById("latestList"),
    weekFilterRow: document.getElementById("weekFilterRow"),
    tagFilterRow: document.getElementById("tagFilterRow"),
    archiveCount: document.getElementById("archiveCount"),
    archiveList: document.getElementById("archiveList"),
    settingsBackdrop: document.getElementById("settingsBackdrop"),
    settingsSheet: document.getElementById("settingsSheet"),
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
      meta.setAttribute("content", isDark ? (cfg.theme_color_dark || "#141311") : (cfg.theme_color_light || "#F9F8F5"));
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
    if (tab !== "latest" && tab !== "archive") tab = "latest";
    activeTab = tab;
    try { sessionStorage.setItem("insight_portal_tab", tab); } catch (e) {}
    els.viewSearch.hidden = true;
    els.viewLatest.hidden = tab !== "latest";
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
  function renderArticleCard(item, query, isLead) {
    var kindBadge = item.kind === "weekly" ? '<span class="kind-pill">周度总报</span>' : "";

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

    var cls = "article-card" + (coverHtml ? " has-cover" : "") + (isLead && coverHtml ? " lead-card" : "");

    return (
      '<article class="' + cls + '">' +
        coverHtml +
        '<div class="ac-body">' +
        '<div class="ac-top">' +
          '<span class="ac-week">' + esc(weekLabel) + "</span>" +
          kindBadge +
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
      els.latestList.innerHTML = eventReports.map(function (a, idx) {
        return renderArticleCard(a, "", idx === 0);
      }).join("");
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
      els.archiveList.innerHTML = list.map(function (a, idx) {
        return renderArticleCard(a, "", list.length === 1 && idx === 0);
      }).join("");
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
    els.viewArchive.hidden = true;
    els.viewSearch.hidden = false;
    els.searchCount.textContent = hits.length + " 篇匹配";
    if (hits.length === 0) {
      els.searchResults.innerHTML = '<div class="empty-state">未找到包含「' + esc(q) + '」的报告，试试换个关键词。</div>';
    } else {
      els.searchResults.innerHTML = hits.map(function (a) { return renderArticleCard(a, q, false); }).join("");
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

    document.querySelectorAll("[data-close-sheet]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (btn.getAttribute("data-close-sheet") === "settingsSheet") {
          closeSheet(els.settingsSheet, els.settingsBackdrop);
        }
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

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !els.settingsSheet.hidden) {
        closeSheet(els.settingsSheet, els.settingsBackdrop);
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
      if (savedTab !== "latest" && savedTab !== "archive") savedTab = "latest";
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
