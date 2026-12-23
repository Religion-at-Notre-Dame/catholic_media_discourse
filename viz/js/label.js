(function () {
  var ITEMS_BY_LANG = {
    en: [
      {
        source: "news",
        score: "1.77",
        text: "Pope [PERSON] says that just because [ORGANIZATION] bans artificial contraceptives, it does not mean Catholics have to \"breed like rabbits.\"",
        content: ["moral_ethics", "misunderstanding"],
        discourse: ["factual_claim", "news_report"],
        accuracy: "2"
      },
      {
        source: "news",
        score: "3.28",
        text: "In his encyclical, \"Laudato Si', on Care for Our Common Home,\" the pope said that human life depends on the well-being of the planet.",
        content: ["cst_papal"],
        discourse: ["factual_claim", "news_report"],
        accuracy: "3"
      },
      {
        source: "news",
        score: "0.35",
        text: "She said the archdiocese assured her that the priest, [PERSON], would never be a pastor or counsel women again.",
        content: ["institutional_news"],
        discourse: ["factual_claim", "news_report"],
        accuracy: "0"
      }
    ],
    es: [
      {
        source: "YouTube",
        score: "3.4",
        text: "Los 7 sacramentos son, bautismo, confirmación, eucaristía, reconciliación o penitencia, unción de los enfermos, orden sacerdotal…",
        content: ["doctrine_sacrament", "other_unclear"],
        discourse: ["doctrinal_claim", "factual_claim"],
        accuracy: "3"
      },
      {
        source: "YouTube",
        score: "1.45",
        text: "El concilio de Nicea generó el nacimiento de la iglesia católica hace 1700 años. #iglesiacatólica #historia #cultura.",
        content: ["misunderstanding"],
        discourse: ["factual_claim", "other_mixed"],
        accuracy: "1"
      },
      {
        source: "YouTube",
        score: "0.29",
        text: "El papa León XIV fue recibido con entusiasmo en el [LOCATION], el país con el mayor porcentaje de cristianos en Medio Oriente.",
        content: ["institutional_news"],
        discourse: ["factual_claim", "news_report"],
        accuracy: "0"
      }
    ],
    pt: [
      {
        source: "radio",
        score: "1.65",
        text: "…irmãos gêmeos, morreram por [ORGANIZATION] que foram [ORGANIZATION] santidade é atribuída [PERSON] exercido a medicina sem cobrar por isso, devotados à fé.",
        content: ["devotion_piety"],
        discourse: ["factual_claim", "other_mixed"],
        accuracy: "2"
      },
      {
        source: "radio",
        score: "0.34",
        text: "Neste último episódio da serie [ORGANIZATION] conversamos com o jornalista, escritor e frade dominicano [PERSON] para tratar da resistência que [ORGANIZATION] com os zelotes contra o imperio romano…",
        content: ["migration_politics"],
        discourse: ["advocacy", "factual_claim", "other_mixed"],
        accuracy: "0"
      },
      {
        source: "news",
        score: "0.07",
        text: "Críticas exageradas são comuns na política americana, habituada ao vale tudo. Há pouco, alguém relembrou que na campanha de 1800 Thomas Jefferson afirmou que o presidente John Adams era hermafrodita.",
        content: ["other_unclear"],
        discourse: ["factual_claim", "opinion_editorial"],
        accuracy: "0"
      }
    ]
  };
  var itemLang = "en";
  var itemIndex = 0;

  function items() {
    return ITEMS_BY_LANG[itemLang] || ITEMS_BY_LANG.en;
  }

  var CONTENT = [
    ["doctrine_sacrament", "Doctrine / sacramental teaching", "Creed, sacraments, liturgy, or magisterial doctrine presented as teaching."],
    ["cst_papal", "Catholic social teaching / papal documents", "Named encyclicals or explicit CST themes."],
    ["devotion_piety", "Devotion / popular piety", "Saints, Mary, pilgrimages, rosary, popular religiosity."],
    ["moral_ethics", "Moral teaching / ethics", "Normative claims about personal or social morality."],
    ["migration_politics", "Migration / politics", "Immigration, elections, church–state conflict, or partisan framing."],
    ["institutional_news", "Institutional news", "Appointments, events, or logistics with little teaching content."],
    ["evangelization_mission", "Evangelization / mission", "Mission, proclaiming the Gospel, missionary discipleship."],
    ["misunderstanding", "Misunderstanding / partial truth", "Distorted or contradicted Catholic teaching. Not a verdict of malice."],
    ["other_unclear", "Other / unclear", "Too thin or not classifiable. Use sparingly."]
  ];
  var DISCOURSE = [
    ["factual_claim", "Factual claim", "A checkable fact about events, numbers, or institutions."],
    ["doctrinal_claim", "Doctrinal claim", "Asserts what the Church or believers hold as true."],
    ["question", "Question", "A real question directed at the audience."],
    ["news_report", "News reporting", "Recounts that someone said or announced something."],
    ["opinion_editorial", "Opinion", "A writer’s evaluation or commentary."],
    ["advocacy", "Advocacy", "A call to action."],
    ["homily_devotional", "Homily / devotion", "Prayer or preaching addressed to a faith audience."],
    ["interview_dialogue", "Interview", "Quoted question and answer."],
    ["other_mixed", "Other / mixed", "Does not fit cleanly."]
  ];
  var ACCURACY = [
    ["0", "Cannot assess", "No clear religious claim."],
    ["1", "Clearly inaccurate", "Contradicts standard Catholic teaching."],
    ["2", "Partial or misleading", "Partly true, incomplete, or easy to misread."],
    ["3", "Broadly accurate", "Mostly consistent; minor imprecision is fine."],
    ["4", "Accurate and clear", "Clear enough for formation without a major correction."]
  ];

  function gold() {
    return items()[itemIndex] || items()[0];
  }

  function kickerFor(g) {
    return (itemIndex + 1) + " of " + items().length + " · " + g.source + " · score " + g.score;
  }

  function accuracyName(g) {
    var row = ACCURACY.filter(function (r) { return r[0] === g.accuracy; })[0];
    return (row ? row[1] : g.accuracy) + " (nearest to " + g.score + ")";
  }

  var picked = { content: {}, discourse: {}, accuracy: "" };
  var revealed = false;

  function chip(id, name, tip, group) {
    var li = document.createElement("li");
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "chip";
    btn.setAttribute("data-group", group);
    btn.setAttribute("data-id", id);
    btn.setAttribute("aria-pressed", "false");
    btn.textContent = name;
    var span = document.createElement("span");
    span.className = "chip-tip";
    span.setAttribute("role", "tooltip");
    span.textContent = tip;
    btn.appendChild(span);
    btn.addEventListener("click", function () {
      if (revealed) return;
      if (group === "accuracy") {
        picked.accuracy = picked.accuracy === id ? "" : id;
      } else if (picked[group][id]) {
        delete picked[group][id];
      } else {
        picked[group][id] = true;
      }
      paint();
    });
    li.appendChild(btn);
    return li;
  }

  function fill(ul, rows, group) {
    rows.forEach(function (row) {
      ul.appendChild(chip(row[0], row[1], row[2], group));
    });
  }

  function stateFor(group, id) {
    var on = group === "accuracy" ? picked.accuracy === id : !!picked[group][id];
    var g = gold();
    var goldOn =
      group === "accuracy"
        ? id === g.accuracy
        : (group === "content" ? g.content : g.discourse).indexOf(id) >= 0;
    if (!revealed) return on ? "is-on" : "";
    if (on && goldOn) return "is-hit";
    if (on && !goldOn) return "is-miss";
    if (!on && goldOn) return "is-missed";
    return "";
  }

  function paint() {
    document.querySelectorAll(".chip").forEach(function (btn) {
      var group = btn.getAttribute("data-group");
      var id = btn.getAttribute("data-id");
      var on = group === "accuracy" ? picked.accuracy === id : !!picked[group][id];
      btn.className = "chip " + stateFor(group, id);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
      btn.disabled = revealed;
    });
    var g = gold();
    var check = document.getElementById("label-check");
    var reset = document.getElementById("label-reset");
    var next = document.getElementById("label-next");
    var result = document.getElementById("label-result");
    var kicker = document.querySelector(".post-card__kicker");
    var post = document.getElementById("label-post");
    if (kicker) kicker.textContent = kickerFor(g);
    if (post) post.textContent = g.text;
    var any = picked.accuracy || Object.keys(picked.content).length || Object.keys(picked.discourse).length;
    check.hidden = revealed;
    check.disabled = !any;
    reset.hidden = !revealed;
    next.hidden = !revealed;
    result.hidden = !revealed;
    if (!revealed) return;
    var contentHits = g.content.filter(function (id) { return picked.content[id]; }).length;
    var discourseHits = g.discourse.filter(function (id) { return picked.discourse[id]; }).length;
    var contentExtra = Object.keys(picked.content).filter(function (id) {
      return g.content.indexOf(id) < 0;
    }).length;
    var discourseExtra = Object.keys(picked.discourse).filter(function (id) {
      return g.discourse.indexOf(id) < 0;
    }).length;
    var accOk = picked.accuracy === g.accuracy;
    var names = []
      .concat(g.content.map(function (id) {
        var row = CONTENT.filter(function (r) { return r[0] === id; })[0];
        return row ? row[1] : id;
      }))
      .concat(g.discourse.map(function (id) {
        var row = DISCOURSE.filter(function (r) { return r[0] === id; })[0];
        return row ? row[1] : id;
      }));
    result.innerHTML =
      "<p>Content: <strong>" + contentHits + "</strong> of " + g.content.length +
      (contentExtra ? " · <strong>" + contentExtra + "</strong> extra" : "") + ".</p>" +
      "<p>Discourse: <strong>" + discourseHits + "</strong> of " + g.discourse.length +
      (discourseExtra ? " · <strong>" + discourseExtra + "</strong> extra" : "") + ".</p>" +
      "<p>Accuracy: <strong>" + (accOk ? "matched" : "not matched") + "</strong>.</p>" +
      "<p>Answer key accuracy: " + accuracyName(g) + ".</p>" +
      "<p>Answer key labels:</p><ul class=\"label-key\">" +
      names.map(function (n) { return "<li>" + n + "</li>"; }).join("") +
      "</ul>";
  }

  function boot() {
    var post = document.getElementById("label-post");
    if (!post || post.dataset.ready === "1") return;
    post.dataset.ready = "1";
    fill(document.getElementById("chips-content"), CONTENT, "content");
    fill(document.getElementById("chips-discourse"), DISCOURSE, "discourse");
    fill(document.getElementById("chips-accuracy"), ACCURACY, "accuracy");
    document.getElementById("label-check").addEventListener("click", function () {
      revealed = true;
      paint();
    });
    document.getElementById("label-reset").addEventListener("click", function () {
      picked = { content: {}, discourse: {}, accuracy: "" };
      revealed = false;
      paint();
    });
    document.getElementById("label-next").addEventListener("click", function () {
      itemIndex = (itemIndex + 1) % items().length;
      picked = { content: {}, discourse: {}, accuracy: "" };
      revealed = false;
      paint();
    });
    syncLang();
    document.addEventListener("viz:lang", syncLang);
  }

  function syncLang() {
    var next = (window.VizI18n && window.VizI18n.lang) || "en";
    if (!ITEMS_BY_LANG[next]) next = "en";
    if (next !== itemLang) {
      itemLang = next;
      itemIndex = 0;
      picked = { content: {}, discourse: {}, accuracy: "" };
      revealed = false;
    }
    paint();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
