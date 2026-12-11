import { useMutation, useQueries, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { Asset, AssetAssignment, AssetCondition, AssetStatus, User } from "@/types";

/**
 * `GET /assignments` (assignments.router.ts) has no query params and returns the org's active
 * (not yet returned) assignments split into `active`/`overdue` server-side
 * (assignments.service.ts's `listActiveAndOverdue`) - not a flat list, despite the phase brief's
 * paraphrase. `overdue` is a subset of `active` (still unreturned, past `expectedReturnDate`).
 */
export interface AssignmentsListResult {
  active: AssetAssignment[];
  overdue: AssetAssignment[];
}

export interface CheckoutInput {
  assetId: string;
  userId: string;
  expectedReturnDate?: string;
  conditionOut?: string;
  notes?: string;
}

export interface CheckinInput {
  assignmentId: string;
  conditionIn: string;
  notes?: string;
}

const ASSIGNMENTS_KEY = ["assignments"] as const;

export function useActiveAssignmentsQuery() {
  return useQuery({
    queryKey: ASSIGNMENTS_KEY,
    queryFn: () => apiFetch<{ data: AssignmentsListResult }>("/assignments").then((r) => r.data),
  });
}

/**
 * Check-out and return are the two actions people do all day, so both update the cache before the
 * server answers: the loan appears in (or leaves) the active list and the asset's status badge
 * flips the moment the dialog closes. A failure rolls everything back and the dialog shows the
 * error; success swaps the placeholder for the real row, then a background refetch reconciles.
 */
interface AssignmentsSnapshot {
  assignments: AssignmentsListResult | undefined;
  assetDetail: Asset | undefined;
  assetLists: Array<[readonly unknown[], unknown]>;
}

function snapshotAround(queryClient: QueryClient, assetId: string): AssignmentsSnapshot {
  return {
    assignments: queryClient.getQueryData<AssignmentsListResult>(ASSIGNMENTS_KEY),
    assetDetail: queryClient.getQueryData<Asset>(["assets", "detail", assetId]),
    assetLists: queryClient.getQueriesData({ queryKey: ["assets", "list"] }),
  };
}

function restore(queryClient: QueryClient, assetId: string, snap: AssignmentsSnapshot) {
  queryClient.setQueryData(ASSIGNMENTS_KEY, snap.assignments);
  if (snap.assetDetail) queryClient.setQueryData(["assets", "detail", assetId], snap.assetDetail);
  for (const [key, data] of snap.assetLists) queryClient.setQueryData(key, data);
}

/** Flips the asset's status wherever it is cached: its detail entry and any list page holding it. */
function patchCachedAsset(queryClient: QueryClient, assetId: string, patch: Partial<Pick<Asset, "status" | "custodianId" | "custodianName">>) {
  queryClient.setQueryData<Asset>(["assets", "detail", assetId], (prev) => (prev ? { ...prev, ...patch } : prev));
  queryClient.setQueriesData<{ data: Asset[] }>({ queryKey: ["assets", "list"] }, (prev) =>
    prev?.data ? { ...prev, data: prev.data.map((a) => (a.id === assetId ? { ...a, ...patch } : a)) } : prev
  );
}

function invalidateAfter(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: ASSIGNMENTS_KEY });
  queryClient.invalidateQueries({ queryKey: ["assets"] });
}

export function useCheckoutMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutInput) =>
      apiFetch<{ data: AssetAssignment }>("/assignments/checkout", { method: "POST", body: JSON.stringify(input) }).then(
        (r) => r.data
      ),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ASSIGNMENTS_KEY });
      const snap = snapshotAround(queryClient, input.assetId);
      const now = new Date().toISOString();
      const optimistic: AssetAssignment = {
        id: `optimistic-${now}`,
        orgId: snap.assetDetail?.orgId ?? "",
        assetId: input.assetId,
        userId: input.userId,
        assignedBy: null,
        assignedAt: now,
        expectedReturnDate: input.expectedReturnDate ?? null,
        returnedAt: null,
        conditionOut: (input.conditionOut ?? "good") as AssetCondition,
        conditionIn: null,
        notes: input.notes ?? null,
        receiptNo: null,
        signatureUrl: null,
        createdAt: now,
      };
      queryClient.setQueryData<AssignmentsListResult>(ASSIGNMENTS_KEY, (prev) => ({
        active: [optimistic, ...(prev?.active ?? [])],
        overdue: prev?.overdue ?? [],
      }));
      const custodian = queryClient.getQueryData<User[]>(["people", "list"])?.find((u) => u.id === input.userId);
      patchCachedAsset(queryClient, input.assetId, { status: "in_use", custodianId: input.userId, custodianName: custodian?.name });
      return { snap, optimisticId: optimistic.id };
    },
    onError: (_err, input, context) => {
      if (context) restore(queryClient, input.assetId, context.snap);
    },
    onSuccess: (created, _input, context) => {
      queryClient.setQueryData<AssignmentsListResult>(ASSIGNMENTS_KEY, (prev) =>
        prev
          ? { ...prev, active: prev.active.map((a) => (a.id === context?.optimisticId ? { ...created, userName: a.userName } : a)) }
          : prev
      );
    },
    onSettled: () => invalidateAfter(queryClient),
  });
}

