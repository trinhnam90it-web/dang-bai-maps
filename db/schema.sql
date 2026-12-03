-- Chạy file này 1 lần trong Supabase > SQL Editor

create table if not exists users (
  id serial primary key,
  email text not null unique,
  name text not null,
  password_hash text not null,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  created_at timestamptz not null default now()
);

-- Chỉ có 1 dòng: tài khoản Google đã cấp quyền cho app
create table if not exists google_connection (
  id int primary key default 1 check (id = 1),
  google_email text,
  refresh_token_enc text not null,
  updated_at timestamptz not null default now()
);

create table if not exists locations (
  id serial primary key,
  account_name text not null,          -- accounts/123
  location_name text not null unique,  -- locations/456
  title text not null,
  address text,
  phone text,
  website text,
  active boolean not null default true,
  synced_at timestamptz not null default now()
);

create table if not exists user_locations (
  user_id int not null references users(id) on delete cascade,
  location_id int not null references locations(id) on delete cascade,
  primary key (user_id, location_id)
);

create table if not exists settings (
  key text primary key,
  value text not null
);

create table if not exists posts (
  id serial primary key,
  location_id int not null references locations(id) on delete cascade,
  author_id int references users(id) on delete set null,
  summary text not null,
  photo_url text,
  cta_type text,
  cta_url text,
  scheduled_at timestamptz not null default now(),
  -- pending_approval | scheduled | publishing | published | failed | rejected
  status text not null,
  google_post_name text,
  google_search_url text,
  error text,
  approved_by int references users(id) on delete set null,
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create index if not exists posts_due_idx on posts (status, scheduled_at);
create index if not exists posts_created_idx on posts (created_at desc);
