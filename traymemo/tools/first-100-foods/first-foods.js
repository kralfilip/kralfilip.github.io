"use strict";

const byId = (id) => document.getElementById(id);

const FOOD_GROUPS = [
  {
    id: "fruit",
    label: "Fruit",
    items: [
      "Apple", "Apricot", "Banana", "Blackberry", "Blueberry",
      "Cantaloupe", "Cherry", "Clementine", "Fig", "Grape",
      "Kiwi", "Mango", "Nectarine", "Papaya", "Peach",
      "Pear", "Pineapple", "Plum", "Raspberry", "Strawberry",
    ],
  },
  {
    id: "vegetables",
    label: "Vegetables",
    items: [
      "Asparagus", "Beet", "Bell pepper", "Bok choy", "Broccoli",
      "Brussels sprouts", "Cabbage", "Carrot", "Cauliflower", "Celery",
      "Cucumber", "Eggplant", "Green bean", "Kale", "Okra",
      "Parsnip", "Spinach", "Summer squash", "Swiss chard", "Tomato",
    ],
  },
  {
    id: "grains",
    label: "Grains & starches",
    items: [
      "Amaranth", "Barley", "Buckwheat", "Corn", "Farro",
      "Millet", "Oats", "Plantain", "Potato", "Quinoa",
      "Rice", "Sorghum", "Sweet potato", "Taro", "Teff",
    ],
  },
  {
    id: "legumes",
    label: "Beans, nuts & seeds",
    items: [
      "Adzuki bean", "Almond", "Black bean", "Cannellini bean", "Cashew",
      "Chickpea", "Edamame", "Lentil", "Lima bean", "Peanut",
      "Pinto bean", "Pumpkin seed", "Sesame", "Split pea", "Walnut",
    ],
  },
  {
    id: "proteins",
    label: "Meat, fish & eggs",
    items: [
      "Beef", "Chicken", "Cod", "Crab", "Duck",
      "Egg", "Haddock", "Lamb", "Pork", "Salmon",
      "Sardine", "Shrimp", "Tilapia", "Trout", "Turkey",
    ],
  },
  {
    id: "more",
    label: "More foods to log",
    items: [
      "Acorn squash", "Avocado", "Butternut squash", "Cassava", "Collard greens",
      "Guava", "Kohlrabi", "Leek", "Mushroom", "Peas",
      "Plain yogurt", "Pumpkin", "Ricotta", "Rutabaga", "Turnip",
    ],
  },
];

const TOP_ALLERGENS = [
  "Milk",
  "Egg",
  "Peanut",
  "Tree nuts",
  "Soy",
  "Wheat",
  "Fish",
  "Crustacean shellfish",
  "Sesame",
];

const checkedFoods = new Set();
const customFoods = [];
const allergenState = new Map(
  TOP_ALLERGENS.map((name) => [name, { tried: false, date: "", exposures: "1", notes: "" }])
);

const statusEl = byId("editor-status");
const filterInput = byId("food-filter");
const categorySelect = byId("category-filter");

