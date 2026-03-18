export const NAME_REGEX = /^[A-Za-zА-Яа-яЁё\s-]+$/;

export function normalizeRuPhoneToE164(value) {
  const digits = String(value || "").replace(/\D/g, "");
  if (!digits) return "";

  let d = digits;
  if (d.startsWith("8")) d = `7${d.slice(1)}`;
  if (!d.startsWith("7")) d = `7${d}`;
  d = d.slice(0, 11);

  if (d.length <= 1) return "+7";
  return `+${d}`;
}

export function formatRuPhonePretty(value) {
  const e164 = normalizeRuPhoneToE164(value);
  const digits = e164.replace(/\D/g, "");
  if (!digits) return "";

  const rest = digits.slice(1);
  const a = rest.slice(0, 3);
  const b = rest.slice(3, 6);
  const c = rest.slice(6, 8);
  const d = rest.slice(8, 10);

  let out = "+7";
  if (!rest) return "+7";
  out += ` (${a}`;
  if (a.length === 3) out += ")";
  if (b) out += ` ${b}`;
  if (c) out += `-${c}`;
  if (d) out += `-${d}`;
  return out;
}

export function isValidRuPhone(value) {
  const e164 = normalizeRuPhoneToE164(value);
  return /^\+7\d{10}$/.test(e164);
}

export function isValidName(value) {
  const v = String(value || "").trim();
  if (!v) return false;
  return NAME_REGEX.test(v);
}
