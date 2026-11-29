import { useEffect, useRef, useState } from "react";
import {
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  type Bill,
  type Customer,
  billGrandTotal,
  safeUUID,
  sameCustomer,
} from "@/features/bills/model";
import { formatDocDate, formatInr } from "@/features/bills/money";
import { useBills } from "@/features/bills/store";
import { inputClass, btnPrimary, btnQuiet, backLink } from "@/features/bills/components/ui";


function billsFor(docs: Bill[], customer: Customer): Bill[] {
  return docs
    .filter((doc) => doc.customerId === customer.id || sameCustomer(doc.customerName, customer.name))
    .sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt);
}

function usedOn(docs: Bill[], customer: Customer): number {
  return billsFor(docs, customer).length;
}

export function CustomersPanel({
  onBack,
  onOpenBill,
}: { onBack?: () => void; onOpenBill?: (id: string) => void } = {}) {
  const customers = useBills((s) => s.customers);
  const docs = useBills((s) => s.docs);
  const addCustomer = useBills((s) => s.addCustomer);
  const patchCustomer = useBills((s) => s.patchCustomer);
  const deleteCustomer = useBills((s) => s.deleteCustomer);
  const [selectedId, setSelectedId] = useState("");
  const [confirmDelete, setConfirmDelete] = useState("");
  const [query, setQuery] = useState("");

  const selected = customers.find((customer) => customer.id === selectedId) ?? null;
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedId) detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [selectedId]);

  const filtered = customers.filter((c) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.phone.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      c.state.toLowerCase().includes(q)
    );
  });

  function create() {
    const customer: Customer = {
      id: safeUUID(),
      name: "New customer",
      address: "",
      phone: "",
      state: "TamilNadu",
      code: "33",
    };
    addCustomer(customer);
    setSelectedId(customer.id);
  }

  function remove(customer: Customer) {
    deleteCustomer(customer.id);
    setSelectedId("");
    setConfirmDelete("");
    toast("Saved customer removed", {
      description: "Existing bills retain their customer details.",
      action: {
        label: "Undo",
        onClick: () => {
          addCustomer(customer);
          setSelectedId(customer.id);
        },
      },
      duration: 7000,
    });
  }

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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-ink">Customers</h2>
            <p className="mt-0.5 text-sm text-muted">
              Pick a saved customer on any bill to fill in their details.
            </p>
          </div>
          <button type="button" className={`${btnPrimary} w-full shrink-0 sm:w-auto`} onClick={create}>
            <Plus className="size-4" aria-hidden="true" />
            Add customer
          </button>
        </div>

        {customers.length > 0 ? (
          <div className="relative mt-3">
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
              placeholder="Search name, phone or address"
              aria-label="Search customers"
            />
            {query ? (
              <button
                type="button"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-muted transition-colors hover:bg-hover hover:text-ink"
                onClick={() => setQuery("")}
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </div>
        ) : null}

        {customers.length === 0 ? (
          <div className="mt-4 rounded-3xl border border-dashed border-line p-8 text-center">
            <h3 className="text-base font-semibold text-ink">No saved customers yet</h3>
            <p className="mt-1 text-sm text-muted max-w-sm mx-auto">
              Names you type on a bill are remembered here.
            </p>
            <button type="button" className={`${btnPrimary} mt-4`} onClick={create}>
              <Plus className="size-4" />
              Add customer
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-4 rounded-3xl bg-surface p-6 text-center">
            <p className="text-sm text-muted">No customers match "{query}".</p>
            <button
              type="button"
              className={`${btnQuiet} mt-2 text-xs`}
              onClick={() => setQuery("")}
            >
              Clear search
            </button>
          </div>
        ) : (
          <ul className="mt-3 space-y-2">
            {filtered.map((customer) => {
              const count = usedOn(docs, customer);
              const isSelected = selectedId === customer.id;
              return (
                <li key={customer.id}>
                  <div
                    className={`flex items-center gap-1 rounded-2xl border pr-2 transition-colors ${
                      isSelected ? "border-accent/50 bg-selected/40" : "border-line bg-surface hover:bg-hover/50"
                    }`}
                  >
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2.5 text-left"
                      onClick={() =>
                        setSelectedId((current) =>
                          current === customer.id ? "" : customer.id,
                        )
                      }
                    >
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-tint text-sm font-semibold text-accent">
                        {(customer.name.trim()[0] ?? "?").toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-ink">
                            {customer.name.trim() || "Unnamed customer"}
                          </span>
                          {count > 0 ? (
                            <span className="shrink-0 text-xs text-muted">
                              {count} {count === 1 ? "bill" : "bills"}
                            </span>
                          ) : null}
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted">
                          {[customer.phone, customer.address].filter(Boolean).join(" · ") || "No address yet"}
                        </span>
                      </span>
                    </button>
                    {confirmDelete === customer.id ? (
                      <div className="flex shrink-0 items-center gap-1.5 pr-1">
                        <button
                          type="button"
                          className="min-h-8 rounded-full bg-danger-soft px-2.5 text-xs font-semibold text-danger"
                          onClick={() => remove(customer)}
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          className="inline-flex size-8 items-center justify-center rounded-full text-muted transition-colors hover:bg-hover hover:text-ink"
                          aria-label="Keep customer"
                          onClick={() => setConfirmDelete("")}
                        >
                          <X className="size-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:text-danger hover:bg-danger-soft mr-1"
                        aria-label={`Delete ${customer.name || "customer"} from saved customers`}
                        onClick={() => setConfirmDelete(customer.id)}
                      >
                        <Trash2 className="size-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {selected ? (
        <div ref={detailRef} className="scroll-mt-20">
          <CustomerHistory customer={selected} bills={billsFor(docs, selected)} onOpenBill={onOpenBill} />
        </div>
      ) : null}

      {selected ? (
        <section className="rounded-3xl bg-surface p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3 border-b border-line pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-ink">
                  {selected.name || "Unnamed customer"}
                </h3>
                {selected.code ? (
                  <span className="text-xs text-muted">Code {selected.code}</span>
                ) : null}
              </div>
            </div>
            <button
              type="button"
              className={btnQuiet}
              onClick={() => setSelectedId("")}
            >
              <X className="size-4" />
              Close
            </button>
          </div>
          <div className="mt-4 grid gap-3.5">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Customer Name</span>
              <input
                className={inputClass}
                value={selected.name}
                autoComplete="name"
                autoCapitalize="words"
                onChange={(event) =>
                  patchCustomer(selected.id, { name: event.target.value })
                }
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Billing Address</span>
              <textarea
                className={`${inputClass} min-h-24 py-2.5`}
                value={selected.address}
                autoCapitalize="sentences"
                placeholder="Street address, locality, city"
                onChange={(event) =>
                  patchCustomer(selected.id, { address: event.target.value })
                }
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-semibold text-muted">Phone Number</span>
              <input
                className={inputClass}
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                value={selected.phone}
                onChange={(event) =>
                  patchCustomer(selected.id, { phone: event.target.value })
                }
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block min-w-0">
                <span className="mb-1 block text-xs font-semibold text-muted">State</span>
                <input
                  className={inputClass}
                  value={selected.state}
                  onChange={(event) =>
                    patchCustomer(selected.id, { state: event.target.value })
                  }
                />
              </label>
              <label className="block min-w-0">
                <span className="mb-1 block text-xs font-semibold text-muted">State Code</span>
                <input
                  className={inputClass}
                  inputMode="numeric"
                  value={selected.code}
                  onChange={(event) =>
                    patchCustomer(selected.id, { code: event.target.value })
                  }
                />
              </label>
            </div>
          </div>
          <p className="mt-4 text-xs text-muted">
            Deleting a saved customer does not alter bills already made for them — their name and address stay preserved on those bills.
          </p>
          <div className="mt-4 flex flex-col-reverse gap-2 border-t border-line pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-medium text-danger transition-colors hover:bg-danger-soft sm:min-h-9 sm:text-xs"
              onClick={() => setConfirmDelete(selected.id)}
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              Remove saved customer
            </button>
            <button
              type="button"
              className={btnPrimary}
              onClick={() => setSelectedId("")}
            >
              Done editing
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

/** Every quotation and bill for one customer, newest first, with dates and totals. */
function CustomerHistory({
  customer,
  bills,
  onOpenBill,
}: {
  customer: Customer;
  bills: Bill[];
  onOpenBill?: (id: string) => void;
}) {
  const quotes = bills.filter((bill) => bill.kind === "quotation");
  const invoices = bills.filter((bill) => bill.kind !== "quotation");
  const sum = (list: Bill[]) => list.reduce((total, bill) => total + billGrandTotal(bill), 0);
  const kindCls = (kind: Bill["kind"]) =>
    kind === "gst"
      ? "bg-emerald-50 text-emerald-800"
      : kind === "quotation"
        ? "bg-amber-50 text-amber-800"
        : "bg-tint text-ink";

  return (
    <section className="rounded-3xl bg-surface p-5 sm:p-6" aria-label={`Bills for ${customer.name}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-semibold text-ink">{customer.name || "Unnamed customer"}</h3>
        <span className="text-xs text-muted">
          {[customer.phone, customer.state].filter(Boolean).join(" · ")}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-canvas px-3.5 py-3">
          <dt className="text-xs text-muted">
            {quotes.length} {quotes.length === 1 ? "quotation" : "quotations"}
          </dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">₹{formatInr(sum(quotes))}</dd>
        </div>
        <div className="rounded-2xl bg-canvas px-3.5 py-3">
          <dt className="text-xs text-muted">
            {invoices.length} {invoices.length === 1 ? "bill" : "bills"}
          </dt>
          <dd className="mt-0.5 text-base font-semibold tabular-nums text-ink">₹{formatInr(sum(invoices))}</dd>
        </div>
      </dl>

      {bills.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No quotations or bills for this customer yet.</p>
      ) : (
        <div className="mt-4">
          <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] gap-3 border-b border-line px-1 pb-2 text-xs font-medium text-muted">
            <span>Date</span>
            <span>Document</span>
            <span className="text-right">Total</span>
          </div>
          <ul className="divide-y divide-line">
            {bills.map((bill) => (
              <li key={bill.id}>
                <button
                  type="button"
                  disabled={!onOpenBill}
                  onClick={() => onOpenBill?.(bill.id)}
                  className="grid w-full grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-1 py-2.5 text-left transition-colors hover:bg-hover disabled:pointer-events-none"
                >
                  <span className="text-sm tabular-nums text-ink">{formatDocDate(bill.date)}</span>
                  <span className="flex min-w-0 items-center gap-2">
                    <span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-semibold leading-none ${kindCls(bill.kind)}`}>
                      {bill.kind === "gst" ? "GST" : bill.kind === "quotation" ? "Quote" : "Invoice"} {bill.number || "draft"}
                    </span>
                    <span className="truncate text-xs text-muted">
                      {bill.lines.length} {bill.lines.length === 1 ? "item" : "items"}
                    </span>
                  </span>
                  <span className="text-right text-sm font-semibold tabular-nums text-ink">
                    ₹{formatInr(billGrandTotal(bill))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">Tap a row to open it.</p>
        </div>
      )}
    </section>
  );
}
