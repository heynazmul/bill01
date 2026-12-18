import { Link } from "@tanstack/react-router";
import { Home } from "lucide-react";
import type { ReactNode } from "react";

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-8 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="w-full max-w-md">
        <Link
          to="/history"
          className="apple-press mb-6 flex items-center justify-center gap-2.5 font-semibold tracking-tight text-foreground"
        >
          <span className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Home className="size-4" />
          </span>
          <span className="text-base">House Bill Tracker</span>
        </Link>
        <div className="apple-card rounded-2xl p-6 sm:p-7">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-balance">{title}</h1>
          {subtitle && (
            <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{subtitle}</p>
          )}
          <div className="mt-6">{children}</div>
        </div>
        <div className="mt-5 text-center text-sm text-muted-foreground">
          {footer ?? (
            <Link to="/history" className="underline underline-offset-4 hover:text-foreground">
              View public bill history
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
