-- ===========================================================================
--  THE GARAGE SHOP - Supabase schema
--  Project: Galaxy
--
--  HOW TO USE THIS FILE
--    1. Open your Supabase project.
--    2. Go to  SQL Editor  ->  New query.
--    3. Paste this whole file in and press RUN.
--    4. Go to  Authentication -> Users -> Add user  and create one account per till,
--       e.g. till1@yourshop.co.za and till2@yourshop.co.za, each with a password.
--    5. In the app: SETTINGS -> CLOUD, fill in the project URL, the publishable key,
--       the email and password for THAT till, and the till number (1 or 2).
--
--  Every table is protected by Row Level Security: only a signed-in user can read or
--  write. The publishable key on its own can do nothing, which is why it is safe to
--  have it sitting in the app. NEVER put the service key in the app.
-- ===========================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Reference data
-- ---------------------------------------------------------------------------
create table if not exists items (
  id          text primary key,
  code        text not null,
  descr       text,
  type        text default 'STOCK',
  cat         text,
  sub         text,
  cost        numeric(14,2) default 0,
  sell        numeric(14,2) default 0,
  min_qty     numeric(14,2) default 0,
  vat         text default 'Y',
  markup      text default 'N',
  -- NOTE: on-hand quantity is deliberately NOT stored here. It is derived from
  -- stock_moves, so two tills selling at the same time can never overwrite
  -- each other's counts. See the view item_stock below.
  updated_at  timestamptz not null default now(),
  updated_by  text,
  deleted     boolean not null default false
);
create unique index if not exists items_code_uniq on items (upper(code)) where deleted = false;

create table if not exists customers (
  id          text primary key,
  name        text not null,
  phone       text, email text, addr text, town text, veh text,
  updated_at  timestamptz not null default now(),
  updated_by  text,
  deleted     boolean not null default false
);

