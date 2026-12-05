/* Haulwise vendor portal — shared shell + helpers */
(function () {
  var P = window.PORTAL;
  var COOKIE = P.id + "_session";

  function hasSession() {
    return document.cookie.split("; ").indexOf(COOKIE + "=1") !== -1;
  }

  var HW = (window.HW = {});
  HW.hasSession = hasSession;
  HW.setSession = function () {
    document.cookie = COOKIE + "=1; path=/; max-age=2592000";
  };
  HW.clearSession = function () {
    document.cookie = COOKIE + "=; path=/; max-age=0";
  };
  HW.inr = function (n) {
    return "₹" + Number(n).toLocaleString("en-IN");
  };
  var MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  HW.date = function (iso) {
    var p = iso.split("-");
    return p[2] + " " + MON[+p[1] - 1] + " " + p[0];
  };
  HW.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  HW.logo = function (size) {
    size = size || 34;
    return (
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 34 34" aria-hidden="true">' +
      '<rect width="34" height="34" rx="2" fill="#F2A900"/>' +
      '<path d="M5 25.5h3M26 25.5h3" stroke="#16191c" stroke-width="2" stroke-linecap="round"/>' +
      '<rect x="5" y="11" width="15" height="11" fill="#16191c"/>' +
      '<path d="M21 14h5l3 4v4h-8z" fill="#16191c"/>' +
      '<rect x="22.6" y="15.4" width="3" height="2.6" fill="#F2A900"/>' +
      '<circle cx="10" cy="24" r="2.6" fill="#16191c" stroke="#F2A900" stroke-width="1.4"/>' +
      '<circle cx="24" cy="24" r="2.6" fill="#16191c" stroke="#F2A900" stroke-width="1.4"/>' +
      '<path d="M8 16.5h6l-2-2M14 16.5l-2 2" stroke="#F2A900" stroke-width="1.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
      "</svg>"
    );
  };
  HW.brand = function (href) {
    return (
      '<a class="brand" href="' + href + '" aria-label="Haulwise Logistics home">' + HW.logo(34) +
      '<span class="brand-word">Haulwise<small>Vendor Portal</small></span></a>'
    );
  };

  var ICONS = {
    dashboard: '<path d="M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z"/>',
    shipments: '<path d="M1 6h13v10H1zM14 9h4l3 3v4h-7"/><circle cx="5.5" cy="18" r="2"/><circle cx="17.5" cy="18" r="2"/>',
    invoices: '<path d="M6 2h9l5 5v15H6z"/><path d="M15 2v5h5M9 12h8M9 16h8M9 8h3"/>',
    documents: '<path d="M3 6h7l2 2h9v12H3z"/>',
    support: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17.5v.01"/>'
  };
  var NAV = [
    ["dashboard", "Dashboard", "dashboard.html"],
    ["shipments", "Shipments", "shipments.html"],
    ["invoices", "Vendor invoices", "invoices.html"],
    ["documents", "Documents", "documents.html"],
    ["support", "Support", "support.html"]
  ];

  HW.mountShell = function (active, crumb) {
    if (!hasSession()) { location.replace("index.html"); return false; }
    var unpaid = P.invoices.filter(function (i) { return i.status !== "Paid"; }).length;
    var nav = NAV.map(function (n) {
      var cur = n[0] === active ? ' aria-current="page"' : "";
      var badge = n[0] === "invoices" && unpaid ? '<span class="count" aria-label="' + unpaid + ' unpaid">' + unpaid + "</span>" : "";
      return '<li><a href="' + n[2] + '"' + cur + '><svg viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n[0]] + "</svg>" + n[1] + badge + "</a></li>";
    }).join("");
    var f = P.freelancer;
    var initials = f.name.split(" ").map(function (w) { return w[0]; }).join("");
    var vid = P.login.vendorId;

    var side = document.createElement("aside");
    side.className = "sidebar";
    side.innerHTML =
      HW.brand("dashboard.html") +
      '<div class="side-label">Vendor workspace</div>' +
      '<nav aria-label="Main">' + "<ul>" + nav + "</ul></nav>" +
      '<div class="side-foot"><span class="dot" aria-hidden="true"></span>All systems operational<br>Pune DC &middot; IST (UTC+5:30)</div>';

    var top = document.createElement("header");
    top.className = "topbar";
    top.innerHTML =
      '<div class="crumbs"><span>Vendor workspace</span><span aria-hidden="true">/</span><b>' + HW.esc(crumb) + "</b></div>" +
      '<div class="right"><div class="who"><span class="avatar" aria-hidden="true">' + initials + "</span>" +
      '<span><span class="name-full">' + HW.esc(f.name) + ' &middot; </span><span class="vid">' + HW.esc(vid) + "</span></span></div>" +
      '<button type="button" class="signout" id="signout">Sign out</button></div>';

    var foot = document.createElement("footer");
    foot.className = "footer";
    foot.innerHTML =
      "<span>&copy; 2026 Haulwise Logistics Pvt. Ltd. &middot; Plot 14, MIDC Chakan Phase II, Pune 410501 &middot; CIN U60231MH2014PTC255410</span>" +
      '<span>Vendor support: ops-vendors@haulwise.example</span>';

    var content = document.getElementById("content");
    var shell = document.createElement("div");
    shell.className = "shell";
    var main = document.createElement("div");
    main.className = "main";
    content.parentNode.insertBefore(shell, content);
    main.appendChild(top);
    main.appendChild(content);
    main.appendChild(foot);
    shell.appendChild(side);
    shell.appendChild(main);

    document.getElementById("signout").addEventListener("click", function () {
      HW.clearSession();
      location.replace("index.html");
    });
    return true;
  };
})();
