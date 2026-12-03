"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, ExternalLink, Plus, Trash2 } from "lucide-react";
import {
  COMMON_TARGETS,
  ROLE_TYPES,
  type Role,
  type RoleType,
  type Settings,
  calculate,
  newRole,
  roleErrors,
  roleLabel,
  todayIso,
} from "@/lib/workExperience";

/** Saved on this device only, so a student can come back to their list. Nothing is sent to ScolarNav. */
const STORAGE_KEY = "scholarnav_work_hours_v2";
const num = (n: number) => Math.round(n).toLocaleString("en-GB");
const yrs = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, ""));

type Field = "start" | "end" | "hoursPerWeek" | "weeksPerYear";
const FRESH_SETTINGS = (): Settings => ({ countUntil: todayIso(), target: "", preset: "" });

export default function WorkExperienceCalculator() {
  // A fixed first id keeps the server and browser renders identical.
  const [roles, setRoles] = useState<Role[]>(() => [newRole("full_time", "first")]);
  const [settings, setSettings] = useState<Settings>(FRESH_SETTINGS);
  const [touched, setTouched] = useState<Record<string, Partial<Record<Field, boolean>>>>({});
  const [loaded, setLoaded] = useState(false);

  // Restore the last list from this browser.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as { roles?: Role[]; settings?: Partial<Settings> };
        if (saved.roles?.length) setRoles(saved.roles);
        if (saved.settings) setSettings((s) => ({ ...s, ...saved.settings, countUntil: saved.settings?.countUntil || todayIso() }));
        // Everything restored was entered before, so show its problems straight away.
        setTouched(Object.fromEntries((saved.roles ?? []).map((r) => [r.id, { start: true, end: true, hoursPerWeek: true, weeksPerYear: true }])));
      }
    } catch {
      // Unreadable or blocked storage: start fresh.
    }
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ roles, settings }));
    } catch {}
  }, [roles, settings, loaded]);

  const result = useMemo(() => calculate(roles, settings), [roles, settings]);
  const hoursById = useMemo(() => new Map(result.rows.map((x) => [x.id, x.hours])), [result]);

  const update = (id: string, patch: Partial<Role>) => setRoles((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const touch = (id: string, f: Field) => setTouched((t) => ({ ...t, [id]: { ...t[id], [f]: true } }));
  const remove = (r: Role, index: number) => {
    if (window.confirm(`Remove ${roleLabel(r, index)} from your list?`)) setRoles((rs) => (rs.length > 1 ? rs.filter((x) => x.id !== r.id) : [newRole()]));
  };
  const clearAll = () => {
    if (window.confirm("Clear every role and setting from this calculator?")) {
      setRoles([newRole()]);
      setSettings(FRESH_SETTINGS());
      setTouched({});
    }
  };

  return (
    <div className="light-fields grid gap-8 lg:grid-cols-detail lg:items-start">
      {/* Inputs */}
      <div className="min-w-0 space-y-8">
        <section aria-labelledby="target-heading" className="rounded-xl bg-white p-5 sm:p-6">
          <h2 id="target-heading" className="font-hero text-xl font-bold text-ink">What you are checking against</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="target" className="mb-1 block text-sm font-medium text-ink">
                Minimum hours required <span className="font-normal text-slate">(optional)</span>
              </label>
              <input
                id="target"
                type="number"
                inputMode="numeric"
                min={1}
                className="input"
                placeholder="For example 2800"
                value={settings.target}
                onChange={(e) => setSettings((s) => ({ ...s, target: e.target.value, preset: "" }))}
              />
            </div>
            <div>
              <label htmlFor="count-until" className="mb-1 block text-sm font-medium text-ink">Count hours up to</label>
              <input
                id="count-until"
                type="date"
                className="input"
                value={settings.countUntil}
                onChange={(e) => setSettings((s) => ({ ...s, countUntil: e.target.value }))}
              />
              <p className="mt-1 text-sm text-slate">Today, or the cut-off date in the scholarship&apos;s call.</p>
            </div>
          </div>
          <div className="mt-4">
            <p className="text-sm font-medium text-ink">Common requirements</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {COMMON_TARGETS.map((t) => {
                const on = result.preset?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setSettings((s) => ({ ...s, target: String(t.hours), preset: t.id }))}
                    className={`min-h-touch rounded-full border px-4 text-sm font-semibold transition-colors duration-150 focus-visible:outline-none focus-visible:shadow-focus-ring ${
                      on ? "border-plum bg-plum text-white" : "border-rule-strong bg-white text-ink hover:border-plum"
                    }`}
                  >
                    {t.name}: {num(t.hours)}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section aria-labelledby="roles-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="roles-heading" className="font-hero text-xl font-bold text-ink">Your work</h2>
              <p className="mt-1 text-sm text-slate">Add each job, internship, business or volunteer role separately.</p>
            </div>
            <button type="button" onClick={clearAll} className="min-h-touch text-sm font-semibold text-slate underline hover:text-ink">
              Clear all
            </button>
          </div>

          <ol className="space-y-4">
            {roles.map((r, i) => (
              <RoleCard
                key={r.id}
                index={i}
                role={r}
                hours={hoursById.get(r.id) ?? 0}
                touched={touched[r.id] ?? {}}
                onChange={(p) => update(r.id, p)}
                onBlur={(f) => touch(r.id, f)}
                onRemove={() => remove(r, i)}
              />
            ))}
          </ol>

          <button type="button" onClick={() => setRoles((rs) => [...rs, newRole()])} className="btn-secondary">
            <Plus size={16} aria-hidden="true" />
            Add another role
          </button>
        </section>
      </div>

      {/* Results: stays in view beside the form on wide screens */}
      <aside aria-labelledby="results-heading" className="space-y-4 lg:sticky lg:top-24">
        <div className="rounded-xl bg-plum p-5 text-white sm:p-6">
          <h2 id="results-heading" className="text-sm font-semibold text-white/80">Your total work experience</h2>
          <p className="mt-1 font-hero text-4xl font-bold tabular-nums" aria-live="polite">
            {num(result.total)} <span className="text-xl font-semibold">hours</span>
          </p>
          {result.countedCount === 0 && <p className="mt-2 text-sm text-white/80">Add a role with dates and weekly hours to see your total.</p>}
          {result.leftOut > 0 && (
            <p className="mt-2 text-sm text-white/80">
              {result.leftOut === 1 ? "1 role is" : `${result.leftOut} roles are`} left out because you unticked it.
            </p>
          )}
        </div>

        {result.target !== null && <TargetCard total={result.total} target={result.target} preset={result.preset} />}

        {result.countedCount > 0 && (
          <div className="rounded-xl bg-white p-5">
            <h3 className="font-semibold text-ink">How your total adds up</h3>
            <ul className="mt-3 divide-y divide-rule text-sm">
              {result.rows
                .filter((x) => x.included && x.countable)
                .map((x) => (
                  <li key={x.id} className="flex items-start justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block break-words font-medium text-ink">{x.label}</span>
                      <span className="block tabular-nums text-slate">
                        {num(x.hoursPerWeek)} h × {num(x.weeksPerYear)} weeks × {yrs(Math.round(x.years * 100) / 100)} {Math.round(x.years * 100) === 100 ? "year" : "years"}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-ink">{num(x.hours)}</span>
                  </li>
                ))}
            </ul>
          </div>
        )}

        {result.overlaps.length > 0 && (
          <div className="flex gap-3 rounded-xl bg-warn-soft p-4 text-sm text-ink">
            <AlertTriangle size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-warn" />
            <p>
              Some roles overlap in time ({result.overlaps.map(([a, b]) => `${a} and ${b}`).join("; ")}). Both are counted, so make sure the
              weekly hours are what you really worked in each.
            </p>
          </div>
        )}
      </aside>
    </div>
  );
}

function RoleCard({
  index,
  role: r,
  hours,
  touched,
  onChange,
  onBlur,
  onRemove,
}: {
  index: number;
  role: Role;
  hours: number;
  touched: Partial<Record<Field, boolean>>;
  onChange: (p: Partial<Role>) => void;
  onBlur: (f: Field) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const errors = roleErrors(r);
  const show = (f: Field) => (touched[f] ? errors[f] : undefined);
  const name = roleLabel(r, index);

  const numberField = (f: "hoursPerWeek" | "weeksPerYear", label: string, max: number, hint: string) => (
    <div>
      <label htmlFor={`${id}-${f}`} className="mb-1 block text-sm font-medium text-ink">{label}</label>
      <input
        id={`${id}-${f}`}
        type="number"
        inputMode="decimal"
        min={1}
        max={max}
        className="input"
        value={r[f]}
        aria-invalid={!!show(f)}
        aria-describedby={`${id}-${f}-hint${show(f) ? ` ${id}-${f}-err` : ""}`}
        onChange={(e) => onChange({ [f]: e.target.value })}
        onBlur={() => onBlur(f)}
      />
      <p id={`${id}-${f}-hint`} className="mt-1 text-sm text-slate">{hint}</p>
      {show(f) && <p id={`${id}-${f}-err`} className="mt-1 text-sm text-danger">{show(f)}</p>}
    </div>
  );

  return (
    <li className={`rounded-xl bg-white p-5 sm:p-6 ${r.included ? "" : "opacity-70"}`}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 break-words font-semibold text-ink">{name}</h3>
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-sm tabular-nums text-slate">{num(hours)} hours</span>
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Remove ${name}`}
            className="flex h-11 w-11 items-center justify-center rounded-md text-slate transition-colors duration-150 hover:bg-danger-soft hover:text-danger focus-visible:outline-none focus-visible:shadow-focus-ring"
          >
            <Trash2 size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-title`} className="mb-1 block text-sm font-medium text-ink">
            Job title <span className="font-normal text-slate">(optional)</span>
          </label>
          <input id={`${id}-title`} className="input" value={r.title} placeholder="Project officer" onChange={(e) => onChange({ title: e.target.value })} />
        </div>
        <div>
          <label htmlFor={`${id}-org`} className="mb-1 block text-sm font-medium text-ink">
            Organisation <span className="font-normal text-slate">(optional)</span>
          </label>
          <input id={`${id}-org`} className="input" value={r.organisation} placeholder="Lagos State Ministry of Health" onChange={(e) => onChange({ organisation: e.target.value })} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor={`${id}-type`} className="mb-1 block text-sm font-medium text-ink">Kind of work</label>
          <select
            id={`${id}-type`}
            className="input"
            value={r.type}
            onChange={(e) => {
              const type = e.target.value as RoleType;
              const prevDefault = String(ROLE_TYPES.find((t) => t.value === r.type)!.hours);
              // Suggest typical hours for the new kind of work, unless the student already typed their own.
              const hoursPerWeek = r.hoursPerWeek === prevDefault ? String(ROLE_TYPES.find((t) => t.value === type)!.hours) : r.hoursPerWeek;
              onChange({ type, hoursPerWeek });
            }}
          >
            {ROLE_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-start`} className="mb-1 block text-sm font-medium text-ink">Started</label>
          <input
            id={`${id}-start`}
            type="date"
            className="input"
            max={todayIso()}
            value={r.start}
            aria-invalid={!!show("start")}
            aria-describedby={show("start") ? `${id}-start-err` : undefined}
            onChange={(e) => onChange({ start: e.target.value })}
            onBlur={() => onBlur("start")}
          />
          {show("start") && <p id={`${id}-start-err`} className="mt-1 text-sm text-danger">{show("start")}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-end`} className="mb-1 block text-sm font-medium text-ink">Finished</label>
          <input
            id={`${id}-end`}
            type="date"
            className="input disabled:bg-surface-2 disabled:text-slate"
            value={r.current ? "" : r.end}
            disabled={r.current}
            aria-invalid={!!show("end")}
            aria-describedby={show("end") ? `${id}-end-err` : undefined}
            onChange={(e) => onChange({ end: e.target.value })}
            onBlur={() => onBlur("end")}
          />
          <label className="mt-2 flex min-h-touch cursor-pointer items-center gap-2 text-sm text-ink">
            <input type="checkbox" className="h-5 w-5 accent-plum" checked={r.current} onChange={(e) => onChange({ current: e.target.checked })} />
            I still work here
          </label>
          {show("end") && !r.current && <p id={`${id}-end-err`} className="text-sm text-danger">{show("end")}</p>}
        </div>
        {numberField("hoursPerWeek", "Hours per week", 80, "Your usual working hours in a week.")}
        {numberField("weeksPerYear", "Weeks worked per year", 52, "52, less holidays and weeks you did not work.")}
      </div>

      <label className="mt-3 flex min-h-touch cursor-pointer items-center gap-2 text-sm text-ink">
        <input type="checkbox" className="h-5 w-5 accent-plum" checked={r.included} onChange={(e) => onChange({ included: e.target.checked })} />
        Count this role in my total
      </label>
    </li>
  );
}

function TargetCard({ total, target, preset }: { total: number; target: number; preset: ReturnType<typeof calculate>["preset"] }) {
  const meets = total >= target;
  const percent = Math.min(100, (total / target) * 100);
  return (
    <div className="rounded-xl bg-white p-5">
      <h3 className="font-semibold text-ink">{preset ? preset.name : "Your target"}</h3>
      <p className="mt-1 text-sm tabular-nums text-slate">
        <span className="font-semibold text-ink">{num(total)}</span> of {num(target)} hours
      </p>
      <div
        className="mt-3 h-2 overflow-hidden rounded-full bg-surface-2"
        role="progressbar"
        aria-label={`${num(total)} of ${num(target)} hours`}
        aria-valuemin={0}
        aria-valuemax={target}
        aria-valuenow={Math.min(total, target)}
      >
        <div className={`h-full rounded-full ${meets ? "bg-ok" : "bg-plum"}`} style={{ width: `${percent}%` }} />
      </div>
      <p className={`mt-3 flex items-center gap-2 text-sm font-semibold ${meets ? "text-ok" : "text-ink"}`}>
        {meets ? <CheckCircle2 size={16} aria-hidden="true" className="shrink-0" /> : <CircleDashed size={16} aria-hidden="true" className="shrink-0" />}
        {meets ? "Meets this minimum" : `${num(target - total)} hours short`}
      </p>
      {preset && (
        <>
          <p className="mt-3 text-sm font-medium text-ink">What {preset.funder} counts</p>
          <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-soft">
            {preset.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
          <p className="mt-2 text-sm text-ink-soft">Untick any role it does not accept.</p>
          <a
            href={preset.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-touch items-center gap-1.5 text-sm font-semibold text-plum underline"
          >
            {preset.source.label}
            <ExternalLink size={14} aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        </>
      )}
    </div>
  );
}
