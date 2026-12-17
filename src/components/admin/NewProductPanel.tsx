import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { PLACEHOLDER_PRODUCT_IMAGE } from "@/data/category-visuals";
import {
  checkNewProduct,
  EMPTY_NEW_PRODUCT,
  makeSku,
  type NewProductDraft,
  type NewProductErrors,
} from "@/lib/product-create";
import {
  addProductImages,
  createProduct,
  DeskError,
  fetchDeskCategories,
  uploadGalleryImage,
  uploadProductImage,
  type DeskCategory,
} from "@/lib/desk-api";

interface Props {
  onClose: () => void;
  onCreated: (sku: string) => void;
  /** Filled in when the owner copies an existing product. */
  initial?: NewProductDraft;
  initialCoverUrl?: string | null;
  initialGalleryUrls?: string[];
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

function errorText(error: unknown, fallback: string): string {
  if (error instanceof DeskError) return error.message;
  return fallback;
}

const FIELD_CLASS =
  "w-full min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

/** A product the owner types in himself, from a phone, in Arabic. */
const NewProductPanel = ({
  onClose,
  onCreated,
  initial,
  initialCoverUrl,
  initialGalleryUrls = [],
}: Props) => {
  const [draft, setDraft] = useState<NewProductDraft>(initial ?? EMPTY_NEW_PRODUCT);
  const [errors, setErrors] = useState<NewProductErrors>({});
  const [categories, setCategories] = useState<DeskCategory[]>([]);
  const [categoriesError, setCategoriesError] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState(initialCoverUrl ?? "");
  const [gallery, setGallery] = useState<{ file: File; preview: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [stage, setStage] = useState("");
  const coverRef = useRef<HTMLInputElement | null>(null);
  const galleryRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchDeskCategories()
      .then((rows) => {
        if (!active) return;
        setCategories(rows);
        if (rows.length > 0) {
          setDraft((current) =>
            current.categorySlug ? current : { ...current, categorySlug: rows[0].slug },
          );
        }
      })
      .catch((error) => {
        if (active) setCategoriesError(errorText(error, "تعذر تحميل الأقسام."));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (coverPreview) URL.revokeObjectURL(coverPreview);
    };
  }, [coverPreview]);

  useEffect(() => {
    return () => {
      gallery.forEach((item) => URL.revokeObjectURL(item.preview));
    };
  }, [gallery]);

  const pickCover = (file: File | null) => {
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error("الصورة أكبر من 5 ميجا. صغّرها وجرب تاني.");
      return;
    }
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const pickGallery = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const accepted: { file: File; preview: string }[] = [];
    for (const file of Array.from(files)) {
      if (file.size > MAX_PHOTO_BYTES) {
        toast.error(`الصورة ${file.name} أكبر من 5 ميجا، اتخطت.`);
        continue;
      }
      accepted.push({ file, preview: URL.createObjectURL(file) });
    }
    if (accepted.length > 0) setGallery((current) => [...current, ...accepted]);
  };

