(function () {
  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  /* Below this many excerpts a percentage misleads, so show the count and no rate. */
  var MIN_N = 30;
  var OUTLET_NAMES = { news: "News", tv: "Television", youtube: "YouTube", radio: "Radio" };
  var OUTLET_ORDER = ["news", "tv", "youtube", "radio"];
  var LANG_STATUS = {
    en: function (n) { return "Counting " + n + " English excerpts."; },
    es: function (n) { return "Counting " + n + " Spanish excerpts."; },
    pt: function (n) { return "Only " + n + " Portuguese excerpts are labeled. That is too few for rates, so the charts show counts."; }
  };
  var dataLang = "all";

  function fmt(n) {
    return (n || 0).toLocaleString();
  }

  /* rows: {label, value, detail, base}; base is the number of excerpts the rate divides by. */
  function bars(rows, suffix) {
    var few = function (r) { return r.base != null && r.base < MIN_N; };
    var max = rows.reduce(function (m, r) { return few(r) ? m : Math.max(m, r.value); }, 0) || 1;
    return rows.map(function (r) {
      var thin = few(r);
      var width = thin || !r.value ? 0 : Math.max(2, Math.round((r.value / max) * 100));
      return (
        '<div class="src-row' + (thin ? " src-row--few" : "") + '">' +
        '<div class="src-row__label"><strong>' + esc(r.label) + "</strong><span>" + esc(r.detail) + "</span></div>" +
        '<div class="src-row__track"><div class="src-row__fill" style="width:' + width + '%"></div></div>' +
        '<div class="src-row__pct">' + (thin ? "too few" : r.value.toFixed(2) + suffix) + "</div>" +
        "</div>"
      );
    }).join("");
  }

  function put(id, html) {
    var el = document.getElementById(id);
    if (el) el.innerHTML = html;
  }

  var OUTLETS = [
    ["news", "News", "GDELT news text. ActionGeo, the writing location, applies only here."],
    ["tv", "Television", "Television transcripts. No writing-location map."],
    ["youtube", "YouTube", "YouTube speech or description text. No writing-location map."],
    ["radio", "Radio", "Radio transcripts. The news-versus-radio tests on this page use this stream."]
  ];

  var TYPES = [
    ["institutional_news", "Institutional news", "A diocese, the Vatican, or a bishop’s office: appointments, events, statements, renovations. Little or no creed or moral teaching."],
    ["migration_politics", "Migration / politics", "Immigration, elections, church–state conflict, or a partisan frame around Catholicism."],
    ["moral_ethics", "Moral teaching", "A normative claim about life, dignity, honesty, or the option for the poor, without needing a named encyclical."],
    ["doctrine_sacrament", "Doctrine / sacrament", "Creed, sacraments, liturgy, or magisterial doctrine presented as teaching. The Mass, baptism, what the Church holds."],
    ["misunderstanding", "Misunderstanding", "A distorted, incomplete, or contradicted teaching. A flag for an educator, not a verdict of bad faith."],
    ["devotion_piety", "Devotion / popular piety", "Saints, Mary, rosary, pilgrimage, Guadalupe or Aparecida as devotion."],
    ["cst_papal", "Catholic social teaching / papal documents", "A named encyclical or an explicit CST theme: Laudato Si’, Fratelli Tutti, Aparecida, and the like."],
    ["evangelization_mission", "Evangelization / mission", "Mission, proclaiming the Gospel, or missionary discipleship as the main point."],
    ["other_unclear", "Other / unclear", "Too thin, or only a biography. Used when nothing else fits."]
  ];

  /* Every measured chart, for all languages (T itself) or for one language (T.by_language). */
  function renderData(T) {
    var one = dataLang !== "all";
    var D = one ? T.by_language[dataLang] : T;
    var n = D.n || 0;
    var hits = (D.content_counts && D.content_counts.misunderstanding) || 0;

    document.querySelectorAll("#mis-measured [data-when]").forEach(function (el) {
      el.hidden = (el.getAttribute("data-when") === "one") !== one;
    });
    document.querySelectorAll("#mis-data-lang [data-data-lang]").forEach(function (btn) {
      var on = btn.getAttribute("data-data-lang") === dataLang;
      btn.classList.toggle("is-on", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    put("mis-data-status", one ? LANG_STATUS[dataLang](fmt(n)) : "Counting all " + fmt(n) + " labeled excerpts.");

    var paragraphs = (D.dependence || {}).misunderstanding_paragraph || {};
    put("mis-source-bars", bars([
      { label: "All excerpts", value: n ? (100 * hits) / n : 0, detail: fmt(hits) + " of " + fmt(n), base: n }
    ].concat((D.outlet_rates || []).map(function (r) {
      var counted = r.hits != null ? r.hits : (paragraphs[r.outlet] || {}).hits;
      return {
        label: OUTLET_NAMES[r.outlet] || r.outlet,
        value: r.misunderstanding || 0,
        detail: fmt(counted) + " flags · n=" + fmt(r.n),
        base: r.n || 0
      };
    })), "%"));

    var outlets = D.outlet_counts || {};
    put("mis-outlet-bars", bars(OUTLETS.map(function (row) {
      var count = outlets[row[0]] || 0;
      return { label: row[1], value: n ? (100 * count) / n : 0, detail: row[2] + " · " + fmt(count) + " excerpts", base: n };
    }), "%"));

    put("mis-type-note",
      "Shares are of <strong>" + fmt(n) + "</strong> labeled excerpts. They do not add to 100%, because one paragraph can carry two types. “Institutional news” is not a newspaper section. It means the excerpt is about a Church office, appointment, event, or schedule, and it does not teach a doctrine.");
    put("mis-type-bars", bars(TYPES.map(function (row) {
      var count = (D.content_counts || {})[row[0]] || 0;
      return { label: row[1], value: n ? (100 * count) / n : 0, detail: row[2] + " · " + fmt(count) + " excerpts", base: n };
    }), "%"));

    var dep = D.dependence || {};
    var clus = dep.misunderstanding_cluster || {};
    put("mis-cluster-bars", bars(OUTLET_ORDER.filter(function (k) { return clus[k]; }).map(function (k) {
      var row = clus[k];
      return { label: OUTLET_NAMES[k], value: row.pct || 0, detail: fmt(row.hits) + " of " + fmt(row.n) + " groups", base: row.n || 0 };
    }), "%"));
    var test = dep.news_vs_radio_cluster || {};
    put("mis-cluster-note", one
      ? fmt(dep.n_paragraphs) + " paragraphs become " + fmt(dep.n_clusters) + " outlet-day groups. The outlet tests on this page were run on all languages together, not on this language alone."
      : fmt(dep.n_paragraphs) + " paragraphs become " + fmt(dep.n_clusters) +
        " outlet-day groups. News is about <strong>" +
        (test.ratio != null ? test.ratio.toFixed(1) : "?") +
        "×</strong> radio, and that gap " +
        (test.significant ? "still clears" : "does not clear") +
        " a 0.05 Fisher test. Television is as high as news once repeated paragraphs are grouped.");

    var fam = (T.family_contrast || []).filter(function (r) {
      return r.label === "misunderstanding";
    })[0];
    if (one) {
      put("mis-source-note", "These are paragraph rates for one language, without a significance test. The flag marks a passage for educator review. It is not a theologian’s verdict.");
    } else if (fam) {
      var placeBits = (T.misunderstanding_hotspots || []).map(function (r) {
        var dir = r.misunderstanding_pct > r.baseline_pct ? "above" : "below";
        return r.location + " " + r.misunderstanding_pct.toFixed(2) + "% (" + dir + " the news baseline)";
      });
      put("mis-source-note",
        "Paragraph rates, two-sided Fisher exact tests, Holm across the outlet family: news is higher than television (2.58%, odds ratio 0.75), YouTube (2.59%, odds ratio 0.75), and radio (about <strong>" +
        fam.ratio_a_over_b.toFixed(1) +
        "×</strong>, Holm " + esc(fam.stars || "") +
        "). Those television and YouTube gaps are paragraph tests. The grouping below is the dependence check. Among news writing locations: " +
        esc(placeBits.join("; ")) +
        ". The flag marks a passage for educator review. It is not a theologian’s verdict.");
    }

    var accRows = D.accuracy_counts || [];
    var scoredN = accRows.reduce(function (s, r) {
      return s + (r.score === 1 || r.score === 2 ? r.n || 0 : 0);
    }, 0);
    put("mis-accuracy-bars", bars(accRows.map(function (r) {
      var weight = "";
      if ((r.score === 1 || r.score === 2) && scoredN >= MIN_N) {
        weight = " · " + (100 * r.n / scoredN).toFixed(1) + "% of the inaccurate or partial scores";
      }
      return { label: r.label, value: r.pct || 0, detail: fmt(r.n) + " excerpts" + weight, base: n };
    }), "%"));

    var byType = (D.misunderstanding_by_content || []).map(function (r) {
      return {
        label: r.label,
        value: r.pct_within || 0,
        detail: fmt(r.misunderstanding_n) + " of " + fmt(r.n) + " in this type",
        base: r.n || 0
      };
    });
    put("mis-by-type-bars", bars(
      byType.filter(function (r) { return r.base >= MIN_N; })
        .concat(byType.filter(function (r) { return r.base < MIN_N; })),
      "%"
    ));

    var company = one ? D.company || [] : (T.types_together || []).concat(T.content_x_discourse || []).filter(function (r) {
      return r.a === "misunderstanding" || r.b === "misunderstanding";
    });
    company = company.slice().sort(function (a, b) { return b.lift - a.lift; }).slice(0, 5);
    put("mis-company-bars", company.length
      ? bars(company.map(function (r) {
          return {
            label: r.a === "misunderstanding" ? r.b : r.a,
            value: r.lift,
            detail: "n=" + fmt(r.n) + (r.stars ? " · " + r.stars : "")
          };
        }), "×")
      : '<p class="mis-note">No excerpt in this language carries the misunderstanding flag.</p>');
  }

  function boot() {
    var T = window.TRIAGE;
    var host = document.getElementById("mis-source-bars");
    if (!host || !T || host.dataset.ready === "1") return;
    host.dataset.ready = "1";

    var picker = document.getElementById("mis-data-lang");
    if (picker) {
      /* The header wraps to different heights; pin the toggle just below it. */
      var nav = document.querySelector(".nd-nav");
      var pin = function () {
        if (nav) picker.style.top = nav.offsetHeight + "px";
      };
      pin();
      window.addEventListener("resize", pin);
      document.addEventListener("viz:lang", pin);
      window.addEventListener("load", pin);
      picker.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-data-lang]");
        if (!btn) return;
        dataLang = btn.getAttribute("data-data-lang");
        renderData(T);
      });
    }
    renderData(T);

    var sev = "all";
    document.querySelectorAll(".mis-legend button[data-sev]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        sev = btn.getAttribute("data-sev");
        document.querySelectorAll(".mis-legend button[data-sev]").forEach(function (b) {
          b.classList.toggle("is-on", b === btn);
        });
        filterQuotes();
      });
    });

    var scopeHost = document.querySelector(".mis-legend [data-quote-scope]");
    if (scopeHost) {
      scopeHost.addEventListener("click", function (e) {
        var btn = e.target.closest("[data-scope]");
        if (btn && window.VizI18n) window.VizI18n.setQuoteScope(btn.getAttribute("data-scope"));
      });
    }

    var EMPTY = {
      es: "No Spanish quote in the labeled set matches this filter. Every Spanish quote flagged as a misunderstanding is scored clearly inaccurate.",
      pt: "No Portuguese quote matches this filter. The labeled Portuguese set is 10 passages, and none carries the misunderstanding flag.",
      en: "No English quote matches this filter.",
    };

    function filterQuotes() {
      var lang = window.VizI18n ? window.VizI18n.exampleLang() : "all";
      var total = 0;
      document.querySelectorAll(".mis-card").forEach(function (card) {
        var shown = 0;
        card.querySelectorAll(".mis-item").forEach(function (item) {
          var keep =
            (sev === "all" || item.querySelector(".sev--" + sev)) &&
            (lang === "all" || (item.getAttribute("data-lang") || "en") === lang);
          item.classList.toggle("is-hidden", !keep);
          if (keep) shown += 1;
        });
        card.classList.toggle("is-hidden", shown === 0);
        total += shown;
      });
      var empty = document.getElementById("mis-empty");
      if (empty) {
        empty.hidden = total > 0;
        empty.textContent = total > 0 ? "" : EMPTY[lang] || EMPTY.en;
      }
      if (scopeHost && window.VizI18n) scopeHost.innerHTML = window.VizI18n.scopeButtonsHtml();
    }

    document.addEventListener("viz:lang", filterQuotes);
    filterQuotes();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  window.addEventListener("load", boot);
})();
