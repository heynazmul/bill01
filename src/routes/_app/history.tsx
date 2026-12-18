import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Download, Eye, Pencil, Plus, Wallet } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchBills, fetchSettings, type Bill } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import { MONTHS, monthLabel, paymentBalance, taka } from "@/lib/bill";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Receipt } from "@/components/Receipt";
import { downloadPdf } from "@/lib/pdf";

export const Route = createFileRoute("/_app/history")({
  head: () => ({
    meta: [
      { title: "Bill History — House Bill Tracker" },
      {
        name: "description",
        content: "Review saved monthly house bills, record payments and see extra paid.",
      },
      { property: "og:title", content: "Bill History — House Bill Tracker" },
      {
        property: "og:description",
        content: "Review saved monthly house bills, record payments and see extra paid.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

function HistoryPage() {
  const qc = useQueryClient();
  const { user, profile, isApproved } = useAuth();
  const canManage = isApproved;
  // Receipts are behind the login gate; anonymous visitors only see the list.
  const canViewReceipt = Boolean(user) && profile?.status !== "rejected";
  const columnCount = canViewReceipt ? 9 : 8;
  const { data = [], isLoading } = useQuery({ queryKey: ["bills"], queryFn: fetchBills });
  const settings = useQuery({ queryKey: ["settings"], queryFn: fetchSettings });
  const [fMonth, setFMonth] = useState(0);
  const [fYear, setFYear] = useState(0);
  const [payBill, setPayBill] = useState<Bill | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [pdfBill, setPdfBill] = useState<Bill | null>(null);

  const years = [...new Set(data.map((b) => b.bill_year))];
  const rows = data.filter(
    (b) => (!fMonth || b.bill_month === fMonth) && (!fYear || b.bill_year === fYear),
  );
  const payDue = payBill
    ? paymentBalance(Number(payBill.total), Number(payBill.amount_paid)).due
    : 0;

  function openPayment(bill: Bill) {
    const due = paymentBalance(Number(bill.total), Number(bill.amount_paid)).due;
    setPayAmount(due > 0 ? String(due) : "");
    setPayBill(bill);
  }

  async function recordPayment() {
    if (!canManage) {
      return void toast.error("Sign in with an approved account to record payments");
    }
    if (!payBill) return;
    const amt = Number(payAmount);
    if (!Number.isFinite(amt) || amt <= 0)
      return void toast.error("Enter a payment amount above 0");
    const paid = Math.round((Number(payBill.amount_paid) + amt) * 100) / 100;
    const { due } = paymentBalance(Number(payBill.total), paid);
    const { error } = await supabase
      .from("bills")
      .update({ amount_paid: paid, due, updated_at: new Date().toISOString() })
      .eq("id", payBill.id);
    if (error) return void toast.error(error.message);
    toast.success("Payment recorded");
    setPayBill(null);
    setPayAmount("");
    qc.invalidateQueries({ queryKey: ["bills"] });
    qc.invalidateQueries({ queryKey: ["bill", payBill.id] });
  }

  async function pdf(b: Bill) {
    setPdfBill(b);
    await new Promise((r) => setTimeout(r, 50));
    const el = document.getElementById("pdf-receipt");
    if (el)
      await downloadPdf(
        el,
        `receipt-${b.bill_year}-${String(b.bill_month).padStart(2, "0")}.pdf`,
      ).catch(() => toast.error("PDF failed"));
    setPdfBill(null);
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-[-0.025em] text-foreground sm:text-[34px]">
            Bill History
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground tabular-nums">
            {isLoading
              ? "Loading monthly records…"
              : `${rows.length} ${rows.length === 1 ? "bill" : "bills"} shown`}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Select value={String(fMonth)} onValueChange={(val) => setFMonth(Number(val))}>
            <SelectTrigger aria-label="Filter month" className="h-11 w-full sm:w-[145px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">All months</SelectItem>
              {MONTHS.map((m, i) => (
                <SelectItem key={m} value={String(i + 1)}>
                  {m}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={String(fYear)} onValueChange={(val) => setFYear(Number(val))}>
            <SelectTrigger aria-label="Filter year" className="h-11 w-full sm:w-[125px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="0">All years</SelectItem>
              {years.map((y) => (
                <SelectItem key={y} value={String(y)}>
                  {y}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {canManage && (
            <Button asChild className="col-span-2 h-11 sm:col-span-1">
              <Link to="/bills/new">
                <Plus className="size-4" /> Add Bill
              </Link>
            </Button>
          )}
        </div>
      </div>

      {/* Public / Read-Only Info Banner */}
      {!canManage && (
        <div className="apple-card flex flex-col gap-3 rounded-2xl p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground text-pretty">
            Bill history is public. Sign in with an approved account to add bills or record
            payments.
          </p>
          {!user ? (
            <div className="flex shrink-0 gap-2">
              <Button asChild size="sm" className="h-9 flex-1 sm:flex-none">
                <Link to="/login">Log in</Link>
              </Button>
              <Button asChild size="sm" variant="outline" className="h-9 flex-1 sm:flex-none">
                <Link to="/signup">Sign up</Link>
              </Button>
            </div>
          ) : profile?.status === "pending" ? (
            <Badge className="w-fit rounded-full bg-warning/20 text-warning-foreground hover:bg-warning/25">
              Waiting for owner approval
            </Badge>
          ) : (
            <Badge variant="secondary" className="w-fit rounded-full">
              Read-only access
            </Badge>
          )}
        </div>
      )}

      {/* Mobile Card List (Apple Inset Grouped Cards) */}
      <div className="space-y-3 md:hidden">
        {isLoading && (
          <>
            <Skeleton className="h-44 w-full rounded-2xl" />
            <Skeleton className="h-44 w-full rounded-2xl" />
          </>
        )}

        {!isLoading && rows.length === 0 && (
          <div className="apple-card rounded-2xl p-8 text-center text-sm text-muted-foreground">
            No bills match this filter.{" "}
            {canManage && (
              <Link
                to="/bills/new"
                className="font-medium text-primary underline underline-offset-4"
              >
                Add one
              </Link>
            )}
          </div>
        )}

        {rows.map((b) => {
          const bal = paymentBalance(Number(b.total), Number(b.amount_paid));
          const credit = Number(b.discount ?? 0);
          return (
            <article key={b.id} className="apple-card overflow-hidden rounded-2xl">
              <div className="flex items-start justify-between gap-3 border-b border-border/70 px-4 py-3.5">
                <div>
                  <h2 className="text-base font-semibold tracking-tight text-foreground">
                    {monthLabel(b.bill_year, b.bill_month)}
                  </h2>
                  <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                    Meter {Number(b.previous_reading)} → {Number(b.current_reading)} (
                    {Number(b.units)} units)
                  </p>
                </div>
                {bal.due > 0 ? (
                  <Badge variant="destructive" className="rounded-full tabular-nums">
                    Due {taka(bal.due)}
                  </Badge>
                ) : bal.extraPaid > 0 ? (
                  <Badge className="rounded-full bg-success/12 text-success hover:bg-success/15 tabular-nums">
                    Extra {taka(bal.extraPaid)}
                  </Badge>
                ) : (
                  <Badge className="rounded-full bg-success/12 text-success hover:bg-success/15">
                    Paid
                  </Badge>
                )}
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 px-4 py-3.5 text-xs tabular-nums">
                <div>
                  <dt className="text-muted-foreground">Rent + Electricity</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {taka(b.house_rent)} + {taka(b.electricity_bill)}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-muted-foreground">Total</dt>
                  <dd className="mt-0.5 text-sm font-bold text-foreground">{taka(b.total)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Prev. Due / Credit</dt>
                  <dd className="mt-0.5 font-medium text-foreground">
                    {Number(b.previous_due) > 0 && <span>+{taka(b.previous_due)}</span>}
                    {Number(b.previous_due) > 0 && credit > 0 && " · "}
                    {credit > 0 && <span className="text-success">-{taka(credit)}</span>}
                    {Number(b.previous_due) === 0 && credit === 0 && "—"}
                  </dd>
                </div>
                <div className="text-right">
                  <dt className="text-muted-foreground">Paid</dt>
                  <dd className="mt-0.5 font-medium text-foreground">{taka(b.amount_paid)}</dd>
                </div>
              </dl>

              {canViewReceipt && (
                <div className="grid grid-cols-2 gap-2 border-t border-border/70 bg-secondary/35 px-3 py-2.5 sm:flex">
                  <Button asChild size="sm" variant="outline" className="h-9 bg-card">
                    <Link to="/receipt/$id" params={{ id: b.id }}>
                      <Eye className="size-3.5" /> Receipt
                    </Link>
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-9 bg-card"
                    onClick={() => pdf(b)}
                  >
                    <Download className="size-3.5" /> PDF
                  </Button>
                  {canManage && (
                    <>
                      <Button asChild size="sm" variant="outline" className="h-9 bg-card">
                        <Link to="/bills/$id/edit" params={{ id: b.id }}>
                          <Pencil className="size-3.5" /> Edit
                        </Link>
                      </Button>
                      <Button size="sm" className="h-9" onClick={() => openPayment(b)}>
                        <Wallet className="size-3.5" /> Pay
                      </Button>
                    </>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Desktop Table */}
      <div className="apple-card hidden overflow-hidden rounded-2xl md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-[13px] tabular-nums">
            <thead className="border-b border-border/70 bg-secondary/60 text-left text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                {[
                  { label: "Month", align: "left" },
                  { label: "Meter", align: "left" },
                  { label: "Elec.", align: "right" },
                  { label: "Rent", align: "right" },
                  { label: "Prev. Adj.", align: "right" },
                  { label: "Total", align: "right" },
                  { label: "Paid", align: "right" },
                  { label: "Balance", align: "right" },
                  ...(canViewReceipt ? [{ label: "Actions", align: "right" }] : []),
                ].map((h) => (
                  <th
                    key={h.label}
                    className={`whitespace-nowrap px-2.5 py-3 ${h.align === "right" ? "text-right" : "text-left"}`}
                  >
                    {h.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {isLoading && (
                <tr>
                  <td colSpan={columnCount} className="p-8 text-center text-muted-foreground">
                    Loading…
                  </td>
                </tr>
              )}
              {!isLoading && rows.length === 0 && (
                <tr>
                  <td colSpan={columnCount} className="p-8 text-center text-muted-foreground">
                    No bills yet.{" "}
                    {canManage && (
                      <Link
                        to="/bills/new"
                        className="font-medium text-primary underline underline-offset-4"
                      >
                        Add one
                      </Link>
                    )}
                  </td>
                </tr>
              )}
              {rows.map((b) => {
                const bal = paymentBalance(Number(b.total), Number(b.amount_paid));
                return (
                  <tr key={b.id} className="transition-colors hover:bg-secondary/45">
                    <td className="whitespace-nowrap px-2.5 py-3 font-medium text-foreground">
                      {monthLabel(b.bill_year, b.bill_month)}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-muted-foreground">
                      <div>
                        {Number(b.previous_reading)} → {Number(b.current_reading)}
                      </div>
                      <div className="text-[11px]">{Number(b.units)} units</div>
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-right">
                      {taka(b.electricity_bill)}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-right text-muted-foreground">
                      {taka(b.house_rent)}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-right">
                      {Number(b.previous_due) > 0 && <div>+{taka(b.previous_due)}</div>}
                      {Number(b.discount ?? 0) > 0 && (
                        <div className="text-success">-{taka(b.discount)}</div>
                      )}
                      {Number(b.previous_due) === 0 && Number(b.discount ?? 0) === 0 && (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-right font-semibold text-foreground">
                      {taka(b.total)}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-right">
                      {taka(b.amount_paid)}
                    </td>
                    <td className="whitespace-nowrap px-2.5 py-3 text-right font-semibold">
                      {bal.due > 0 ? (
                        <span className="text-destructive">Due {taka(bal.due)}</span>
                      ) : bal.extraPaid > 0 ? (
                        <span className="text-success">Extra {taka(bal.extraPaid)}</span>
                      ) : (
                        <span className="text-success">Settled</span>
                      )}
                    </td>
                    {canViewReceipt && (
                      <td className="whitespace-nowrap px-2 py-2">
                        <div className="flex justify-end gap-0.5">
                          <Button
                            asChild
                            size="icon"
                            variant="ghost"
                            className="size-8 rounded-lg"
                            title="View receipt"
                          >
                            <Link to="/receipt/$id" params={{ id: b.id }} aria-label="View receipt">
                              <Eye className="size-4" />
                            </Link>
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="size-8 rounded-lg"
                            title="Download PDF"
                            aria-label="Download PDF"
                            onClick={() => pdf(b)}
                          >
                            <Download className="size-4" />
                          </Button>
                          {canManage && (
                            <>
                              <Button
                                asChild
                                size="icon"
                                variant="ghost"
                                className="size-8 rounded-lg"
                                title="Edit"
                              >
                                <Link
                                  to="/bills/$id/edit"
                                  params={{ id: b.id }}
                                  aria-label="Edit record"
                                >
                                  <Pencil className="size-4" />
                                </Link>
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-8 rounded-lg"
                                title="Record payment"
                                aria-label="Record payment"
                                onClick={() => openPayment(b)}
                              >
                                <Wallet className="size-4" />
                              </Button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Record Payment Dialog */}
      <Dialog open={!!payBill} onOpenChange={(o) => !o && setPayBill(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              Record payment — {payBill && monthLabel(payBill.bill_year, payBill.bill_month)}
            </DialogTitle>
          </DialogHeader>
          {payBill && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/70 p-3.5 text-xs tabular-nums">
                <div>
                  <span className="text-muted-foreground">Total bill</span>
                  <p className="mt-0.5 font-semibold text-foreground">{taka(payBill.total)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Already paid</span>
                  <p className="mt-0.5 font-semibold text-foreground">
                    {taka(payBill.amount_paid)}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Current due</span>
                  <p className="mt-0.5 font-semibold text-destructive">{taka(payDue)}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Extra paid</span>
                  <p className="mt-0.5 font-semibold text-success">
                    {taka(
                      paymentBalance(Number(payBill.total), Number(payBill.amount_paid)).extraPaid,
                    )}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="pay">Amount received (৳)</Label>
                <Input
                  id="pay"
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  className="h-12 text-base"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                />
                {payDue > 0 && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="rounded-full"
                      onClick={() => setPayAmount(String(payDue))}
                    >
                      Pay full due ({taka(payDue)})
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="rounded-full"
                      onClick={() => setPayAmount(String(payDue + 500))}
                    >
                      Due + ৳500 extra
                    </Button>
                  </div>
                )}
              </div>

              {Number.isFinite(Number(payAmount)) && Number(payAmount) > 0 && (
                <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-sm font-medium text-success tabular-nums">
                  Extra paid after payment:{" "}
                  {taka(
                    paymentBalance(
                      Number(payBill.total),
                      Number(payBill.amount_paid) + Number(payAmount),
                    ).extraPaid,
                  )}
                </p>
              )}
              <Button size="lg" className="h-12 w-full" onClick={recordPayment}>
                Save payment
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {pdfBill && (
        <div className="fixed -left-[10000px] top-0 w-[800px]">
          <Receipt
            data={pdfBill}
            tenantName={settings.data?.tenant_name ?? ""}
            address={settings.data?.address ?? ""}
            ref={(el) => {
              if (el) el.id = "pdf-receipt";
            }}
          />
        </div>
      )}
    </div>
  );
}
