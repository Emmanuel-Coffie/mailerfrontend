/** Visual designs travel inside the existing HTML field; no additional API fields. */
export type BlockKind =
  | "heading"
  | "text"
  | "button"
  | "image"
  | "divider"
  | "columns"
  | "spacer"
  | "footer";
export interface EmailBlock {
  id: string;
  kind: BlockKind;
  text: string;
  secondary?: string;
  url?: string;
  width?: number;
  website?: string;
  color: string;
  background: string;
  align: "left" | "center" | "right";
}
export interface EmailDesign {
  version: 1;
  background: string;
  surface: string;
  accent: string;
  font: "Arial" | "Georgia" | "Verdana";
  blocks: EmailBlock[];
}
export const blockLabels: Record<BlockKind, string> = {
  heading: "Heading",
  text: "Text",
  button: "Button",
  image: "Image",
  divider: "Divider",
  columns: "Two columns",
  spacer: "Space",
  footer: "Footer",
};
export function newBlock(kind: BlockKind): EmailBlock {
  return {
    id: crypto.randomUUID(),
    kind,
    align: "left",
    color: kind === "button" ? "#ffffff" : "#203d3c",
    background: "#ffffff",
    text: {
      heading: "A little news. A big possibility.",
      text: "Hi {{first_name}},\n\nShare something worth opening. Add your message here.",
      button: "Explore more",
      image: "Describe your image",
      divider: "",
      columns: "Made for your next chapter.\nTell your audience what matters.",
      spacer: "",
      footer: "GreenHaul Solutions\nThank you for being part of our community.",
    }[kind],
    ...(kind === "button" || kind === "image" ? { url: "" } : {}),
    ...(kind === "footer"
      ? { url: "{{unsubscribe_url}}", website: "https://greenhaulsolution.com" }
      : {}),
    ...(kind === "columns"
      ? { secondary: "A fresh perspective.\nMake room for something new." }
      : {}),
  };
}
export function emptyDesign(): EmailDesign {
  return {
    version: 1,
    background: "#edf2f3",
    surface: "#ffffff",
    accent: "#245c58",
    font: "Arial",
    blocks: [],
  };
}
export const starterInfo = [
  {
    id: "outreach",
    name: "A thoughtful introduction",
    description: "A personal, polished opening to a new relationship.",
    tone: "#dae7ed",
    label: "Business outreach",
  },
  {
    id: "update",
    name: "From our side of the desk",
    description: "Keep clients and partners in the loop.",
    tone: "#e4e9df",
    label: "Company update",
  },
  {
    id: "newsletter",
    name: "The monthly edit",
    description: "Stories, updates, and a reason to stay connected.",
    tone: "#dbe9e5",
    label: "Newsletter",
  },
  {
    id: "launch",
    name: "Something worth sharing",
    description: "A bold introduction with one clear next step.",
    tone: "#e6e4f2",
    label: "Announcement",
  },
  {
    id: "invitation",
    name: "You’re on the list",
    description: "An elegant invitation for your next gathering.",
    tone: "#f1e7d9",
    label: "Invitation",
  },
  {
    id: "welcome",
    name: "A warmer welcome",
    description: "Start the conversation on a personal note.",
    tone: "#dbe7ee",
    label: "Welcome",
  },
  {
    id: "proposal",
    name: "Project proposal",
    description: "Outline the scope, expected outcome, and next decision.",
    tone: "#e3e8dc",
    label: "Proposal",
  },
  {
    id: "follow-up",
    name: "A clear follow-up",
    description: "Recap the conversation and make the next step easy.",
    tone: "#dfe8ec",
    label: "Follow-up",
  },
  {
    id: "service-brief",
    name: "Service overview",
    description: "Explain the service, who it helps, and how to get started.",
    tone: "#efeadf",
    label: "Service overview",
  },
] as const;
export function brandLogoUrl(): string {
  const configured = import.meta.env.VITE_BRAND_LOGO_URL;
  if (configured && safeUrl(configured, true)) return configured;
  if (typeof window !== "undefined" && window.location.protocol === "https:")
    return new URL("/brand-logo.jpg", window.location.origin).href;
  return "https://raw.githubusercontent.com/Emmanuel-Coffie/mailerfrontend/85ed9b727ca5a82e924a32459394b8ea30234d40/public/brand-logo.jpg";
}
export function starterDesign(id: string): EmailDesign {
  const d = emptyDesign();
  const add = (kind: BlockKind, patch: Partial<EmailBlock> = {}) => ({
    ...newBlock(kind),
    ...patch,
  });
  const themes: Record<
    string,
    { accent: string; bg: string; heading: string; body: string; cta: string }
  > = {
    outreach: {
      accent: "#305d79",
      bg: "#dae7ed",
      heading: "A good conversation\nstarts with hello.",
      body: "Hi {{first_name}},\n\nI wanted to introduce GreenHaul Solutions and learn more about the work you are doing at {{company}}.\n\nAdd a specific reason for reaching out and how you could help. Keep it brief, useful, and personal.",
      cta: "Let’s connect",
    },
    update: {
      accent: "#4c6245",
      bg: "#e4e9df",
      heading: "Moving forward.\nKeeping you close.",
      body: "Hi {{first_name}},\n\nHere is a quick update from our team. Share recent progress, important changes, and what is coming next for your clients and partners.",
      cta: "See the full update",
    },
    newsletter: {
      accent: "#245c58",
      bg: "#dbe9e5",
      heading: "Good things,\nworth sharing.",
      body: "Hi {{first_name}},\n\nA fresh collection of ideas, updates, and moments from GreenHaul Solutions. Here is what we have been working on.",
      cta: "Read the latest",
    },
    launch: {
      accent: "#504478",
      bg: "#e6e4f2",
      heading: "Meet your\nnext possibility.",
      body: "Hi {{first_name}},\n\nSomething new is here. Introduce your latest service, product, or idea with a message that puts your audience first.",
      cta: "Discover what’s new",
    },
    invitation: {
      accent: "#755332",
      bg: "#f1e7d9",
      heading: "Good company.\nGreat conversations.",
      body: "Hi {{first_name}},\n\nWe would love to see you. Add your event date, location, and the details your guests need to plan their visit.",
      cta: "View event details",
    },
    welcome: {
      accent: "#305d79",
      bg: "#dbe7ee",
      heading: "This is the start\nof something good.",
      body: "Hi {{first_name}},\n\nWelcome to GreenHaul Solutions. We are glad you are here. Let us help you take the first step.",
      cta: "Get started",
    },
  };
  if (id === "proposal" || id === "follow-up" || id === "service-brief") {
    const logo = add("image", {
      text: "GreenHaul Solutions",
      url: brandLogoUrl(),
      width: 48,
    });
    const footer = add("footer");
    if (id === "proposal") {
      d.accent = "#254c41";
      d.background = "#e3e8dc";
      d.font = "Georgia";
      d.blocks = [
        logo,
        add("heading", {
          text: "Project proposal\nfor {{company}}",
          background: "#254c41",
          color: "#ffffff",
        }),
        add("text", {
          text: "Hi {{first_name}},\n\nThank you for sharing what your team is working toward. Here is a proposed scope for our work together.",
        }),
        add("columns", {
          text: "Scope\nSummarize the work and what it includes.",
          secondary:
            "Outcome\nDescribe what your team should be able to do when the work is complete.",
          background: "#edf1e8",
        }),
        add("text", {
          text: "Next step\nPlease reply with any questions or changes you’d like us to make.",
        }),
        add("divider"),
        footer,
      ];
    } else if (id === "follow-up") {
      d.accent = "#284e65";
      d.background = "#dfe8ec";
      d.blocks = [
        logo,
        add("heading", {
          text: "Following up on our conversation",
          color: d.accent,
        }),
        add("text", {
          text: "Hi {{first_name}},\n\nThank you for making time to speak with us. It was helpful to hear what matters most to your team at {{company}}.",
        }),
        add("text", {
          text: "What we agreed\nSummarize the agreed action, who owns it, and when it’s due.",
          background: "#edf2f5",
        }),
        add("text", {
          text: "Please reply if we missed anything. We’re happy to adjust the next steps.",
        }),
        add("divider"),
        footer,
      ];
    } else {
      d.accent = "#59482c";
      d.background = "#efeadf";
      d.blocks = [
        logo,
        add("heading", {
          text: "A closer look at our services",
          background: "#f6f1e6",
          color: d.accent,
        }),
        add("text", {
          text: "Hi {{first_name}},\n\nHere’s a quick overview of what our team can support and where to start.",
        }),
        add("divider"),
        add("columns", {
          text: "What we handle\nDescribe the service and when it’s a good fit.",
          secondary:
            "What to expect\nExplain the first step and what the team will need from the client.",
          background: "#f6f1e6",
        }),
        add("text", {
          text: "Reply with a little about what your team needs, and we’ll suggest a starting point.",
        }),
        add("divider"),
        footer,
      ];
    }
    return d;
  }
  const t = themes[id] || themes.newsletter;
  d.accent = t.accent;
  d.background = t.bg;
  d.blocks = [
    ...(brandLogoUrl()
      ? [
          add("image", {
            text: "GreenHaul Solutions",
            url: brandLogoUrl(),
            width: 48,
          }),
        ]
      : []),
    add("text", {
      text: "GREENHAUL SOLUTIONS",
      color: t.accent,
      background: t.bg,
    }),
    add("heading", { text: t.heading, color: t.accent, background: t.bg }),
    add("text", { text: t.body }),
    ...(id === "newsletter" ? [add("columns")] : []),
    add("button", { text: t.cta }),
    add("divider"),
    add("footer"),
  ];
  if (id === "outreach") {
    d.blocks = d.blocks.filter((b) => b.kind !== "heading");
    d.blocks.splice(
      d.blocks.length - 2,
      0,
      add("text", {
        text: "Warm regards,\nThe GreenHaul Solutions team",
        color: t.accent,
      }),
    );
  }
  if (id === "update")
    d.blocks.splice(
      d.blocks.length - 3,
      0,
      add("columns", {
        text: "WHAT’S CHANGING\nA clear look at the improvements that matter to your team.",
        secondary:
          "WHAT’S NEXT\nOur next steps, and how we can keep supporting you.",
        background: t.bg,
      }),
    );
  if (id === "welcome")
    d.blocks.splice(
      d.blocks.length - 3,
      0,
      add("text", {
        text: "YOUR FIRST STEPS\n\nTell us what matters to your business.\nExplore the services that fit your needs.\nReply whenever you need a hand.",
        background: t.bg,
      }),
    );
  if (id === "invitation")
    d.blocks.splice(
      d.blocks.length - 3,
      0,
      add("text", {
        text: "THE DETAILS\nDate · Add your event date\nTime · Add your local time and timezone\nVenue · Add the address or meeting link",
        color: t.accent,
      }),
    );
  if (id === "launch") {
    d.blocks = d.blocks.map((b, index) =>
      b.kind === "heading" ||
      (b.kind === "text" && b.text === "GREENHAUL SOLUTIONS")
        ? { ...b, background: t.accent, color: "#ffffff" }
        : b,
    );
  }
  if (id === "invitation") {
    d.font = "Georgia";
    d.blocks = d.blocks.map((b) => ({
      ...b,
      align: "center",
      background: "#fffdf8",
    }));
  }
  return d;
}
export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
export const safeColor = (value: string, fallback = "#ffffff") =>
  /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
