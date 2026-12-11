import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { ShippingRate } from "@/lib/catalog";

/**
 * The owner's shipping rate for every governorate, read once per visit and
 * shared between the cart and the checkout.
 *
 * A governorate missing from this map is a governorate with no price, which the
 * checkout shows as "confirmed with the shop" instead of a fee.
 */

let cache: Record<string, ShippingRate> | null = null;
let inflight: Promise<Record<string, ShippingRate>> | null = null;

async function fetchRates(): Promise<Record<string, ShippingRate>> {
  const { data, error } = await supabase
    .from("shipping_rates")
    .select("governorate_id, fee_egp, is_active");
  if (error) throw error;
  const map: Record<string, ShippingRate> = {};
  (data ?? []).forEach((row) => {
    const rate = row as ShippingRate;
    map[rate.governorate_id] = rate;
  });
  cache = map;
  return map;
}

export function useShippingRates() {
  const [rates, setRates] = useState<Record<string, ShippingRate> | null>(cache);
  const [loading, setLoading] = useState(cache === null);

  useEffect(() => {
    let alive = true;
    if (cache) {
      setRates(cache);
      setLoading(false);
      return;
    }
    inflight = inflight ?? fetchRates().finally(() => {
      inflight = null;
    });
    inflight
      .then((map) => {
        if (!alive) return;
        setRates(map);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setRates({});
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { rates, loading };
}
