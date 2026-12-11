"use client";

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { api, ApiError } from "@/lib/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { NO_TRACK_KEY } from "@/components/Analytics";

// ── Types ────────────────────────────────────────────────────────────────────

interface Summary {
  visitors: number;
  pageviews: number;
  sessions: number;
  bounceRate: number;
  avgSessionSeconds: number;
  viewsPerSession: number;
}
interface Row {
  key: string;
  visitors: number;
}
interface CityRow {
  country: string;
  /** "" when the location lookup gave no city. */
  city: string;
  /** ISO 3166-2 subdivision code, "" when unknown. */
  region: string;
  visitors: number;
}
interface Traffic {
  days: number;
  trackingSince: string | null;
  summary: Summary;
  previous: Summary;
  series: { date: string; visitors: number; pageviews: number }[];
  pages: { path: string; visitors: number; pageviews: number; avgSeconds: number }[];
  entries: Row[];
  sources: Row[];
  campaigns: { campaign: string; source?: string; medium?: string; visitors: number }[];
  countries: Row[];
  /** Optional so the panel still works against a backend that predates city tracking. */
  cities?: CityRow[];
  devices: Row[];
  browsers: Row[];
  oses: Row[];
  realtime: { visitors: number; pages: { path: string; visitors: number }[] };
  conversions: {
    signups: number;
    newPayers: number;
    signupRate: number;
    revenue: { currency: string; amount: number; payments: number; payers: number }[];
  };
}
interface Business {
  signupsByWeek: { _id: string; count: number }[];
  revenueByWeek: { _id: string; currency: string; total: number; count: number }[];
  bookingsByWeek: { _id: string; count: number; completed: number }[];
  planBreakdown: { _id: string; count: number; complimentary: number }[];
  /** All time: accounts plus waitlist entries, one per email. Optional for backends that predate it. */
  signupStates?: { country: string; state: string; accounts: number; waiting: number }[];
}

// ── Formatting ───────────────────────────────────────────────────────────────

const PERIODS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
  { days: 365, label: "12 months" },
];
const num = (n: number) => Math.round(n).toLocaleString("en-NG");
const pct = (n: number) => `${(n * 100).toFixed(n > 0 && n < 0.1 ? 1 : 0)}%`;
function duration(s: number) {
  if (s < 60) return `${Math.round(s)}s`;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return r ? `${m}m ${r}s` : `${m}m`;
}
function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-NG", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
  } catch {
    return `${currency} ${num(amount)}`;
  }
}
const shortDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
const countryName = (code: string) => {
  if (!code) return "Unknown";
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
};
const PLAN_NAMES: Record<string, string> = { free: "Free", single: "Single", plus: "Plus", max: "Max", pro: "Pro (old plan)" };
const DEVICE_NAMES: Record<string, string> = { mobile: "Phone", tablet: "Tablet", desktop: "Computer" };

// ── Small parts ──────────────────────────────────────────────────────────────

/** Change against the previous period. Neutral colour: for bounce rate "up" is bad, for visitors it is good. */
function Change({ now, before, days }: { now: number; before: number; days: number }) {
  if (!before) return <p className="mt-1 text-sm text-slate">No earlier data to compare</p>;
  const change = (now - before) / before;
  const Icon = Math.abs(change) < 0.005 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight;
  const words = Math.abs(change) < 0.005 ? "No change" : `${change > 0 ? "Up" : "Down"} ${pct(Math.abs(change))}`;
  return (
    <p className="mt-1 flex items-start gap-1 text-sm text-slate">
      <Icon size={14} aria-hidden="true" className="mt-1 shrink-0" />
      <span>
        {words} on the previous {days === 365 ? "12 months" : `${days} days`}
      </span>
    </p>
  );
}

function Tile({ title, value, children }: { title: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="case-card p-5">
      <p className="text-sm text-slate">{title}</p>
      <p className="mt-1 font-hero text-3xl font-bold tabular-nums text-ink">{value}</p>
      {children}
    </div>
  );
}

