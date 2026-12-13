// Text helpers. Pages build DOM with textContent, never innerHTML with participant data.

// "KAGISO molefe" -> "Kagiso Molefe"; leaves already mixed-case names alone ("McDonald").
export function tidyName(s) {
  const t = String(s ?? "").trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, p, c) => p + c.toUpperCase());
}

// Big line 1 = what people call them (preferred name, else first name); line 2 = surname.
export function tagName(fullName, preferredName) {
  const parts = tidyName(fullName).split(" ").filter(Boolean);
  const preferred = tidyName(preferredName).split(" ").filter(Boolean)[0];
  const first = preferred || parts[0] || "";
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  return { first, last };
}

export function el(tag, className, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}
