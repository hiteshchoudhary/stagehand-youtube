/* Northgrid — shared app shell. Loaded in <head> of every app page. */
(function () {
  var P = window.PORTAL;
  var COOKIE = P.id + "_session";

  function hasSession() {
    return document.cookie.split(";").some(function (c) { return c.trim() === COOKIE + "=1"; });
  }

  // Guard: every app page requires the session cookie.
  if (!hasSession()) {
    window.location.replace("index.html");
    return;
  }

  var ICON = {
    search: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.75"/><path d="M10.5 10.5 14 14"/></svg>',
    chev: '<svg class="chev" width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5"/></svg>',
    bell: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M4 11V7a4 4 0 0 1 8 0v4l1 1.5H3L4 11Z"/><path d="M6.5 14h3"/></svg>',
    user: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="5.5" r="2.75"/><path d="M2.75 14c.6-2.7 2.7-4.25 5.25-4.25S12.65 11.3 13.25 14"/></svg>',
    gear: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="8" cy="8" r="2.25"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/></svg>',
    key: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><circle cx="5" cy="11" r="2.75"/><path d="M7 9l6.5-6.5M11 4.5l1.75 1.75"/></svg>',
    book: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M2.5 3h4A1.5 1.5 0 0 1 8 4.5V14a1.5 1.5 0 0 0-1.5-1.5h-4V3ZM13.5 3h-4A1.5 1.5 0 0 0 8 4.5V14a1.5 1.5 0 0 1 1.5-1.5h4V3Z"/></svg>',
    status: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M1.5 8.5h3l2-5 3 9 2-4h3"/></svg>',
    out: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M6 2.5H3v11h3M10.5 5l3 3-3 3M13.5 8H6.5"/></svg>'
  };

  var LOGO =
    '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">' +
    '<rect x="0.5" y="0.5" width="21" height="21" fill="none" stroke="#0e1217"/>' +
    '<path d="M7.5 0.5v21M14.5 0.5v21M0.5 7.5h21M0.5 14.5h21" stroke="#0e1217"/>' +
    '<rect x="14.5" y="0.5" width="7" height="7" fill="#00c37a"/>' +
    '<rect x="7.5" y="7.5" width="7" height="7" fill="#0e1217"/>' +
    '<rect x="0.5" y="14.5" width="7" height="7" fill="#0e1217"/>' +
    '</svg>';
  window.NG_LOGO = LOGO;

  function initials(name) {
    return name.split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase();
  }

  function renderShell() {
    var current = document.body.getAttribute("data-nav");
    var nav = [
      ["overview", "overview.html", "Grid overview"],
      ["assets", "grid-assets.html", "Assets"],
      ["alerts", "alerts.html", "Alerts"],
      ["reports", "reports.html", "Reports"]
    ];
    var f = P.freelancer;
    var top = document.getElementById("shell-top");
    if (top) {
      top.innerHTML =
        '<header class="topbar">' +
        '<a class="logo" href="overview.html" aria-label="Northgrid home">' + LOGO +
        '<span class="logo-word">Northgrid</span></a>' +
        '<nav class="mainnav" aria-label="Product"><ul>' +
        nav.map(function (n) {
          return '<li><a href="' + n[1] + '"' + (n[0] === current ? ' aria-current="page"' : "") + ">" + n[2] + "</a></li>";
        }).join("") +
        "</ul></nav>" +
        '<div class="topbar-right">' +
        '<form class="search" role="search" onsubmit="return false">' +
        '<label for="global-search" class="sr-only">Search assets, feeders, alerts</label>' + ICON.search +
        '<input id="global-search" type="search" placeholder="Search assets, feeders, alerts" autocomplete="off"><kbd>/</kbd></form>' +
        '<button type="button" class="iconbtn" aria-label="Notifications (2 unread)">' + ICON.bell + '<span class="dot"></span></button>' +
        '<div class="account">' +
        '<button type="button" class="account-btn" id="account-btn" aria-haspopup="true" aria-expanded="false" aria-controls="account-menu" aria-label="Account menu for ' + f.name + '">' +
        '<span class="avatar" aria-hidden="true">' + initials(f.name) + '</span><span class="name">' + f.name + "</span>" + ICON.chev + "</button>" +
        '<div class="menu" id="account-menu" hidden>' +
        '<div class="menu-head"><strong>' + f.name + "</strong><span>" + f.email + '</span><br><span class="role">Contractor</span></div>' +
        '<a href="settings.html">' + ICON.gear + "Account settings</a>" +
        '<a href="settings-security.html">' + ICON.key + "API tokens</a>" +
        '<a href="reports.html">' + ICON.book + "Documentation</a>" +
        '<a href="alerts.html">' + ICON.status + 'System status<span class="kbd-hint">OK</span></a>' +
        "<hr>" +
        '<button type="button" class="menu-item" id="sign-out">' + ICON.out + "Sign out</button>" +
        "</div></div></div></header>" +
        '<div class="contextbar">' +
        '<span>Workspace <span class="mono">WRLDC / west-region</span></span><span class="sep"></span>' +
        '<span class="live">Telemetry live</span><span class="sep hide-sm"></span>' +
        '<span class="hide-sm">SCADA sync <span class="mono">' + clock() + ' IST</span></span>' +
        '<span class="right hide-sm">Contractor access · <span class="mono">read-only</span></span></div>';
    }
    var foot = document.getElementById("shell-foot");
    if (foot) {
      foot.innerHTML =
        '<footer class="footer"><span>© 2026 Northgrid Analytics Pvt. Ltd. · Plot 14, Electronic City Phase II, Bengaluru 560100 · <span class="mono">CIN U72900KA2019PTC128843</span></span>' +
        '<nav aria-label="Legal"><a href="#">Terms</a><a href="#">Privacy</a><a href="#">Security</a><a href="#">Status</a></nav></footer>';
    }
    wireMenu();
  }

  function clock() {
    var d = new Date();
    var p = function (n) { return String(n).padStart(2, "0"); };
    return p(d.getHours()) + ":" + p(d.getMinutes()) + ":" + p(d.getSeconds());
  }

  function signOut() {
    document.cookie = COOKIE + "=; path=/; max-age=0";
    window.location.href = "index.html";
  }

  function wireMenu() {
    var btn = document.getElementById("account-btn");
    var menu = document.getElementById("account-menu");
    if (!btn || !menu) return;
    function items() { return Array.prototype.slice.call(menu.querySelectorAll("a, button")); }
    function open(focusFirst) {
      menu.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      if (focusFirst) items()[0].focus();
    }
    function close(refocus) {
      menu.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      if (refocus) btn.focus();
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      menu.hidden ? open(false) : close(false);
    });
    btn.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown") { e.preventDefault(); open(true); }
    });
    menu.addEventListener("keydown", function (e) {
      var list = items(), i = list.indexOf(document.activeElement);
      if (e.key === "Escape") { close(true); }
      else if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length].focus(); }
      else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    });
    document.addEventListener("click", function (e) {
      if (!menu.hidden && !menu.contains(e.target)) close(false);
    });
    document.getElementById("sign-out").addEventListener("click", signOut);

    var search = document.getElementById("global-search");
    document.addEventListener("keydown", function (e) {
      if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); search.focus(); }
    });
  }

  // Helpers exposed for page scripts
  window.NG = {
    inr: function (n) { return "₹" + n.toLocaleString("en-IN"); },
    date: function (iso) {
      var m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      var p = iso.split("-");
      return p[2] + " " + m[+p[1] - 1] + " " + p[0];
    },
    // Sparkline path from values into a w×h box
    spark: function (vals, w, h, pad) {
      pad = pad || 2;
      var min = Math.min.apply(null, vals), max = Math.max.apply(null, vals);
      var span = max - min || 1;
      return vals.map(function (v, i) {
        var x = (i / (vals.length - 1)) * w;
        var y = pad + (1 - (v - min) / span) * (h - pad * 2);
        return (i ? "L" : "M") + x.toFixed(1) + " " + y.toFixed(1);
      }).join(" ");
    }
  };

  document.addEventListener("DOMContentLoaded", renderShell);
})();
