import { useEffect, useState, type FormEvent } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { Button, Link, TextField } from "@mui/material";
import { ErrorNotice } from "../../components/ui";
import type { ApiError } from "../../api/types";
import { GreenHaulLogo } from "../../components/Logo";
import { useFieldAuth } from "../auth";
import { fieldApi, normalizeError } from "../api";
import { SWATCHES } from "../ui";

/** A dashed route through coloured stops: the places a field day covers. */
function Route() {
  return (
    <div className="fv-auth-route" aria-hidden>
      {SWATCHES.slice(0, 6).map((tone, i) => (
        <span key={i} style={{ background: tone.bold }} />
      ))}
    </div>
  );
}

function Mark() {
  return (
    <div className="fv-auth-mark">
      <GreenHaulLogo size={32} />
      GreenHaul Field
    </div>
  );
}

export function FieldLogin() {
  const { me, login } = useFieldAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const target = (location.state as { from?: string } | null)?.from || "/field";

  useEffect(() => {
    document.title = "Sign in · GreenHaul Field";
    if (me) navigate(target, { replace: true });
  }, [me, navigate, target]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await login(String(form.get("username")), String(form.get("password")));
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="fv-auth">
      <header className="fv-auth-hero">
        <Mark />
        <h1>Sign in to log your visits</h1>
        <p className="lead">Use the account a manager approved for you.</p>
        <Route />
      </header>
      <div className="fv-auth-card">
        <form onSubmit={submit} className="fv-form" noValidate>
          <ErrorNotice error={error} compact />
          <TextField
            name="username"
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            required
            autoFocus
          />
          <TextField
            name="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            required
          />
          <Button type="submit" size="large" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </Button>
        </form>
      </div>
      <p style={{ marginTop: 28, textAlign: "center" }}>
        New to the field team?{" "}
        <Link component={RouterLink} to="/field/signup" fontWeight={700}>
          Create an account
        </Link>
      </p>
    </main>
  );
}

export function FieldSignup() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<ApiError | null>(null);
  const [done, setDone] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.title = "Create account · GreenHaul Field";
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(
      new FormData(event.currentTarget),
    ) as Record<string, string>;
    if (form.password !== form.confirm) {
      setErrors({ confirm: "The passwords do not match." });
      return;
    }
    setBusy(true);
    setErrors({});
    setError(null);
    try {
      const result = await fieldApi.signup({
        full_name: form.full_name ?? "",
        username: form.username ?? "",
        email: form.email ?? "",
        phone: form.phone ?? "",
        password: form.password ?? "",
      });
      setDone(result.detail);
    } catch (err) {
      const problem = normalizeError(err);
      setErrors(problem.fieldErrors);
      if (!Object.keys(problem.fieldErrors).length) setError(problem);
    } finally {
      setBusy(false);
    }
  }

  if (done)
    return (
      <main className="fv-auth">
        <header className="fv-auth-hero">
          <Mark />
          <h1>You’re on the list</h1>
          <p className="lead">{done}</p>
          <Route />
        </header>
        <Button component={RouterLink} to="/field/login" variant="outlined">
          Back to sign in
        </Button>
      </main>
    );

  const field = (name: string) => ({
    name,
    error: Boolean(errors[name]),
    helperText: errors[name],
  });

  return (
    <main className="fv-auth">
      <header className="fv-auth-hero">
        <Mark />
        <h1>Create your field account</h1>
        <p className="lead">
          A manager approves new accounts and adds you to your team.
        </p>
        <Route />
      </header>
      <div className="fv-auth-card">
        <form onSubmit={submit} className="fv-form" noValidate>
          <ErrorNotice error={error} compact />
          <TextField
            {...field("full_name")}
            label="Full name"
            autoComplete="name"
            required
          />
          <TextField
            {...field("phone")}
            label="Phone number"
            type="tel"
            autoComplete="tel"
            placeholder="024 123 4567"
            required
          />
          <TextField
            {...field("email")}
            label="Email"
            type="email"
            autoComplete="email"
            required
          />
          <TextField
            {...field("username")}
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            required
          />
          <TextField
            {...field("password")}
            label="Password"
            type="password"
            autoComplete="new-password"
            required
          />
          <TextField
            {...field("confirm")}
            label="Repeat password"
            type="password"
            autoComplete="new-password"
            required
          />
          <Button type="submit" size="large" disabled={busy}>
            {busy ? "Creating account…" : "Create account"}
          </Button>
        </form>
      </div>
      <p style={{ marginTop: 24, textAlign: "center" }}>
        Already approved?{" "}
        <Link component={RouterLink} to="/field/login" fontWeight={700}>
          Sign in
        </Link>
      </p>
    </main>
  );
}
