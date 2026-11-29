import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { GstSheet } from "@/features/bills/components/gst-sheet";
import {
  type Bill,
  type Line,
  type Profile,
  billWords,
  billAdvance,
  billBalance,
  billTotal,
  chargeMode,
  declarationFor,
  docTitle,
  footerLine,
  gstTotals,
  hasGst,
  lineAmount,
  numberLabel,
  printSq,
  sheetTitle,
  filledSizes,
  parseSize,
  partSqft,
  advanceLabel,
  balanceLabel,
  printedBuyer,
  wordsLabel,
} from "@/features/bills/model";
import { formatDocDate, formatGstMoney, formatPlain, inrWords, parseNum } from "@/features/bills/money";

const MM = 96 / 25.4;
const A4_PX = 297 * MM;
/** Safety margin so rounding never pushes the last line past the page edge. */
const SAFETY_PX = 4;

/** Normal, compact and tight. The least compact level that fits on one page wins. */
const DENSITIES = [0, 1, 2] as const;
type Density = (typeof DENSITIES)[number];

/** Amount cells: always two decimals so the decimal points line up. */
const amount = (n: number) => formatGstMoney(n);

type Layout = { density: Density; pages: number[][]; fillers: number[] };

type Metrics = { body: number; firstTop: number; contTop: number; tail: number; rows: number[] };

export function BillSheet({ bill, profile }: { bill: Bill; profile: Profile }) {
  if (bill.kind === "gst") return <GstSheet bill={bill} profile={profile} />;
  return <PagedBill bill={bill} profile={profile} />;
}

/**
 * Invoice and quotation sheets on fixed A4 pages. Keeping everything on one page
 * comes first: the sheet is measured at three densities and the least compact
 * one that fits is used. Only when even the tight density overflows do rows
 * continue on further pages, with totals, bank details and signature on the last.
 */
function PagedBill({ bill, profile }: { bill: Bill; profile: Profile }) {
  const measureRef = useRef<HTMLDivElement>(null);
  const allRows = bill.lines.map((_, index) => index);
  const [layout, setLayout] = useState<Layout>({ density: 0, pages: [allRows], fillers: [0] });

  useLayoutEffect(() => {
    let cancelled = false;
    const measure = () => {
      const root = measureRef.current;
      if (!root || cancelled) return;
      const metrics = DENSITIES.map((density) => {
        const variant = root.querySelector<HTMLElement>(`[data-density="${density}"]`);
        return variant ? measureVariant(variant) : null;
      });
      let next: Layout | null = null;
      for (const density of DENSITIES) {
        const m = metrics[density];
        if (!m) continue;
        const candidate = { density, ...paginate(m) };
        if (candidate.pages.length === 1) {
          next = candidate;
          break;
        }
      }
      if (!next) {
        const m = metrics[0];
        if (!m) return;
        next = { density: 0, ...paginate(m) };
      }
      const result = next;
      setLayout((prev) => (JSON.stringify(prev) === JSON.stringify(result) ? prev : result));
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => {
      cancelled = true;
    };
  }, [bill, profile]);

  // A layout measured for a different bill (or before a line was added or
  // removed) points at rows that may not exist. Use one page until it is
  // re-measured, which happens before the browser paints.
  const placed = layout.pages.flat();
  const fresh = placed.length === bill.lines.length && placed.every((index) => index < bill.lines.length);
  const current: Layout = fresh ? layout : { density: 0, pages: [allRows], fillers: [0] };
  const pageCount = current.pages.length;
  return (
    <div className="sheet-stack">
      {current.pages.map((indices, pageIndex) => (
        <SheetPage
          key={pageIndex}
          bill={bill}
          profile={profile}
          density={current.density}
          rows={indices}
          filler={current.fillers[pageIndex] ?? 0}
          page={pageIndex + 1}
          pageCount={pageCount}
        />
      ))}
      <div ref={measureRef} className="sheet-measure" aria-hidden="true">
        {DENSITIES.map((density) => (
          <div key={density} data-density={density}>
            <article className={`sheet d${density}`} data-m="sheet">
              <h1 className="doc-title">{sheetTitle(bill.kind)}</h1>
              <div className="frame">
                <FirstHead bill={bill} profile={profile} />
                <table className="items">
                  <ItemHead />
                  <tbody data-m="body">
                    {bill.lines.map((line, index) => (
                      <ItemRow key={line.id} line={line} index={index} measure />
                    ))}
                  </tbody>
                </table>
                <table className="items" data-m="tail-start">
                  <Totals bill={bill} />
                </table>
                <Closing bill={bill} profile={profile} />
              </div>
              <p className="gen-note" data-m="tail-end">
                {footerLine(bill.kind)}
              </p>
            </article>
            <article className={`sheet d${density}`} data-m="cont-sheet">
              <div className="frame">
                <ContinuedHead bill={bill} profile={profile} />
                <table className="items">
                  <ItemHead />
                  <tbody data-m="cont-body" />
                </table>
              </div>
            </article>
          </div>
        ))}
      </div>
    </div>
  );
}

function measureVariant(root: HTMLElement): Metrics | null {
  const get = (name: string) => root.querySelector<HTMLElement>(`[data-m=${name}]`);
  const sheet = get("sheet");
  const tbody = get("body");
  const tailStart = get("tail-start");
  const tailEnd = get("tail-end");
  const contSheet = get("cont-sheet");
  const contBody = get("cont-body");
  if (!sheet || !tbody || !tailStart || !tailEnd || !contSheet || !contBody) return null;
  // The on-screen preview is scaled with a CSS transform, and bounding rects
  // report scaled sizes. Divide them back to real CSS pixels.
  const scale = sheet.getBoundingClientRect().width / (sheet.offsetWidth || 1) || 1;
  const rect = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { top: r.top / scale, bottom: r.bottom / scale, height: r.height / scale };
  };
  const style = getComputedStyle(sheet);
  const padTop = parseFloat(style.paddingTop);
  const padBottom = parseFloat(style.paddingBottom);
  const contentTop = (el: HTMLElement) => rect(el).top + parseFloat(getComputedStyle(el).paddingTop);
  return {
    body: A4_PX - padTop - padBottom - SAFETY_PX,
    firstTop: rect(tbody).top - contentTop(sheet),
    contTop: rect(contBody).top - contentTop(contSheet),
    tail: rect(tailEnd).bottom + parseFloat(getComputedStyle(tailEnd).marginBottom) - rect(tailStart).top,
    rows: [...tbody.querySelectorAll<HTMLElement>("tr[data-row]")].map((row) => rect(row).height),
  };
}

