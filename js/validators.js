export function validateIndianWhatsApp(raw) {
  const value = trimString(raw);
  if (!/^[6-9]\d{9}$/.test(value)) {
    return { valid: false, message: "Enter a valid 10-digit Indian mobile number (digits only)." };
  }
  return { valid: true, normalized: value };
}

export function validateUpiReference(raw, isUpi) {
  const value = trimString(raw);
  if (!isUpi || !value) return { valid: true, normalized: "" };
  if (!/^[a-zA-Z0-9]{4,18}$/.test(value)) {
    return {
      valid: false,
      message: "If entered, use 4–18 letters/digits (e.g., last 4–6 digits or full UTR)."
    };
  }
  return { valid: true, normalized: value.toUpperCase() };
}

export function trimString(raw) {
  return String(raw || "").trim();
}

export function setFieldState(input, errorEl, result, showWhenEmpty = false) {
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
