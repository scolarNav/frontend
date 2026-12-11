"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { Modal } from "@/components/ui/Modal";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, EmptyState, ErrorState } from "@/components/ui/States";

interface EmailJob {
  kind: "holding" | "launch";
  running: boolean;
  total: number;
  sent: number;
  failed: number;
  startedAt?: string;
  finishedAt?: string;
}

interface AccessOverview {
  inviteOnly: boolean;
  launchedAt?: string;
  updatedAt?: string;
  allowed: { email: string; hasAccount: boolean; fullName?: string }[];
  admins: { email: string; fullName?: string }[];
  /** pending: no launch email yet. holdingPending: not yet told the site isn't open. */
  waitlist: { total: number; pending: number; holdingPending: number };
  emailJob: EmailJob | null;
}

interface WaitlistEntry {
  _id: string;
  email: string;
  fullName?: string;
  country?: string;
  state?: string;
  source: "register" | "google" | "login" | "existing_account" | "form";
  attempts: number;
  createdAt: string;
  lastAttemptAt: string;
  holdingNotifiedAt?: string;
  holdingError?: string;
  notifiedAt?: string;
  notifyError?: string;
}

interface WaitlistPage {
  entries: WaitlistEntry[];
  total: number;
  page: number;
  pages: number;
}

const SOURCE_LABEL: Record<WaitlistEntry["source"], string> = {
  register: "Tried to sign up",
  google: "Tried Google sign-up",
  login: "Tried to log in",
  existing_account: "Had an account",
  form: "Joined the list",
};

const STATUS_FILTERS = [
  { key: "all", label: "Everyone" },
  { key: "not_told", label: "Not told yet" },
  { key: "told", label: "Told, waiting" },
  { key: "notified", label: "Launch email sent" },
] as const;

const JOB_NOUN = { holding: "\"not ready yet\" emails", launch: "launch emails" } as const;

const fmtDate = (d?: string) =>
  d ? new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "";

const errMsg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

