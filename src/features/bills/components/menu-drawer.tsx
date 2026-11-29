import * as Dialog from "@radix-ui/react-dialog";
import {
  AlertTriangle,
  Building2,
  Cloud,
  Copy,
  Download,
  FilePlus2,
  FileText,
  Printer,
  ReceiptText,
  Share2,
  Trash2,
  Truck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode, Ref, RefObject } from "react";
import { useEffect, useRef } from "react";
import { type Bill, type CopyType, type DocKind, docTitle } from "@/features/bills/model";
import { useCloudSync } from "@/features/bills/cloud-sync";

type MenuScreen =
  | "bills"
  | "bill"
  | "preview"
  | "letterhead"
  | "customers"
  | "trash"
  | "cloud";

export function MenuDrawer({
  open,
  onOpenChange,
  screen,
  bill,
  trashedCount,
  confirmDelete,
  returnFocusRef,
  onNew,
  onDuplicate,
  onDownload,
  onShare,
  onPrintCopy,
  onOpenScreen,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  screen: MenuScreen;
  bill: Bill | null;
  trashedCount: number;
  confirmDelete: boolean;
  returnFocusRef: RefObject<HTMLElement | null>;
  onNew: (kind: DocKind) => void;
  onDuplicate: () => void;
  onDownload: () => void;
  onShare: () => void;
  onPrintCopy: (copy: CopyType) => void;
  onOpenScreen: (screen: MenuScreen) => void;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
}) {
  const dangerRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!confirmDelete) return;
    const frame = requestAnimationFrame(() => cancelRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [confirmDelete]);

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="menu-overlay no-print fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content
          id="app-menu-drawer"
          className="menu-panel no-print fixed inset-y-0 right-0 z-50 flex h-dvh w-[min(23rem,88vw)] flex-col border-l border-line bg-surface text-ink shadow-xl outline-none"
          onCloseAutoFocus={(event) => {
            if (returnFocusRef.current?.isConnected) {
              event.preventDefault();
              returnFocusRef.current.focus();
            }
          }}
        >
          <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-[calc(1rem+env(safe-area-inset-top))]">
            <Dialog.Title className="text-base font-semibold text-ink">Menu</Dialog.Title>
            <Dialog.Description className="sr-only">Create, print and manage bills.</Dialog.Description>
            <Dialog.Close asChild>
              <button
                type="button"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
                aria-label="Close menu"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-2.5 py-2">
            <Group label="Create">
              <MenuItem
                icon={FilePlus2}
                label="New invoice"
                hint="Blank invoice with your saved letterhead"
                onClick={() => onNew("invoice")}
              />
              <MenuItem
                icon={FileText}
                label="New quotation"
                hint="Estimate for a customer"
                onClick={() => onNew("quotation")}
              />
              <MenuItem
                icon={ReceiptText}
                label="New GST invoice"
                hint="Tax invoice with vehicle and GSTIN"
                onClick={() => onNew("gst")}
              />
            </Group>

            {bill ? (
              <Group label={`This ${docTitle(bill.kind).toLowerCase()}`}>
                <MenuItem
                  icon={Copy}
                  label="Copy this bill"
                  hint="Make a duplicate and keep editing"
                  onClick={onDuplicate}
                />
                <MenuItem
                  icon={Download}
                  label="Download PDF"
                  hint="Open the print dialog and save as PDF"
                  onClick={onDownload}
                />
                <MenuItem
                  icon={Share2}
                  label="Share bill"
                  hint="Send a summary with the total"
                  onClick={onShare}
                />
                {bill.kind === "gst" ? (
                  <>
                    <MenuItem
                      icon={Printer}
                      label="Print original copy"
                      hint="Original for recipient"
                      onClick={() => onPrintCopy("original")}
                    />
                    <MenuItem
                      icon={Truck}
                      label="Print transport copy"
                      hint="Duplicate for transporter"
                      onClick={() => onPrintCopy("transport")}
                    />
                  </>
                ) : null}
              </Group>
            ) : (
              <p className="mx-3 mt-2 text-xs text-muted">
                Open a bill to copy, print or share it.
              </p>
            )}

            <Group label="Workspace">
              <MenuItem
                icon={Users}
                label="Customers"
                hint="Saved names, addresses and GSTIN"
                active={screen === "customers"}
                onClick={() => onOpenScreen("customers")}
              />
              <MenuItem
                icon={Trash2}
                label="Trash"
                hint={
                  trashedCount
                    ? `${trashedCount} bill${trashedCount === 1 ? "" : "s"} can be restored`
                    : "Deleted bills stay here"
                }
                active={screen === "trash"}
                onClick={() => onOpenScreen("trash")}
              />
              <MenuItem
                icon={Building2}
                label="Letterhead"
                hint="Company details, signature and terms"
                active={screen === "letterhead"}
                onClick={() => onOpenScreen("letterhead")}
              />
              <MenuItem
                icon={Cloud}
                label="Cloud & backup"
                hint="Cloud autosave and phone backup"
                active={screen === "cloud"}
                onClick={() => onOpenScreen("cloud")}
              />
            </Group>

            {bill ? (
              <Group label="">
                <MenuItem
                  icon={AlertTriangle}
                  label="Move to trash"
                  hint="You can restore it later"
                  danger
                  closeOnClick={false}
                  buttonRef={dangerRef}
                  onClick={onRequestDelete}
                />
                {confirmDelete ? (
                  <div className="mx-1 mt-1 rounded-2xl bg-danger-soft p-4">
                    <p className="text-sm font-semibold text-danger">
                      Move this bill to Trash?
                    </p>
                    <p className="mt-0.5 text-xs text-danger-muted">
                      You can restore it from Trash any time.
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <button
                        ref={cancelRef}
                        type="button"
                        className="min-h-9 rounded-full border border-danger-line bg-surface px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/30"
                        onClick={() => {
                          onCancelDelete();
                          requestAnimationFrame(() => dangerRef.current?.focus());
                        }}
                      >
                        Cancel
                      </button>
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          className="min-h-9 rounded-full bg-danger px-3 text-xs font-semibold text-white transition-colors hover:bg-danger-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger/40"
                          onClick={onConfirmDelete}
                        >
                          Move to trash
                        </button>
                      </Dialog.Close>
                    </div>
                  </div>
                ) : null}
              </Group>
            ) : null}
          </div>

          <SyncFooter />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function SyncFooter() {
  const status = useCloudSync((s) => s.status);
  const pending = useCloudSync((s) => s.pending);
  const { dot, text } =
    status === "error"
      ? { dot: "bg-danger", text: "Not synced. Open Cloud & backup to retry." }
      : status === "saving" || pending > 0
        ? { dot: "bg-amber-500", text: "Saving changes…" }
        : status === "saved"
          ? { dot: "bg-emerald-500", text: "All changes saved" }
          : { dot: "bg-line", text: "Connecting…" };
  return (
    <div className="flex items-center gap-2 border-t border-line px-5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] pt-3 text-xs text-muted">
      <span className={`inline-flex size-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      {text}
    </div>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label || undefined} className="border-t border-line/60 py-2 first:border-t-0">
      {label ? <p className="px-3 pb-1 pt-1 text-xs font-medium text-muted">{label}</p> : null}
      <div>{children}</div>
    </div>
  );
}

function MenuItem({
  icon: Icon,
  label,
  hint,
  active = false,
  danger = false,
  closeOnClick = true,
  buttonRef,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  hint?: string;
  active?: boolean;
  danger?: boolean;
  closeOnClick?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  onClick: () => void;
}) {
  const content = (
    <button
      ref={buttonRef}
      type="button"
      onClick={onClick}
      title={hint}
      aria-current={active ? "page" : undefined}
      className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
        danger
          ? "text-danger hover:bg-danger-soft"
          : active
            ? "bg-hover font-medium text-ink"
            : "text-ink hover:bg-hover active:bg-active"
      }`}
    >
      <Icon className={`size-4 shrink-0 ${danger ? "" : "text-muted"}`} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );

  return closeOnClick ? <Dialog.Close asChild>{content}</Dialog.Close> : content;
}
