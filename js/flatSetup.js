const BLOCK_RULES = {
  A: { maxFloor: 14, maxApt: 12 },
  B: { maxFloor: 14, maxApt: 12 },
  C: { maxFloor: 14, maxApt: 16 },
  D: { maxFloor: 14, maxApt: 12 },
  E: { maxFloor: 14, maxApt: 16 },
  F: { maxFloor: 12, maxApt: 6 },
};

function fillSelect(selectEl, placeholder, items) {
  selectEl.innerHTML = `<option value="">${placeholder}</option>`;
  items.forEach(({ value, label }) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    selectEl.appendChild(opt);
  });
}

export function updateFloorAndUnitOptions(flatBlock) {
  const block = flatBlock.value;
  const rule = BLOCK_RULES[block];

  if (!rule) {
    fillSelect(flatFloor, "Floor", []);
    fillSelect(flatUnit, "Flat", []);
    flatFloor.disabled = true;
    flatUnit.disabled = true;
    return;
  }

  const floors = Array.from({ length: rule.maxFloor }, (_, i) => {
    const num = String(i + 1);
    return { value: num, label: `Floor ${num}` };
  });
  fillSelect(flatFloor, "Floor", floors);
  flatFloor.disabled = false;

  fillSelect(flatUnit, "Flat", []);
  flatUnit.disabled = true;
  flatError.textContent = "";
}

export function updateUnitOptions(flatBlock, flatFloor) {
  const block = flatBlock.value;
  const floor = flatFloor.value;
  const rule = BLOCK_RULES[block];

  if (!rule || !floor) {
    fillSelect(flatUnit, "Flat", []);
    flatUnit.disabled = true;
    return;
  }

  const units = Array.from({ length: rule.maxApt }, (_, i) => {
    const padded = String(i + 1).padStart(2, "0");
    return { value: padded, label: `${floor}${padded}` };
  });
  fillSelect(flatUnit, "Flat", units);
  flatUnit.disabled = false;
  flatError.textContent = "";
}

export function getSelectedFlat(flatBlock, flatFloor, flatUnit) {
  const block = flatBlock.value;
  const floor = flatFloor.value;
  const unit = flatUnit.value;

  if (!block || !floor || !unit) {
    return { valid: false, message: "Please select Block, Floor, and Flat." };
  }
  return { valid: true, normalized: `${block} ${floor}${unit}` };
}
