import { useContext } from "react";
import { Lang, useText } from "./lang";
import { fmt, numeric, type Draft, type Product, type Result } from "./data";

export function Field({
  k,
  d,
  set,
  options,
}: {
  k: string;
  d: Draft;
  set: (p: Draft) => void;
  options?: string[];
}) {
  const t = useText();
  return (
    <label>
      {t(k)}
      {options ? (
        <select
          aria-label={t(k)}
          value={d[k]}
          onChange={(e) => set({ ...d, [k]: e.target.value })}
        >
          {options.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      ) : (
        <input
          value={d[k] ?? ""}
          type={numeric.includes(k) ? "number" : "text"}
          min="0"
          step={k.endsWith("rate") || k === "target_margin" ? "0.0001" : "0.01"}
          max={k.endsWith("rate") || k === "target_margin" ? 100 : undefined}
          onChange={(e) => set({ ...d, [k]: e.target.value })}
        />
      )}
    </label>
  );
}
export function Badge({ status }: { status: string }) {
  const t = useText();
  return <span className={"badge " + status}>{t(status)}</span>;
}
export function Notice({ value }: { value?: string }) {
  const t = useText();
  return (
    <p role={value ? "alert" : "status"} className={value ? "alert" : "muted"}>
      {value ?? t("Loading…")}
    </p>
  );
}
export function useFormat(currency: string) {
  const lang = useContext(Lang);
  return (v: string | number | null, pct = false) =>
    v === null
      ? "—"
      : fmt(v, lang, pct ? undefined : currency) + (pct ? "%" : "");
}
export function Metrics({
  r,
  currency,
  keys,
}: {
  r: Result;
  currency: string;
  keys: (keyof Result)[];
}) {
  const f = useFormat(currency),
    t = useText();
  return (
    <dl>
      {keys.map((k) => (
        <div key={k}>
          <dt>{t(k)}</dt>
          <dd>
            {r[k] == null &&
            ["break_even", "margin_price", "target_price"].includes(k)
              ? t("Not attainable")
              : f(r[k] as string | null, ["margin", "roi"].includes(k))}
          </dd>
        </div>
      ))}
    </dl>
  );
}
export function Choice({
  rows,
  choose,
}: {
  rows: Product[];
  choose: (p: Product) => void;
}) {
  const t = useText();
  return (
    <label>
      {t("Select product")}
      <select
        value=""
        onChange={(e) => {
          const p = rows.find((r) => String(r.id) === e.target.value);
          if (p) choose(p);
        }}
      >
        <option value="">{t("Current product inputs")}</option>
        {rows.map((p) => (
          <option key={p.id} value={p.id}>
            {p.product_name} · {p.sku}
          </option>
        ))}
      </select>
    </label>
  );
}