function el(tag, text = "", className = "") {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function getAllGroups() {
  if (!customFoods.length) return FOOD_GROUPS;
  return [...FOOD_GROUPS, { id: "custom", label: "Custom family foods", items: customFoods, isCustom: true }];
}

function hasAnyData() {
  if (byId("child-name").value.trim() || byId("start-date").value || byId("pediatrician").value.trim()) return true;
  if (checkedFoods.size > 0 || customFoods.length > 0) return true;
  for (const entry of allergenState.values()) {
    if (entry.tried || entry.date || entry.notes.trim()) return true;
  }
  return false;
}

function populateCategoryFilter() {
  const current = categorySelect.value || "all";
  categorySelect.replaceChildren(new Option("All categories", "all"));
  for (const group of getAllGroups()) {
    categorySelect.append(new Option(group.label, group.id));
  }
  if ([...categorySelect.options].some((o) => o.value === current)) {
    categorySelect.value = current;
  }
}

function renderAllergens() {
  const container = byId("allergen-list");
  container.replaceChildren();
  for (const name of TOP_ALLERGENS) {
    const state = allergenState.get(name);
    const card = el("div", "", "allergen-card");

    const top = el("div", "", "allergen-top");
    const label = el("label", "", "allergen-toggle");
    const box = el("input");
    box.type = "checkbox";
    box.checked = state.tried;
    box.addEventListener("change", () => {
      state.tried = box.checked;
      updateSummaryAndPreview();
      badge.textContent = state.tried ? `${state.exposures}× logged` : "Not logged";
    });
    label.append(box, name);

    const badge = el("span", state.tried ? `${state.exposures}× logged` : "Not logged", "allergen-count-badge");
    top.append(label, badge);

    const inputs = el("div", "", "allergen-inputs");

    const dateLabel = el("label", "First tried", "field");
    const dateInput = el("input");
    dateInput.type = "date";
    dateInput.value = state.date;
    dateInput.addEventListener("input", () => {
      state.date = dateInput.value;
      if (state.date && !state.tried) {
        state.tried = true;
        box.checked = true;
        badge.textContent = `${state.exposures}× logged`;
      }
      updateSummaryAndPreview();
    });
    dateLabel.append(dateInput);

    const expLabel = el("label", "Exposures", "field");
    const expSelect = el("select");
    for (const opt of ["1", "2", "3+"]) {
      expSelect.append(new Option(opt === "1" ? "1st" : opt === "2" ? "2nd" : "3rd+", opt));
    }
    expSelect.value = state.exposures;
    expSelect.addEventListener("change", () => {
      state.exposures = expSelect.value;
      if (state.tried) badge.textContent = `${state.exposures}× logged`;
      updateSummaryAndPreview();
    });
    expLabel.append(expSelect);

    const noteLabel = el("label", "Notes / reaction (optional)", "field field-wide");
    const noteInput = el("input");
    noteInput.maxLength = 60;
    noteInput.placeholder = "e.g. Baked in muffin, no reaction";
    noteInput.value = state.notes;
    noteInput.addEventListener("input", () => {
      state.notes = noteInput.value;
      updateSummaryAndPreview();
    });
    noteLabel.append(noteInput);

    inputs.append(dateLabel, expLabel, noteLabel);
    card.append(top, inputs);
    container.append(card);
  }
}

function renderFoodEditor() {
  const container = byId("food-groups");
  const query = filterInput.value.trim().toLowerCase();
  const selectedCategory = categorySelect.value;
  container.replaceChildren();

  for (const group of getAllGroups()) {
    if (selectedCategory !== "all" && group.id !== selectedCategory) continue;
    const filtered = group.items.filter((item) => !query || item.toLowerCase().includes(query));
    if (!filtered.length) continue;

    const card = el("section", "", "food-group-card");
    const checkedInGroup = group.items.filter((item) => checkedFoods.has(item)).length;
    const heading = el("h3", group.label);
    heading.append(el("span", `${checkedInGroup}/${group.items.length}`));
    card.append(heading);

    const list = el("ul", "", "food-check-list");
    for (const food of filtered) {
      const li = el("li", "", "food-check-item");
      const label = el("label", "", "food-check-label");
      const box = el("input");
      box.type = "checkbox";
      box.checked = checkedFoods.has(food);
      box.addEventListener("change", () => {
        if (box.checked) checkedFoods.add(food);
        else checkedFoods.delete(food);
        heading.querySelector("span").textContent = `${group.items.filter((i) => checkedFoods.has(i)).length}/${group.items.length}`;
        updateSummaryAndPreview();
      });
      label.append(box, food);
      li.append(label);

      if (group.isCustom) {
        const removeBtn = el("button", "Remove", "secondary remove-custom");
        removeBtn.type = "button";
        removeBtn.setAttribute("aria-label", `Remove ${food}`);
        removeBtn.addEventListener("click", () => {
          const idx = customFoods.indexOf(food);
          if (idx >= 0) customFoods.splice(idx, 1);
          checkedFoods.delete(food);
          populateCategoryFilter();
          renderFoodEditor();
          updateSummaryAndPreview();
          statusEl.textContent = `Removed "${food}".`;
        });
        li.append(removeBtn);
      }
      list.append(li);
    }
    card.append(list);
    container.append(card);
  }

  if (!container.childElementCount) {
    container.append(el("p", "No foods match that filter.", "tool-copy"));
  }
}

function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)));
}

