import { useState } from "react";
import { ArchiveRestore, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { billGrandTotal, docTitle, pdfFileName } from "@/features/bills/model";
import { formatDocDate, formatInr } from "@/features/bills/money";
import { useBills } from "@/features/bills/store";
import { btnSmall, backLink } from "@/features/bills/components/ui";


function when(epoch: number): string {
  if (!epoch) return "";
  const date = new Date(epoch);
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function TrashPanel({
  onRestored,
  onBack,
}: {
  onRestored: () => void;
  onBack?: () => void;
}) {
  const trashed = useBills((s) => s.trashed);
  const restoreBill = useBills((s) => s.restoreBill);
  const deleteBillForever = useBills((s) => s.deleteBillForever);
  const [confirmId, setConfirmId] = useState("");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 pb-6 sm:px-6 md:pb-10">
      {onBack ? (
        <button
          type="button"
          onClick={onBack}
          className={backLink}
        >
          ← Bills
        </button>
      ) : null}
      <section>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">Trash</h2>
            <p className="mt-0.5 text-sm text-muted">
              Restore a bill or delete it for good.
            </p>
          </div>
          {trashed.length > 0 ? (
            <span className="text-sm tabular-nums text-muted">{trashed.length}</span>
          ) : null}
        </div>

        {trashed.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-line p-8 text-center">
            <h3 className="text-base font-semibold text-ink">Trash is empty</h3>
            <p className="mt-1 text-sm text-muted max-w-xs mx-auto">
              Bills you delete land here first.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-2">
            {trashed.map((doc) => {
              const kindBadge =
                doc.kind === "gst"
                  ? { label: "GST", cls: "bg-emerald-50 text-emerald-800" }
                  : doc.kind === "quotation"
                    ? { label: "Quote", cls: "bg-amber-50 text-amber-800" }
                    : { label: "Invoice", cls: "bg-tint text-accent" };

              return (
                <li
                  key={doc.id}
                  className="rounded-3xl bg-surface p-5 sm:p-6"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className={`rounded-full px-2 py-1 text-[11px] font-semibold leading-none ${kindBadge.cls}`}>
                          {kindBadge.label} {doc.number || "draft"}
                        </span>
                        <span className="text-xs text-muted">
                          {formatDocDate(doc.date)}
                        </span>
                      </div>
                      <p className="mt-1 truncate text-sm font-medium text-ink">
                        {doc.customerName.trim() || doc.buyer.trim() || "No customer specified"}
                      </p>
                      <p className="text-xs text-muted">
                        Deleted {when(doc.updatedAt)}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-ink">
                      {formatInr(billGrandTotal(doc))}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line/70 pt-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:pt-2.5">
                    <button
                      type="button"
                      className={`${btnSmall} max-sm:min-h-10`}
                      onClick={() => {
                        restoreBill(doc.id);
                        toast(`${pdfFileName(doc)} restored`, {
                          description: "It is back in your bills and ready to edit.",
                        });
                        onRestored();
                      }}
                    >
                      <ArchiveRestore className="size-3.5" aria-hidden="true" />
                      Restore
                    </button>
                    {confirmId === doc.id ? (
                      <div className="flex items-center gap-1.5 max-sm:min-w-0">
                        <button
                          type="button"
                          className="inline-flex min-h-10 flex-1 items-center justify-center rounded-full bg-danger-soft px-2.5 text-xs font-semibold text-danger sm:min-h-8 sm:flex-none"
                          onClick={() => {
                            deleteBillForever(doc.id);
                            setConfirmId("");
                            toast(`${docTitle(doc.kind)} No. ${doc.number || "—"} deleted forever`);
                          }}
                        >
                          Confirm delete
                        </button>
                        <button
                          type="button"
                          className="inline-flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink"
                          aria-label="Keep in trash"
                          onClick={() => setConfirmId("")}
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full bg-ink/[0.04] px-2.5 text-xs font-medium text-muted transition-colors hover:bg-danger-soft hover:text-danger sm:min-h-8 sm:bg-transparent"
                        onClick={() => setConfirmId(doc.id)}
                      >
                        <Trash2 className="size-3.5" aria-hidden="true" />
                        Delete forever
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
