import { useEffect, useMemo, useState } from "react";
import { Smartphone, X } from "lucide-react";
import type { PhoneModelIndex } from "@/lib/phone-models";

interface PhoneModelPickerProps {
  index: PhoneModelIndex;
  /** The chosen `compatibility` value, or null. */
  selected: string | null;
  onChange: (value: string | null) => void;
}

/**
 * «موبايلك إيه؟» — pick the handset, and the shop narrows to what fits it.
 * The values are the catalogue's own `compatibility` strings, so what the
 * shopper picks is exactly what the products store.
 */
const PhoneModelPicker = ({ index, selected, onChange }: PhoneModelPickerProps) => {
  const selectedBrand = useMemo(() => {
    if (!selected) return index.brands[0]?.key ?? null;
    return index.models.find((model) => model.value === selected)?.brand ?? index.brands[0]?.key ?? null;
  }, [index, selected]);

  const [brand, setBrand] = useState<string | null>(selectedBrand);
  const [term, setTerm] = useState("");

  // A model chosen in the URL opens on its own brand; a brand the shopper picked
  // by hand stays put until they choose a model.
  useEffect(() => {
    if (!selected) return;
    const found = index.models.find((model) => model.value === selected)?.brand;
    if (found) setBrand(found);
  }, [selected, index]);

  const models = useMemo(() => {
    const list = index.models.filter((model) => model.brand === brand);
    const needle = term.trim().toLowerCase();
    if (!needle) return list;
    return list.filter(
      (model) =>
        model.label.toLowerCase().includes(needle) || model.value.toLowerCase().includes(needle),
    );
  }, [index, brand, term]);

  if (index.models.length === 0) return null;

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
            <Smartphone size={16} className="text-primary" />
            موبايلك إيه؟
          </h3>
          <p className="text-[11px] text-muted-foreground mt-1">
            اختار موديل موبايلك وهنعرضلك اللي ينفع عليه
          </p>
        </div>
        {selected && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-muted-foreground hover:text-destructive transition"
          >
            مسح
            <X size={12} />
          </button>
        )}
      </div>

      {selected && (
        <div className="rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs font-bold text-primary flex items-center justify-between gap-2">
          <span className="truncate">بتدور على: {selected}</span>
          <button type="button" onClick={() => onChange(null)} aria-label="إلغاء اختيار الموبايل">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-1.5">
        {index.brands.map((option) => (
          <button
            key={option.key}
            type="button"
            onClick={() => {
              setBrand(option.key);
              setTerm("");
            }}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
              brand === option.key
                ? "bg-primary text-primary-foreground border-primary"
                : "bg-background border-border text-muted-foreground hover:border-primary/40 hover:text-foreground"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {models.length > 8 && (
        <input
          type="search"
          value={term}
          onChange={(event) => setTerm(event.target.value)}
          placeholder="دوّر على الموديل..."
          className="w-full h-9 rounded-lg bg-muted/70 border border-transparent focus:border-primary focus:bg-card px-3 text-xs outline-none transition"
        />
      )}

      <div className="max-h-56 overflow-y-auto pr-1 space-y-1">
        {models.length === 0 && (
          <p className="text-xs text-muted-foreground py-2">مفيش موديلات مطابقة للبحث ده.</p>
        )}
        {models.map((model) => {
          const active = model.value === selected;
          return (
            <button
              key={model.value}
              type="button"
              onClick={() => onChange(active ? null : model.value)}
              className={`w-full text-right px-3 py-2 rounded-lg text-xs transition border ${
                active
                  ? "bg-primary text-primary-foreground border-primary font-bold"
                  : "bg-background border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              {model.label}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default PhoneModelPicker;
