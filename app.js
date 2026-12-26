// --- CONFIGURATION ---
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzroeIjJuaY5E05sEz5Ehh_Ytm6DKcYTQny6WKAHgzoPrTnkMPC17Hv0XtU_DNjZVmd/exec";
const MAX_PER_SLOT = 50;
const COUPON_PRICE = 100; // Set your per-coupon price in INR
const TIMESLOTS = [
  "12:30 PM - 1:30 PM",
  "1:30 PM - 2:30 PM",
  "2:30 PM - 3:30 PM"
];

let slotCounts = {};
const qtyInput = document.getElementById("numCoupons");
const slotContainer = document.getElementById("slotContainer");
const paymentMode = document.getElementById("paymentMode");
const upiFields = document.getElementById("upiFields");
const submitBtn = document.getElementById("submitBtn");
const statusEl = document.getElementById("status");

const whatsappInput = document.getElementById("whatsapp");
const flatInput = document.getElementById("flatNumber");
const whatsappError = document.getElementById("whatsappError");
const flatError = document.getElementById("flatError");

function setFieldState(input, errorEl, result, showWhenEmpty = false) {
  const raw = input.value.trim();
  if (!raw && !showWhenEmpty) {
    errorEl.textContent = "";
    input.classList.remove("input-invalid");
    return result.valid; // Returns true for optional fields, false for required ones
  }
  if (!result.valid) {
    errorEl.textContent = result.message;
    input.classList.add("input-invalid");
    return false;
  }
  errorEl.textContent = "";
  input.classList.remove("input-invalid");
  return true;
}

function checkFlat(showWhenEmpty = false) {
  return setFieldState(flatInput, flatError, validateAndNormalizeFlat(flatInput.value), showWhenEmpty);
}

function checkWhatsApp(showWhenEmpty = false) {
  return setFieldState(whatsappInput, whatsappError, validateIndianWhatsApp(whatsappInput.value), showWhenEmpty);
}

flatInput.addEventListener("blur", () => checkFlat(true));
flatInput.addEventListener("input", () => { if (flatError.textContent) checkFlat(false); });

whatsappInput.addEventListener("blur", () => checkWhatsApp(true));
whatsappInput.addEventListener("input", () => { if (whatsappError.textContent) checkWhatsApp(false); });

const totalAmountEl = document.getElementById("totalAmount");
const txnInput = document.getElementById("transactionId");
const txnError = document.getElementById("txnError");
const upiIdInput = document.getElementById("upiId");

function updateTotalAmount() {
  const qty = Math.max(1, parseInt(qtyInput.value, 10) || 0);
  totalAmountEl.textContent = String(qty * COUPON_PRICE);
}

function checkTxn(showWhenEmpty = false) {
  const isUpi = paymentMode.value === "UPI";
  return setFieldState(txnInput, txnError, validateUpiReference(txnInput.value, isUpi), showWhenEmpty);
}

txnInput.addEventListener("blur", () => checkTxn(true));
txnInput.addEventListener("input", () => { if (txnError.textContent) checkTxn(false); });

const BLOCK_RULES = {
  A: { maxFloor: 14, maxApt: 12 },
  B: { maxFloor: 14, maxApt: 12 },
  C: { maxFloor: 14, maxApt: 16 },
  D: { maxFloor: 14, maxApt: 12 },
  E: { maxFloor: 14, maxApt: 16 },
  F: { maxFloor: 8, maxApt: 6 },
};

function validateIndianWhatsApp(raw) {
  const value = String(raw || "").trim();
  if (!/^[6-9]\d{9}$/.test(value)) {
    return { valid: false, message: "Enter a valid 10-digit Indian mobile number (digits only)." };
  }
  return { valid: true, normalized: value };
}

function validateAndNormalizeFlat(raw) {
  const cleaned = String(raw || "").trim().toUpperCase();
  // Matches: Block A-F, optional space/hyphen, then floor + 2-digit apartment
  const match = cleaned.match(/^([A-F])[\s-]?(\d{1,2})(\d{2})$/);
  if (!match) {
    return {
      valid: false,
      message: "Use format like C 405, C-405, or C405 (Blocks A–F)."
    };
  }

  const [, block, floorStr, aptStr] = match;
  const floor = parseInt(floorStr, 10);
  const apt = parseInt(aptStr, 10);
  const rule = BLOCK_RULES[block];

  if (floor < 1 || floor > rule.maxFloor) {
    return {
      valid: false,
      message: `Block ${block} only has floors 1 to ${rule.maxFloor}.`
    };
  }

  if (apt < 1 || apt > rule.maxApt) {
    return {
      valid: false,
      message: `Block ${block}, floor ${floor} only has flats 01 to ${String(rule.maxApt).padStart(2, "0")}.`
    };
  }

  return {
    valid: true,
    normalized: `${block} ${floor}${String(apt).padStart(2, "0")}`
  };
}

