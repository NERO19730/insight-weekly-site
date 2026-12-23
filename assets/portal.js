(function () {
  "use strict";

  var cfg = window.__SITE_CONFIG__ || {};
  var catalog = null;
  var activeTab = "features";
  var filterWeek = "all";
  var filterTag = "all";
  var deferredPrompt = null;

  var els = {
    brandHome: document.getElementById("brandHome"),
    refreshBtn: document.getElementById("refreshBtn"),
    searchToggleBtn: document.getElementById("searchToggleBtn"),
    settingsToggleBtn: document.getElementById("settingsToggleBtn"),
    ptrIndicator: document.getElementById("ptrIndicator"),
    ptrIcon: document.getElementById("ptrIcon"),
    ptrText: document.getElementById("ptrText"),
    searchBarWrap: document.getElementById("searchBarWrap"),
    searchInput: document.getElementById("searchInput"),
    searchClearBtn: document.getElementById("searchClearBtn"),
    viewSearch: document.getElementById("viewSearch"),
    searchCount: document.getElementById("searchCount"),
    searchResults: document.getElementById("searchResults"),
    viewFeatures: document.getElementById("viewFeatures"),
    viewWeekly: document.getElementById("viewWeekly"),
    issueBanner: document.getElementById("issueBanner"),
    weeklySpotlightSlot: document.getElementById("weeklySpotlightSlot"),
    featuresCount: document.getElementById("featuresCount"),
    filterToggleBtn: document.getElementById("filterToggleBtn"),
    filterBadge: document.getElementById("filterBadge"),
    activeFilterBar: document.getElementById("activeFilterBar"),
    filterPanel: document.getElementById("filterPanel"),
    weekFilterRow: document.getElementById("weekFilterRow"),
    tagFilterRow: document.getElementById("tagFilterRow"),
    featuresList: document.getElementById("featuresList"),
    weeklyBanner: document.getElementById("weeklyBanner"),
    weeklyCount: document.getElementById("weeklyCount"),
    weeklyList: document.getElementById("weeklyList"),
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

  function safeUrl(raw, fallback) {
    var u = String(raw || "").trim();
    if (!u) return fallback || "#";
    if (/^(?:https:\/\/|mailto:|#|\.\.\/index\.html|\.\/|index\.html|reports\/|assets\/)/i.test(u)) {
      return u;
    }
    if (/^http:\/\//i.test(u) && /^(?:localhost|127\.0\.0\.1)$/i.test(window.location.hostname || "")) {
      return u;
    }
    return fallback || "#";
  }

  function scrubSearchQuery(q) {
    var s = String(q || "").trim();
    s = s
      .replace(/https?:\/\/\S+/gi, "[url]")
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
      .replace(/\b\d{7,}\b/g, "[num]");
    return s.length > 32 ? s.slice(0, 32) : s;
  }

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

  var searchTrackTimer = null;
  var lastTrackedQuery = "";
  var toastTimer = null;
  var isRefreshing = false;
  var lastFetchedAt = 0;

  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      els.toast.hidden = true;
    }, 2200);
  }

  function catalogSignature(data) {
    if (!data) return "";
    var arts = data.articles || [];
    var sp = data.spotlight || {};
    var firstId = arts[0] ? arts[0].id : "";
    return [data.built_at || "", arts.length, sp.week || "", sp.published_count || 0, firstId].join("|");
  }

  function applyCatalog(data) {
    catalog = data;
    var evCount = (data.articles || []).filter(function (a) { return a.kind === "event"; }).length;
    var wkCount = (data.articles || []).filter(function (a) { return a.kind === "weekly"; }).length;
    els.buildMetaFoot.textContent = "最近同步：" + (data.built_at || "-") + " · " + evCount + " 篇特稿 / " + wkCount + " 期周报";
    renderSpotlight();
    renderFeatureFilters();
    renderFeatures();
    renderWeekly();
    if (els.searchInput && els.searchInput.value.trim()) {
      runSearch(els.searchInput.value);
    }
  }

  function refreshCatalog(opts) {
    var manual = !!(opts && opts.manual);
    if (isRefreshing) return Promise.resolve(false);
    isRefreshing = true;
    if (manual && els.refreshBtn) {
      els.refreshBtn.classList.add("is-spinning");
    }
    var prevSig = catalogSignature(catalog);

    if ("serviceWorker" in navigator && navigator.serviceWorker.getRegistration) {
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg && reg.update) reg.update().catch(function () {});
      }).catch(function () {});
    }

    return fetch("data/catalog.json", { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        lastFetchedAt = Date.now();
        var nextSig = catalogSignature(data);
        var changed = prevSig !== nextSig;
        if (changed || !catalog) {
          applyCatalog(data);
        }
        if (manual) {
          showToast(changed ? "已更新至最新内容" : "已是最新内容");
        } else if (changed && prevSig) {
          showToast("已自动更新至最新内容");
        }
        return changed;
      })
      .catch(function () {
        if (manual) {
          showToast("刷新失败，请检查网络后重试");
        }
        return false;
      })
      .finally(function () {
        isRefreshing = false;
        if (els.refreshBtn) {
          els.refreshBtn.classList.remove("is-spinning");
        }
      });
  }

  function highlight(text, query) {
    var raw = String(text || "");
    if (!query) return esc(raw);
    var qEsc = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    var re = new RegExp(qEsc, "gi");
    var out = "";
    var lastIdx = 0;
    var m;
    while ((m = re.exec(raw)) !== null) {
      if (m[0].length === 0) {
        re.lastIndex++;
        continue;
      }
      out += esc(raw.slice(lastIdx, m.index));
      out += '<mark class="hl">' + esc(m[0]) + "</mark>";
      lastIdx = m.index + m[0].length;
    }
    out += esc(raw.slice(lastIdx));
    return out;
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
      meta.setAttribute("content", isDark ? (cfg.theme_color_dark || "#121211") : (cfg.theme_color_light || "#F7F6F2"));
    }
    document.querySelectorAll("#themeSeg button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-theme-val") === pref);
    });
  }

  if (window.matchMedia) {
    try {
      var darkMq = window.matchMedia("(prefers-color-scheme: dark)");
      var onSysThemeChange = function () {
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
    var pctEl = document.getElementById("fontScalePct");
    if (pctEl) {
      var num = parseFloat(val);
      pctEl.textContent = (isFinite(num) ? Math.round(num * 100) : 100) + "%";
    }
    document.querySelectorAll("#fontSeg button").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-scale-val") === val);
    });
  }

  function syncTrackingSegUi() {
    var enabled = true;
    try {
      if (typeof window.__WHATNOW_IS_TRACKING_ENABLED__ === "function") {
        enabled = window.__WHATNOW_IS_TRACKING_ENABLED__();
      } else {
        enabled = localStorage.getItem("whatnow_notrack") !== "1";
      }
    } catch (e) {}
    document.querySelectorAll("#trackSeg button").forEach(function (btn) {
      var val = btn.getAttribute("data-track-val");
      btn.classList.toggle("active", enabled ? val === "on" : val === "off");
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
  function setTab(tab, updateHash) {
    if (tab !== "features" && tab !== "weekly") tab = "features";
    activeTab = tab;
    try { sessionStorage.setItem("insight_portal_tab", tab); } catch (e) {}
    if (updateHash && window.history && window.history.replaceState) {
      try {
        window.history.replaceState(null, "", "#" + tab);
      } catch (e) {}
    }

    els.viewSearch.hidden = true;
    els.viewFeatures.hidden = tab !== "features";
    els.viewWeekly.hidden = tab !== "weekly";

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
  function renderArticleCard(item, query, isLead, showKindPill, source, pos) {
    var isWeekly = item.kind === "weekly";
    var kindBadge = "";
    if (showKindPill) {
      kindBadge = isWeekly
        ? '<span class="kind-pill weekly">周报速览</span>'
        : '<span class="kind-pill">深度特稿</span>';
    } else if (isWeekly) {
      kindBadge = '<span class="kind-pill weekly">周报速览</span>';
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

    var readLabel = item.read_minutes
      ? (isWeekly ? ("约 " + item.read_minutes + " 分钟速览") : ("约 " + item.read_minutes + " 分钟"))
      : "";
    var metaText = [item.date || "", readLabel].filter(Boolean).join(" · ");
    var weekLabel = isWeekly ? (item.week + " · 每周 TL;DR") : (item.week + " · #" + item.event_no);
    var ctaText = isWeekly ? "打开交互周报 →" : "阅读特稿 →";

    var safeItemUrl = safeUrl(item.url, "#");
    var coverHtml = item.cover
      ? '<a class="ac-cover-wrap" href="' + esc(safeItemUrl) + '"><img class="ac-cover" src="' + esc(safeUrl(item.cover, "")) + '" alt="' + esc(item.short_title || item.title) + '" loading="lazy" /></a>'
      : "";

    var cls = "article-card"
      + (coverHtml ? " has-cover" : "")
      + (isLead && coverHtml ? " lead-card" : "")
      + (isWeekly ? " weekly-card" : "");

    return (
      '<article class="' + cls + '"' +
        ' data-article-id="' + esc(item.id || "") + '"' +
        ' data-article-title="' + esc(item.short_title || item.title || "") + '"' +
        ' data-article-kind="' + esc(item.kind || "event") + '"' +
        ' data-article-week="' + esc(item.week || "") + '"' +
        ' data-source="' + esc(source || activeTab) + '"' +
        ' data-pos="' + esc(pos || "") + '">' +
        coverHtml +
        '<div class="ac-body">' +
        '<div class="ac-top">' +
          '<span class="ac-week">' + esc(weekLabel) + "</span>" +
          kindBadge +
        "</div>" +
        '<a class="ac-link" href="' + esc(safeItemUrl) + '">' +
          '<h3 class="ac-title">' + highlight(item.title, query) + "</h3>" +
          '<p class="ac-dek">' + highlight(item.dek, query) + "</p>" +
        "</a>" +
        snippetHtml +
        (tagsHtml ? '<div class="ac-tags">' + tagsHtml + "</div>" : "") +
        '<div class="ac-foot">' +
          "<span>" + esc(metaText) + "</span>" +
          '<a class="ac-cta" href="' + esc(safeItemUrl) + '">' + ctaText + "</a>" +
        "</div>" +
        "</div>" +
      "</article>"
    );
  }

  /* Render Current-Week Spotlight (Strictly Current Week Only, Never Next Week) */
  function renderSpotlight() {
    var sp = catalog && catalog.spotlight;
    if (!els.weeklySpotlightSlot) return;
    if (!sp || !Array.isArray(sp.items) || sp.items.length === 0) {
      els.weeklySpotlightSlot.innerHTML = "";
      return;
    }

    var collapsed = false;
    try {
      collapsed = sessionStorage.getItem("insight_spotlight_collapsed") === "1";
    } catch (e) {}

    var rowsHtml = sp.items.map(function (it) {
      var isLive = it.status === "published" && it.url;
      var scheduleLabel = it.planned_date || it.date_label || "排期中";
      var statusHtml = isLive
        ? '<span class="sp-status live">立即阅读 →</span>'
        : '<span class="sp-status planned">' + esc(scheduleLabel) + "</span>";
      var displayTopic = it.topic || it.title;
      var inner =
        '<span class="sp-topic">' + esc(displayTopic) + "</span>" +
        statusHtml;

      if (isLive) {
        return '<a class="sp-row is-live" href="' + esc(safeUrl(it.url, "#")) + '" data-sp-week="' + esc(sp.week || "") + '" data-sp-kind="' + esc(it.kind || "event") + '" data-sp-no="' + esc(it.event_no || "") + '" data-sp-topic="' + esc(displayTopic) + '">' + inner + "</a>";
      }
      return '<div class="sp-row is-planned">' + inner + "</div>";
    }).join("");

    var wkRowHtml = "";
    if (sp.weekly_item) {
      var wi = sp.weekly_item;
      var wiLive = wi.status === "published" && wi.url;
      var wiSchedule = wi.date_label || "周日";
      var wiStatus = wiLive
        ? '<span class="sp-status live">立即阅读 →</span>'
        : '<span class="sp-status planned">' + esc(wiSchedule) + "</span>";
      var wiInner =
        '<span class="sp-topic">' + esc(wi.topic) + "</span>" +
        wiStatus;
      wkRowHtml = wiLive
        ? '<a class="sp-row sp-row-weekly is-live" href="' + esc(safeUrl(wi.url, "#")) + '" data-sp-week="' + esc(sp.week || "") + '" data-sp-kind="weekly" data-sp-no="weekly" data-sp-topic="' + esc(wi.topic) + '">' + wiInner + "</a>"
        : '<div class="sp-row sp-row-weekly is-planned">' + wiInner + "</div>";
    }

    var progText = sp.published_count >= sp.total_count
      ? (sp.total_count + " / " + sp.total_count + " 已上线")
      : (sp.published_count + " / " + sp.total_count + " 已上线 · 其余排期中");

    els.weeklySpotlightSlot.innerHTML =
      '<div class="spotlight-card' + (collapsed ? " is-collapsed" : "") + '" id="spotlightCard">' +
        '<div class="sp-head">' +
          '<div class="sp-head-left">' +
            '<span class="sp-badge">本周看点</span>' +
            '<span class="sp-range">' + esc(sp.date_range) + " · " + esc(sp.week) + "</span>" +
          "</div>" +
          '<div class="sp-head-right">' +
            '<span class="sp-progress">' + esc(progText) + "</span>" +
            '<button type="button" class="sp-toggle" id="spToggleBtn" aria-expanded="' + (collapsed ? "false" : "true") + '">' +
              (collapsed ? "展开 ▾" : "收起 ▴") +
            "</button>" +
          "</div>" +
        "</div>" +
        '<div class="sp-list" id="spList"' + (collapsed ? " hidden" : "") + ">" +
          rowsHtml +
          wkRowHtml +
        "</div>" +
      "</div>";

    var toggleBtn = document.getElementById("spToggleBtn");
    var spList = document.getElementById("spList");
    var spCard = document.getElementById("spotlightCard");
    if (toggleBtn && spList && spCard) {
      toggleBtn.addEventListener("click", function () {
        var nowHidden = !spList.hidden;
        spList.hidden = nowHidden;
        spCard.classList.toggle("is-collapsed", nowHidden);
        toggleBtn.setAttribute("aria-expanded", nowHidden ? "false" : "true");
        toggleBtn.textContent = nowHidden ? "展开 ▾" : "收起 ▴";
        try { sessionStorage.setItem("insight_spotlight_collapsed", nowHidden ? "1" : "0"); } catch (e) {}
      });
    }
  }

  /* Render Tab 1: Features (Single-Event Reports) */
  function renderFeatureFilters() {
    if (!catalog) return;
    var weeks = ["all"].concat(catalog.weeks || []);
    els.weekFilterRow.innerHTML = weeks.map(function (w) {
      var label = w === "all" ? "全部周次" : w;
      return '<button type="button" class="filter-chip ' + (filterWeek === w ? "active" : "") + '" data-filter-week="' + esc(w) + '">' + esc(label) + "</button>";
    }).join("");

    var tags = ["all"].concat(catalog.tags || []);
    els.tagFilterRow.innerHTML = tags.map(function (t) {
      var label = t === "all" ? "全部领域" : t;
      return '<button type="button" class="filter-chip ' + (filterTag === t ? "active" : "") + '" data-filter-tag="' + esc(t) + '">' + esc(label) + "</button>";
    }).join("");

    var activeCount = (filterWeek !== "all" ? 1 : 0) + (filterTag !== "all" ? 1 : 0);
    if (activeCount > 0) {
      els.filterBadge.textContent = String(activeCount);
      els.filterBadge.hidden = false;
      els.filterToggleBtn.classList.add("has-active");

      var pills = [];
      if (filterWeek !== "all") {
        pills.push('<button type="button" class="active-pill" data-clear-week="1">' + esc(filterWeek) + ' &times;</button>');
      }
      if (filterTag !== "all") {
        pills.push('<button type="button" class="active-pill" data-clear-tag="1">' + esc(filterTag) + ' &times;</button>');
      }
      pills.push('<button type="button" class="clear-all-link" data-clear-all="1">重置筛选</button>');
      els.activeFilterBar.innerHTML = pills.join("");
      els.activeFilterBar.hidden = false;
    } else {
      els.filterBadge.hidden = true;
      els.filterToggleBtn.classList.remove("has-active");
      els.activeFilterBar.hidden = true;
      els.activeFilterBar.innerHTML = "";
    }
  }

  function renderFeatures() {
    if (!catalog) return;
    var weeks = catalog.weeks || [];
    var latestWeek = weeks[0] || "-";
    var allEvents = (catalog.articles || []).filter(function (a) { return a.kind === "event"; });

    els.issueBanner.innerHTML =
      '<span class="issue-pill">最新刊期 ' + esc(latestWeek) + "</span>" +
      "<span>共收录 " + allEvents.length + " 篇深度特稿</span>";

    var list = allEvents.filter(function (a) {
      var okWeek = filterWeek === "all" || a.week === filterWeek;
      var okTag = filterTag === "all" || (a.tags || []).indexOf(filterTag) !== -1;
      return okWeek && okTag;
    });

    els.featuresCount.textContent = list.length + " 篇";
    if (list.length === 0) {
      els.featuresList.innerHTML = '<div class="empty-state">当前筛选条件下暂无已成稿特稿，试试切换周次或领域。</div>';
    } else {
      els.featuresList.innerHTML = list.map(function (a, idx) {
        var useLead = idx === 0 && (list.length % 2 === 1);
        return renderArticleCard(a, "", useLead, false, "features", idx + 1);
      }).join("");
    }
  }

  /* Render Tab 2: Weekly TL;DR Briefings */
  function renderWeekly() {
    if (!catalog) return;
    var weeklyReports = (catalog.articles || []).filter(function (a) { return a.kind === "weekly"; });
    var latestWeek = (weeklyReports[0] && weeklyReports[0].week) || ((catalog.weeks || [])[0] || "-");

    els.weeklyBanner.innerHTML =
      '<span class="issue-pill">WEEKLY TL;DR · ' + esc(latestWeek) + "</span>" +
      "<span>已归档 " + weeklyReports.length + " 期交互周报</span>";

    els.weeklyCount.textContent = weeklyReports.length + " 期";
    if (weeklyReports.length === 0) {
      els.weeklyList.innerHTML = '<div class="empty-state">本周 TL;DR 周报将于周日 09:00 生成上线，敬请稍候。</div>';
    } else {
      els.weeklyList.innerHTML = weeklyReports.map(function (a, idx) {
        return renderArticleCard(a, "", idx === 0, false, "weekly", idx + 1);
      }).join("");
    }
  }

  function runSearch(raw) {
    var q = (raw || "").trim();
    els.searchClearBtn.hidden = !q;
    if (!q) {
      setTab(activeTab, false);
      return;
    }
    if (!catalog) return;
    var ql = q.toLowerCase();
    var hits = (catalog.articles || []).filter(function (a) {
      var hay = [a.title, a.short_title, a.dek, a.week, (a.tags || []).join(" "), a.search_text || ""].join(" ").toLowerCase();
      return hay.indexOf(ql) !== -1;
    });

    els.viewFeatures.hidden = true;
    els.viewWeekly.hidden = true;
    els.viewSearch.hidden = false;
    els.searchCount.textContent = hits.length + " 篇匹配";
    if (hits.length === 0) {
      els.searchResults.innerHTML = '<div class="empty-state">未找到包含「' + esc(q) + '」的内容，试试换个关键词。</div>';
    } else {
      els.searchResults.innerHTML = hits.map(function (a, idx) {
        return renderArticleCard(a, q, false, true, "search", idx + 1);
      }).join("");
    }

    clearTimeout(searchTrackTimer);
    searchTrackTimer = setTimeout(function () {
      if (q && q !== lastTrackedQuery) {
        lastTrackedQuery = q;
        trackEvent("site_search", { query: scrubSearchQuery(q), query_len: q.length, hits: hits.length });
      }
    }, 800);
  }

  /* Event Bindings */
  function bindEvents() {
    function goHome() {
      els.searchInput.value = "";
      els.searchClearBtn.hidden = true;
      els.searchBarWrap.hidden = true;
      els.searchToggleBtn.classList.remove("active");
      setTab("features", true);
    }
    els.brandHome.addEventListener("click", goHome);
    els.brandHome.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        goHome();
      }
    });

    if (els.refreshBtn) {
      els.refreshBtn.addEventListener("click", function () {
        refreshCatalog({ manual: true });
      });
    }

    /* Auto-refresh when PWA returns to foreground */
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && Date.now() - lastFetchedAt > 60000) {
        refreshCatalog({ manual: false });
      }
    });

    window.addEventListener("pageshow", function (ev) {
      if (ev.persisted && Date.now() - lastFetchedAt > 60000) {
        refreshCatalog({ manual: false });
      }
    });

    /* Pull-to-Refresh for iOS standalone PWA & touch devices */
    if (els.ptrIndicator && els.ptrText && "ontouchstart" in window) {
      var ptrStartX = 0;
      var ptrStartY = 0;
      var ptrPulling = false;
      var ptrTriggered = false;
      var ptrDist = 0;
      var PTR_THRESHOLD = 58;
      var PTR_MAX = 88;
      var ptrArrowSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14"/><polyline points="19 12 12 19 5 12"/></svg>';
      var ptrSpinSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/></svg>';

      function resetPtr() {
        ptrPulling = false;
        ptrDist = 0;
        els.ptrIndicator.classList.add("is-settling");
        els.ptrIndicator.classList.remove("is-ready", "is-loading", "is-active");
        els.ptrIndicator.style.height = "0px";
        els.ptrIndicator.style.opacity = "0";
        if (els.ptrIcon) els.ptrIcon.innerHTML = ptrArrowSvg;
        els.ptrText.textContent = "下拉刷新";
      }

      document.addEventListener("touchstart", function (ev) {
        if (ptrTriggered || isRefreshing) return;
        if (ev.touches.length !== 1) return;
        if (window.scrollY > 0) return;
        if (els.settingsSheet && !els.settingsSheet.hidden) return;
        ptrStartX = ev.touches[0].clientX;
        ptrStartY = ev.touches[0].clientY;
        ptrPulling = true;
        ptrDist = 0;
        els.ptrIndicator.classList.remove("is-settling");
      }, { passive: true });

      document.addEventListener("touchmove", function (ev) {
        if (!ptrPulling || ptrTriggered) return;
        if (window.scrollY > 0) {
          ptrPulling = false;
          return;
        }
        var dx = ev.touches[0].clientX - ptrStartX;
        var dy = ev.touches[0].clientY - ptrStartY;
        if (dy <= 0) {
          if (ptrDist > 0) resetPtr();
          return;
        }
        if (Math.abs(dx) > Math.abs(dy) && ptrDist === 0) {
          ptrPulling = false;
          return;
        }
        if (dy > 8) {
          ev.preventDefault();
          ptrDist = Math.min(PTR_MAX, (dy - 8) * 0.48);
          els.ptrIndicator.classList.add("is-active");
          els.ptrIndicator.style.height = ptrDist + "px";
          els.ptrIndicator.style.opacity = String(Math.min(1, ptrDist / 36));
          var ready = ptrDist >= PTR_THRESHOLD;
          els.ptrIndicator.classList.toggle("is-ready", ready);
          els.ptrText.textContent = ready ? "松手立即刷新" : "下拉刷新";
        }
      }, { passive: false });

      function endPtr() {
        if (!ptrPulling) return;
        ptrPulling = false;
        if (ptrDist >= PTR_THRESHOLD && !ptrTriggered) {
          ptrTriggered = true;
          els.ptrIndicator.classList.add("is-settling", "is-loading", "is-active");
          els.ptrIndicator.classList.remove("is-ready");
          els.ptrIndicator.style.height = "42px";
          els.ptrIndicator.style.opacity = "1";
          if (els.ptrIcon) els.ptrIcon.innerHTML = ptrSpinSvg;
          els.ptrText.textContent = "正在刷新…";
          refreshCatalog({ manual: true }).finally(function () {
            setTimeout(function () {
              ptrTriggered = false;
              resetPtr();
            }, 260);
          });
        } else {
          resetPtr();
        }
      }

      document.addEventListener("touchend", endPtr, { passive: true });
      document.addEventListener("touchcancel", endPtr, { passive: true });
    }

    els.searchToggleBtn.addEventListener("click", function () {
      var willOpen = els.searchBarWrap.hidden;
      els.searchBarWrap.hidden = !willOpen;
      els.searchToggleBtn.classList.toggle("active", willOpen);
      if (willOpen) {
        els.searchInput.focus();
      } else {
        els.searchInput.value = "";
        els.searchClearBtn.hidden = true;
        setTab(activeTab, false);
      }
    });

    els.searchInput.addEventListener("input", function () {
      runSearch(els.searchInput.value);
    });

    els.searchClearBtn.addEventListener("click", function () {
      els.searchInput.value = "";
      els.searchClearBtn.hidden = true;
      els.searchInput.focus();
      setTab(activeTab, false);
    });

    els.filterToggleBtn.addEventListener("click", function () {
      var willOpen = els.filterPanel.hidden;
      els.filterPanel.hidden = !willOpen;
      els.filterToggleBtn.setAttribute("aria-expanded", willOpen ? "true" : "false");
      els.filterToggleBtn.classList.toggle("open", willOpen);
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
        var nextTab = btn.getAttribute("data-tab");
        var changed = nextTab !== activeTab;
        els.searchInput.value = "";
        els.searchClearBtn.hidden = true;
        setTab(nextTab, true);
        if (changed) {
          trackEvent("tab_switch", { tab: nextTab });
        }
      });
    });

    document.querySelectorAll("#themeSeg button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-theme-val");
        applyTheme(val);
        trackEvent("settings_change", { setting: "theme", value: val });
      });
    });

    document.querySelectorAll("#fontSeg button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var val = btn.getAttribute("data-scale-val");
        applyScale(val);
        trackEvent("settings_change", { setting: "font_scale", value: val });
      });
    });

    document.querySelectorAll("#trackSeg button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var enable = btn.getAttribute("data-track-val") === "on";
        if (typeof window.__WHATNOW_SET_TRACKING__ === "function") {
          window.__WHATNOW_SET_TRACKING__(enable);
        } else {
          try {
            if (enable) localStorage.removeItem("whatnow_notrack");
            else localStorage.setItem("whatnow_notrack", "1");
          } catch (e) {}
        }
        syncTrackingSegUi();
        showToast(enable ? "已开启匿名阅读统计（刷新后生效）" : "已关闭本设备的统计追踪");
      });
    });

    document.addEventListener("click", function (ev) {
      var cardLink = ev.target.closest(".article-card a.ac-cover-wrap, .article-card a.ac-link, .article-card a.ac-cta");
      if (cardLink) {
        var cardEl = cardLink.closest(".article-card");
        if (cardEl) {
          trackEvent("card_click", {
            id: cardEl.getAttribute("data-article-id") || "",
            title: cardEl.getAttribute("data-article-title") || "",
            kind: cardEl.getAttribute("data-article-kind") || "",
            week: cardEl.getAttribute("data-article-week") || "",
            source: cardEl.getAttribute("data-source") || "",
            pos: Number(cardEl.getAttribute("data-pos") || 0)
          });
        }
        return;
      }
      var spLink = ev.target.closest("a.sp-row.is-live");
      if (spLink) {
        trackEvent("spotlight_click", {
          week: spLink.getAttribute("data-sp-week") || "",
          kind: spLink.getAttribute("data-sp-kind") || "",
          event_no: spLink.getAttribute("data-sp-no") || "",
          topic: spLink.getAttribute("data-sp-topic") || ""
        });
        return;
      }
      var wf = ev.target.closest("[data-filter-week]");
      if (wf) {
        if (!catalog) return;
        filterWeek = wf.getAttribute("data-filter-week");
        renderFeatureFilters();
        renderFeatures();
        trackEvent("filter_change", { type: "week", value: filterWeek });
        return;
      }
      var tf = ev.target.closest("[data-filter-tag]");
      if (tf) {
        if (!catalog) return;
        filterTag = tf.getAttribute("data-filter-tag");
        renderFeatureFilters();
        renderFeatures();
        trackEvent("filter_change", { type: "tag", value: filterTag });
        return;
      }
      if (ev.target.closest("[data-clear-week]")) {
        if (!catalog) return;
        filterWeek = "all";
        renderFeatureFilters();
        renderFeatures();
        return;
      }
      if (ev.target.closest("[data-clear-tag]")) {
        if (!catalog) return;
        filterTag = "all";
        renderFeatureFilters();
        renderFeatures();
        return;
      }
      if (ev.target.closest("[data-clear-all]")) {
        if (!catalog) return;
        filterWeek = "all";
        filterTag = "all";
        renderFeatureFilters();
        renderFeatures();
      }
    });

    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !els.settingsSheet.hidden) {
        closeSheet(els.settingsSheet, els.settingsBackdrop);
      }
    });

    window.addEventListener("hashchange", function () {
      var h = (window.location.hash || "").replace(/^#/, "");
      if (h === "weekly" || h === "features") {
        setTab(h, false);
      }
    });

    /* Detect Google Sites iframe */
    var inIframe = false;
    try { inIframe = window.self !== window.top; } catch (e) { inIframe = true; }
    if (inIframe) {
      els.iframeCallout.hidden = false;
      els.openStandaloneLink.href = safeUrl(cfg.canonical_base_url, window.location.href);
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
    var initialTab = "features";
    var hashTab = (window.location.hash || "").replace(/^#/, "");
    try {
      savedTheme = localStorage.getItem("insight_theme") || "light";
      savedScale = localStorage.getItem("insight_font_scale") || "1";
      if (hashTab === "weekly" || hashTab === "features") {
        initialTab = hashTab;
      } else {
        var stored = sessionStorage.getItem("insight_portal_tab");
        if (stored === "weekly" || stored === "features") initialTab = stored;
      }
    } catch (e) {}

    applyTheme(savedTheme);
    applyScale(savedScale);
    syncTrackingSegUi();
    tagClarity("page_type", "portal");
    bindEvents();

    fetch("data/catalog.json", { cache: "no-store" })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        lastFetchedAt = Date.now();
        applyCatalog(data);
        setTab(initialTab, false);
      })
      .catch(function () {
        els.featuresList.innerHTML = '<div class="empty-state">加载目录失败，请下拉或点击右上角刷新重试。</div>';
      });
  }

  init();
})();
