(function () {
  var P = window.PORTAL;
  var COOKIE = P.id + "_session";
  var LEAF = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 20C4 11 10 4 20 4c0 10-7 16-16 16Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 20 14 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  var DL = '<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2v8.5M4.5 7 8 10.5 11.5 7M3 13.5h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function hasSession() { return document.cookie.split(/;\s*/).indexOf(COOKIE + "=1") !== -1; }
  function setSession() { document.cookie = COOKIE + "=1; path=/; max-age=2592000"; }
  function clearSession() { document.cookie = COOKIE + "=; path=/; max-age=0"; }
  function inr(n) { return "₹" + n.toLocaleString("en-IN"); }
  function fmtDate(iso) {
    var m = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
    var p = iso.split("-");
    return parseInt(p[2], 10) + " " + m[parseInt(p[1], 10) - 1] + " " + p[0];
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function byNewest(a, b) { return b.issueDate.localeCompare(a.issueDate); }
  function badge(status) { return '<span class="badge ' + status.toLowerCase() + '">' + esc(status) + "</span>"; }

  window.LL = { hasSession: hasSession, inr: inr, fmtDate: fmtDate, esc: esc, badge: badge };

  function wordmark(href) {
    return '<a class="wordmark" href="' + href + '" aria-label="Lumen &amp; Leaf, home">' + LEAF + '<span>Lumen <em>&amp;</em> Leaf</span></a>';
  }

  function initials(name) { return name.split(" ").map(function (w) { return w[0]; }).join("").slice(0, 2); }

  function renderShell(page) {
    var links = [["overview", "Overview"], ["projects", "Projects"], ["files", "Files"], ["billing", "Billing"]];
    var nav = links.map(function (l) {
      return '<li><a href="' + l[0] + '.html"' + (l[0] === page ? ' aria-current="page"' : "") + ">" + l[1] + "</a></li>";
    }).join("");
    var f = P.freelancer;
    var header = document.getElementById("topbar");
    header.innerHTML =
      '<div class="topbar-inner">' + wordmark("overview.html") +
      '<nav class="mainnav" aria-label="Main"><ul>' + nav + "</ul></nav>" +
      '<div class="account"><div class="who">' + esc(f.name) + "<small>Vendor · Engineering</small></div>" +
      '<span class="monogram" aria-hidden="true">' + initials(f.name) + "</span>" +
      '<button type="button" class="btn-text" id="signout">Sign out</button></div></div>';
    document.getElementById("signout").addEventListener("click", function () {
      clearSession();
      location.href = "index.html";
    });
    var footer = document.getElementById("footer");
    if (footer) footer.innerHTML =
      '<div class="footer-inner"><span>Lumen &amp; Leaf Studio LLP · 3rd floor, Mehta Mill Compound, Lower Parel, Mumbai 400013</span>' +
      "<span>Vendor portal · © 2026 · Privacy · Terms</span></div>";
  }

  function initLogin() {
    if (hasSession()) { location.replace("overview.html"); return; }
    document.querySelectorAll("[data-wordmark]").forEach(function (el) { el.innerHTML = wordmark("index.html"); });
    var form = document.getElementById("login-form");
    var err = document.getElementById("login-error");
    var email = document.getElementById("email");
    var pw = document.getElementById("password");
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var ok = email.value.trim().toLowerCase() === P.login.email.toLowerCase() && pw.value === P.login.password;
      if (!ok) {
        err.textContent = "That email and password don’t match our records. Check them and try again.";
        err.classList.add("show");
        email.setAttribute("aria-invalid", "true");
        pw.setAttribute("aria-invalid", "true");
        pw.value = "";
        pw.focus();
        return;
      }
      setSession();
      location.href = "overview.html";
    });
    [email, pw].forEach(function (el) {
      el.addEventListener("input", function () {
        err.classList.remove("show");
        email.removeAttribute("aria-invalid");
        pw.removeAttribute("aria-invalid");
      });
    });
  }

  function initBilling() {
    var list = P.invoices.slice().sort(byNewest);
    var tbody = document.getElementById("invoice-rows");
    tbody.innerHTML = list.map(function (inv) {
      var desc = inv.lineItems.map(function (l) { return l.description; }).join(" · ");
      return "<tr>" +
        '<td><span class="period">' + esc(inv.period) + '</span><span class="sub">' + esc(desc) + "</span></td>" +
        '<td class="num">' + esc(inv.number) + "</td>" +
        '<td class="num">' + fmtDate(inv.issueDate) + "</td>" +
        '<td class="num">' + fmtDate(inv.dueDate) + "</td>" +
        '<td class="r num">' + inr(inv.total) + "</td>" +
        "<td>" + badge(inv.status) + "</td>" +
        '<td><a class="dl" href="' + esc(inv.file) + '" download aria-label="Download invoice ' + esc(inv.number) + " (" + esc(inv.period) + ')">' + DL + "Download</a></td>" +
        "</tr>";
    }).join("");
    var paid = P.invoices.filter(function (i) { return i.status === "Paid"; }).reduce(function (s, i) { return s + i.total; }, 0);
    var open = P.invoices.filter(function (i) { return i.status !== "Paid"; }).reduce(function (s, i) { return s + i.total; }, 0);
    document.getElementById("sum-count").textContent = P.invoices.length;
    document.getElementById("sum-paid").textContent = inr(paid);
    document.getElementById("sum-open").textContent = inr(open);
  }

  function initOverview() {
    var latest = P.invoices.slice().sort(byNewest)[0];
    var el = document.getElementById("latest-invoice");
    el.innerHTML =
      '<div><dt>Period</dt><dd>' + esc(latest.period) + "</dd></div>" +
      '<div><dt>Number</dt><dd class="num">' + esc(latest.number) + "</dd></div>" +
      '<div><dt>Amount</dt><dd class="num">' + inr(latest.total) + "</dd></div>" +
      '<div><dt>Status</dt><dd>' + badge(latest.status) + "</dd></div>" +
      '<div><dt>Due</dt><dd class="num">' + fmtDate(latest.dueDate) + "</dd></div>";
    document.getElementById("hello-name").textContent = P.freelancer.name.split(" ")[0];
  }

  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.getAttribute("data-page");
    if (page === "login") return initLogin();
    renderShell(page);
    if (page === "billing") initBilling();
    if (page === "overview") initOverview();
  });
})();
