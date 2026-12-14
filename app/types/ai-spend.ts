/** One group of AI spend: a model, route, key, person, PROJECT or client. */
export interface SpendRow {
  name: string;
  /** What to show instead of `name`, such as a model's label for its id. */
  label?: string;
  calls: number;
  costUsd: number;
}

/** A gateway key, what it spent and its budget (none: no limit). */
export interface KeyBudget {
  alias: string;
  spendUsd: number;
  budgetUsd: number | null;
}

/** What AI cost on one UTC day, `YYYY-MM-DD`. */
export interface SpendDay {
  day: string;
  costUsd: number;
}
