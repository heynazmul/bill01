export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function monthLabel(year: number, month: number) {
  return `${MONTHS[month - 1]} ${year}`;
}

export function taka(n: number | string | null | undefined) {
  const v = Number(n ?? 0);
  return `৳ ${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export const FIXED_HOUSE_RENT = 8080;

export function paymentBalance(total: number, amountPaid: number) {
  return {
    due: r2(Math.max(0, total - amountPaid)),
    extraPaid: r2(Math.max(0, amountPaid - total)),
  };
}

export interface BillInputs {
  previousReading: number;
  currentReading: number;
  rate: number;
  previousDue: number;
  previousExtraPaid?: number;
  amountPaid: number;
}

export function calculateBill(i: BillInputs) {
  const units = r2(Math.max(0, i.currentReading - i.previousReading));
  const electricityBill = r2(units * i.rate);
  const advance = r2(Math.max(0, i.previousExtraPaid ?? 0));
  const rawTotal = r2(FIXED_HOUSE_RENT + electricityBill + i.previousDue - advance);
  const total = Math.max(0, rawTotal);
  const unusedAdvance = rawTotal < 0 ? r2(-rawTotal) : 0;
  const bal = paymentBalance(total, i.amountPaid);
  return {
    units,
    electricityBill,
    total,
    due: bal.due,
    extraPaid: r2(bal.extraPaid + unusedAdvance),
  };
}

export function paymentStatus(total: number, paid: number) {
  if (paid <= 0) return "Unpaid";
  if (paid >= total) return "Paid";
  return "Partially paid";
}

export interface CarryBill {
  id?: string;
  bill_year: number;
  bill_month: number;
  total: number | string;
  amount_paid: number | string;
  previous_due?: number | string | null;
  discount?: number | string | null;
  created_at?: string | null;
  current_reading?: number | string | null;
}

export interface CarryItem<T extends CarryBill = CarryBill> {
  bill: T;
  amount: number;
}

export interface CarrySummary<T extends CarryBill = CarryBill> {
  due: number;
  extraPaid: number;
  dueItems: Array<CarryItem<T>>;
  extraPaidItems: Array<CarryItem<T>>;
  latestPreviousBill: T | null;
}

/**
 * Compute unsolved dues and unsolved extra-paid credits across bills,
 * absorbing any amounts already carried into subsequent bills without
 * modifying historical records.
 */
export function carryForwardBalances<T extends CarryBill>(
  bills: ReadonlyArray<T>,
  before?: { year: number; month: number; excludeId?: string | undefined },
): CarrySummary<T> {
  const filtered = bills.filter((b) => {
    if (before?.excludeId && b.id === before.excludeId) return false;
    if (!before) return true;
    return (
      b.bill_year < before.year || (b.bill_year === before.year && b.bill_month < before.month)
    );
  });

  const sorted = [...filtered].sort(
    (a, b) => a.bill_year - b.bill_year || a.bill_month - b.bill_month,
  );

  const openDues: Array<{ bill: T; remaining: number }> = [];
  const openCredits: Array<{ bill: T; remaining: number }> = [];

  const createdBeforeOrAt = (earlier: T, later: T) => {
    if (!earlier.created_at || !later.created_at) return true;
    const tEarlier = Date.parse(earlier.created_at);
    const tLater = Date.parse(later.created_at);
    if (Number.isNaN(tEarlier) || Number.isNaN(tLater)) return true;
    return tEarlier <= tLater;
  };

  for (const bill of sorted) {
    let needDue = r2(Math.max(0, Number(bill.previous_due ?? 0)));
    for (let i = openDues.length - 1; i >= 0 && needDue > 0; i--) {
      const entry = openDues[i];
      if (!entry || entry.remaining <= 0 || !createdBeforeOrAt(entry.bill, bill)) continue;
      const take = r2(Math.min(entry.remaining, needDue));
      entry.remaining = r2(entry.remaining - take);
      needDue = r2(needDue - take);
    }

    let needCredit = r2(Math.max(0, Number(bill.discount ?? 0)));
    for (let i = openCredits.length - 1; i >= 0 && needCredit > 0; i--) {
      const entry = openCredits[i];
      if (!entry || entry.remaining <= 0 || !createdBeforeOrAt(entry.bill, bill)) continue;
      const take = r2(Math.min(entry.remaining, needCredit));
      entry.remaining = r2(entry.remaining - take);
      needCredit = r2(needCredit - take);
    }

    const bal = paymentBalance(Number(bill.total), Number(bill.amount_paid));
    if (bal.due > 0) {
      openDues.push({ bill, remaining: bal.due });
    }
    if (bal.extraPaid > 0) {
      openCredits.push({ bill, remaining: bal.extraPaid });
    }
  }

  const dueItems = openDues
    .filter((x) => x.remaining > 0)
    .map((x) => ({ bill: x.bill, amount: x.remaining }));
  const extraPaidItems = openCredits
    .filter((x) => x.remaining > 0)
    .map((x) => ({ bill: x.bill, amount: x.remaining }));

  return {
    due: r2(dueItems.reduce((s, x) => s + x.amount, 0)),
    extraPaid: r2(extraPaidItems.reduce((s, x) => s + x.amount, 0)),
    dueItems,
    extraPaidItems,
    latestPreviousBill: sorted[sorted.length - 1] ?? null,
  };
}

/**
 * Carried due and extra-paid credit taken strictly from the single latest
 * bill prior to the target month.
 */
export function carriedFromLatestBill<T extends CarryBill>(
  bills: ReadonlyArray<T>,
  before?: { year: number; month: number; excludeId?: string | undefined },
): { bill: T | null; due: number; extraPaid: number } {
  const filtered = bills.filter((b) => {
    if (before?.excludeId && b.id === before.excludeId) return false;
    if (!before) return true;
    return (
      b.bill_year < before.year || (b.bill_year === before.year && b.bill_month < before.month)
    );
  });

  const sorted = [...filtered].sort(
    (a, b) => a.bill_year - b.bill_year || a.bill_month - b.bill_month,
  );
  const bill = sorted[sorted.length - 1] ?? null;
  if (!bill) return { bill: null, due: 0, extraPaid: 0 };
  const bal = paymentBalance(Number(bill.total), Number(bill.amount_paid));
  return { bill, due: bal.due, extraPaid: bal.extraPaid };
}

/**
 * Remaining due to carry into the next bill, taken from the newest bill.
 * `bills` must be ordered newest first, as `fetchBills()` returns it.
 */
export function carriedDue(
  bills: ReadonlyArray<{ total: number | string; amount_paid: number | string }>,
): number {
  const last = bills[0];
  if (!last) return 0;
  return paymentBalance(Number(last.total), Number(last.amount_paid)).due;
}

export function billNumber(no: number, year: number, month: number) {
  return `HB-${year}${String(month).padStart(2, "0")}-${String(no).padStart(4, "0")}`;
}
