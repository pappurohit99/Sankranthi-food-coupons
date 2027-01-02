// --- CONFIGURATION ---
import { SCRIPT_URL, MAX_PER_SLOT, COUPON_PRICE, TIMESLOTS } from "./config.js";
import { validateIndianWhatsApp, validateUpiReference, setFieldState } from "./validators.js";
import { getSelectedFlat, updateFloorAndUnitOptions, updateUnitOptions } from "./flatSetup.js";

let slotCounts = {};

// Flat
const flatBlock = document.getElementById("flatBlock");
const flatFloor = document.getElementById("flatFloor");
const flatUnit = document.getElementById("flatUnit");
const flatError = document.getElementById("flatError");
flatBlock.addEventListener("change", () => updateFloorAndUnitOptions(flatBlock));
flatFloor.addEventListener("change", () => updateUnitOptions(flatBlock, flatFloor));
flatUnit.addEventListener("change", () => { flatError.textContent = ""; });

// Whatsapp
const whatsappInput = document.getElementById("whatsapp");
const whatsappError = document.getElementById("whatsappError");
function checkWhatsApp(showWhenEmpty = false) {
  return setFieldState(whatsappInput, whatsappError, validateIndianWhatsApp(whatsappInput.value), showWhenEmpty);
}
whatsappInput.addEventListener("blur", () => checkWhatsApp(true));
whatsappInput.addEventListener("input", () => { if (whatsappError.textContent) checkWhatsApp(false); });

// Quantity
const qtyInput = document.getElementById("numCoupons");
qtyInput.addEventListener("change", () => {
  renderSlots();
  updateTotalAmount();
});

// Payment Mode
const paymentMode = document.getElementById("paymentMode");
const txnInput = document.getElementById("transactionId");
paymentMode.addEventListener("change", () => {
  const isUpi = paymentMode.value === "UPI";
  document.getElementById("upiFields")?.classList.toggle("hidden", !isUpi);
  document.getElementById("upiId").required = false; // Keep optional
  document.getElementById("transactionId").required = false;
  if (!isUpi) {
    txnError.textContent = "";
    txnInput.classList.remove("input-invalid");
  }
  updateTotalAmount();
});
paymentMode.dispatchEvent(new Event("change"));

// UPI
const txnError = document.getElementById("txnError");
txnInput.addEventListener("blur", () => checkTxn(true));
txnInput.addEventListener("input", () => { if (txnError.textContent) checkTxn(false); });
function checkTxn(showWhenEmpty = false) {
  const isUpi = paymentMode.value === "UPI";
  return setFieldState(txnInput, txnError, validateUpiReference(txnInput.value, isUpi), showWhenEmpty);
}
const submitBtn = document.getElementById("submitBtn");
const statusEl = document.getElementById("status");


document.getElementById("bookingForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const selectedSlot = document.querySelector('input[name="timeSlot"]:checked')?.value;
  if (!selectedSlot) {
    statusEl.className = "err";
    statusEl.textContent = "Please select an available time slot.";
    return;
  }
  const isUpi = paymentMode.value === "UPI";

  const flatCheck = getSelectedFlat(flatBlock, flatFloor, flatUnit);
  if (!flatCheck.valid) {
    flatError.textContent = flatCheck.message;
    (!flatBlock.value ? flatBlock : !flatFloor.value ? flatFloor : flatUnit).focus();
    statusEl.className = "err";
    statusEl.textContent = "Please fix the highlighted fields above.";
    return;
  }

  const whatsappCheck = validateIndianWhatsApp(whatsappInput.value);
  const txnCheck = validateUpiReference(txnInput.value, isUpi);

  const whatsappOk = setFieldState(whatsappInput, whatsappError, whatsappCheck, true);
  const txnOk = setFieldState(txnInput, txnError, txnCheck, false);

  if (!whatsappOk || !txnOk) {
    statusEl.className = "err";
    statusEl.textContent = "Please fix the highlighted fields above.";
    (!whatsappOk ? whatsappInput : txnInput).focus();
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
    transactionId: txnCheck.normalized,
    amount: document.getElementById("totalAmount").textContent.trim()
  };
  console.log("payload", payload)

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

// Local functions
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

function updateTotalAmount() {
  const qty = Math.max(1, parseInt(qtyInput.value, 10) || 0);
  document.getElementById("totalAmount").textContent = String(qty * COUPON_PRICE);
}
