import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Button as MuiButton,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  FormGroup,
  FormLabel,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { campaignsApi } from "../api/campaigns";
import { normalizeError } from "../api/client";
import type { ClaudeDraft, ContactList, DraftTone } from "../api/types";

const POLL_MS = 2000;
const MAX_WAIT_MS = 4 * 60 * 1000;
const tones: { value: DraftTone; label: string }[] = [
  { value: "professional", label: "Professional" },
  { value: "friendly", label: "Friendly" },
  { value: "formal", label: "Formal" },
  { value: "concise", label: "Concise" },
];

export function ClaudeDraftDialog({
  open,
  lists,
  initialLists,
  replacesContent,
  onClose,
  onDraft,
}: {
  open: boolean;
  lists: ContactList[];
  initialLists: number[];
  replacesContent: boolean;
  onClose: () => void;
  onDraft: (draft: ClaudeDraft, listIds: number[]) => void;
}) {
  const [chosen, setChosen] = useState<number[]>(initialLists);
  const [brief, setBrief] = useState("");
  const [tone, setTone] = useState<DraftTone>("professional");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancelled = useRef(false);

  useEffect(() => {
    if (open) {
      setChosen(initialLists);
      setError("");
      cancelled.current = false;
    }
    return () => {
      cancelled.current = true;
    };
  }, [open, initialLists]);

  const generate = async () => {
    setError("");
    if (!chosen.length) return setError("Choose at least one contact list.");
    if (brief.trim().length < 10)
      return setError("Describe what you are proposing in a sentence or two.");
    setBusy(true);
    try {
      const job = await campaignsApi.startDraft({
        contact_lists: chosen,
        brief: brief.trim(),
        tone,
      });
      const started = Date.now();
      while (!cancelled.current && Date.now() - started < MAX_WAIT_MS) {
        await new Promise((resolve) => setTimeout(resolve, POLL_MS));
        if (cancelled.current) return;
        const result = await campaignsApi.draftResult(job.id);
        if (result.status === "done") {
          onDraft(result.draft, chosen);
          return;
        }
        if (result.status === "failed") return setError(result.detail);
      }
      if (!cancelled.current)
        setError("Claude is taking longer than expected. Try again shortly.");
    } catch (e) {
      const apiError = normalizeError(e);
      setError(
        apiError.statusCode === 429
          ? "You have reached the drafting limit for now. Try again later."
          : apiError.message,
      );
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    cancelled.current = true;
    setBusy(false);
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-labelledby="claude-draft-title"
    >
      <DialogTitle id="claude-draft-title">Draft with Claude</DialogTitle>
      <DialogContent>
        <div className="grid">
          <Typography variant="body2" color="text.secondary">
            Claude writes a proposal for the lists you choose. It sees a summary
            of each group (list names, companies and job titles), never contact
            names or email addresses. Each draft is a paid API call.
          </Typography>
          {replacesContent && (
            <Alert severity="info">
              The draft replaces the current subject and message body. Your
              logo, colours and footer are kept.
            </Alert>
          )}
          <FormGroup>
            <FormLabel component="legend">Audience</FormLabel>
            {lists.length ? (
              lists.map((l) => (
                <FormControlLabel
                  key={l.id}
                  control={
                    <Checkbox
                      checked={chosen.includes(l.id)}
                      onChange={(_, checked) =>
                        setChosen((old) =>
                          checked
                            ? [...old, l.id]
                            : old.filter((id) => id !== l.id),
                        )
                      }
                    />
                  }
                  label={l.name}
                />
              ))
            ) : (
              <Typography variant="body2">
                Create a contact list first.
              </Typography>
            )}
          </FormGroup>
          <TextField
            label="What are you proposing?"
            multiline
            minRows={4}
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 4000 } }}
            helperText="Your offer, the key facts and benefits, and the action you want. Include an https:// link if the button should point somewhere."
            required
          />
          <TextField
            select
            label="Tone"
            value={tone}
            onChange={(e) => setTone(e.target.value as DraftTone)}
          >
            {tones.map((t) => (
              <MenuItem key={t.value} value={t.value}>
                {t.label}
              </MenuItem>
            ))}
          </TextField>
          {error && (
            <Alert severity="error" role="alert">
              {error}
            </Alert>
          )}
          {busy && (
            <Typography variant="body2" role="status">
              Claude is writing your proposal. This usually takes under a
              minute.
            </Typography>
          )}
        </div>
      </DialogContent>
      <DialogActions sx={{ p: 3, pt: 1 }}>
        <MuiButton variant="outlined" onClick={close}>
          Cancel
        </MuiButton>
        <MuiButton
          loading={busy}
          disabled={!lists.length}
          onClick={() => void generate()}
        >
          Write draft
        </MuiButton>
      </DialogActions>
    </Dialog>
  );
}