function renderPrintPreview() {
  const host = byId("printable-sheet");
  const sheet = el("article", "", "print-sheet");

  const childName = byId("child-name").value.trim();
  const startDate = formatDate(byId("start-date").value);
  const pediatrician = byId("pediatrician").value.trim();
  const totalFoods = 100 + customFoods.length;

  const header = el("header", "", "print-header");
  header.append(
    el("p", "TrayMemo · Fridge & Checkup Checklist", "eyebrow"),
    el("h3", "First 100 Foods & Top 9 Allergens"),
    el(
      "p",
      [
        childName ? `Child: ${childName}` : "Child: ________________",
        startDate ? `Started solids: ${startDate}` : null,
        pediatrician ? `Pediatrician: ${pediatrician}` : null,
        `Logged: ${checkedFoods.size}/${totalFoods} foods`,
      ].filter(Boolean).join(" · "),
      "print-meta"
    )
  );
  sheet.append(header);

  const foodGrid = el("div", "", "print-food-grid");
  for (const group of getAllGroups()) {
    const sec = el("section", "", "print-group");
    sec.append(el("h4", group.label));
    const ul = el("ul");
    for (const food of group.items) {
      const li = el("li");
      const box = el("span", checkedFoods.has(food) ? "✓" : "", "print-box");
      box.setAttribute("aria-hidden", "true");
      li.append(box, food);
      ul.append(li);
    }
    sec.append(ul);
    foodGrid.append(sec);
  }
  sheet.append(foodGrid);

  const allergenBox = el("section", "", "print-allergens");
  allergenBox.append(
    el("h4", "Top 9 U.S. Major Allergens"),
    el("p", "A checkmark is a personal record of exposure, not a sign of tolerance.")
  );

  const table = el("table", "", "print-allergen-table");
  const thead = table.createTHead().insertRow();
  for (const col of ["Allergen", "Tried", "First date", "Exposures", "Notes / reactions"]) {
    const th = el("th", col);
    th.scope = "col";
    thead.append(th);
  }
  const tbody = table.createTBody();
  for (const name of TOP_ALLERGENS) {
    const state = allergenState.get(name);
    const tr = tbody.insertRow();
    const th = el("th", name);
    th.scope = "row";
    tr.append(th);
    const tdTried = tr.insertCell();
    tdTried.textContent = state.tried ? "✓" : "☐";
    const tdDate = tr.insertCell();
    tdDate.textContent = state.tried && state.date ? formatDate(state.date) : "";
    const tdExp = tr.insertCell();
    tdExp.textContent = state.tried ? `${state.exposures}×` : "";
    const tdNote = tr.insertCell();
    tdNote.textContent = state.notes.trim();
  }
  allergenBox.append(table);
  sheet.append(allergenBox);

  const disclaimer = el(
    "p",
    "For record-keeping only. Food names are log labels, not serving instructions or medical advice. Ask your child’s pediatrician about readiness, preparation, allergies, or reactions. References: 21 U.S.C. § 321(qq) and AAP Starting Solid Foods.",
    "print-disclaimer"
  );
  sheet.append(disclaimer);

  host.replaceChildren(sheet);
}

