import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { AuthCard } from "@/components/AuthCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/forgot-password")({
  head: () => ({
    meta: [
      { title: "Forgot password — House Bill Tracker" },
      {
        name: "description",
        content: "Request a password reset link for your house bill tracker account.",
      },
    ],
  }),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { user } = useAuth();
  const [email, setEmail] = useState(user?.email ?? "");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function sendReset() {
    const address = email.trim();
    if (!address) return void toast.error("Enter the email address for your account");

    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(address, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setBusy(false);

    if (error) return void toast.error(error.message);
    setSent(true);
  }

  if (sent) {
    return (
      <AuthCard
        title="Check your email"
        subtitle="If that email has an account, a reset link is on its way."
        footer={
          <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
            Back to log in
          </Link>
        }
      >
        <div className="space-y-4 text-sm text-muted-foreground">
          <p>
            We sent a password reset link to{" "}
            <span className="font-medium text-foreground">{email.trim()}</span>. Open it on this
            device to choose a new password.
          </p>
          <p>
            The link expires after a short time. Check your spam folder if it does not arrive, or
            send it again.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setSent(false)}>
              Send again
            </Button>
            <Button asChild variant="ghost">
              <Link to="/login">Back to log in</Link>
            </Button>
          </div>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Forgot password"
      subtitle="Enter your account email and we will send you a link to choose a new password."
      footer={
        <div className="space-y-2">
          <p>
            Remembered it?{" "}
            <Link to="/login" className="font-medium text-foreground underline underline-offset-4">
              Log in
            </Link>
          </p>
          <p>
            <Link to="/history" className="underline underline-offset-4 hover:text-foreground">
              View public bill history without logging in
            </Link>
          </p>
        </div>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void sendReset();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            className="h-12 text-base"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={busy}>
          {busy ? "Sending…" : "Send reset link"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          For security we show the same message whether or not the email is registered.
        </p>
      </form>
    </AuthCard>
  );
}
