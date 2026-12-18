import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  Bell,
  Check,
  Download,
  History,
  MapPin,
  Plus,
  Printer,
  SlidersHorizontal,
  X,
  Zap,
} from "lucide-react";
import { fetchBills, fetchPendingProfiles, fetchSettings, reviewAccount } from "@/lib/data";
import { carryForwardBalances, monthLabel, paymentStatus, taka } from "@/lib/bill";
import { HistoryPrintReport } from "@/components/HistoryPrintReport";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { downloadPdf } from "@/lib/pdf";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { AuthGate } from "@/components/AuthGate";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_app/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — House Bill Tracker" },
      {
        name: "description",
        content: "View monthly rent, electricity bills, outstanding due and extra payments.",
      },
      { property: "og:title", content: "Dashboard — House Bill Tracker" },
      {
        property: "og:description",
        content: "View monthly rent, electricity bills, outstanding due and extra payments.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <AuthGate level="signedIn" title="Sign in to open the dashboard">
      <Dashboard />
    </AuthGate>
  ),
});

function Stat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: string;
  sub?: string | undefined;
  tone?: "default" | "destructive" | "success";
}) {
  const valueTone =
    tone === "destructive"
      ? "text-destructive"
      : tone === "success"
        ? "text-success"
        : "text-foreground";

  return (
    <div className="apple-card apple-card-interactive rounded-2xl p-4 sm:p-5">
      <p className="text-xs font-medium text-muted-foreground sm:text-sm">{label}</p>
      <p
        className={`mt-1.5 text-xl font-bold tracking-[-0.02em] tabular-nums sm:text-2xl ${valueTone}`}
      >
        {value}
      </p>
      {sub && <p className="mt-1 text-xs text-muted-foreground tabular-nums text-pretty">{sub}</p>}
    </div>
  );
}

