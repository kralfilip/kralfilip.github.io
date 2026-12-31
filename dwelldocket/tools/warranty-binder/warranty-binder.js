"use strict";

const byId = (id) => document.getElementById(id);
const list = byId("items-list");
const output = byId("binder-output");
const statusEl = byId("editor-status");
const fmtDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

function todayISO() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((p) => String(p).padStart(2, "0")).join("-");
}

function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function parseUTC(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(Date.UTC(y, m - 1, d));
}

function addMonthsUTC(date, months) {
  const y = date.getUTCFullYear();
  const m = date.getUTCMonth() + months;
  const d = date.getUTCDate();
  const candidate = new Date(Date.UTC(y, m, d));
  // Clamp month-end overflow (e.g. Jan 31 + 1 mo -> Feb 28/29)
  if (candidate.getUTCDate() !== d) {
    return new Date(Date.UTC(y, m + 1, 0));
  }
  return candidate;
}

function computeWarranty(item) {
  const today = parseUTC(todayISO());
  const start = parseUTC(item.purchaseDate);
  let endDate = null;

  if (item.warrantyMonths === "custom") {
    endDate = parseUTC(item.customEnd);
  } else {
    const months = Number(item.warrantyMonths);
    if (start && months > 0) {
      endDate = addMonthsUTC(start, months);
    }
  }

  if (!endDate) {
    return { state: "unknown", label: "Coverage unknown", endText: "Unknown" };
  }

  const endText = fmtDate.format(endDate);
  if (start && start.getTime() > today.getTime()) {
    if (endDate.getTime() < start.getTime()) {
      return { state: "unknown", label: "Check dates", endText: `${endText} (before purchase date)` };
    }
    const startText = fmtDate.format(start);
    return { state: "upcoming", label: `Starts ${startText}`, endText: `${endText} (starts ${startText})` };
  }

  const diffDays = Math.round((endDate.getTime() - today.getTime()) / 86_400_000);

  if (diffDays < 0) {
    return { state: "expired", label: `Expired (${Math.abs(diffDays)}d ago)`, endText: `${endText} (expired)` };
  }
  if (diffDays <= 90) {
    return { state: "soon", label: `Expiring in ${diffDays}d`, endText: `${endText} (${diffDays}d left)` };
  }
  const years = Math.floor(diffDays / 365);
  const remLabel = years >= 1 ? `~${years}y ${diffDays % 365}d left` : `${diffDays}d left`;
  return { state: "active", label: `Active · ${remLabel}`, endText: `${endText} (${remLabel})` };
}

function updateHeadings() {
  [...list.children].forEach((row, idx) => {
    row.querySelector("h3").textContent = `Item ${idx + 1}`;
    row.querySelector(".remove-item").setAttribute("aria-label", `Remove item ${idx + 1}`);
  });
}

function addItem(data = {}) {
  const row = byId("item-template").content.firstElementChild.cloneNode(true);
  for (const [key, val] of Object.entries(data)) {
    const input = row.querySelector(`[data-field="${key}"]`);
    if (input) input.value = val;
  }
  list.append(row);
  updateHeadings();
  return row.querySelector('[data-field="name"]');
}

function readItems() {
  return [...list.children].map((row, idx) => {
    const data = Object.fromEntries(
      [...row.querySelectorAll("[data-field]")].map((input) => [input.dataset.field, input.value.trim()])
    );
    const customWrap = row.querySelector(".custom-end-wrap");
    customWrap.hidden = data.warrantyMonths !== "custom";
    const warranty = computeWarranty(data);
    const pill = row.querySelector(".warranty-pill");
    pill.dataset.state = warranty.state;
    pill.textContent = warranty.label;
    return {
      ...data,
      displayName: data.name || `Item ${idx + 1}`,
      warranty,
    };
  });
}

