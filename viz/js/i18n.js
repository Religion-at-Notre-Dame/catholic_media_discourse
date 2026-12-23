/* Site language (EN / ES / PT): translates page text from a dictionary and sets the quote language. */
(function () {
  var KEY = "viz-lang";
  var SCOPE_KEY = "viz-quote-scope";
  var LANGS = ["en", "es", "pt"];
  var INLINE = {
    A: 1, ABBR: 1, B: 1, BR: 1, CITE: 1, EM: 1, I: 1, MARK: 1, Q: 1, S: 1,
    SMALL: 1, SPAN: 1, STRONG: 1, SUB: 1, SUP: 1, TIME: 1, U: 1, TSPAN: 1,
  };
  var SKIP = {
    SCRIPT: 1, STYLE: 1, NOSCRIPT: 1, TEMPLATE: 1, TEXTAREA: 1, INPUT: 1,
    CODE: 1, PRE: 1, IMG: 1, CANVAS: 1, IFRAME: 1,
  };
  var ATTRS = ["title", "aria-label", "placeholder", "alt"];
  var NUM = /<\/?\d+\/?>|(\d[\d,.]*\d|\d)/g;

  var dicts = (window.VIZ_I18N = window.VIZ_I18N || {});
  var current = document.currentScript;
  var BASE = current && current.src ? current.src.replace(/[^/]*$/, "") : "../js/";
  var collectMode = /[?&]i18n=collect\b/.test(location.search);

  function readLang() {
    var q = (location.search.match(/[?&]lang=(en|es|pt)\b/) || [])[1];
    if (q) {
      try { localStorage.setItem(KEY, q); } catch (e) { /* private mode */ }
      return q;
    }
    try {
      var s = localStorage.getItem(KEY);
      if (LANGS.indexOf(s) >= 0) return s;
    } catch (e) { /* private mode */ }
    return "en";
  }

  var lang = readLang();
  var missing = {};
  var collected = {};
  var observer = null;
  var originalTitle = null;

  document.documentElement.setAttribute("lang", lang);
  if (lang !== "en" && !collectMode) document.documentElement.classList.add("i18n-pending");

  function keyOf(text) {
    return text.replace(/\s+/g, " ").trim().replace(NUM, function (m, num) {
      return num ? "{#}" : m;
    });
  }

  function numbersIn(text) {
    var out = [];
    text.replace(NUM, function (m, num) {
      if (num) out.push(num);
      return m;
    });
    return out;
  }

  function lookup(text, quiet) {
    var key = keyOf(text);
    if (!key || !/[A-Za-z]/.test(key.replace(/<\/?\d+\/?>/g, ""))) return null;
    if (collectMode) {
      collected[key] = 1;
      return null;
    }
    if (lang === "en") return null;
    var d = dicts[lang];
    if (!d) return null;
    var out = d[key];
    if (out == null) {
      if (!quiet) missing[key] = 1;
      return null;
    }
    var nums = numbersIn(text);
    var i = 0;
    return out.replace(/\{#(\d*)\}/g, function (_, n) {
      if (n) return nums[Number(n) - 1] || "";
      return i < nums.length ? nums[i++] : "";
    });
  }

  /* Whole string first; otherwise translate the known pieces of an "a · b · c" line. */
  function lookupText(text) {
    var parts = text.split(/(\s+·\s+|^\s*·\s+|\s+·\s*$)/);
    if (parts.length < 2 || collectMode || lang === "en") return lookup(text);
    var whole = lookup(text, true);
    if (whole != null) return whole;
    var hit = false;
    var out = parts.map(function (part) {
      var tr = lookup(part);
      if (tr == null) return part;
      hit = true;
      return pad(part, tr);
    }).join("");
    return hit ? out.trim() : null;
  }

  function skipEl(el) {
    if (SKIP[el.tagName.toUpperCase()]) return true;
    if (el.getAttribute("translate") === "no") return true;
    if (el.classList && el.classList.contains("notranslate")) return true;
    return false;
  }

  function hasDirectText(el) {
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3 && /\S/.test(c.nodeValue)) return true;
    }
    return false;
  }

  function inlineOnly(el) {
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType !== 1) continue;
      if (!INLINE[c.tagName.toUpperCase()] || c.id || skipEl(c)) return false;
      if (!inlineOnly(c)) return false;
    }
    return true;
  }

  function serialize(el, list) {
    var out = "";
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        out += c.__i18n && c.__i18n.shown === c.nodeValue ? c.__i18n.orig : c.nodeValue;
      }
      else if (c.nodeType === 1) {
        var k = list.length;
        list.push(c);
        if (c.tagName.toUpperCase() === "BR") out += "<" + k + "/>";
        else out += "<" + k + ">" + serialize(c, list) + "</" + k + ">";
      }
    }
    return out;
  }

  /* "<b>Chile</b> elevates <b>Mission</b>" -> "<0></0> elevates <1></1>", so one entry covers every name. */
  function skeleton(el, list) {
    var out = "";
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) out += c.nodeValue;
      else if (c.nodeType === 1) {
        out += "<" + list.length + "></" + list.length + ">";
        list.push(c);
      }
    }
    return out;
  }

  function build(str, list, deep) {
    var frag = document.createDocumentFragment();
    var stack = [frag];
    var re = /<(\/?)(\d+)(\/?)>/g;
    var last = 0;
    var m;
    function text(t) {
      if (t) stack[stack.length - 1].appendChild(document.createTextNode(t));
    }
    while ((m = re.exec(str))) {
      text(str.slice(last, m.index));
      last = re.lastIndex;
      var src = list[Number(m[2])];
      if (!src) continue;
      if (m[1]) {
        if (stack.length > 1) stack.pop();
      } else {
        var el = src.cloneNode(!!deep);
        stack[stack.length - 1].appendChild(el);
        if (!m[3] && el.tagName.toUpperCase() !== "BR") stack.push(el);
      }
    }
    text(str.slice(last));
    return frag;
  }

  function sameNodes(a, b) {
    if (!b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function setChildren(el, nodes) {
    while (el.firstChild) el.removeChild(el.firstChild);
    nodes.forEach(function (n) { el.appendChild(n); });
  }

  function pad(raw, tr) {
    return (/^\s/.test(raw) ? " " : "") + tr + (/\s$/.test(raw) ? " " : "");
  }

  function translateUnit(el) {
    var now = Array.prototype.slice.call(el.childNodes);
    var st = el.__i18n;
    if (!st || !sameNodes(now, st.shown)) {
      var found = [];
      st = el.__i18n = { orig: now, shown: now, list: found, raw: serialize(el, found), lang: "en" };
      st.skelList = [];
      st.skel = found.length ? skeleton(el, st.skelList) : null;
    }
    var tr = lookup(st.raw, st.list.length > 0);
    var deep = tr == null && st.skel != null && !collectMode;
    if (deep) tr = lookup(st.skel, true);
    if (tr == null) {
      if (st.shown !== st.orig) {
        setChildren(el, st.orig);
        st.shown = st.orig;
        st.lang = "en";
      }
      return false;
    }
    if (st.lang === lang && st.shown !== st.orig) return true;
    var list = deep ? st.skelList : st.list;
    var nodes = Array.prototype.slice.call(build(pad(st.raw, tr), list, deep).childNodes);
    setChildren(el, nodes);
    if (deep) nodes.forEach(walk);
    st.shown = nodes;
    st.lang = lang;
    return true;
  }

  function translateText(node) {
    var st = node.__i18n;
    if (!st || node.nodeValue !== st.shown) {
      st = node.__i18n = { orig: node.nodeValue, shown: node.nodeValue };
    }
    if (!/\S/.test(st.orig)) return;
    var tr = lookupText(st.orig);
    var next = tr == null ? st.orig : pad(st.orig, tr);
    if (node.nodeValue !== next) node.nodeValue = next;
    st.shown = next;
  }

  function translateAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      if (!el.hasAttribute(name)) continue;
      var val = el.getAttribute(name);
      var store = el.__i18nAttr || (el.__i18nAttr = {});
      var st = store[name];
      if (!st || val !== st.shown) st = store[name] = { orig: val, shown: val };
      var tr = lookup(st.orig);
      var next = tr == null ? st.orig : tr;
      if (val !== next) el.setAttribute(name, next);
      st.shown = next;
    }
  }

  /* <img data-i18n-logo src="x.png"> shows x.es.svg or x.pt.svg (tools/build_localized_logos.py). */
  function swapLogo(el) {
    if (!el.hasAttribute("data-i18n-logo") || collectMode) return;
    var base = el.__logoSrc || (el.__logoSrc = el.getAttribute("src"));
    var next = lang === "en" ? base : base.replace(/\.\w+$/, "." + lang + ".svg");
    if (el.getAttribute("src") !== next) el.setAttribute("src", next);
  }

  function walk(el) {
    if (!el || el.nodeType !== 1) return;
    if (/^(IMG|INPUT|TEXTAREA)$/i.test(el.tagName) && el.getAttribute("translate") !== "no") {
      translateAttrs(el);
      swapLogo(el);
      return;
    }
    if (skipEl(el)) return;
    translateAttrs(el);
    if (hasDirectText(el) && inlineOnly(el) && (translateUnit(el) || collectMode)) {
      el.querySelectorAll("*").forEach(translateAttrs);
      return;
    }
    for (var c = el.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) translateText(c);
      else if (c.nodeType === 1) walk(c);
    }
  }

  function skippedByAncestor(el) {
    for (var p = el; p && p.nodeType === 1; p = p.parentNode) {
      if (skipEl(p)) return true;
    }
    return false;
  }

  function translateTitle() {
    if (originalTitle == null) originalTitle = document.title;
    var tr = lookup(originalTitle);
    document.title = tr == null ? originalTitle : tr;
  }

  function stampHref(href) {
    if (!href || /^(https?:|mailto:|tel:|javascript:)/i.test(href) || href.charAt(0) === "#") return href;
    var hash = "";
    var cut = href.indexOf("#");
    if (cut >= 0) {
      hash = href.slice(cut);
      href = href.slice(0, cut);
    }
    var q = href.indexOf("?");
    var path = q >= 0 ? href.slice(0, q) : href;
    var params = new URLSearchParams(q >= 0 ? href.slice(q + 1) : "");
    if (lang === "en") params.delete("lang");
    else params.set("lang", lang);
    var qs = params.toString();
    return path + (qs ? "?" + qs : "") + hash;
  }

  function rewriteLinks(root) {
    var scope = root && root.querySelectorAll ? root : document;
    scope.querySelectorAll("a[href]").forEach(function (a) {
      if (a.target === "_blank" && /^https?:/i.test(a.getAttribute("href") || "")) return;
      var href = a.getAttribute("href");
      var next = stampHref(href);
      if (next !== href) a.setAttribute("href", next);
    });
    scope.querySelectorAll("iframe[src]").forEach(function (frame) {
      var src = frame.getAttribute("src");
      var next = stampHref(src);
      if (next !== src) frame.setAttribute("src", next);
    });
  }

  function writeUrl() {
    if (collectMode || !window.history || !history.replaceState) return;
    try {
      var u = new URL(location.href);
      if (lang === "en") u.searchParams.delete("lang");
      else u.searchParams.set("lang", lang);
      var next = u.pathname + u.search + u.hash;
      var now = location.pathname + location.search + location.hash;
      if (next !== now) history.replaceState(null, "", next);
    } catch (e) { /* ignore */ }
  }

  function apply(root) {
    walk(root || document.body);
    if (!root) translateTitle();
    rewriteLinks(root || document);
    if (!root) writeUrl();
    if (observer) observer.takeRecords();
  }

  var queued = [];
  var scheduled = false;
  function flush() {
    scheduled = false;
    var roots = queued;
    queued = [];
    roots.forEach(function (el) {
      if (!el.isConnected || skippedByAncestor(el)) return;
      var unit = el;
      for (var p = el.parentNode; p && p.nodeType === 1 && p !== document.body; p = p.parentNode) {
        if (p.__i18n) unit = p;
      }
      walk(unit);
      rewriteLinks(unit);
    });
    if (observer) observer.takeRecords();
  }

  function observe() {
    if (observer || !window.MutationObserver) return;
    observer = new MutationObserver(function (records) {
      records.forEach(function (r) {
        var el = r.type === "characterData" ? r.target.parentNode : r.target;
        if (el && el.nodeType === 1) queued.push(el);
        if (r.type === "attributes" && (r.attributeName === "href" || r.attributeName === "src") && el && el.nodeType === 1) {
          rewriteLinks(el.parentNode || el);
        }
      });
      if (!scheduled && queued.length) {
        scheduled = true;
        (window.requestAnimationFrame || setTimeout)(flush);
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ["href", "src"],
    });
  }

  function loadDict(l, cb) {
    if (l === "en" || dicts[l]) return cb();
    var s = document.createElement("script");
    s.src = BASE + "i18n-" + l + ".js";
    s.onload = s.onerror = function () { cb(); };
    document.head.appendChild(s);
  }

  function paintButtons() {
    document.querySelectorAll("#lang-switch [data-lang], #nav-langs [data-lang]").forEach(function (btn) {
      var on = btn.getAttribute("data-lang") === lang;
      btn.classList.toggle("is-on", on);
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  function reveal() {
    document.documentElement.classList.remove("i18n-pending");
  }

  function setLang(next) {
    if (LANGS.indexOf(next) < 0 || next === lang) return;
    lang = next;
    try { localStorage.setItem(KEY, lang); } catch (e) { /* private mode */ }
    document.documentElement.setAttribute("lang", lang);
    paintButtons();
    writeUrl();
    loadDict(lang, function () {
      apply();
      document.dispatchEvent(new CustomEvent("viz:lang", { detail: { lang: lang } }));
    });
  }

  function quoteScope() {
    try { return sessionStorage.getItem(SCOPE_KEY) === "all" ? "all" : "lang"; } catch (e) { return "lang"; }
  }

  function setQuoteScope(scope) {
    try { sessionStorage.setItem(SCOPE_KEY, scope === "all" ? "all" : "lang"); } catch (e) { /* private mode */ }
    document.dispatchEvent(new CustomEvent("viz:lang", { detail: { lang: lang } }));
  }

  var QUOTE_NAMES = { en: "English quotes", es: "Spanish quotes", pt: "Portuguese quotes" };

  function scopeButtonsHtml() {
    var scope = quoteScope();
    return (
      '<button type="button" data-scope="lang" class="' + (scope === "lang" ? "is-on" : "") + '">' +
      QUOTE_NAMES[lang] +
      '</button><button type="button" data-scope="all" class="' + (scope === "all" ? "is-on" : "") + '">' +
      "All languages</button>"
    );
  }

  function collect() {
    collected = {};
    apply();
    return Object.keys(collected).sort();
  }

  window.VizI18n = {
    get lang() { return lang; },
    set: setLang,
    t: function (s) {
      var tr = lookup(s);
      return tr == null ? s : tr;
    },
    stampHref: stampHref,
    exampleLang: function () { return quoteScope() === "all" ? "all" : lang; },
    quoteScope: quoteScope,
    setQuoteScope: setQuoteScope,
    scopeButtonsHtml: scopeButtonsHtml,
    apply: apply,
    collect: collect,
    missing: function () { return Object.keys(missing).sort(); },
  };

  function syncNavHeight() {
    var nav = document.querySelector(".nd-nav");
    if (!nav) return;
    var h = Math.ceil(nav.getBoundingClientRect().height);
    if (h > 0) document.body.style.setProperty("--nav-h", h + "px");
  }

  function start() {
    paintButtons();
    syncNavHeight();
    window.addEventListener("resize", syncNavHeight);
    if (window.ResizeObserver) {
      var nav = document.querySelector(".nd-nav");
      if (nav) new ResizeObserver(syncNavHeight).observe(nav);
    }
    document.addEventListener("viz:lang", syncNavHeight);
    document.addEventListener("click", function (e) {
      var btn = e.target.closest && e.target.closest("#lang-switch [data-lang], #nav-langs [data-lang]");
      if (btn) setLang(btn.getAttribute("data-lang"));
    });
    loadDict(lang, function () {
      apply();
      observe();
      reveal();
      syncNavHeight();
      if (lang !== "en") document.dispatchEvent(new CustomEvent("viz:lang", { detail: { lang: lang } }));
    });
    setTimeout(reveal, 1500);
    if (collectMode) runCollect();
  }

  function runCollect() {
    var keys = {};
    function grab() {
      collect().forEach(function (k) { keys[k] = 1; });
    }
    function clickAll(sel, done) {
      var els = Array.prototype.slice.call(document.querySelectorAll(sel));
      var i = 0;
      (function next() {
        if (i >= els.length) return done();
        els[i++].click();
        setTimeout(function () { grab(); next(); }, 120);
      })();
    }
    function series(steps, done) {
      if (!steps.length) return done();
      steps[0](function () { series(steps.slice(1), done); });
    }
    function clicks(sel) {
      return function (done) { clickAll(sel, done); };
    }
    function eachPanel(done) {
      var n = document.querySelectorAll("[data-panel]").length;
      var steps = [];
      for (var i = 0; i < n; i++) {
        steps.push(clicks("[data-panel]:nth-child(" + (i + 1) + ")"));
        steps.push(clicks(".figboard-card, .figboard-bar"));
      }
      series(steps, done);
    }
    var label = [clicks(".chip"), clicks("#label-check"), clicks("#label-next")];
    setTimeout(function () {
      grab();
      series(
        [eachPanel, clicks(".mis-legend button"), clicks("[data-quote-scope] button")]
          .concat(label, label, label),
        function () {
          grab();
          var pre = document.createElement("pre");
          pre.id = "i18n-dump";
          pre.textContent = JSON.stringify(Object.keys(keys).sort());
          document.body.appendChild(pre);
        }
      );
    }, 1500);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
