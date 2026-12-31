"use strict";

const byId = (id) => document.getElementById(id);

// Sourced from SowGather CE30 temperate vegetable & herb planning dataset
// [id, name, family, plantCm, rowCm, sun, minTempC, sowOffsetDays, plantOutOffsetDays, daysToHarvest, yieldMinKgM2, yieldMaxKgM2]
const CROPS = [
  ["tomato", "Stake tomato", "Solanaceae", 60, 60, "full_sun", 10, -42, 7, 70, 3, 6],
  ["sweet-pepper", "Sweet pepper", "Solanaceae", 40, 60, "full_sun", 13, -70, 10, 75, 1.5, 3.5],
  ["eggplant", "Eggplant", "Solanaceae", 50, 65, "full_sun", 15, -63, 14, 75, 1.2, 3],
  ["cucumber", "Pickling cucumber", "Cucurbitaceae", 25, 120, "full_sun", 12, 7, null, 55, 1.2, 3],
  ["zucchini", "Zucchini", "Cucurbitaceae", 80, 120, "full_sun", 12, 7, null, 55, 2, 4],
  ["pumpkin", "Winter squash (Hokkaido)", "Cucurbitaceae", 100, 200, "full_sun", 12, 7, null, 105, 0.8, 2.5],
  ["bush-bean", "Bush green bean", "Fabaceae", 10, 40, "full_sun", 10, 7, null, 60, 1.2, 2.5],
  ["pole-bean", "Climbing green bean", "Fabaceae", 10, 60, "full_sun", 10, 10, null, 65, 1.3, 2.8],
  ["garden-pea", "Garden pea (shelling)", "Fabaceae", 5, 30, "full_sun", 2, -35, null, 65, 0.7, 1.5],
  ["carrot", "Carrot", "Apiaceae", 5, 30, "full_sun", 2, -28, null, 80, 2, 4],
  ["beetroot", "Beetroot", "Amaranthaceae", 10, 30, "partial_sun", 3, -21, null, 60, 2, 4],
  ["radish", "Spring radish", "Brassicaceae", 4, 20, "partial_sun", 2, -28, null, 30, 0.9, 2],
  ["spinach", "Spinach", "Amaranthaceae", 10, 25, "partial_sun", 1, -35, null, 45, 0.8, 2],
  ["butterhead-lettuce", "Butterhead lettuce", "Asteraceae", 30, 25, "partial_sun", 2, -49, -21, 50, 2, 4],
  ["chard", "Swiss chard", "Amaranthaceae", 20, 35, "partial_sun", 3, -21, null, 60, 1.5, 3.5],
  ["broccoli", "Broccoli", "Brassicaceae", 45, 50, "full_sun", 3, -56, -21, 70, 1, 2.2],
  ["early-cabbage", "Early white cabbage", "Brassicaceae", 40, 50, "full_sun", 3, -56, -21, 80, 2.5, 5],
  ["cauliflower", "Cauliflower", "Brassicaceae", 45, 50, "full_sun", 5, -49, -14, 70, 1.4, 3],
  ["kohlrabi", "Early kohlrabi", "Brassicaceae", 25, 25, "partial_sun", 3, -49, -21, 50, 1.8, 3.5],
  ["bulb-onion", "Bulb onion (from seed)", "Amaryllidaceae", 10, 30, "full_sun", 2, -35, null, 115, 2, 4],
  ["leek", "Autumn leek", "Amaryllidaceae", 12, 40, "full_sun", 3, -56, 0, 110, 2, 4],
  ["potato", "Early potato", "Solanaceae", 30, 65, "full_sun", 3, -21, null, 95, 2, 4],
  ["sweet-corn", "Early sweet corn", "Poaceae", 25, 50, "full_sun", 10, 10, null, 85, 0.8, 1.7],
  ["parsnip", "Parsnip", "Apiaceae", 12, 35, "full_sun", 2, -28, null, 120, 1.8, 3.5],
  ["basil", "Sweet basil", "Lamiaceae", 25, 30, "full_sun", 12, -28, 14, 35, 0.4, 1.2],
  ["dill", "Dill (leaf)", "Apiaceae", 10, 25, "full_sun", 3, -21, null, 45, 0.3, 0.9],
  ["flat-leaf-parsley", "Flat-leaf parsley", "Apiaceae", 15, 35, "partial_sun", 3, -28, null, 85, 0.5, 1.3],
  ["cilantro", "Coriander (cilantro)", "Apiaceae", 10, 30, "full_sun", 3, -21, null, 45, 0.3, 0.9],
  ["chives", "Chives (clumps)", "Amaryllidaceae", 25, 30, "partial_sun", 3, -56, -14, 55, 0.3, 0.8],
  ["marjoram", "Sweet marjoram", "Lamiaceae", 20, 30, "full_sun", 10, -42, 7, 55, 0.25, 0.75],
].map(([id, name, family, plantCm, rowCm, sun, minTempC, sowOffset, outOffset, daysToHarvest, yieldMin, yieldMax]) => ({
  id, name, family, plantCm, rowCm, sun, minTempC, sowOffset, outOffset, daysToHarvest, yieldMin, yieldMax,
}));

