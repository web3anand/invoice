-- Optional GST on quotations (and plain invoices).
--
-- When `gst_enabled` is true the document adds 9% CGST + 9% SGST to the
-- taxable total, the same way a GST tax invoice does. Existing documents
-- default to false, so their totals do not change.

alter table documents
  add column if not exists gst_enabled boolean not null default false;
