"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/apiClient";

type ShareRecord = { eventId: string; requestId: string; registeredAgentId: string; sharedAt: string; notes: string; origin?: string; notificationStatus: string };

export default function AllMarketShareHistory({ requestId }: { requestId: string }) {
  const [result, setResult] = useState<{ requestId: string; history: ShareRecord[] | null; error: boolean } | null>(null);
  const history = result?.requestId === requestId ? result.history : null;
  const error = result?.requestId === requestId && result.error;
  useEffect(() => {
    let active = true;
    apiClient.get<{ data: { history: ShareRecord[] } }>(`/pre-market/admin/requests/${encodeURIComponent(requestId)}/all-market-shares`)
      .then((response) => { if (active) setResult({ requestId, history: response.data.data.history, error: false }); })
      .catch(() => { if (active) setResult({ requestId, history: null, error: true }); });
    return () => { active = false; };
  }, [requestId]);
  return (
    <section className="rounded-xl bg-white p-6 shadow-sm" aria-labelledby="all-market-history-heading">
      <h2 id="all-market-history-heading" className="text-lg font-semibold">All Market share history</h2>
      <p className="mt-1 text-sm text-gray-600">Dispatch status is not proof of delivery. Pending, sending, unconfirmed, suppressed, or not-dispatched records need operator review; no automatic resend is provided.</p>
      {error ? <p role="alert" className="mt-3 text-sm text-red-600">Unable to load share history.</p> : history === null ? <p className="mt-3 text-sm">Loading share history...</p> : history.length === 0 ? <p className="mt-3 text-sm">No recorded All Market shares.</p> : (
        <ul className="mt-4 space-y-4">{history.map((record) => (
          <li key={record.eventId} className="rounded-lg border p-3 text-sm">
            <p>Shared: {new Date(record.sharedAt).toLocaleString()}</p>
            <p>Request ID: {record.requestId}</p>
            <p>Registered agent ID: {record.registeredAgentId}</p>
            <p>Notification status: {record.notificationStatus}</p>
            <p>Origin: {record.origin ?? "legacy_unknown"}</p>
            <p className="mt-2 whitespace-pre-wrap">{record.notes || "No notes"}</p>
          </li>
        ))}</ul>
      )}
    </section>
  );
}
