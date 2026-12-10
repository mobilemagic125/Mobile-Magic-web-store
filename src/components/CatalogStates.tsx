import { AlertTriangle, RotateCcw } from "lucide-react";

export const ProductGridSkeleton = ({ count = 8 }: { count?: number }) => (
  <div
    className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5"
    aria-hidden="true"
  >
    {Array.from({ length: count }).map((_, index) => (
      <div
        key={index}
        className="bg-card border border-border/90 rounded-2xl overflow-hidden animate-pulse"
      >
        <div className="aspect-square bg-muted/70" />
        <div className="p-4 space-y-2.5">
          <div className="h-3 w-16 rounded bg-muted" />
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-4 w-2/3 rounded bg-muted" />
          <div className="h-6 w-24 rounded bg-muted" />
        </div>
      </div>
    ))}
  </div>
);

export const CatalogErrorPanel = ({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) => (
  <div className="bg-card border border-destructive/30 rounded-2xl py-12 px-6 text-center shadow-soft">
    <div className="w-14 h-14 rounded-2xl bg-destructive/10 text-destructive mx-auto flex items-center justify-center mb-4">
      <AlertTriangle size={26} />
    </div>
    <h2 className="text-lg font-extrabold text-foreground">تعذر تحميل المنتجات</h2>
    <p className="text-sm text-muted-foreground mt-1.5 max-w-lg mx-auto leading-relaxed">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-6 inline-flex items-center gap-2 bg-primary hover:bg-primary-dark text-primary-foreground font-bold px-6 py-3 rounded-xl transition"
      >
        <RotateCcw size={16} />
        <span>إعادة المحاولة</span>
      </button>
    )}
  </div>
);
