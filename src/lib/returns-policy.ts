/**
 * The exchange and return policy, in one place.
 *
 * The returns page and the chat assistant both quote these exact sentences, so
 * a customer never reads one wording on the page and a different one in the
 * chat. Nothing here may be reworded without the owner's word: it is the
 * statutory wording under Egyptian consumer law 181/2018.
 */
export const RETURNS_LAW_LINE =
  "بنشتغل بقانون حماية المستهلك المصري رقم 181 لسنة 2018، ودي حقوقك عندنا بالظبط.";

export const RETURN_RIGHTS = [
  {
    title: "14 يوم من غير سبب",
    body: "من يوم ما تستلم الشحنة، عندك 14 يوم تستبدل المنتج أو ترجّعه وتاخد فلوسك، من غير ما تذكر أي سبب، ومن غير أي مصاريف عليك.",
  },
  {
    title: "عيب أو منتج غير مطابق: 30 يوم",
    body: "لو المنتج فيه عيب، أو مش مطابق للمواصفات أو للغرض اللي اشتريته عشانه، عندك 30 يوم من الاستلام تستبدله أو ترجّعه وتاخد فلوسك، من غير أي تكلفة إضافية عليك. بنستبدل أو بنرد المبلغ خلال أسبوع من ما تبلغنا، وبنرد الفلوس بنفس طريقة الدفع اللي دفعت بيها.",
  },
] as const;

export const RETURN_EXCEPTIONS = [
  "لو طبيعة المنتج أو خصائصه أو طريقة تغليفه تمنع استبداله أو رجوعه، أو يستحيل ترجيعه للحالة اللي كان عليها وقت البيع.",
  "السلع الاستهلاكية سريعة التلف.",
  "لو المنتج مش بنفس الحالة اللي كان عليها وقت البيع، بسبب منك.",
  "المنتجات اللي بتتصنع بمواصفات خاصة طلبتها، وكانت مطابقة للمواصفات دي.",
  "الكتب والصحف والمجلات والبرامج المعلوماتية وما يشبهها.",
  "حالات تانية حددتها اللائحة التنفيذية، زي الحلي والمجوهرات، والملابس الداخلية وفساتين الزفاف لو اتشالت أغلفتها.",
] as const;

export const RETURN_EXCEPTIONS_CLOSING = "دي الاستثناءات اللي في القانون، ومفيش استثناءات تانية من عندنا.";
