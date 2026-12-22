import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Eye,
  EyeOff,
  History,
  ImagePlus,
  Copy,
  Package,
  Pencil,
  CheckSquare,
  Square,
  Undo2,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { formatPrice } from "@/lib/catalog";
import { PLACEHOLDER_PRODUCT_IMAGE } from "@/data/category-visuals";
import { stockLevel, stockLabel } from "@/lib/stock";
import { useProductSearch } from "@/hooks/useProductSearch";
import { checkProductDraft, type ProductDraft } from "@/lib/product-edit";
import { draftFromProduct } from "@/lib/product-create";
import NewProductPanel from "@/components/admin/NewProductPanel";
import BulkEditPanel from "@/components/admin/BulkEditPanel";
import {
  addProductImagesBySku,
  deleteProduct,
  deleteProductImage,
  DeskError,
  saveProductImageOrder,
  setProductCover,
  fetchDeskGaps,
  fetchProductChanges,
  fetchProductImages,
  uploadGalleryImage,
  type DeskProductImage,
  formatWhen,
  saveProductDetails,
  saveProductStock,
  searchDeskProducts,
  setProductVisibility,
  undoBulkEdit,
  uploadProductImage,
  type BulkScope,
  type DeskGaps,
  type DeskProduct,
  type DeskSummary,
  type ProductChangeRow,
} from "@/lib/desk-api";

const FIELD_LABELS: Record<string, string> = {
  stock: "الكمية",
  price: "السعر",
  name: "الاسم",
  description: "الوصف",
  image: "الصورة",
  visibility: "الظهور",
};

