-- Run this once in Supabase SQL Editor. Replace the sample products if desired.
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.admin_users enable row level security;

drop policy if exists "Admins can read their own membership" on public.admin_users;
create policy "Admins can read their own membership"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on table public.admin_users from anon, authenticated;
grant select on public.admin_users to authenticated;

create or replace function public.is_store_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_store_admin() from public;
grant execute on function public.is_store_admin() to authenticated;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  category text not null check (char_length(category) between 1 and 30),
  description text not null check (char_length(description) between 1 and 150),
  image_url text not null,
  image_path text,
  price_egp numeric(10, 2) not null default 20,
  created_at timestamptz not null default now()
);

alter table public.products
  add column if not exists price_egp numeric(10, 2) not null default 20;
alter table public.products
  alter column price_egp type numeric(10, 2) using price_egp::numeric(10, 2),
  alter column price_egp set default 20;
alter table public.products
  drop constraint if exists products_price_egp_check;
alter table public.products
  drop constraint if exists products_price_egp_positive;
alter table public.products
  add constraint products_price_egp_positive check (price_egp > 0);

alter table public.products enable row level security;

drop policy if exists "Products are public to read" on public.products;
create policy "Products are public to read"
  on public.products for select to anon, authenticated
  using (true);

drop policy if exists "Store admins can insert products" on public.products;
create policy "Store admins can insert products"
  on public.products for insert to authenticated
  with check ((select public.is_store_admin()));

drop policy if exists "Store admins can update products" on public.products;
create policy "Store admins can update products"
  on public.products for update to authenticated
  using ((select public.is_store_admin()))
  with check ((select public.is_store_admin()));

drop policy if exists "Store admins can delete products" on public.products;
create policy "Store admins can delete products"
  on public.products for delete to authenticated
  using ((select public.is_store_admin()));

revoke all on table public.products from anon, authenticated;
grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Product images are public to read" on storage.objects;
create policy "Product images are public to read"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Store admins can upload product images" on storage.objects;
create policy "Store admins can upload product images"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and (select public.is_store_admin()));

drop policy if exists "Store admins can update product images" on storage.objects;
create policy "Store admins can update product images"
  on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and (select public.is_store_admin()))
  with check (bucket_id = 'product-images' and (select public.is_store_admin()));

drop policy if exists "Store admins can delete product images" on storage.objects;
create policy "Store admins can delete product images"
  on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and (select public.is_store_admin()));

insert into public.products (name, category, description, image_url) values
  ('مكعبات الأبطال', 'ألعاب تركيب', 'ركّب، ابتكر، وابني عالمك بطريقتك!', 'https://images.unsplash.com/photo-1587654780291-39c9404d746b?auto=format&fit=crop&w=800&q=80'),
  ('الدبدوب الصاحب', 'دمى وعرائس', 'صاحبك الطيب جاهز لكل مغامرة.', 'https://images.unsplash.com/photo-1559454403-b8fb88521f11?auto=format&fit=crop&w=800&q=80'),
  ('بازل الألوان', 'ألعاب ذكاء', 'فكّر وركّب الصورة قطعة قطعة.', 'https://images.unsplash.com/photo-1606503153255-59d8b8b8211b?auto=format&fit=crop&w=800&q=80'),
  ('كرة المرح', 'ألعاب حركة', 'اجري والعب وخلي الضحكة تعلى!', 'https://images.unsplash.com/photo-1560089000-7433a4ebbd64?auto=format&fit=crop&w=800&q=80'),
  ('قطار الحكايات', 'ألعاب حركة', 'رحلة خيالية مستنياك في كل لفة.', 'https://images.unsplash.com/photo-1516627145497-ae6968895b74?auto=format&fit=crop&w=800&q=80'),
  ('ألوان الفنان', 'ألعاب إبداعية', 'لوّن أحلامك وارسم أجمل الحكايات.', 'https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80'),
  ('صاحبة الحفلات', 'دمى وعرائس', 'عروسة لطيفة بتحب اللعب والضحك.', 'https://images.unsplash.com/photo-1560961911-ba7ef651a56c?auto=format&fit=crop&w=800&q=80'),
  ('عالم المكعبات', 'ألعاب تركيب', 'أفكار كبيرة تبدأ بمكعب صغير.', 'https://images.unsplash.com/photo-1596461404969-9ae70f2830c1?auto=format&fit=crop&w=800&q=80');
