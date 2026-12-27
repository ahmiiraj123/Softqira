create table if not exists sq_users(id uuid primary key default gen_random_uuid(),email text unique not null,name text not null,password_hash text not null,role text not null default 'user' check(role in ('user','admin')),banned boolean not null default false,created_at timestamptz default now());
create table if not exists sq_sessions(token_hash text primary key,user_id uuid not null references sq_users(id) on delete cascade,expires_at timestamptz not null);
create table if not exists sq_items(id text primary key,status text not null check(status in ('open','locked','hidden')),featured boolean not null default false,name text,description text,category text);
create table if not exists sq_ads(id uuid primary key default gen_random_uuid(),title text not null,body text not null,url text,placement text not null check(placement in ('home','catalog','tool')),active boolean not null default true,created_at timestamptz default now());
create table if not exists sq_saves(id uuid primary key default gen_random_uuid(),user_id uuid not null references sq_users(id) on delete cascade,tool_id text not null,created_at timestamptz default now());
create table if not exists sq_audit(id bigint generated always as identity primary key,actor uuid,action text not null,target text not null,created_at timestamptz default now());
create index if not exists sq_sessions_user_idx on sq_sessions(user_id);
create index if not exists sq_saves_user_idx on sq_saves(user_id,created_at desc);
create table if not exists sq_rate(key text not null,bucket timestamptz not null,hits int not null,primary key(key,bucket));
create table if not exists sq_catalog_cache(id int primary key, tools jsonb not null);

alter table sq_items add column if not exists password_hash text;
create table if not exists sq_pages(id text primary key,status text not null check(status in ('open','off','maintenance')),message text not null default '');
create table if not exists sq_unlocks(token_hash text primary key,item_id text not null,password_version text not null,expires_at timestamptz not null);
create table if not exists sq_ad_codes(id uuid primary key default gen_random_uuid(),page text not null,title text not null,code text not null,height int not null,active boolean default true,created_at timestamptz default now());

create table if not exists sq_cms(kind text not null,id text not null,data jsonb not null default '{}',deleted boolean not null default false,primary key(kind,id));
create table if not exists sq_invites(id uuid primary key default gen_random_uuid(),email text not null,name text not null,role text not null check(role in ('user','admin')),token_hash text unique not null,expires_at timestamptz not null,used boolean not null default false,created_at timestamptz default now());