/** Ranked list with a proportional bar behind each row (the standard web-analytics breakdown). */
function BarList({
  title,
  rows,
  label = (k) => k,
  valueLabel = "Visitors",
  empty = "Nothing yet in this period.",
  action,
  footer,
}: {
  title: string;
  rows: { key: string; value: number; note?: string }[];
  label?: (k: string) => string;
  valueLabel?: string;
  empty?: string;
  /** A control shown under the title, such as a filter. */
  action?: React.ReactNode;
  /** Shown under the list. */
  footer?: React.ReactNode;
}) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  const id = useId();
  return (
    <section aria-labelledby={id} className="case-card p-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h3 id={id} className="font-hero text-base font-bold text-ink">{title}</h3>
        <span className="text-xs font-semibold text-slate">{valueLabel}</span>
      </div>
      {action && <div className="mb-3">{action}</div>}
      {rows.length === 0 ? (
        <p className="text-sm text-slate">{empty}</p>
      ) : (
        <ul className="space-y-1">
          {rows.map((r) => (
            <li key={r.key} className="relative flex min-h-touch items-center justify-between gap-3 px-3 text-sm">
              <span aria-hidden="true" className="absolute inset-y-1 left-0 rounded-sm bg-lilac" style={{ width: `${(r.value / max) * 100}%` }} />
              <span className="relative min-w-0 truncate text-ink" title={label(r.key)}>{label(r.key)}</span>
              <span className="relative shrink-0 tabular-nums text-ink">
                {num(r.value)}
                {r.note && <span className="ml-2 text-slate">{r.note}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}
      {footer}
    </section>
  );
}

/** Nigerian states by ISO 3166-2 code, the region code Vercel sends ("RI" = Rivers). */
const NG_STATES: Record<string, string> = {
  AB: "Abia", AD: "Adamawa", AK: "Akwa Ibom", AN: "Anambra", BA: "Bauchi", BY: "Bayelsa", BE: "Benue", BO: "Borno",
  CR: "Cross River", DE: "Delta", EB: "Ebonyi", ED: "Edo", EK: "Ekiti", EN: "Enugu", FC: "Federal Capital Territory",
  GO: "Gombe", IM: "Imo", JI: "Jigawa", KD: "Kaduna", KN: "Kano", KT: "Katsina", KE: "Kebbi", KO: "Kogi", KW: "Kwara",
  LA: "Lagos", NA: "Nasarawa", NI: "Niger", OG: "Ogun", ON: "Ondo", OS: "Osun", OY: "Oyo", PL: "Plateau", RI: "Rivers",
  SO: "Sokoto", TA: "Taraba", YO: "Yobe", ZA: "Zamfara",
};

/** "Port Harcourt, Rivers" (state named for Nigeria only), with the country added when the list mixes countries. */
function placeName(c: CityRow, withCountry: boolean) {
  const state = c.country === "NG" ? NG_STATES[c.region] : undefined;
  const parts = [c.city, state && state !== c.city ? state : null, withCountry ? countryName(c.country) : null];
  return parts.filter(Boolean).join(", ");
}

const CITIES_SHOWN = 15;

/** Cities visitors came from, for all countries or one. Visits with no known city are counted in a note. */
function CitiesCard({ cities }: { cities: CityRow[] }) {
  const selectId = useId();
  const [country, setCountry] = useState("");
  const [showAll, setShowAll] = useState(false);

  // Countries that have at least one known city, most visitors first.
  const countries = useMemo(() => {
    const totals = new Map<string, number>();
    for (const c of cities) if (c.city && c.country) totals.set(c.country, (totals.get(c.country) ?? 0) + c.visitors);
    return [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([code]) => code);
  }, [cities]);
  const active = country && countries.includes(country) ? country : "";

  const inScope = cities.filter((c) => !active || c.country === active);
  const known = inScope.filter((c) => c.city).sort((a, b) => b.visitors - a.visitors);
  const unknown = inScope.filter((c) => !c.city).reduce((t, c) => t + c.visitors, 0);
  const rows = (showAll ? known : known.slice(0, CITIES_SHOWN)).map((c) => ({
    key: `${c.country}|${c.region}|${c.city}`,
    value: c.visitors,
    name: placeName(c, !active),
  }));
  const names = new Map(rows.map((r) => [r.key, r.name]));

  return (
    <BarList
      title="Cities"
      rows={rows}
      label={(k) => names.get(k) ?? k}
      empty={active ? `No cities known yet for ${countryName(active)} in this period.` : "No cities known yet in this period."}
      action={
        countries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={selectId} className="text-sm text-slate">Country</label>
            <select
              id={selectId}
              className="input w-auto"
              value={active}
              onChange={(e) => {
                setCountry(e.target.value);
                setShowAll(false);
              }}
            >
              <option value="">All countries</option>
              {countries.map((code) => (
                <option key={code} value={code}>{countryName(code)}</option>
              ))}
            </select>
          </div>
        )
      }
      footer={
        <div className="mt-3 space-y-2 text-sm text-slate">
          {known.length > CITIES_SHOWN && (
            <button type="button" onClick={() => setShowAll((v) => !v)} className="min-h-touch font-semibold text-plum underline">
              {showAll ? `Show the top ${CITIES_SHOWN}` : `Show all ${num(known.length)} cities`}
            </button>
          )}
          {unknown > 0 && (
            <p>
              {num(unknown)} {unknown === 1 ? "visitor" : "visitors"} with no city on record: visits before cities were tracked (11 December
              2026), or ones the location lookup could not place.
            </p>
          )}
          <p>
            Cities come from the visitor&apos;s internet address, so they are approximate. Mobile networks often route through a hub city,
            so some people outside Lagos may show as Lagos.
          </p>
        </div>
      }
    />
  );
}

/**
 * Where people who signed up live, by the state they gave (or that was read from their CV). Counts accounts and the
 * waitlist together, since while the site is invite-only most sign-ups are turned away onto the waitlist.
 */
function SignupStatesCard({ rows }: { rows: NonNullable<Business["signupStates"]> }) {
  const known = rows.filter((r) => r.state);
  const missing = rows.filter((r) => !r.state).reduce((t, r) => t + r.accounts + r.waiting, 0);
  const label = (r: (typeof rows)[number]) => (r.country === "NG" ? r.state : `${r.state}, ${countryName(r.country)}`);
  return (
    <BarList
      title="Sign-ups by state, all time"
      valueLabel="People"
      rows={known.map((r) => ({
        key: `${r.country}|${r.state}`,
        value: r.accounts + r.waiting,
        note: r.waiting ? `${num(r.waiting)} waiting` : undefined,
      }))}
      label={(k) => {
        const r = known.find((x) => `${x.country}|${x.state}` === k);
        return r ? label(r) : k;
      }}
      empty="No one has given a state yet. It is asked at sign-up and on the profile page."
      footer={
        <p className="mt-3 text-sm text-slate">
          Accounts and waitlist sign-ups together, one per email. &quot;Waiting&quot; means turned away while the site is
          invite-only.{missing > 0 && ` ${num(missing)} ${missing === 1 ? "person has" : "people have"} not given a state yet.`}
        </p>
      }
    />
  );
}

/** Visitors (or page views) per day: one series, 2px line over a soft area, crosshair and tooltip on hover. */
function DailyChart({ series, metric }: { series: Traffic["series"]; metric: "visitors" | "pageviews" }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = 200;
  const values = series.map((d) => d[metric]);
  const rawMax = Math.max(...values, 1);
  // A round top for the scale: 1, 2, 5 x 10^n.
  const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
  const top = [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= rawMax) ?? rawMax;
  const x = (i: number) => (series.length === 1 ? W / 2 : (i / (series.length - 1)) * W);
  const y = (v: number) => H - (v / top) * H;
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${line} L${x(values.length - 1)},${H} L${x(0)},${H} Z`;
  const h = hover !== null ? series[hover] : null;
  const ticks = [top, top / 2, 0];
  const labelIdx = series.length > 2 ? [0, Math.floor((series.length - 1) / 2), series.length - 1] : series.map((_, i) => i);

  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between text-right text-xs tabular-nums text-slate" aria-hidden="true" style={{ height: H }}>
        {ticks.map((t) => (
          <span key={t}>{num(t)}</span>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="block w-full overflow-visible"
          style={{ height: H }}
          role="img"
          aria-label={`${metric === "visitors" ? "Visitors" : "Page views"} per day. Highest day ${num(rawMax)}.`}
          onMouseLeave={() => setHover(null)}
        >
          {ticks.map((t) => (
            <line key={t} x1={0} x2={W} y1={y(t)} y2={y(t)} className="stroke-rule" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          ))}
          <path d={area} className="fill-lilac" />
          <path d={line} fill="none" className="stroke-plum" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={0} y2={H} className="stroke-control" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          )}
          {/* Hit areas wider than the line: one column per day. */}
          {series.map((d, i) => {
            const half = series.length === 1 ? W / 2 : W / (series.length - 1) / 2;
            return (
              <rect key={d.date} x={x(i) - half} y={0} width={half * 2} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
            );
          })}
        </svg>
        {h && hover !== null && (
          <>
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-plum"
              style={{ left: `${(x(hover) / W) * 100}%`, top: y(values[hover]) }}
            />
            <div
              role="status"
              className="pointer-events-none absolute top-0 z-10 w-44 rounded-md bg-white p-3 text-sm shadow-raised"
              style={x(hover) > W / 2 ? { right: `${100 - (x(hover) / W) * 100}%`, marginRight: 12 } : { left: `${(x(hover) / W) * 100}%`, marginLeft: 12 }}
            >
              <p className="font-semibold text-ink">{new Date(`${h.date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}</p>
              <p className="mt-1 flex justify-between gap-3 text-slate">Visitors <span className="tabular-nums text-ink">{num(h.visitors)}</span></p>
              <p className="flex justify-between gap-3 text-slate">Page views <span className="tabular-nums text-ink">{num(h.pageviews)}</span></p>
            </div>
          </>
        )}
        <div className="mt-2 flex justify-between text-xs text-slate" aria-hidden="true">
          {labelIdx.map((i) => (
            <span key={i}>{shortDate(series[i].date)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function PanelSkeleton() {
  return (
    <div aria-hidden="true" className="mt-8 space-y-6">
      <Skeleton className="h-12" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  );
}

// ── Panel ────────────────────────────────────────────────────────────────────

export default function TrafficPanel() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState<Traffic | null>(null);
  const [business, setBusiness] = useState<Business | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [metric, setMetric] = useState<"visitors" | "pageviews">("visitors");
  const [asTable, setAsTable] = useState(false);
  const [excluded, setExcluded] = useState(false);

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoading(true);
      try {
        setData(await api.get<Traffic>(`/admin/traffic?days=${days}`));
        setError(null);
      } catch (e) {
        if (!quiet) setError(e instanceof ApiError ? e.message : "Could not load visitor numbers.");
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [days]
  );

  useEffect(() => {
    load();
  }, [load]);

  // Keep "on the site now" fresh while the tab is open.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && load(true), 60_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    api.get<Business>("/admin/analytics").then(setBusiness).catch(() => setBusiness(null));
    try {
      setExcluded(localStorage.getItem(NO_TRACK_KEY) === "1");
    } catch {}
  }, []);

  const toggleExcluded = () => {
    try {
      if (excluded) localStorage.removeItem(NO_TRACK_KEY);
      else localStorage.setItem(NO_TRACK_KEY, "1");
      setExcluded(!excluded);
    } catch {}
  };

  const plans = useMemo(() => {
    const order = ["single", "plus", "max", "pro"];
    return (business?.planBreakdown ?? []).filter((p) => p._id !== "free").sort((a, b) => order.indexOf(a._id) - order.indexOf(b._id));
  }, [business]);

  if (loading && !data) return <PanelSkeleton />;
  if (error && !data)
    return (
      <div className="mt-8">
        <ErrorState title="Visitor numbers did not load" message={error} onRetry={() => load()} />
      </div>
    );
  if (!data) return null;

  const s = data.summary;
  const p = data.previous;
  const periodWord = PERIODS.find((x) => x.days === data.days)?.label ?? `${data.days} days`;
  const revenue = data.conversions.revenue;

  return (
    <div className="mt-8 space-y-8">
      {/* Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-sm text-ink" role="status">
          <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${data.realtime.visitors ? "bg-ok" : "bg-control"}`} />
          <span>
            <span className="font-semibold tabular-nums">{num(data.realtime.visitors)}</span> {data.realtime.visitors === 1 ? "person" : "people"} on the site in the last 5 minutes
          </span>
        </p>
        <div role="group" aria-label="Period" className="flex flex-wrap gap-2">
          {PERIODS.map((x) => (
            <button
              key={x.days}
              type="button"
              aria-pressed={days === x.days}
              onClick={() => setDays(x.days)}
              className={`min-h-touch rounded-md px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:shadow-focus-ring ${
                days === x.days ? "bg-plum text-white" : "bg-white text-ink-soft hover:bg-lilac active:bg-surface-2"
              }`}
            >
              {x.label}
            </button>
          ))}
        </div>
      </div>

      {!data.trackingSince ? (
        <EmptyState
          title="No visits recorded yet"
          description="Counting starts once this version of the website and server is live. Visits to admin pages and from automated browsers are never counted."
        />
      ) : (
        <>
          {/* Headline numbers */}
          <div className={`grid grid-cols-2 gap-4 lg:grid-cols-5 ${loading ? "opacity-60" : ""}`}>
            <Tile title="Visitors" value={num(s.visitors)}>
              <Change now={s.visitors} before={p.visitors} days={data.days} />
            </Tile>
            <Tile title="Page views" value={num(s.pageviews)}>
              <Change now={s.pageviews} before={p.pageviews} days={data.days} />
            </Tile>
            <Tile title="Visits" value={num(s.sessions)}>
              <p className="mt-1 text-sm text-slate">{s.viewsPerSession.toFixed(1)} pages per visit</p>
            </Tile>
            <Tile title="Bounce rate" value={pct(s.bounceRate)}>
              <p className="mt-1 text-sm text-slate">Left after one page</p>
            </Tile>
            <Tile title="Visit length" value={duration(s.avgSessionSeconds)}>
              <p className="mt-1 text-sm text-slate">Average time on the site</p>
            </Tile>
          </div>

          {/* Daily chart */}
          <section aria-labelledby="traffic-daily" className="case-card p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 id="traffic-daily" className="font-hero text-lg font-bold text-ink">
                {metric === "visitors" ? "Visitors" : "Page views"} per day
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div role="group" aria-label="Measure" className="flex gap-1 rounded-md bg-surface-2 p-1">
                  {(["visitors", "pageviews"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={metric === m}
                      onClick={() => setMetric(m)}
                      className={`min-h-touch rounded px-3 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:shadow-focus-ring ${
                        metric === m ? "bg-white text-ink" : "text-slate hover:text-ink"
                      }`}
                    >
                      {m === "visitors" ? "Visitors" : "Page views"}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => setAsTable((v) => !v)} className="min-h-touch px-2 text-sm font-semibold text-plum underline">
                  {asTable ? "Show chart" : "Show table"}
                </button>
              </div>
            </div>
            {asTable ? (
              <div className="max-h-80 overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-white">
                    <tr className="text-slate">
                      <th scope="col" className="py-2 pr-4 font-semibold">Day</th>
                      <th scope="col" className="py-2 pr-4 text-right font-semibold">Visitors</th>
                      <th scope="col" className="py-2 text-right font-semibold">Page views</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...data.series].reverse().map((d) => (
                      <tr key={d.date} className="border-t border-rule">
                        <th scope="row" className="py-2 pr-4 font-medium text-ink">{shortDate(d.date)}</th>
                        <td className="py-2 pr-4 text-right tabular-nums">{num(d.visitors)}</td>
                        <td className="py-2 text-right tabular-nums">{num(d.pageviews)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <DailyChart series={data.series} metric={metric} />
            )}
          </section>

          {/* Pages */}
          <section aria-labelledby="traffic-pages">
            <h2 id="traffic-pages" className="mb-3 font-hero text-lg font-bold text-ink">Pages</h2>
            <div className="case-card overflow-x-auto">
              <table className="w-full table-fixed text-left text-sm">
                <thead>
                  <tr className="border-b border-rule text-slate">
                    <th scope="col" className="px-4 py-3 font-semibold">Page</th>
                    <th scope="col" className="w-24 px-4 py-3 text-right font-semibold">Visitors</th>
                    <th scope="col" className="hidden w-32 px-4 py-3 text-right font-semibold sm:table-cell">Page views</th>
                    <th scope="col" className="hidden w-32 px-4 py-3 text-right font-semibold sm:table-cell">Time on page</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pages.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-3 text-slate">No page views in this period.</td>
                    </tr>
                  )}
                  {data.pages.map((r) => (
                    <tr key={r.path} className="border-b border-rule last:border-0">
                      <th scope="row" className="truncate px-4 py-3 font-medium text-ink" title={r.path}>{r.path}</th>
                      <td className="px-4 py-3 text-right tabular-nums">{num(r.visitors)}</td>
                      <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{num(r.pageviews)}</td>
                      <td className="hidden px-4 py-3 text-right tabular-nums sm:table-cell">{duration(r.avgSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Where visitors come from */}
          <div className="grid gap-4 lg:grid-cols-2">
            <BarList
              title="Where visitors come from"
              rows={data.sources.map((r) => ({ key: r.key, value: r.visitors }))}
            />
            <BarList title="First page of the visit" rows={data.entries.map((r) => ({ key: r.key, value: r.visitors }))} />
          </div>

          {/* Where visitors are */}
          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <BarList title="Countries" rows={data.countries.map((r) => ({ key: r.key, value: r.visitors }))} label={countryName} />
            <CitiesCard cities={data.cities ?? []} />
          </div>

          <BarList
            title="Campaigns"
            rows={data.campaigns.map((r) => ({ key: `${r.campaign}${r.source ? ` (${r.source}${r.medium ? `, ${r.medium}` : ""})` : ""}`, value: r.visitors }))}
            empty="No campaign links used. Add ?utm_source=, ?utm_medium= and ?utm_campaign= to links you share to see them here."
          />

          {/* Devices */}
          <div className="grid gap-4 lg:grid-cols-3">
            <BarList title="Devices" rows={data.devices.map((r) => ({ key: r.key, value: r.visitors }))} label={(k) => DEVICE_NAMES[k] ?? k} />
            <BarList title="Browsers" rows={data.browsers.map((r) => ({ key: r.key, value: r.visitors }))} />
            <BarList title="Operating systems" rows={data.oses.map((r) => ({ key: r.key, value: r.visitors }))} />
          </div>

          {data.realtime.pages.length > 0 && (
            <BarList title="Pages open right now" rows={data.realtime.pages.map((r) => ({ key: r.path, value: r.visitors }))} />
          )}
        </>
      )}

      {/* Sign-ups and revenue */}
      <section aria-labelledby="traffic-conversions" className="space-y-4">
        <h2 id="traffic-conversions" className="font-hero text-lg font-bold text-ink">Sign-ups and payments, last {periodWord}</h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Tile title="New accounts" value={num(data.conversions.signups)}>
            {s.visitors > 0 && <p className="mt-1 text-sm text-slate">{pct(data.conversions.signupRate)} of visitors</p>}
          </Tile>
          <Tile title="New paying customers" value={num(data.conversions.newPayers)}>
            <p className="mt-1 text-sm text-slate">First payment in this period</p>
          </Tile>
          <Tile title="Revenue" value={revenue.length ? revenue.map((r) => money(r.amount, r.currency)).join(" + ") : money(0, "NGN")}>
            <p className="mt-1 text-sm text-slate">
              {num(revenue.reduce((t, r) => t + r.payments, 0))} payments. Complimentary plans excluded.
            </p>
          </Tile>
          <Tile title="Plan holders now" value={num(plans.reduce((t, x) => t + x.count, 0))}>
            <p className="mt-1 text-sm text-slate">
              {plans.length
                ? plans.map((x) => `${PLAN_NAMES[x._id] ?? x._id} ${x.count}${x.complimentary ? ` (${x.complimentary} free)` : ""}`).join(", ")
                : "No one on a plan yet"}
            </p>
          </Tile>
        </div>
        {business && business.bookingsByWeek.length > 0 && (
          <p className="text-sm text-slate">
            Coaching: {num(business.bookingsByWeek.reduce((t, w) => t + w.count, 0))} bookings in the last 12 weeks,{" "}
            {num(business.bookingsByWeek.reduce((t, w) => t + w.completed, 0))} completed.
          </p>
        )}
        {business?.signupStates && <SignupStatesCard rows={business.signupStates} />}
      </section>

      {/* How this is counted */}
      <section aria-labelledby="traffic-method" className="rounded-xl bg-surface-2 p-5 text-sm text-ink-soft">
        <h2 id="traffic-method" className="font-semibold text-ink">How visits are counted</h2>
        <p className="mt-2 max-w-prose">
          Counted on our own server with no cookies and no third-party tools. A visitor is identified by a code that
          changes every day and cannot be traced back to a person, so someone who comes on three different days counts
          as three visitors. A visit ends after 30 minutes without a new page. Admin pages and automated browsers are
          not counted. Data is kept for 13 months.
          {data.trackingSince && <> Counting began on {new Date(data.trackingSince).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}.</>}
        </p>
        <button
          type="button"
          onClick={toggleExcluded}
          className="mt-3 min-h-touch rounded-md bg-white px-4 text-sm font-semibold text-ink transition-colors duration-150 hover:bg-lilac active:bg-surface focus-visible:outline-none focus-visible:shadow-focus-ring"
        >
          {excluded ? "Count my visits on this browser again" : "Stop counting my visits on this browser"}
        </button>
        {excluded && <p className="mt-2 text-sm text-slate">Your visits from this browser are not counted.</p>}
      </section>
    </div>
  );
}
