import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api-client";
import type { AppNotification } from "@/types";

const notificationsKey = ["notifications"] as const;

/** Polls rather than pushing - the backend has no websocket/SSE channel for notifications. */
export function useNotificationsQuery() {
  return useQuery({
    queryKey: notificationsKey,
    queryFn: () => apiFetch<{ data: AppNotification[] }>("/notifications").then((r) => r.data),
    refetchInterval: 60_000,
  });
}

/** The unread dot clears the moment it's clicked (optimistically), and comes back if the server refuses. */
export function useMarkNotificationReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ data: AppNotification }>(`/notifications/${id}/read`, { method: "PUT" }).then((r) => r.data),
    onMutate: (id) => {
      const previous = queryClient.getQueryData<AppNotification[]>(notificationsKey);
      queryClient.setQueryData<AppNotification[]>(notificationsKey, (prev) => prev?.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
      return { previous };
    },
    onError: (_err, _id, context) => {
      if (context?.previous) queryClient.setQueryData(notificationsKey, context.previous);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<AppNotification[]>(notificationsKey, (prev) =>
        prev?.map((n) => (n.id === updated.id ? updated : n))
      );
    },
  });
}

/** `PUT /notifications/read-all` returns 204, so the cache is updated locally instead of from a response body. */
export function useMarkAllNotificationsReadMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<void>("/notifications/read-all", { method: "PUT" }),
    onMutate: () => {
      const previous = queryClient.getQueryData<AppNotification[]>(notificationsKey);
      queryClient.setQueryData<AppNotification[]>(notificationsKey, (prev) => prev?.map((n) => ({ ...n, isRead: true })));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(notificationsKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: notificationsKey }),
  });
}
