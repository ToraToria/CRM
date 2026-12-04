-- ============================================================
-- OptiFlow: таблица пользователей личного кабинета + демо-данные
-- Выполнить в Supabase Studio → SQL Editor (один раз)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.optiflow_users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          text        NOT NULL,
  email         text        NOT NULL UNIQUE,
  password_hash text,                       -- SHA-256 hex (новый формат)
  password      text,                       -- совместимость со старыми записями
  role          text        NOT NULL DEFAULT 'client'
                CHECK (role IN ('client', 'manager', 'admin')),
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- Колонка owner_email в заявках (точная привязка заявки к аккаунту клиента)
ALTER TABLE public.optiflow_leads
  ADD COLUMN IF NOT EXISTS owner_email text;

-- Включить RLS и политики: publishable key разрешает анонимный доступ
-- (приём заявок с лендинга и вход в кабинет). Для продакшена замените
-- вход на Supabase Auth — тогда SELECT/UPDATE users можно закрыть строже.
ALTER TABLE public.optiflow_users ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_read_users"   ON public.optiflow_users;
DROP POLICY IF EXISTS "anon_insert_users" ON public.optiflow_users;
DROP POLICY IF EXISTS "anon_update_users" ON public.optiflow_users;

CREATE POLICY "anon_read_users"   ON public.optiflow_users FOR SELECT USING (true);
CREATE POLICY "anon_insert_users" ON public.optiflow_users FOR INSERT WITH CHECK (true);
CREATE POLICY "anon_update_users" ON public.optiflow_users FOR UPDATE USING (true);

ALTER TABLE public.optiflow_leads ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anon_all_leads" ON public.optiflow_leads;
CREATE POLICY "anon_all_leads" ON public.optiflow_leads FOR ALL USING (true) WITH CHECK (true);

-- Демо-аккаунты, пароль у всех: 123456
-- SHA-256('123456') = 8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92
INSERT INTO public.optiflow_users (name, email, password_hash, role) VALUES
  ('Иван Клиентов',   'client@optiflow.ru',   '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'client'),
  ('Мария Менеджерова','manager@optiflow.ru',  '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'manager'),
  ('Артём Админов',   'admin@optiflow.ru',    '8d969eef6ecad3c29a3a629280e686cf0c3f5d5a86aff3ca12020c923adc6c92', 'admin')
ON CONFLICT (email) DO NOTHING;