const cropMap = new Map(CROPS.map((c) => [c.id, c]));
const fmtNum = (val, digits = 1) => new Intl.NumberFormat("en", { maximumFractionDigits: digits }).format(val);
const fmtDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showResult(id, headline, detail, error = false) {
  const out = byId(id);
  const strong = el("strong", headline);
  out.replaceChildren(strong, " ", detail);
  out.toggleAttribute("data-error", error);
}

// --- 1. Raised-bed spacing & yield calculator ---
const spacingCrop = byId("spacing-crop");
const spacingUnit = byId("spacing-unit");
const bedLength = byId("bed-length");
const bedWidth = byId("bed-width");
const plantSpacing = byId("plant-spacing");
const rowSpacing = byId("row-spacing");

for (const crop of CROPS) {
  spacingCrop.append(new Option(`${crop.name} (${crop.plantCm} × ${crop.rowCm} cm)`, crop.id));
}

function cmToIn(cm) { return cm / 2.54; }
function inToCm(inches) { return inches * 2.54; }
function ftToCm(ft) { return ft * 30.48; }

function applyCropDefaults() {
  const crop = cropMap.get(spacingCrop.value);
  const imperial = spacingUnit.value === "imperial";
  const unit = imperial ? "in" : "cm";
  byId("plant-unit-label").textContent = `Within-row (${unit})`;
  byId("row-unit-label").textContent = `Between rows (${unit})`;
  plantSpacing.value = imperial ? Number(cmToIn(crop.plantCm).toFixed(1)) : crop.plantCm;
  rowSpacing.value = imperial ? Number(cmToIn(crop.rowCm).toFixed(1)) : crop.rowCm;
}