create table if not exists cats (
  id          text primary key,
  cat         text not null,
  sub         text,
  updated_at  timestamptz not null default now(),
  updated_by  text,
  deleted     boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Documents.  doc_key is what makes a document unique across both tills:
-- series + number, e.g. 'i:59'.  Till 1 mints odd numbers, till 2 even, so two
-- tills trading offline can never create the same document.
-- ---------------------------------------------------------------------------
create table if not exists invoices (
  doc_key     text primary key,
  id          text not null,
  series      text not null,                -- i = invoice, c = credit note, q = quotation
  no          integer not null,
  doc_date    date,
  cust        text,
  pay         text,
  doc         text,
  mode        text,
  job         text,
  status      text,
  total       numeric(14,2) default 0,
  paid        numeric(14,2) default 0,
  lines       jsonb not null default '[]',
  posted      jsonb,
  saved_by    text,
  till        smallint,
  updated_at  timestamptz not null default now(),
  updated_by  text,
  deleted     boolean not null default false
);
create index if not exists invoices_date_idx on invoices (doc_date);
create index if not exists invoices_upd_idx  on invoices (updated_at);

create table if not exists jobs (
  id          text primary key,
  no          text,
  job_date    date,
  status      text,
  cust        text, veh text, reg text, odo text,
  fault       text, diag text,
  updated_at  timestamptz not null default now(),
  updated_by  text,
  deleted     boolean not null default false
);

create table if not exists receipts (
  id          text primary key,
  item        text,
  vno         text,
  rec_date    date,
  supp        text,
  qty         numeric(14,2),
  cost        numeric(14,2),
  note        text,
  updated_at  timestamptz not null default now(),
  updated_by  text,
  deleted     boolean not null default false
);

-- ---------------------------------------------------------------------------
-- Stock movements.  This is the important one.  A sale of 2 wipers is stored as
-- delta -2, not as "on hand is now 6".  Movements add up, so nothing is lost when
-- both tills sell the same part while offline.
-- ---------------------------------------------------------------------------
create table if not exists stock_moves (
  id          text primary key,             -- till + document + item, so a re-send cannot double-count
  item        text not null,
  delta       numeric(14,2) not null,
  reason      text,                         -- SALE / CREDIT / RECEIPT / ADJUST / COUNT
  doc_key     text,
  moved_at    timestamptz not null default now(),
  till        smallint,
  updated_by  text
);
create index if not exists stock_moves_item_idx on stock_moves (item);
create index if not exists stock_moves_at_idx   on stock_moves (moved_at);

-- On-hand quantity, worked out from the movements
create or replace view item_stock as
  select i.id, i.code, i.descr,
         coalesce(sum(m.delta), 0) as on_hand
    from items i
    left join stock_moves m on m.item = i.id
   where i.deleted = false
   group by i.id, i.code, i.descr;

-- ---------------------------------------------------------------------------
-- Settings shared by both tills, and the edit locks
-- ---------------------------------------------------------------------------
create table if not exists settings (
  k           text primary key,
  v           jsonb,
  updated_at  timestamptz not null default now(),
  updated_by  text
);

create table if not exists locks (
  doc_key     text primary key,
  held_by     text,
  held_name   text,
  till        smallint,
  claimed_at  timestamptz not null default now()
);

-- ===========================================================================
--  MAKE SURE EVERY COLUMN EXISTS
--
--  "create table if not exists" does NOTHING if the table is already there, even
--  when it is missing columns. That is what causes the error
--      PGRST204  Could not find the 'addr' column of 'customers'
--  So every column is added again here, one at a time. Running this file twice is
--  perfectly safe: anything already present is left exactly as it is.
-- ===========================================================================
do $$
declare
  spec text[][] := array[
    ['items','code','text'],['items','descr','text'],['items','type','text'],
    ['items','cat','text'],['items','sub','text'],
    ['items','cost','numeric(14,2)'],['items','sell','numeric(14,2)'],
    ['items','min_qty','numeric(14,2)'],['items','vat','text'],

    ['customers','name','text'],['customers','phone','text'],['customers','email','text'],
    ['customers','addr','text'],['customers','town','text'],['customers','veh','text'],

    ['cats','cat','text'],['cats','sub','text'],

    ['invoices','id','text'],['invoices','series','text'],['invoices','no','integer'],
    ['invoices','doc_date','date'],['invoices','cust','text'],['invoices','pay','text'],
    ['invoices','doc','text'],['invoices','mode','text'],['invoices','job','text'],
    ['invoices','status','text'],['invoices','total','numeric(14,2)'],
    ['invoices','paid','numeric(14,2)'],['invoices','lines','jsonb'],
    ['invoices','posted','jsonb'],['invoices','saved_by','text'],['invoices','till','smallint'],

    ['jobs','no','text'],['jobs','job_date','date'],['jobs','status','text'],
    ['jobs','cust','text'],['jobs','veh','text'],['jobs','reg','text'],['jobs','odo','text'],
    ['jobs','fault','text'],['jobs','diag','text'],

    ['receipts','item','text'],['receipts','vno','text'],['receipts','rec_date','date'],
    ['receipts','supp','text'],['receipts','qty','numeric(14,2)'],
    ['receipts','cost','numeric(14,2)'],['receipts','note','text'],

    ['stock_moves','item','text'],['stock_moves','delta','numeric(14,2)'],
    ['stock_moves','reason','text'],['stock_moves','doc_key','text'],
    ['stock_moves','till','smallint'],

    ['settings','v','jsonb'],

    ['locks','held_by','text'],['locks','held_name','text'],['locks','till','smallint']
  ];
  i int;
begin
  for i in 1 .. array_length(spec,1) loop
    execute format('alter table %I add column if not exists %I %s',
                   spec[i][1], spec[i][2], spec[i][3]);
  end loop;

end $$;

do $$
declare t text;
begin
  foreach t in array array['items','customers','cats','invoices','jobs','receipts','settings']
  loop
    execute format('alter table %I add column if not exists updated_at timestamptz not null default now()', t);
    execute format('alter table %I add column if not exists updated_by text', t);
    execute format('alter table %I add column if not exists deleted boolean not null default false', t);
  end loop;
  execute 'alter table stock_moves add column if not exists moved_at timestamptz not null default now()';
  execute 'alter table stock_moves add column if not exists updated_by text';
  execute 'alter table locks       add column if not exists claimed_at timestamptz not null default now()';
end $$;

-- ---------------------------------------------------------------------------
-- Keep updated_at honest, whatever the app sends
-- ---------------------------------------------------------------------------
create or replace function touch_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end $$ language plpgsql;

do $$
declare t text;
begin
  foreach t in array array['items','customers','cats','invoices','jobs','receipts','settings']
  loop
    execute format('drop trigger if exists %I_touch on %I', t, t);
    execute format('create trigger %I_touch before insert or update on %I
                    for each row execute function touch_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security: signed in = full access, not signed in = nothing at all
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['items','customers','cats','invoices','jobs','receipts',
                           'stock_moves','settings','locks']
  loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists staff_all on %I', t);
    execute format('create policy staff_all on %I for all
                    to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- ===========================================================================
--  Tell the API about the changes.  Without this the REST layer can keep serving
--  an out-of-date picture of the tables for a minute or two, which is the other
--  way the 'column not found' error shows up.
-- ===========================================================================
notify pgrst, 'reload schema';

-- ===========================================================================
--  Quick check - run this on its own afterwards to see what you have:
--     select table_name, column_name from information_schema.columns
--      where table_schema = 'public' order by table_name, ordinal_position;
-- ===========================================================================
