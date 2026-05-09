-- Expo push tokens per user/device. The Edge Function uses the service role to read these rows.

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_push_token text not null,
  updated_at timestamptz not null default now(),
  unique (user_id, expo_push_token)
);

create index if not exists push_tokens_user_id_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;

create policy "Users read own push tokens"
  on public.push_tokens for select
  using (auth.uid() = user_id);

create policy "Users insert own push tokens"
  on public.push_tokens for insert
  with check (auth.uid() = user_id);

create policy "Users update own push tokens"
  on public.push_tokens for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users delete own push tokens"
  on public.push_tokens for delete
  using (auth.uid() = user_id);
