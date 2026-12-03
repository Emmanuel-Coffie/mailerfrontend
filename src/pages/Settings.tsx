import { Typography } from "@mui/material";
import { settingsApi } from "../api/settings";
import { EditorForm } from "../components/forms";
import { useResource } from "../hooks";
import {
  Detail,
  ErrorNotice,
  Loading,
  PageHeading,
  StatusChip,
  useNotice,
} from "../components/ui";
export function Settings() {
  const state = useResource(settingsApi.get, "settings");
  const sender = useResource(settingsApi.sender, "sender");
  const notice = useNotice();
  return (
    <>
      <PageHeading
        title="Settings"
        description="Set how emails from this workspace are signed."
      />
      <ErrorNotice error={sender.error} retry={sender.reload} />
      {sender.loading ? (
        <Loading />
      ) : (
        sender.data && (
          <section
            className="panel"
            style={{ maxWidth: 760, marginBottom: 24 }}
          >
            <Typography variant="h2" sx={{ mb: 2 }}>
              Sender identity
            </Typography>
            <EditorForm
              initial={{
                from_name: sender.data.from_name,
                signature: sender.data.signature,
              }}
              fields={[
                {
                  name: "from_name",
                  label: "Default sender name",
                  maxLength: 255,
                  hint: "Recipients see this name beside the sending address.",
                },
                {
                  name: "signature",
                  label: "Email signature",
                  multiline: true,
                  maxLength: 2000,
                  hint: "Add your name, role, company, and contact details. Your signature appears on new sends unless you turn it off for a campaign.",
                },
              ]}
              onSave={async (values) => {
                await settingsApi.saveSender({
                  from_name: values.from_name,
                  signature: values.signature,
                });
                notice("Sender settings saved");
              }}
              onDone={sender.reload}
              submitLabel="Save sender settings"
            />
          </section>
        )
      )}
      <ErrorNotice
        error={state.error?.statusCode === 403 ? undefined : state.error}
        retry={state.reload}
      />
      {!state.data ? (
        state.loading ? (
          <Loading />
        ) : null
      ) : (
        <section className="panel" style={{ maxWidth: 760 }}>
          <Typography variant="h2" sx={{ mb: 2 }}>
            Email provider
          </Typography>
          <Detail name="Provider">{state.data.provider}</Detail>
          {(
            [
              ["API connection", "api_configured"],
              ["From email", "from_email_configured"],
              ["Reply-To", "reply_to_configured"],
              ["Webhook signing", "webhook_secret_configured"],
            ] as const
          ).map(([name, key]) => (
            <Detail key={key} name={name}>
              <StatusChip
                status={state.data![key] ? "configured" : "not_configured"}
              />
            </Detail>
          ))}
        </section>
      )}
    </>
  );
}