function render() {
  const items = readItems();
  const activeCount = items.filter((i) => i.warranty.state === "active").length;
  const soonCount = items.filter((i) => i.warranty.state === "soon").length;
  const expiredCount = items.filter((i) => i.warranty.state === "expired").length;

  byId("sum-total").textContent = String(items.length);
  byId("sum-active").textContent = String(activeCount + soonCount);
  byId("sum-soon").textContent = String(soonCount);
  byId("sum-expired").textContent = String(expiredCount);

  const homeName = byId("home-name").value.trim();
  const walkDate = parseUTC(byId("walkthrough-date").value);

  // Page 1: Equipment & Warranty Index
  const sheet1 = el("section", "", "binder-sheet");
  const head1 = el("header", "", "sheet-header");
  head1.append(
    el("p", "DwellDocket · 01 / Equipment & Warranty Index", "eyebrow"),
    el("h3", "Home Appliance & Warranty Binder"),
    el(
      "p",
      [
        homeName ? `Home: ${homeName}` : "Home: ________________",
        walkDate ? `Updated: ${fmtDate.format(walkDate)}` : null,
        `${items.length} ${items.length === 1 ? "item" : "items"} logged`,
      ].filter(Boolean).join(" · "),
      "sheet-meta"
    )
  );
  sheet1.append(head1);

  const idxTable = el("table", "", "binder-table");
  const idxHead = idxTable.createTHead().insertRow();
  for (const col of ["Item / room", "Model & serial", "Proof of purchase", "Coverage ends", "Next maintenance"]) {
    const th = el("th", col);
    th.scope = "col";
    idxHead.append(th);
  }
  const idxBody = idxTable.createTBody();
  if (items.length) {
    for (const item of items) {
      const tr = idxBody.insertRow();
      const th = el("th", item.room ? `${item.displayName} (${item.room})` : item.displayName);
      th.scope = "row";
      tr.append(th);
      tr.insertCell().textContent = item.model || "—";
      tr.insertCell().textContent = item.receipt || "—";
      tr.insertCell().textContent = item.warranty.endText;
      tr.insertCell().textContent = item.maintenance || "—";
    }
  }
  // Add blank lines for handwriting additional items on paper
  const blanks = Math.max(2, 6 - items.length);
  for (let i = 0; i < blanks; i++) {
    const tr = idxBody.insertRow();
    for (let c = 0; c < 5; c++) tr.insertCell().className = "blank-cell";
  }
  sheet1.append(
    idxTable,
    el("p", "Keep filled sheets, serial numbers, and receipts private. Verify coverage end dates and transfer terms directly with the manufacturer or seller.", "sheet-hint")
  );

  // Page 2: Maintenance & Warranty Service Log
  const sheet2 = el("section", "", "binder-sheet");
  const head2 = el("header", "", "sheet-header");
  head2.append(
    el("p", "DwellDocket · 02 / Service & Warranty Claim Log", "eyebrow"),
    el("h3", "Maintenance, Repairs & Claims"),
    el("p", "Log filter changes, annual inspections, repair invoices, or warranty claim numbers.", "sheet-meta")
  );
  sheet2.append(head2);

  const logTable = el("table", "", "binder-table");
  const logHead = logTable.createTHead().insertRow();
  for (const col of ["Date", "Item", "Work performed / claim #", "Provider / invoice", "Next due"]) {
    const th = el("th", col);
    th.scope = "col";
    logHead.append(th);
  }
  const logBody = logTable.createTBody();
  for (let i = 0; i < 8; i++) {
    const tr = logBody.insertRow();
    for (let c = 0; c < 5; c++) tr.insertCell().className = "blank-cell";
  }
  sheet2.append(
    logTable,
    el("p", "For a home handover or move-out, share only the records and manuals the next occupant needs.", "sheet-hint")
  );

  output.replaceChildren(sheet1, sheet2);
}

const PRESETS = {
  hvac: { name: "HVAC / Furnace", room: "Utility", warrantyMonths: "0", maintenance: "Replace air filter · every 3 mo" },
  "water-heater": { name: "Water Heater", room: "Utility", warrantyMonths: "0", maintenance: "Flush tank & check anode · yearly" },
  dishwasher: { name: "Dishwasher", room: "Kitchen", warrantyMonths: "0", maintenance: "Clean drain filter · monthly" },
  fridge: { name: "Refrigerator", room: "Kitchen", warrantyMonths: "0", maintenance: "Vacuum coils & swap water filter · 6 mo" },
};

byId("binder-form").addEventListener("submit", (e) => e.preventDefault());
byId("binder-form").addEventListener("input", () => {
  statusEl.textContent = "";
  render();
});

byId("add-item").addEventListener("click", () => {
  const input = addItem();
  render();
  statusEl.textContent = "Appliance row added.";
  input.focus();
});

document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const preset = PRESETS[btn.dataset.preset];
    const input = addItem(preset);
    render();
    statusEl.textContent = `Added ${preset.name}.`;
    input.focus();
  });
});

list.addEventListener("click", (e) => {
  const btn = e.target.closest(".remove-item");
  if (!btn) return;
  const row = btn.closest(".item-row");
  const nextFocus = (row.nextElementSibling || row.previousElementSibling)?.querySelector(".remove-item") || byId("add-item");
  row.remove();
  updateHeadings();
  render();
  statusEl.textContent = "Item removed.";
  nextFocus.focus();
});

const initialWalkthroughDate = todayISO();

function hasData() {
  return Boolean(
    byId("home-name").value.trim() ||
    byId("walkthrough-date").value !== initialWalkthroughDate ||
    list.childElementCount > 0
  );
}

byId("load-sample").addEventListener("click", () => {
  if (hasData() && !window.confirm("Replace your current binder with sample home data?")) return;
  byId("home-name").value = "Maple Street House (sample)";
  byId("walkthrough-date").value = todayISO();
  list.replaceChildren();
  addItem({
    name: "Bosch 800 Dishwasher",
    room: "Kitchen",
    model: "SHP78CM5N / SN-48291",
    purchaseDate: "2025-03-10",
    warrantyMonths: "24",
    receipt: "Email PDF · Home folder",
    maintenance: "Clean mesh filter · monthly",
  });
  addItem({
    name: "Rheem Heat Pump Water Heater",
    room: "Basement",
    model: "PROPH50 T2 / SN-90314",
    purchaseDate: "2024-06-15",
    warrantyMonths: "120",
    receipt: "Binder sleeve #2",
    maintenance: "Rinse intake filter · yearly",
  });
  addItem({
    name: "LG Front-Load Washer",
    room: "Laundry",
    model: "WM4000HWA / SN-11820",
    purchaseDate: "2024-01-20",
    warrantyMonths: "12",
    receipt: "Retailer account archive",
    maintenance: "Tub clean cycle · monthly",
  });
  render();
  statusEl.textContent = "Sample binder loaded. Replace with your own appliances and receipts.";
});

byId("clear-all").addEventListener("click", () => {
  if (!hasData()) return;
  if (!window.confirm("Clear all home details and appliance items?")) return;
  byId("home-name").value = "";
  byId("walkthrough-date").value = todayISO();
  list.replaceChildren();
  render();
  statusEl.textContent = "Binder cleared.";
});

byId("print-binder").addEventListener("click", () => window.print());

byId("walkthrough-date").value = initialWalkthroughDate;
render();