export function safeUrl(value = "", image = false): string {
  try {
    const url = new URL(value);
    return (image
      ? ["https:"]
      : ["https:", "http:", "mailto:", "tel:"]
    ).includes(url.protocol)
      ? value
      : "";
  } catch {
    return "";
  }
}
const lines = (value: string) => escapeHtml(value).replace(/\n/g, "<br>");
export function blockHtml(block: EmailBlock, design: EmailDesign): string {
  const align = ["left", "center", "right"].includes(block.align)
    ? block.align
    : "left";
  const style = `padding:20px 32px;text-align:${align};color:${safeColor(block.color, "#203d3c")};background-color:${safeColor(block.background)};font-family:${design.font},sans-serif;word-break:break-word;`;
  let content = "";
  switch (block.kind) {
    case "heading":
      content = `<h1 class="email-heading" style="margin:0;font-size:36px;line-height:1.2;font-weight:700;">${lines(block.text)}</h1>`;
      break;
    case "text":
      content = `<p style="margin:0;font-size:16px;line-height:1.8;">${lines(block.text)}</p>`;
      break;
    case "footer":
      content = `<p style="margin:0;font-size:12px;line-height:1.8;">${lines(block.text)}</p>${safeUrl(block.website) ? `<p style="margin:12px 0;font:13px Arial"><a href="${escapeHtml(safeUrl(block.website))}" style="color:${safeColor(design.accent)}">Visit our website</a></p>` : ""}${block.url === "{{unsubscribe_url}}" ? '<p style="margin:12px 0 0;font:12px Arial"><a href="{{unsubscribe_url}}" style="color:#627175;text-decoration:underline">Unsubscribe from these emails</a></p>' : ""}`;
      break;
    case "button":
      content = `<table role="presentation" cellpadding="0" cellspacing="0" style="${align === "center" ? "margin:auto;" : align === "right" ? "margin-left:auto;" : ""}"><tr><td bgcolor="${safeColor(design.accent)}" style="border-radius:6px;padding:14px 24px;"><a href="${escapeHtml(safeUrl(block.url))}" style="color:${safeColor(block.color)};text-decoration:none;font-size:15px;font-weight:bold;display:inline-block;">${lines(block.text)}</a></td></tr></table>`;
      break;
    case "image":
      if (block.width && safeUrl(block.url, true)) {
        const width = Math.max(40, Math.min(536, block.width));
        content = `<img src="${escapeHtml(safeUrl(block.url, true))}" alt="${escapeHtml(block.text)}" width="${width}" style="display:block;width:${width}px;max-width:100%;height:auto;border:0;${align === "center" ? "margin:auto;" : ""}">`;
        break;
      }
      content = safeUrl(block.url, true)
        ? `<img src="${escapeHtml(safeUrl(block.url, true))}" alt="${escapeHtml(block.text)}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border:0;">`
        : "";
      break;
    case "divider":
      content = '<hr style="border:0;border-top:1px solid #dce4e5;margin:0;">';
      break;
    case "spacer":
      content = '<div style="height:24px;line-height:24px;">&#160;</div>';
      break;
    case "columns":
      content = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="email-column" width="50%" valign="top" style="padding-right:12px;font-size:15px;line-height:1.7;">${lines(block.text)}</td><td class="email-column" width="50%" valign="top" style="padding-left:12px;font-size:15px;line-height:1.7;">${lines(block.secondary || "")}</td></tr></table>`;
      break;
  }
  return `<tr><td class="email-cell" style="${style}">${content}</td></tr>`;
}
export function renderEmail(design: EmailDesign, metadata = true): string {
  const encoded = btoa(
    Array.from(new TextEncoder().encode(JSON.stringify(design)), (byte) =>
      String.fromCharCode(byte),
    ).join(""),
  );
  return `${metadata ? `<!--greenhaul-design-v1:${encoded}-->` : ""}<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>@media only screen and (max-width:480px){.email-cell{padding:18px 20px!important}.email-heading{font-size:28px!important}.email-column{display:block!important;width:100%!important;padding:0 0 16px!important}}</style></head><body style="margin:0;padding:24px 8px;background-color:${safeColor(design.background)};"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background-color:${safeColor(design.surface)};">${design.blocks.map((b) => blockHtml(b, design)).join("")}</table></td></tr></table></body></html>`;
}
export function designText(design: EmailDesign): string {
  return design.blocks
    .filter((b) => !["divider", "spacer"].includes(b.kind))
    .map((b) =>
      [
        b.text,
        b.secondary,
        b.kind === "footer" ? safeUrl(b.website) : "",
        b.kind === "footer" && b.url === "{{unsubscribe_url}}"
          ? "Unsubscribe: {{unsubscribe_url}}"
          : "",
        b.kind === "button" || b.kind === "image"
          ? safeUrl(b.url, b.kind === "image")
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n\n");
}
export function readDesign(html: string): EmailDesign | null {
  const encoded = html.match(
    /<!--greenhaul-design-v1:([A-Za-z0-9+/=]+)-->/,
  )?.[1];
  if (!encoded || encoded.length > 1_000_000) return null;
  try {
    const value: unknown = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0)),
      ),
    );
    if (!value || typeof value !== "object") return null;
    const d = value as EmailDesign;
    if (
      d.version !== 1 ||
      !Array.isArray(d.blocks) ||
      d.blocks.length > 100 ||
      !["Arial", "Georgia", "Verdana"].includes(d.font)
    )
      return null;
    if (
      ![d.background, d.surface, d.accent].every(
        (c) => typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c),
      )
    )
      return null;
    if (
      !d.blocks.every(
        (b) =>
          b &&
          typeof b.id === "string" &&
          Object.hasOwn(blockLabels, b.kind) &&
          typeof b.text === "string" &&
          typeof b.color === "string" &&
          typeof b.background === "string" &&
          ["left", "center", "right"].includes(b.align) &&
          (b.secondary === undefined || typeof b.secondary === "string") &&
          (b.url === undefined || typeof b.url === "string") &&
          (b.website === undefined || typeof b.website === "string") &&
          (b.width === undefined ||
            (typeof b.width === "number" &&
              Number.isFinite(b.width) &&
              b.width >= 40 &&
              b.width <= 536)),
      )
    )
      return null;
    if (new Set(d.blocks.map((b) => b.id)).size !== d.blocks.length)
      return null;
    // If HTML was changed externally, never let stale metadata overwrite those edits.
    return renderEmail(d) === html ? d : null;
  } catch {
    return null;
  }
}
export function designIssues(design: EmailDesign): string[] {
  return design.blocks.flatMap((b, i) =>
    b.kind === "button" && !safeUrl(b.url)
      ? [`Block ${i + 1}: add a valid button link.`]
      : b.kind === "image" && !safeUrl(b.url, true)
        ? [`Block ${i + 1}: add a public HTTPS image URL.`]
        : [],
  );
}
