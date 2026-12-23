"use strict";

const byId = (id) => document.getElementById(id);
const form = byId("pet-form");
const rows = byId("medications");
const preview = byId("log");
const date = byId("start-date");
const print = byId("print-log");
const status = byId("editor-status");
const dayLabel = new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const checks = new Map();
const initialDate = today();
let nextId = 0;

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function value(id) {
  return byId(id).value.trim();
}

function petDetails() {
  return { name: value("pet-name"), species: value("species"), weight: value("weight"), vet: value("vet") };
}

function today() {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
}

function updateHeadings() {
  [...rows.children].forEach((row, index) => {
    row.querySelector("h3").textContent = `Medication ${index + 1}`;
    row.querySelector(".remove-med").setAttribute("aria-label", `Remove medication ${index + 1}`);
  });
}

function addMedication(data = {}) {
  const row = byId("med-template").content.firstElementChild.cloneNode(true);
  row.dataset.medId = String(++nextId);
  for (const [field, text] of Object.entries(data)) {
    row.querySelector(`[data-field="${field}"]`).value = text;
  }
  rows.append(row);
  updateHeadings();
  return row.querySelector('[data-field="name"]');
}

const schedules = {
  am: ["AM"],
  pm: ["PM"],
  twice: ["AM", "PM"],
  eight: ["Dose 1", "Dose 2", "Dose 3"],
  needed: ["If given"],
};

function medications() {
  return [...rows.children].map((row, index) => {
    const { name, dose, schedule, times, notes } = Object.fromEntries(
      [...row.querySelectorAll("[data-field]")].map((input) => [input.dataset.field, input.value.trim()])
    );
    row.querySelector(".custom-times").hidden = schedule !== "custom";
    const custom = times.split(",").map((time) => time.trim()).filter(Boolean);
    const slots = schedule === "custom" ? (custom.length ? [...new Set(custom)] : ["Dose time"]) : schedules[schedule];
    return {
      id: row.dataset.medId,
      name,
      displayName: name || `Medication ${index + 1}`,
      dose,
      notes,
      schedule: { eight: "Every 8 hours", needed: "As needed" }[schedule] || slots.join(" / "),
      slots,
      error: schedule === "custom" && custom.length > 6,
    };
  });
}

function makeDateHeading(day) {
  const heading = element("th");
  heading.scope = "col";
  heading.append(element("span", dayLabel.format(day)), element("span", shortDate.format(day)));
  return heading;
}

function makeDoseBox(med, day, slot) {
  const key = JSON.stringify([med.id, med.name, med.dose, day.toISOString(), slot]);
  const box = element("input");
  box.type = "checkbox";
  box.checked = checks.has(key);
  box.setAttribute("aria-label", `${med.displayName}, ${fullDate.format(day)}, ${slot}`);
  box.addEventListener("change", () => {
    if (box.checked) checks.set(key, med.id);
    else checks.delete(key);
  });
  return box;
}

function doseTable(days, meds) {
  const table = element("table", "", "dose-table");
  const head = table.createTHead().insertRow();
  const label = element("th", "Medication / schedule");
  label.scope = "col";
  head.append(label, ...days.map(makeDateHeading));
  const body = table.createTBody();
  for (const med of meds) {
    const row = body.insertRow();
    const heading = element("th");
    heading.scope = "row";
    heading.append(element("strong", med.displayName));
    if (med.dose) heading.append(element("span", med.dose));
    heading.append(element("span", med.schedule));
    if (med.notes) heading.append(element("span", med.notes));
    row.append(heading);
    for (const day of days) {
      const cell = row.insertCell();
      const boxes = element("div", "", "dose-boxes");
      boxes.append(...med.slots.map((slot) => makeDoseBox(med, day, slot)));
      cell.append(boxes);
    }
  }
  return table;
}