// 1. Fetch live counts from Google Sheet on load
function loadCounts() {
  return new Promise((resolve, reject) => {
    const callbackName = "handleSlotCounts_" + Date.now();
    const script = document.createElement("script");
    const timer = setTimeout(() => {
      cleanup();
      slotContainer.innerHTML = `<div class="err">Timed out loading slot availability. Please refresh.</div>`;
      reject(new Error("JSONP timeout"));
    }, 10000);

    function cleanup() {
      clearTimeout(timer);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = (json) => {
      cleanup();
      slotCounts = (json && json.counts) || {};
      renderSlots();
      submitBtn.disabled = false;
      resolve(slotCounts);
    };

    script.onerror = () => {
      cleanup();
      slotContainer.innerHTML = `<div class="err">Failed to load slot availability. Please refresh.</div>`;
      reject(new Error("JSONP load error"));
    };

    const sep = SCRIPT_URL.includes("?") ? "&" : "?";
    script.src = `${SCRIPT_URL}${sep}callback=${encodeURIComponent(callbackName)}`;
    document.body.appendChild(script);
  });
}

// 2. Render & dynamically disable slots where current + selected > 50
function renderSlots() {
  const requested = parseInt(qtyInput.value, 10) || 0;
  const previouslySelected = document.querySelector('input[name="timeSlot"]:checked')?.value;

  slotContainer.innerHTML = "";

  TIMESLOTS.forEach((slot) => {
    const used = slotCounts[slot] || 0;
    const remaining = Math.max(0, MAX_PER_SLOT - used);
    const wouldOvershoot = (used + requested) > MAX_PER_SLOT;

    const label = document.createElement("label");
    label.className = "slot-option" + (wouldOvershoot ? " disabled" : "");

    const left = document.createElement("span");
    const radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "timeSlot";
    radio.value = slot;
    radio.required = true;
    radio.disabled = wouldOvershoot;
    if (!wouldOvershoot && previouslySelected === slot) {
      radio.checked = true;
    }
    left.appendChild(radio);
    left.appendChild(document.createTextNode(slot));

    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = wouldOvershoot
      ? (remaining === 0 ? "Full" : `Only ${remaining} left`)
      : `${remaining} left`;

    label.appendChild(left);
    label.appendChild(badge);
    slotContainer.appendChild(label);
  });
}

qtyInput.addEventListener("change", () => {
  renderSlots();
  updateTotalAmount();
});

function validateUpiReference(raw, isUpi) {
  const value = String(raw || "").trim();
  if (!isUpi || !value) return { valid: true, normalized: "" };
  if (!/^[a-zA-Z0-9]{4,18}$/.test(value)) {
    return {
      valid: false,
      message: "If entered, use 4–18 letters/digits (e.g., last 4–6 digits or full UTR)."
    };
  }
  return { valid: true, normalized: value.toUpperCase() };
}

paymentMode.addEventListener("change", () => {
  const isUpi = paymentMode.value === "UPI";
  upiFields.classList.toggle("hidden", !isUpi);
  upiIdInput.required = false; // Keep optional
  txnInput.required = false;
  if (!isUpi) {
    txnError.textContent = "";
    txnInput.classList.remove("input-invalid");
  }
  updateTotalAmount();
});
paymentMode.dispatchEvent(new Event("change"));

// 3. Submit form to Google Apps Script
document.getElementById("bookingForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const selectedSlot = document.querySelector('input[name="timeSlot"]:checked')?.value;
  if (!selectedSlot) {
    statusEl.className = "err";
    statusEl.textContent = "Please select an available time slot.";
    return;
  }
  const isUpi = paymentMode.value === "UPI";
  const flatCheck = validateAndNormalizeFlat(flatInput.value);
  const whatsappCheck = validateIndianWhatsApp(whatsappInput.value);
  const txnCheck = validateUpiReference(txnInput.value, isUpi);

  const flatOk = setFieldState(flatInput, flatError, flatCheck, true);
  const whatsappOk = setFieldState(whatsappInput, whatsappError, whatsappCheck, true);
  const txnOk = setFieldState(txnInput, txnError, txnCheck, false);

  if (!flatOk || !whatsappOk || !txnOk) {
    statusEl.className = "err";
    statusEl.textContent = "Please fix the highlighted fields above.";
    (!flatOk ? flatInput : !whatsappOk ? whatsappInput : txnInput).focus();
    return;
  }
  submitBtn.disabled = true;
  submitBtn.textContent = "Submitting...";
  statusEl.textContent = "";

  const payload = {
    name: document.getElementById("name").value.trim(),
    flatNumber: flatCheck.normalized,
    whatsapp: whatsappCheck.normalized,
    numCoupons: parseInt(qtyInput.value, 10),
    timeSlot: selectedSlot,
    paymentMode: paymentMode.value,
    upiId: document.getElementById("upiId").value.trim(),
    transactionId: txnCheck.normalized
  };

  try {
    // Using text/plain avoids CORS preflight issues with Google Apps Script
    const res = await fetch(SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    if (result.status === "success") {
      statusEl.className = "ok";
      statusEl.textContent = "Booking confirmed! Your response has been saved.";
      e.target.reset();
      flatError.textContent = "";
      whatsappError.textContent = "";
      flatInput.classList.remove("input-invalid");
      whatsappInput.classList.remove("input-invalid");
      qtyInput.value = 1;
      paymentMode.dispatchEvent(new Event("change"));
      await loadCounts(); // Refresh live counts
    } else if (result.status === "full") {
      statusEl.className = "err";
      statusEl.textContent = result.message;
      slotCounts = result.counts;
      renderSlots();
    } else {
      throw new Error(result.message || "Submission failed");
    }
  } catch (err) {
    statusEl.className = "err";
    statusEl.textContent = "Something went wrong. Please try again.";
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Submit Booking";
  }
});

loadCounts();