  const handleSave = async () => {
    const sku = makeSku();
    const check = checkNewProduct(draft, sku, null);
    setErrors(check.errors);
    if (!check.value) {
      toast.error("فيه خانة ناقصة أو غلط، شوف تحت.");
      return;
    }

    setSaving(true);
    try {
      let payload = check.value;

      if (coverFile) {
        setStage("بنرفع الصورة الأساسية...");
        const coverUrl = await uploadProductImage(sku, coverFile);
        payload = { ...payload, image_url: coverUrl };
      } else if (initialCoverUrl) {
        payload = { ...payload, image_url: initialCoverUrl };
      }

      setStage("بنحفظ المنتج...");
      const created = await createProduct(payload);

      if (gallery.length > 0 || initialGalleryUrls.length > 0) {
        setStage(`بنحفظ صور المعرض (${gallery.length + initialGalleryUrls.length})...`);
        const urls: string[] = [...initialGalleryUrls];
        for (let index = 0; index < gallery.length; index += 1) {
          urls.push(await uploadGalleryImage(sku, gallery[index].file, urls.length + 1));
        }
        await addProductImages(created.id, urls);
      }

      toast.success(`المنتج ${payload.name_ar} اتحفظ وظاهر في المتجر.`);
      onCreated(created.sku);
    } catch (error) {
      toast.error(errorText(error, "تعذر إضافة المنتج. جرّب تاني."));
    } finally {
      setStage("");
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-foreground/40 flex items-end sm:items-center justify-center">
      <div className="bg-card w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-border max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-card border-b border-border px-5 py-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">
              {initial ? "نسخة من منتج" : "منتج جديد"}
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              بيتحفظ على طول وبيظهر في المتجر.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-xl border border-border flex items-center justify-center"
          >
            <X size={16} />
          </button>
        </div>

        <div className="px-5 py-4 space-y-4">
          <div>
            <label htmlFor="new-name" className="block text-sm font-bold mb-1.5">
              اسم المنتج
            </label>
            <input
              id="new-name"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="مثال: جراب سيليكون iPhone 13 أزرق"
              className={FIELD_CLASS}
            />
            {errors.name && (
              <p className="text-xs font-bold text-destructive mt-1">{errors.name}</p>
            )}
          </div>

          <div>
            <label htmlFor="new-category" className="block text-sm font-bold mb-1.5">
              القسم
            </label>
            <select
              id="new-category"
              value={draft.categorySlug}
              onChange={(e) => setDraft({ ...draft, categorySlug: e.target.value })}
              className={FIELD_CLASS}
            >
              {categories.length === 0 && <option value="">—</option>}
              {categories.map((category) => (
                <option key={category.slug} value={category.slug}>
                  {category.name_ar}
                </option>
              ))}
            </select>
            {categoriesError && (
              <p className="text-xs font-bold text-destructive mt-1">{categoriesError}</p>
            )}
            {errors.categorySlug && (
              <p className="text-xs font-bold text-destructive mt-1">{errors.categorySlug}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-brand" className="block text-sm font-bold mb-1.5">
                الماركة
              </label>
              <input
                id="new-brand"
                value={draft.brand}
                onChange={(e) => setDraft({ ...draft, brand: e.target.value })}
                placeholder="Apple، Anker..."
                className={FIELD_CLASS}
              />
            </div>
            <div>
              <label htmlFor="new-type" className="block text-sm font-bold mb-1.5">
                النوع
              </label>
              <input
                id="new-type"
                value={draft.productType}
                onChange={(e) => setDraft({ ...draft, productType: e.target.value })}
                placeholder="جراب، كابل..."
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-price" className="block text-sm font-bold mb-1.5">
                السعر (جنيه)
              </label>
              <input
                id="new-price"
                value={draft.price}
                onChange={(e) => setDraft({ ...draft, price: e.target.value })}
                inputMode="decimal"
                dir="ltr"
                placeholder="250"
                className={`${FIELD_CLASS} text-left tabular-price`}
              />
              {errors.price && (
                <p className="text-xs font-bold text-destructive mt-1">{errors.price}</p>
              )}
            </div>
            <div>
              <label htmlFor="new-compare" className="block text-sm font-bold mb-1.5">
                السعر قبل الخصم
              </label>
              <input
                id="new-compare"
                value={draft.comparePrice}
                onChange={(e) => setDraft({ ...draft, comparePrice: e.target.value })}
                inputMode="decimal"
                dir="ltr"
                placeholder="اختياري"
                className={`${FIELD_CLASS} text-left tabular-price`}
              />
              {errors.comparePrice && (
                <p className="text-xs font-bold text-destructive mt-1">{errors.comparePrice}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="new-stock" className="block text-sm font-bold mb-1.5">
                الكمية في المخزن
              </label>
              <input
                id="new-stock"
                value={draft.stock}
                onChange={(e) => setDraft({ ...draft, stock: e.target.value })}
                inputMode="numeric"
                dir="ltr"
                className={`${FIELD_CLASS} text-left tabular-price`}
              />
              {errors.stock && (
                <p className="text-xs font-bold text-destructive mt-1">{errors.stock}</p>
              )}
            </div>
            <div>
              <label htmlFor="new-compatibility" className="block text-sm font-bold mb-1.5">
                متوافق مع
              </label>
              <input
                id="new-compatibility"
                value={draft.compatibility}
                onChange={(e) => setDraft({ ...draft, compatibility: e.target.value })}
                placeholder="iPhone 13"
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div>
            <label htmlFor="new-description" className="block text-sm font-bold mb-1.5">
              الوصف
            </label>
            <textarea
              id="new-description"
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              rows={3}
              className="w-full border border-border rounded-xl px-3 py-2.5 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 resize-y"
            />
          </div>

          <div className="border border-border rounded-2xl p-3.5">
            <p className="text-sm font-bold mb-2">الصورة الأساسية</p>
            <div className="flex items-center gap-3">
              <img
                src={coverPreview || PLACEHOLDER_PRODUCT_IMAGE}
                alt=""
                className="w-16 h-16 rounded-2xl object-cover bg-muted border border-border"
              />
              <div className="flex-1">
                <button
                  type="button"
                  onClick={() => coverRef.current?.click()}
                  className="inline-flex items-center gap-1.5 h-11 sm:h-10 px-3 rounded-xl border border-border bg-background text-xs font-bold"
                >
                  <ImagePlus size={14} />
                  {coverFile ? "غيّر الصورة" : "اختار صورة"}
                </button>
                <input
                  ref={coverRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => pickCover(e.target.files?.[0] ?? null)}
                />
                <p className="text-[11px] text-muted-foreground mt-1">
                  من كاميرا الموبايل أو من الصور. أقل من 5 ميجا.
                </p>
              </div>
            </div>
          </div>

          <div className="border border-border rounded-2xl p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-sm font-bold">صور إضافية للمعرض</p>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="inline-flex items-center gap-1 h-11 sm:h-9 px-3 rounded-xl border border-border bg-background text-xs font-bold"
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
                  pickGallery(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            {gallery.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">
                لو حبيت، ضيف كذا صورة تانية بتظهر تحت الصورة الأساسية في صفحة المنتج.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {gallery.map((item, index) => (
                  <div key={item.preview} className="relative">
                    <img
                      src={item.preview}
                      alt=""
                      className="w-14 h-14 rounded-xl object-cover bg-muted border border-border"
                    />
                    <button
                      type="button"
                      aria-label={`شيل الصورة ${index + 1}`}
                      onClick={() =>
                        setGallery((current) => current.filter((row) => row.preview !== item.preview))
                      }
                      className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-destructive text-white flex items-center justify-center"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 bg-card border-t border-border px-5 py-3">
          {stage && (
            <p className="text-[11px] text-muted-foreground mb-2 flex items-center gap-1.5">
              <Loader2 size={12} className="animate-spin" /> {stage}
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex-1 min-h-[48px] bg-primary text-primary-foreground font-bold rounded-xl disabled:opacity-70"
            >
              {saving ? "بيتحفظ..." : "حفظ المنتج"}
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
    </div>
  );
};

export default NewProductPanel;