function paginate({ body, firstTop, contTop, tail, rows }: Metrics): Omit<Layout, "density"> {
  const pages: number[][] = [[]];
  const used: number[] = [firstTop];
  rows.forEach((height, index) => {
    const page = pages.length - 1;
    if (pages[page].length > 0 && used[page] + height > body) {
      pages.push([]);
      used.push(contTop);
    }
    pages[pages.length - 1].push(index);
    used[used.length - 1] += height;
  });

  // The totals block must fit under the last rows. If it does not, carry rows
  // onto a fresh page so the totals never sit alone.
  let last = pages.length - 1;
  if (used[last] + tail > body) {
    const carried: number[] = [];
    let carriedH = contTop;
    while (pages[last].length > 1 && (used[last] + tail > body || carried.length === 0)) {
      const index = pages[last].pop() as number;
      used[last] -= rows[index];
      carried.unshift(index);
      carriedH += rows[index];
      if (carriedH + tail > body) break;
    }
    if (carried.length) {
      pages.push(carried);
      used.push(carriedH);
      last = pages.length - 1;
    } else {
      // A single row with the totals does not fit: the totals get their own page.
      pages.push([]);
      used.push(contTop);
      last = pages.length - 1;
    }
  }

  const fillers = used.map((height, index) =>
    Math.max(0, Math.floor(body - height - (index === last ? tail : 0))),
  );
  return { pages, fillers };
}

