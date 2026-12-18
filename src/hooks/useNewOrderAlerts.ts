import { useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { NewOrderAlert } from "@/lib/order-alerts";

/**
 * Watches for orders arriving while the desk is open.
 *
 * Realtime does the work: the page subscribes to inserts on `orders` and the
 * database only sends the rows the signed-in owner may read. A slow check runs
 * behind it, because a realtime connection can drop without saying so and a
 * missed order is worse than one extra request a minute.
 */

interface Options {
  enabled: boolean;
  onNewOrder: (order: NewOrderAlert) => void;
}

interface OrderPayload {
  reference?: string;
  customer_name?: string;
  governorate?: string | null;
  total_egp?: number | string;
  created_at?: string;
}

const FIELDS = "reference,customer_name,governorate,total_egp,created_at";

function toAlert(row: OrderPayload): NewOrderAlert | null {
  const reference = (row.reference ?? "").trim();
  if (!reference) return null;
  return {
    reference,
    customerName: row.customer_name ?? "",
    governorate: row.governorate ?? null,
    total: Number(row.total_egp ?? 0),
    createdAt: row.created_at ?? "",
  };
}

export function useNewOrderAlerts({ enabled, onNewOrder }: Options): void {
  const seen = useRef<Set<string>>(new Set());
  const handler = useRef(onNewOrder);
  handler.current = onNewOrder;

  useEffect(() => {
    if (!enabled) return;

    const announce = (row: OrderPayload) => {
      const alert = toAlert(row);
      if (!alert || seen.current.has(alert.reference)) return;
      seen.current.add(alert.reference);
      handler.current(alert);
    };

    // Orders already on the desk when he opens it are not news.
    const baseline = async () => {
      const { data } = await supabase
        .from("orders")
        .select(FIELDS)
        .order("created_at", { ascending: false })
        .limit(5);
      for (const row of (data ?? []) as OrderPayload[]) {
        const alert = toAlert(row);
        if (alert) seen.current.add(alert.reference);
      }
    };
    void baseline();

    const channel = supabase
      .channel("desk-new-orders")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "orders" },
        (payload) => announce(payload.new as OrderPayload),
      )
      .subscribe();

    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void supabase
        .from("orders")
        .select(FIELDS)
        .order("created_at", { ascending: false })
        .limit(3)
        .then(({ data }) => {
          for (const row of (data ?? []) as OrderPayload[]) announce(row);
        });
    }, 60_000);

    return () => {
      window.clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [enabled]);
}
