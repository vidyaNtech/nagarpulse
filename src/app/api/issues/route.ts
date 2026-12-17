import { NextRequest, NextResponse } from "next/server";
import type { MapPin, Subordinate } from "@/lib/mockData";
import type { FieldDispatchRecord, StoredDispatchTokenEntry } from "@/lib/issueStore";
import { mutateSharedBlob, readSharedBlob } from "@/lib/serverSharedStore";

export const dynamic = "force-dynamic";

const ISSUES_BLOB_KEY = "nagarpulse_shared_issues_state_v1";

interface SharedOfficerRecord extends Subordinate {
  updatedAt?: string;
}

interface SharedIssuesState {
  issues: MapPin[];
  officers: SharedOfficerRecord[];
  dispatches: FieldDispatchRecord[];
  activeTokens: Record<string, StoredDispatchTokenEntry>;
  deletedIds: string[];
  updatedAt: string;
}

function emptyState(): SharedIssuesState {
  return {
    issues: [],
    officers: [],
    dispatches: [],
    activeTokens: {},
    deletedIds: [],
    updatedAt: new Date(0).toISOString(),
  };
}

function issueTimestampMs(issue: Partial<MapPin>): number {
  const candidates = [
    issue.updatedAt,
    issue.ratedAt,
    issue.resolvedAt,
    issue.authorityVerifiedAt,
    issue.proofSubmittedAt,
    issue.workStartedAt,
    issue.assignedAt,
    issue.delayUpdatedAt,
    issue.dispatchedAt,
    issue.reportedAt,
  ];
  let max = 0;
  for (const c of candidates) {
    if (!c) continue;
    const t = new Date(c).getTime();
    if (Number.isFinite(t) && t > max) max = t;
  }
  return max;
}

function mergeIssue(existing: MapPin | undefined, incoming: MapPin): MapPin {
  const nowIso = new Date().toISOString();
  const stampedIncoming: MapPin = {
    ...incoming,
    updatedAt: incoming.updatedAt ?? nowIso,
  };
  if (!existing) return stampedIncoming;

  const existingMs = issueTimestampMs(existing);
  const incomingMs = issueTimestampMs(stampedIncoming);
  if (incomingMs >= existingMs) {
    return {
      ...existing,
      ...stampedIncoming,
      updatedAt: stampedIncoming.updatedAt ?? nowIso,
    };
  }
  return existing;
}

function upsertOfficerInList(
  list: SharedOfficerRecord[],
  incoming: SharedOfficerRecord,
): SharedOfficerRecord[] {
  const nowIso = incoming.updatedAt ?? new Date().toISOString();
  const stamped: SharedOfficerRecord = { ...incoming, updatedAt: nowIso };
  const idx = list.findIndex(
    (o) =>
      o.wardId === stamped.wardId ||
      o.empId.toUpperCase() === stamped.empId.toUpperCase(),
  );
  if (idx === -1) return [stamped, ...list];
  const existingMs = list[idx].updatedAt ? new Date(list[idx].updatedAt!).getTime() : 0;
  const incomingMs = new Date(nowIso).getTime();
  if (incomingMs < existingMs) return list;
  return list.map((o, i) => (i === idx ? stamped : o));
}

