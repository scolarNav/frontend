/**
 * Work-experience hours calculator (public tool at /tools/work-experience-calculator). Runs in the browser only:
 * no AI, no server calls.
 *
 * Method, the same one funders publish: hours per week x weeks worked per year x years in the role.
 *  - Swedish Institute example: 40 h x 50 weeks x 1 year = 2,000 h.
 *  - Chevening: "multiplying the number of weeks worked by the number of hours worked per week".
 * Scholarships differ only in which work they accept, so those rules are short notes on the quick-pick targets.
 * Notes were checked against the funders' own pages on RULES_CHECKED; re-read the linked pages each cycle.
 */

export const RULES_CHECKED = "3 December 2026";

export type RoleType = "full_time" | "part_time" | "self_employed" | "internship" | "voluntary";

export const ROLE_TYPES: { value: RoleType; label: string; hours: number }[] = [
  { value: "full_time", label: "Full-time job", hours: 40 },
  { value: "part_time", label: "Part-time job", hours: 20 },
  { value: "self_employed", label: "Self-employed or freelance", hours: 20 },
  { value: "internship", label: "Internship (paid or unpaid)", hours: 40 },
  { value: "voluntary", label: "Volunteer work", hours: 10 },
];

/** Starting value for weeks worked in a year: 52 less about two weeks off, as in the Swedish Institute's own example. */
export const DEFAULT_WEEKS = 50;

export interface Role {
  id: string;
  title: string;
  organisation: string;
  type: RoleType;
  start: string; // yyyy-mm-dd
  end: string; // yyyy-mm-dd, "" when current
  current: boolean;
  hoursPerWeek: string; // kept as typed; parsed when counting
  weeksPerYear: string;
  /** Untick to leave a role out, for a scholarship that does not accept it. */
  included: boolean;
}

export interface Settings {
  /** Hours count up to this date: today, or the cut-off date in the scholarship's call. */
  countUntil: string;
  /** The minimum the student is checking against; "" for none. */
  target: string;
  /** Set when the target came from a quick pick, so its notes can be shown. */
  preset: string;
}

export interface CommonTarget {
  id: string;
  name: string;
  /** For "What ___ counts". */
  funder: string;
  hours: number;
  notes: string[];
  source: { label: string; url: string };
}

export const COMMON_TARGETS: CommonTarget[] = [
  {
    id: "chevening",
    name: "Chevening",
    funder: "Chevening",
    hours: 2800,
    notes: [
      "Only work done after you finished your undergraduate degree counts, and it must span at least two years.",
      "Full-time and part-time jobs, volunteer work and paid or unpaid internships count.",
      "The application form takes up to 15 periods of work.",
    ],
    source: { label: "Chevening work experience rules", url: "https://www.chevening.org/scholarships/who-can-apply/work-experience/" },
  },
  {
    id: "sisgp",
    name: "Swedish Institute (SISGP)",
    funder: "the Swedish Institute",
    hours: 3000,
    notes: [
      "The hours must come from no more than three employers.",
      "Only work completed before the date in that year's call counts. Set \"Count hours up to\" to that date.",
    ],
    source: {
      label: "Swedish Institute scholarship page",
      url: "https://si.se/en/apply/scholarships/swedish-institute-scholarships-for-global-professionals/",
    },
  },
];

const DAY = 86_400_000;
const parse = (s: string) => (s ? new Date(`${s}T00:00:00Z`).getTime() : NaN);
const addYears = (t: number, n: number) => {
  const d = new Date(t);
  return Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate());
};

export const todayIso = () => new Date().toISOString().slice(0, 10);

let seq = 0;
export function newRole(type: RoleType = "full_time", id?: string): Role {
  return {
    id: id ?? `r${Date.now().toString(36)}${(seq++).toString(36)}`,
    title: "",
    organisation: "",
    type,
    start: "",
    end: "",
    current: false,
    hoursPerWeek: String(ROLE_TYPES.find((t) => t.value === type)!.hours),
    weeksPerYear: String(DEFAULT_WEEKS),
    included: true,
  };
}

type RoleField = "start" | "end" | "hoursPerWeek" | "weeksPerYear";

