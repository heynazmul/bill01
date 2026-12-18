import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { authLinkError } from "@/lib/auth-link";
import { useAuth } from "@/lib/auth";
import { validateNewPassword } from "@/lib/password";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — House Bill Tracker" },
      {
        name: "description",
        content: "Set a new password after following the reset link from your email.",
      },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const { session, isLoading, signOut } = useAuth();
  const [checkingLink, setCheckingLink] = useState(true);
  const [exchanging, setExchanging] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [doneEmail, setDoneEmail] = useState("");

  // Supabase can return the recovery session in the URL hash (implicit flow)
  // or as a ?code= parameter (PKCE). Both are handled here; the hash is
  // consumed by the Supabase client before this runs.
  useEffect(() => {
    const error = authLinkError(window.location.search, window.location.hash);
    if (error) {
      setLinkError(error);
      setCheckingLink(false);
      return;
    }

    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) {
      setCheckingLink(false);
      return;
    }

    let active = true;
    setExchanging(true);
    void supabase.auth
      .exchangeCodeForSession(code)
      .then(({ error: exchangeError }) => {
        if (!active) return;
        if (exchangeError) setLinkError(exchangeError.message);
      })
      .finally(() => {
        if (!active) return;
        setExchanging(false);
        setCheckingLink(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const problem = validateNewPassword(password, confirm);
    setFormError(problem);
    if (problem) return;

    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);

    if (error) return void toast.error(error.message);

    setDoneEmail(session?.user.email ?? "");
    setDone(true);
    toast.success("Password updated. Log in with your new password.");
    await signOut();
  }

  if (done) {
    return (
      <AuthCard
        title="Password updated"
        subtitle={doneEmail || undefined}
        footer={
          <Link to="/history" className="underline underline-offset-4 hover:text-foreground">
            View public bill history
          </Link>
        }
      >
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>Your new password is ready. For safety you have been signed out of this device.</p>
          <Button asChild size="lg" className="h-12 w-full text-base">
            <Link to="/login">Log in with the new password</Link>
          </Button>
        </div>
      </AuthCard>
    );
  }

  if (checkingLink || exchanging || (!session && isLoading)) {
    return (
      <AuthCard title="Checking your reset link" subtitle="This only takes a moment.">
        <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
        </div>
      </AuthCard>
    );
  }

  if (linkError || !session) {
    return (
      <AuthCard
        title="This reset link cannot be used"
        subtitle="Reset links expire quickly and only work once."
        footer={
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Back to log in
          </Link>
        }
      >
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>
            {linkError ??
              "The link is missing, expired, or was already used. Request a new one and open it on this device."}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link to="/forgot-password">Request a new link</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/login">Back to log in</Link>
            </Button>
          </div>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Choose a new password"
      subtitle={`Signed in as ${session.user.email ?? "your account"}. Choose a password you have not used before.`}
      footer={
        <Link to="/login" className="underline underline-offset-4 hover:text-foreground">
          Back to log in
        </Link>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-12 text-base"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            minLength={6}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">Confirm new password</Label>
          <Input
            id="confirm"
            type="password"
            autoComplete="new-password"
            className="h-12 text-base"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            minLength={6}
            required
          />
        </div>
        {formError && <p className="text-sm font-medium text-destructive">{formError}</p>}
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
          {busy ? "Saving…" : "Save new password"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          You will be signed out after the password is saved.
        </p>
      </form>
    </AuthCard>
  );
}