function calculateSpacing() {
  const crop = cropMap.get(spacingCrop.value);
  const imperial = spacingUnit.value === "imperial";
  const lengthRaw = bedLength.valueAsNumber;
  const widthRaw = bedWidth.valueAsNumber;
  const plantRaw = plantSpacing.valueAsNumber;
  const rowRaw = rowSpacing.valueAsNumber;

  if (![lengthRaw, widthRaw, plantRaw, rowRaw].every((n) => Number.isFinite(n) && n > 0)) {
    byId("bed-diagram").replaceChildren();
    return showResult("spacing-result", "Check bed dimensions.", "Enter positive numbers for bed length, width, and plant spacing.", true);
  }

  const lengthCm = imperial ? ftToCm(lengthRaw) : lengthRaw;
  const widthCm = imperial ? ftToCm(widthRaw) : widthRaw;
  const pCm = imperial ? inToCm(plantRaw) : plantRaw;
  const rCm = imperial ? inToCm(rowRaw) : rowRaw;

  const rowsAlongWidth = Math.max(0, Math.floor(widthCm / rCm));
  const plantsPerRow = Math.max(0, Math.floor(lengthCm / pCm));
  const total1 = rowsAlongWidth * plantsPerRow;

  const rowsAlongLength = Math.max(0, Math.floor(lengthCm / rCm));
  const plantsPerRowAlt = Math.max(0, Math.floor(widthCm / pCm));
  const total2 = rowsAlongLength * plantsPerRowAlt;

  const useAlt = total2 > total1;
  const rows = useAlt ? rowsAlongLength : rowsAlongWidth;
  const perRow = useAlt ? plantsPerRowAlt : plantsPerRow;
  const total = Math.max(total1, total2);

  if (total === 0) {
    byId("bed-diagram").replaceChildren();
    return showResult("spacing-result", "Bed is smaller than one plant’s spacing.", `${crop.name} needs at least ${fmtNum(pCm, 0)} × ${fmtNum(rCm, 0)} cm per plant.`, true);
  }

  const grossAreaM2 = (lengthCm * widthCm) / 10_000;
  const plantedAreaM2 = Math.min(grossAreaM2, (total * pCm * rCm) / 10_000);
  const yieldMinKg = plantedAreaM2 * crop.yieldMin;
  const yieldMaxKg = plantedAreaM2 * crop.yieldMax;
  const areaLabel = imperial ? `${fmtNum(plantedAreaM2 * 10.7639)} sq ft` : `${fmtNum(plantedAreaM2, 2)} m²`;
  const yieldLabel = imperial
    ? `${fmtNum(yieldMinKg * 2.20462)}–${fmtNum(yieldMaxKg * 2.20462)} lb`
    : `${fmtNum(yieldMinKg)}–${fmtNum(yieldMaxKg)} kg`;

  showResult(
    "spacing-result",
    `${total} ${total === 1 ? "plant" : "plants"} (${rows} ${rows === 1 ? "row" : "rows"} × ${perRow}).`,
    `Planted area: ${areaLabel}. Typical fresh harvest prior for ${crop.name}: ${yieldLabel} over one cycle.`
  );

  // Render mini dot diagram (capped for clean display)
  const diagram = byId("bed-diagram");
  const shownRows = Math.min(rows, 8);
  const shownCols = Math.min(perRow, 16);
  const caption = el(
    "p",
    rows > shownRows || perRow > shownCols
      ? `Layout preview (showing ${shownRows} of ${rows} rows × ${shownCols} of ${perRow} plants per row):`
      : `Layout preview (${rows} × ${perRow}):`,
    "bed-diagram-caption"
  );
  const grid = el("div", "", "bed-dots");
  grid.style.gridTemplateColumns = `repeat(${shownCols}, minmax(0, 1fr))`;
  for (let i = 0; i < shownRows * shownCols; i++) {
    grid.append(el("span", "", "bed-dot"));
  }
  diagram.replaceChildren(caption, grid);
}

spacingCrop.addEventListener("change", () => {
  applyCropDefaults();
  calculateSpacing();
});

spacingUnit.addEventListener("change", () => {
  const imperial = spacingUnit.value === "imperial";
  const unit = imperial ? "in" : "cm";
  byId("plant-unit-label").textContent = `Within-row (${unit})`;
  byId("row-unit-label").textContent = `Between rows (${unit})`;
  const convBed = (v) => (imperial ? v / 30.48 : v * 30.48);
  const convSpace = (v) => (imperial ? cmToIn(v) : inToCm(v));
  if (Number.isFinite(bedLength.valueAsNumber) && bedLength.valueAsNumber > 0) {
    bedLength.value = Number(convBed(bedLength.valueAsNumber).toFixed(imperial ? 2 : 0));
  }
  if (Number.isFinite(bedWidth.valueAsNumber) && bedWidth.valueAsNumber > 0) {
    bedWidth.value = Number(convBed(bedWidth.valueAsNumber).toFixed(imperial ? 2 : 0));
  }
  if (Number.isFinite(plantSpacing.valueAsNumber) && plantSpacing.valueAsNumber > 0) {
    plantSpacing.value = Number(convSpace(plantSpacing.valueAsNumber).toFixed(1));
  }
  if (Number.isFinite(rowSpacing.valueAsNumber) && rowSpacing.valueAsNumber > 0) {
    rowSpacing.value = Number(convSpace(rowSpacing.valueAsNumber).toFixed(1));
  }
  calculateSpacing();
});