function updateSummaryAndPreview() {
  const totalFoods = 100 + customFoods.length;
  const loggedAllergens = [...allergenState.values()].filter((e) => e.tried).length;
  byId("foods-count").textContent = String(checkedFoods.size);
  byId("foods-total").textContent = String(totalFoods);
  byId("allergens-count").textContent = String(loggedAllergens);
  renderPrintPreview();
}

byId("meta-form").addEventListener("input", () => {
  statusEl.textContent = "";
  renderPrintPreview();
});
byId("meta-form").addEventListener("submit", (e) => e.preventDefault());

filterInput.addEventListener("input", renderFoodEditor);
categorySelect.addEventListener("change", renderFoodEditor);

byId("custom-food-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = byId("custom-food-input");
  const name = input.value.trim();
  if (!name) return;
  const exists = getAllGroups().some((g) => g.items.some((i) => i.toLowerCase() === name.toLowerCase()));
  if (exists) {
    statusEl.textContent = `"${name}" is already on the list.`;
    return;
  }
  customFoods.push(name);
  checkedFoods.add(name);
  input.value = "";
  populateCategoryFilter();
  renderFoodEditor();
  updateSummaryAndPreview();
  statusEl.textContent = `Added and checked "${name}".`;
});

byId("load-sample").addEventListener("click", () => {
  if (hasAnyData() && !window.confirm("Replace your current checklist with sample data?")) return;
  byId("child-name").value = "Nora (sample)";
  byId("start-date").value = "2026-11-15";
  byId("pediatrician").value = "Oakview Pediatrics";
  checkedFoods.clear();
  customFoods.length = 0;
  for (const item of ["Avocado", "Banana", "Blueberry", "Sweet potato", "Broccoli", "Oats", "Lentil", "Egg", "Plain yogurt", "Salmon", "Peanut", "Sesame"]) {
    checkedFoods.add(item);
  }
  customFoods.push("Polenta");
  checkedFoods.add("Polenta");
  for (const [name, entry] of allergenState) {
    entry.tried = false;
    entry.date = "";
    entry.exposures = "1";
    entry.notes = "";
    if (name === "Egg") {
      entry.tried = true;
      entry.date = "2026-11-22";
      entry.exposures = "3+";
      entry.notes = "Soft scrambled strips, no reaction";
    } else if (name === "Peanut") {
      entry.tried = true;
      entry.date = "2026-11-29";
      entry.exposures = "2";
      entry.notes = "Thinned into warm oats";
    } else if (name === "Milk") {
      entry.tried = true;
      entry.date = "2026-12-03";
      entry.exposures = "3+";
      entry.notes = "Plain whole-milk yogurt";
    } else if (name === "Sesame") {
      entry.tried = true;
      entry.date = "2026-12-10";
      entry.exposures = "1";
      entry.notes = "Thin tahini swirl";
    }
  }
  populateCategoryFilter();
  renderAllergens();
  renderFoodEditor();
  updateSummaryAndPreview();
  statusEl.textContent = "Sample checklist loaded. Replace with your child’s actual records.";
});

byId("clear-all").addEventListener("click", () => {
  if (!hasAnyData()) return;
  if (!window.confirm("Clear all checked foods, allergen logs, and details?")) return;
  byId("child-name").value = "";
  byId("start-date").value = "";
  byId("pediatrician").value = "";
  checkedFoods.clear();
  customFoods.length = 0;
  for (const entry of allergenState.values()) {
    entry.tried = false;
    entry.date = "";
    entry.exposures = "1";
    entry.notes = "";
  }
  filterInput.value = "";
  categorySelect.value = "all";
  populateCategoryFilter();
  renderAllergens();
  renderFoodEditor();
  updateSummaryAndPreview();
  statusEl.textContent = "Checklist cleared.";
});

byId("print-sheet").addEventListener("click", () => window.print());

populateCategoryFilter();
renderAllergens();
renderFoodEditor();
updateSummaryAndPreview();
