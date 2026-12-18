import { describe, it, expect } from "vitest";
import {
  carriedDue,
  carriedFromLatestBill,
  carryForwardBalances,
  calculateBill,
  paymentBalance,
  paymentStatus,
} from "./bill";

const base = {
  previousReading: 1000,
  currentReading: 1150,
  rate: 8,
  previousDue: 500,
  amountPaid: 0,
};

describe("calculateBill", () => {
  it("units = current - previous", () => {
    expect(calculateBill(base).units).toBe(150);
  });
  it("electricity bill = units x rate", () => {
    expect(calculateBill(base).electricityBill).toBe(1200);
  });
  it("uses fixed rent of 8080", () => {
    expect(calculateBill({ ...base, currentReading: 1000, previousDue: 0 }).total).toBe(8080);
  });
  it("total includes only fixed rent, electricity and previous due", () => {
    expect(calculateBill(base).total).toBe(9780);
  });
  it("due = total - paid", () => {
    expect(calculateBill({ ...base, amountPaid: 5000 }).due).toBe(4780);
  });
  it("shows overpayment as extra paid rather than negative due", () => {
    expect(calculateBill({ ...base, amountPaid: 10000 })).toMatchObject({ due: 0, extraPaid: 220 });
  });
  it("shows no extra paid for an underpayment", () => {
    expect(paymentBalance(8080, 8000)).toEqual({ due: 80, extraPaid: 0 });
  });
  it("subtracts previous extra paid (advance credit) from total", () => {
    expect(calculateBill({ ...base, previousExtraPaid: 280 })).toMatchObject({
      total: 9500,
      due: 9500,
      extraPaid: 0,
    });
  });

  it("never drops total below zero when advance credit exceeds charges", () => {
    expect(
      calculateBill({
        previousReading: 100,
        currentReading: 100,
        rate: 12,
        previousDue: 0,
        previousExtraPaid: 9000,
        amountPaid: 0,
      }),
    ).toMatchObject({ total: 0, due: 0, extraPaid: 920 });
  });
});

describe("carryForwardBalances", () => {
  const realHistory = [
    {
      id: "sep",
      bill_year: 2026,
      bill_month: 9,
      previous_due: 0,
      discount: 0,
      total: 10456,
      amount_paid: 9132,
      created_at: "2026-10-28T12:55:45Z",
    },
    {
      id: "aug",
      bill_year: 2026,
      bill_month: 8,
      previous_due: 0,
      discount: 0,
      total: 9868,
      amount_paid: 10000,
      created_at: "2026-10-28T12:45:32Z",
    },
    {
      id: "jul",
      bill_year: 2026,
      bill_month: 7,
      previous_due: 1832,
      discount: 0,
      total: 11580,
      amount_paid: 11000,
      created_at: "2026-10-28T12:49:24Z",
    },
    {
      id: "jun",
      bill_year: 2026,
      bill_month: 6,
      previous_due: 0,
      discount: 0,
      total: 9832,
      amount_paid: 8150,
      created_at: "2026-10-28T13:02:47Z",
    },
  ];

  it("collects all unsolved dues and extra paid across earlier months", () => {
    const res = carryForwardBalances(realHistory, { year: 2026, month: 12 });
    expect(res.due).toBe(3586);
    expect(res.extraPaid).toBe(132);
    expect(res.dueItems.map((i) => i.bill.id)).toEqual(["jun", "jul", "sep"]);
    expect(res.extraPaidItems.map((i) => i.bill.id)).toEqual(["aug"]);
  });

  it("carries September reading plus all unsolved dues/credits into November when October is skipped", () => {
    const nov = carryForwardBalances(realHistory, { year: 2026, month: 11 });
    expect(nov.latestPreviousBill?.id).toBe("sep");
    expect(nov.due).toBe(3586);
    expect(nov.extraPaid).toBe(132);
  });

  it("avoids double-counting once carried into a later bill", () => {
    const withDec = [
      {
        id: "dec",
        bill_year: 2026,
        bill_month: 12,
        previous_due: 3586,
        discount: 132,
        total: 12734,
        amount_paid: 5000,
        created_at: "2026-12-18T10:00:00Z",
      },
      ...realHistory,
    ];
    const dashboard = carryForwardBalances(withDec);
    expect(dashboard.due).toBe(7734);
    expect(dashboard.extraPaid).toBe(0);

    const jan = carryForwardBalances(withDec, { year: 2027, month: 1 });
    expect(jan.due).toBe(7734);
    expect(jan.extraPaid).toBe(0);
  });

  it("stops carrying an earlier month once that month is solved", () => {
    const junPaid = realHistory.map((b) => (b.id === "jun" ? { ...b, amount_paid: 9832 } : b));
    const res = carryForwardBalances(junPaid, { year: 2026, month: 12 });
    expect(res.due).toBe(1904);
    expect(res.extraPaid).toBe(132);
  });

  it("carries new extra paid forward after earlier dues and credits are settled", () => {
    const withDecOverpaid = [
      {
        id: "dec",
        bill_year: 2026,
        bill_month: 12,
        previous_due: 3586,
        discount: 132,
        total: 12734,
        amount_paid: 13000,
        created_at: "2026-12-18T10:00:00Z",
      },
      ...realHistory,
    ];
    const jan = carryForwardBalances(withDecOverpaid, { year: 2027, month: 1 });
    expect(jan.due).toBe(0);
    expect(jan.extraPaid).toBe(266);
  });
});

describe("carriedFromLatestBill", () => {
  const realHistory = [
    { id: "sep", bill_year: 2026, bill_month: 9, total: 10456, amount_paid: 9132 },
    { id: "aug", bill_year: 2026, bill_month: 8, total: 9868, amount_paid: 10000 },
    { id: "jul", bill_year: 2026, bill_month: 7, total: 11580, amount_paid: 11000 },
    { id: "jun", bill_year: 2026, bill_month: 6, total: 9832, amount_paid: 8150 },
  ];

  it("carries only the single latest previous month due into November after September", () => {
    const nov = carriedFromLatestBill(realHistory, { year: 2026, month: 11 });
    expect(nov.bill?.id).toBe("sep");
    expect(nov.due).toBe(1324);
    expect(nov.extraPaid).toBe(0);
  });

  it("carries only the single latest previous month extra paid when latest was overpaid", () => {
    const sep = carriedFromLatestBill(realHistory, { year: 2026, month: 9 });
    expect(sep.bill?.id).toBe("aug");
    expect(sep.due).toBe(0);
    expect(sep.extraPaid).toBe(132);
  });
});

describe("paymentStatus", () => {
  it("classifies payments", () => {
    expect(paymentStatus(100, 0)).toBe("Unpaid");
    expect(paymentStatus(100, 40)).toBe("Partially paid");
    expect(paymentStatus(100, 100)).toBe("Paid");
  });
});

describe("carriedDue", () => {
  it("returns 0 when there are no previous bills", () => {
    expect(carriedDue([])).toBe(0);
  });

  it("carries the newest bill's outstanding due forward", () => {
    expect(
      carriedDue([
        { total: 10456, amount_paid: 9132 },
        { total: 9868, amount_paid: 9868 },
      ]),
    ).toBe(1324);
  });

  it("never carries a negative due when the last bill was overpaid", () => {
    expect(carriedDue([{ total: 8080, amount_paid: 8500 }])).toBe(0);
  });
});
