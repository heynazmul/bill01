import { forwardRef } from "react";
import { dateLabelBn, monthLabelBn, numberBn, paymentStatusBn, takaBn } from "@/lib/bangla";
import { paymentBalance } from "@/lib/bill";
import type { Bill } from "@/lib/data";

interface Props {
  bills: ReadonlyArray<Bill>;
  tenantName: string;
  address: string;
  outstanding: number;
  extraPaid: number;
}

/**
 * Printable full-history ledger in Bangla for dashboard print & PDF export.
 */
export const HistoryPrintReport = forwardRef<HTMLDivElement, Props>(
  ({ bills, tenantName, address, outstanding, extraPaid }, ref) => {
    const ordered = [...bills].sort(
      (a, b) => a.bill_year - b.bill_year || a.bill_month - b.bill_month,
    );

    const totalBilled = ordered.reduce((sum, b) => sum + Number(b.total), 0);
    const totalPaid = ordered.reduce((sum, b) => sum + Number(b.amount_paid), 0);
    const netDue = Math.max(0, Math.round((outstanding - extraPaid) * 100) / 100);
    const netCredit = Math.max(0, Math.round((extraPaid - outstanding) * 100) / 100);

    return (
      <section
        ref={ref}
        aria-label="Printable bill history report"
        className="print-report font-bangla min-w-[760px] bg-white p-2 text-black"
      >
        <div className="flex items-start justify-between gap-4 border-b-2 border-primary pb-3">
          <div>
            <h2 className="text-xl font-bold text-primary">
              সকল মাসের বাড়ি ভাড়া ও বিদ্যুৎ বিলের হিসাব
            </h2>
            <p className="text-xs text-muted-foreground">সম্পূর্ণ বিল ইতিহাস</p>
          </div>
          <div className="space-y-0.5 text-right text-xs">
            <p>প্রিন্টের তারিখ: {dateLabelBn(new Date())}</p>
            <p>মোট মাসের সংখ্যা: {numberBn(ordered.length)}</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-6 rounded-md bg-secondary p-3 text-xs">
          <p>
            <span className="text-muted-foreground">ভাড়াটিয়ার নাম:</span>{" "}
            <span className="font-medium">{tenantName || "—"}</span>
          </p>
          <p>
            <span className="text-muted-foreground">ঠিকানা:</span>{" "}
            <span className="font-medium">{address || "—"}</span>
          </p>
        </div>

        <table className="mt-4 w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b-2 border-border bg-secondary text-left">
              <th className="px-1.5 py-2 font-semibold">মাস</th>
              <th className="px-1.5 py-2 text-right font-semibold">পূর্বের রিডিং</th>
              <th className="px-1.5 py-2 text-right font-semibold">বর্তমান রিডিং</th>
              <th className="px-1.5 py-2 text-right font-semibold">ইউনিট</th>
              <th className="px-1.5 py-2 text-right font-semibold">বিদ্যুৎ বিল</th>
              <th className="px-1.5 py-2 text-right font-semibold">বাড়ি ভাড়া</th>
              <th className="px-1.5 py-2 text-right font-semibold">পূর্বের বকেয়া</th>
              <th className="px-1.5 py-2 text-right font-semibold">পূর্বের সমন্বয়</th>
              <th className="px-1.5 py-2 text-right font-semibold">মোট বিল</th>
              <th className="px-1.5 py-2 text-right font-semibold">পরিশোধিত</th>
              <th className="px-1.5 py-2 text-right font-semibold">বাকি</th>
              <th className="px-1.5 py-2 text-right font-semibold">অতিরিক্ত</th>
              <th className="px-1.5 py-2 text-right font-semibold">অবস্থা</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {ordered.map((b) => {
              const total = Number(b.total);
              const paid = Number(b.amount_paid);
              const bal = paymentBalance(total, paid);
              const credit = Number(b.discount ?? 0);
              return (
                <tr key={b.id}>
                  <td className="px-1.5 py-1.5 font-medium">
                    {monthLabelBn(b.bill_year, b.bill_month)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">
                    {numberBn(b.previous_reading)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">
                    {numberBn(b.current_reading)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">{numberBn(b.units)}</td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">
                    {takaBn(b.electricity_bill)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">{takaBn(b.house_rent)}</td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">
                    {takaBn(b.previous_due)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">
                    {credit > 0 ? `- ${takaBn(credit)}` : takaBn(0)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right font-semibold tabular-nums">
                    {takaBn(total)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">{takaBn(paid)}</td>
                  <td className="px-1.5 py-1.5 text-right font-semibold tabular-nums">
                    {takaBn(bal.due)}
                  </td>
                  <td className="px-1.5 py-1.5 text-right tabular-nums">{takaBn(bal.extraPaid)}</td>
                  <td className="px-1.5 py-1.5 text-right">{paymentStatusBn(total, paid)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="mt-4 grid grid-cols-2 gap-3 rounded-md border-2 border-primary p-3 text-xs sm:grid-cols-4">
          <div>
            <p className="text-muted-foreground">সর্বমোট বিল</p>
            <p className="font-bold tabular-nums">{takaBn(totalBilled)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">মোট পরিশোধিত</p>
            <p className="font-bold tabular-nums">{takaBn(totalPaid)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">অমীমাংসিত বকেয়া</p>
            <p className="font-bold tabular-nums">{takaBn(outstanding)}</p>
          </div>
          <div>
            <p className="text-muted-foreground">
              {netCredit > 0 ? "নিট অতিরিক্ত" : "অতিরিক্ত / নিট বকেয়া"}
            </p>
            <p className="font-bold tabular-nums">
              {extraPaid > 0
                ? netCredit > 0
                  ? takaBn(netCredit)
                  : `${takaBn(extraPaid)} (নিট ${takaBn(netDue)})`
                : takaBn(0)}
            </p>
          </div>
        </div>
      </section>
    );
  },
);

HistoryPrintReport.displayName = "HistoryPrintReport";
