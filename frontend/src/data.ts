import { useEffect, useState } from "react";

export const currencies = ["TRY", "USD", "EUR", "MRU"];
export const fees = [
  "commission_rate",
  "payment_processing_rate",
  "fixed_transaction_fee",
  "shipping_cost",
  "advertising_cost",
  "other_costs",
];
export const numeric = [
  "selling_price",
  "product_cost",
  "packaging_cost",
  "return_cost",
  "discount_rate",
  "target_profit",
  "target_margin",
  ...fees,
];
export type Draft = Record<string, string>;
export type Result = {
  revenue: string;
  commission: string;
  processing: string;
  expenses: string;
  profit: string;
  margin: string | null;
  roi: string | null;
  break_even: string | null;
  target_price: string | null;
  margin_price: string | null;
  breakdown: Draft;
  status: string;
};
export type Product = {
  id: number;
  demo: boolean;
  result: Result;
  created_at: string;
} & {
  sku: string;
  product_name: string;
  category: string;
  currency: string;
  marketplace: string;
  selling_price: string;
};
export type Market = Draft & { id: string };
export type Pref = {
  language: string;
  default_currency: string;
  minimum_profit_margin: string;
};
export const blank = (currency: string): Draft => ({
  ...Object.fromEntries(numeric.map((k) => [k, "0"])),
  target_margin: "20",
  currency,
  sku: "",
  product_name: "",
  category: "",
  marketplace: "Trendyol",
});
export const quote = (p: Draft) =>
  Object.fromEntries([...numeric, "currency"].map((k) => [k, p[k]]));
export const draftOf = (p: Product): Draft =>
  Object.fromEntries(
    Object.keys(blank(p.currency)).map((k) => [
      k,
      String(p[k as keyof Product]),
    ]),
  );
export const fmt = (
  v: string | number | null,
  lang: string,
  currency?: string,
) =>
  v == null
    ? "—"
    : new Intl.NumberFormat(lang, {
        ...(currency ? { style: "currency", currency } : {}),
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(v));
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch("/api/v1/" + path, {
    method,
    signal,
    headers: body && !form ? { "Content-Type": "application/json" } : undefined,
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(
      Array.isArray(e.detail)
        ? e.detail
            .map(
              (v: { loc: string[]; msg: string }) =>
                v.loc.slice(1).join(".") + " • " + v.msg,
            )
            .join("\n")
        : String(e.detail),
    );
  }
  return res.status === 204 ? (undefined as T) : res.json();
}
export function useQuery<T>(path: string, revision = 0, body?: unknown) {
  const payload = JSON.stringify(body);
  const [state, set] = useState<{ data?: T; error?: string; key?: string }>({});
  const key = JSON.stringify([path, payload, revision]);
  useEffect(() => {
    const ctrl = new AbortController();
    const timer = setTimeout(
      () => {
        api<T>(
          path,
          payload ? "POST" : "GET",
          payload ? JSON.parse(payload) : undefined,
          ctrl.signal,
        )
          .then((data) => set({ data, key }))
          .catch((e) => {
            if (!ctrl.signal.aborted) set({ error: e.message, key });
          });
      },
      payload ? 120 : 0,
    );
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [path, payload, revision, key]);
  return state.key === key ? state : {};
}
