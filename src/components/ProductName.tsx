import { Fragment } from "react";
import { productNameLayout } from "@/lib/product-name";

interface ProductNameProps {
  name: string;
  /** Lines the name may take. 0 shows the whole name. */
  lines?: number;
  /** Render the runs without a wrapper, for a parent that owns the clamp. */
  inline?: boolean;
}

const CLAMP: Record<number, string> = {
  1: "line-clamp-1",
  2: "line-clamp-2",
  3: "line-clamp-3",
};

/**
 * A product name, Arabic part first, with every Latin run isolated in its own
 * direction.
 *
 * A name that is a long Arabic phrase plus a long Latin model name gets one line
 * each: clamped inside a single right-to-left paragraph, the Latin tail ends up
 * with its ellipsis in the middle of the words instead of at the end of them.
 */
const ProductName = ({ name, lines = 2, inline = false }: ProductNameProps) => {
  const layout = productNameLayout(name);

  const runs =
    layout.kind === "block"
      ? null
      : layout.runs.map((run, index) => (
          <Fragment key={`${index}-${run.script}`}>
            <span
              dir={run.script === "latin" ? "ltr" : undefined}
              className={run.script === "latin" ? "bidi-latin" : undefined}
            >
              {run.text}
            </span>
            {/* The space sits between the isolated runs, not inside one: a space
                at the edge of an isolated run is swallowed at the boundary. */}
            {index < layout.runs.length - 1 ? " " : ""}
          </Fragment>
        ));

  if (inline) return <>{layout.kind === "block" ? `${layout.arabic} ${layout.latin}` : runs}</>;

  // A single-line slot has no room for a line per script, so it keeps the flow
  // and lets the parent's clamp end it. The block layout clamps each part on its
  // own line; nesting a clamp inside another clamp is not reliable, so the
  // wrapper itself does not clamp at all.
  if (layout.kind === "block" && lines !== 1) {
    // line-clamp already makes the element a block, and asking for `block` as
    // well loses the clamp to the display utility.
    const part = lines > 0 ? "line-clamp-1" : "block";
    // The model name gets the second line: one line cut it at "Glitter with…".
    const latinPart = lines > 1 ? "line-clamp-2" : part;
    return (
      <span dir="auto" className="block">
        <span className={part}>{layout.arabic}</span>
        <span dir="ltr" className={`bidi-latin ${latinPart}`}>
          {layout.latin}
        </span>
      </span>
    );
  }

  return (
    <span dir="auto" className={`block ${lines > 0 ? CLAMP[lines] ?? "" : ""}`}>
      {runs}
    </span>
  );
};

export default ProductName;
