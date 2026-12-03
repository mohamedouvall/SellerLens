import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  ArrowLeftRight,
  Calculator,
  ChartNoAxesCombined,
  ChevronRight,
  CircleHelp,
  Database,
  FileInput,
  LayoutDashboard,
  Menu,
  Package,
  Plus,
  Settings as Cog,
  SlidersHorizontal,
} from "lucide-react";
import {
  api,
  blank,
  currencies,
  draftOf,
  useQuery,
  type Market,
  type Pref,
  type Product,
} from "./data";
import { Lang, useText } from "./lang";
import { Notice } from "./common";
import { Dashboard, Products } from "./Catalog";
import { CalculatorPage, Compare, Simulator } from "./Tools";
import { Exchange, Settings } from "./Admin";
import "./style.css";

const pages = [
  "Dashboard",
  "Profit calculator",
  "Products",
  "Marketplace comparison",
  "Pricing simulator",
  "Import / Export",
  "Settings",
  "About",
];
const icons = [
  LayoutDashboard,
  Calculator,
  Package,
  ArrowLeftRight,
  SlidersHorizontal,
  FileInput,
  Cog,
  CircleHelp,
];
function App() {
  const [revision, tick] = useState(0),
    refresh = () => tick((v) => v + 1);
  const prefs = useQuery<Pref>("settings", revision),
    markets = useQuery<Market[]>("marketplaces", revision),
    products = useQuery<Product[]>("products", revision);
  // Retain the mounted form while fresh catalog requests are in flight.
  const [cache, store] = useState<{ p: Pref; m: Market[]; r: Product[] }>();
  useEffect(() => {
    if (prefs.data && markets.data && products.data)
      store({ p: prefs.data, m: markets.data, r: products.data });
  }, [prefs.data, markets.data, products.data]);
  const error = prefs.error || markets.error || products.error;
  if (error || !cache) return <Notice value={error} />;
  return (
    <Lang.Provider value={cache.p.language}>
      <Workspace {...cache} {...{ revision, refresh }} />
    </Lang.Provider>
  );
}
function Workspace({
  p,
  m,
  r,
  revision,
  refresh,
}: {
  p: Pref;
  m: Market[];
  r: Product[];
  revision: number;
  refresh: () => void;
}) {
  const t = useText(),
    [page, nav] = useState(0),
    [open, menu] = useState(false),
    [currency, cc] = useState(p.default_currency),
    [d, set] = useState(() => blank(p.default_currency)),
    [id, edit] = useState<number>(),
    [busy, wait] = useState(false),
    [err, error] = useState(""),
    [msg, note] = useState("");
  useEffect(() => {
    document.documentElement.lang = p.language;
    document.documentElement.dir = "ltr";
  }, [p.language]);
  useEffect(() => {
    cc(p.default_currency);
  }, [p.default_currency]);
  const go = (i: number) => {
    nav(i);
    menu(false);
    error("");
    note("");
    window.scrollTo(0, 0);
  };
  const run = async (task: () => Promise<void>) => {
    if (busy) return;
    wait(true);
    error("");
    note("");
    try {
      await task();
      note(t("Saved"));
    } catch (e) {
      error(e instanceof Error ? e.message : String(e));
    } finally {
      wait(false);
    }
  };
  const fresh = () => {
    edit(undefined);
    set(blank(currency));
    go(1);
  };
  const rows = r.filter((q) => q.currency === currency),
    hasDemo = r.some((q) => q.demo);
  const action = (a: string, item: Product) => {
    if (a === "Delete") {
      if (confirm(t("Delete this product?") + " " + item.sku))
        void run(async () => {
          await api("products/" + item.id, "DELETE");
          refresh();
        });
      return;
    }
    const draft = draftOf(item);
    if (a === "Duplicate") draft.sku += "-COPY";
    edit(a === "Edit" ? item.id : undefined);
    set(draft);
    go(1);
  };
  const demo = () =>
    run(async () => {
      await api("demo", "POST");
      cc("TRY");
      refresh();
    });
  const save = () => {
    if (
      !id &&
      hasDemo &&
      !confirm(t("Confirm new real products alongside demo records?"))
    )
      return;
    void run(async () => {
      const item = await api<Product>(
        "products" + (id ? "/" + id : ""),
        id ? "PUT" : "POST",
        d,
      );
      edit(item.id);
      cc(d.currency);
      refresh();
      go(2);
    });
  };
  return (
    <div className="shell">
      <aside className={"sidebar " + (open ? "open" : "")}>
        <div className="brand">
          <span>
            <ChartNoAxesCombined size={24} />
          </span>
          SellerLens
        </div>
        <nav>
          {pages.map((s, i) => {
            const Icon = icons[i];
            return (
              <div key={s}>
                {[0, 3, 6].includes(i) && (
                  <h3>
                    {t(
                      i === 0
                        ? "Workspace"
                        : i === 3
                          ? "Business tools"
                          : "Preferences",
                    )}
                  </h3>
                )}
                <button
                  className={i === page ? "active" : ""}
                  aria-current={i === page ? "page" : undefined}
                  onClick={() => go(i)}
                >
                  <Icon size={18} />
                  {t(s)}
                </button>
              </div>
            );
          })}
        </nav>
        <div className="local">
          <Database size={16} />
          {t("Local workspace")}
        </div>
      </aside>
      <main>
        <header>
          <button
            className="mobile"
            onClick={() => menu(!open)}
            aria-label={t("Menu")}
          >
            <Menu size={18} />
          </button>
          <span>{t("Workspace")}</span>
          <ChevronRight size={14} />
          <b>{t(pages[page])}</b>
          <div className="local-tag">
            <i />
            {t("Local catalog")}
          </div>
        </header>
        <article>
          <div className="title">
            <div>
              <h1>
                {t(
                  page === 0
                    ? "Catalog overview"
                    : page === 2
                      ? "Product catalog"
                      : page === 1 && id
                        ? "Edit product"
                        : pages[page],
                )}
              </h1>
              {page === 0 && <p>{t("Unit-level profitability estimates")}</p>}
            </div>
            <div className="actions">
              {[0, 2, 5].includes(page) && (
                <select
                  aria-label={t("currency")}
                  value={currency}
                  onChange={(e) => cc(e.target.value)}
                >
                  {currencies.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              )}
              {[0, 2].includes(page) && (
                <button className="primary" onClick={fresh}>
                  <Plus size={16} />
                  {t("New product")}
                </button>
              )}
            </div>
          </div>
          {err && <Notice value={err} />}{" "}
          {msg && (
            <div className="notice" role="status">
              {msg}
            </div>
          )}
          {page === 0 && (
            <Dashboard
              {...{ rows, currency, revision, demo }}
              empty={!r.length}
              go={() => go(2)}
            />
          )}
          {page === 1 && (
            <CalculatorPage {...{ d, set, markets: m, save, busy }} />
          )}
          {page === 2 && <Products {...{ rows, currency }} act={action} />}
          {page === 3 && (
            <Compare
              rows={r}
              d={d}
              set={(x) => {
                edit(undefined);
                set(x);
              }}
            />
          )}
          {page === 4 && <Simulator initial={d} rows={r} />}
          {page === 5 && (
            <Exchange {...{ rows, currency, run, refresh, hasDemo, busy }} />
          )}
          {page === 6 && (
            <Settings
              prefs={p}
              markets={m}
              {...{ run, refresh, busy }}
              reset={() => {
                if (confirm(t("Remove all marked demo products?")))
                  void run(async () => {
                    await api("demo", "DELETE");
                    edit(undefined);
                    refresh();
                  });
              }}
            />
          )}
          {page === 7 && (
            <div className="panel about">
              <Activity />
              <h2>SellerLens</h2>
              <p>{t("Know your real profit before you sell.")}</p>
              <p>
                {t(
                  "Percentage fees apply to discounted revenue. All values exclude tax.",
                )}
              </p>
              <p>
                {t(
                  "SellerLens runs locally and provides estimates. Consult an accountant for tax and accounting decisions.",
                )}
              </p>
              <a href="/docs">{t("API documentation")}</a>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
