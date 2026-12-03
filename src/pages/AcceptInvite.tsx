import { useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Alert, Button, TextField, Typography } from "@mui/material";
import { normalizeError } from "../api/client";
import { teamApi } from "../api/team";
import type { ApiError } from "../api/types";
import { ErrorNotice } from "../components/ui";

export function AcceptInvite() {
  const location = useLocation();
  const navigate = useNavigate();
  const token = location.hash.slice(1);
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [complete, setComplete] = useState(false);
  const [error, setError] = useState<ApiError>();

  async function accept(event: FormEvent) {
    event.preventDefault();
    if (busy || !token) return;
    if (password !== confirmation) {
      setError({ message: "The passwords must match.", fieldErrors: {} });
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await teamApi.accept(token, password);
      setComplete(true);
      navigate("/invite", { replace: true });
    } catch (error) {
      setError(normalizeError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <section className="panel" style={{ maxWidth: 480, margin: "2rem auto" }}>
        <Typography variant="h1" gutterBottom>
          Activate your Mailer account
        </Typography>
        {complete ? (
          <div className="grid">
            <Alert severity="success">
              Your account is active. Sign in with the username your admin gave
              you.
            </Alert>
            <Button component={Link} to="/login">
              Sign in
            </Button>
          </div>
        ) : !/^[A-Za-z0-9_-]{43}$/.test(token) ? (
          <Alert severity="warning">
            This invitation link is incomplete. Ask your Mailer administrator
            for a new link.
          </Alert>
        ) : (
          <form className="grid" onSubmit={accept}>
            <ErrorNotice error={error} />
            <TextField
              autoFocus
              required
              label="New password"
              type="password"
              autoComplete="new-password"
              slotProps={{ htmlInput: { maxLength: 128 } }}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <TextField
              required
              label="Confirm password"
              type="password"
              autoComplete="new-password"
              slotProps={{ htmlInput: { maxLength: 128 } }}
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
            <Button type="submit" loading={busy}>
              Activate account
            </Button>
          </form>
        )}
      </section>
    </main>
  );
}
