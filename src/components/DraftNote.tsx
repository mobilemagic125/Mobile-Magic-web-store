import { AlertTriangle } from "lucide-react";
import type { ReactNode } from "react";

interface DraftNoteProps {
  children: ReactNode;
}

/**
 * Marks a spot in a draft page where a decision is still the store owner's.
 * Draft-only: every DraftNote is removed before the page is published.
 */
const DraftNote = ({ children }: DraftNoteProps) => (
  <div className="flex items-start gap-2.5 rounded-xl border border-dashed border-destructive/50 bg-destructive/5 px-3.5 py-3 text-[13px] leading-relaxed text-foreground">
    <AlertTriangle size={16} className="mt-0.5 flex-shrink-0 text-destructive" />
    <span>
      <span className="font-bold text-destructive">قرار مطلوب قبل النشر: </span>
      {children}
    </span>
  </div>
);

export default DraftNote;
