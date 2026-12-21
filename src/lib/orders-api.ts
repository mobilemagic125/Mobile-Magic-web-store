// Order recording for the storefront.
//
// Checkout never writes the order itself: `orders` and `order_items` have RLS on
// with no policy for the browser. It calls the `place-order` edge function,
// which re-reads every price and stock figure from the products table and
// writes with the service role key. So the total the customer pays is the one
// the database says, not the one the cart snapshot says.
import { supabase } from "@/integrations/supabase/client";
import type { CartItem } from "@/contexts/CartContext";

export interface PlaceOrderCustomer {
  name: string;
  phone: string;
  alt_phone: string;
  governorate: string;
  address: string;
  notes: string;
}

export interface PlaceOrderResult {
  ok: true;
  reference: string;
  subtotal: number;
  shipping: number;
  total: number;
  createdAt: string | null;
  duplicated: boolean;
}

export type PlaceOrderOutcome =
  | { status: "recorded"; order: PlaceOrderResult }
  | { status: "rejected"; message: string; code?: string }
  | { status: "failed"; message: string; code?: string };

function newClientToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `t-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** One token per checkout attempt, reused on retry so a repeat cannot double-order. */
export function createCheckoutToken(): string {
  return newClientToken();
}

function toLines(items: CartItem[]) {
  return items.map((item) => ({ sku: item.product.sku, quantity: item.quantity }));
}

/**
 * Sends the order to the server. `rejected` means the server refused the cart
 * (price or stock changed) and the customer should fix it; `failed` means we
 * could not reach the server at all.
 */
export async function placeOrder(
  customer: PlaceOrderCustomer,
  items: CartItem[],
  clientToken: string,
  turnstileToken?: string | null,
): Promise<PlaceOrderOutcome> {
  try {
    const { data, error } = await supabase.functions.invoke("place-order", {
      body: {
        client_token: clientToken,
        customer,
        items: toLines(items),
        turnstile_token: turnstileToken ?? null,
      },
    });

    if (error) {
      // FunctionsHttpError carries the response, which holds our Arabic message.
      const context = (error as { context?: Response }).context;
      if (context && typeof context.json === "function") {
        try {
          const body = (await context.json()) as { error?: string; ok?: boolean; code?: string };
          if (body?.error) {
            return context.status >= 400 && context.status < 500
              ? { status: "rejected", message: body.error, code: body.code }
              : { status: "failed", message: body.error, code: body.code };
          }
        } catch {
          // fall through to the generic message
        }
      }
      return { status: "failed", message: "تعذر الوصول للسيرفر." };
    }

    const result = data as
      | {
          ok?: boolean;
          reference?: string;
          subtotal?: number;
          shipping?: number;
          total?: number;
          created_at?: string | null;
          duplicated?: boolean;
        }
      | null;

    if (!result?.ok || !result.reference) {
      return { status: "failed", message: "رد غير متوقع من السيرفر." };
    }

    return {
      status: "recorded",
      order: {
        ok: true,
        reference: result.reference,
        subtotal: Number(result.subtotal ?? 0),
        shipping: Number(result.shipping ?? 0),
        total: Number(result.total ?? 0),
        createdAt: result.created_at ?? null,
        duplicated: Boolean(result.duplicated),
      },
    };
  } catch {
    return { status: "failed", message: "تعذر الوصول للسيرفر." };
  }
}
