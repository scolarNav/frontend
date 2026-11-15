"use client";

import { useCallback, useEffect, useState } from "react";
import { Camera, CircleCheck, Download, ExternalLink, Mail, FileText, TriangleAlert } from "lucide-react";
import { api, ApiError, downloadFile } from "@/lib/api";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, EmptyState, ErrorState } from "@/components/ui/States";

type Status = "pending" | "approved" | "rejected";
type Strength = "strong" | "medium" | "weak";

interface Signals {
  fromAddress?: string;
  fromDomain?: string;
  subject?: string;
  sentAt?: string;
  toAddress?: string;
  sentToAccountEmail?: boolean;
  forwardedBySelf?: boolean;
  dkim?: "pass_aligned" | "pass_other_domain" | "fail" | "key_unavailable" | "unsigned";
  dkimDomains?: string[];
  pdfProducer?: string;
  pdfCreator?: string;
  pdfCreatedAt?: string;
  pdfModifiedAt?: string;
  pdfHasSignature?: boolean;
  pdfRevisions?: number;
  officialDomain?: string;
  flags: string[];
  positives: string[];
  strength: Strength;
}

interface ProofRow {
  _id: string;
  userId: { _id: string; fullName: string; email: string; country?: string; createdAt?: string } | null;
  opportunityId?: string | { _id: string; title: string; provider?: string; officialUrl?: string; country?: string } | null;
  scholarshipUrl?: string;
  scholarshipTitle: string;
  awardYear: number;
  nameOnAward: string;
  proofKind: "email" | "pdf" | "image";
  fileName: string;
  fileSize: number;
  supportingUrl?: string;
  source: "outcome" | "coach" | "direct";
  signals: Signals;
  textExcerpt?: string;
  status: Status;
  reviewNote?: string;
  reviewedAt?: string;
  reviewedBy?: { fullName: string };
  decisionEmail?: { status: "sent" | "failed"; at: string; error?: string };
  createdAt: string;
}

interface Detail {
  verification: ProofRow;
  duplicates: { _id: string; status: string; createdAt: string; scholarshipTitle: string; userId: { fullName: string; email: string } | null }[];
  history: { _id: string; scholarshipTitle: string; awardYear: number; status: string; createdAt: string; reviewNote?: string }[];
  hasFile: boolean;
}

interface Invite {
  userId: string;
  fullName: string;
  email: string;
  invitedAt: string;
  note?: string;
  applied: boolean;
}

const STRENGTH: Record<Strength, { label: string; cls: string }> = {
  strong: { label: "Strong", cls: "badge-ok" },
  medium: { label: "Check", cls: "badge-warn" },
  weak: { label: "Doubtful", cls: "badge-danger" },
};

const DKIM_LABEL: Record<NonNullable<Signals["dkim"]>, string> = {
  pass_aligned: "Signature valid, signed by the sender's domain",
  pass_other_domain: "Signature valid, signed by another domain",
  fail: "Signature broken: changed after sending",
  key_unavailable: "Signature can't be checked (key retired)",
  unsigned: "Not signed",
};