function Dashboard() {
  const qc = useQueryClient();
  const { profile, isOwner, isApproved } = useAuth();
  const bills = useQuery({ queryKey: ["bills"], queryFn: fetchBills });
  const settings = useQuery({ queryKey: ["settings"], queryFn: fetchSettings });
  const pending = useQuery({
    queryKey: ["pending-profiles"],
    queryFn: fetchPendingProfiles,
    enabled: isOwner,
    retry: false,
    refetchInterval: 15_000,
  });
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [printOpen, setPrintOpen] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const previousPending = useRef<number | null>(null);
  const notifiedOnce = useRef(false);

  const now = new Date();
  const list = bills.data ?? [];
  const current = list.find(
    (b) => b.bill_year === now.getFullYear() && b.bill_month === now.getMonth() + 1,
  );
  const latest = list[0];
  const openBalances = carryForwardBalances(list);
  const outstanding = openBalances.due;
  const extraPaid = openBalances.extraPaid;
  const netDue = Math.max(0, Math.round((outstanding - extraPaid) * 100) / 100);
  const netCredit = Math.max(0, Math.round((extraPaid - outstanding) * 100) / 100);

  const pendingCount = pending.data?.length ?? 0;

  useEffect(() => {
    if (!isOwner || !pending.data) return;
    const count = pending.data.length;

    if (previousPending.current === null) {
      const seen =
        typeof sessionStorage === "undefined"
          ? null
          : sessionStorage.getItem("accountRequestsSeen");
      if (count > 0 && seen !== String(count) && !notifiedOnce.current) {
        notifiedOnce.current = true;
        toast.info(`${count} account request${count === 1 ? "" : "s"} waiting for approval`);
        sessionStorage.setItem("accountRequestsSeen", String(count));
      }
    } else if (count > previousPending.current) {
      const newest = pending.data[count - 1];
      toast.info(
        newest
          ? `New account request from ${newest.display_name || newest.email}`
          : "New account request",
      );
    }

    previousPending.current = count;
  }, [isOwner, pending.data]);

  async function review(id: string, decision: "approved" | "rejected") {
    setReviewing(`${id}:${decision}`);
    try {
      await reviewAccount(id, decision);
      toast.success(decision === "approved" ? "Account approved" : "Account rejected");
      await qc.invalidateQueries({ queryKey: ["pending-profiles"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not review this account");
    } finally {
      setReviewing(null);
    }
  }

  async function handleDownloadHistoryPdf() {
    if (!reportRef.current) return;
    setDownloadingPdf(true);
    try {
      await downloadPdf(reportRef.current, "house-bill-history.pdf");
    } catch {
      toast.error("পিডিএফ তৈরি করা যায়নি");
    } finally {
      setDownloadingPdf(false);
    }
  }

  return (
    <>
      <div className="no-print space-y-6 sm:space-y-7">
        {/* Apple Large Title Header */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="text-3xl font-bold tracking-[-0.025em] text-foreground text-balance sm:text-[34px]">
              Dashboard
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
              <span>{settings.data?.tenant_name || "Set your house details in Settings"}</span>
              {settings.data?.address && (
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="size-3.5" />
                  {settings.data.address}
                </span>
              )}
            </div>
          </div>

          {settings.data && (
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-border/80 bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-2xs tabular-nums">
              <Zap className="size-3.5 text-primary" />
              <span>Rate {taka(settings.data.electricity_rate)}/unit</span>
            </div>
          )}
        </div>

        {/* Status / Alert Banners */}
        {isOwner && pendingCount > 0 && (
          <a
            href="#account-requests"
            className="apple-press flex items-center justify-between gap-3 rounded-2xl border border-warning/45 bg-warning/12 p-4 text-sm transition-colors hover:bg-warning/18"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning text-warning-foreground">
                <Bell className="size-4" />
              </span>
              <div>
                <p className="font-semibold text-foreground">
                  {pendingCount} account request{pendingCount === 1 ? "" : "s"} waiting for approval
                </p>
                <p className="text-xs text-muted-foreground">Tap to review and approve below.</p>
              </div>
            </div>
            <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
          </a>
        )}

        {isOwner && !settings.isLoading && !settings.data && (
          <Link
            to="/settings"
            className="apple-press flex items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/8 p-4 text-sm transition-colors hover:bg-primary/12"
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <SlidersHorizontal className="size-4" />
              </span>
              <div>
                <p className="font-semibold text-foreground">Finish house setup</p>
                <p className="text-xs text-muted-foreground">
                  Save tenant details and electricity rate in Settings.
                </p>
              </div>
            </div>
            <ArrowRight className="size-4 shrink-0 text-primary" />
          </Link>
        )}

        {profile?.status === "pending" && (
          <div className="rounded-2xl border border-warning/45 bg-warning/12 p-4 text-sm">
            <p className="font-semibold text-foreground">Your account is waiting for approval</p>
            <p className="mt-1 text-muted-foreground text-pretty">
              You can browse public bill history now. Adding bills will unlock after the house owner
              approves your account.
            </p>
          </div>
        )}

        {/* Focal Balance Summary + Grouped Stats */}
        {bills.isLoading ? (
          <div className="space-y-4">
            <Skeleton className="h-36 w-full rounded-2xl" />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="col-span-2 h-24 rounded-2xl lg:col-span-1" />
            </div>
          </div>
        ) : (
          <div className="space-y-3 sm:space-y-4">
            {/* Hero Balance Card */}
            <section className="apple-card rounded-2xl p-5 sm:p-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-muted-foreground">
                      Total outstanding due
                    </p>
                    <Badge
                      variant={outstanding > 0 ? "destructive" : "secondary"}
                      className={
                        outstanding === 0
                          ? "rounded-full bg-success/12 text-success hover:bg-success/15"
                          : "rounded-full"
                      }
                    >
                      {outstanding > 0 ? "Balance due" : "Settled"}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-3xl font-bold tracking-[-0.03em] text-foreground tabular-nums sm:text-4xl">
                    {taka(outstanding)}
                  </p>
                  <p className="mt-1.5 text-xs text-muted-foreground tabular-nums sm:text-sm">
                    {extraPaid > 0
                      ? outstanding >= extraPaid
                        ? `Extra paid credit: ${taka(extraPaid)} · Net due: ${taka(netDue)}`
                        : `Extra paid credit: ${taka(extraPaid)} · Net credit: ${taka(netCredit)}`
                      : `Extra paid: ${taka(extraPaid)}`}
                  </p>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  {isApproved && (
                    <Button asChild size="lg" className="h-12 w-full sm:w-auto">
                      <Link to="/bills/new">
                        <Plus className="size-4" /> Add Monthly Bill
                      </Link>
                    </Button>
                  )}
                  <div className="grid grid-cols-2 gap-2.5 sm:flex">
                    <Button
                      asChild
                      size="lg"
                      variant="outline"
                      className="h-12 px-4 text-sm sm:px-5 sm:text-base"
                    >
                      <Link to="/history">
                        <History className="size-4" />
                        <span className="truncate">View Bill History</span>
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      size="lg"
                      variant="outline"
                      className="h-12 px-4 text-sm sm:px-5 sm:text-base"
                      disabled={bills.isLoading || list.length === 0}
                      onClick={() => setPrintOpen(true)}
                    >
                      <Printer className="size-4" />
                      <span className="truncate">Print All History</span>
                    </Button>
                  </div>
                </div>
              </div>
            </section>

            {/* Grouped KPI Bento */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              <Stat
                label={`This month's bill (${monthLabel(now.getFullYear(), now.getMonth() + 1)})`}
                value={current ? taka(current.total) : "Not added"}
                sub={
                  current
                    ? paymentStatus(Number(current.total), Number(current.amount_paid))
                    : "Ready to record"
                }
              />
              <Stat
                label="This month's electricity"
                value={current ? `${Number(current.units)} units` : "—"}
                sub={current ? taka(current.electricity_bill) : "No meter entry yet"}
              />
              <div className="col-span-2 lg:col-span-1">
                <Stat
                  label="Latest saved bill"
                  value={latest ? monthLabel(latest.bill_year, latest.bill_month) : "None yet"}
                  sub={
                    latest
                      ? `${taka(latest.total)} · ${paymentStatus(Number(latest.total), Number(latest.amount_paid))}`
                      : undefined
                  }
                />
              </div>
            </div>
          </div>
        )}

        {/* Owner Account Requests */}
        {isOwner && (
          <section
            id="account-requests"
            className="apple-card scroll-mt-24 overflow-hidden rounded-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 px-4 py-4 sm:px-5">
              <div>
                <h2 className="text-base font-semibold tracking-tight">Account requests</h2>
                <p className="text-xs text-muted-foreground sm:text-sm text-pretty">
                  Approve people before they can add bills, record payments or change settings.
                </p>
              </div>
              <Badge
                variant={pendingCount > 0 ? "default" : "secondary"}
                className="rounded-full tabular-nums"
              >
                {pendingCount} pending
              </Badge>
            </div>

            <div className="divide-y divide-border/70">
              {pending.isLoading && (
                <div className="space-y-3 p-4 sm:p-5">
                  <Skeleton className="h-12 w-full rounded-xl" />
                </div>
              )}

              {pending.error && (
                <p className="px-4 py-5 text-sm text-destructive sm:px-5">
                  Could not load account requests: {pending.error.message}
                </p>
              )}

              {!pending.isLoading && !pending.error && pendingCount === 0 && (
                <p className="px-4 py-5 text-sm text-muted-foreground sm:px-5">
                  No pending requests. New sign-ups will appear here.
                </p>
              )}

              {pending.data?.map((account) => {
                const approving = reviewing === `${account.id}:approved`;
                const rejecting = reviewing === `${account.id}:rejected`;
                const initial = (account.display_name || account.email || "?")[0]?.toUpperCase();
                return (
                  <div
                    key={account.id}
                    className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-sm font-semibold text-foreground">
                        {initial}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {account.display_name || account.email}
                        </p>
                        <p className="truncate text-xs text-muted-foreground sm:text-sm">
                          {account.email} · requested{" "}
                          {new Date(account.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                      <Button
                        size="sm"
                        className="h-10 rounded-xl px-4"
                        onClick={() => void review(account.id, "approved")}
                        disabled={reviewing !== null}
                      >
                        <Check className="size-4" />
                        {approving ? "Approving…" : "Approve"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-10 rounded-xl px-4"
                        onClick={() => void review(account.id, "rejected")}
                        disabled={reviewing !== null}
                      >
                        <X className="size-4" />
                        {rejecting ? "Rejecting…" : "Reject"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Print All History Preview Dialog */}
      <Dialog open={printOpen} onOpenChange={setPrintOpen}>
        <DialogContent className="no-print max-h-[90dvh] w-[calc(100%-1rem)] max-w-5xl overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle className="font-bangla">সকল বিলের হিসাব প্রিভিউ</DialogTitle>
          </DialogHeader>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 flex-1 sm:flex-none"
              onClick={handleDownloadHistoryPdf}
              disabled={downloadingPdf}
            >
              <Download className="size-4" />
              {downloadingPdf ? "তৈরি হচ্ছে…" : "পিডিএফ ডাউনলোড"}
            </Button>
            <Button
              type="button"
              className="h-11 flex-1 sm:flex-none"
              onClick={() => window.print()}
            >
              <Printer className="size-4" /> প্রিন্ট করুন
            </Button>
          </div>
          <div className="overflow-x-auto rounded-xl border bg-white p-3 sm:p-5">
            <HistoryPrintReport
              ref={reportRef}
              bills={list}
              tenantName={settings.data?.tenant_name ?? ""}
              address={settings.data?.address ?? ""}
              outstanding={outstanding}
              extraPaid={extraPaid}
            />
          </div>
        </DialogContent>
      </Dialog>

      <div className="hidden print:block">
        <HistoryPrintReport
          bills={list}
          tenantName={settings.data?.tenant_name ?? ""}
          address={settings.data?.address ?? ""}
          outstanding={outstanding}
          extraPaid={extraPaid}
        />
      </div>
    </>
  );
}
