/* Kitebird Media — shared helpers. Requires assets/data.js first. */
(function () {
  var MAX_AGE = 2592000;
  var KB = {
    SESSION: "kitebird_session",
    TRUSTED: "kitebird_trusted",
    PENDING: "kitebird_pending_mfa",
    PENDING_TTL: 10 * 60 * 1000,

    getCookie: function (name) {
      var parts = document.cookie ? document.cookie.split("; ") : [];
      for (var i = 0; i < parts.length; i++) {
        var eq = parts[i].indexOf("=");
        if (parts[i].slice(0, eq) === name) return decodeURIComponent(parts[i].slice(eq + 1));
      }
      return null;
    },
    setCookie: function (name, value) {
      document.cookie = name + "=" + value + "; path=/; max-age=" + MAX_AGE + "; SameSite=Lax";
    },
    clearCookie: function (name) {
      document.cookie = name + "=; path=/; max-age=0; SameSite=Lax";
    },
    hasSession: function () { return KB.getCookie(KB.SESSION) === "1"; },
    isTrusted: function () { return KB.getCookie(KB.TRUSTED) === "1"; },

    /* Pending password step (short-lived, tab-scoped) */
    setPending: function (username) {
      try { sessionStorage.setItem(KB.PENDING, JSON.stringify({ u: username, t: Date.now() })); } catch (e) {}
    },
    getPending: function () {
      try {
        var p = JSON.parse(sessionStorage.getItem(KB.PENDING) || "null");
        if (p && Date.now() - p.t < KB.PENDING_TTL) return p;
        sessionStorage.removeItem(KB.PENDING);
      } catch (e) {}
      return null;
    },
    clearPending: function () { try { sessionStorage.removeItem(KB.PENDING); } catch (e) {} },

    signOut: function () {
      KB.clearCookie(KB.SESSION); // trusted-device cookie is intentionally kept
      KB.clearPending();
      window.location.replace("index.html");
    },

    money: function (n) { return "₹" + Number(n).toLocaleString("en-IN"); },
    date: function (iso) {
      var m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      var p = iso.split("-");
      return Number(p[2]) + " " + m[Number(p[1]) - 1] + " " + p[0];
    },
    esc: function (s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
      });
    },
    initials: function (name) {
      return name.split(/\s+/).map(function (w) { return w[0]; }).join("").slice(0, 2).toUpperCase();
    },

    logo: function (size) {
      size = size || 30;
      return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
        '<g transform="rotate(-18 16 14)">' +
        '<path d="M16 1 L26 10 L16 23 L6 10 Z" fill="#ff5a3c"/>' +
        '<path d="M16 1 V23 M6 10 H26" stroke="#0e0e10" stroke-width="1.5"/>' +
        '<path d="M16 23 C 13 26, 19 27, 16 31" fill="none" stroke="#f3efe8" stroke-width="1.6" stroke-linecap="round"/>' +
        '<path d="M14 26.2 l-2.4 -1 M18.2 28.6 l2.4 -0.6" stroke="#ff5a3c" stroke-width="1.6" stroke-linecap="round"/>' +
        '</g>' +
        "</svg>";
    },

    /* App shell: guard, top bar, footer */
    shell: function (active) {
      var p = window.PORTAL;
      var items = [
        ["shows", "Shows", "app.html"],
        ["uploads", "Uploads", "uploads.html"],
        ["analytics", "Analytics", "analytics.html"],
        ["payments", "Payments", "payments.html"]
      ];
      var nav = items.map(function (it) {
        return '<li><a href="' + it[2] + '"' + (it[0] === active ? ' aria-current="page"' : "") + ">" + it[1] + "</a></li>";
      }).join("");
      var header = document.createElement("header");
      header.className = "topbar";
      header.innerHTML =
        '<div class="topbar-inner">' +
          '<a class="brand" href="app.html" aria-label="Kitebird Media home">' + KB.logo(30) +
            '<span class="brand-word">Kitebird<span> Studio</span></span></a>' +
          '<nav class="mainnav" aria-label="Main"><ul>' + nav + "</ul></nav>" +
          '<div class="account" aria-label="Account">' +
            '<span class="avatar" aria-hidden="true">' + KB.initials(p.freelancer.name) + "</span>" +
            '<span class="account-name">' + KB.esc(p.freelancer.name) + "<small>Vendor · Engineering</small></span>" +
            '<button type="button" class="signout" id="signout">Sign out</button>' +
          "</div>" +
        "</div>";
      document.body.insertBefore(header, document.body.firstChild);
      document.getElementById("signout").addEventListener("click", KB.signOut);

      var footer = document.createElement("footer");
      footer.className = "footer";
      footer.innerHTML =
        '<div class="footer-inner">' +
          "<span>© 2026 Kitebird Media Pvt. Ltd. · 4th Floor, Reclamation House, Bandra West, Mumbai 400050 · CIN U92490MH2018PTC311742</span>" +
          '<nav aria-label="Legal"><a href="#">Vendor terms</a><a href="#">Privacy</a><a href="#">Help</a></nav>' +
        "</div>";
      document.body.appendChild(footer);
    }
  };

  window.KB = KB;

  // Guard app pages as early as possible.
  var page = document.documentElement.getAttribute("data-page");
  if (page === "app" && !KB.hasSession()) {
    window.location.replace("index.html");
  }
})();
