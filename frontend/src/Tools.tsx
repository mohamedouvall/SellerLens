import { useState } from "react";
import { Calculator, ArrowUpRight } from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Line,
  ReferenceLine,
} from "recharts";
import { Badge, Choice, Field, Metrics, Notice, useFormat } from "./common";
import {
  currencies,
  draftOf,
  fees,
  quote,
  useQuery,
  type Draft,
  type Market,
  type Product,
  type Result,
} from "./data";
import { useText } from "./lang";

type Props = { d: Draft; set: (p: Draft) => void; markets: Market[] };
export function CalculatorPage({
  d,
  set,
  markets,
  save,
  busy,
}: { save: () => void; busy: boolean } & Props) {
  const t = useText(),
    f = useFormat(d.currency);
  const { data: r, error } = useQuery<Result>(
    "calculations/profit",
    0,
    quote(d),
  );
  const profile = markets.find(
    (m) => m.name === d.marketplace && m.currency === d.currency,
  );
  return (
    <div className="split">
      <section>
        <div className="panel">
          <h2>{t("Product details")}</h2>
          <div className="grid">
            {[
              "product_name",
              "sku",
              "category",
              "currency",
              "marketplace",
              "selling_price",
            ].map((k) => (
              <Field
                key={k}
                k={k}
                d={d}
                set={set}
                options={
                  k === "currency"
                    ? currencies
                    : k === "marketplace"
                      ? markets.map((m) => m.name)
                      : undefined
                }
              />
            ))}
          </div>
          {profile && (
            <button
              className="link"
              onClick={() =>
                set({
                  ...d,
                  ...Object.fromEntries(fees.map((k) => [k, profile[k]])),
                })
              }
            >
              {t("Apply profile defaults")}
            </button>
          )}
        </div>
        <div className="panel">
          <h2>{t("Per-sale costs")}</h2>
          <div className="grid">
            {[
              "product_cost",
              ...fees,
              "packaging_cost",
              "return_cost",
              "discount_rate",
            ].map((k) => (
              <Field key={k} {...{ k, d, set }} />
            ))}
          </div>
        </div>
        <div className="panel">
          <h2>{t("Price targets")}</h2>
          <div className="grid">
            {["target_profit", "target_margin"].map((k) => (
              <Field key={k} {...{ k, d, set }} />
            ))}
          </div>
        </div>
      </section>
      <aside className="panel estimate">
        <div className="section-title">
          <Calculator size={19} />
          <h2>{t("Live estimate")}</h2>
        </div>
        {r ? (
          <>
            <div className={"profit-box " + r.status}>
              <small>{t("Estimated profit before income tax")}</small>
              <strong>{f(r.profit)}</strong>
              <Badge status={r.status} />
            </div>
            {r.status === "loss" && (
              <p className="alert">{t("Unprofitable at this price")}</p>
            )}
            <Metrics
              r={r}
              currency={d.currency}
              keys={[
                "revenue",
                "commission",
                "processing",
                "expenses",
                "margin",
                "roi",
                "break_even",
                "target_price",
                "margin_price",
              ]}
            />
            {[r.break_even, r.target_price, r.margin_price].includes(null) && (
              <p>
                {t(
                  "Change the discount or fee rates to make this target attainable.",
                )}
              </p>
            )}
          </>
        ) : (
          <Notice value={error} />
        )}
        <p className="muted">{t("Tax-exclusive amounts per unit")}</p>
        <button className="primary full" disabled={!r || busy} onClick={save}>
          {t("Save product")}
        </button>
      </aside>
    </div>
  );
}
export function Compare({
  rows,
  d,
  set,
}: {
  rows: Product[];
  d: Draft;
  set: (p: Draft) => void;
}) {
  const t = useText(),
    f = useFormat(d.currency);
  const { data, error } = useQuery<
    (Result & { marketplace: string; selling_price: string })[]
  >("marketplaces/compare", 0, quote(d));
  return (
    <>
      <div className="panel toolbar">
        <Choice rows={rows} choose={(p) => set(draftOf(p))} />
        <Field k="currency" d={d} set={set} options={currencies} />
        <Field k="selling_price" d={d} set={set} />
        <Field k="product_cost" d={d} set={set} />
      </div>
      <div className="panel">
        <h2>{d.product_name || t("Marketplace comparison")}</h2>
        <p>
          {t(
            "Same-currency profiles only. Demand and sales volume may differ.",
          )}
        </p>
        {data?.length ? (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    "marketplace",
                    "selling_price",
                    "expenses",
                    "profit",
                    "margin",
                    "break_even",
                  ].map((k) => (
                    <th key={k}>{t(k)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((r) => (
                  <tr key={r.marketplace}>
                    <td>
                      {r.marketplace}
                      {r.profit === data[0].profit && (
                        <small className="positive">
                          {t("Highest estimated profit")}
                        </small>
                      )}
                    </td>
                    {[
                      r.selling_price,
                      r.expenses,
                      r.profit,
                      f(r.margin, true),
                      r.break_even,
                    ].map((v, i) => (
                      <td key={i}>{i === 3 ? v : f(v)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : data ? (
          <p>
            {t("No comparable profiles")}.{" "}
            {t("Create a profile in this currency in Settings.")}
          </p>
        ) : (
          <Notice value={error} />
        )}
      </div>
    </>
  );
}
export function Simulator({
  initial,
  rows,
}: {
  initial: Draft;
  rows: Product[];
}) {
  const [base, baseline] = useState(initial),
    [s, set] = useState(initial);
  const { data, error } = useQuery<{
    result: Result;
    baseline: Result;
    reduction: string | null;
    curve: { discount_rate: number; profit: string }[];
  }>("calculations/discount", 0, { baseline: quote(base), scenario: quote(s) });
  const t = useText(),
    f = useFormat(s.currency);
  return (
    <div className="split">
      <div className="panel">
        <h2>{t("Scenario")}</h2>
        <Choice
          rows={rows}
          choose={(p) => {
            const x = draftOf(p);
            baseline(x);
            set(x);
          }}
        />
        <p className="muted">
          {base.product_name || t("Current draft")} · {base.currency}
        </p>
        <div className="grid">
          {[
            "selling_price",
            "discount_rate",
            "commission_rate",
            "shipping_cost",
            "product_cost",
            "advertising_cost",
            "target_margin",
          ].map((k) => (
            <Field key={k} k={k} d={s} set={set} />
          ))}
        </div>
      </div>
      <div>
        {data ? (
          <>
            <div className="panel">
              <div className="section-title">
                <ArrowUpRight />
                <h2>{t("Profit change")}</h2>
              </div>
              <dl>
                <div>
                  <dt>{t("Baseline")}</dt>
                  <dd>{f(data.baseline.profit)}</dd>
                </div>
              </dl>
              <Metrics
                r={data.result}
                currency={s.currency}
                keys={["profit", "margin", "break_even", "margin_price"]}
              />
              <dl>
                <div>
                  <dt>{t("Profit reduction (%)")}</dt>
                  <dd>{f(data.reduction, true)}</dd>
                </div>
              </dl>
            </div>
            <div className="panel">
              <h2>{t("Profit across discount levels")}</h2>
              <ResponsiveContainer width="100%" height={220}>
                <LineChart
                  data={data.curve.map((p) => ({
                    ...p,
                    profit: Number(p.profit),
                  }))}
                  margin={{ left: 0, right: 12, top: 18, bottom: 8 }}
                >
                  <CartesianGrid vertical={false} />
                  <XAxis dataKey="discount_rate" unit="%" />
                  <YAxis width={48} />
                  <Tooltip formatter={(v) => [f(Number(v)), t("profit")]} />
                  <ReferenceLine
                    y={0}
                    stroke="#a95c32"
                    strokeDasharray="4 3"
                    label={{
                      value: t("Break-even"),
                      position: "insideBottomRight",
                    }}
                  />
                  <Line
                    dataKey="profit"
                    stroke="#08765d"
                    dot={false}
                    strokeWidth={3}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </>
        ) : (
          <Notice value={error} />
        )}
      </div>
    </div>
  );
}
