import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, FolderTree, Loader2, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import {
  createCategory,
  deleteCategory,
  DeskError,
  fetchDeskCategoriesDetailed,
  renameCategory,
  saveCategoryOrder,
  setCategoryHidden,
  type DeskCategoryRow,
} from "@/lib/desk-api";

/**
 * The shop's categories, as he wants them: the order they appear in the nav, the
 * name customers read, and whether the section shows at all. Products keep their
 * category, so hiding a section is always reversible.
 */

function errorText(error: unknown, fallback: string): string {
  if (error instanceof DeskError) return error.message;
  return fallback;
}

const CategoriesPanel = ({ onChanged }: { onChanged: () => void }) => {
  const [rows, setRows] = useState<DeskCategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [editName, setEditName] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await fetchDeskCategoriesDetailed());
    } catch (error) {
      toast.error(errorText(error, "تعذر تحميل الأقسام."));
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addCategory = async () => {
    const name = newName.trim();
    if (!name) {
      toast.error("اكتب اسم القسم.");
      return;
    }
    setAdding(true);
    try {
      await createCategory(name);
      setNewName("");
      await load();
      onChanged();
      toast.success("القسم اتضاف.");
    } catch (error) {
      toast.error(errorText(error, "تعذر إضافة القسم."));
    } finally {
      setAdding(false);
    }
  };

  const saveName = async (slug: string) => {
    setBusySlug(slug);
    try {
      await renameCategory(slug, editName);
      setEditingSlug(null);
      await load();
      onChanged();
      toast.success("اسم القسم اتغير.");
    } catch (error) {
      toast.error(errorText(error, "تعذر تغيير الاسم."));
    } finally {
      setBusySlug(null);
    }
  };

  const toggleHidden = async (row: DeskCategoryRow) => {
    setBusySlug(row.slug);
    try {
      await setCategoryHidden(row.slug, !row.is_hidden);
      await load();
      onChanged();
      toast.success(row.is_hidden ? "القسم رجع يظهر في المتجر." : "القسم اتخبى من المتجر.");
    } catch (error) {
      toast.error(errorText(error, "تعذر تغيير ظهور القسم."));
    } finally {
      setBusySlug(null);
    }
  };

  const move = async (index: number, delta: number) => {
    const next = [...rows];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    const [row] = next.splice(index, 1);
    next.splice(target, 0, row);
    setRows(next);
    try {
      await saveCategoryOrder(next.map((item) => ({ slug: item.slug, sort_order: item.sort_order })));
      onChanged();
    } catch (error) {
      toast.error(errorText(error, "تعذر ترتيب الأقسام."));
      await load();
    }
  };

  const remove = async (row: DeskCategoryRow) => {
    if (!window.confirm(`حذف قسم "${row.name_ar}"؟`)) return;
    setBusySlug(row.slug);
    try {
      await deleteCategory(row.slug);
      await load();
      onChanged();
      toast.success("القسم اتحذف.");
    } catch (error) {
      toast.error(errorText(error, "تعذر حذف القسم."));
    } finally {
      setBusySlug(null);
    }
  };

  return (
    <div>
      <div className="bg-card border border-border rounded-2xl p-3.5 mb-4">
        <p className="text-sm font-bold mb-2">قسم جديد</p>
        <div className="flex items-center gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="اسم القسم، مثال: جرابات سامسونج"
            className="flex-1 min-h-[46px] border border-border rounded-xl px-3 bg-background outline-none focus:border-primary focus:ring-2 focus:ring-primary/15"
          />
          <button
            type="button"
            onClick={() => void addCategory()}
            disabled={adding}
            className="inline-flex items-center gap-1.5 h-[46px] px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-60"
          >
            <Plus size={14} />
            ضيف
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground mt-2">
          القسم الجديد بيظهر في آخر قائمة الأقسام، وتقدر ترتّبه من تحت.
        </p>
      </div>

      {loading && (
        <p className="text-center text-xs text-muted-foreground py-6 flex items-center justify-center gap-1.5">
          <Loader2 size={14} className="animate-spin" /> بنحمّل الأقسام...
        </p>
      )}

      <div className="space-y-2">
        {rows.map((row, index) => (
          <div key={row.slug} className="bg-card border border-border rounded-2xl p-3">
            <div className="flex items-center gap-2">
              <FolderTree size={16} className="text-muted-foreground flex-shrink-0" />
              {editingSlug === row.slug ? (
                <>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="flex-1 min-h-[40px] border border-border rounded-xl px-2.5 bg-background text-sm"
                    aria-label={`اسم القسم ${row.name_ar}`}
                  />
                  <button
                    type="button"
                    onClick={() => void saveName(row.slug)}
                    disabled={busySlug === row.slug}
                    className="h-11 sm:h-10 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-bold disabled:opacity-60"
                  >
                    حفظ
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingSlug(null)}
                    aria-label="إلغاء"
                    className="w-11 h-11 sm:w-10 sm:h-10 rounded-xl border border-border flex items-center justify-center"
                  >
                    <X size={14} />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSlug(row.slug);
                      setEditName(row.name_ar);
                    }}
                    className="flex-1 text-right text-sm font-bold text-foreground"
                  >
                    {row.name_ar}
                  </button>
                  <span className="text-[11px] text-muted-foreground tabular-price flex-shrink-0">
                    {row.products} منتج
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 mt-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="قدّم القسم"
                  onClick={() => void move(index, -1)}
                  disabled={index === 0}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg border border-border flex items-center justify-center text-sm disabled:opacity-40"
                >
                  ›
                </button>
                <button
                  type="button"
                  aria-label="أخّر القسم"
                  onClick={() => void move(index, 1)}
                  disabled={index === rows.length - 1}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg border border-border flex items-center justify-center text-sm disabled:opacity-40"
                >
                  ‹
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggleHidden(row)}
                  disabled={busySlug === row.slug}
                  className={`inline-flex items-center gap-1 h-11 sm:h-8 px-2.5 rounded-lg border text-[11px] font-bold disabled:opacity-60 ${
                    row.is_hidden
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background border-border"
                  }`}
                >
                  {row.is_hidden ? <Eye size={12} /> : <EyeOff size={12} />}
                  {row.is_hidden ? "رجّعه" : "اخفيه"}
                </button>
                <button
                  type="button"
                  aria-label="حذف القسم"
                  onClick={() => void remove(row)}
                  disabled={busySlug === row.slug}
                  className="w-11 h-11 sm:w-8 sm:h-8 rounded-lg border border-destructive/40 text-destructive flex items-center justify-center disabled:opacity-60"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {!loading && rows.length === 0 && (
        <p className="text-center text-xs text-muted-foreground py-6">مفيش أقسام لسه.</p>
      )}
    </div>
  );
};

export default CategoriesPanel;
