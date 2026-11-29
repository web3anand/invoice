import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import * as Dialog from "@radix-ui/react-dialog";
import {
  Archive,
  Calculator,
  Copy,
  Download,
  Eye,
  FileText,
  ImagePlus,
  Lock,
  Loader2,
  LockOpen,
  Menu,
  PenLine,
  Plus,
  ReceiptText,
  Search,
  Share2,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { BillSheet } from "@/features/bills/components/bill-sheet";
import { CloudPanel } from "@/features/bills/components/cloud-panel";
import { CustomersPanel } from "@/features/bills/components/customers-panel";
import { MenuDrawer } from "@/features/bills/components/menu-drawer";
import { PhoneBackup } from "@/features/bills/components/phone-backup";
import { TrashPanel } from "@/features/bills/components/trash-panel";
import {
  type Bill,
  type CopyType,
  type Customer,
  type DocKind,
  type ChargeMode,
  type Line,
  type Profile,
  type SizePart,
  billGrandTotal,
  copyLabel,
  billAdvance,
  billBalance,
  billWords,
  chargeMode,
  docTitle,
  gstTotals,
  hasGst,
  lineAmount,
  lineFormula,
  measuresFromSizes,
  partSqft,
  pdfFileName,
  sameCustomer,
  blankSize,
  advanceLabel,
  balanceLabel,
} from "@/features/bills/model";
import { formatDocDate, formatGstDate, formatInr } from "@/features/bills/money";
import { readSignature } from "@/features/bills/signature";
import { startCloudSync, useCloudSync } from "@/features/bills/cloud-sync";
import { useBills } from "@/features/bills/store";
import {
  inputClass,
  valueClass,
  btnPrimary,
  btnGhost,
  btnQuiet,
  btnSmall,
  sectionClass,
  sectionTitle,
  backLink,
} from "@/features/bills/components/ui";

type Screen =
  | "bills"
  | "bill"
  | "preview"
  | "letterhead"
  | "customers"
  | "trash"
  | "cloud";

const menuBar: { id: Screen; label: string }[] = [
  { id: "bills", label: "Bills" },
  { id: "bill", label: "Bill" },
  { id: "preview", label: "Preview" },
];



function dockTab(on: boolean): string {
  return `flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-full text-[11px] leading-none transition-colors disabled:opacity-35 ${
    on
      ? "glass-rim bg-surface font-semibold text-ink"
      : "font-medium text-muted hover:text-ink active:bg-ink/[0.06]"
  }`;
}

function buyerTitle(bill: Bill): string {
  const named = bill.customerName.trim();
  if (named) return named;
  const line = bill.buyer.split("\n").map((part) => part.trim()).find(Boolean);
  return line || "No customer yet";
}

type KindFilter = "all" | DocKind;

function matchesQuery(doc: Bill, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const kindWords =
    doc.kind === "gst" ? "gst tax invoice" : doc.kind === "invoice" ? "invoice" : "quote quotation";
  const hay = [
    doc.number,
    doc.customerName,
    doc.buyer,
    doc.phone,
    kindWords,
    `${kindWords} ${doc.number}`,
    ...doc.lines.map((line) => line.description),
    ...doc.lines.map((line) => line.hsn),
  ]
    .join("\n")
    .toLowerCase();
  return q.split(/\s+/).every((part) => hay.includes(part));
}

export function Desk() {
  const profile = useBills((s) => s.profile);
  const docs = useBills((s) => s.docs);
  const trashed = useBills((s) => s.trashed);
  const customers = useBills((s) => s.customers);
  const activeId = useBills((s) => s.activeId);
  const setProfile = useBills((s) => s.setProfile);
  const restoreLetterhead = useBills((s) => s.restoreLetterhead);
  const patchBill = useBills((s) => s.patchBill);
  const patchLine = useBills((s) => s.patchLine);
  const addLine = useBills((s) => s.addLine);
  const removeLine = useBills((s) => s.removeLine);
  const newBill = useBills((s) => s.newBill);
  const duplicateBill = useBills((s) => s.duplicateBill);
  const deleteBill = useBills((s) => s.deleteBill);
  const restoreBill = useBills((s) => s.restoreBill);
  const newFromPrevious = useBills((s) => s.newFromPrevious);
  const pickCustomer = useBills((s) => s.pickCustomer);
  const selectBill = useBills((s) => s.selectBill);
  const loadSample = useBills((s) => s.loadSample);

  const [screen, setScreen] = useState<Screen>("bills");
  const [menuOpen, setMenuOpen] = useState(false);
  const [newModalOpen, setNewModalOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [sigError, setSigError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [canPrint, setCanPrint] = useState(false);
  const [printCopyType, setPrintCopyType] = useState<CopyType | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const menuTriggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setCanPrint(true);
    startCloudSync();
  }, []);

  const bill = docs.find((doc) => doc.id === activeId) ?? docs[0] ?? null;

  useEffect(() => {
    if (bill && activeId !== bill.id) {
      selectBill(bill.id);
    }
  }, [bill, activeId, selectBill]);

  useEffect(() => {
    setConfirmDelete(false);
  }, [bill?.id]);

  useEffect(() => {
    document.title = bill ? pdfFileName(bill) : "AV Interior — Invoice & Quote";
  }, [bill]);

  useEffect(() => {
    const clearCopy = () => setPrintCopyType(null);
    window.addEventListener("afterprint", clearCopy);
    return () => window.removeEventListener("afterprint", clearCopy);
  }, []);

  const visible = [...docs]
    .filter((doc) => (kindFilter === "all" ? true : doc.kind === kindFilter))
    .filter((doc) => matchesQuery(doc, query))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  function start(kind: DocKind) {
    newBill(kind);
    setScreen("bill");
    setMenuOpen(false);
    setConfirmDelete(false);
  }

  function openScreen(next: Screen) {
    setScreen(next);
    setMenuOpen(false);
    setConfirmDelete(false);
  }

  function duplicateNow(id?: string) {
    duplicateBill(id);
    openScreen("bill");
    toast("Copy created", {
      description: "Edit it and the cloud workspace saves it automatically.",
    });
  }

  function moveToTrash(id: string) {
    const doc = docs.find((item) => item.id === id);
    deleteBill(id);
    openScreen("bills");
    if (!doc) return;
    toast(`${docTitle(doc.kind)} No. ${doc.number || "—"} moved to Trash`, {
      description: "You can restore it any time.",
      action: {
        label: "Undo",
        onClick: () => {
          restoreBill(id);
          openScreen("bill");
        },
      },
      duration: 8000,
    });
  }

  function printCopy(copy: CopyType) {
    if (!bill) return;
    setPrintCopyType(copy);
    toast(copy === "transport" ? "Transport copy ready" : "Original copy ready", {
      description: "Choose Save as PDF in the print dialog.",
    });
    window.setTimeout(() => window.print(), 220);
  }

  async function shareBill() {
    if (!bill) return;
    const summary = `${docTitle(bill.kind)} ${bill.number.trim() || "draft"} · ${formatInr(
      billGrandTotal(bill),
    )}${bill.customerName.trim() ? ` · ${bill.customerName.trim()}` : ""}`;
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: pdfFileName(bill), text: summary });
        return;
      }
      await navigator.clipboard.writeText(summary);
      toast("Bill summary copied", { description: "Paste it into WhatsApp, email or SMS." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error("Could not share this bill", {
        description: "Use Download PDF and attach the file instead.",
      });
    }
  }

  return (
    <div className="desk flex min-h-dvh flex-col overflow-x-clip bg-canvas text-ink">
      <header className="no-print sticky top-0 z-30 border-b border-line bg-surface/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex min-h-14 max-w-5xl items-center gap-2 px-4 sm:gap-3 sm:px-6">
          <p className="min-w-0 truncate text-sm font-semibold tracking-tight text-ink">
            {profile.name || "AV Interior"}
          </p>
          <nav className="ml-4 hidden items-center gap-1 md:flex" aria-label="Sections">
            {menuBar.map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  className={`min-h-8 rounded-full px-3 text-sm transition-colors ${
                    active ? "glass-rim bg-surface font-medium text-ink" : "text-muted hover:text-ink"
                  }`}
                  onClick={() => openScreen(item.id)}
                >
                  {item.label}
                  {item.id === "bills" && docs.length > 0 ? (
                    <span className="ml-1.5 text-xs tabular-nums text-muted">{docs.length}</span>
                  ) : null}
                </button>
              );
            })}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <CloudBadge onOpen={() => openScreen("cloud")} />
            <button
              type="button"
              className={`${btnGhost} min-h-9 max-md:hidden`}
              onClick={() => setNewModalOpen(true)}
            >
              <Plus className="size-4" />
              New
            </button>
            <button
              type="button"
              className={`${btnPrimary} min-h-9 max-md:hidden`}
              disabled={!bill}
              onClick={() => window.print()}
            >
              <Download className="size-4" />
              Save PDF
            </button>
            <button
              type="button"
              className="hidden size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink md:inline-flex"
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-controls="app-menu-drawer"
              aria-expanded={menuOpen}
              onClick={(event) => {
                menuTriggerRef.current = event.currentTarget;
                setMenuOpen(true);
              }}
            >
              <Menu className="size-5" />
            </button>
          </div>
        </div>
      </header>

      <main className={(screen === "bill" || screen === "preview") && bill ? "with-dock-total" : "with-dock"}>
        {screen === "preview" ? (
          <section className="sheet-column mx-auto w-full max-w-5xl">
            {bill ? (
              <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6">
                <div className="min-w-0">
                  <p className="text-xs text-muted">Preview</p>
                  <p className="mt-0.5 truncate text-sm font-medium text-ink">
                    {docTitle(bill.kind)} {bill.number.trim() || "Draft"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="hidden shrink-0 text-xs text-muted sm:inline">A4</span>
                </div>
              </div>
            ) : null}
            <div className="px-2 py-3 sm:px-5 sm:py-4">
              {bill ? (
                <ScaledBill>
                  <BillSheet bill={bill} profile={profile} />
                </ScaledBill>
              ) : (
                <div className="mx-auto my-10 max-w-md rounded-3xl bg-surface p-6 text-center text-sm text-muted">
                  <p>No bill selected to preview.</p>
                  <button
                    type="button"
                    className={`${btnPrimary} mt-4`}
                    onClick={() => openScreen("bills")}
                  >
                    View all bills
                  </button>
                </div>
              )}
            </div>
          </section>
        ) : screen === "customers" ? (
          <CustomersPanel
            onBack={() => openScreen("bills")}
            onOpenBill={(id) => {
              selectBill(id);
              openScreen("bill");
            }}
          />
        ) : screen === "trash" ? (
          <TrashPanel onRestored={() => openScreen("bill")} onBack={() => openScreen("bills")} />
        ) : screen === "cloud" ? (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 pb-6 sm:px-6 md:pb-10">
            <button
              type="button"
              className={backLink}
              onClick={() => openScreen("bills")}
            >
              ← Bills
            </button>
            <CloudPanel />
            <PhoneBackup />
          </div>
        ) : screen === "letterhead" ? (
          <LetterheadPanel
            profile={profile}
            setProfile={setProfile}
            restoreLetterhead={restoreLetterhead}
            sigError={sigError}
            setSigError={setSigError}
            fileRef={fileRef}
            onBack={() => openScreen("bills")}
          />
        ) : screen === "bills" ? (
          docs.length === 0 ? (
            <EmptyDesk onStart={start} onLoadSample={loadSample} />
          ) : (
            <BillsScreen
              docs={docs}
              visible={visible}
              query={query}
              setQuery={setQuery}
              kindFilter={kindFilter}
              setKindFilter={setKindFilter}
              activeId={activeId}
              onSelect={(id) => {
                selectBill(id);
                openScreen("bill");
              }}
              onDuplicate={duplicateNow}
              onTrash={moveToTrash}
              onOpenTrash={() => openScreen("trash")}
              trashedCount={trashed.length}
            />
          )
        ) : bill ? (
          <BillEditor
            bill={bill}
            docs={docs}
            customers={customers}
            onPickCustomer={pickCustomer}
            onUsePrevious={() => {
              newFromPrevious();
              openScreen("bill");
            }}
            onSelect={(id) => {
              selectBill(id);
              openScreen("bill");
            }}
            onDuplicate={duplicateNow}
            onPrintCopy={printCopy}
            onShare={() => void shareBill()}
            onTrash={moveToTrash}
            patchBill={patchBill}
            patchLine={patchLine}
            addLine={addLine}
            removeLine={removeLine}
          />
        ) : (
          <EmptyDesk onStart={start} onLoadSample={loadSample} />
        )}
      </main>

      {(screen === "bill" || screen === "preview") && bill ? (
        <div
          className="no-print pointer-events-none fixed inset-x-0 z-30 px-3 md:hidden"
          style={{ bottom: "calc(5.5rem + env(safe-area-inset-bottom))" }}
        >
          <div className="beui-capsule pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-3 rounded-full py-2 pl-5 pr-2">
            <div className="min-w-0">
              <p className="truncate text-xs text-muted">
                {docTitle(bill.kind)} {bill.number || "draft"}
              </p>
              <p className="truncate text-base font-semibold tabular-nums text-ink">
                {formatInr(billGrandTotal(bill))}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                className={`${btnPrimary} min-h-9 px-3.5 text-xs`}
                onClick={() => window.print()}
              >
                <Download className="size-3.5" />
                PDF
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <nav
        className="no-print pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.5rem+env(safe-area-inset-bottom))] md:hidden"
        aria-label="Sections"
      >
        <div className="dock-island pointer-events-auto mx-auto flex max-w-md items-center gap-1 rounded-full p-1.5">
          <button
            type="button"
            className={dockTab(screen === "bills")}
            aria-current={screen === "bills" ? "page" : undefined}
            onClick={() => openScreen("bills")}
          >
            <FileText className="size-5" strokeWidth={screen === "bills" ? 2 : 1.75} aria-hidden="true" />
            Bills
          </button>

          <button
            type="button"
            className={dockTab(screen === "bill")}
            aria-current={screen === "bill" ? "page" : undefined}
            onClick={() => {
              if (bill) {
                openScreen("bill");
              } else if (docs.length > 0) {
                selectBill(docs[0].id);
                openScreen("bill");
              } else {
                setNewModalOpen(true);
              }
            }}
          >
            <PenLine className="size-5" strokeWidth={screen === "bill" ? 2 : 1.75} aria-hidden="true" />
            Edit
          </button>

          <div className="flex shrink-0 justify-center px-1">
            <button
              type="button"
              className="glass-rim-dark flex size-12 items-center justify-center rounded-full bg-accent text-white transition-colors hover:bg-accent-deep active:bg-accent-deep"
              aria-label="New document"
              onClick={() => setNewModalOpen(true)}
            >
              <Plus className="size-6" strokeWidth={2} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className={dockTab(screen === "preview")}
            aria-current={screen === "preview" ? "page" : undefined}
            disabled={!bill}
            onClick={() => openScreen("preview")}
          >
            <Eye className="size-5" strokeWidth={screen === "preview" ? 2 : 1.75} aria-hidden="true" />
            Preview
          </button>

          <button
            type="button"
            className={dockTab(menuOpen)}
            aria-haspopup="dialog"
            aria-controls="app-menu-drawer"
            aria-expanded={menuOpen}
            onClick={(event) => {
              menuTriggerRef.current = event.currentTarget;
              setMenuOpen(true);
            }}
          >
            <Menu className="size-5" strokeWidth={menuOpen ? 2 : 1.75} aria-hidden="true" />
            Menu
          </button>
        </div>
      </nav>

      {canPrint && bill && typeof document !== "undefined"
        ? createPortal(
            <div className="print-root">
              <div className="print-frame">
                <BillSheet
                  bill={
                    bill.kind === "gst" && printCopyType
                      ? { ...bill, copyType: printCopyType }
                      : bill
                  }
                  profile={profile}
                />
              </div>
            </div>,
            document.body,
          )
        : null}

      <MenuDrawer
        open={menuOpen}
        onOpenChange={(open) => {
          setMenuOpen(open);
          if (!open) setConfirmDelete(false);
        }}
        screen={screen}
        bill={bill}
        trashedCount={trashed.length}
        confirmDelete={confirmDelete}
        returnFocusRef={menuTriggerRef}
        onNew={start}
        onDuplicate={() => duplicateNow()}
        onDownload={() => window.print()}
        onShare={() => void shareBill()}
        onPrintCopy={printCopy}
        onOpenScreen={openScreen}
        onRequestDelete={() => setConfirmDelete(true)}
        onCancelDelete={() => setConfirmDelete(false)}
        onConfirmDelete={() => {
          setConfirmDelete(false);
          if (bill) moveToTrash(bill.id);
        }}
      />
      <NewDocumentModal
        open={newModalOpen}
        onOpenChange={setNewModalOpen}
        onSelectKind={(kind) => {
          setNewModalOpen(false);
          start(kind);
        }}
      />
      <Toaster
        position="top-center"
        closeButton
        theme="light"
        toastOptions={{ className: "no-print" }}
      />
    </div>
  );
}

function EmptyDesk({
  onStart,
  onLoadSample,
}: {
  onStart: (kind: DocKind) => void;
  onLoadSample: () => void;
}) {
  return (
    <div className="mx-4 my-10 flex max-w-md flex-col gap-4 rounded-3xl bg-surface p-6 sm:mx-auto sm:p-8">
      <div>
        <h2 className="text-xl font-semibold tracking-tight text-ink">No bills yet</h2>
        <p className="mt-1 text-sm text-muted">Start an invoice, a quotation or a GST tax invoice.</p>
      </div>
      <div className="space-y-2">
        <button
          type="button"
          className={`${btnPrimary} w-full justify-start gap-3 py-2.5`}
          onClick={() => onStart("invoice")}
        >
          <ReceiptText className="size-4" />
          <span>New invoice</span>
        </button>
        <button
          type="button"
          className={`${btnGhost} w-full justify-start gap-3 py-2.5`}
          onClick={() => onStart("quotation")}
        >
          <Calculator className="size-4 text-muted" />
          <span>New quotation</span>
        </button>
        <button
          type="button"
          className={`${btnGhost} w-full justify-start gap-3 py-2.5`}
          onClick={() => onStart("gst")}
        >
          <Truck className="size-4 text-muted" />
          <span>New GST tax invoice</span>
        </button>
      </div>
      <div className="border-t border-line pt-3">
        <button
          type="button"
          className={`${btnQuiet} w-full justify-center text-xs`}
          onClick={onLoadSample}
        >
          Load a sample bill
        </button>
      </div>
    </div>
  );
}

interface BillsScreenProps {
  docs: Bill[];
  visible: Bill[];
  query: string;
  setQuery: (value: string) => void;
  kindFilter: KindFilter;
  setKindFilter: (value: KindFilter) => void;
  activeId: string;
  onSelect: (id: string) => void;
  onDuplicate: (id?: string) => void;
  onTrash: (id: string) => void;
  onOpenTrash: () => void;
  trashedCount: number;
}

function BillsScreen({
  docs,
  visible,
  query,
  setQuery,
  kindFilter,
  setKindFilter,
  activeId,
  onSelect,
  onDuplicate,
  onTrash,
  onOpenTrash,
  trashedCount,
}: BillsScreenProps) {
  const filters: { id: KindFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "invoice", label: "Invoices" },
    { id: "quotation", label: "Quotes" },
    { id: "gst", label: "GST" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 pb-6 sm:px-6 md:pb-10">
      <div className="flex items-baseline justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-ink">
          Bills
          <span className="ml-2 text-sm font-normal text-muted tabular-nums">{docs.length}</span>
        </h1>
        <button
          type="button"
          className="inline-flex min-h-8 items-center gap-1.5 rounded-full px-2 text-xs font-medium text-muted transition-colors hover:bg-hover hover:text-ink"
          onClick={onOpenTrash}
        >
          <Archive className="size-3.5" aria-hidden="true" />
          Trash{trashedCount ? ` (${trashedCount})` : ""}
        </button>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <input
            className={`${inputClass} bg-surface! pl-9 pr-9`}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search number, customer or item"
            aria-label="Search bills"
          />
          {query ? (
            <button
              type="button"
              className="absolute right-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-full text-muted hover:bg-hover hover:text-ink"
              onClick={() => setQuery("")}
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-4 gap-1 sm:flex sm:items-center" role="tablist" aria-label="Filter bills">
          {filters.map((item) => {
            const active = kindFilter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`min-h-9 rounded-full px-3 text-xs font-medium transition-colors ${
                  active ? "glass-rim-dark bg-ink text-white" : "text-muted hover:bg-hover hover:text-ink"
                }`}
                onClick={() => setKindFilter(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-3xl bg-surface">
        {visible.length === 0 ? (
          <li className="px-4 py-8 text-center text-sm text-muted">No bills match that search.</li>
        ) : (
          visible.map((doc) => {
            const active = doc.id === activeId;
            const kindLabel =
              doc.kind === "gst" ? "GST" : doc.kind === "quotation" ? "Quote" : "Invoice";
            const kindCls =
              doc.kind === "gst"
                ? "text-emerald-800 bg-emerald-50"
                : doc.kind === "quotation"
                  ? "text-amber-800 bg-amber-50"
                  : "text-accent bg-tint";
            return (
              <li
                key={doc.id}
                className={`group flex items-center gap-1 pr-2 transition-colors ${
                  active ? "bg-selected/40" : "hover:bg-hover/50"
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelect(doc.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={`rounded-full px-2 py-1 text-[11px] font-semibold leading-none ${kindCls}`}>
                        {kindLabel} {doc.number || "draft"}
                      </span>
                      <span className="text-xs text-muted">{formatDocDate(doc.date)}</span>
                    </span>
                    <span className="mt-1 block truncate text-sm font-medium text-ink">
                      {buyerTitle(doc)}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-sm font-semibold tabular-nums text-ink">
                      {formatInr(billGrandTotal(doc))}
                    </span>
                    <span className="block text-xs text-muted">
                      {doc.lines.length} {doc.lines.length === 1 ? "item" : "items"}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink"
                  aria-label={`Duplicate ${docTitle(doc.kind)} ${doc.number || "draft"}`}
                  onClick={() => onDuplicate(doc.id)}
                >
                  <Copy className="size-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                  aria-label={`Move ${docTitle(doc.kind)} ${doc.number || "draft"} to trash`}
                  onClick={() => onTrash(doc.id)}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              </li>
            );
          })
        )}
      </ul>
    </div>
  );
}

interface BillEditorProps {
  bill: Bill;
  docs: Bill[];
  customers: Customer[];
  onPickCustomer: (id: string) => void;
  onUsePrevious: () => void;
  onSelect: (id: string) => void;
  onDuplicate: (id?: string) => void;
  onPrintCopy: (copy: CopyType) => void;
  onShare: () => void;
  onTrash: (id: string) => void;
  patchBill: (patch: Partial<Omit<Bill, "id" | "lines">>) => void;
  patchLine: (lineId: string, patch: Partial<Omit<Line, "id">>) => void;
  addLine: () => void;
  removeLine: (lineId: string) => void;
}

function BillEditor({
  bill,
  docs,
  customers,
  onPickCustomer,
  onUsePrevious,
  onSelect,
  onDuplicate,
  onPrintCopy,
  onShare,
  patchBill,
  patchLine,
  addLine,
  removeLine,
}: BillEditorProps) {
  const grand = billGrandTotal(bill);
  const gst = hasGst(bill) ? gstTotals(bill) : null;
  const advance = billAdvance(bill);
  const balance = billBalance(bill);
  const earlier = docs
    .filter(
      (doc) =>
        doc.id !== bill.id &&
        ((bill.customerId && doc.customerId === bill.customerId) ||
          sameCustomer(doc.customerName, bill.customerName)),
    )
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 pb-6 sm:px-6 md:pb-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted">{docTitle(bill.kind)}</p>
          <h1 className="truncate text-xl font-semibold tracking-tight text-ink">
            {bill.number.trim() || "Draft"}
            <span className="ml-2 text-sm font-normal text-muted">{buyerTitle(bill)}</span>
          </h1>
        </div>
        <div className="grid w-full grid-cols-3 gap-2 sm:flex sm:w-auto sm:items-center sm:gap-1.5">
          <button type="button" className={`${btnSmall} max-sm:min-h-11 max-sm:text-sm`} onClick={() => onDuplicate()}>
            <Copy className="size-3.5" aria-hidden="true" />
            Copy
          </button>
          <button type="button" className={`${btnSmall} max-sm:min-h-11 max-sm:text-sm`} onClick={onShare}>
            <Share2 className="size-3.5" aria-hidden="true" />
            Share
          </button>
          <button type="button" className={`${btnSmall} max-sm:min-h-11 max-sm:text-sm`} onClick={() => window.print()}>
            <Download className="size-3.5" aria-hidden="true" />
            PDF
          </button>
        </div>
      </div>

      <section className={sectionClass}>
        <h2 className={sectionTitle}>Date and type</h2>
        <div className="grid grid-cols-3 gap-1 rounded-full bg-field p-1">
          {[
            { id: "invoice" as const, label: "Invoice", icon: ReceiptText },
            { id: "quotation" as const, label: "Quote", icon: Calculator },
            { id: "gst" as const, label: "GST Tax", icon: Truck },
          ].map((opt) => {
            const active = bill.kind === opt.id;
            const Icon = opt.icon;
            return (
              <button
                key={opt.id}
                type="button"
                className={`inline-flex min-h-9 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-semibold transition-colors ${
                  active
                    ? "glass-rim bg-surface text-ink"
                    : "text-muted hover:text-ink"
                }`}
                onClick={() => patchBill({ kind: opt.id })}
              >
                <Icon className="size-3.5" />
                {opt.label}
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">Date</span>
            <input
              type="date"
              className={inputClass}
              value={bill.date}
              onChange={(event) => patchBill({ date: event.target.value })}
            />
            <span className="mt-1 block text-xs text-muted">
              Prints as {bill.kind === "gst" ? formatGstDate(bill.date) : formatDocDate(bill.date)}
            </span>
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">
              {bill.kind === "gst"
                ? "GST invoice number"
                : bill.kind === "invoice"
                  ? "Invoice number"
                  : "Quotation number"}
            </span>
            <input
              className={inputClass}
              value={bill.number}
              onChange={(event) => patchBill({ number: event.target.value })}
              aria-label={
                bill.kind === "gst"
                  ? "GST invoice number"
                  : bill.kind === "invoice"
                    ? "Invoice number"
                    : "Quotation number"
              }
              autoComplete="off"
              placeholder={bill.kind === "gst" ? "e.g. 15/2025-26" : undefined}
            />
          </label>
        </div>
      </section>

      <section className={sectionClass}>
        <h2 className={sectionTitle}>Customer</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Saved customer</span>
          <select
            className={inputClass}
            value={customers.some((customer) => customer.id === bill.customerId) ? bill.customerId : ""}
            onChange={(event) => {
              if (event.target.value) onPickCustomer(event.target.value);
            }}
          >
            <option value="">Choose a customer to fill this bill</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-medium text-muted">Customer name</span>
          <input
            className={inputClass}
            value={bill.customerName}
            onChange={(event) => patchBill({ customerName: event.target.value })}
            placeholder="Name printed above the address"
            autoComplete="name"
            autoCapitalize="words"
          />
        </label>
        <label className="mt-3 block">
          <span className="mb-1 block text-sm font-medium text-muted">Address</span>
          <textarea
            className={`${inputClass} min-h-16 py-2`}
            value={bill.buyer}
            onChange={(event) => patchBill({ buyer: event.target.value })}
            placeholder="Street, area, city"
            autoCapitalize="sentences"
          />
        </label>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="col-span-2 block min-w-0">
            <span className="mb-1 block text-sm font-medium text-muted">Phone</span>
            <input
              className={inputClass}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              value={bill.phone}
              onChange={(event) => patchBill({ phone: event.target.value })}
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-sm font-medium text-muted">State</span>
            <input
              className={inputClass}
              value={bill.state}
              onChange={(event) => patchBill({ state: event.target.value })}
              autoComplete="off"
              autoCapitalize="words"
            />
          </label>
          <label className="block min-w-0">
            <span className="mb-1 block text-sm font-medium text-muted">Code</span>
            <input
              className={inputClass}
              inputMode="numeric"
              value={bill.code}
              onChange={(event) => patchBill({ code: event.target.value })}
              autoComplete="off"
            />
          </label>
          {hasGst(bill) ? (
            <label className="col-span-2 block min-w-0">
              <span className="mb-1 block text-sm font-medium text-muted">Customer GSTIN</span>
              <input
                className={inputClass}
                value={bill.buyerGstin}
                onChange={(event) => patchBill({ buyerGstin: event.target.value.toUpperCase() })}
                placeholder="15-character GSTIN"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </label>
          ) : null}
        </div>
        <div className="mt-3.5">
          <button type="button" className={`${btnGhost} w-full sm:w-auto`} onClick={onUsePrevious} disabled={earlier.length === 0}>
            <Copy className="size-4 pointer-events-none" aria-hidden="true" />
            <span className="pointer-events-none">New from their last bill</span>
          </button>
          {earlier.length === 0 ? (
            <p className="mt-2 text-xs text-muted">No earlier bill for this customer yet. The name is kept for the next one.</p>
          ) : (
            <ul className="mt-2 space-y-1">
              {earlier.slice(0, 6).map((doc) => (
                <li key={doc.id}>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left transition-colors hover:bg-hover active:bg-active"
                    onClick={() => onSelect(doc.id)}
                  >
                    <span className="min-w-0 truncate text-sm">
                      {docTitle(doc.kind)} No. {doc.number} · {formatDocDate(doc.date)}
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">{formatInr(billGrandTotal(doc))}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {bill.kind === "gst" ? (
        <section className={sectionClass}>
          <h2 className={sectionTitle}>Transport</h2>
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block min-w-0">
                <span className="mb-1 block text-sm font-medium text-muted">Destination</span>
                <input
                  className={inputClass}
                  value={bill.destination}
                  onChange={(event) => patchBill({ destination: event.target.value })}
                  placeholder="Thoothukudi"
                  autoComplete="off"
                  autoCapitalize="words"
                />
              </label>
              <label className="block min-w-0">
                <span className="mb-1 block text-sm font-medium text-muted">Vehicle number</span>
                <input
                  className={inputClass}
                  value={bill.vehicleNumber}
                  onChange={(event) => patchBill({ vehicleNumber: event.target.value.toUpperCase() })}
                  placeholder="TN 69 AB 1234"
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                />
              </label>
              <div className="sm:col-span-2">
                <span className="mb-1 block text-sm font-medium text-muted">Printed copy label</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    className={bill.copyType === "original" ? btnPrimary : btnGhost}
                    onClick={() => patchBill({ copyType: "original" })}
                  >
                    Original
                  </button>
                  <button
                    type="button"
                    className={bill.copyType === "transport" ? btnPrimary : btnGhost}
                    onClick={() => patchBill({ copyType: "transport" })}
                  >
                    Transport
                  </button>
                </div>
              </div>
            </div>
            <p className="mt-2 text-xs text-muted">
              {copyLabel(bill.copyType)}. Destination and vehicle print in the top-right block.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              <button type="button" className={btnPrimary} onClick={() => onPrintCopy("original")}>
                <Truck className="size-4 pointer-events-none" aria-hidden="true" />
                <span className="pointer-events-none">Print original copy</span>
              </button>
              <button type="button" className={btnGhost} onClick={() => onPrintCopy("transport")}>
                <Truck className="size-4 pointer-events-none" aria-hidden="true" />
                <span className="pointer-events-none">Duplicate transport copy</span>
              </button>
            </div>
          </>
        </section>
      ) : null}

      <section className={sectionClass}>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-ink">Items</h2>
          <span className="text-xs tabular-nums text-muted">
            {bill.lines.length} {bill.lines.length === 1 ? "item" : "items"}
          </span>
        </div>
        <ul className="space-y-2">
          {bill.lines.map((line, index) => (
            <li key={line.id} className="rounded-2xl border border-line p-3 sm:p-4">
              <div className="flex items-start gap-2">
                <span className="mt-2.5 w-5 shrink-0 text-right text-xs font-medium tabular-nums text-muted">
                  {index + 1}
                </span>
                <textarea
                  className={`${inputClass} min-h-11 py-1.5 leading-tight`}
                  value={line.description}
                  rows={1}
                  placeholder="Item description"
                  aria-label={`Description ${index + 1}`}
                  onChange={(event) => patchLine(line.id, { description: event.target.value })}
                />
                <button
                  type="button"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-danger hover:bg-danger-soft active:bg-active"
                  aria-label={`Remove item ${index + 1}`}
                  onClick={() => removeLine(line.id)}
                >
                  <Trash2 className="size-4 pointer-events-none" aria-hidden="true" />
                </button>
              </div>

              {bill.kind === "gst" ? (
                <div className="mt-2">
                  <label className="block">
                    <span className="mb-0.5 block text-[11px] font-medium text-muted">HSN / SAC</span>
                    <input
                      className={valueClass}
                      value={line.hsn}
                      aria-label={`HSN ${index + 1}`}
                      placeholder="e.g. 9403"
                      onChange={(event) => patchLine(line.id, { hsn: event.target.value })}
                    />
                  </label>
                </div>
              ) : null}

              <LinePricing line={line} index={index} patchLine={patchLine} />

              <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-2">
                <span className="text-xs text-muted">{lineFormula(line)}</span>
                <div className="flex items-center gap-1">
                  {line.manual ? (
                    <input
                      className={`${valueClass} w-24 text-right`}
                      inputMode="decimal"
                      enterKeyHint="done"
                      value={line.manualAmount}
                      aria-label={`Amount ${index + 1}`}
                      onChange={(event) => patchLine(line.id, { manualAmount: event.target.value })}
                    />
                  ) : (
                    <span className="px-1 text-base font-semibold tabular-nums">{formatInr(lineAmount(line))}</span>
                  )}
                  <button
                    type="button"
                    className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink active:bg-active"
                    aria-label={line.manual ? "Use calculated amount" : "Type amount yourself"}
                    onClick={() =>
                      patchLine(line.id, {
                        manual: !line.manual,
                        manualAmount: line.manual ? line.manualAmount : formatInr(lineAmount(line)),
                      })
                    }
                  >
                    {line.manual ? (
                      <Lock className="size-4 pointer-events-none" aria-hidden="true" />
                    ) : (
                      <LockOpen className="size-4 pointer-events-none" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>

        <button type="button" className={`${btnSmall} mt-2.5 w-full sm:w-auto`} onClick={addLine}>
          <Plus className="size-4 pointer-events-none" aria-hidden="true" />
          <span className="pointer-events-none">Add line</span>
        </button>

        <p className="mt-2 text-xs text-muted">
          {bill.kind === "quotation"
            ? "Sizes are in feet, length × width. Each area is rounded to a whole sq.ft and added up; the rate is per sq.ft."
            : "Add sizes to charge per sq.ft, or leave Sq.ft as “-” to charge the rate as it is."}
        </p>

        {bill.kind !== "gst" ? (
          <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line px-4 py-3">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink">Add GST</span>
              <span className="block text-xs text-muted">CGST 9% + SGST 9% on the total</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              className="peer sr-only"
              checked={bill.gstEnabled}
              onChange={(event) => patchBill({ gstEnabled: event.target.checked })}
            />
            <span
              aria-hidden="true"
              className="relative h-6 w-10 shrink-0 rounded-full bg-ink/15 transition-colors after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-accent peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-ink/30"
            />
          </label>
        ) : null}

        <div className="mt-4 rounded-2xl bg-canvas px-4 py-4">
          {gst ? (
            <>
              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">Taxable value</span>
                  <span className="tabular-nums">{formatInr(gst.taxable)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">CGST 9%</span>
                  <span className="tabular-nums">{formatInr(gst.cgst)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">SGST 9%</span>
                  <span className="tabular-nums">{formatInr(gst.sgst)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted">Rounded off</span>
                  <span className="tabular-nums">{formatInr(gst.roundOff)}</span>
                </div>
              </div>
              <div className="mt-2 flex items-end justify-between gap-3 border-t border-line pt-2">
                <span className="text-sm text-muted">Grand total</span>
                <span className="text-right text-2xl font-semibold tracking-tight tabular-nums">
                  {formatInr(gst.rounded)}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">{billWords(bill)}</p>
              {advance !== 0 ? (
                <div className="mt-1.5 flex items-end justify-between gap-3 border-t border-line pt-1.5">
                  <span className="text-sm text-muted">{balanceLabel(bill.kind)}</span>
                  <span className="text-lg font-semibold tabular-nums">{formatInr(balance)}</span>
                </div>
              ) : null}
              <p className="mt-1 text-xs text-muted">
                GST at 9% CGST + 9% SGST, rounded to the nearest rupee.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-end justify-between gap-3">
                <span className="text-sm text-muted">Grand total</span>
                <span className="text-right text-2xl font-semibold tracking-tight tabular-nums">
                  {formatInr(grand)}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">{billWords(bill)}</p>
              {advance !== 0 ? (
                <div className="mt-1.5 flex items-end justify-between gap-3 border-t border-line pt-1.5">
                  <span className="text-sm text-muted">{balanceLabel(bill.kind)}</span>
                  <span className="text-lg font-semibold tabular-nums">{formatInr(balance)}</span>
                </div>
              ) : null}
            </>
          )}
        </div>

        {bill.kind !== "gst" ? (
          <label className="mt-3 block">
            <span className="mb-1 block text-sm font-medium text-muted">{advanceLabel(bill.kind)}</span>
            <input
              className={inputClass}
              inputMode="decimal"
              value={bill.advance}
              placeholder="0"
              aria-label={advanceLabel(bill.kind)}
              onChange={(event) => patchBill({ advance: event.target.value })}
            />
            {balance < 0 ? (
              <span className="mt-1 block text-sm font-medium text-danger">
                The advance is more than the total by ₹{formatInr(-balance)}. Check the amount.
              </span>
            ) : null}
            <span className="mt-1 block text-sm text-muted">
              {balanceLabel(bill.kind)} {formatInr(balance)}.{" "}
              {bill.kind === "invoice"
                ? "Leave blank if nothing was paid yet. Prints only when an advance is entered."
                : "Optional booking amount. Prints only when it is entered."}
            </span>
          </label>
        ) : null}
      </section>
    </div>
  );
}

type PatchLine = (lineId: string, patch: Partial<Omit<Line, "id">>) => void;

/** Per sq.ft or fixed amount, with only the fields that mode needs. */
function LinePricing({ line, index, patchLine }: { line: Line; index: number; patchLine: PatchLine }) {
  const mode = chargeMode(line);
  const setMode = (next: ChargeMode) => {
    if (next === mode) return;
    if (next === "fixed") {
      patchLine(line.id, { charge: "fixed" });
      return;
    }
    const measures = measuresFromSizes(line.sizes);
    if (measures) patchLine(line.id, { charge: "sqft", ...measures });
    else patchLine(line.id, { charge: "sqft", sqft: line.sqft.trim() === "-" ? "" : line.sqft });
  };
  const field = (label: string, value: string, key: "rate" | "sqft" | "quantity", aria: string) => (
    <label className="block min-w-0">
      <span className="mb-0.5 block text-[11px] font-medium text-muted">{label}</span>
      <input
        className={valueClass}
        inputMode="decimal"
        enterKeyHint="done"
        value={value}
        aria-label={aria}
        onChange={(event) => patchLine(line.id, { [key]: event.target.value })}
      />
    </label>
  );

  return (
    <div className="mt-3 space-y-3">
      <div
        role="radiogroup"
        aria-label={`How item ${index + 1} is charged`}
        className="grid grid-cols-2 gap-1 rounded-full bg-field p-1"
      >
        {(
          [
            ["sqft", "Per sq.ft"],
            ["fixed", "Fixed amount"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mode === id}
            className={`min-h-9 rounded-full text-xs font-semibold transition-colors ${
              mode === id ? "glass-rim bg-surface text-ink" : "text-muted hover:text-ink"
            }`}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "sqft" ? (
        <>
          {line.sizes.length > 0 ? (
            <SizeRows line={line} index={index} patchLine={patchLine} />
          ) : (
            <button
              type="button"
              className={`${btnSmall} w-full sm:w-auto`}
              onClick={() => patchLine(line.id, { sizes: [blankSize(line.quantity || "1")] })}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add sizes
            </button>
          )}
          <div className="grid grid-cols-2 gap-1.5">
            {field("Rate per sq.ft (₹)", line.rate, "rate", `Rate per square foot ${index + 1}`)}
            {field("Sq.ft", line.sqft, "sqft", `Square feet ${index + 1}`)}
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] gap-1.5">
            {field("Amount (₹)", line.rate, "rate", `Fixed amount ${index + 1}`)}
            {field("Qty", line.quantity, "quantity", `Quantity ${index + 1}`)}
          </div>
          <p className="text-xs text-muted">
            Charged once, e.g. transport or labour. Qty is printed for reference and does not multiply the amount.
          </p>
        </>
      )}
    </div>
  );
}

const SIZE_GRID = "grid grid-cols-[minmax(0,1fr)_3rem_4.25rem_2rem] items-center gap-1.5";

/** Measurements as a small table: length × width in feet, pieces, and the rounded area. */
function SizeRows({
  line,
  index,
  patchLine,
}: {
  line: Line;
  index: number;
  patchLine: (lineId: string, patch: Partial<Omit<Line, "id">>) => void;
}) {
  const update = (sizes: SizePart[]) => {
    const measures = measuresFromSizes(sizes);
    patchLine(line.id, measures ? { sizes, ...measures } : { sizes });
  };
  const total = line.sizes.reduce((sum, part) => sum + (partSqft(part) ?? 0), 0);
  return (
    <div>
      <div className={`${SIZE_GRID} mb-1 px-0.5 text-[11px] font-medium text-muted`}>
        <span>Size (L × W, ft)</span>
        <span>Pcs</span>
        <span className="text-right">Area</span>
        <span />
      </div>
      <div className="space-y-1.5">
        {line.sizes.map((part, sizeIndex) => {
          const area = partSqft(part);
          return (
            <div key={part.id} className={SIZE_GRID}>
              <input
                className={`${valueClass} px-2!`}
                value={part.size}
                placeholder="12 x 10"
                aria-label={`Size ${index + 1}.${sizeIndex + 1}, length by width in feet`}
                onChange={(event) =>
                  update(line.sizes.map((item) => (item.id === part.id ? { ...item, size: event.target.value } : item)))
                }
              />
              <input
                className={`${valueClass} px-1! text-center`}
                inputMode="decimal"
                enterKeyHint="done"
                value={part.quantity}
                aria-label={`Pieces for size ${index + 1}.${sizeIndex + 1}`}
                onChange={(event) =>
                  update(
                    line.sizes.map((item) => (item.id === part.id ? { ...item, quantity: event.target.value } : item)),
                  )
                }
              />
              <span
                className={`text-right text-sm tabular-nums ${area == null ? "text-faint" : "font-medium text-ink"}`}
              >
                {area == null ? "—" : `${area} sq.ft`}
              </span>
              <button
                type="button"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-danger-soft hover:text-danger"
                aria-label={`Remove size ${index + 1}.${sizeIndex + 1}`}
                onClick={() => update(line.sizes.filter((item) => item.id !== part.id))}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button
          type="button"
          className={btnSmall}
          onClick={() => patchLine(line.id, { sizes: [...line.sizes, blankSize(line.quantity || "1")] })}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add size
        </button>
        {line.sizes.length > 1 && total > 0 ? (
          <span className="text-sm font-semibold tabular-nums text-ink">Total {total} sq.ft</span>
        ) : null}
      </div>
    </div>
  );
}

interface LetterheadPanelProps {
  profile: Profile;
  setProfile: (patch: Partial<Profile>) => void;
  restoreLetterhead: () => void;
  sigError: string;
  setSigError: (value: string) => void;
  fileRef: RefObject<HTMLInputElement | null>;
  onBack: () => void;
}

function LetterheadPanel({
  profile,
  setProfile,
  restoreLetterhead,
  sigError,
  setSigError,
  fileRef,
  onBack,
}: LetterheadPanelProps) {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-4 pb-6 sm:px-6 md:pb-10">
      <button type="button" onClick={onBack} className={backLink}>
        ← Bills
      </button>

      <div>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Letterhead</h1>
        <p className="mt-0.5 text-sm text-muted">Printed at the top and foot of every bill.</p>
      </div>

      <section className={`${sectionClass} space-y-3`}>
        <h2 className="text-sm font-semibold text-ink">Company</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Company name</span>
          <input
            className={inputClass}
            value={profile.name}
            onChange={(event) => setProfile({ name: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Address</span>
          <textarea
            className={`${inputClass} min-h-20 py-2`}
            value={profile.address}
            onChange={(event) => setProfile({ address: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">GSTIN</span>
          <input
            className={inputClass}
            value={profile.gstin}
            spellCheck={false}
            onChange={(event) => setProfile({ gstin: event.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">Mobile</span>
            <input
              className={inputClass}
              inputMode="tel"
              value={profile.mobile}
              onChange={(event) => setProfile({ mobile: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">Email</span>
            <input
              className={inputClass}
              type="email"
              value={profile.email}
              onChange={(event) => setProfile({ email: event.target.value })}
            />
          </label>
        </div>
      </section>

      <section className={`${sectionClass} space-y-3`}>
        <h2 className="text-sm font-semibold text-ink">Bank details</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Account name</span>
          <input
            className={inputClass}
            value={profile.accountName}
            onChange={(event) => setProfile({ accountName: event.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">Account number</span>
            <input
              className={inputClass}
              value={profile.accountNo}
              spellCheck={false}
              onChange={(event) => setProfile({ accountNo: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">IFSC</span>
            <input
              className={inputClass}
              value={profile.ifsc}
              spellCheck={false}
              onChange={(event) => setProfile({ ifsc: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">Branch</span>
            <input
              className={inputClass}
              value={profile.branch}
              onChange={(event) => setProfile({ branch: event.target.value })}
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-sm font-medium text-muted">Bank</span>
            <input
              className={inputClass}
              value={profile.bank}
              onChange={(event) => setProfile({ bank: event.target.value })}
            />
          </label>
        </div>
      </section>

      <section className={`${sectionClass} space-y-3`}>
        <h2 className="text-sm font-semibold text-ink">Declaration and signature</h2>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Invoice declaration</span>
          <textarea
            className={`${inputClass} min-h-20 py-2`}
            value={profile.declarationInvoice}
            onChange={(event) => setProfile({ declarationInvoice: event.target.value })}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-muted">Quotation declaration</span>
          <textarea
            className={`${inputClass} min-h-20 py-2`}
            value={profile.declarationQuote}
            onChange={(event) => setProfile({ declarationQuote: event.target.value })}
          />
        </label>
        <div>
          <span className="mb-1 block text-sm font-medium text-muted">Authorised signature</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (!file) return;
              void readSignature(file)
                .then((signature) => {
                  setSigError("");
                  setProfile({ signature });
                })
                .catch(() => setSigError("Could not read that image. Try a PNG or JPG."));
            }}
          />
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <button type="button" className={`${btnGhost} w-full sm:w-auto`} onClick={() => fileRef.current?.click()}>
              <ImagePlus className="size-4 pointer-events-none" aria-hidden="true" />
              <span className="pointer-events-none">Upload signature</span>
            </button>
            {profile.signature ? (
              <button type="button" className={`${btnQuiet} w-full sm:w-auto`} onClick={() => setProfile({ signature: "" })}>
                Remove
              </button>
            ) : null}
          </div>
          {profile.signature ? (
            <img
              src={profile.signature}
              alt="Signature preview"
              className="mt-2 h-14 w-full object-contain object-left"
            />
          ) : (
            <p className="mt-2 text-sm text-muted">The signature from your original bill is used until you upload another.</p>
          )}
          {sigError ? <p className="mt-2 text-sm text-danger">{sigError}</p> : null}
        </div>
        <div className="pt-2">
          <button type="button" className={`${btnQuiet} w-full sm:w-auto`} onClick={restoreLetterhead}>
            Restore original letterhead
          </button>
        </div>
      </section>
    </div>
  );
}

function CloudBadge({ onOpen }: { onOpen: () => void }) {
  const status = useCloudSync((s) => s.status);
  const pending = useCloudSync((s) => s.pending);
  const saving = status === "saving" || pending > 0;
  const label =
    status === "error"
      ? "Not synced"
      : status === "saved"
        ? "Saved"
        : saving
          ? "Saving…"
          : "Connecting…";

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`Cloud workspace: ${label}. Open cloud settings`}
      title={`Cloud workspace: ${label}`}
      className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-2 text-xs transition-colors hover:bg-hover ${
        status === "error" ? "text-danger" : "text-muted hover:text-ink"
      }`}
    >
      {status === "saved" ? (
        <span className="inline-flex size-2 rounded-full bg-emerald-500" />
      ) : status === "error" ? (
        <span className="inline-flex size-2 rounded-full bg-danger" />
      ) : (
        <Loader2 className="size-3.5 animate-spin text-accent" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}

function NewDocumentModal({
  open,
  onOpenChange,
  onSelectKind,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectKind: (kind: DocKind) => void;
}) {
  const options = [
    { kind: "invoice" as const, title: "Invoice", subtitle: "Items, totals and bank details", icon: ReceiptText },
    { kind: "quotation" as const, title: "Quotation", subtitle: "Sizes in feet, sq.ft and rate", icon: Calculator },
    { kind: "gst" as const, title: "GST tax invoice", subtitle: "GSTIN, destination and vehicle", icon: Truck },
  ];

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="menu-overlay no-print fixed inset-0 z-50 bg-black/30" />
        <Dialog.Content className="modal-content no-print fixed inset-x-4 top-1/2 z-50 mx-auto max-w-sm -translate-y-1/2 rounded-3xl bg-surface p-4 text-ink shadow-2xl outline-none">
          <div className="flex items-center justify-between gap-3 pl-1">
            <Dialog.Title className="text-base font-semibold text-ink">New document</Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink"
                aria-label="Close"
              >
                <X className="size-4" />
              </button>
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">Choose the kind of bill to start.</Dialog.Description>

          <div className="mt-2 flex flex-col">
            {options.map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.kind}
                  type="button"
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-hover active:bg-active"
                  onClick={() => onSelectKind(opt.kind)}
                >
                  <Icon className="size-4 shrink-0 text-muted" />
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-ink">{opt.title}</span>
                    <span className="block text-xs text-muted">{opt.subtitle}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ScaledBill({ children }: { children: ReactNode }) {
  const slotRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    const slot = slotRef.current;
    const sheet = sheetRef.current;
    if (!slot || !sheet) return;
    const measure = () => {
      const naturalW = sheet.offsetWidth || 1;
      const naturalH = sheet.offsetHeight || 1;
      const next = Math.min(1, slot.clientWidth / naturalW);
      setScale((prev) => (Math.abs(prev - next) < 0.001 ? prev : next));
      const nextH = Math.ceil(naturalH * next);
      setHeight((prev) => (prev === nextH ? prev : nextH));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(slot);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={slotRef} className="preview-slot">
      <div className="fit-sizer" style={{ height }}>
        <div className="fit-scale" style={{ transform: `scale(${scale})` }}>
          <div ref={sheetRef}>{children}</div>
        </div>
      </div>
    </div>
  );
}
