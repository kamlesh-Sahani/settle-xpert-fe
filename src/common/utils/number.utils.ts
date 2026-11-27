/**
 * Formats a number using the Indian numbering system (en-IN locale).
 * Supports decimal values by preserving the decimal part as-is.
 *
 * Example: 1500000 → "15,00,000"
 *          212313.5 → "2,12,313.5"
 */
export const formatIndianNumber = (val: number | string | undefined): string => {
  if (val === undefined || val === null || val === "") return "";
  const str = String(val);
  const [intPart, decPart] = str.split(".");
  const num = Number(intPart);
  const formattedInt =
    intPart === "" || intPart === "-" || Number.isNaN(num)
      ? intPart
      : num.toLocaleString("en-IN");
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
};

/**
 * Strips comma separators from a formatted number string and returns a number.
 *
 * Example: "2,12,313" → 212313
 *          "1,50,000.5" → 150000.5
 */
export const parseCommaNumber = (val: string | undefined): number => {
  if (!val) return 0;
  const num = Number(val.replace(/,/g, ""));
  return Number.isNaN(num) ? 0 : num;
};

/**
 * Formats a number as Indian currency string with ₹ prefix.
 *
 * Example: 212313 → "₹2,12,313"
 */
export const formatIndianCurrency = (amount?: number | null): string => {
  if (amount === undefined || amount === null) return "—";
  return `₹${Number(amount).toLocaleString("en-IN")}`;
};
