"use strict";

const byId = (id) => document.getElementById(id);
const num = (id) => byId(id).valueAsNumber;
const liters = (volume, unit) => unit === "gal" ? volume * 3.785411784 : volume;
const format = (value, digits = 2) => new Intl.NumberFormat("en", { maximumFractionDigits: digits }).format(value);
const positive = (value) => Number.isFinite(value) && value > 0;
const nonnegative = (value) => Number.isFinite(value) && value >= 0;

function show(id, headline, detail, error = false) {
  const output = byId(id);
  const strong = document.createElement("strong");
  strong.textContent = headline;
  output.replaceChildren(strong, " ", detail);
  output.toggleAttribute("data-error", error);
}

const parameters = {
  alk: { unit: "dKH", products: [
    ["Red Sea Foundation B (liquid)", 0.1],
    ["BRS 2-Part Soda Ash (mixed solution)"],
    ["BRS 2-Part Baking Soda (mixed solution)"],
    ["Seachem Reef Fusion 2", 0.1232],
  ] },
  ca: { unit: "ppm", products: [
    ["Red Sea Foundation A (liquid)", 2],
    ["BRS 2-Part Calcium (mixed solution)"],
    ["Seachem Reef Fusion 1", 1],
  ] },
  mg: { unit: "ppm", products: [
    ["Red Sea Foundation C (liquid)", 1],
    ["BRS Magnesium Mix (mixed solution)"],
  ] },
};

const parameter = byId("parameter");
const supplement = byId("supplement");

function setStrength() {
  const { products } = parameters[parameter.value];
  const strength = products[supplement.selectedIndex - 1]?.[1];
  byId("label-dose").value = strength ? 1 : "";
  byId("label-volume").value = strength ? 100 : "";
  byId("label-unit").value = "l";
  byId("label-raise").value = strength ?? "";
  byId("dose-cap").value = "";
  byId("strength-note").textContent = strength
    ? "Prefilled for the liquid formulation. Verify the rate on your bottle; edit if it differs."
    : "Enter the label or manufacturer’s dosing example for the exact liquid or mixed recipe.";
}

function setParameter() {
  const { unit, products } = parameters[parameter.value];
  supplement.replaceChildren(new Option("Custom / enter label strength"),
    ...products.map(([label]) => new Option(label)));
  for (const [id, label] of [["current-label", "Current"], ["target-label", "Target"], ["raise-label", "Raises by"]]) {
    byId(id).textContent = `${label} (${unit})`;
  }
  byId("dose-current").value = "";
  byId("dose-target").value = "";
  setStrength();
}

setParameter();
parameter.addEventListener("change", setParameter);
supplement.addEventListener("change", setStrength);

const doseForm = byId("dose-form");
const waterForm = byId("water-form");
const hasValue = (id) => byId(id).value !== "" || byId(id).validity.badInput;

for (const [form, result, pending] of [
  [doseForm, "dose-result", "Calculate dose to update the estimate."],
  [waterForm, "water-result", "Calculate water change to update the estimate."],
]) {
  form.addEventListener("input", () => {
    const output = byId(result);
    if (output.firstElementChild) {
      output.textContent = pending;
      output.removeAttribute("data-error");
    }
  });
}

doseForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = (...args) => show("dose-result", ...args);
  const volume = liters(num("dose-volume"), byId("dose-unit").value);
  const current = num("dose-current");
  const target = num("dose-target");
  const labelDose = num("label-dose");
  const labelVolume = liters(num("label-volume"), byId("label-unit").value);
  const labelRaise = num("label-raise");
  const cap = num("dose-cap");
  if (!positive(volume) || !positive(current) || !positive(target)) {
    return result("Check your readings.", "Enter a positive water volume and current and target readings.", true);
  }
  if (target <= current) {
    return result("No dose needed.", "This calculator only estimates increases; do not add supplement to lower a reading.");
  }
  if (![labelDose, labelVolume, labelRaise].every(positive) || (hasValue("dose-cap") && !positive(cap))) {
    return result("Check product strength.", "Enter positive values for the label dose, volume, rise, and daily cap if provided.", true);
  }
  const total = (target - current) / labelRaise * (volume / labelVolume) * labelDose;
  const days = Math.ceil(total / cap);
  if (!positive(total) || (positive(cap) && !Number.isSafeInteger(days))) {
    return result("Values are out of range.", "Check your units and the numbers on the product label.", true);
  }
  const amount = total < 0.01 ? "Less than 0.01" : format(total);
  const detail = days > 1
    ? `At the entered cap, this would take at least ${format(days, 0)} days. Retest before each additional dose.`
    : "This is the total correction, not a daily recommendation. Follow the label and retest.";
  result(`${amount} mL estimated total.`, detail);
});

const salinityIds = ["salinity-current", "salinity-new", "salinity-target"];
const salinityUnit = byId("salinity-unit");
salinityUnit.addEventListener("change", () => {
  const placeholders = salinityUnit.value === "sg" ? ["1.025", "1.026", "1.026"] : ["34", "35", "35"];
  salinityIds.forEach((id, index) => {
    byId(id).value = "";
    byId(id).placeholder = placeholders[index];
  });
});

waterForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const result = (...args) => show("water-result", ...args);
  const volume = num("water-volume");
  const replaced = num("water-replaced");
  const count = num("water-count");
  if (!positive(volume) || !nonnegative(replaced) || replaced > volume || !Number.isInteger(count) || count < 1 || count > 100) {
    return result("Check your volumes and count.", "Replacement must be between zero and the tank volume (using the same unit), with 1–100 changes.", true);
  }
  const fraction = replaced / volume;
  const remaining = Math.pow(1 - fraction, count);
  const detail = [`About ${format(100 * (1 - remaining))}% theoretical nutrient reduction after ${count} ${count === 1 ? "change" : "changes"}.`];
  if (salinityIds.some(hasValue)) {
    const [current, fresh, target] = salinityIds.map(num);
    const sg = salinityUnit.value === "sg";
    const valid = (value) => Number.isFinite(value) && (sg ? value >= 1 && value <= 1.06 : value >= 0 && value <= 80);
    if (!valid(current) || (hasValue("salinity-new") && !valid(fresh)) ||
        (hasValue("salinity-target") && !valid(target)) || (!valid(fresh) && !valid(target))) {
      return result("Check salinity entries.", `Enter current salinity and at least one of replacement or target salinity. Use ${sg ? "SG from 1.000 to 1.060" : "0–80 ppt"}.`, true);
    }
    const fmtSalt = (value) => sg ? `${value.toFixed(4)} SG` : `${format(value)} ppt`;
    if (valid(fresh)) {
      detail.push(`Estimated tank salinity: ${fmtSalt(fresh + (current - fresh) * (1 - fraction))} after one change${count > 1
        ? `, ${fmtSalt(fresh + (current - fresh) * remaining)} after ${count}` : ""}.`);
    }
    if (valid(target)) {
      const exchanged = 1 - remaining;
      const needed = current + (target - current) / exchanged;
      if (exchanged === 0) {
        detail.push("A zero-volume change won’t alter salinity.");
      } else if (!valid(needed)) {
        detail.push("The target would require replacement salinity outside this calculator’s range. Recheck the plan.");
      } else {
        detail.push(`To reach ${fmtSalt(target)} after ${count === 1 ? "one change" : `${count} identical changes`}, the mathematical mix requires ${fmtSalt(needed)} replacement water.`);
      }
    }
  }
  result(`${format(fraction * 100)}% water change.`, detail.join(" "));
});

const presets = [...document.querySelectorAll("[data-seconds]")];
const timerCount = byId("timer-count");
const progress = byId("timer-progress");
const status = byId("timer-status");
const start = byId("timer-start");
const pause = byId("timer-pause");
const beep = byId("timer-beep");
let duration = Number(presets[0].dataset.seconds) * 1000;
let remaining = duration;
let deadline = 0;
let ticker = 0;
let audio;

async function enableAudio() {
  if (!beep.checked) return;
  try {
    audio ??= new AudioContext();
    await audio.resume();
  } catch {
    beep.checked = false;
    status.textContent = "Audio unavailable. The timer still shows when the wait is complete.";
  }
}

function playBeep() {
  if (!beep.checked || audio?.state !== "running") return;
  const oscillator = audio.createOscillator();
  const gain = audio.createGain();
  const now = audio.currentTime;
  oscillator.frequency.value = 740;
  gain.gain.setValueAtTime(0.14, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
  oscillator.connect(gain).connect(audio.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.36);
}

function draw() {
  const seconds = Math.ceil(remaining / 1000);
  timerCount.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  progress.max = duration / 1000;
  progress.value = (duration - remaining) / 1000;
  start.disabled = Boolean(ticker);
  pause.disabled = !ticker;
}

function stop() {
  window.clearInterval(ticker);
  ticker = 0;
}

function reset() {
  stop();
  remaining = duration;
  status.textContent = "Ready to start.";
  start.textContent = "Start";
  draw();
}

function tick() {
  remaining = Math.max(0, deadline - Date.now());
  if (remaining === 0) {
    stop();
    start.textContent = "Start again";
    status.textContent = "Time’s up. Continue with your kit instructions.";
    playBeep();
  }
  draw();
}

start.addEventListener("click", () => {
  if (ticker) return;
  if (!remaining) remaining = duration;
  deadline = Date.now() + remaining;
  ticker = window.setInterval(tick, 100);
  status.textContent = "Counting down.";
  draw();
  void enableAudio();
});

pause.addEventListener("click", () => {
  tick();
  if (!ticker) return;
  stop();
  status.textContent = "Paused.";
  start.textContent = "Resume";
  draw();
});

presets.forEach((preset) => preset.addEventListener("click", () => {
  presets.forEach((button) => button.setAttribute("aria-pressed", String(button === preset)));
  duration = Number(preset.dataset.seconds) * 1000;
  reset();
}));

beep.addEventListener("change", enableAudio);
byId("timer-reset").addEventListener("click", reset);
document.addEventListener("visibilitychange", () => { if (ticker) tick(); });