function SheetPage({
  bill,
  profile,
  density,
  rows,
  filler,
  page,
  pageCount,
}: {
  bill: Bill;
  profile: Profile;
  density: Density;
  rows: number[];
  filler: number;
  page: number;
  pageCount: number;
}) {
  const first = page === 1;
  const last = page === pageCount;
  return (
    <article
      className={`sheet sheet-page d${density}`}
      aria-label={`${docTitle(bill.kind)} preview${pageCount > 1 ? `, page ${page} of ${pageCount}` : ""}`}
    >
      {first ? <h1 className="doc-title">{sheetTitle(bill.kind)}</h1> : null}
      <div className="frame">
        {first ? <FirstHead bill={bill} profile={profile} /> : <ContinuedHead bill={bill} profile={profile} />}
        <table className="items">
          <ItemHead />
          <tbody>
            {rows.map((index) => (
              <ItemRow key={bill.lines[index].id} line={bill.lines[index]} index={index} />
            ))}
            {filler > 0 ? (
              <tr className="fill" aria-hidden="true" style={{ height: filler }}>
                <td />
                <td />
                <td />
                <td />
                <td />
                <td />
              </tr>
            ) : null}
          </tbody>
        </table>
        {last ? (
          <>
            <table className="items">
              <Totals bill={bill} />
            </table>
            <Closing bill={bill} profile={profile} />
          </>
        ) : null}
      </div>
      {last ? <p className="gen-note">{footerLine(bill.kind)}</p> : null}
      {pageCount > 1 ? (
        <div className="page-no">
          {last ? "" : "Continued on next page · "}Page {page} of {pageCount}
        </div>
      ) : null}
    </article>
  );
}

function FirstHead({ bill, profile }: { bill: Bill; profile: Profile }) {
  const address = profile.address.split("\n").filter((line) => line.trim().length > 0);
  const showGstin = hasGst(bill) && bill.buyerGstin.trim();
  return (
    <>
      <header className="co">
        <div className="co-main">
          <div className="co-name">{profile.name}</div>
          <div className="co-lines">
            {address.map((line, index) => (
              <div key={`${index}-${line}`}>{line}</div>
            ))}
            <div>GSTIN : {profile.gstin}</div>
            <div>
              Mobile : {profile.mobile}
              {profile.email ? <span className="co-sep">Email : {profile.email}</span> : null}
            </div>
          </div>
        </div>
        <dl className="co-date">
          <dt>{numberLabel(bill.kind)}</dt>
          <dd>{bill.number.trim() || "—"}</dd>
          <dt>Date</dt>
          <dd>{formatDocDate(bill.date)}</dd>
        </dl>
      </header>

      <div className="buyer-bar">BUYER</div>
      <div className="buyer">
        <div className="buyer-text">{printedBuyer(bill)}</div>
        <div className="buyer-grid">
          <span>PHONE : {bill.phone}</span>
          <span>{showGstin ? `GSTIN : ${bill.buyerGstin.trim()}` : ""}</span>
          <span>STATE : {bill.state}</span>
          <span>CODE : {bill.code}</span>
        </div>
      </div>
    </>
  );
}

function ContinuedHead({ bill, profile }: { bill: Bill; profile: Profile }) {
  const buyer = printedBuyer(bill).split("\n")[0] ?? "";
  return (
    <div className="cont-top">
      <div className="cont-main">
        <div className="cont-name">{profile.name}</div>
        <div className="cont-buyer">{buyer ? `Buyer : ${buyer}` : ""}</div>
      </div>
      <div className="cont-meta">
        <div>
          {sheetTitle(bill.kind)} · {numberLabel(bill.kind)} {bill.number.trim()}
        </div>
        <div>Date : {formatDocDate(bill.date)}</div>
      </div>
    </div>
  );
}

function ItemHead() {
  return (
    <>
      <colgroup>
        <col className="c-sno" />
        <col className="c-desc" />
        <col className="c-qty" />
        <col className="c-rate" />
        <col className="c-sq" />
        <col className="c-amt" />
      </colgroup>
      <thead>
        <tr>
          <th>S.No</th>
          <th className="th-desc">Description</th>
          <th>Qty</th>
          <th>Rate (₹)</th>
          <th>Sq.ft</th>
          <th>Amount (₹)</th>
        </tr>
      </thead>
    </>
  );
}

function ItemRow({ line, index, measure = false }: { line: Line; index: number; measure?: boolean }) {
  return (
    <tr data-row={measure ? index : undefined}>
      <td className="ctr top">{index + 1}</td>
      <td className="desc">
        {line.description}
        <SizeLine line={line} />
      </td>
      <td className="ctr top">{line.quantity.trim() ? formatPlain(line.quantity) : ""}</td>
      <td className="num top">{line.rate.trim() ? formatPlain(line.rate) : ""}</td>
      <td className="ctr top">{chargeMode(line) === "fixed" ? "-" : printSq(line.sqft)}</td>
      <td className="num top">{amount(lineAmount(line))}</td>
    </tr>
  );
}

