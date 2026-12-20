/**
 * Product names arrive from the catalogue as one string: the Arabic part and the
 * Latin model name together, in whichever order the person adding the product
 * typed them.
 *
 * Rendered straight into a right-to-left paragraph, a name typed Latin-first
 * puts the model name ahead of the Arabic, and when a card clamps it to two
 * lines the clamp ends where the direction flips, so the ellipsis lands in the
 * middle of the second line instead of at the end of it.
 *
 * So the name is broken into runs of one script each, the Arabic part is put
 * first, and every Latin run is isolated with its own direction. The reader then
 * always starts on the Arabic and always ends on the ellipsis.
 */

const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN = /[A-Za-z]/;

/** Separators that carry no reading direction of their own. */
const SEPARATORS = /^[|\-–—·•/\\]+$/;

export type NameScript = "ar" | "latin" | "neutral";

export interface NameRun {
  text: string;
  script: NameScript;
}

const classify = (token: string): NameScript =>
  ARABIC.test(token) ? "ar" : LATIN.test(token) ? "latin" : "neutral";

/**
 * A hyphen inside a short model token ("3-1", "PZ-001") is a line-break
 * opportunity, and a two-line clamp will break the model name in half across
 * it. The non-breaking hyphen keeps the token in one piece.
 */
const keepTokenWhole = (token: string) =>
  /^(?=.*\d)[A-Za-z0-9]+(?:-[A-Za-z0-9]+)+$/.test(token) && token.length <= 14
    ? token.replace(/-/g, "\u2011")
    : token;

/** Break the name into runs of a single script, keeping separators attached. */
const runsOf = (raw: string): NameRun[] => {
  const tokens = (raw ?? "").trim().split(/\s+/).filter(Boolean);
  const runs: NameRun[] = [];

  for (const token of tokens) {
    const script = classify(token);
    const last = runs[runs.length - 1];

    if (!last) {
      runs.push({ text: keepTokenWhole(token), script });
      continue;
    }

    // A separator, or the same script as the run before it, stays in that run.
    // A separator that starts a run takes the script of whatever follows it.
    if (script === "neutral" || last.script === "neutral" || last.script === script) {
      last.text = `${last.text} ${keepTokenWhole(token)}`.trim();
      if (last.script === "neutral" && script !== "neutral") last.script = script;
      continue;
    }

    runs.push({ text: keepTokenWhole(token), script });
  }

  return runs;
};

const trimSeparators = (text: string) => {
  const tokens = text.split(" ").filter(Boolean);
  while (tokens.length > 0 && SEPARATORS.test(tokens[0])) tokens.shift();
  while (tokens.length > 0 && SEPARATORS.test(tokens[tokens.length - 1])) tokens.pop();
  return tokens.join(" ");
};

/**
 * The name as the page should read it: Arabic first when the name carries both
 * scripts, then the Latin part, split into direction-safe runs.
 */
export function productNameRuns(raw: string): NameRun[] {
  const runs = runsOf(raw);
  if (runs.length < 2) return runs;

  const hasArabic = runs.some((run) => run.script === "ar");
  const leadingLatin = runs[0]?.script === "latin";
  const ordered = hasArabic && leadingLatin ? [...runs.slice(1), runs[0]] : runs;

  return ordered
    .map((run) => ({ ...run, text: trimSeparators(run.text) }))
    .filter((run) => run.text.length > 0);
}

/** The name as one plain string, for aria labels and share sheets. */
export const productNameText = (raw: string) =>
  productNameRuns(raw)
    .map((run) => run.text)
    .join(" ");

export type ProductNameLayout =
  | { kind: "block"; arabic: string; latin: string }
  | { kind: "inline"; runs: NameRun[] };

/**
 * Long names that are one Arabic phrase and one Latin model name read best with
 * a line each: the Latin part then clamps against its own right edge, where the
 * reader expects the ellipsis, instead of ending mid-word inside an Arabic line.
 */
const BLOCK_LAYOUT_MIN_LENGTH = 46;

export function productNameLayout(raw: string): ProductNameLayout {
  const runs = productNameRuns(raw);
  const arabic = runs.find((run) => run.script === "ar");
  const latin = runs.find((run) => run.script === "latin");

  if (runs.length === 2 && arabic && latin) {
    const length = arabic.text.length + latin.text.length;
    if (length >= BLOCK_LAYOUT_MIN_LENGTH) {
      return { kind: "block", arabic: arabic.text, latin: latin.text };
    }
  }

  return { kind: "inline", runs };
}