const LEVEL_STYLES: Record<string, string> = {
  out: "bg-rose-100 text-rose-700 border-rose-200",
  low: "bg-amber-100 text-amber-800 border-amber-200",
  ok: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

function errorText(error: unknown, fallback: string): string {
  if (error instanceof DeskError) return error.message;
  return fallback;
}

interface EditorProps {
  product: DeskProduct;
  onClose: () => void;
  onSaved: () => void;
  onCopy: (product: DeskProduct) => void;
}

const ProductEditor = ({ product, onClose, onSaved, onCopy }: EditorProps) => {
  const [draft, setDraft] = useState<ProductDraft>({
    name: product.name_ar ?? "",
    brand: product.brand ?? "",
    productType: product.product_type ?? "",
    compatibility: product.compatibility ?? "",
    price: product.price_egp != null ? String(product.price_egp) : "",
    description: product.description_ar ?? "",
    imageUrl: product.image_url ?? "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [visible, setVisible] = useState(product.is_active);
  const [busyVisibility, setBusyVisibility] = useState(false);
  const [deleteAsk, setDeleteAsk] = useState(false);
  const [deleteTyped, setDeleteTyped] = useState("");
  const [changes, setChanges] = useState<ProductChangeRow[]>([]);
  const [gallery, setGallery] = useState<DeskProductImage[]>([]);
  const [galleryBusy, setGalleryBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  const loadGallery = useCallback(async () => {
    try {
      setGallery(await fetchProductImages(product.sku));
    } catch {
      setGallery([]);
    }
  }, [product.sku]);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  const addGalleryPhotos = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setGalleryBusy(true);
    try {
      const urls: string[] = [];
      for (const file of Array.from(files)) {
        if (file.size > 5 * 1024 * 1024) {
          toast.error(`الصورة ${file.name} أكبر من 5 ميجا، اتخطت.`);
          continue;
        }
        urls.push(await uploadGalleryImage(product.sku, file, urls.length + 1));
      }
      await addProductImagesBySku(product.sku, urls);
      await loadGallery();
      toast.success(urls.length === 1 ? "الصورة اتضافت للمعرض." : `${urls.length} صور اتضافت للمعرض.`);
      onSaved();
    } catch (error) {
      toast.error(errorText(error, "تعذر رفع الصور."));
    } finally {
      setGalleryBusy(false);
    }
  };

  const moveGalleryPhoto = async (index: number, delta: number) => {
    const next = [...gallery];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    setGallery(next);
    setGalleryBusy(true);
    try {
      await saveProductImageOrder(next);
    } catch (error) {
      toast.error(errorText(error, "تعذر ترتيب الصور."));
      await loadGallery();
    } finally {
      setGalleryBusy(false);
    }
  };

  const makeCover = async (photo: DeskProductImage) => {
    if (!photo.url) return;
    setGalleryBusy(true);
    try {
      await setProductCover(product.sku, photo.url);
      toast.success("الصورة بقت هي الأساسية في المتجر.");
      onSaved();
    } catch (error) {
      toast.error(errorText(error, "تعذر تغيير الصورة الأساسية."));
    } finally {
      setGalleryBusy(false);
    }
  };

  const deleteArmed =
    deleteTyped.trim().toLowerCase() === String(product.sku ?? "").trim().toLowerCase();

  const handleDelete = async () => {
    if (!deleteArmed) return;
    setGalleryBusy(true);
    try {
      await deleteProduct(product.sku);
      toast.success("المنتج اتحذف.");
      onClose();
      onSaved();
    } catch (error) {
      toast.error(errorText(error, "تعذر حذف المنتج."));
    } finally {
      setGalleryBusy(false);
    }
  };

  const removeGalleryPhoto = async (id: string) => {
    setGalleryBusy(true);
    try {
      await deleteProductImage(id);
      await loadGallery();
      toast.success("الصورة اتشالت من المعرض.");
      onSaved();
    } catch (error) {
      toast.error(errorText(error, "تعذر شيل الصورة."));
    } finally {
      setGalleryBusy(false);
    }
  };

  useEffect(() => {
    let active = true;
    fetchProductChanges(product.sku)
      .then((rows) => {
        if (active) setChanges(rows);
      })
      .catch(() => {
        if (active) setChanges([]);
      });
    return () => {
      active = false;
    };
  }, [product.sku]);

  const handleUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadProductImage(product.sku, file);
      setDraft((current) => ({ ...current, imageUrl: url }));
      toast.success("الصورة اترفعت. اضغط حفظ عشان تثبت على المنتج.");
    } catch (error) {
      toast.error(errorText(error, "تعذر رفع الصورة."));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleSave = async () => {
    const check = checkProductDraft(draft);
    if (!check.value) {
      setErrors(check.errors as Record<string, string>);
      return;
    }
    const value = check.value;
    setErrors({});
    setSaving(true);
    try {
      await saveProductDetails(product.sku, value);
    } catch (error) {
      toast.error(errorText(error, "تعذر حفظ المنتج."));
      return;
    } finally {
      setSaving(false);
    }
    // The row is written. Everything below is the screen catching up, and none
    // of it is allowed to tell the editor the save failed.
    toast.success("المنتج اتحدث.");
    onSaved();
    onClose();
  };

  const toggleVisibility = async () => {
    setBusyVisibility(true);
    try {
      await setProductVisibility(product.sku, !visible);
      setVisible(!visible);
      toast.success(!visible ? "المنتج بقى ظاهر في المتجر." : "المنتج اتخبى من المتجر.");
      onSaved();
    } catch (error) {
      toast.error(errorText(error, "تعذر تغيير ظهور المنتج."));
    } finally {
      setBusyVisibility(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 flex items-end sm:items-center justify-center">
      <div className="bg-card w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-border max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-card border-b border-border px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">تعديل المنتج</h2>
            <p className="text-[11px] text-muted-foreground tabular-price mt-0.5" dir="ltr">
              {product.sku}
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onCopy(product)}
              className="inline-flex items-center gap-1 h-11 sm:h-9 px-2.5 rounded-xl border border-border text-xs font-bold"
            >
              <Copy size={13} />
              نسخ
            </button>
            <button
              type="button"
              onClick={() => {
                setDeleteAsk(true);
                setDeleteTyped("");
              }}
              disabled={galleryBusy}
              aria-label="حذف المنتج"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl border border-destructive/40 text-destructive flex items-center justify-center disabled:opacity-60"
            >
              <Trash2 size={15} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl border border-border flex items-center justify-center"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {deleteAsk && (
          <div className="px-5 pt-4">
            <div className="border border-destructive/40 rounded-2xl p-3.5 space-y-2">
              <p className="text-sm font-bold text-destructive">حذف المنتج نهائي</p>
              <p className="text-[11px] text-muted-foreground">
                اكتب كود المنتج{" "}
                <span dir="ltr" className="font-bold text-foreground">
                  {product.sku}
                </span>{" "}
                عشان تتأكد. الطلبات القديمة مش هتتأثر.
              </p>
              <input
                value={deleteTyped}
                onChange={(event) => setDeleteTyped(event.target.value)}
                dir="ltr"
                placeholder={product.sku ?? ""}
                className="w-full h-11 rounded-xl border border-border bg-background px-3 text-sm"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={!deleteArmed || galleryBusy}
                  className="flex-1 h-11 rounded-xl bg-destructive text-destructive-foreground text-sm font-bold disabled:opacity-50"
                >
                  احذف نهائي
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteAsk(false);
                    setDeleteTyped("");
                  }}
                  className="h-11 px-4 rounded-xl border border-border text-sm font-bold"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="px-5 py-4 space-y-4">
          <div className="flex items-center gap-3">
            <img
              src={draft.imageUrl || PLACEHOLDER_PRODUCT_IMAGE}
              alt=""
              className="w-16 h-16 rounded-2xl object-cover bg-muted border border-border"
            />
            <div className="flex-1">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl border border-border bg-background text-xs font-bold disabled:opacity-60"
              >
                <ImagePlus size={14} />
                {uploading ? "بيترفع..." : "غيّر الصورة"}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUpload(e.target.files?.[0] ?? null)}
              />
              <p className="text-[11px] text-muted-foreground mt-1">JPG أو PNG أو WEBP، أقل من 5 ميجا.</p>
            </div>
          </div>

          <div>
            <label htmlFor="product-name" className="block text-sm font-bold mb-1.5">
              اسم المنتج
            </label>
            <input
              id="product-name"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
            {errors.name && <p className="text-xs font-bold text-destructive mt-1">{errors.name}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="product-brand" className="block text-sm font-bold mb-1.5">
                الماركة
              </label>
              <input
                id="product-brand"
                value={draft.brand}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                placeholder="Apple، Anker..."
                className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>
            <div>
              <label htmlFor="product-type" className="block text-sm font-bold mb-1.5">
                النوع
              </label>
              <input
                id="product-type"
                value={draft.productType}
                onChange={(e) => setDraft({ ...draft, productType: e.target.value })}
                placeholder="جراب، كابل..."
                className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
              />
            </div>
          </div>

          <div>
            <label htmlFor="product-compatibility" className="block text-sm font-bold mb-1.5">
              متوافق مع
            </label>
            <input
              id="product-compatibility"
              value={draft.compatibility}
              onChange={(e) => setDraft({ ...draft, compatibility: e.target.value })}
              placeholder="iPhone 13"
              className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <div>
            <label htmlFor="product-price" className="block text-sm font-bold mb-1.5">
              السعر (جنيه)
            </label>
            <input
              id="product-price"
              value={draft.price}
              onChange={(e) => setDraft({ ...draft, price: e.target.value })}
              inputMode="decimal"
              dir="ltr"
              className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 text-left tabular-price"
            />
            {errors.price ? (
              <p className="text-xs font-bold text-destructive mt-1">{errors.price}</p>
            ) : (
              <p className="text-[11px] text-muted-foreground mt-1">
                الطلبات القديمة بتحتفظ بسعرها زي ما اتسجل، التغيير ده للطلبات الجديدة بس.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="product-description" className="block text-sm font-bold mb-1.5">
              الوصف
            </label>
            <textarea
              id="product-description"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              rows={4}
              className="w-full border border-border rounded-xl px-3 py-2.5 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 resize-y"
            />
          </div>

          <div>
            <label htmlFor="product-image-url" className="block text-sm font-bold mb-1.5">
              لينك الصورة
            </label>
            <input
              id="product-image-url"
              value={draft.imageUrl}
              onChange={(e) => setDraft({ ...draft, imageUrl: e.target.value })}
              dir="ltr"
              className="w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 text-left text-xs"
              placeholder="https://..."
            />
            {errors.imageUrl && (
              <p className="text-xs font-bold text-destructive mt-1">{errors.imageUrl}</p>
            )}
          </div>

          <div className="bg-muted/50 border border-border rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-foreground">
                  {visible ? "ظاهر في المتجر" : "متخبي من المتجر"}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  الإخفاء بيشيله من المتجر والبحث، والطلبات القديمة بتفضل زي ما هي.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void toggleVisibility()}
                disabled={busyVisibility}
                className={`inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl text-xs font-bold border flex-shrink-0 disabled:opacity-60 ${
                  visible
                    ? "bg-card border-border text-foreground"
                    : "bg-primary text-primary-foreground border-primary"
                }`}
              >
                {visible ? <EyeOff size={14} /> : <Eye size={14} />}
                {visible ? "اخفيه" : "رجّعه"}
              </button>
            </div>
          </div>

          <div className="border border-border rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div>
                <p className="text-sm font-bold">صور المعرض</p>
                <p className="text-[11px] text-muted-foreground">
                  {gallery.length > 0
                    ? `${gallery.length} صورة تحت الصورة الأساسية في صفحة المنتج.`
                    : "مفيش صور إضافية. الصورة الأساسية بس هي اللي بتظهر."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                disabled={galleryBusy}
                className="inline-flex items-center gap-1 h-11 sm:h-9 px-3 rounded-xl border border-border bg-background text-xs font-bold disabled:opacity-60"
              >
                <Plus size={14} />
                أضف صور
              </button>
              <input
                ref={galleryRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => {
                  void addGalleryPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            {gallery.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {gallery.map((photo, index) => (
                  <div key={photo.id} className="flex flex-col items-center gap-1">
                    <div className="relative">
                      <img
                        src={photo.url ?? PLACEHOLDER_PRODUCT_IMAGE}
                        alt=""
                        className="w-14 h-14 rounded-xl object-cover bg-muted border border-border"
                      />
                      <button
                        type="button"
                        aria-label="شيل الصورة من المعرض"
                        onClick={() => void removeGalleryPhoto(photo.id)}
                        disabled={galleryBusy}
                        className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-destructive text-white flex items-center justify-center disabled:opacity-60"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label="قدّم الصورة"
                        onClick={() => void moveGalleryPhoto(index, -1)}
                        disabled={galleryBusy || index === 0}
                        className="w-6 h-6 rounded-lg border border-border flex items-center justify-center text-[11px] disabled:opacity-40"
                      >
                        ›
                      </button>
                      <button
                        type="button"
                        aria-label="خليها الصورة الأساسية"
                        onClick={() => void makeCover(photo)}
                        disabled={galleryBusy}
                        className="w-6 h-6 rounded-lg border border-border flex items-center justify-center disabled:opacity-40"
                      >
                        <Star size={12} />
                      </button>
                      <button
                        type="button"
                        aria-label="أخّر الصورة"
                        onClick={() => void moveGalleryPhoto(index, 1)}
                        disabled={galleryBusy || index === gallery.length - 1}
                        className="w-6 h-6 rounded-lg border border-border flex items-center justify-center text-[11px] disabled:opacity-40"
                      >
                        ‹
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {changes.length > 0 && (
            <div>
              <p className="text-xs font-bold text-foreground mb-2 flex items-center gap-1.5">
                <History size={13} /> آخر التعديلات
              </p>
              <ul className="space-y-1.5">
                {changes.map((change) => (
                  <li
                    key={change.id}
                    className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-1.5"
                  >
                    <span className="font-bold text-foreground">
                      {FIELD_LABELS[change.field] ?? change.field}
                    </span>
                    <span className="tabular-price" dir="ltr">
                      {change.old_value || "—"} ← {change.new_value || "—"}
                    </span>
                    <span>· {formatWhen(change.changed_at)}</span>
                    {change.changed_by && (
                      <span className="tabular-price" dir="ltr">
                        · {change.changed_by}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-card border-t border-border px-5 py-3 flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex-1 min-h-[48px] bg-primary text-primary-foreground font-bold rounded-xl disabled:opacity-70"
          >
            {saving ? "بيتحفظ..." : "حفظ"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[48px] px-4 rounded-xl border border-border bg-card text-sm font-bold"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
};

const formatDeskLoadError = (error: unknown) => errorText(error, "تعذر تحميل المنتجات.");

/** The rows that still need work, and the name the database knows each by. */
const GAP_FILTERS: { id: string; label: string; countKey: keyof DeskGaps }[] = [
  { id: "all", label: "كل المنتجات", countKey: "total" },
  { id: "no_image", label: "بدون صورة", countKey: "no_image" },
  { id: "no_brand", label: "بدون ماركة", countKey: "no_brand" },
  { id: "no_compat", label: "بدون متوافق مع", countKey: "no_compat" },
  { id: "no_desc", label: "بدون وصف", countKey: "no_desc" },
  { id: "price_le_1", label: "سعر ١ أو أقل", countKey: "price_le_1" },
  { id: "hidden", label: "متخبي", countKey: "hidden" },
];

interface Props {
  summary: DeskSummary | null;
  onChanged: () => void;
}

const ProductsPanel = ({ summary, onChanged }: Props) => {
  // The gap filter rides with the term: the chips say how many rows are missing
  // what, and choosing one narrows the same list the search box narrows.
  const [gap, setGap] = useState("all");
  const [gaps, setGaps] = useState<DeskGaps | null>(null);
  const gapRef = useRef(gap);
  gapRef.current = gap;
  const search = useCallback(
    (value: string) => searchDeskProducts(value, gapRef.current === "all" ? null : gapRef.current),
    [],
  );
  const {
    term,
    setTerm,
    rows: products,
    loading,
    error: loadError,
    runNow,
    refresh,
    patchRows,
  } = useProductSearch<DeskProduct>(search, {
    formatError: formatDeskLoadError,
  });

  const loadGaps = useCallback(async () => {
    try {
      setGaps(await fetchDeskGaps());
    } catch {
      setGaps(null);
    }
  }, []);

  useEffect(() => {
    void loadGaps();
  }, [loadGaps]);

  const chooseGap = useCallback(
    (next: string) => {
      setGap(next);
      gapRef.current = next;
      setSelected(new Set());
      void refresh();
    },
    [refresh],
  );

  const toggleSelected = useCallback((sku: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(sku)) next.delete(sku);
      else next.add(sku);
      return next;
    });
  }, []);
  const [editingSku, setEditingSku] = useState<string | null>(null);
  // A batch can run on the rows he ticked, or on everything the filter matches.
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  // The batch that just ran stays reachable after its panel closes: closing a
  // sheet must not be the same as losing the way back.
  const [lastBatch, setLastBatch] = useState<{ id: string; changed: number } | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [savingSku, setSavingSku] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [copying, setCopying] = useState<{
    draft: ReturnType<typeof draftFromProduct>;
    coverUrl: string | null;
    galleryUrls: string[];
  } | null>(null);

  const startCopy = useCallback(async (product: DeskProduct) => {
    let galleryUrls: string[] = [];
    try {
      const photos = await fetchProductImages(product.sku);
      galleryUrls = photos.map((photo) => photo.url).filter((url): url is string => Boolean(url));
    } catch {
      galleryUrls = [];
    }
    setEditingSku(null);
    setCopying({
      draft: draftFromProduct(product),
      coverUrl: product.image_url,
      galleryUrls,
    });
  }, []);

  // A save has already been written by the time this runs, so the reload that
  // follows it must never throw back into the save's own error handler.
  const reloadList = useCallback(() => {
    void loadGaps();
    try {
      refresh();
      onChanged();
    } catch {
      // The list shows its own load error; the save already succeeded.
    }
  }, [refresh, onChanged]);

  const undoLastBatch = useCallback(async () => {
    if (!lastBatch?.id) return;
    if (!window.confirm(`ترجّع ${lastBatch.changed} صف زي ما كانوا قبل الدفعة؟`)) return;
    setUndoing(true);
    try {
      const result = await undoBulkEdit(lastBatch.id);
      toast.success(
        result.restored === 0
          ? "مفيش صف اترجع، يمكن اتعدل بعد كده."
          : `${result.restored} صف رجع زي ما كان.`,
      );
      setLastBatch(null);
      reloadList();
    } catch (error) {
      toast.error(errorText(error, "تعذر ترجيع الدفعة."));
    } finally {
      setUndoing(false);
    }
  }, [lastBatch, reloadList]);

  const saveStock = async (product: DeskProduct) => {
    const raw = stockDrafts[product.sku];
    if (raw === undefined) return;
    const trimmed = raw.trim();
    if (!/^\d{1,6}$/.test(trimmed)) {
      toast.error("اكتب رقم صحيح للكمية، من غير كسور.");
      return;
    }
    const next = Number.parseInt(trimmed, 10);
    if (next === product.stock) {
      setStockDrafts((current) => {
        const copy = { ...current };
        delete copy[product.sku];
        return copy;
      });
      return;
    }
    setSavingSku(product.sku);
    try {
      await saveProductStock(product.sku, next);
      patchRows((current) =>
        current.map((row) => (row.sku === product.sku ? { ...row, stock: next } : row)),
      );
      setStockDrafts((current) => {
        const copy = { ...current };
        delete copy[product.sku];
        return copy;
      });
      toast.success(`كمية ${product.name_ar ?? product.sku} بقت ${next}`);
      onChanged();
    } catch (error) {
      toast.error(errorText(error, "تعذر حفظ الكمية."));
    } finally {
      setSavingSku(null);
    }
  };

  const editing = editingSku ? products.find((row) => row.sku === editingSku) : undefined;

  const gapLabel = GAP_FILTERS.find((filter) => filter.id === gap)?.label ?? "كل المنتجات";
  const trimmedTerm = term.trim();
  const bulkScope: BulkScope =
    selected.size > 0
      ? { query: "", gap: null, skus: Array.from(selected) }
      : { query: trimmedTerm, gap: gap === "all" ? null : gap, skus: null };
  const bulkLabel =
    selected.size > 0
      ? `${selected.size} صف محدد بيدك`
      : trimmedTerm
        ? `كل الصفوف المطابقة لـ«${trimmedTerm}»${gap === "all" ? "" : ` والناقصة «${gapLabel}»`}`
        : gap === "all"
          ? "كل المنتجات"
          : `كل الصفوف الناقصة «${gapLabel}»`;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-card border border-border rounded-2xl p-3.5">
          <span className="text-xs text-muted-foreground block">خلص من المخزن</span>
          <span className="text-xl font-bold text-rose-600 tabular-price">
            {summary?.zeroStock ?? 0}
          </span>
        </div>
        <div className="bg-card border border-border rounded-2xl p-3.5">
          <span className="text-xs text-muted-foreground block">
            قرب يخلص ({summary?.lowThreshold ?? 5} أو أقل)
          </span>
          <span className="text-xl font-bold text-amber-600 tabular-price">
            {summary?.lowStock ?? 0}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => setAdding(true)}
        className="w-full min-h-[48px] mb-3 inline-flex items-center justify-center gap-2 bg-primary text-primary-foreground font-bold rounded-xl"
      >
        <Plus size={16} />
        منتج جديد
      </button>

      <div className="flex flex-wrap gap-2 mb-3">
        {GAP_FILTERS.map((filter) => {
          const count = gaps ? gaps[filter.countKey] : null;
          const active = gap === filter.id;
          return (
            <button
              key={filter.id}
              type="button"
              onClick={() => chooseGap(filter.id)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-full border text-xs font-bold transition ${
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-foreground border-border"
              }`}
            >
              <span>{filter.label}</span>
              <span
                className={`tabular-price px-1.5 rounded-full ${
                  active ? "bg-white/20" : "bg-muted text-muted-foreground"
                }`}
              >
                {count === null ? "—" : count}
              </span>
            </button>
          );
        })}
      </div>

      <div className="relative mb-4">
        <Search
          size={16}
          className="absolute top-1/2 -translate-y-1/2 right-3.5 text-muted-foreground"
        />
        <input
          value={term}
          onChange={(e) => {
            setTerm(e.target.value);
            setSelected(new Set());
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              runNow();
            }
          }}
          placeholder="ابحث بالاسم أو الكود أو الماركة"
          className="w-full min-h-[48px] border border-border rounded-xl pr-10 pl-10 bg-card outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
        />
        {term && (
          <button
            type="button"
            onClick={() => setTerm("")}
            aria-label="مسح البحث"
            className="absolute top-1/2 -translate-y-1/2 left-3 text-muted-foreground"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {loadError && (
        <div className="bg-destructive/10 border border-destructive/25 rounded-2xl p-4 text-sm font-bold text-destructive mb-4">
          {loadError}
        </div>
      )}

      {lastBatch && (
        <div className="flex items-center gap-2 mb-3 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
          <p className="flex-1 text-[11px] font-bold text-emerald-900">
            آخر دفعة: {lastBatch.changed} صف اتغيروا.
          </p>
          <button
            type="button"
            onClick={() => void undoLastBatch()}
            disabled={undoing}
            className="h-9 px-3 rounded-lg border border-emerald-300 bg-card text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            <Undo2 size={13} /> {undoing ? "بيرجع..." : "رجّع"}
          </button>
        </div>
      )}

      {!loadError && products.length > 0 && (
        <div className="flex items-center gap-2 mb-3">
          <button
            type="button"
            onClick={() =>
              setSelected(
                products.every((row) => selected.has(row.sku))
                  ? new Set()
                  : new Set(products.map((row) => row.sku)),
              )
            }
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border bg-card text-xs font-bold"
          >
            {products.every((row) => selected.has(row.sku)) ? (
              <CheckSquare size={14} />
            ) : (
              <Square size={14} />
            )}
            {products.every((row) => selected.has(row.sku)) ? "شيل التحديد" : "حدد اللي على الشاشة"}
          </button>
          <button
            type="button"
            onClick={() => setBulkOpen(true)}
            className="flex-1 h-9 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold"
          >
            تعديل جماعي{selected.size > 0 ? ` (${selected.size})` : ""}
          </button>
        </div>
      )}

      {!loadError && !loading && products.length === 0 && (
        <div className="bg-card border border-border rounded-2xl p-8 text-center">
          <Package size={28} className="mx-auto text-muted-foreground mb-3" />
          <p className="text-sm font-bold text-foreground">
            {gap === "all" ? "مفيش منتج بالاسم ده" : "مفيش صف ناقصه الحاجة دي"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {gap === "all" ? "جرّب كلمة أقل أو كود المنتج." : "يعني كل الصفوف عندها الحاجة دي."}
          </p>
        </div>
      )}

      <div className="space-y-2.5">
        {products.map((product) => {
          const level = stockLevel(product.stock);
          const draft = stockDrafts[product.sku];
          const dirty = draft !== undefined && draft.trim() !== String(product.stock);
          return (
            <div
              key={product.sku}
              className={`bg-card border rounded-2xl p-3 ${
                selected.has(product.sku) ? "border-primary ring-1 ring-primary/25" : "border-border"
              }`}
            >
              <div className="flex items-start gap-3">
                <img
                  src={product.image_url || PLACEHOLDER_PRODUCT_IMAGE}
                  alt=""
                  className="w-14 h-14 rounded-xl object-cover bg-muted border border-border flex-shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-foreground leading-snug line-clamp-2">
                    {product.name_ar || product.sku}
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-price mt-0.5" dir="ltr">
                    {product.sku}
                    {product.brand ? ` · ${product.brand}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${LEVEL_STYLES[level]}`}
                    >
                      {stockLabel(product.stock)}
                    </span>
                    <span className="text-[11px] font-bold text-foreground tabular-price">
                      {formatPrice(Number(product.price_egp ?? 0))}
                    </span>
                    {!product.is_active && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full border bg-muted text-muted-foreground border-border">
                        متخبي
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSelected(product.sku)}
                  aria-pressed={selected.has(product.sku)}
                  aria-label={selected.has(product.sku) ? "شيل الصف من التحديد" : "حدد الصف"}
                  className={`w-9 h-9 rounded-lg border flex items-center justify-center flex-shrink-0 ${
                    selected.has(product.sku)
                      ? "border-primary text-primary bg-primary/10"
                      : "border-border text-muted-foreground"
                  }`}
                >
                  {selected.has(product.sku) ? <CheckSquare size={16} /> : <Square size={16} />}
                </button>
              </div>

              <div className="flex items-center gap-2 mt-3">
                <div className="flex items-center gap-1.5 flex-1">
                  <label
                    htmlFor={`stock-${product.sku}`}
                    className="text-[11px] font-bold text-muted-foreground flex-shrink-0"
                  >
                    الكمية
                  </label>
                  <input
                    id={`stock-${product.sku}`}
                    value={draft ?? String(product.stock)}
                    onChange={(e) =>
                      setStockDrafts((current) => ({ ...current, [product.sku]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") void saveStock(product);
                    }}
                    inputMode="numeric"
                    dir="ltr"
                    className="w-20 min-h-[38px] border border-border rounded-lg px-2 bg-background text-center font-bold tabular-price outline-none focus:border-primary"
                  />
                  {dirty && (
                    <button
                      type="button"
                      onClick={() => void saveStock(product)}
                      disabled={savingSku === product.sku}
                      className="h-[38px] px-3 rounded-lg bg-primary text-primary-foreground text-xs font-bold disabled:opacity-60"
                    >
                      {savingSku === product.sku ? "..." : "حفظ"}
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setEditingSku(product.sku)}
                  className="inline-flex items-center gap-1.5 h-[38px] px-3 rounded-lg border border-border bg-background text-xs font-bold"
                >
                  <Pencil size={13} /> تعديل
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {products.length > 0 && (
        <p className="text-center text-xs text-muted-foreground mt-5 flex items-center justify-center gap-1.5">
          <AlertTriangle size={12} /> أول 30 نتيجة، والأقل كمية الأول
        </p>
      )}

      {adding && (
        <NewProductPanel
          onClose={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            setTerm("");
            refresh("");
            onChanged();
          }}
        />
      )}

      {copying && (
        <NewProductPanel
          initial={copying.draft}
          initialCoverUrl={copying.coverUrl}
          initialGalleryUrls={copying.galleryUrls}
          onClose={() => setCopying(null)}
          onCreated={() => {
            setCopying(null);
            setTerm("");
            refresh("");
            onChanged();
          }}
        />
      )}

      {bulkOpen && (
        <BulkEditPanel
          scope={bulkScope}
          scopeLabel={bulkLabel}
          onClose={() => setBulkOpen(false)}
          onBatch={setLastBatch}
          onApplied={() => {
            setSelected(new Set());
            reloadList();
          }}
        />
      )}

      {editing && (
        <ProductEditor
          product={editing}
          onCopy={(product) => void startCopy(product)}
          onClose={() => setEditingSku(null)}
          onSaved={reloadList}
        />
      )}
    </div>
  );
};

export default ProductsPanel;
