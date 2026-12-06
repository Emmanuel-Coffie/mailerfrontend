import { describe, expect, it } from "vitest";
import {
  designFromDraft,
  designIssues,
  designText,
  newBlock,
  readDesign,
  renderEmail,
  safeUrl,
  starterDesign,
} from "./design";
describe("visual email persistence and safety", () => {
  it("round-trips visual blocks through the existing HTML field, including Unicode and personalization", () => {
    const design = starterDesign("outreach");
    design.blocks[1].text = "Hello {{first_name}} — café 🌿";
    const html = renderEmail(design);
    expect(readDesign(html)).toEqual(design);
    expect(html).toContain("{{first_name}}");
    expect(html).toContain('role="presentation"');
    expect(designText(design)).toContain("café 🌿");
  });
  it("preserves legacy and externally edited HTML by refusing visual conversion", () => {
    expect(readDesign("<p>Existing content</p>")).toBeNull();
    const html = renderEmail(starterDesign("newsletter"));
    expect(
      readDesign(html.replace("Good things,", "External edit,")),
    ).toBeNull();
    expect(readDesign("<!--greenhaul-design-v1:broken-->")).toBeNull();
  });
  it("escapes text, attributes and disallows script, data and relative URLs", () => {
    const d = starterDesign("outreach");
    d.blocks = [
      { ...newBlock("heading"), text: "<img src=x onerror=alert(1)>" },
      { ...newBlock("button"), url: "javascript:alert(1)" },
      {
        ...newBlock("image"),
        text: '" onerror="bad',
        url: "data:image/svg+xml,attack",
      },
    ];
    const html = renderEmail(d, false);
    expect(html).not.toContain("<img");
    expect(html).not.toContain("javascript:");
    expect(html).toContain("&lt;img");
    expect(safeUrl("//evil.test")).toBe("");
    expect(safeUrl("https://example.com/picture.jpg", true)).toBe(
      "https://example.com/picture.jpg",
    );
    expect(safeUrl("mailto:hello@example.com")).toBe(
      "mailto:hello@example.com",
    );
  });
  it("creates readable plain text and warns about unfinished links", () => {
    const d = starterDesign("outreach");
    expect(designIssues(d)).toHaveLength(1);
    const button = d.blocks.find((b) => b.kind === "button")!;
    button.url = "https://example.com/contact";
    expect(designIssues(d)).toHaveLength(0);
    expect(designText(d)).toContain("https://example.com/contact");
    expect(designText(d)).not.toContain("<table");
  });
  it("rejects unsupported metadata instead of losing message content", () => {
    const design = starterDesign("welcome");
    const html = renderEmail({
      ...design,
      version: 2,
    } as unknown as typeof design);
    expect(readDesign(html)).toBeNull();
  });
});

it("keeps typography editable and embeds inbox fallbacks", () => {
  const styles = [
    ["editorial-update", "Palatino Linotype", "Palatino,Georgia,serif"],
    ["executive-brief", "Trebuchet MS", "Arial,sans-serif"],
    ["client-letter", "Times New Roman", "Times,serif"],
  ] as const;
  for (const [id, heading, fallback] of styles) {
    const design = starterDesign(id);
    const html = renderEmail(design);
    expect(readDesign(html)).toEqual(design);
    expect(design.headingFont).toBe(heading);
    expect(html).toContain(fallback);
    expect(html).toContain("{{unsubscribe_url}}");
  }
});

describe("drafts from Claude", () => {
  const content = [
    { kind: "heading" as const, text: "Less waste", secondary: "", url: "" },
    {
      kind: "text" as const,
      text: "Hi {{first_name}},\n\n<b>Plain</b> text",
      secondary: "",
      url: "",
    },
    { kind: "button" as const, text: "Book a call", secondary: "", url: "" },
  ];

  it("keeps the current logo, look and footer and replaces the body", () => {
    const current = starterDesign("editorial-update");
    const design = designFromDraft(content, current);
    expect(design.background).toBe(current.background);
    expect(design.blocks[0]).toEqual(current.blocks[0]);
    expect(design.blocks.at(-1)).toEqual(current.blocks.at(-1));
    expect(design.blocks.map((b) => b.kind)).toEqual([
      "image",
      "heading",
      "text",
      "button",
      "footer",
    ]);
    const heading = current.blocks.find((b) => b.kind === "heading")!;
    expect(design.blocks[1].color).toBe(heading.color);
  });

  it("starts from the outreach look when there is no design and stays safe to render", () => {
    const design = designFromDraft(content, null);
    expect(design.blocks.some((b) => b.kind === "footer")).toBe(true);
    const html = renderEmail(design);
    expect(html).not.toContain("<b>Plain</b>");
    expect(readDesign(html)?.blocks.length).toBe(design.blocks.length);
    expect(designIssues(design).length).toBeGreaterThan(0);
  });
});
