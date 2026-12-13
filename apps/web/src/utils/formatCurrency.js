export function formatCurrency(amount, currency = "ETB") {
  if (amount === null || amount === undefined || amount === "") {
    return null;
  }
  const num = Number(amount);
  if (Number.isNaN(num)) {
    return null;
  }
  return `${currency} ${new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(num)}`;
}

export function formatSalaryRange(min, max, currency = "ETB") {
  const minStr = formatCurrency(min, currency);
  const maxStr = formatCurrency(max, currency);

  if (minStr && maxStr) {
    return `${minStr} – ${maxStr}`;
  }
  if (minStr) {
    return `From ${minStr}`;
  }
  if (maxStr) {
    return `Up to ${maxStr}`;
  }
  return "Salary not listed";
}
