-- ============================================================================
-- Update 2 – für bestehende Datenbanken (einmal im SQL Editor ausführen).
-- Neu: "Schon geteilt" bei Bezahlung/Erlös, Verkaufsplattform, Versand-Status.
-- Kann gefahrlos mehrfach ausgeführt werden.
-- ============================================================================

alter table public.items add column if not exists platform text not null default 'Vinted';
alter table public.items add column if not exists shipped_at timestamptz;

alter table public.purchases drop constraint if exists purchases_paid_by_check;
alter table public.purchases add constraint purchases_paid_by_check
  check (paid_by in ('a', 'b', 'split'));

alter table public.items drop constraint if exists items_received_by_check;
alter table public.items add constraint items_received_by_check
  check (received_by in ('a', 'b', 'split'));
alter table public.items add column if not exists price_checked_at timestamptz;
