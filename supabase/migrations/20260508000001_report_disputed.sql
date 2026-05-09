alter table public.reports
  add column if not exists disputed boolean not null default false;
