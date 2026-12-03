import { useState, type FormEvent } from "react";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from "@mui/material";
import {
  teamApi,
  teamRoles,
  type TeamAccount,
  type TeamInvitation,
  type TeamRole,
} from "../api/team";
import { normalizeError } from "../api/client";
import type { ApiError } from "../api/types";
import { date, useResource } from "../hooks";
import {
  ConfirmDialog,
  DataTable,
  Empty,
  ErrorNotice,
  Loading,
  PageHeading,
  useNotice,
} from "../components/ui";

type AccountForm = { username: string; email: string; role: TeamRole };
const defaultForm: AccountForm = {
  username: "",
  email: "",
  role: "campaign_user",
};

export function Team() {
  const state = useResource(teamApi.list, "team");
  const [editor, setEditor] = useState<TeamAccount | "new" | null>(null);
  const [form, setForm] = useState(defaultForm);
  const [invitation, setInvitation] = useState<
    TeamInvitation & { username: string }
  >();
  const [deactivating, setDeactivating] = useState<TeamAccount>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();
  const [formError, setFormError] = useState<ApiError>();
  const [copied, setCopied] = useState(false);
  const notice = useNotice();

  function openEditor(account: TeamAccount | "new") {
    setForm(account === "new" ? defaultForm : account);
    setFormError(undefined);
    setEditor(account);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!editor || busy) return;
    setFormError(undefined);
    setBusy(true);
    try {
      if (editor === "new") {
        setInvitation({
          ...(await teamApi.create(form)),
          username: form.username,
        });
        setCopied(false);
      } else {
        await teamApi.change(editor.id, { role: form.role });
        notice("Role updated");
      }
      setEditor(null);
      state.reload();
    } catch (error) {
      setFormError(normalizeError(error));
    } finally {
      setBusy(false);
    }
  }

  async function replaceInvitation(account: TeamAccount) {
    setError(undefined);
    setBusy(true);
    try {
      setInvitation({
        ...(await teamApi.replaceInvitation(account.id)),
        username: account.username,
      });
      setCopied(false);
      state.reload();
    } catch (error) {
      setError(normalizeError(error));
    } finally {
      setBusy(false);
    }
  }

  async function deactivate() {
    if (!deactivating) return;
    setError(undefined);
    setBusy(true);
    try {
      await teamApi.change(deactivating.id, { deactivate: true });
      notice("Account deactivated");
      state.reload();
    } catch (error) {
      setError(normalizeError(error));
    } finally {
      setDeactivating(undefined);
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Users"
        kicker="Team"
        description="Invite teammates and manage their Mailer access."
        actions={
          state.data && (
            <Button onClick={() => openEditor("new")}>Invite user</Button>
          )
        }
      />
      <ErrorNotice error={error || state.error} retry={state.reload} />
      {state.loading && <Loading />}
      {state.data && (
        <section className="panel" style={{ padding: 0 }}>
          <DataTable
            rows={state.data}
            columns={[
              {
                name: "User",
                render: (account) => (
                  <>
                    <strong>{account.username}</strong>
                    <div className="email-line">{account.email}</div>
                  </>
                ),
              },
              { name: "Role", render: (account) => teamRoles[account.role] },
              {
                name: "Status",
                render: (account) =>
                  account.status === "invited"
                    ? account.expires_at &&
                      new Date(account.expires_at).getTime() <= Date.now()
                      ? "Invitation expired"
                      : "Invited"
                    : account.status === "active"
                      ? "Active"
                      : "Inactive",
              },
              {
                name: "Actions",
                render: (account) =>
                  account.can_manage ? (
                    <div className="actions">
                      <Button
                        variant="text"
                        disabled={busy}
                        onClick={() => openEditor(account)}
                        aria-label={"Edit role for " + account.username}
                      >
                        Edit role
                      </Button>
                      {account.status === "invited" && (
                        <Button
                          variant="text"
                          disabled={busy}
                          onClick={() => void replaceInvitation(account)}
                        >
                          Replace invitation
                        </Button>
                      )}
                      {account.status !== "inactive" && (
                        <Button
                          variant="text"
                          color="error"
                          disabled={busy}
                          onClick={() => setDeactivating(account)}
                          aria-label={"Deactivate " + account.username}
                        >
                          Deactivate
                        </Button>
                      )}
                    </div>
                  ) : (
                    "Protected"
                  ),
              },
            ]}
            empty={<Empty title="No team accounts" />}
          />
        </section>
      )}

      <Dialog
        open={!!editor}
        onClose={() => !busy && setEditor(null)}
        fullWidth
        maxWidth="sm"
      >
        <form onSubmit={save}>
          <DialogTitle>
            {editor === "new" ? "Invite user" : "Edit role"}
          </DialogTitle>
          <DialogContent className="grid">
            <ErrorNotice error={formError} />
            {editor === "new" && (
              <>
                <TextField
                  autoFocus
                  label="Username"
                  value={form.username}
                  required
                  slotProps={{ htmlInput: { maxLength: 150 } }}
                  onChange={(event) =>
                    setForm({ ...form, username: event.target.value })
                  }
                />
                <TextField
                  label="Email (optional)"
                  type="email"
                  value={form.email}
                  onChange={(event) =>
                    setForm({ ...form, email: event.target.value })
                  }
                />
              </>
            )}
            <TextField
              select
              label="Role"
              value={form.role}
              onChange={(event) =>
                setForm({ ...form, role: event.target.value as TeamRole })
              }
            >
              {Object.entries(teamRoles).map(([role, name]) => (
                <MenuItem key={role} value={role}>
                  {name}
                </MenuItem>
              ))}
            </TextField>
          </DialogContent>
          <DialogActions>
            <Button
              variant="text"
              disabled={busy}
              onClick={() => setEditor(null)}
            >
              Cancel
            </Button>
            <Button type="submit" loading={busy}>
              {editor === "new" ? "Create invitation" : "Save role"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      <Dialog
        open={!!invitation}
        onClose={() => setInvitation(undefined)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Invitation link</DialogTitle>
        <DialogContent className="grid">
          <Alert severity="info">
            Share this link and the username {invitation?.username} privately
            with the new user. The link expires {date(invitation?.expires_at)}{" "}
            and can be used once.
          </Alert>
          <TextField
            label="Invitation link"
            value={invitation?.invitation_url || ""}
            slotProps={{ input: { readOnly: true } }}
            onFocus={(event) => event.target.select()}
          />
        </DialogContent>
        <DialogActions>
          <Button variant="text" onClick={() => setInvitation(undefined)}>
            Close
          </Button>
          <Button
            onClick={async () => {
              if (!invitation) return;
              try {
                await navigator.clipboard.writeText(invitation.invitation_url);
                setCopied(true);
              } catch {
                notice("Select and copy the invitation link directly.");
              }
            }}
          >
            {copied ? "Copied" : "Copy invitation link"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={!!deactivating}
        title="Deactivate account?"
        action="Deactivate account"
        description={
          "Stop " +
          (deactivating?.username || "this user") +
          " from signing in? Their existing campaign records will be kept."
        }
        busy={busy}
        onClose={() => setDeactivating(undefined)}
        onConfirm={deactivate}
      />
    </>
  );
}
