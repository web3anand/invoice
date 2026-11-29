import { useState } from "react";
import { Cloud, CloudOff, Loader2, RefreshCw } from "lucide-react";
import { useBills } from "@/features/bills/store";
import { reloadFromCloud, saveNow, useCloudSync } from "@/features/bills/cloud-sync";
import { btnPrimary, btnGhost } from "@/features/bills/components/ui";

function when(epoch: number): string {
  if (!epoch) return "Not yet";
  const date = new Date(epoch);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function statusText(
  status: ReturnType<typeof useCloudSync.getState>["status"],
  pending: number,
): string {
  if (status === "error") return "Not synced — check the connection and retry";
  if (status === "saving" || pending > 0) return `Saving ${pending || ""}`.trim() + "…";
  if (status === "saved") return "All changes saved";
  if (status === "connecting") return "Connecting…";
  return "Getting ready…";
}


export function CloudPanel() {
  const status = useCloudSync((s) => s.status);
  const pending = useCloudSync((s) => s.pending);
  const error = useCloudSync((s) => s.error);
  const lastSavedAt = useCloudSync((s) => s.lastSavedAt);
  const lastLoadedAt = useCloudSync((s) => s.lastLoadedAt);
  const docs = useBills((s) => s.docs);
  const customers = useBills((s) => s.customers);
  const [busy, setBusy] = useState<"" | "save" | "reload">("");
  const [note, setNote] = useState("");

  const invoices = docs.filter((doc) => doc.kind !== "quotation").length;
  const quotes = docs.length - invoices;

  async function save() {
    setBusy("save");
    setNote("");
    try {
      await saveNow();
      setNote("All changes are saved in the cloud database.");
    } catch {
      setNote("Could not save right now. Your work is still on this device and will retry.");
    } finally {
      setBusy("");
    }
  }

  async function reload() {
    const ok = window.confirm(
      "Replace the bills on this device with the latest copy from the cloud? Unsaved local changes will be lost.",
    );
    if (!ok) return;
    setBusy("reload");
    setNote("");
    try {
      const count = await reloadFromCloud();
      setNote(`Loaded ${count} cloud record${count === 1 ? "" : "s"}.`);
    } catch (cause) {
      setNote(cause instanceof Error ? cause.message : "Could not read the cloud database.");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-ink">Cloud sync</h2>
        <p className="mt-0.5 text-sm text-muted">
          Bills, customers and letterhead save to the cloud as you work. A copy stays on this device.
        </p>
      </div>

      <div className="rounded-3xl bg-surface p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="mt-0.5 shrink-0">
            {status === "error" ? (
              <CloudOff className="size-5 text-danger" aria-hidden="true" />
            ) : status === "saving" || status === "connecting" ? (
              <Loader2 className="size-5 animate-spin text-accent" aria-hidden="true" />
            ) : (
              <Cloud className="size-5 text-accent" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-ink">{statusText(status, pending)}</p>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Last saved {when(lastSavedAt)} · Last loaded {when(lastLoadedAt)}
            </p>
            {error ? (
              <p className="mt-2 text-xs text-danger">
                {error}
              </p>
            ) : null}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 border-t border-line pt-4 text-center">
          {[
            ["Invoices", invoices],
            ["Quotes", quotes],
            ["Customers", customers.length],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-xs text-muted">{label}</dt>
              <dd className="mt-0.5 text-lg font-semibold tabular-nums text-ink">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <button
            type="button"
            className={`${btnPrimary} flex-1`}
            disabled={busy !== ""}
            onClick={() => void save()}
          >
            {busy === "save" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Cloud className="size-4" aria-hidden="true" />
            )}
            Save now
          </button>
          <button
            type="button"
            className={`${btnGhost} flex-1`}
            disabled={busy !== ""}
            onClick={() => void reload()}
          >
            {busy === "reload" ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="size-4" aria-hidden="true" />
            )}
            Reload from cloud
          </button>
        </div>
        {note ? (
          <p className="mt-3 text-xs text-muted">
            {note}
          </p>
        ) : null}
      </div>
    </section>
  );
}