const CARD = "rounded-3xl bg-white p-5 sm:p-6";
const when = (iso?: string) => (iso ? new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" }) : "Not found");
const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

function ProofDetail({ id, onDecided }: { id: string; onDecided: (message: { ok: boolean; text: string }) => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<"approve" | "reject" | "file" | "resend" | null>(null);
  const [emailState, setEmailState] = useState<ProofRow["decisionEmail"]>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.get<Detail>(`/admin/awards/${id}`)
      .then(setDetail)
      .catch((e) => setFailed(e instanceof ApiError ? e.message : "Could not load this proof."));
  }, [id]);

  if (failed) return <Alert variant="danger" className="mt-4">{failed}</Alert>;
  if (!detail) return <Skeleton className="mt-4 h-64 w-full rounded-2xl" />;

  const v = detail.verification;
  const s = v.signals;
  const opp = v.opportunityId && typeof v.opportunityId === "object" ? v.opportunityId : null;
  const officialSite = opp?.officialUrl ?? v.scholarshipUrl;
  const decisionEmail = emailState ?? v.decisionEmail;

  async function resend() {
    setBusy("resend");
    setError(null);
    try {
      const r = await api.post<{ decisionEmail: ProofRow["decisionEmail"] }>(`/admin/awards/${v._id}/resend-email`);
      setEmailState(r.decisionEmail);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not resend the email.");
    } finally {
      setBusy(null);
    }
  }
  const quotedName = encodeURIComponent(`"${v.nameOnAward}" "${opp?.provider || v.scholarshipTitle}"`);

  async function decide(decision: "approve" | "reject") {
    if (decision === "reject" && note.trim().length < 10) {
      setError("Write a note for the student (at least 10 characters) so they know what to send instead.");
      return;
    }
    const question =
      decision === "approve"
        ? `Approve ${v.userId?.fullName}'s ${v.scholarshipTitle} award? They will be invited to coach, and the file will be deleted.`
        : `Reject ${v.userId?.fullName}'s proof? They will get your note, and the file will be deleted.`;
    if (!window.confirm(question)) return;
    setBusy(decision);
    setError(null);
    try {
      const r = await api.patch<{ verification: ProofRow }>(`/admin/awards/${v._id}`, { decision, note: note.trim() || undefined });
      const mail = r.verification.decisionEmail;
      const who = v.userId?.fullName ?? "The student";
      onDecided(
        mail?.status === "sent"
          ? { ok: true, text: `${decision === "approve" ? "Approved" : "Rejected"}. ${who} was emailed.` }
          : { ok: false, text: `${decision === "approve" ? "Approved" : "Rejected"}, but the email to ${who} failed${mail?.error ? ` (${mail.error})` : ""}. Resend it from the ${decision === "approve" ? "Approved" : "Rejected"} tab.` }
      );
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not save the decision.");
    } finally {
      setBusy(null);
    }
  }

  async function getFile() {
    setBusy("file");
    setError(null);
    try {
      await downloadFile(`/admin/awards/${v._id}/file`, v.fileName);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not download the file.");
    } finally {
      setBusy(null);
    }
  }

  const facts: [string, React.ReactNode][] =
    v.proofKind === "image"
      ? [["Type", "Photo or scan"], ["Public link", v.supportingUrl ?? "Not given"]]
      : v.proofKind === "email"
      ? [
          ["From", s.fromAddress ?? "Not found"],
          ["Subject", s.subject ?? "Not found"],
          ["Sent", when(s.sentAt)],
          ["To", `${s.toAddress ?? "Not found"}${s.sentToAccountEmail ? " (their account email)" : ""}`],
          ["Signature", s.dkim ? `${DKIM_LABEL[s.dkim]}${s.dkimDomains?.length ? ` (${s.dkimDomains.join(", ")})` : ""}` : "Not found"],
        ]
      : [
          ["Producer", s.pdfProducer ?? "Not found"],
          ["Creator", s.pdfCreator ?? "Not found"],
          ["Created", when(s.pdfCreatedAt)],
          ["Last modified", when(s.pdfModifiedAt)],
          ["Digital signature", s.pdfHasSignature ? "Present (check it in a PDF reader)" : "None"],
          ["Saves", String(s.pdfRevisions ?? 1)],
        ];

  return (
    <div className="mt-4 space-y-5 border-t border-rule pt-5">
      {error && <Alert variant="danger">{error}</Alert>}

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h4 className="text-sm font-semibold text-ink">What the checks found</h4>
          <ul className="mt-2 space-y-2">
            {s.flags.map((f) => (
              <li key={f} className="flex gap-2 text-sm text-ink">
                <TriangleAlert size={16} className="mt-0.5 shrink-0 text-warn" aria-label="Warning" />
                {f}
              </li>
            ))}
            {s.positives.map((f) => (
              <li key={f} className="flex gap-2 text-sm text-ink-soft">
                <CircleCheck size={16} className="mt-0.5 shrink-0 text-ok" aria-label="Checks out" />
                {f}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-slate">The checks only point you to what to look at. You make the decision.</p>
        </div>
        <dl className="grid grid-cols-3 gap-x-3 gap-y-2 text-sm">
          {facts.map(([k, val]) => (
            <div key={k} className="contents">
              <dt className="text-slate">{k}</dt>
              <dd className="col-span-2 break-words text-ink">{val}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div>
          <h4 className="text-sm font-semibold text-ink">The claim</h4>
          <dl className="mt-2 grid grid-cols-3 gap-x-3 gap-y-2 text-sm">
            <dt className="text-slate">Name on award</dt><dd className="col-span-2 text-ink">{v.nameOnAward}</dd>
            <dt className="text-slate">Account</dt><dd className="col-span-2 break-words text-ink">{v.userId?.fullName} · {v.userId?.email}{v.userId?.country ? ` · ${v.userId.country}` : ""}</dd>
            <dt className="text-slate">Scholarship</dt><dd className="col-span-2 text-ink">{v.scholarshipTitle} ({v.awardYear}){!opp ? " · not in our catalogue" : ""}</dd>
            <dt className="text-slate">Came from</dt><dd className="col-span-2 text-ink">{v.source === "outcome" ? "Marked the scholarship as won" : v.source === "coach" ? "Applying to coach" : "Verify page"}</dd>
            {v.supportingUrl && (
              <>
                <dt className="text-slate">Their link</dt>
                <dd className="col-span-2 break-all"><a href={v.supportingUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-plum underline">{v.supportingUrl}</a></dd>
              </>
            )}
          </dl>
        </div>
        <div>
          <h4 className="text-sm font-semibold text-ink">Check it yourself</h4>
          <ul className="mt-2 space-y-1 text-sm">
            {officialSite && (
              <li><a href={officialSite} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-plum underline">Official scholarship site <ExternalLink size={13} aria-hidden="true" /></a></li>
            )}
            <li><a href={`https://www.google.com/search?q=${quotedName}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-plum underline">Search the web for their name and the scholarship <ExternalLink size={13} aria-hidden="true" /></a></li>
            <li><a href={`https://www.linkedin.com/search/results/all/?keywords=${encodeURIComponent(`${v.nameOnAward} ${v.scholarshipTitle}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-touch items-center gap-1 text-plum underline">Search LinkedIn <ExternalLink size={13} aria-hidden="true" /></a></li>
          </ul>
        </div>
      </div>

      {detail.duplicates.length > 0 && (
        <Alert variant="danger">
          <p className="font-semibold">The same file was sent by another account</p>
          <ul className="mt-1 list-disc pl-5">
            {detail.duplicates.map((d) => (
              <li key={d._id}>{d.userId?.fullName} ({d.userId?.email}), {d.status}, {when(d.createdAt)}</li>
            ))}
          </ul>
        </Alert>
      )}

      {detail.history.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-ink">Their other submissions</h4>
          <ul className="mt-1 text-sm text-ink-soft">
            {detail.history.map((h) => (
              <li key={h._id}>{h.scholarshipTitle} ({h.awardYear}): {h.status}{h.reviewNote ? `, "${h.reviewNote}"` : ""}</li>
            ))}
          </ul>
        </div>
      )}

      {v.textExcerpt && (
        <div>
          <h4 className="text-sm font-semibold text-ink">Text from the {v.proofKind === "email" ? "email" : "letter"}</h4>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-2xl bg-lilac p-4 font-sans text-sm text-ink-soft">{v.textExcerpt}</pre>
        </div>
      )}

      {v.status === "pending" ? (
        <div className="space-y-3">
          <button type="button" onClick={getFile} disabled={!detail.hasFile || busy !== null} aria-busy={busy === "file"} className="btn-secondary btn-sm">
            <Download size={16} aria-hidden="true" />
            {busy === "file" ? "Downloading" : `Download ${v.proofKind === "email" ? "the .eml" : v.proofKind === "pdf" ? "the PDF" : "the image"} (${kb(v.fileSize)})`}
          </button>
          <div>
            <label htmlFor={`note-${v._id}`} className="label">Note to the student <span className="font-normal text-slate">(required to reject)</span></label>
            <textarea id={`note-${v._id}`} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="textarea" placeholder="For example: the letter is addressed to someone else. Please send the original award email." />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => decide("approve")} disabled={busy !== null} aria-busy={busy === "approve"} className="btn-brand rounded-xl">
              {busy === "approve" ? "Approving" : "Approve and invite to coach"}
            </button>
            <button type="button" onClick={() => decide("reject")} disabled={busy !== null} aria-busy={busy === "reject"} className="btn-danger">
              {busy === "reject" ? "Rejecting" : "Reject"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate">
            {v.status === "approved" ? "Approved" : "Rejected"} by {v.reviewedBy?.fullName ?? "an admin"} on {when(v.reviewedAt)}.
            {v.reviewNote ? ` Note: "${v.reviewNote}"` : ""} The file was deleted.
          </p>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className={decisionEmail?.status === "sent" ? "text-ok" : decisionEmail?.status === "failed" ? "text-danger" : "text-slate"}>
              {decisionEmail
                ? `${decisionEmail.status === "sent" ? "Decision email sent" : "Decision email failed"} on ${when(decisionEmail.at)}${decisionEmail.error ? ` (${decisionEmail.error})` : ""}`
                : "No record of a decision email (decided before emails were tracked)."}
            </span>
            <button type="button" onClick={resend} disabled={busy !== null} aria-busy={busy === "resend"} className="btn-secondary btn-sm">
              {busy === "resend" ? "Sending" : "Resend email"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PanelInvites() {
  const [invites, setInvites] = useState<Invite[] | null>(null);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    api.get<{ invites: Invite[] }>("/admin/coach-invites").then((d) => setInvites(d.invites)).catch(() => setInvites([]));
  }, []);
  useEffect(load, [load]);

  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api.post("/admin/coach-invites", { email: email.trim(), note: note.trim() || undefined });
      setMsg({ ok: true, text: `Invitation sent to ${email.trim()}.` });
      setEmail("");
      setNote("");
      load();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof ApiError ? err.message : "Could not send the invitation." });
    } finally {
      setBusy(false);
    }
  }

  async function revoke(i: Invite) {
    if (!window.confirm(`Withdraw the coaching invitation for ${i.fullName}?`)) return;
    await api.delete(`/admin/coach-invites/${i.userId}`).catch(() => {});
    load();
  }

  return (
    <section className={CARD} aria-labelledby="invite-heading">
      <h3 id="invite-heading" className="font-hero text-lg font-bold text-ink">Invite a selection panel member</h3>
      <p className="mt-1 text-sm text-slate">Panel members have no award letter, so they join by invitation. They need a ScolarNav account first.</p>
      <form onSubmit={invite} className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="pi-email" className="label">Their account email</label>
          <input id="pi-email" type="email" required autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className="input" />
        </div>
        <div>
          <label htmlFor="pi-note" className="label">Note in the email <span className="font-normal text-slate">(optional)</span></label>
          <input id="pi-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="You sat on the Chevening panel in 2023." />
        </div>
        <div className="md:col-span-2">
          <button type="submit" disabled={busy || !email.trim()} aria-busy={busy} className="btn-brand rounded-xl">{busy ? "Sending" : "Send invitation"}</button>
        </div>
      </form>
      {msg && <Alert variant={msg.ok ? "ok" : "danger"} className="mt-4">{msg.text}</Alert>}
      {invites && invites.length > 0 && (
        <ul className="mt-5 divide-y divide-rule">
          {invites.map((i) => (
            <li key={i.userId} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink">{i.fullName} <span className="font-normal text-slate">· {i.email}</span></p>
                <p className="text-sm text-slate">Invited {when(i.invitedAt)} · {i.applied ? "has applied" : "not applied yet"}</p>
              </div>
              {!i.applied && <button type="button" onClick={() => revoke(i)} className="btn-ghost btn-sm">Withdraw</button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function AwardProofsPanel() {
  const [status, setStatus] = useState<Status>("pending");
  const [rows, setRows] = useState<ProofRow[] | null>(null);
  const [counts, setCounts] = useState<Partial<Record<Status, number>>>({});
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    setRows(null);
    setError(null);
    api.get<{ verifications: ProofRow[]; counts: Partial<Record<Status, number>> }>(`/admin/awards?status=${status}`)
      .then((d) => { setRows(d.verifications); setCounts(d.counts); })
      .catch((e) => setError(e instanceof ApiError ? e.message : "Could not load award proofs."));
  }, [status]);
  useEffect(load, [load]);

  return (
    <div className="space-y-6">
      <section className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="max-w-xl text-sm text-slate">Approve a proof and the winner is invited to coach. Files are deleted when you decide.</p>
          </div>
          <div role="tablist" aria-label="Status" className="inline-flex gap-1 rounded-2xl bg-lilac p-1">
            {(["pending", "approved", "rejected"] as Status[]).map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={status === k}
                onClick={() => { setStatus(k); setOpen(null); }}
                className={`min-h-touch rounded-xl px-4 text-sm font-semibold capitalize transition-colors ${status === k ? "bg-plum text-white" : "text-ink-soft hover:bg-white"}`}
              >
                {k} <span className="tabular-nums">({counts[k] ?? 0})</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {notice && <Alert variant={notice.ok ? "ok" : "danger"}>{notice.text}</Alert>}

      {error ? (
        <ErrorState className="bg-white" message={error} onRetry={load} />
      ) : rows === null ? (
        <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-3xl" />)}</div>
      ) : rows.length === 0 ? (
        <EmptyState className="bg-white" title={status === "pending" ? "Nothing to review" : `No ${status} proofs`} description={status === "pending" ? "New award proofs appear here, and we email you when one arrives." : undefined} />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => {
            const strength = STRENGTH[r.signals?.strength ?? "medium"];
            const isOpen = open === r._id;
            return (
              <li key={r._id} className={CARD}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{r.userId?.fullName ?? "Deleted account"} <span className="font-normal text-slate">· {r.userId?.email}</span></p>
                    <p className="mt-0.5 text-sm text-ink-soft">{r.scholarshipTitle} ({r.awardYear})</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate">
                      {r.proofKind === "email" ? <Mail size={14} aria-hidden="true" /> : r.proofKind === "pdf" ? <FileText size={14} aria-hidden="true" /> : <Camera size={14} aria-hidden="true" />}
                      {r.proofKind === "email" ? "Original email" : r.proofKind === "pdf" ? "PDF letter" : "Photo or scan"} · sent {when(r.createdAt)}
                      {r.decisionEmail?.status === "failed" ? " · decision email failed" : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`badge ${strength.cls}`}>{strength.label}</span>
                    <button type="button" onClick={() => setOpen(isOpen ? null : r._id)} aria-expanded={isOpen} className="btn-secondary btn-sm">
                      {isOpen ? "Close" : status === "pending" ? "Review" : "Details"}
                    </button>
                  </div>
                </div>
                {!isOpen && r.signals?.flags?.[0] && (
                  <p className="mt-2 flex gap-2 text-sm text-ink-soft">
                    <TriangleAlert size={15} className="mt-0.5 shrink-0 text-warn" aria-hidden="true" />
                    {r.signals.flags[0]}
                    {r.signals.flags.length > 1 ? ` (+${r.signals.flags.length - 1} more)` : ""}
                  </p>
                )}
                {isOpen && <ProofDetail id={r._id} onDecided={(m) => { setNotice(m); setOpen(null); load(); }} />}
              </li>
            );
          })}
        </ul>
      )}

      <PanelInvites />
    </div>
  );
}