byId("reset-spacing").addEventListener("click", () => {
  applyCropDefaults();
  calculateSpacing();
});

byId("spacing-form").addEventListener("submit", (e) => {
  e.preventDefault();
  calculateSpacing();
});

// --- 2. 3-Year Crop Rotation Checker ---
const rotTarget = byId("rotation-target");
const rotSelects = [byId("rotation-y1"), byId("rotation-y2"), byId("rotation-y3")];

for (const crop of CROPS) {
  rotTarget.append(new Option(`${crop.name} — ${crop.family}`, crop.id));
}
for (const sel of rotSelects) {
  sel.append(new Option("Unknown", ""));
  sel.append(new Option("Fallow / no crop", "fallow"));
  for (const crop of CROPS) {
    sel.append(new Option(`${crop.name} (${crop.family})`, crop.id));
  }
}

function checkRotation() {
  const target = cropMap.get(rotTarget.value);
  const history = rotSelects.map((sel, idx) => ({
    yearsAgo: idx + 1,
    value: sel.value,
    crop: sel.value && sel.value !== "fallow" ? cropMap.get(sel.value) : null,
  }));

  const usedFamilies = new Set(history.filter((h) => h.crop).map((h) => h.crop.family));
  const unknownYears = history.filter((h) => !h.value).map((h) => `Year −${h.yearsAgo}`);
  const conflicts = history.filter((h) => h.crop && h.crop.family === target.family);
  const sugBox = byId("rotation-suggestions");

  if (conflicts.length) {
    const details = conflicts
      .map((c) => `${c.crop.name} (${c.yearsAgo} ${c.yearsAgo === 1 ? "year" : "years"} ago)`)
      .join(", ");
    showResult(
      "rotation-result",
      `Rotation conflict (${target.family}).`,
      `${target.name} shares the ${target.family} family with ${details}. Wait until 3 full seasons have passed before repeating this family in the same bed.`,
      true
    );
    const safeCrops = CROPS.filter((c) => !usedFamilies.has(c.family));
    const safeFamilies = [...new Set(safeCrops.map((c) => c.family))].slice(0, 4);
    const intro = el(
      "p",
      unknownYears.length
        ? `Families absent from entered seasons (verify ${unknownYears.join(", ")}):`
        : "Safe botanical families for this bed this season:"
    );
    const ul = el("ul");
    for (const fam of safeFamilies) {
      const examples = safeCrops.filter((c) => c.family === fam).slice(0, 3).map((c) => c.name).join(", ");
      ul.append(el("li", `${fam}: ${examples}`));
    }
    sugBox.replaceChildren(intro, ul);
  } else if (unknownYears.length === 3) {
    showResult(
      "rotation-result",
      `3-year history not entered for ${target.name} (${target.family}).`,
      "Select what grew in this bed (or Fallow / no crop) for each of the past 3 seasons to check for same-family conflicts."
    );
    sugBox.replaceChildren();
  } else if (unknownYears.length > 0) {
    showResult(
      "rotation-result",
      `No conflict in entered seasons for ${target.name} (${target.family}).`,
      `History is incomplete (${unknownYears.join(", ")} unknown), so full 3-year clearance cannot be confirmed.`
    );
    sugBox.replaceChildren();
  } else {
    showResult(
      "rotation-result",
      `Good rotation for ${target.name} (${target.family}).`,
      usedFamilies.size
        ? `No ${target.family} crops were grown in this bed over the last 3 seasons (previous families: ${[...usedFamilies].join(", ")}).`
        : `Bed was fallow for all 3 prior seasons, so ${target.name} is clear to plant.`
    );
    sugBox.replaceChildren();
  }
}

