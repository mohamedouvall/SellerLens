import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import {
  api,
  currencies,
  fees,
  type Draft,
  type Market,
  type Pref,
  type Product,
} from "./data";
import { Field } from "./common";
import { useText } from "./lang";

type Run = (task: () => Promise<void>) => void;
type Row = {
  data: Draft;
  error: string | null;
  duplicate: boolean;
  line: number;
  result?: { profit: string };
  excluded?: boolean;
};
export function Exchange({
  rows,
  currency,
  run,
  refresh,
  hasDemo,
  busy,
}: {
  rows: Product[];
  currency: string;
  run: Run;
  refresh: () => void;
  hasDemo: boolean;
  busy: boolean;
}) {
  const t = useText(),
    [preview, set] = useState<Row[]>([]),
    [mode, policy] = useState("skip"),
    [summary, done] = useState<Record<string, number>>(),
    [kind, report] = useState("products"),
    [selected, choose] = useState("");
  const path = "/api/v1/exports/",
    id = rows.some((p) => String(p.id) === selected) ? selected : rows[0]?.id;
  const url =
    kind === "comparison"
      ? path + "comparison?product_id=" + id
      : path + "products?kind=" + kind + "&currency=" + currency;
  return (
    <>
      <section className="panel">
        <div className="section-title">
          <Upload size={20} />
          <h2>{t("Import product data")}</h2>
        </div>
        <div className="upload">
          <FileSpreadsheet size={32} />
          <label>
            {t("Choose CSV or Excel file")}
            <input
              disabled={busy}
              type="file"
              accept=".csv,.xlsx"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                e.target.value = "";
                set([]);
                done(undefined);
                run(async () => {
                  const form = new FormData();
                  form.append("file", file);
                  const p = await api<{ rows: Row[] }>(
                    "imports/preview",
                    "POST",
                    form,
                  );
                  set(p.rows.map((r) => ({ ...r, excluded: !!r.error })));
                });
              }}
            />
          </label>
          <small>CSV / XLSX · 2 MiB · 2,000</small>
        </div>
        <div className="actions">
          <span>{t("Download template")}</span>
          {["csv", "xlsx"].map((ext) => (
            <a key={ext} href={path + "products?kind=template&format=" + ext}>
              {ext.toUpperCase()}
            </a>
          ))}
        </div>
      </section>
      {preview.length > 0 && (
        <div className="panel">
          <h2>{t("Import preview")}</h2>
          <p>{t("Review selected rows before saving.")}</p>
          <table>
            <thead>
              <tr>
                {["Select", "sku", "product_name", "profit", "Status"].map(
                  (k) => (
                    <th key={k}>{t(k)}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {preview.map((r, i) => (
                <tr key={r.line}>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={t("Select") + " " + r.line}
                      checked={!r.excluded}
                      disabled={!!r.error}
                      onChange={() =>
                        set(
                          preview.map((x, j) =>
                            i === j ? { ...x, excluded: !x.excluded } : x,
                          ),
                        )
                      }
                    />
                  </td>
                  <td>{r.data.sku}</td>
                  <td>{r.data.product_name}</td>
                  <td>
                    {r.result?.profit} {r.data.currency}
                  </td>
                  <td>{r.error || (r.duplicate ? t("Duplicate SKU") : "✓")}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="toolbar">
            <select
              aria-label={t("Duplicate SKU")}
              value={mode}
              onChange={(e) => policy(e.target.value)}
            >
              <option value="skip">{t("Skip duplicates")}</option>
              <option value="replace">{t("Replace duplicates")}</option>
            </select>
            <button
              className="primary"
              disabled={busy || !preview.some((r) => !r.excluded)}
              onClick={() => {
                if (
                  hasDemo &&
                  !confirm(
                    t("Confirm new real products alongside demo records?"),
                  )
                )
                  return;
                run(async () => {
                  done(
                    await api("imports/confirm", "POST", {
                      duplicates: mode,
                      rows: preview
                        .filter((r) => !r.excluded)
                        .map((r) => r.data),
                    }),
                  );
                  set([]);
                  refresh();
                });
              }}
            >
              {t("Confirm import")}
            </button>
          </div>
        </div>
      )}
      {summary && (
        <div className="notice" role="status">
          {Object.entries(summary)
            .map(
              ([k, v]) => t(k.charAt(0).toUpperCase() + k.slice(1)) + " " + v,
            )
            .join(" · ")}
        </div>
      )}
      <section className="panel">
        <div className="section-title">
          <Download size={20} />
          <h2>{t("Reports")}</h2>
        </div>
        <div className="toolbar">
          <select
            aria-label={t("Reports")}
            value={kind}
            onChange={(e) => report(e.target.value)}
          >
            {["products", "loss", "comparison"].map((k) => (
              <option key={k} value={k}>
                {t(k)}
              </option>
            ))}
          </select>
          {kind === "comparison" && (
            <select
              aria-label={t("Select product")}
              value={id ?? ""}
              onChange={(e) => choose(e.target.value)}
            >
              {rows.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.product_name}
                </option>
              ))}
            </select>
          )}
          {(kind !== "comparison" || id) &&
            ["csv", "xlsx"].map((ext) => (
              <a className="button" key={ext} href={url + "&format=" + ext}>
                <Download size={14} />
                {ext.toUpperCase()}
              </a>
            ))}
        </div>
      </section>
    </>
  );
}
export function Settings({
  prefs,
  markets,
  run,
  refresh,
  reset,
  busy,
}: {
  prefs: Pref;
  markets: Market[];
  run: Run;
  refresh: () => void;
  reset: () => void;
  busy: boolean;
}) {
  const t = useText(),
    [s, set] = useState(prefs),
    [id, select] = useState(""),
    empty = {
      name: "",
      currency: prefs.default_currency,
      ...Object.fromEntries(fees.map((k) => [k, "0"])),
    },
    [profile, edit] = useState<Draft>(empty);
  return (
    <>
      <section className="panel">
        <h2>{t("Preferences")}</h2>
        <div className="grid">
          <label>
            {t("Language")}
            <select
              aria-label={t("Language")}
              value={s.language}
              onChange={(e) => set({ ...s, language: e.target.value })}
            >
              <option value="en">English</option>
              <option value="tr">Türkçe</option>
            </select>
          </label>
          <label>
            {t("Default currency")}
            <select
              aria-label={t("Default currency")}
              value={s.default_currency}
              onChange={(e) => set({ ...s, default_currency: e.target.value })}
            >
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label>
            {t("Minimum margin (%)")}
            <input
              type="number"
              min="0"
              max="100"
              value={s.minimum_profit_margin}
              onChange={(e) =>
                set({ ...s, minimum_profit_margin: e.target.value })
              }
            />
          </label>
        </div>
        <button
          disabled={busy}
          className="primary"
          onClick={() =>
            run(async () => {
              await api("settings", "PUT", s);
              refresh();
            })
          }
        >
          {t("Save")}
        </button>
      </section>
      <section className="panel">
        <h2>{t("Marketplace profiles")}</h2>
        <p>{t("Illustrative starting profiles. Enter your own fees.")}</p>
        <label>
          {t("marketplace")}
          <select
            aria-label={t("marketplace")}
            value={id}
            onChange={(e) => {
              select(e.target.value);
              const m = markets.find((m) => String(m.id) === e.target.value);
              edit(
                m
                  ? Object.fromEntries(
                      ["name", "currency", ...fees].map((k) => [k, m[k]]),
                    )
                  : empty,
              );
            }}
          >
            <option value="">{t("New profile")}</option>
            {markets.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <div className="grid">
          {(id ? ["currency", ...fees] : ["name", "currency", ...fees]).map(
            (k) => (
              <Field
                key={k}
                k={k}
                d={profile}
                set={edit}
                options={k === "currency" ? currencies : undefined}
              />
            ),
          )}
        </div>
        <button
          disabled={busy}
          className="primary"
          onClick={() =>
            run(async () => {
              await api(
                "marketplaces" + (id ? "/" + id : ""),
                id ? "PUT" : "POST",
                profile,
              );
              refresh();
            })
          }
        >
          {t("Save")}
        </button>
      </section>
      <section className="panel">
        <h2>{t("Demo data")}</h2>
        <button disabled={busy} onClick={reset}>
          {t("Remove demo products")}
        </button>
      </section>
    </>
  );
}