/** What is wrong with a role, by field, or an empty object when it can be counted. */
export function roleErrors(r: Role): Partial<Record<RoleField, string>> {
  const e: Partial<Record<RoleField, string>> = {};
  const start = parse(r.start);
  const end = parse(r.end);
  const h = Number(r.hoursPerWeek);
  const w = Number(r.weeksPerYear);
  if (!r.start) e.start = "Add the date you started.";
  else if (start > Date.now()) e.start = "The start date is in the future.";
  if (!r.current && !r.end) e.end = "Add the date you finished, or tick that you still work here.";
  else if (!r.current && !Number.isNaN(start) && end < start) e.end = "The end date is before the start date.";
  if (!r.hoursPerWeek.trim() || !Number.isFinite(h) || h <= 0) e.hoursPerWeek = "Enter your usual hours per week.";
  else if (h > 80) e.hoursPerWeek = "Enter 80 hours or fewer.";
  if (!r.weeksPerYear.trim() || !Number.isFinite(w) || w <= 0) e.weeksPerYear = "Enter how many weeks a year you worked.";
  else if (w > 52) e.weeksPerYear = "A year has 52 weeks. Enter 52 or fewer.";
  return e;
}

export const isCountable = (r: Role) => Object.keys(roleErrors(r)).length === 0;

/**
 * Years in a role from its start to its end (both days included), stopped at `until`. Whole years are counted by
 * anniversary, so 8 Feb 2026 to 7 Feb 2027 is exactly 1 year; the rest is a share of the following year.
 */
export function roleYears(r: Role, until: number): number {
  if (!isCountable(r)) return 0;
  const start = parse(r.start);
  const endExclusive = Math.min(r.current ? until : parse(r.end), until) + DAY;
  if (endExclusive <= start) return 0;
  let whole = 0;
  while (addYears(start, whole + 1) <= endExclusive) whole++;
  const from = addYears(start, whole);
  return whole + (endExclusive - from) / (addYears(start, whole + 1) - from);
}

/** hours per week x weeks worked per year x years */
export function roleHours(r: Role, until: number): number {
  return Math.round(Number(r.hoursPerWeek) * Number(r.weeksPerYear) * roleYears(r, until));
}

/** Roles in the total that overlap in time, so the student can make sure the weekly hours are real. */
export function overlappingPairs(roles: Role[], until: number): [Role, Role][] {
  const ok = roles.filter((r) => r.included && isCountable(r));
  const endOf = (r: Role) => Math.min(r.current ? until : parse(r.end), until);
  const out: [Role, Role][] = [];
  for (let i = 0; i < ok.length; i++)
    for (let j = i + 1; j < ok.length; j++) {
      const a = ok[i], b = ok[j];
      if (parse(a.start) <= endOf(b) && parse(b.start) <= endOf(a)) out.push([a, b]);
    }
  return out;
}

export const roleLabel = (r: Role, index: number) => r.title.trim() || r.organisation.trim() || `Role ${index + 1}`;

export function calculate(roles: Role[], s: Settings) {
  const until = Number.isNaN(parse(s.countUntil)) ? Date.now() : parse(s.countUntil);
  const rows = roles.map((r, i) => ({
    id: r.id,
    label: roleLabel(r, i),
    included: r.included,
    countable: isCountable(r),
    hoursPerWeek: Number(r.hoursPerWeek),
    weeksPerYear: Number(r.weeksPerYear),
    years: roleYears(r, until),
    hours: roleHours(r, until),
  }));
  const counted = rows.filter((x) => x.included && x.countable);
  const total = counted.reduce((t, x) => t + x.hours, 0);
  const target = Number(s.target);
  const hasTarget = s.target.trim() !== "" && Number.isFinite(target) && target > 0;
  const names = new Map(rows.map((x) => [x.id, x.label]));
  return {
    until,
    total,
    rows,
    countedCount: counted.length,
    leftOut: rows.filter((x) => !x.included && x.countable).length,
    target: hasTarget ? Math.round(target) : null,
    preset: COMMON_TARGETS.find((t) => t.id === s.preset && hasTarget && t.hours === Math.round(target)) ?? null,
    overlaps: overlappingPairs(roles, until).map(([a, b]) => [names.get(a.id)!, names.get(b.id)!] as const),
  };
}