export function useCheckinMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckinInput) =>
      apiFetch<{ data: AssetAssignment }>("/assignments/checkin", { method: "POST", body: JSON.stringify(input) }).then(
        (r) => r.data
      ),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: ASSIGNMENTS_KEY });
      const current = queryClient.getQueryData<AssignmentsListResult>(ASSIGNMENTS_KEY);
      const assignment = current?.active.find((a) => a.id === input.assignmentId);
      const assetId = assignment?.assetId ?? "";
      const snap = snapshotAround(queryClient, assetId);
      queryClient.setQueryData<AssignmentsListResult>(ASSIGNMENTS_KEY, (prev) =>
        prev
          ? {
              active: prev.active.filter((a) => a.id !== input.assignmentId),
              overdue: prev.overdue.filter((a) => a.id !== input.assignmentId),
            }
          : prev
      );
      if (assetId) {
        // Mirrors the backend rule: a damaged return goes to the shop, anything else is available again.
        const status: AssetStatus = input.conditionIn === "damaged" ? "in_maintenance" : "available";
        patchCachedAsset(queryClient, assetId, { status, custodianId: null, custodianName: undefined });
      }
      return { snap, assetId };
    },
    onError: (_err, _input, context) => {
      if (context) restore(queryClient, context.assetId, context.snap);
    },
    onSettled: () => invalidateAfter(queryClient),
  });
}

/** Renders the receipt client-side via jspdf (no server-side PDF rendering, per BUILD_PLAN). */
export function fetchReceipt(assignmentId: string): Promise<AssetAssignment> {
  return apiFetch<{ data: AssetAssignment }>(`/assignments/${assignmentId}/receipt`).then((r) => r.data);
}

/**
 * `assetAssignments` rows returned by `GET /assignments` carry only `assetId`/`userId`, no joined
 * names (unlike `GET /assets/:id/history`, which the assets module joins separately). Resolve
 * display names by piggybacking on the same query keys `features/assets/api.ts`'s `useAssetQuery`
 * uses (`["assets", "detail", id]`), so results share cache entries with anyone who's already
 * opened that asset's detail page instead of re-fetching. Returns a lookup map rather than the
 * raw per-id query results so callers don't have to re-derive the id order themselves.
 */
export function useAssetsByIdsQuery(ids: string[]): { byId: Map<string, Asset>; isLoading: boolean } {
  const uniqueIds = Array.from(new Set(ids.filter(Boolean)));
  const results = useQueries({
    queries: uniqueIds.map((id) => ({
      queryKey: ["assets", "detail", id],
      queryFn: () => apiFetch<{ data: Asset }>(`/assets/${id}`).then((r) => r.data),
    })),
  });
  const byId = new Map<string, Asset>();
  let isLoading = false;
  results.forEach((result, index) => {
    if (result.data) byId.set(uniqueIds[index], result.data);
    if (result.isLoading) isLoading = true;
  });
  return { byId, isLoading };
}

/** No `features/people/api.ts` existed at the start of this phase (`PeoplePage` still rendered
 * mock users) - a minimal inline fetch here, per the phase brief, rather than coupling to another
 * feature's in-flight API layer being built in parallel elsewhere in this repo. */
export function usePeopleQuery() {
  return useQuery({
    queryKey: ["people", "list"],
    queryFn: () => apiFetch<{ data: User[] }>("/people").then((r) => r.data),
  });
}
