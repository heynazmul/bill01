import { createFileRoute, Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { authLinkError } from "@/lib/auth-link";
import { useAuth } from "@/lib/auth";
import { takePostLoginRedirect } from "@/lib/redirect";

export const Route = createFileRoute("/auth/callback")({
  head: () => ({
    meta: [{ title: "Signing in — House Bill Tracker" }, { name: "robots", content: "noindex" }],
  }),
  component: AuthCallbackPage,
});

function AuthCallbackPage() {
  const { session } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [waitingTooLong, setWaitingTooLong] = useState(false);
  const redirected = useRef(false);

  // Google returns ?code= when PKCE is on and #access_token=… with the default
  // implicit flow. Supabase consumes the hash itself; the code is exchanged
  // here so both configurations work.
  useEffect(() => {
    const linkError = authLinkError(window.location.search, window.location.hash);
    if (linkError) {
      setError(linkError);
      return;
    }

    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) return;

    let active = true;
    void supabase.auth.exchangeCodeForSession(code).then(({ error: exchangeError }) => {
      if (active && exchangeError) setError(exchangeError.message);
    });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!session || error || redirected.current) return;
    redirected.current = true;
    toast.success("Signed in");
    // A full navigation makes sure every query and route sees the new session.
    window.location.replace(takePostLoginRedirect());
  }, [error, session]);

  useEffect(() => {
    if (session || error) return;
    const timer = window.setTimeout(() => setWaitingTooLong(true), 10_000);
    return () => window.clearTimeout(timer);
  }, [error, session]);

  if (error || waitingTooLong) {
    return (
      <AuthCard
        title="Sign-in did not finish"
        subtitle={error ?? "Google sent you back without a session. Please try again."}
        footer={
          <Link to="/history" className="underline underline-offset-4 hover:text-foreground">
            View public bill history
          </Link>
        }
      >
        <div className="flex flex-wrap gap-2">
          <Button asChild>
            <Link to="/login">Try again</Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/signup">Create an account</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Signing you in" subtitle="Finishing the Google sign-in…">
      <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Please wait…
      </div>
    </AuthCard>
  );
}
