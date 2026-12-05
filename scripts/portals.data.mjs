// Single source of truth for the five demo client portals.
// `npm run gen` turns this into each portal's assets/data.js and real PDF invoices.
// Every company, person and number here is fictional.

export const FREELANCER = {
  name: "Rohan Verma",
  title: "Independent Software Developer",
  email: "rohan@rohanverma.dev",
  city: "Pune, India",
  gstin: "27ABCDE1234F1Z5",
};

export const TARGET_PERIOD = "November 2026";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November",
];

// lineItems: [description, amount in INR (pre-tax)]
function invoice(number, monthIndex, lineItems, status) {
  const month = MONTHS[monthIndex];
  const issueDay = 28;
  const subtotal = lineItems.reduce((s, [, a]) => s + a, 0);
  const tax = Math.round(subtotal * 0.18);
  return {
    number,
    period: `${month} 2026`,
    issueDate: `2026-${String(monthIndex + 1).padStart(2, "0")}-${issueDay}`,
    dueDate: `2026-${String(monthIndex + 2).padStart(2, "0")}-12`,
    lineItems: lineItems.map(([description, amount]) => ({ description, amount })),
    subtotal,
    tax,
    total: subtotal + tax,
    status,
    file: `files/${number.replace(/[^A-Za-z0-9-]/g, "-")}.pdf`,
  };
}

export const PORTALS = [
  {
    id: "lumen-leaf",
    company: "Lumen & Leaf",
    descriptor: "Brand & editorial design studio",
    twist: "simple",
    login: { kind: "email-password", email: "rohan@rohanverma.dev", password: "leaf-demo-2026" },
    invoices: [
      invoice("LL-2026-006", 5, [["Website build — Phase 1", 60000]], "Paid"),
      invoice("LL-2026-007", 6, [["Website build — Phase 2", 60000]], "Paid"),
      invoice("LL-2026-008", 7, [["CMS integration", 42000]], "Paid"),
      invoice("LL-2026-009", 8, [["Monthly maintenance retainer", 25000]], "Paid"),
      invoice("LL-2026-010", 9, [["Monthly maintenance retainer", 25000], ["Portfolio filters", 12000]], "Paid"),
      invoice("LL-2026-011", 10, [["Monthly maintenance retainer", 25000], ["Case-study page templates", 18000]], "Approved"),
    ],
  },
  {
    id: "northgrid",
    company: "Northgrid",
    descriptor: "Energy-grid analytics platform",
    twist: "hidden",
    login: { kind: "two-step", email: "rohan@rohanverma.dev", password: "grid-demo-2026" },
    invoices: [
      invoice("NG-INV-00431", 5, [["Dashboard charts — sprint 11", 88000]], "Paid"),
      invoice("NG-INV-00446", 6, [["Dashboard charts — sprint 12", 88000]], "Paid"),
      invoice("NG-INV-00459", 7, [["Alerting UI", 72000]], "Paid"),
      invoice("NG-INV-00468", 8, [["Alerting UI — revisions", 36000]], "Paid"),
      invoice("NG-INV-00477", 9, [["Performance audit", 54000]], "Paid"),
      invoice("NG-INV-00487", 10, [["Map layer rendering", 96000], ["On-call support (12 hrs)", 18000]], "Processing"),
    ],
  },
  {
    id: "haulwise",
    company: "Haulwise Logistics",
    descriptor: "Freight & fleet operations",
    twist: "table",
    login: { kind: "vendor-pin", vendorId: "VEN-20417", pin: "604812" },
    invoices: [
      invoice("HW/VEN/2601", 0, [["Driver app — offline sync", 40000]], "Paid"),
      invoice("HW/VEN/2602", 1, [["Driver app — offline sync", 40000]], "Paid"),
      invoice("HW/VEN/2603", 2, [["Route planner API", 52000]], "Paid"),
      invoice("HW/VEN/2604", 3, [["Route planner API", 52000]], "Paid"),
      invoice("HW/VEN/2605", 4, [["Dispatch board", 46000]], "Paid"),
      invoice("HW/VEN/2606", 5, [["Dispatch board", 46000]], "Paid"),
      invoice("HW/VEN/2607", 6, [["Proof-of-delivery photos", 31000]], "Paid"),
      invoice("HW/VEN/2608", 7, [["Proof-of-delivery photos", 31000]], "Paid"),
      invoice("HW/VEN/2609", 8, [["Fuel log exports", 22000]], "Paid"),
      invoice("HW/VEN/2610", 9, [["Fuel log exports", 22000]], "Paid"),
      invoice("HW/VEN/2611", 10, [["Warehouse scanner integration", 58000]], "Unpaid"),
    ],
  },
  {
    id: "kitebird",
    company: "Kitebird Media",
    descriptor: "Podcast & video network",
    twist: "otp",
    // The OTP is shown on the admin dashboard, never on the portal itself,
    // so a human has to type it in via Live View.
    login: { kind: "username-password-otp", username: "rohan.verma", password: "kite-demo-2026", otp: "428913" },
    invoices: [
      invoice("KB-1119", 5, [["Episode page redesign", 35000]], "Paid"),
      invoice("KB-1120", 6, [["Audio player embed", 28000]], "Paid"),
      invoice("KB-1121", 7, [["Transcript search", 44000]], "Paid"),
      invoice("KB-1122", 8, [["Creator analytics — v1", 50000]], "Paid"),
      invoice("KB-1123", 9, [["Creator analytics — v2", 50000]], "Paid"),
      invoice("KB-1124", 10, [["Clip generator UI", 62000]], "Unpaid"),
    ],
  },
  {
    id: "tamarind",
    company: "Tamarind & Co.",
    descriptor: "Regional restaurant group",
    twist: "messy",
    login: { kind: "email-password", email: "rohan@rohanverma.dev", password: "tamarind-demo-2026" },
    invoices: [
      invoice("TAM-0921", 5, [["Online ordering — menu sync", 30000]], "Paid"),
      invoice("TAM-0924", 6, [["Table booking widget", 26000]], "Paid"),
      invoice("TAM-0928", 7, [["Loyalty points page", 24000]], "Paid"),
      invoice("TAM-0931", 8, [["Outlet locator", 18000]], "Paid"),
      invoice("TAM-0935", 9, [["Festive menu microsite", 34000]], "Paid"),
      invoice("TAM-0938", 10, [["Kitchen display screen", 41000], ["Menu photo uploads", 9000]], "Paid"),
    ],
  },
];