byId("rotation-form").addEventListener("submit", (e) => {
  e.preventDefault();
  checkRotation();
});

byId("rotation-clear").addEventListener("click", () => {
  for (const sel of rotSelects) sel.value = "";
  checkRotation();
});

// --- 3. Frost-Date Sowing & Harvest Calendar ---
const frostInput = byId("frost-date");
const sunFilter = byId("sun-filter");
const methodFilter = byId("method-filter");
const tempUnit = byId("temp-unit");

function addDays(baseMs, days) {
  return new Date(baseMs + days * 86_400_000);
}

function formatTemp(tempC) {
  if (tempUnit.value === "f") return `${Math.round(tempC * 9 / 5 + 32)} °F`;
  return `${tempC} °C`;
}

function renderCalendar() {
  const tbody = byId("calendar-body");
  const baseMs = frostInput.valueAsNumber;
  if (!Number.isFinite(baseMs)) {
    const tr = el("tr");
    const td = el("td", "Enter a valid last spring frost date above to generate the calendar.");
    td.colSpan = 6;
    tr.append(td);
    tbody.replaceChildren(tr);
    return;
  }

  const sun = sunFilter.value;
  const method = methodFilter.value;
  const filtered = CROPS.filter((crop) => {
    if (sun === "full_sun" && crop.sun !== "full_sun") return false;
    if (sun === "partial_sun" && crop.sun !== "partial_sun") return false;
    const isIndoor = crop.outOffset !== null;
    if (method === "indoor" && !isIndoor) return false;
    if (method === "direct" && isIndoor) return false;
    return true;
  });

  const rows = filtered.map((crop) => {
    const tr = el("tr");
    const isIndoor = crop.outOffset !== null;
    const sowDate = addDays(baseMs, crop.sowOffset);
    const outDate = isIndoor ? addDays(baseMs, crop.outOffset) : null;
    const clockBase = isIndoor ? outDate.getTime() : sowDate.getTime();
    const harvestDate = addDays(clockBase, crop.daysToHarvest);

    const th = el("th");
    th.scope = "row";
    th.append(crop.name, el("span", `${crop.family} · ${crop.sun === "full_sun" ? "Full sun" : "Partial sun ok"}`, "crop-family"));

    const tdMethod = el("td");
    tdMethod.append(el("span", isIndoor ? "Start indoors" : "Direct outdoors", "badge"));

    const tdSow = el("td", fmtDate.format(sowDate));
    const tdOut = el("td", outDate ? fmtDate.format(outDate) : "—");
    const tdTemp = el("td", formatTemp(crop.minTempC));
    const tdHarvest = el("td", `${fmtDate.format(harvestDate)} (~${crop.daysToHarvest}d)`);

    tr.append(th, tdMethod, tdSow, tdOut, tdTemp, tdHarvest);
    return tr;
  });

  tbody.replaceChildren(...rows);
}

const currentYear = new Date().getFullYear();
frostInput.value = `${currentYear}-05-15`;

frostInput.addEventListener("input", renderCalendar);
sunFilter.addEventListener("change", renderCalendar);
methodFilter.addEventListener("change", renderCalendar);
tempUnit.addEventListener("change", renderCalendar);

document.querySelectorAll("[data-frost]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const year = frostInput.value ? frostInput.value.slice(0, 4) : String(currentYear);
    frostInput.value = `${year}-${btn.dataset.frost}`;
    renderCalendar();
  });
});

// Initialize all modules
applyCropDefaults();
calculateSpacing();
checkRotation();
renderCalendar();
