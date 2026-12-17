import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The order function ships on its own and cannot import from src, so it keeps
 * its own copy of the phone helper. This test compares the two copies word for
 * word, and fails the moment they drift apart. The behaviour itself is covered
 * in phone.test.ts.
 */
function read(file: string): string {
  return readFileSync(resolve(process.cwd(), file), "utf8");
}

function extractFunction(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  if (start < 0) throw new Error(`${name} not found`);
  // Walk to the matching closing brace of the function body.
  const bodyStart = source.indexOf("{", start);
  let depth = 0;
  for (let i = bodyStart; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") {
      depth--;
      if (depth === 0) {
        return source
          .slice(start, i + 1)
          .replace(/\/\/[^\n]*/g, "")
          .replace(/\s+/g, " ")
          .trim();
      }
    }
  }
  throw new Error(`${name} is not closed`);
}

describe("the order function's copy of the phone helper", () => {
  const shared = read("src/lib/phone.ts");
  const edge = read("supabase/functions/place-order/index.ts");

  it("keeps toEgyptWhatsAppNumber identical in both copies", () => {
    expect(extractFunction(edge, "toEgyptWhatsAppNumber")).toBe(
      extractFunction(shared, "toEgyptWhatsAppNumber"),
    );
  });

  it("keeps customerWhatsAppLink identical in both copies", () => {
    expect(extractFunction(edge, "customerWhatsAppLink")).toBe(
      extractFunction(shared, "customerWhatsAppLink"),
    );
  });

  it("never builds a link from the old broken prefix", () => {
    expect(edge).not.toContain("wa.me/2${");
  });

  it("leaves the WhatsApp line out of the alert when the number is unusable", () => {
    // The line is only added when a link can be built, so an unusable number
    // produces no clickable customer link at all.
    expect(edge).toContain(
      'customerWhatsAppLink(order.phone) ? `واتساب العميل: ${customerWhatsAppLink(order.phone)}` : ""',
    );
  });
});
