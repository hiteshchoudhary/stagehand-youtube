/* Tamarind & Co. Supplier Portal — shared behaviour */
(function () {
  "use strict";
  var P = window.PORTAL;
  var SESSION = P.id + "_session";
  var CONSENT = P.id + "_consent";

  /* ---------- cookies ---------- */
  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : null;
  }
  function setCookie(name, value, maxAge) {
    document.cookie = name + "=" + encodeURIComponent(value) + "; path=/; max-age=" + maxAge + "; SameSite=Lax";
  }

  /* ---------- formatting ---------- */
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function inr(n) { return "₹" + Number(n).toLocaleString("en-IN"); }
  function fmtDate(iso) {
    var p = iso.split("-");
    return parseInt(p[2], 10) + " " + MONTHS[parseInt(p[1], 10) - 1] + " " + p[0];
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function initials(name) { return name.split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase(); }

  /* ---------- icons (hand-drawn simple paths) ---------- */
  var I = {
    eye: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/></svg>',
    down: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 13.5h11"/></svg>',
    flag: '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 14V2.5M3 3h8.5l-1.8 3 1.8 3H3"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 3l8 8M11 3l-8 8"/></svg>',
    out: '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2.5H3.5a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1H6M10.5 11l3-3-3-3M13.5 8H6"/></svg>',
    cookie: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20.5 12.6A8.5 8.5 0 1 1 11.4 3.5a3 3 0 0 0 3.6 3.6 3 3 0 0 0 3.6 3.6c.6.6 1.3 1.1 1.9 1.9z"/><circle cx="8.5" cy="10" r="1" fill="currentColor"/><circle cx="12" cy="15" r="1" fill="currentColor"/><circle cx="15.8" cy="13.5" r=".8" fill="currentColor"/><circle cx="8" cy="15" r=".7" fill="currentColor"/></svg>'
  };
  window.TAM_ICONS = I;

  var LOGO =
    '<svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">' +
    '<circle cx="20" cy="20" r="19" fill="#b4532f"/>' +
    '<path d="M11.5 27.5c-1.6-2.3-.4-5 1.7-5.6 0-2.7 2.5-4.4 4.7-3.6.6-2.6 3.3-3.8 5.4-2.7 1.2-1.8 3.6-2.2 5.2-1" fill="none" stroke="#f5eee2" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M28.5 14.6c.9-.9 1.6-2.2 1.7-3.6" fill="none" stroke="#f0c27a" stroke-width="2" stroke-linecap="round"/>' +
    '<circle cx="14.6" cy="24.6" r="1.2" fill="#f5eee2"/><circle cx="19.2" cy="20.4" r="1.2" fill="#f5eee2"/><circle cx="24.2" cy="17.3" r="1.2" fill="#f5eee2"/>' +
    "</svg>";
  window.TAM_LOGO = LOGO;

  function brandHTML(href) {
    return '<a class="brand" href="' + href + '" aria-label="' + esc(P.company) + ' supplier portal home">' + LOGO +
      '<span class="brand-word"><span class="name">Tamarind &amp; Co.</span><span class="sub">Supplier Portal</span></span></a>';
  }

  var ANNOUNCE =
    '<div class="announce" role="region" aria-label="Announcement"><span class="tag">Notice</span>' +
    '<span><strong>Christmas &amp; New Year’s Eve menus:</strong> supplier submissions due by 15 Dec. Kitchens closed for audit 24 Dec, 6–10am.</span>' +
    '<a href="help.html#festive">Schedule</a></div>';

  /* ---------- app chrome ---------- */
  function renderChrome(page) {
    var top = document.getElementById("chrome-top");
    var bottom = document.getElementById("chrome-bottom");
    var nav = [
      ["orders", "orders.html", "Orders", '<span class="count" aria-label="2 open">2</span>'],
      ["deliveries", "deliveries.html", "Deliveries", ""],
      ["invoices", "invoices.html", "Invoices", ""],
      ["outlets", "outlets.html", "Outlets", ""],
      ["help", "help.html", "Help", ""]
    ];
    if (top) {
      top.innerHTML = ANNOUNCE +
        '<header class="site-header"><div class="header-inner">' + brandHTML("orders.html") +
        '<nav class="main-nav" aria-label="Main"><ul>' +
        nav.map(function (n) {
          return '<li><a href="' + n[1] + '"' + (n[0] === page ? ' aria-current="page"' : "") + ">" + n[2] + n[3] + "</a></li>";
        }).join("") +
        "</ul></nav>" +
        '<div class="account"><div class="who"><div class="n">' + esc(P.freelancer.name) + '</div><div class="e">Vendor V-2214 · ' + esc(P.freelancer.city) + '</div></div>' +
        '<span class="avatar" aria-hidden="true">' + initials(P.freelancer.name) + "</span>" +
        '<button type="button" class="btn btn-ghost btn-sm signout" id="signout">' + I.out + "Sign out</button></div>" +
        "</div></header>";
      document.getElementById("signout").addEventListener("click", function () {
        setCookie(SESSION, "", 0);
        location.replace("index.html");
      });
    }
    if (bottom) bottom.innerHTML = footerHTML();
  }

  function footerHTML() {
    return '<footer class="site-footer"><div class="footer-inner">' +
      "<div>© 2026 Tamarind Hospitality Pvt. Ltd. · 4th Floor, Mantri Court, North Main Road, Koregaon Park, Pune 411001 · CIN U55101PN2011PTC139802</div>" +
      '<nav aria-label="Legal"><ul><li><a href="help.html">Supplier code of conduct</a></li><li><a href="help.html">Privacy</a></li><li><a href="#" data-open-consent>Cookie settings</a></li></ul></nav>' +
      "</div></footer>";
  }
  window.TAM_FOOTER = footerHTML;

  /* ---------- cookie consent ---------- */
  function renderConsent() {
    if (getCookie(CONSENT)) return;
    var el = document.getElementById("consent");
    if (!el) {
      el = document.createElement("section");
      el.id = "consent";
      el.className = "consent";
      el.setAttribute("role", "region");
      el.setAttribute("aria-labelledby", "consent-title");
      el.innerHTML =
        '<h2 id="consent-title">' + I.cookie + "We use cookies</h2>" +
        "<p>Tamarind &amp; Co. uses essential cookies to keep you signed in and secure. With your permission we’d also use analytics cookies to improve the supplier portal and remember your outlet preferences. See our <a href=\"help.html\">cookie policy</a>.</p>" +
        '<div class="prefs" id="consent-prefs" hidden>' +
        '<div class="pref-row"><div><div class="t">Strictly necessary</div><div class="d">Sign-in, security and load balancing. Always on.</div></div><input type="checkbox" checked disabled aria-label="Strictly necessary cookies, always on"></div>' +
        '<div class="pref-row"><div><div class="t"><label for="pref-analytics">Analytics</label></div><div class="d">Anonymous usage statistics.</div></div><input type="checkbox" id="pref-analytics"></div>' +
        '<div class="pref-row"><div><div class="t"><label for="pref-func">Functional</label></div><div class="d">Remembers filters and your default outlet.</div></div><input type="checkbox" id="pref-func"></div>' +
        "</div>" +
        '<div class="btns">' +
        '<button type="button" class="btn btn-primary" data-consent="accepted">Accept all</button>' +
        '<button type="button" class="btn btn-outline" data-consent="rejected">Reject non-essential</button>' +
        '<button type="button" class="btn btn-ghost" id="consent-pref-btn" aria-expanded="false" aria-controls="consent-prefs">Preferences</button>' +
        "</div>";
      document.body.appendChild(el);
    }
    el.hidden = false;
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      if (b.id === "consent-pref-btn") {
        var prefs = document.getElementById("consent-prefs");
        var open = prefs.hidden;
        prefs.hidden = !open;
        b.setAttribute("aria-expanded", String(open));
        b.textContent = open ? "Save preferences" : "Preferences";
        if (!open) {
          var v = "custom:" + (document.getElementById("pref-analytics").checked ? "a" : "") + (document.getElementById("pref-func").checked ? "f" : "");
          dismiss(v);
        }
        return;
      }
      if (b.dataset.consent) dismiss(b.dataset.consent);
    });
    function dismiss(v) {
      setCookie(CONSENT, v, 31536000);
      el.remove();
    }
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-open-consent]");
    if (!a) return;
    e.preventDefault();
    setCookie(CONSENT, "", 0);
    renderConsent();
  });

  /* ---------- toast ---------- */
  var toastTimer;
  function toast(msg) {
    var t = document.getElementById("toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "toast"; t.className = "toast"; t.setAttribute("role", "status");
      document.body.appendChild(t);
    }
    t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 4200);
  }

  window.TAM = { P: P, getCookie: getCookie, setCookie: setCookie, inr: inr, fmtDate: fmtDate, esc: esc, toast: toast, SESSION: SESSION, brandHTML: brandHTML };

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.dataset.page;
    if (page && page !== "login") renderChrome(page);
    renderConsent();
  });
})();
