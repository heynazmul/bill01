import { createFileRoute, Link, Outlet, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Bell,
  Clock,
  Home,
  LayoutGrid,
  LogIn,
  LogOut,
  PlusCircle,
  SlidersHorizontal,
  UserPlus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fetchPendingProfiles } from "@/lib/data";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_app")({
  component: Layout,
});

const desktopNavCls =
  "rounded-full px-3.5 py-1.5 text-sm font-medium text-muted-foreground transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.97] hover:text-foreground";
const desktopActiveCls = {
  className: "rounded-full px-3.5 py-1.5 text-sm font-semibold bg-card text-foreground shadow-2xs",
};

const mobileTabCls =
  "apple-press flex flex-1 min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-medium text-muted-foreground transition-colors";
const mobileTabActiveCls = {
  className:
    "apple-press flex flex-1 min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1 text-[11px] font-semibold text-primary",
};

function Layout() {
  const navigate = useNavigate();
  const { user, profile, profileError, isLoading, isOwner, isApproved, signOut } = useAuth();
  const pending = useQuery({
    queryKey: ["pending-profiles"],
    queryFn: fetchPendingProfiles,
    enabled: isOwner,
    retry: false,
    refetchInterval: 15_000,
  });
  const pendingCount = pending.data?.length ?? 0;

  async function handleSignOut() {
    await signOut();
    void navigate({ to: "/history" });
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="no-print apple-glass sticky top-0 z-30 border-b border-border/75 pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            to={user ? "/dashboard" : "/history"}
            className="apple-press flex min-w-0 items-center gap-2.5 font-semibold tracking-tight text-foreground"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-primary text-primary-foreground shadow-xs">
              <Home className="size-4" />
            </span>
            <span className="truncate text-[15px] sm:text-base">House Bill Tracker</span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-full border border-border/60 bg-secondary/75 p-1 md:flex"
          >
            {user && (
              <Link to="/dashboard" className={desktopNavCls} activeProps={desktopActiveCls}>
                Dashboard
              </Link>
            )}
            {isApproved && (
              <Link to="/bills/new" className={desktopNavCls} activeProps={desktopActiveCls}>
                Add Bill
              </Link>
            )}
            <Link to="/history" className={desktopNavCls} activeProps={desktopActiveCls}>
              History
            </Link>
            {isOwner && (
              <Link to="/settings" className={desktopNavCls} activeProps={desktopActiveCls}>
                Settings
              </Link>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            {isOwner && (
              <Link
                to="/dashboard"
                hash="account-requests"
                className="apple-press relative flex size-9 items-center justify-center rounded-full bg-secondary/80 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                aria-label={
                  pendingCount > 0
                    ? `${pendingCount} account request${pendingCount === 1 ? "" : "s"}`
                    : "Account requests"
                }
                title="Account requests"
              >
                <Bell className="size-4" />
                {pendingCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold leading-none text-destructive-foreground tabular-nums">
                    {pendingCount > 9 ? "9+" : pendingCount}
                  </span>
                )}
              </Link>
            )}

            {isLoading ? (
              <span className="px-2 text-sm text-muted-foreground">…</span>
            ) : user ? (
              <div className="flex items-center gap-1.5">
                <span
                  className="hidden max-w-36 truncate text-xs font-medium text-muted-foreground lg:inline"
                  title={user.email ?? undefined}
                >
                  {profile?.display_name || user.email}
                </span>
                {profile?.status === "pending" && (
                  <Badge variant="secondary" className="rounded-full text-[11px]">
                    Pending
                  </Badge>
                )}
                {isOwner && (
                  <Badge className="rounded-full bg-primary/12 text-[11px] font-semibold text-primary hover:bg-primary/15">
                    Owner
                  </Badge>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 rounded-full px-2.5 text-muted-foreground hover:text-foreground"
                  onClick={handleSignOut}
                  aria-label="Log out"
                  title="Sign out"
                >
                  <LogOut className="size-4" />
                  <span className="hidden sm:inline">Log out</span>
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <Button asChild variant="ghost" size="sm" className="h-9 rounded-full px-3">
                  <Link to="/login">
                    <LogIn className="size-4" />
                    <span className="hidden sm:inline">Log in</span>
                  </Link>
                </Button>
                <Button asChild size="sm" className="h-9 rounded-full px-3.5">
                  <Link to="/signup">
                    <UserPlus className="size-4" />
                    <span>Sign up</span>
                  </Link>
                </Button>
              </div>
            )}
          </div>
        </div>

        {user && profileError && (
          <div className="border-t border-warning/40 bg-warning/15 px-4 py-2 text-center text-xs font-medium text-warning-foreground">
            Account setup is incomplete — run the account approval migration in Supabase, then
            reload.
          </div>
        )}
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 sm:px-6 sm:pt-8 md:pb-12 print:max-w-none print:px-0 print:py-0">
        <Outlet />
      </main>

      <nav
        aria-label="Mobile navigation"
        className="no-print apple-glass fixed inset-x-0 bottom-0 z-40 border-t border-border/75 px-2 pt-1 pb-[max(0.45rem,env(safe-area-inset-bottom))] md:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around gap-1">
          {user ? (
            <>
              <Link to="/dashboard" className={mobileTabCls} activeProps={mobileTabActiveCls}>
                <LayoutGrid className="size-5" />
                <span>Dashboard</span>
              </Link>
              <Link to="/history" className={mobileTabCls} activeProps={mobileTabActiveCls}>
                <Clock className="size-5" />
                <span>History</span>
              </Link>
              {isApproved && (
                <Link to="/bills/new" className={mobileTabCls} activeProps={mobileTabActiveCls}>
                  <PlusCircle className="size-5" />
                  <span>Add Bill</span>
                </Link>
              )}
              {isOwner && (
                <Link to="/settings" className={mobileTabCls} activeProps={mobileTabActiveCls}>
                  <SlidersHorizontal className="size-5" />
                  <span>Settings</span>
                </Link>
              )}
            </>
          ) : (
            <>
              <Link to="/history" className={mobileTabCls} activeProps={mobileTabActiveCls}>
                <Clock className="size-5" />
                <span>History</span>
              </Link>
              <Link to="/login" className={mobileTabCls} activeProps={mobileTabActiveCls}>
                <LogIn className="size-5" />
                <span>Log in</span>
              </Link>
              <Link to="/signup" className={mobileTabCls} activeProps={mobileTabActiveCls}>
                <UserPlus className="size-5" />
                <span>Sign up</span>
              </Link>
            </>
          )}
        </div>
      </nav>
    </div>
  );
}
