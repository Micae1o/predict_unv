export function num(value, digits) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "не визначено";
  return Number(value).toLocaleString("uk-UA", { maximumFractionDigits: digits === undefined ? 4 : digits });
}

export function pct(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) return "не визначено";
  return (value * 100).toLocaleString("uk-UA", { maximumFractionDigits: 1 }) + "%";
}

export function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}