export async function GET() {
  try {
    const state = await readSharedBlob<SharedIssuesState>(ISSUES_BLOB_KEY, emptyState);
    return NextResponse.json(
      {
        ok: true,
        issues: state.issues,
        officers: state.officers,
        dispatches: state.dispatches,
        activeTokens: state.activeTokens,
        deletedIds: state.deletedIds,
        updatedAt: state.updatedAt,
        serverTime: new Date().toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load shared issues." },
      { status: 500 },
    );
  }
}

async function handleWrite(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      id?: string;
      issue?: MapPin;
      patch?: Partial<MapPin>;
      issues?: MapPin[];
      officer?: SharedOfficerRecord;
      officers?: SharedOfficerRecord[];
      dispatch?: FieldDispatchRecord;
      tokenEntry?: StoredDispatchTokenEntry;
    };

    const nowIso = new Date().toISOString();

    const nextState = await mutateSharedBlob<SharedIssuesState>(
      ISSUES_BLOB_KEY,
      emptyState,
      (curr) => {
        const deletedSet = new Set(curr.deletedIds);
        let nextIssues = [...curr.issues];
        let nextOfficers = [...curr.officers];
        let nextDispatches = [...curr.dispatches];
        const nextTokens = { ...curr.activeTokens };

        if (body.action === "delete_issue" && body.id) {
          deletedSet.add(body.id);
          const target = nextIssues.find((i) => i.id === body.id);
          nextIssues = nextIssues.filter((i) => i.id !== body.id);
          nextDispatches = nextDispatches.filter((d) => d.issueId !== body.id);
          if (target) {
            const slugKey = target.ticketId.replace(/^#/, "").trim().toUpperCase();
            delete nextTokens[slugKey];
          }
          return {
            issues: nextIssues,
            officers: nextOfficers,
            dispatches: nextDispatches,
            activeTokens: nextTokens,
            deletedIds: Array.from(deletedSet),
            updatedAt: nowIso,
          };
        }

        if (body.issue && body.issue.id) {
          if (!deletedSet.has(body.issue.id) || body.action === "create_issue") {
            deletedSet.delete(body.issue.id);
            const idx = nextIssues.findIndex((i) => i.id === body.issue!.id);
            const merged = mergeIssue(idx >= 0 ? nextIssues[idx] : undefined, {
              ...body.issue,
              updatedAt: body.issue.updatedAt ?? nowIso,
            });
            if (idx >= 0) {
              nextIssues[idx] = merged;
            } else {
              nextIssues = [merged, ...nextIssues];
            }
          }
        }

        if (body.id && body.patch && !deletedSet.has(body.id)) {
          const idx = nextIssues.findIndex((i) => i.id === body.id);
          if (idx >= 0) {
            nextIssues[idx] = {
              ...nextIssues[idx],
              ...body.patch,
              updatedAt: nowIso,
            };
          }
        }

        if (Array.isArray(body.issues) && body.issues.length > 0) {
          const isSeedOnly = body.action === "seed_issues";
          for (const inc of body.issues) {
            if (!inc?.id || deletedSet.has(inc.id)) continue;
            const idx = nextIssues.findIndex((i) => i.id === inc.id);
            if (isSeedOnly && idx >= 0) continue;
            const merged = mergeIssue(idx >= 0 ? nextIssues[idx] : undefined, inc);
            if (idx >= 0) {
              nextIssues[idx] = merged;
            } else {
              nextIssues.push(merged);
            }
          }
        }

        if (body.officer) {
          nextOfficers = upsertOfficerInList(nextOfficers, body.officer);
        }
        if (Array.isArray(body.officers)) {
          for (const off of body.officers) {
            if (off) nextOfficers = upsertOfficerInList(nextOfficers, off);
          }
        }

        if (body.dispatch) {
          nextDispatches = [
            body.dispatch,
            ...nextDispatches.filter((d) => d.issueId !== body.dispatch!.issueId),
          ];
        }

        if (body.tokenEntry) {
          const slugKey = body.tokenEntry.ticketId.replace(/^#/, "").trim().toUpperCase();
          nextTokens[slugKey] = body.tokenEntry;
        }

        return {
          issues: nextIssues,
          officers: nextOfficers,
          dispatches: nextDispatches,
          activeTokens: nextTokens,
          deletedIds: Array.from(deletedSet),
          updatedAt: nowIso,
        };
      },
    );

    return NextResponse.json({
      ok: true,
      issues: nextState.issues,
      officers: nextState.officers,
      dispatches: nextState.dispatches,
      activeTokens: nextState.activeTokens,
      deletedIds: nextState.deletedIds,
      updatedAt: nextState.updatedAt,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save shared issue." },
      { status: 400 },
    );
  }
}

export async function POST(req: NextRequest) {
  return handleWrite(req);
}

export async function PATCH(req: NextRequest) {
  return handleWrite(req);
}