function notesTable(days) {
  const table = element("table", "", "notes-table");
  const head = table.createTHead().insertRow();
  for (const name of ["Date", "Symptoms, changes, and notes (include dose/time if given as needed)"]) {
    const heading = element("th", name);
    heading.scope = "col";
    head.append(heading);
  }
  const body = table.createTBody();
  for (const day of days) {
    const row = body.insertRow();
    const heading = element("th", `${dayLabel.format(day)} · ${shortDate.format(day)}`);
    heading.scope = "row";
    row.append(heading);
    row.insertCell();
  }
  return table;
}

function weekSheet(days, index, meds, pet) {
  const section = element("section", "", "log-week");
  const first = days[0];
  const last = days.at(-1);
  const header = element("header", "", "week-heading");
  header.append(
    element("p", `CareWhisk · Week ${index + 1} of 5`, "eyebrow"),
    element("h3", "Vet-Ready Medication & Symptom Log"),
    element("p", `${fullDate.format(first)} – ${fullDate.format(last)}`, "week-range"),
    element("p", [`Pet: ${pet.name || "________________"}`, pet.species, pet.weight, pet.vet && `Vet: ${pet.vet}`].filter(Boolean).join(" · "), "pet-line"),
  );
  section.append(header);
  if (meds.length) section.append(doseTable(days, meds));
  else section.append(element("p", "No medications listed. Use the notes below for observations.", "tool-copy"));
  section.append(notesTable(days));
  return section;
}

function render() {
  const meds = medications();
  const start = date.valueAsNumber;
  const error = !date.validity.valid || !Number.isFinite(start)
    ? "Enter a valid start date to generate the 30-day log."
    : meds.some((med) => med.error) ? "Use no more than six comma-separated times per custom schedule." : "";
  print.disabled = Boolean(error);
  if (error) {
    preview.replaceChildren(element("p", error, "tool-result"));
    status.textContent = error;
    return;
  }
  const pet = petDetails();
  const days = Array.from({ length: 30 }, (_, index) => new Date(start + index * 86_400_000));
  preview.replaceChildren(...Array.from({ length: 5 }, (_, index) => weekSheet(days.slice(index * 7, index * 7 + 7), index, meds, pet)));
}

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("input", () => {
  status.textContent = "";
  render();
});

byId("add-med").addEventListener("click", () => {
  const name = addMedication();
  render();
  if (!print.disabled) status.textContent = "Medication added.";
  name.focus();
});

rows.addEventListener("click", (event) => {
  const button = event.target.closest(".remove-med");
  if (!button) return;
  const row = button.closest(".med-row");
  const nextFocus = (row.nextElementSibling || row.previousElementSibling)?.querySelector(".remove-med") || byId("add-med");
  for (const [key, medId] of checks) {
    if (medId === row.dataset.medId) checks.delete(key);
  }
  row.remove();
  updateHeadings();
  render();
  if (!print.disabled) status.textContent = "Medication removed.";
  nextFocus.focus();
});

byId("load-sample").addEventListener("click", () => {
  const hasEntries = Object.values(petDetails()).some(Boolean) || date.value !== initialDate ||
    rows.childElementCount > 0 || checks.size > 0;
  if (hasEntries && !window.confirm("Replace this log with sample data? Pet details, medications, notes, and dose checkoffs will be lost.")) return;

  byId("pet-name").value = "Miso (sample)";
  byId("species").value = "Cat";
  byId("weight").value = "4.2 kg";
  byId("vet").value = "Example Animal Clinic";
  date.value = today();
  rows.replaceChildren();
  checks.clear();
  addMedication({ name: "Sample medication A", dose: "As prescribed", schedule: "twice", notes: "Confirm instructions on the label" });
  addMedication({ name: "Sample medication B", dose: "As prescribed", schedule: "needed" });
  render();
  status.textContent = "Sample loaded. Replace the example with your vet’s instructions.";
});

print.addEventListener("click", () => window.print());
date.value = initialDate;
render();
