import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, Save } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { fetchBills, fetchSettings, SINGLETON_ID, type Bill } from "@/lib/data";
import { useAuth } from "@/lib/auth";
import {
  calculateBill,
  carriedFromLatestBill,
  FIXED_HOUSE_RENT,
  monthLabel,
  MONTHS,
  taka,
} from "@/lib/bill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ReceiptView } from "@/components/ReceiptActions";

type Num =
  | "previous_reading"
  | "current_reading"
  | "electricity_rate"
  | "previous_due"
  | "previous_extra_paid"
  | "amount_paid";

export function BillForm({ existing }: { existing?: Bill }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { isApproved } = useAuth();
  const settingsQ = useQuery({ queryKey: ["settings"], queryFn: fetchSettings });
  const billsQ = useQuery({ queryKey: ["bills"], queryFn: fetchBills });
  const now = new Date();
  const [year, setYear] = useState(existing?.bill_year ?? now.getFullYear());
  const [month, setMonth] = useState(existing?.bill_month ?? now.getMonth() + 1);
  const [v, setV] = useState<Record<Num, string>>(() => {
    const e = existing;
    const s = (n: unknown) => (n == null ? "" : String(Number(n)));
    return {
      previous_reading: s(e?.previous_reading),
      current_reading: s(e?.current_reading),
      electricity_rate: s(e?.electricity_rate),
      previous_due: s(e?.previous_due ?? 0),
      previous_extra_paid: s(e?.discount ?? 0),
      amount_paid: s(e?.amount_paid ?? 0),
    };
  });
  const [ratePrefilled, setRatePrefilled] = useState(!!existing);
  const [dirty, setDirty] = useState<Partial<Record<Num, boolean>>>({});
  const [skipReading, setSkipReading] = useState(false);
  const [paidInFull, setPaidInFull] = useState(false);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);

  const carry = useMemo(
    () =>
      carriedFromLatestBill(billsQ.data ?? [], {
        year,
        month,
        excludeId: existing?.id,
      }),
    [billsQ.data, year, month, existing?.id],
  );

  // Prefill electricity rate once from settings for new bills.
  useEffect(() => {
    if (ratePrefilled || settingsQ.isLoading) return;
    const st = settingsQ.data;
    setV((p) => ({
      ...p,
      electricity_rate: String(Number(st?.electricity_rate ?? 0)),
    }));
    setRatePrefilled(true);
  }, [ratePrefilled, settingsQ.isLoading, settingsQ.data]);

  // Auto-fill carried reading, due, and extra paid from the latest previous bill.
  useEffect(() => {
    if (existing || billsQ.isPending) return;
    setV((p) => ({
      ...p,
      previous_reading: dirty.previous_reading
        ? p.previous_reading
        : carry.bill?.current_reading != null
          ? String(Number(carry.bill.current_reading))
          : p.previous_reading,
      previous_due: dirty.previous_due ? p.previous_due : String(carry.due),
      previous_extra_paid: dirty.previous_extra_paid
        ? p.previous_extra_paid
        : String(carry.extraPaid),
    }));
  }, [
    existing,
    billsQ.isPending,
    carry,
    dirty.previous_reading,
    dirty.previous_due,
    dirty.previous_extra_paid,
  ]);

  const n = (k: Num) => Number(v[k] || 0);
  const effectiveCurrentReading =
    skipReading || v.current_reading === "" ? n("previous_reading") : n("current_reading");
  const calc = useMemo(
    () =>
      calculateBill({
        previousReading: n("previous_reading"),
        currentReading: effectiveCurrentReading,
        rate: n("electricity_rate"),
        previousDue: n("previous_due"),
        previousExtraPaid: n("previous_extra_paid"),
        amountPaid: n("amount_paid"),
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [v, skipReading],
  );

  // Keep the paid amount in sync with the total while "Paid in full" is ticked.
  useEffect(() => {
    if (!paidInFull) return;
    setV((p) =>
      Number(p.amount_paid) === calc.total ? p : { ...p, amount_paid: String(calc.total) },
    );
  }, [paidInFull, calc.total]);

  const duplicate = billsQ.data?.find(
    (b) => b.bill_year === year && b.bill_month === month && b.id !== existing?.id,
  );
  const readingError =
    !skipReading && v.current_reading !== "" && n("current_reading") < n("previous_reading")
      ? "Current reading cannot be lower than the previous reading."
      : null;
  const negative = (Object.keys(v) as Num[]).some((k) => n(k) < 0 || Number.isNaN(n(k)));

  function validate() {
    if (!skipReading && v.current_reading === "")
      return "Enter the current meter reading, or switch on 'Save without current reading'.";
    if (negative) return "Values cannot be negative.";
    if (readingError) return readingError;
    if (duplicate)
      return `A bill for ${MONTHS[month - 1]} ${year} already exists. Edit that bill instead.`;
    return null;
  }

  async function save() {
    if (!isApproved) {
      return void toast.error("Sign in with an approved account to save bills.");
    }
    const err = validate();
    if (err) return void toast.error(err);
    setBusy(true);
    const row = {
      bill_year: year,
      bill_month: month,
      previous_reading: n("previous_reading"),
      current_reading: effectiveCurrentReading,
      units: calc.units,
      electricity_rate: n("electricity_rate"),
      electricity_bill: calc.electricityBill,
      house_rent: FIXED_HOUSE_RENT,
      gas_bill: 0,
      water_bill: 0,
      other_charges: 0,
      previous_due: n("previous_due"),
      discount: n("previous_extra_paid"),
      total: calc.total,
      amount_paid: n("amount_paid"),
      due: calc.due,
    };
    const res = existing
      ? await supabase
          .from("bills")
          .update({ ...row, updated_at: new Date().toISOString() })
          .eq("id", existing.id)
          .select()
          .single()
      : await supabase
          .from("bills")
          .insert({ ...row, user_id: SINGLETON_ID })
          .select()
          .single();
    setBusy(false);
    if (res.error) {
      return void toast.error(
        res.error.code === "23505" ? "A bill for this month already exists." : res.error.message,
      );
    }
    toast.success("Bill saved");
    qc.invalidateQueries({ queryKey: ["bills"] });
    qc.invalidateQueries({ queryKey: ["bill", res.data.id] });
    navigate({ to: "/receipt/$id", params: { id: res.data.id } });
  }

  const field = (k: Num, label: string, hint?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={k} className="text-sm font-medium text-foreground">
        {label}
      </Label>
      <Input
        id={k}
        type="number"
        step="any"
        min={0}
        inputMode="decimal"
        className="h-12 text-base"
        value={v[k]}
        onChange={(e) => {
          setDirty((d) => ({ ...d, [k]: true }));
          setV({ ...v, [k]: e.target.value });
        }}
      />
      {hint && <p className="text-xs text-muted-foreground text-pretty">{hint}</p>}
    </div>
  );

  const years = Array.from({ length: 8 }, (_, i) => now.getFullYear() - 5 + i);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px] lg:gap-8">
      <div className="space-y-5">
        {/* Billing Period */}
        <section className="apple-card space-y-4 rounded-2xl p-4 sm:p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Billing period
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="month">Month</Label>
              <Select value={String(month)} onValueChange={(val) => setMonth(Number(val))}>
                <SelectTrigger id="month" aria-label="Billing month" className="h-12 text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MONTHS.map((m, i) => (
                    <SelectItem key={m} value={String(i + 1)}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="year">Year</Label>
              <Select value={String(year)} onValueChange={(val) => setYear(Number(val))}>
                <SelectTrigger id="year" aria-label="Year" className="h-12 text-base">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {years.map((y) => (
                    <SelectItem key={y} value={String(y)}>
                      {y}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {duplicate && (
            <p className="rounded-xl bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
              A bill for this month already exists.{" "}
              <Link
                to="/bills/$id/edit"
                params={{ id: duplicate.id }}
                className="font-semibold underline underline-offset-4"
              >
                Edit it instead
              </Link>
            </p>
          )}
        </section>

        {/* Electricity Meter */}
        <section className="apple-card space-y-4 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Electricity meter
            </h2>
            <label
              htmlFor="skip-reading"
              className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground select-none"
            >
              <span>Save without current reading</span>
              <Switch
                id="skip-reading"
                checked={skipReading}
                onCheckedChange={(checked) => {
                  setSkipReading(checked);
                  if (checked) setV((p) => ({ ...p, current_reading: "" }));
                }}
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "previous_reading",
              "Previous reading",
              existing
                ? undefined
                : carry.bill
                  ? `From ${monthLabel(carry.bill.bill_year, carry.bill.bill_month)} closing reading (${Number(carry.bill.current_reading)})`
                  : "Enter the starting meter reading.",
            )}
            <div className="space-y-1.5">
              <Label htmlFor="current_reading">Current reading</Label>
              <Input
                id="current_reading"
                type="number"
                step="any"
                min={0}
                inputMode="decimal"
                disabled={skipReading}
                placeholder={skipReading ? `Using ${n("previous_reading")} (0 units)` : undefined}
                className="h-12 text-base"
                value={v.current_reading}
                onChange={(e) => {
                  setDirty((d) => ({ ...d, current_reading: true }));
                  setV({ ...v, current_reading: e.target.value });
                }}
              />
              {skipReading && (
                <p className="text-xs text-muted-foreground">
                  Electricity billed as 0 units; previous reading ({n("previous_reading")}) stays
                  for next month.
                </p>
              )}
            </div>
          </div>

          {readingError && <p className="text-sm font-medium text-destructive">{readingError}</p>}

          {field("electricity_rate", "Rate per unit (৳)")}
        </section>

        {/* Carried Balances & Payment */}
        <section className="apple-card space-y-4 rounded-2xl p-4 sm:p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Balances & payment
          </h2>

          {!existing && carry.bill && (carry.due > 0 || carry.extraPaid > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-secondary/75 px-3.5 py-2.5 text-xs">
              <span className="font-semibold text-foreground">
                Carried from {monthLabel(carry.bill.bill_year, carry.bill.bill_month)}
              </span>
              <div className="flex flex-wrap gap-3 font-semibold tabular-nums">
                {carry.due > 0 && <span className="text-destructive">Due +{taka(carry.due)}</span>}
                {carry.extraPaid > 0 && (
                  <span className="text-success">Extra credit -{taka(carry.extraPaid)}</span>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            {field(
              "previous_due",
              "Previous due (৳)",
              existing
                ? undefined
                : !carry.bill
                  ? "No previous bill."
                  : carry.due > 0
                    ? `Due from ${monthLabel(carry.bill.bill_year, carry.bill.bill_month)}: ${taka(carry.due)}.`
                    : `No due from ${monthLabel(carry.bill.bill_year, carry.bill.bill_month)}.`,
            )}
            {field(
              "previous_extra_paid",
              "Previous extra paid credit (৳)",
              existing
                ? "Deducted from total as advance credit."
                : !carry.bill
                  ? "No previous bill."
                  : carry.extraPaid > 0
                    ? `From ${monthLabel(carry.bill.bill_year, carry.bill.bill_month)}: ${taka(carry.extraPaid)} deducted.`
                    : `No extra paid credit from ${monthLabel(carry.bill.bill_year, carry.bill.bill_month)}.`,
            )}
          </div>

          <div className="space-y-1.5 border-t border-border/70 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="amount_paid">Amount paid now (৳)</Label>
              <label
                htmlFor="paid-in-full"
                className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground select-none"
              >
                <span>Paid in full</span>
                <Switch
                  id="paid-in-full"
                  checked={paidInFull}
                  onCheckedChange={(checked) => {
                    setPaidInFull(checked);
                    if (checked) setV((p) => ({ ...p, amount_paid: String(calc.total) }));
                  }}
                />
              </label>
            </div>
            <Input
              id="amount_paid"
              type="number"
              step="any"
              min={0}
              inputMode="decimal"
              className="h-12 text-base"
              value={v.amount_paid}
              onChange={(e) => {
                setPaidInFull(false);
                setV({ ...v, amount_paid: e.target.value });
              }}
            />
            <p className="text-xs text-muted-foreground">
              Anything above the total is recorded as extra paid (advance credit).
            </p>
          </div>
        </section>
      </div>

      {/* Bill Summary & Primary Actions */}
      <aside className="apple-card h-fit space-y-4 rounded-2xl p-5 lg:sticky lg:top-20">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold tracking-tight">Bill summary</h2>
          <span className="text-xs font-medium text-muted-foreground">
            {monthLabel(year, month)}
          </span>
        </div>

        <dl className="space-y-2.5 text-sm tabular-nums">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">House rent (fixed)</dt>
            <dd className="font-medium">{taka(FIXED_HOUSE_RENT)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Units used</dt>
            <dd className="font-medium">{calc.units}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Electricity bill</dt>
            <dd className="font-medium">{taka(calc.electricityBill)}</dd>
          </div>
          {n("previous_due") > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Previous due (+)</dt>
              <dd className="font-medium text-destructive">{taka(n("previous_due"))}</dd>
            </div>
          )}
          {n("previous_extra_paid") > 0 && (
            <div className="flex justify-between text-success">
              <dt>Previous extra paid (-)</dt>
              <dd className="font-medium">- {taka(n("previous_extra_paid"))}</dd>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-border/75 pt-3">
            <dt className="text-base font-semibold">Total</dt>
            <dd className="text-2xl font-bold tracking-tight text-primary">{taka(calc.total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Remaining due</dt>
            <dd className={calc.due > 0 ? "font-semibold text-destructive" : "font-medium"}>
              {taka(calc.due)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Extra paid</dt>
            <dd className="font-semibold text-success">{taka(calc.extraPaid)}</dd>
          </div>
        </dl>

        {calc.extraPaid > 0 && (
          <p className="rounded-xl bg-success/10 px-3.5 py-2.5 text-xs text-success text-pretty">
            Extra paid is advance credit and will be adjusted with the next bill.
          </p>
        )}

        <div className="space-y-2.5 pt-1">
          <Button
            size="lg"
            className="h-12 w-full text-base"
            onClick={() => {
              const e = validate();
              if (e) toast.error(e);
              else setPreview(true);
            }}
          >
            <FileText className="size-4" /> Generate Receipt
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="h-12 w-full"
            onClick={save}
            disabled={busy}
          >
            <Save className="size-4" /> {busy ? "Saving…" : "Save bill"}
          </Button>
        </div>
      </aside>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto p-4 sm:p-6">
          <DialogHeader className="no-print">
            <DialogTitle className="font-bangla">রসিদ প্রিভিউ</DialogTitle>
          </DialogHeader>
          <ReceiptView
            tenantName={settingsQ.data?.tenant_name ?? ""}
            address={settingsQ.data?.address ?? ""}
            data={{
              bill_no: existing?.bill_no ?? null,
              bill_year: year,
              bill_month: month,
              previous_reading: n("previous_reading"),
              current_reading: effectiveCurrentReading,
              units: calc.units,
              electricity_rate: n("electricity_rate"),
              electricity_bill: calc.electricityBill,
              house_rent: FIXED_HOUSE_RENT,
              previous_due: n("previous_due"),
              discount: n("previous_extra_paid"),
              total: calc.total,
              amount_paid: n("amount_paid"),
              due: calc.due,
              created_at: existing?.created_at ?? null,
            }}
            extra={
              <Button onClick={save} disabled={busy} className="h-11">
                <Save className="size-4" /> {busy ? "Saving…" : "Save bill"}
              </Button>
            }
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}