/**
 * Measurements on one compact line under the description, e.g.
 * "Sizes (ft): 21.5 × 26 = 559 · 7 × 3 × 2 pcs = 42". The Sq.ft column
 * already carries the total, so it is not repeated here.
 */
function SizeLine({ line }: { line: Line }) {
  const parts = chargeMode(line) === "sqft" ? filledSizes(line) : [];
  if (!parts.length) return null;
  return (
    <div className="size-line">
      <span className="size-lbl">{parts.length > 1 ? "Sizes (ft):" : "Size (ft):"}</span>{" "}
      {parts.map((part, index) => {
        const dims = parseSize(part.size);
        const qty = parseNum(part.quantity);
        const pcs = qty > 0 && qty !== 1 ? ` × ${qty} pcs` : "";
        return (
          <span key={part.id} className="size-part">
            {index > 0 ? " · " : ""}
            {dims ? `${dims.length} × ${dims.width}` : part.size}
            {pcs} = {partSqft(part)}
          </span>
        );
      })}
    </div>
  );
}

function Totals({ bill }: { bill: Bill }) {
  const advance = billAdvance(bill);
  const balance = billBalance(bill);
  const showAdvance = advance !== 0;
  const gst = hasGst(bill) ? gstTotals(bill) : null;
  const row = (label: ReactNode, value: string, grand = false) => (
    <tr className={`tot${grand ? " grand" : ""}`}>
      <td className="lbl" colSpan={5}>
        {label}
      </td>
      <td className="amt">{value}</td>
    </tr>
  );
  return (
    <>
      <colgroup>
        <col className="c-sno" />
        <col className="c-desc" />
        <col className="c-qty" />
        <col className="c-rate" />
        <col className="c-sq" />
        <col className="c-amt" />
      </colgroup>
      <tbody className="totals">
        {gst ? (
          <>
            {row("Taxable value", amount(gst.taxable))}
            {row("CGST @ 9%", amount(gst.cgst))}
            {row("SGST @ 9%", amount(gst.sgst))}
            {gst.roundOff !== 0 ? row("Rounded off", amount(gst.roundOff)) : null}
            {row("Grand total", `₹ ${amount(gst.rounded)}`, true)}
          </>
        ) : (
          row("Grand total", `₹ ${amount(billTotal(bill))}`, true)
        )}
        {showAdvance ? (
          <>
            {row(advanceLabel(bill.kind), amount(advance))}
            {row(balanceLabel(bill.kind), `₹ ${amount(balance)}`, true)}
          </>
        ) : null}
      </tbody>
    </>
  );
}

function Closing({ bill, profile }: { bill: Bill; profile: Profile }) {
  const advance = billAdvance(bill);
  const balance = billBalance(bill);
  return (
    <>
      <div className="words">
        <div>
          <span className="words-lbl">{wordsLabel(bill.kind)} : </span>
          <span className="words-val">{billWords(bill)}</span>
        </div>
        {advance !== 0 ? (
          <div className="balance-lbl">
            <span className="words-lbl">{balanceLabel(bill.kind)} (in words) : </span>
            <span className="words-val">{inrWords(balance)}</span>
          </div>
        ) : null}
      </div>

      <div className="bank">
        <div className="block-h">Company&apos;s Bank Details</div>
        <dl className="bank-grid">
          <dt>Name</dt>
          <dd>{profile.accountName}</dd>
          <dt>IFSC</dt>
          <dd>{profile.ifsc}</dd>
          <dt>A/c No.</dt>
          <dd>{profile.accountNo}</dd>
          <dt>Branch</dt>
          <dd>{profile.branch}</dd>
          <dt>Bank</dt>
          <dd>{profile.bank}</dd>
        </dl>
      </div>

      <div className="signoff">
        <div className="decl">
          <div className="block-h">Declaration</div>
          <div className="decl-body">{declarationFor(profile, bill.kind)}</div>
        </div>
        <div className="sign">
          <div className="for-line">For {profile.name}</div>
          <div className="sign-space">
            {profile.signature ? <img src={profile.signature} alt="" className="sign-img" /> : null}
          </div>
          <div className="sign-label">Authorised Signatory</div>
        </div>
      </div>
    </>
  );
}
