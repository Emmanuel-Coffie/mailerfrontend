import { useEffect, useState, type FormEvent } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  useMediaQuery,
} from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import { useMe } from "../auth";
import {
  KINDS,
  REGIONS,
  fieldApi,
  formatDay,
  normalizeError,
  type Organization,
  type OrganizationInput,
} from "../api";
import { Empty, LoadError, RowsSkeleton, Screen, useLoad } from "../ui";
import { VisitList } from "./Visits";
import { useNotice } from "../../components/ui";

const EMPTY: OrganizationInput = {
  name: "",
  kind: "company",
  sector: "",
  region: "Greater Accra",
  town: "",
  address: "",
  contact_name: "",
  contact_role: "",
  contact_phone: "",
  contact_email: "",
};

export function OrganizationDialog({
  initialName = "",
  existing,
  onClose,
  onSaved,
}: {
  initialName?: string;
  existing?: Organization;
  onClose: () => void;
  onSaved: (org: Organization) => void;
}) {
  const fullScreen = useMediaQuery("(max-width: 600px)");
  const [values, setValues] = useState<OrganizationInput>(
    existing ? { ...EMPTY, ...existing } : { ...EMPTY, name: initialName },
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set =
    (key: keyof OrganizationInput) => (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [key]: e.target.value }));
  const field = (key: keyof OrganizationInput) => ({
    value: values[key],
    onChange: set(key),
    error: Boolean(errors[key]),
    helperText: errors[key],
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    const missing: Record<string, string> = {};
    if (!values.name.trim()) missing.name = "Enter the name.";
    if (!values.town.trim()) missing.town = "Enter the town.";
    if (Object.keys(missing).length) return setErrors(missing);
    setBusy(true);
    setError("");
    try {
      const saved = existing
        ? await fieldApi.updateOrganization(existing.id, values)
        : await fieldApi.createOrganization(values);
      onSaved(saved);
    } catch (err) {
      const problem = normalizeError(err);
      setErrors(problem.fieldErrors);
      if (!Object.keys(problem.fieldErrors).length) setError(problem.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onClose={onClose} fullScreen={fullScreen} fullWidth>
      <form onSubmit={submit} noValidate>
        <DialogTitle>{existing ? "Edit place" : "Add a place"}</DialogTitle>
        <DialogContent>
          <div className="fv-form" style={{ paddingTop: 6 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Name" required autoFocus {...field("name")} />
            <TextField select label="Type" {...field("kind")}>
              {Object.entries(KINDS).map(([key, label]) => (
                <MenuItem key={key} value={key}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Sector"
              placeholder="For example, logistics"
              {...field("sector")}
            />
            <TextField select label="Region" {...field("region")}>
              {REGIONS.map((region) => (
                <MenuItem key={region} value={region}>
                  {region}
                </MenuItem>
              ))}
            </TextField>
            <TextField label="Town" required {...field("town")} />
            <TextField label="Address or landmark" {...field("address")} />
            <TextField label="Main contact" {...field("contact_name")} />
            <TextField label="Their role" {...field("contact_role")} />
            <TextField
              label="Contact phone"
              type="tel"
              {...field("contact_phone")}
            />
            <TextField
              label="Contact email"
              type="email"
              {...field("contact_email")}
            />
          </div>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button variant="text" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {busy ? "Saving…" : existing ? "Save place" : "Add place"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

export function Places() {
  const notify = useNotice();
  const [search, setSearch] = useState("");
  const [term, setTerm] = useState("");
  const [region, setRegion] = useState("");
  const [adding, setAdding] = useState(false);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Organization[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [state, setState] = useState({ loading: true, error: "" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setTerm(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);
  useEffect(() => setPage(1), [term, region]);
  useEffect(() => {
    let live = true;
    setState({ loading: true, error: "" });
    fieldApi
      .organizations({
        search: term || undefined,
        region: region || undefined,
        page,
        ordering: "-last_visit_at",
      })
      .then(
        (result) => {
          if (!live) return;
          setRows((current) =>
            page === 1 ? result.results : [...current, ...result.results],
          );
          setNext(result.next);
          setState({ loading: false, error: "" });
        },
        (err) =>
          live &&
          setState({ loading: false, error: normalizeError(err).message }),
      );
    return () => {
      live = false;
    };
  }, [term, region, page, attempt]);

  return (
    <Screen
      title="Places"
      action={
        <Button startIcon={<AddOutlined />} onClick={() => setAdding(true)}>
          Add
        </Button>
      }
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr auto",
          gap: 8,
          marginBottom: 12,
        }}
      >
        <TextField
          type="search"
          placeholder="Search name, town or contact"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          slotProps={{ htmlInput: { "aria-label": "Search places" } }}
        />
        <TextField
          select
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          sx={{ minWidth: 130 }}
          slotProps={{
            select: { displayEmpty: true },
            htmlInput: { "aria-label": "Region" },
          }}
        >
          <MenuItem value="">All regions</MenuItem>
          {REGIONS.map((r) => (
            <MenuItem key={r} value={r}>
              {r}
            </MenuItem>
          ))}
        </TextField>
      </div>
      <div className="fv-panel">
        {rows.map((org) => (
          <RouterLink
            key={org.id}
            to={`/field/places/${org.id}`}
            className="fv-row"
          >
            <div className="fv-row-top">
              <span className="fv-row-title">{org.name}</span>
              <span className="fv-row-side">
                {org.visit_count} {org.visit_count === 1 ? "visit" : "visits"}
              </span>
            </div>
            <div className="fv-row-meta">
              {org.town}, {org.region}
              {org.last_visit_at
                ? `. Last visit ${formatDay(org.last_visit_at)}`
                : ". Not visited yet"}
            </div>
          </RouterLink>
        ))}
        {state.loading && <RowsSkeleton rows={rows.length ? 1 : 5} />}
        {state.error && (
          <LoadError
            message={state.error}
            retry={() => setAttempt((n) => n + 1)}
          />
        )}
        {!state.loading && !state.error && rows.length === 0 && (
          <Empty title={term || region ? "No places match" : "No places yet"}>
            Add the companies and institutions your team visits.
          </Empty>
        )}
        {next && !state.loading && (
          <Button
            variant="text"
            fullWidth
            onClick={() => setPage((p) => p + 1)}
            sx={{ my: 1 }}
          >
            Show more
          </Button>
        )}
      </div>
      {adding && (
        <OrganizationDialog
          initialName={search.trim()}
          onClose={() => setAdding(false)}
          onSaved={(org) => {
            setAdding(false);
            setRows((current) => [org, ...current]);
            notify(`${org.name} added`);
          }}
        />
      )}
    </Screen>
  );
}

export function PlaceDetail() {
  const { id = "" } = useParams();
  const me = useMe();
  const notify = useNotice();
  const {
    data: org,
    error,
    retry,
    setData,
  } = useLoad(() => fieldApi.organization(id), [id]);
  const [editing, setEditing] = useState(false);

  if (error)
    return (
      <Screen title="Place" back="/field/places">
        <LoadError message={error} retry={retry} />
      </Screen>
    );
  if (!org)
    return (
      <Screen title="Place" back="/field/places">
        <RowsSkeleton />
      </Screen>
    );

  const contact = [org.contact_name, org.contact_role]
    .filter(Boolean)
    .join(", ");
  return (
    <Screen
      title={org.name}
      back="/field/places"
      action={
        me.is_manager ? (
          <Button variant="outlined" onClick={() => setEditing(true)}>
            Edit
          </Button>
        ) : undefined
      }
    >
      <div className="fv-panel" style={{ padding: 16 }}>
        <dl className="fv-facts">
          <div>
            <dt>Type</dt>
            <dd>{KINDS[org.kind]}</dd>
          </div>
          <div>
            <dt>Where</dt>
            <dd>
              {org.town}
              <div className="fv-row-meta">{org.region}</div>
            </dd>
          </div>
          {org.sector && (
            <div>
              <dt>Sector</dt>
              <dd>{org.sector}</dd>
            </div>
          )}
          <div>
            <dt>Visits</dt>
            <dd>
              {org.visit_count}
              {org.last_visit_at && (
                <div className="fv-row-meta">
                  Last {formatDay(org.last_visit_at)}
                </div>
              )}
            </dd>
          </div>
          {org.address && (
            <div className="wide">
              <dt>Address</dt>
              <dd>{org.address}</dd>
            </div>
          )}
          {(contact || org.contact_phone || org.contact_email) && (
            <div className="wide">
              <dt>Contact</dt>
              <dd>
                {contact}
                <div className="fv-chips" style={{ marginTop: 6 }}>
                  {org.contact_phone && (
                    <Button
                      size="small"
                      variant="outlined"
                      href={`tel:${org.contact_phone.replace(/\s/g, "")}`}
                    >
                      Call {org.contact_phone}
                    </Button>
                  )}
                  {org.contact_email && (
                    <Button
                      size="small"
                      variant="outlined"
                      href={`mailto:${org.contact_email}`}
                    >
                      Email
                    </Button>
                  )}
                </div>
              </dd>
            </div>
          )}
        </dl>
      </div>
      <div style={{ marginTop: 14 }}>
        <Button
          component={RouterLink}
          to={`/field/log?organization=${org.id}`}
          fullWidth
          size="large"
          startIcon={<AddOutlined />}
        >
          Log a visit here
        </Button>
      </div>
      <section className="fv-section">
        <h2>Visits</h2>
        <VisitList
          params={{ organization: org.id }}
          showOrg={false}
          empty={<Empty title="No visits you can see yet" />}
        />
      </section>
      {editing && (
        <OrganizationDialog
          existing={org}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setEditing(false);
            setData(saved);
            notify("Place updated");
          }}
        />
      )}
    </Screen>
  );
}
