import { useState } from "react";
import {
  ArrowUpRight,
  Box,
  CircleDollarSign,
  Copy,
  Layers3,
  Pencil,
  Percent,
  TrendingDown,
  Trash2,
} from "lucide-react";
import {
  BarChart,
  LineChart,
  Line,
  Bar,
  Cell,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
} from "recharts";
import { Badge, Notice, useFormat } from "./common";
import { draftOf, quote, type Product, useQuery } from "./data";
import { useText } from "./lang";

type Action = (a: string, p: Product) => void;
function PriceChart({ rows }: { rows: Product[] }) {
  const [id, select] = useState<number>();
  const p = rows.find((row) => row.id === id) ?? rows[0];
  const t = useText(),
    f = useFormat(p.currency);
  const { data, error } = useQuery<{ selling_price: string; profit: string }[]>(
    "calculations/price-curve",
    0,
    quote(draftOf(p)),
  );
  return (
    <section className="panel">
      <div className="bar">
        <h2>{t("Profit by selling price")}</h2>
        <select
          aria-label={t("Select product")}
          value={p.id}
          onChange={(e) => select(Number(e.target.value))}
        >
          {rows.map((row) => (
            <option key={row.id} value={row.id}>
              {row.product_name}
            </option>
          ))}
        </select>
      </div>
      {data ? (
        <ResponsiveContainer width="100%" height={230}>
          <LineChart
            data={data.map((row) => ({
              price: Number(row.selling_price),
              profit: Number(row.profit),
            }))}
            margin={{ left: 10, right: 24, top: 12, bottom: 8 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 4" />
            <XAxis
              type="number"
              dataKey="price"
              domain={["dataMin", "dataMax"]}
              unit={" " + p.currency}
            />
            <YAxis />
            <Tooltip
              labelFormatter={(v) => t("selling_price") + " " + f(Number(v))}
              formatter={(v) => [f(Number(v)), t("profit")]}
            />
            <ReferenceLine
              y={0}
              stroke="#916648"
              strokeDasharray="4 3"
              label={{ value: t("Break-even"), position: "insideBottomRight" }}
            />
            <Line
              dataKey="profit"
              stroke="#08765d"
              strokeWidth={3}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      ) : (
        <Notice value={error} />
      )}
    </section>
  );
}
function Table({
  rows,
  currency,
  act,
}: {
  rows: Product[];
  currency: string;
  act?: Action;
}) {
  const t = useText(),
    f = useFormat(currency);
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              "Product",
              "marketplace",
              "selling_price",
              "profit",
              "margin",
              "Status",
              ...(act ? ["Actions"] : []),
            ].map((k) => (
              <th key={k}>{t(k)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((p) => (
            <tr key={p.id}>
              <td>
                <b>{p.product_name}</b>
                <small>
                  {p.sku}
                  {p.demo ? " · " + t("Illustrative demo") : ""}
                </small>
              </td>
              <td>{p.marketplace}</td>
              <td>{f(p.selling_price)}</td>
              <td
                className={p.result.status === "loss" ? "negative" : "positive"}
              >
                {f(p.result.profit)}
              </td>
              <td>{f(p.result.margin, true)}</td>
              <td>
                <Badge status={p.result.status} />
              </td>
              {act && (
                <td>
                  <div className="actions">
                    {[
                      [Pencil, "Edit"],
                      [Copy, "Duplicate"],
                      [Trash2, "Delete"],
                    ].map(([icon, a]) => {
                      const Icon = icon as typeof Pencil;
                      return (
                        <button
                          key={String(a)}
                          aria-label={t(String(a)) + " " + p.product_name}
                          title={t(String(a))}
                          onClick={() => act(String(a), p)}
                        >
                          <Icon size={15} />
                        </button>
                      );
                    })}
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
type Summary = {
  count: number;
  profitable: number;
  loss: number;
  average_margin: string | null;
  distribution: Record<string, number>;
  mean_costs: Record<string, string>;
};
const shades = [
  "#097858",
  "#5b9b86",
  "#224d5e",
  "#83b7a1",
  "#efa867",
  "#8b879f",
  "#58929f",
  "#bac9c0",
  "#94965b",
];
export function Dashboard({
  rows,
  currency,
  revision,
  go,
  demo,
  empty,
}: {
  rows: Product[];
  currency: string;
  revision: number;
  go: () => void;
  demo: () => void;
  empty: boolean;
}) {
  const t = useText(),
    f = useFormat(currency);
  const { data: s, error } = useQuery<Summary>(
    "analytics/summary?currency=" + currency,
    revision,
  );
  if (!s) return <Notice value={error} />;
  const costs = Object.entries(s.mean_costs)
    .filter(([, v]) => Number(v) > 0)
    .sort((a, b) => Number(b[1]) - Number(a[1]))
    .map(([k, v]) => ({ name: t(k), value: Number(v) }));
  const sorted = rows
    .filter((p) => p.result.margin !== null)
    .sort((a, b) => Number(b.result.margin) - Number(a.result.margin));
  const marketNames = [...new Set(rows.map((p) => p.marketplace))];
  return (
    <>
      <div className="kpis">
        {[
          [Box, "Total products", s.count],
          [CircleDollarSign, "Profitable products", s.profitable],
          [TrendingDown, "Loss-making products", s.loss],
          [Percent, "Average margin", f(s.average_margin, true)],
        ].map(([icon, k, v], i) => {
          const Icon = icon as typeof Box;
          return (
            <div key={String(k)}>
              <span className={"stat-icon s" + i}>
                <Icon size={18} />
              </span>
              <span>{t(String(k))}</span>
              <strong>{v as string}</strong>
            </div>
          );
        })}
      </div>
      {!rows.length ? (
        <div className="panel empty">
          <Layers3 size={42} />
          <h2>
            {t(
              empty ? "Your catalog is empty" : "No products in this currency",
            )}
          </h2>
          <p>{t("Add your first product or explore fictional sample data.")}</p>
          {empty && (
            <button onClick={demo}>{t("Load illustrative demo")}</button>
          )}
        </div>
      ) : (
        <>
          <div className="charts">
            <section className="panel">
              <h2>{t("Profit per product")}</h2>
              <p className="muted">
                {t("Estimated profit before income tax")} · {currency}
              </p>
              <ResponsiveContainer width="100%" height={234}>
                <BarChart
                  data={rows.slice(0, 10).map((r) => ({
                    name: r.product_name,
                    sku: r.sku,
                    profit: Number(r.result.profit),
                  }))}
                  margin={{ left: -12, right: 10, top: 10, bottom: 4 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 4" />
                  <XAxis dataKey="sku" tickLine={false} axisLine={false} />
                  <YAxis tickLine={false} axisLine={false} />
                  <Tooltip
                    labelFormatter={(sku) =>
                      rows.find((p) => p.sku === sku)?.product_name ?? sku
                    }
                    formatter={(v) => [f(Number(v)), t("profit")]}
                  />
                  <ReferenceLine y={0} stroke="#869d98" />
                  <Bar
                    dataKey="profit"
                    maxBarSize={38}
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  >
                    {rows.slice(0, 10).map((r) => (
                      <Cell
                        key={r.id}
                        fill={
                          r.result.status === "loss" ? "#c16b61" : "#118266"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </section>
            <section className="panel">
              <h2>{t("Average cost per unit")}</h2>
              <div className="donut">
                <ResponsiveContainer width="48%" height={165}>
                  <PieChart>
                    <Pie
                      data={costs}
                      dataKey="value"
                      innerRadius="57%"
                      outerRadius="88%"
                      isAnimationActive={false}
                    >
                      {costs.map((c, i) => (
                        <Cell key={c.name} fill={shades[i]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => f(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
                <div>
                  {costs.length
                    ? costs.map((x, i) => (
                        <div className="legend" key={x.name}>
                          <i style={{ background: shades[i] }} />
                          {x.name}
                          <b>{f(x.value)}</b>
                        </div>
                      ))
                    : t("No cost data")}
                </div>
              </div>
            </section>
          </div>
          <div className="panel">
            <div className="bar">
              <h2>{t("Recent products")}</h2>
              <button className="link" onClick={go}>
                {t("View products")} <ArrowUpRight size={15} />
              </button>
            </div>
            <Table rows={rows.slice(0, 5)} currency={currency} />
          </div>
          <PriceChart rows={rows} />
          <div className="tiles">
            <div className="panel">
              <h2>{t("Profitability distribution")}</h2>
              {["profitable", "low", "even", "loss"].map((k) => (
                <div key={k} className="dist">
                  <Badge status={k} />
                  <meter
                    aria-label={t(k)}
                    value={s.distribution[k] || 0}
                    max={s.count}
                  />
                  <b>{s.distribution[k] || 0}</b>
                </div>
              ))}
            </div>
            <div className="panel">
              <h2>{t("Margin ranking")}</h2>
              {[sorted[0], sorted.at(-1)].map(
                (p, i) =>
                  p && (
                    <p key={i}>
                      <small>{t(i ? "Lowest" : "Highest")}</small>
                      {p.product_name} <b>{f(p.result.margin, true)}</b>
                    </p>
                  ),
              )}
              {s.loss > 0 && (
                <p className="alert">
                  {t("Check these products")} ·{" "}
                  {rows
                    .filter((p) => p.result.status === "loss")
                    .map((p) => p.sku)
                    .join(", ")}
                </p>
              )}
            </div>
            <div className="panel">
              <h2>{t("Margin by marketplace")}</h2>
              <dl>
                {marketNames.map((m) => {
                  const group = sorted.filter((p) => p.marketplace === m);
                  return (
                    <div key={m}>
                      <dt>{m}</dt>
                      <dd>
                        {f(
                          group.length
                            ? group.reduce(
                                (a, p) => a + Number(p.result.margin),
                                0,
                              ) / group.length
                            : null,
                          true,
                        )}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </div>
          </div>
        </>
      )}
    </>
  );
}
export function Products({
  rows,
  currency,
  act,
}: {
  rows: Product[];
  currency: string;
  act: Action;
}) {
  const [query, search] = useState(""),
    [market, setMarket] = useState(""),
    [category, setCat] = useState(""),
    [status, setStatus] = useState(""),
    [sort, setSort] = useState("selling_price");
  const t = useText();
  const key = (p: Product) =>
    Number(
      sort === "selling_price"
        ? p.selling_price
        : (p.result[sort as "profit" | "margin"] ?? -Infinity),
    );
  const shown = rows
    .filter(
      (p) =>
        (p.sku + " " + p.product_name)
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase()) &&
        (!category || p.category === category) &&
        (!market || p.marketplace === market) &&
        (!status || p.result.status === status),
    )
    .sort((a, b) => key(b) - key(a));
  return (
    <div className="panel">
      <div className="toolbar">
        <label>
          {t("Search")}
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        {[
          {
            k: "marketplace",
            v: market,
            set: setMarket,
            opts: rows.map((p) => p.marketplace),
          },
          {
            k: "category",
            v: category,
            set: setCat,
            opts: rows.map((p) => p.category),
          },
          {
            k: "Status",
            v: status,
            set: setStatus,
            opts: ["profitable", "low", "even", "loss"],
          },
        ].map((x) => (
          <label key={x.k}>
            {t(x.k)}
            <select value={x.v} onChange={(e) => x.set(e.target.value)}>
              <option value="">{t("All")}</option>
              {[...new Set(x.opts)].map((k) => (
                <option key={k} value={k}>
                  {x.k === "Status" ? t(k) : k}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          {t("Sort")}
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {["selling_price", "profit", "margin"].map((k) => (
              <option key={k} value={k}>
                {t(k)} ↓
              </option>
            ))}
          </select>
        </label>
      </div>
      {shown.length ? (
        <Table rows={shown} currency={currency} act={act} />
      ) : (
        <p>{t("No matching products")}</p>
      )}
    </div>
  );
}
