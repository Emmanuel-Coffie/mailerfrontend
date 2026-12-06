import { useEffect, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button as MuiButton,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Step,
  StepLabel,
  Stepper,
  TextField,
  Typography,
} from "@mui/material";
import { settingsApi } from "../api/settings";
import { campaignsApi } from "../api/campaigns";
import { listsApi } from "../api/lists";
import { templatesApi } from "../api/templates";
import { normalizeError } from "../api/client";
import type {
  Campaign,
  ClaudeDraft,
  PrepareResult,
  ApiError,
} from "../api/types";
import { useResource, date } from "../hooks";
import {
  ConfirmDialog,
  Detail,
  EmailPreview,
  Empty,
  ErrorNotice,
  Loading,
  PageHeading,
  Summary,
  useNotice,
} from "../components/ui";
import { Field, UnsavedGuard, type FormValues } from "../components/forms";
import { CampaignAttachments } from "../components/CampaignAttachments";
import { EmailDesignerField } from "../components/EmailDesigner";
import { ClaudeDraftDialog } from "../components/ClaudeDraftDialog";
import {
  designFromDraft,
  designText,
  readDesign,
  renderEmail,
} from "../email/design";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
const steps = ["Message", "Audience", "Review & send"];
const defaults = {
  name: "",
  subject: "",
  html_content: "",
  text_content: "",
  from_name: "",
  from_email: "",
  reply_to: "",
};
export function CampaignWizard() {
  const [params, setParams] = useSearchParams();
  const draft = params.get("draft");
  const navigate = useNavigate();
  const form = useForm<FormValues>({ defaultValues: defaults });
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<number[]>([]);
  const [exclusions, setExclusions] = useState("");
  const [template, setTemplate] = useState<number | null>(null);
  const [report, setReport] = useState<PrepareResult>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError>();
  const [testEmail, setTestEmail] = useState("");
  const [tested, setTested] = useState(false);
  const [includeSignature, setIncludeSignature] = useState(true);
  const [mode, setMode] = useState("now");
  const [when, setWhen] = useState("");
  const [confirmation, setConfirmation] = useState(false);
  const [audienceDirty, setAudienceDirty] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const notice = useNotice();
  const lists = useResource(listsApi.all, "lists");
  const templates = useResource(templatesApi.all, "templates");
  const sender = useResource(settingsApi.sender, "sender");
  const saved = useResource(
    () => (draft ? campaignsApi.get(draft) : Promise.resolve(null)),
    draft || "new",
  );
  useEffect(() => {
    if (saved.data) {
      form.reset(
        Object.fromEntries(
          Object.keys(defaults).map((k) => [
            k,
            String(saved.data![k as keyof Campaign] || ""),
          ]),
        ),
      );
      setSelected(saved.data.contact_lists);
      setIncludeSignature(saved.data.include_signature !== false);
      setExclusions((saved.data.excluded_emails || []).join("\n"));
      setTemplate(saved.data.template);
      setAudienceDirty(false);
    }
  }, [saved.data, form]);
  const startingTemplate = params.get("template");
  useEffect(() => {
    if (draft || !startingTemplate || form.formState.isDirty) return;
    const preset = templates.data?.find(
      (item) => String(item.id) === startingTemplate,
    );
    if (!preset) return;
    setTemplate(preset.id);
    form.reset({
      ...defaults,
      name: preset.name,
      subject: preset.subject,
      html_content: preset.html_content,
      text_content: preset.text_content,
    });
  }, [draft, startingTemplate, templates.data, form]);
  const scheduledLabel =
    when && !Number.isNaN(new Date(when).getTime())
      ? date(new Date(when).toISOString())
      : "Choose a date and time";
  const values = form.watch();
  const chosenTemplate = templates.data?.find((t) => t.id === template);
  const html = values.html_content;
  const text = values.text_content;
  const applyDraft = (draft: ClaudeDraft, listIds: number[]) => {
    const design = designFromDraft(draft.blocks, readDesign(html || ""));
    form.setValue("subject", draft.subject, { shouldDirty: true });
    form.setValue("html_content", renderEmail(design), { shouldDirty: true });
    form.setValue("text_content", designText(design), { shouldDirty: true });
    if (!form.getValues("name"))
      form.setValue(
        "name",
        draft.subject
          .replace(/\{\{[^{}]*\}\}/g, "")
          .replace(/\s+/g, " ")
          .replace(/\s+([,.!?:;])/g, "$1")
          .trim()
          .slice(0, 255) || "Claude draft",
        { shouldDirty: true },
      );
    setSelected(listIds);
    setAudienceDirty(true);
    setReport(undefined);
    setDrafting(false);
    notice("Draft ready. Review and edit it before sending.");
  };
  const save = async () => {
    const data = {
      ...form.getValues(),
      contact_lists: selected,
      include_signature: includeSignature,
      template,
      excluded_emails: exclusions
        .split(/[\n,]+/)
        .map((email) => email.trim())
        .filter(Boolean),
    };
    const campaign = draft
      ? await campaignsApi.update(draft, data)
      : await campaignsApi.create(data);
    form.reset(form.getValues());
    setAudienceDirty(false);
    if (!draft) setParams({ draft: String(campaign.id) }, { replace: true });
    return campaign;
  };
  const saveDraft = async () => {
    setError(undefined);
    if (!(await form.trigger("name"))) return;
    setBusy(true);
    try {
      await save();
      notice("Draft saved");
    } catch (error) {
      setError(normalizeError(error));
    } finally {
      setBusy(false);
    }
  };
  const next = async () => {
    setError(undefined);
    if (step === 0 && !(await form.trigger(["name", "subject"]))) return;
    if (step === 1 && !selected.length) {
      setError({
        message: "Select at least one contact list.",
        fieldErrors: {},
      });
      return;
    }
    if (step === 1 && !html && !text) {
      setError({
        message: "Go back to Message and add content or choose a template.",
        fieldErrors: {},
      });
      return;
    }
    setBusy(true);
    try {
      const campaign = await save();
      if (step === 1) setReport(await campaignsApi.prepare(campaign.id));
      setStep((s) => Math.min(steps.length - 1, s + 1));
    } catch (e) {
      const parsed = normalizeError(e);
      setError(parsed);
      Object.entries(parsed.fieldErrors).forEach(([k, message]) =>
        form.setError(k, { message }),
      );
    } finally {
      setBusy(false);
    }
  };
  const reviewSend = async () => {
    setError(undefined);
    if (!(await form.trigger(["from_email", "reply_to"]))) {
      setError({
        message: "Open Sender settings and check the email addresses.",
        fieldErrors: {},
      });
      return;
    }
    if (
      mode === "later" &&
      (!when ||
        Number.isNaN(new Date(when).getTime()) ||
        new Date(when).getTime() <= Date.now())
    ) {
      setError({
        message: "Choose a send date and time in the future.",
        fieldErrors: {},
      });
      return;
    }
    setBusy(true);
    try {
      const campaign = await save();
      const latest = await campaignsApi.prepare(campaign.id);
      setReport(latest);
      if (!latest.eligible)
        throw new Error(
          "There are no eligible recipients. Review your contact lists.",
        );
      setConfirmation(true);
    } catch (e) {
      setError(normalizeError(e));
    } finally {
      setBusy(false);
    }
  };
  if (saved.data && saved.data.status !== "draft")
    return (
      <>
        <PageHeading title="Campaign already submitted" />
        <Alert severity="info">
          This campaign is {saved.data.status} and can no longer be edited.
        </Alert>
        <MuiButton component={Link} to={`/campaigns/${draft}`} sx={{ mt: 2 }}>
          View campaign
        </MuiButton>
      </>
    );
  return (
    <>
      <PageHeading
        title={draft ? "Build your campaign" : "Create campaign"}
        description="Write your message, choose your audience, then review before sending."
        actions={
          <MuiButton variant="outlined" component={Link} to="/campaigns">
            All campaigns
          </MuiButton>
        }
      />
      <FormProvider {...form}>
        <UnsavedGuard
          dirty={(form.formState.isDirty || audienceDirty) && !busy}
        />
        <div className="wizard-steps">
          <Stepper activeStep={step} alternativeLabel>
            {steps.map((name) => (
              <Step key={name}>
                <StepLabel>{name}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </div>
        <ErrorNotice
          error={
            error ||
            saved.error ||
            lists.error ||
            templates.error ||
            sender.error
          }
          retry={
            saved.error
              ? saved.reload
              : lists.error
                ? lists.reload
                : templates.error
                  ? templates.reload
                  : sender.error
                    ? sender.reload
                    : undefined
          }
        />
        {saved.error ? null : saved.loading ? (
          <Loading />
        ) : (
          <section className="panel">
            <Typography variant="h2" sx={{ mb: 3 }}>
              {
                [
                  "Write your message",
                  "Choose your audience",
                  "Review and send",
                ][step]
              }
            </Typography>
            <form
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                if (step < steps.length - 1) void next();
              }}
            >
              {step === 0 && (
                <div className="grid">
                  <Box>
                    <MuiButton
                      type="button"
                      variant="outlined"
                      startIcon={<AutoAwesomeOutlined />}
                      onClick={() => setDrafting(true)}
                    >
                      Draft with Claude
                    </MuiButton>
                  </Box>
                  <ClaudeDraftDialog
                    open={drafting}
                    lists={lists.data || []}
                    initialLists={selected}
                    replacesContent={Boolean(values.subject || html || text)}
                    onClose={() => setDrafting(false)}
                    onDraft={applyDraft}
                  />
                  <TextField
                    select
                    label="Choose template (optional)"
                    value={template || ""}
                    onChange={(e) => {
                      const id = e.target.value ? Number(e.target.value) : null;
                      const selectedTemplate = templates.data?.find(
                        (item) => item.id === id,
                      );
                      setTemplate(id);
                      if (selectedTemplate) {
                        for (const field of [
                          "subject",
                          "html_content",
                          "text_content",
                        ] as const) {
                          if (!form.getValues(field)) {
                            form.setValue(field, selectedTemplate[field], {
                              shouldDirty: true,
                            });
                          }
                        }
                      }
                      setAudienceDirty(true);
                    }}
                  >
                    <MenuItem value="">No template</MenuItem>
                    {template && !chosenTemplate && (
                      <MenuItem value={template} disabled>
                        Template unavailable (draft copy retained)
                      </MenuItem>
                    )}
                    {templates.data?.map((t) => (
                      <MenuItem key={t.id} value={t.id}>
                        {t.name}
                      </MenuItem>
                    ))}
                  </TextField>
                  <Field
                    name="name"
                    label="Campaign name"
                    required
                    maxLength={255}
                  />
                  <Field name="subject" label="Subject" required />
                  <EmailDesignerField />
                  {chosenTemplate &&
                    (values.html_content || values.text_content) && (
                      <MuiButton
                        variant="text"
                        onClick={() => {
                          form.setValue(
                            "html_content",
                            chosenTemplate.html_content,
                            {
                              shouldDirty: true,
                            },
                          );
                          form.setValue(
                            "text_content",
                            chosenTemplate.text_content,
                            {
                              shouldDirty: true,
                            },
                          );
                        }}
                      >
                        Use saved template content
                      </MuiButton>
                    )}
                  <Field
                    name="text_content"
                    label="Plain text message"
                    multiline
                  />
                  <Typography variant="caption">
                    Variables:{" "}
                    {"{{first_name}}, {{last_name}}, {{company}}, {{position}}"}
                  </Typography>
                  <details className="plain-text-details">
                    <summary>Attachments</summary>
                    {draft ? (
                      <CampaignAttachments campaignId={draft} />
                    ) : (
                      <MuiButton
                        type="button"
                        variant="outlined"
                        loading={busy}
                        onClick={() => void saveDraft()}
                      >
                        Save draft to attach files
                      </MuiButton>
                    )}
                  </details>
                </div>
              )}
              {step === 1 && (
                <>
                  {lists.data?.length ? (
                    <div className="grid">
                      {lists.data.map((l) => (
                        <Box
                          key={l.id}
                          sx={{
                            border: "1px solid",
                            borderColor: selected.includes(l.id)
                              ? "primary.main"
                              : "divider",
                            borderRadius: 2,
                            p: 1,
                          }}
                        >
                          <FormControlLabel
                            control={
                              <Checkbox
                                checked={selected.includes(l.id)}
                                onChange={(_, checked) => {
                                  setSelected((old) =>
                                    checked
                                      ? [...old, l.id]
                                      : old.filter((v) => v !== l.id),
                                  );
                                  setAudienceDirty(true);
                                  setReport(undefined);
                                }}
                              />
                            }
                            label={
                              <>
                                <strong>{l.name}</strong>
                                <Typography
                                  variant="body2"
                                  color="text.secondary"
                                >
                                  {l.contacts.length} contacts ·{" "}
                                  {l.description || "Contact list"}
                                </Typography>
                              </>
                            }
                          />
                        </Box>
                      ))}
                    </div>
                  ) : (
                    <Empty
                      title="Create a contact list first"
                      description="Campaigns need an audience. Add contacts to a list, then return to this draft."
                      action={
                        <MuiButton component={Link} to="/contact-lists">
                          Contact lists
                        </MuiButton>
                      }
                    />
                  )}
                  <TextField
                    label="Exclude email addresses (optional)"
                    helperText="Enter one address per line or separate addresses with commas. Exclusions apply to this campaign."
                    multiline
                    minRows={2}
                    value={exclusions}
                    onChange={(event) => {
                      setExclusions(event.target.value);
                      setAudienceDirty(true);
                      setReport(undefined);
                    }}
                    fullWidth
                    sx={{ mt: 2 }}
                  />
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 2 }}
                  >
                    The system will prepare the audience and exclude inactive,
                    invalid, and suppressed addresses when you continue.
                  </Typography>
                </>
              )}
              {step === 2 && (
                <div className="grid">
                  <div>
                    <Detail name="Campaign">{values.name}</Detail>
                    <Detail name="Subject">
                      {values.subject || chosenTemplate?.subject}
                    </Detail>
                    <Detail name="From name">
                      {values.from_name ||
                        sender.data?.from_name ||
                        "Configured provider default"}
                    </Detail>
                    <Detail name="Eligible recipients">
                      {report?.eligible ?? "Not prepared"}
                    </Detail>
                  </div>
                  <details className="plain-text-details">
                    <summary>Sender settings</summary>
                    <div className="grid">
                      <Field
                        name="from_name"
                        label="From name"
                        hint={
                          sender.data?.from_name
                            ? "Workspace default: " + sender.data.from_name
                            : "Leave blank to use the configured sender name."
                        }
                      />
                      <Field
                        name="from_email"
                        label="From email"
                        type="email"
                        hint="Use an address on your verified domain, or leave blank for the configured default."
                      />
                      <Field
                        name="reply_to"
                        label="Reply-To"
                        type="email"
                        hint="Replies will be sent to this address. Leave blank for the configured default."
                      />
                      {sender.data?.signature && (
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={includeSignature}
                              onChange={(_, checked) => {
                                setIncludeSignature(checked);
                                setAudienceDirty(true);
                              }}
                            />
                          }
                          label="Include workspace signature"
                        />
                      )}
                    </div>
                  </details>
                  <details className="plain-text-details">
                    <summary>Send a test</summary>
                    <div className="grid">
                      <Typography color="text.secondary">
                        Check your message at an address you control. Test sends
                        do not change campaign statistics.
                      </Typography>
                      <TextField
                        label="Test email address"
                        type="email"
                        value={testEmail}
                        onChange={(e) => {
                          setTestEmail(e.target.value);
                          setTested(false);
                        }}
                      />
                      <MuiButton
                        variant="outlined"
                        loading={busy}
                        onClick={async () => {
                          if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(testEmail)) {
                            setError({
                              message: "Enter a valid test email address.",
                              fieldErrors: {},
                            });
                            return;
                          }
                          setBusy(true);
                          setError(undefined);
                          try {
                            const campaign = await save();
                            await campaignsApi.test(campaign.id, testEmail);
                            setTested(true);
                            notice("Test email sent");
                          } catch (e) {
                            setError(normalizeError(e));
                          } finally {
                            setBusy(false);
                          }
                        }}
                      >
                        Send test email
                      </MuiButton>
                      {tested && (
                        <Alert severity="success">
                          Test email accepted for delivery.
                        </Alert>
                      )}
                    </div>
                  </details>
                  <details className="plain-text-details">
                    <summary>Preview message and audience details</summary>
                    <EmailPreview html={html} text={text} />
                    {includeSignature && sender.data?.signature && (
                      <Typography
                        variant="body2"
                        sx={{ whiteSpace: "pre-wrap", mt: 2 }}
                      >
                        {sender.data.signature}
                      </Typography>
                    )}
                    {draft && (
                      <CampaignAttachments campaignId={draft} readOnly />
                    )}
                    {report && <Summary data={{ ...report }} />}
                  </details>
                  <>
                    <RadioGroup
                      value={mode}
                      onChange={(e) => setMode(e.target.value)}
                    >
                      <FormControlLabel
                        value="now"
                        control={<Radio />}
                        label="Send immediately after review"
                      />
                      <FormControlLabel
                        value="later"
                        control={<Radio />}
                        label="Schedule for later"
                      />
                    </RadioGroup>
                    {mode === "later" && (
                      <TextField
                        type="datetime-local"
                        label="Send date and time"
                        slotProps={{ inputLabel: { shrink: true } }}
                        value={when}
                        onChange={(e) => setWhen(e.target.value)}
                        sx={{ mt: 2 }}
                      />
                    )}
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mt: 2 }}
                    >
                      Timezone{" "}
                      {Intl.DateTimeFormat().resolvedOptions().timeZone}.
                    </Typography>
                  </>
                </div>
              )}
              <Box
                sx={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 2,
                  mt: 4,
                  pt: 3,
                  borderTop: "1px solid",
                  borderColor: "divider",
                }}
              >
                {step === 0 ? (
                  <MuiButton
                    type="button"
                    variant="outlined"
                    disabled={busy}
                    onClick={() => void saveDraft()}
                  >
                    Save draft
                  </MuiButton>
                ) : (
                  <MuiButton
                    type="button"
                    variant="outlined"
                    disabled={busy}
                    onClick={() => {
                      setStep((s) => s - 1);
                      setError(undefined);
                    }}
                  >
                    Back
                  </MuiButton>
                )}
                {step < steps.length - 1 ? (
                  <MuiButton type="submit" loading={busy}>
                    Save & continue
                  </MuiButton>
                ) : (
                  <MuiButton loading={busy} onClick={() => void reviewSend()}>
                    {mode === "later" ? "Schedule campaign" : "Send campaign"}
                  </MuiButton>
                )}
              </Box>
            </form>
          </section>
        )}
        <ConfirmDialog
          open={confirmation}
          title={mode === "later" ? "Schedule campaign?" : "Send campaign?"}
          description={`You’re about to ${mode === "later" ? "schedule" : "send"} “${values.name}” for ${report?.eligible || 0} eligible recipients${mode === "later" ? ` at ${scheduledLabel}` : ""}. Eligibility is rechecked at delivery. Emails cannot be recalled once accepted for delivery.`}
          action={mode === "later" ? "Schedule campaign" : "Send campaign"}
          danger={false}
          busy={busy}
          onClose={() => setConfirmation(false)}
          onConfirm={async () => {
            if (!draft) return;
            setBusy(true);
            setError(undefined);
            try {
              if (mode === "later")
                await campaignsApi.schedule(
                  Number(draft),
                  new Date(when).toISOString(),
                );
              else await campaignsApi.send(Number(draft));
              form.reset(form.getValues());
              setAudienceDirty(false);
              notice(
                mode === "later" ? "Campaign scheduled" : "Campaign queued",
              );
              void navigate(`/campaigns/${draft}`);
            } catch (e) {
              setError(normalizeError(e));
              setConfirmation(false);
              saved.reload();
            } finally {
              setBusy(false);
            }
          }}
        />
      </FormProvider>
    </>
  );
}
