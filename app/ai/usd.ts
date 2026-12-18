/** The places an amount under a dollar shows, so a small call doesn't show as $0.00. */
const placesUnderADollar = 4;

/** An amount of US dollars, to four places under a dollar so small calls don't show as $0.00. */
export const usd = (value: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: value < 1 ? placesUnderADollar : 2,
  }).format(value);
