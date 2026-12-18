export const pricingPage = 'https://aistudio.google.com/docs/pricing';
export const usagePage = 'https://aistudio.google.com/docs/tokens';
export const usageFields = {
  promptTokenCount: 'Input',
  cachedContentTokenCount: 'Cached input',
  candidatesTokenCount: 'Answer',
  thoughtsTokenCount: 'Thinking',
  toolUsePromptTokenCount: 'Tool input',
  totalTokenCount: 'Total'
};

export function tokenUsage(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.keys(usageFields).filter((key) => Object.hasOwn(value, key)).map((key) => [key, value[key]]);
  return entries.every(([, count]) => Number.isInteger(count) && count >= 0 && count <= 1_000_000_000)
    ? Object.fromEntries(entries) : null;
}

// Standard paid text rates, cents per million tokens (Google AI Studio, 2026-12-18).
export function textRates(model, date = new Date()) {
  if (model === 'gemini-3.5-flash-lite') return { input: 30, cached: 3, output: 250 };
  if (model === 'gemini-3.6-flash' || model === 'gemini-3.8-flash') {
    return date < new Date('2027-01-01T00:00:00Z')
      ? { input: 75, cached: 7.5, output: 375 } : { input: 150, cached: 15, output: 750 };
  }
  return null;
}

export function estimateCost(usage, rates) {
  if (!usage || !rates) return null;
  const { promptTokenCount: input, cachedContentTokenCount: cached = 0, candidatesTokenCount: output,
    thoughtsTokenCount: thoughts = 0, totalTokenCount: total } = usage;
  if (input === undefined || total === undefined || cached > input || usage.toolUsePromptTokenCount ||
      input + (output ?? 0) + thoughts !== total) return null;
  // In billionths of USD so retries can be added without rounding individual attempts.
  return (input - cached) * (rates.input * 10) + cached * (rates.cached * 10) + ((output ?? 0) + thoughts) * (rates.output * 10);
}

export function formatCost(nanodollars) {
  return `$${(nanodollars / 1e9).toFixed(9).replace(/(\.\d{6}\d*?)0+$/, '$1')}`;
}