export default function AccessPanel() {
  const [data, setData] = useState<AccessOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<null | "launch" | "open" | "close" | "holding" | { remove: string }>(null);

  const [newEmail, setNewEmail] = useState("");
  const [newEmailError, setNewEmailError] = useState<string | null>(null);

  const [wl, setWl] = useState<WaitlistPage | null>(null);
  const [wlError, setWlError] = useState<string | null>(null);
  const [wlLoading, setWlLoading] = useState(false);
  const [wlStatus, setWlStatus] = useState<(typeof STATUS_FILTERS)[number]["key"]>("all");
  const [wlPage, setWlPage] = useState(1);
  const [wlQ, setWlQ] = useState("");
  const [wlQuery, setWlQuery] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await api.get<AccessOverview>("/admin/access"));
    } catch (e) {
      setError(errMsg(e, "Could not load access settings."));
    }
  }, []);

  const loadWaitlist = useCallback(async () => {
    setWlError(null);
    setWlLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(wlPage), status: wlStatus, ...(wlQuery && { q: wlQuery }) });
      setWl(await api.get<WaitlistPage>(`/admin/access/waitlist?${qs}`));
    } catch (e) {
      setWlError(errMsg(e, "Could not load the waitlist."));
    } finally {
      setWlLoading(false);
    }
  }, [wlPage, wlStatus, wlQuery]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { loadWaitlist(); }, [loadWaitlist]);

  // While launch emails are going out, refresh the counts every few seconds.
  const sending = !!data?.emailJob?.running;
  useEffect(() => {
    if (!sending) return;
    const t = setInterval(() => { load(); loadWaitlist(); }, 3000);
    return () => clearInterval(t);
  }, [sending, load, loadWaitlist]);

  /** Runs an admin action and shows its result. Resolves true when it worked. */
  async function run(key: string, fn: () => Promise<AccessOverview>): Promise<boolean> {
    setBusy(key);
    setActionError(null);
    try {
      setData(await fn());
      setConfirm(null);
      loadWaitlist();
      return true;
    } catch (e) {
      setActionError(errMsg(e, "That didn't work. Please try again."));
      setConfirm(null);
      return false;
    } finally {
      setBusy(null);
    }
  }

  const setInviteOnly = (inviteOnly: boolean) =>
    run(inviteOnly ? "close" : "open", () => api.patch<AccessOverview>("/admin/access", { inviteOnly }));
  const launch = () => run("launch", () => api.post<AccessOverview>("/admin/access/launch", {}));
  const tellNotReady = () =>
    run("holding", () => api.post<AccessOverview>("/admin/access/notify-not-ready", {}));
  const allow = (email: string) =>
    run(`allow:${email}`, () => api.post<AccessOverview>("/admin/access/allowed", { email }));
  const disallow = (email: string) =>
    run(`remove:${email}`, () => api.delete<AccessOverview>(`/admin/access/allowed/${encodeURIComponent(email)}`));

  async function removeEntry(entry: WaitlistEntry) {
    setBusy(`entry:${entry._id}`);
    setActionError(null);
    try {
      await api.delete(`/admin/access/waitlist/${entry._id}`);
      await Promise.all([load(), loadWaitlist()]);
    } catch (e) {
      setActionError(errMsg(e, "Could not remove that entry."));
    } finally {
      setBusy(null);
    }
  }

  function submitNewEmail(e: React.FormEvent) {
    e.preventDefault();
    const email = newEmail.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNewEmailError("Enter a full email address, for example name@example.com.");
      return;
    }
    setNewEmailError(null);
    allow(email).then((ok) => ok && setNewEmail(""));
  }

  if (error) return <ErrorState title="Access settings did not load" message={error} onRetry={load} />;
  if (!data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-40" />
        <Skeleton className="h-56" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  // The waitlist already includes blocked accounts, so these counts are the real number of people.
  const toEmail = data.waitlist.pending;
  const toTell = data.waitlist.holdingPending;
  const allowedSet = new Set(data.allowed.map((a) => a.email));
  const job = data.emailJob;

  return (
    <div className="space-y-8">
      {actionError && <Alert variant="danger">{actionError}</Alert>}

      {/* Site access */}
      <section aria-labelledby="access-status" className="card card-pad space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="access-status" className="font-hero font-bold text-xl text-ink">Site access</h2>
          <span className={`badge ${data.inviteOnly ? "badge-warn" : "badge-ok"}`}>
            {data.inviteOnly ? "Invite only" : "Open to everyone"}
          </span>
        </div>

        {data.inviteOnly ? (
          <p className="max-w-prose text-sm text-ink-soft">
            Only the {data.allowed.length} people below and admins can sign up, log in or use the site. Everyone else
            sees a &quot;you&apos;re on the list&quot; message, is added to the waitlist, and gets one email saying the site
            isn&apos;t open yet.
          </p>
        ) : (
          <p className="max-w-prose text-sm text-ink-soft">
            Anyone can sign up and log in.
            {data.launchedAt && <> Opened on {fmtDate(data.launchedAt)}.</>}
          </p>
        )}

        {job?.running ? (
          <Alert variant="info">
            Sending {JOB_NOUN[job.kind]}: {job.sent + job.failed} of {job.total} done
            {job.failed > 0 && `, ${job.failed} failed`}. You can leave this page; sending continues.
          </Alert>
        ) : job?.finishedAt ? (
          <Alert variant={job.failed > 0 ? "warn" : "ok"}>
            Finished sending {JOB_NOUN[job.kind]}: {job.sent} sent
            {job.failed > 0 && `, ${job.failed} failed. The failed ones are still waiting, so you can send again`}.
          </Alert>
        ) : null}

        <div className="flex flex-wrap gap-3">
          {data.inviteOnly ? (
            <>
              <button type="button" onClick={() => setConfirm("launch")} disabled={!!busy || sending} className="btn-secondary">
                Open the site and email the waitlist
              </button>
              <button type="button" onClick={() => setConfirm("open")} disabled={!!busy || sending} className="btn-secondary">
                Open without emailing
              </button>
            </>
          ) : (
            <>
              {toEmail > 0 && (
                <button type="button" onClick={() => setConfirm("launch")} disabled={!!busy || sending} className="btn-brand">
                  Email {toEmail} {toEmail === 1 ? "person" : "people"} on the waitlist
                </button>
              )}
              <button type="button" onClick={() => setConfirm("close")} disabled={!!busy || sending} className="btn-secondary">
                Switch back to invite only
              </button>
            </>
          )}
        </div>
      </section>

      {/* Allowlist */}
      <section aria-labelledby="access-allowed" className="space-y-4">
        <div>
          <h2 id="access-allowed" className="font-hero font-bold text-xl text-ink">People who can get in</h2>
          <p className="mt-1 text-sm text-slate">These emails can sign up and use the site while it is invite only.</p>
        </div>

        <form onSubmit={submitNewEmail} noValidate className="flex flex-wrap items-start gap-3">
          <div className="w-full max-w-sm">
            <label htmlFor="access-new-email" className="label">Email address</label>
            <input
              id="access-new-email"
              type="email"
              autoComplete="off"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              onBlur={() => newEmailError && setNewEmailError(null)}
              aria-invalid={!!newEmailError}
              aria-describedby={newEmailError ? "access-new-email-error" : undefined}
              placeholder="e.g. name@example.com"
              className="input"
            />
            {newEmailError && <p id="access-new-email-error" className="mt-1.5 text-sm text-danger">{newEmailError}</p>}
          </div>
          <button type="submit" disabled={busy?.startsWith("allow:")} aria-busy={busy?.startsWith("allow:")} className="btn-brand sm:mt-7">
            Add email
          </button>
        </form>

        {data.allowed.length === 0 ? (
          <EmptyState title="Nobody is on the list" description="Add an email above to let that person in before launch. Admins always have access." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Email</th>
                  <th scope="col">Account</th>
                  <th scope="col"><span className="sr-only">Remove</span></th>
                </tr>
              </thead>
              <tbody>
                {data.allowed.map((a) => (
                  <tr key={a.email}>
                    <td className="break-all">
                      <p className="font-semibold text-ink">{a.email}</p>
                      {a.fullName && <p className="text-slate">{a.fullName}</p>}
                    </td>
                    <td className="whitespace-nowrap text-slate">{a.hasAccount ? "Signed up" : "Not signed up yet"}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        onClick={() => setConfirm({ remove: a.email })}
                        disabled={!!busy}
                        className="btn-secondary btn-sm"
                        aria-label={`Remove ${a.email}`}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data.admins.length > 0 && (
          <p className="text-sm text-slate">
            Admins always have access: {data.admins.map((a) => a.email).join(", ")}.
          </p>
        )}
      </section>

      {/* Waitlist */}
      <section aria-labelledby="access-waitlist" className="space-y-4">
        <div>
          <h2 id="access-waitlist" className="font-hero font-bold text-xl text-ink">Waitlist</h2>
          <p className="mt-1 text-sm text-slate">
            Existing accounts that are not on your list, and people who tried to sign up or log in while the site was
            invite only. {data.waitlist.total} in total.
            {data.inviteOnly && <> {toTell} not told yet that the site isn&apos;t ready.</>}
          </p>
        </div>

        {data.inviteOnly && (
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setConfirm("holding")}
              disabled={toTell === 0 || !!busy || sending}
              className="btn-brand"
            >
              {toTell === 0
                ? "Everyone has been told"
                : `Email ${toTell} ${toTell === 1 ? "person" : "people"} that the site isn't ready`}
            </button>
            <p className="text-sm text-slate">New people who are turned away get this email automatically.</p>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-4">
          <div role="group" aria-label="Filter waitlist" className="flex gap-2">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                aria-pressed={wlStatus === f.key}
                onClick={() => { setWlStatus(f.key); setWlPage(1); }}
                className={`min-h-touch rounded-md px-4 text-sm font-semibold transition-colors duration-150 ${wlStatus === f.key ? "bg-plum text-white" : "bg-white text-ink-soft hover:bg-lilac"}`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <form
            role="search"
            className="flex gap-2"
            onSubmit={(e) => { e.preventDefault(); setWlQuery(wlQ.trim()); setWlPage(1); }}
          >
            <label htmlFor="access-wl-search" className="sr-only">Search the waitlist by name or email</label>
            <input id="access-wl-search" type="search" value={wlQ} onChange={(e) => setWlQ(e.target.value)} placeholder="Name or email" className="input" />
            <button type="submit" className="btn-secondary">Search</button>
          </form>
        </div>

        {wlError ? (
          <ErrorState title="The waitlist did not load" message={wlError} onRetry={loadWaitlist} />
        ) : wlLoading && !wl ? (
          <Skeleton className="h-64" />
        ) : wl && wl.entries.length === 0 ? (
          <EmptyState
            title={wlQuery || wlStatus !== "all" ? "No one matches" : "No one on the waitlist yet"}
            description={
              wlQuery || wlStatus !== "all"
                ? "Try a different search or filter."
                : "When someone who isn't invited tries to sign up or log in, they'll appear here."
            }
          />
        ) : wl ? (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Person</th>
                    <th scope="col">How they came</th>
                    <th scope="col">Added</th>
                    <th scope="col">Emails</th>
                    <th scope="col"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {wl.entries.map((w) => {
                    const isAllowed = allowedSet.has(w.email);
                    return (
                      <tr key={w._id}>
                        <td className="break-all">
                          <p className="font-semibold text-ink">{w.fullName || w.email}</p>
                          {w.fullName && <p className="text-slate">{w.email}</p>}
                          {(w.state || w.country) && <p className="text-slate">{[w.state, w.country].filter(Boolean).join(", ")}</p>}
                        </td>
                        <td className="text-slate">
                          {SOURCE_LABEL[w.source]}
                          {w.attempts > 1 && <span className="block tabular-nums">{w.attempts} tries</span>}
                        </td>
                        <td className="whitespace-nowrap tabular-nums text-slate">{fmtDate(w.createdAt)}</td>
                        <td className="whitespace-nowrap">
                          {w.notifiedAt ? (
                            <span className="badge badge-ok">Launch email {fmtDate(w.notifiedAt)}</span>
                          ) : w.notifyError ? (
                            <span className="badge badge-warn" title={w.notifyError}>Launch email failed</span>
                          ) : w.holdingNotifiedAt ? (
                            <span className="badge">Told {fmtDate(w.holdingNotifiedAt)}</span>
                          ) : w.holdingError ? (
                            <span className="badge badge-warn" title={w.holdingError}>Email failed, not told</span>
                          ) : (
                            <span className="text-slate">Not told yet</span>
                          )}
                        </td>
                        <td>
                          <div className="flex justify-end gap-2">
                            {data.inviteOnly && (
                              isAllowed ? (
                                <span className="flex items-center px-2 text-sm text-slate">Has access</span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => allow(w.email)}
                                  disabled={!!busy}
                                  aria-busy={busy === `allow:${w.email}`}
                                  className="btn-secondary btn-sm"
                                  aria-label={`Let ${w.email} in now`}
                                >
                                  Let in now
                                </button>
                              )
                            )}
                            <button
                              type="button"
                              onClick={() => removeEntry(w)}
                              disabled={!!busy}
                              aria-busy={busy === `entry:${w._id}`}
                              className="btn-secondary btn-sm"
                              aria-label={`Remove ${w.email} from the waitlist`}
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate tabular-nums">{wl.total} {wl.total === 1 ? "person" : "people"}</p>
              <div className="flex gap-2">
                <button type="button" onClick={() => setWlPage((p) => Math.max(1, p - 1))} disabled={wlPage <= 1} className="btn-secondary btn-sm">Previous</button>
                <span className="flex items-center px-2 text-sm tabular-nums text-slate">Page {wl.page} of {wl.pages}</span>
                <button type="button" onClick={() => setWlPage((p) => p + 1)} disabled={wlPage >= wl.pages} className="btn-secondary btn-sm">Next</button>
              </div>
            </div>
          </>
        ) : null}
      </section>

      {/* Confirmations */}
      <Modal
        open={confirm === "launch"}
        onClose={() => setConfirm(null)}
        title={data.inviteOnly ? "Open the site and email the waitlist?" : "Email the waitlist?"}
      >
        <p className="text-sm text-ink-soft">
          {data.inviteOnly && "Anyone will be able to sign up and log in. "}
          We&apos;ll email the <span className="tabular-nums">{toEmail}</span>{" "}
          {toEmail === 1 ? "person" : "people"} on the waitlist who haven&apos;t had the launch email, including accounts
          that were blocked. Each person gets it once.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => setConfirm(null)} className="btn-secondary">Cancel</button>
          <button type="button" onClick={launch} disabled={busy === "launch"} aria-busy={busy === "launch"} className="btn-brand">
            {data.inviteOnly ? "Open the site and send emails" : "Send emails"}
          </button>
        </div>
      </Modal>

      <Modal open={confirm === "holding"} onClose={() => setConfirm(null)} title="Tell people the site isn't ready?">
        <p className="text-sm text-ink-soft">
          We&apos;ll email the <span className="tabular-nums">{toTell}</span> {toTell === 1 ? "person" : "people"} on the
          waitlist who haven&apos;t heard from us. It says ScolarNav is still being finished, their account is safe if they
          have one, and we&apos;ll email them the day it opens. Each person gets it once.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => setConfirm(null)} className="btn-secondary">Cancel</button>
          <button type="button" onClick={tellNotReady} disabled={busy === "holding"} aria-busy={busy === "holding"} className="btn-brand">
            Send emails
          </button>
        </div>
      </Modal>

      <Modal open={confirm === "open"} onClose={() => setConfirm(null)} title="Open the site without emailing?">
        <p className="text-sm text-ink-soft">
          Anyone will be able to sign up and log in. No one on the waitlist is emailed. You can send the launch emails
          later from this page.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => setConfirm(null)} className="btn-secondary">Cancel</button>
          <button type="button" onClick={() => setInviteOnly(false)} disabled={busy === "open"} aria-busy={busy === "open"} className="btn-brand">
            Open the site
          </button>
        </div>
      </Modal>

      <Modal open={confirm === "close"} onClose={() => setConfirm(null)} title="Switch back to invite only?">
        <p className="text-sm text-ink-soft">
          Only the people on your list and admins will be able to use the site. Everyone else who is logged in will be
          signed out on their next page load.
        </p>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <button type="button" onClick={() => setConfirm(null)} className="btn-secondary">Cancel</button>
          <button type="button" onClick={() => setInviteOnly(true)} disabled={busy === "close"} aria-busy={busy === "close"} className="btn-danger">
            Switch to invite only
          </button>
        </div>
      </Modal>

      <Modal
        open={typeof confirm === "object" && confirm !== null}
        onClose={() => setConfirm(null)}
        title="Remove this person's access?"
      >
        {typeof confirm === "object" && confirm !== null && (
          <>
            <p className="text-sm text-ink-soft">
              <span className="font-semibold text-ink break-all">{confirm.remove}</span> will no longer be able to use
              the site while it is invite only. If they have an account, they&apos;ll be signed out.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <button type="button" onClick={() => setConfirm(null)} className="btn-secondary">Cancel</button>
              <button
                type="button"
                onClick={() => disallow(confirm.remove)}
                disabled={busy === `remove:${confirm.remove}`}
                aria-busy={busy === `remove:${confirm.remove}`}
                className="btn-danger"
              >
                Remove access
              </button>
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
