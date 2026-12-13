-- =============================================================================
-- Thiago Games Traduções — Schema SQL para Supabase (Fila de Pedidos + Pix)
-- Execute este script no SQL Editor do seu projeto Supabase.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Sequência para códigos de acompanhamento (#0001, #0002, ...)
CREATE SEQUENCE IF NOT EXISTS public.translation_request_seq START 1;

-- 2. Tabela principal (dados privados protegidos por RLS)
CREATE TABLE IF NOT EXISTS public.translation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code text UNIQUE NOT NULL,
  requester_full_name text NOT NULL,
  requester_display_name text NOT NULL,
  whatsapp text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  game_name text NOT NULL,
  platform text NOT NULL,
  notes text NOT NULL DEFAULT '',
  request_type text NOT NULL CHECK (request_type IN ('free', 'priority_donation')),
  donation_status text NOT NULL DEFAULT 'none' CHECK (donation_status IN ('none', 'awaiting_confirmation', 'confirmed')),
  donation_amount numeric(10, 2),
  pix_txid text NOT NULL DEFAULT '',
  receipt_path text NOT NULL DEFAULT '',
  receipt_file_name text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Não iniciado' CHECK (
    status IN (
      'Não iniciado',
      'Em análise',
      'Em andamento',
      'Pausado',
      'Interrompido',
      'Concluído',
      'Recusado/Inviável'
    )
  ),
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0 AND progress <= 100),
  rejection_reason text NOT NULL DEFAULT '',
  admin_notes text NOT NULL DEFAULT '',
  supporters_count integer NOT NULL DEFAULT 1,
  manual_order integer,
  audit_log jsonb NOT NULL DEFAULT '[]'::jsonb,
  client_fingerprint text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Trigger para atualizar updated_at automaticamente
CREATE OR REPLACE FUNCTION public.set_translation_request_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_translation_requests_updated_at ON public.translation_requests;
CREATE TRIGGER trg_translation_requests_updated_at
  BEFORE UPDATE ON public.translation_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_translation_request_updated_at();

-- 3. View pública (NUNCA expõe WhatsApp, e-mail, comprovante, valor ou notas do ADM)
CREATE OR REPLACE VIEW public.public_requests_queue AS
SELECT
  id,
  tracking_code,
  requester_display_name,
  game_name,
  platform,
  request_type,
  donation_status,
  (donation_status = 'confirmed') AS is_priority,
  status,
  progress,
  rejection_reason,
  supporters_count,
  manual_order,
  created_at,
  updated_at
FROM public.translation_requests;

GRANT SELECT ON public.public_requests_queue TO anon, authenticated;

-- 4. RLS na tabela principal: apenas usuário autenticado (ADM) acessa diretamente
ALTER TABLE public.translation_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ADM leitura total" ON public.translation_requests;
CREATE POLICY "ADM leitura total"
  ON public.translation_requests
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "ADM edicao total" ON public.translation_requests;
CREATE POLICY "ADM edicao total"
  ON public.translation_requests
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "ADM exclusao total" ON public.translation_requests;
CREATE POLICY "ADM exclusao total"
  ON public.translation_requests
  FOR DELETE
  TO authenticated
  USING (true);

-- 5. RPC pública com rate-limit anti-spam para envio de pedidos
CREATE OR REPLACE FUNCTION public.submit_translation_request(
  p_requester_full_name text,
  p_requester_display_name text,
  p_whatsapp text DEFAULT '',
  p_email text DEFAULT '',
  p_game_name text DEFAULT '',
  p_platform text DEFAULT '',
  p_notes text DEFAULT '',
  p_request_type text DEFAULT 'free',
  p_donation_amount numeric DEFAULT NULL,
  p_pix_txid text DEFAULT '',
  p_receipt_path text DEFAULT '',
  p_receipt_file_name text DEFAULT '',
  p_client_fingerprint text DEFAULT ''
)
RETURNS public.public_requests_queue
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent_count integer := 0;
  v_seq bigint;
  v_tracking text;
  v_donation_status text;
  v_inserted public.translation_requests;
  v_public public.public_requests_queue;
BEGIN
  IF length(trim(coalesce(p_requester_full_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Nome do solicitante é obrigatório.';
  END IF;
  IF length(trim(coalesce(p_game_name, ''))) < 2 THEN
    RAISE EXCEPTION 'Nome do jogo é obrigatório.';
  END IF;
  IF p_request_type NOT IN ('free', 'priority_donation') THEN
    RAISE EXCEPTION 'Tipo de pedido inválido.';
  END IF;

  -- Proteção anti-spam: máximo de 5 pedidos por hora pelo mesmo identificador
  IF length(trim(coalesce(p_client_fingerprint, ''))) > 0 THEN
    SELECT count(*)
      INTO v_recent_count
      FROM public.translation_requests
     WHERE client_fingerprint = p_client_fingerprint
       AND created_at > now() - interval '1 hour';

    IF v_recent_count >= 5 THEN
      RAISE EXCEPTION 'Limite temporário de pedidos atingido. Aguarde alguns minutos.';
    END IF;
  END IF;

  v_seq := nextval('public.translation_request_seq');
  v_tracking := '#' || lpad(v_seq::text, 4, '0');
  v_donation_status := CASE
    WHEN p_request_type = 'priority_donation' THEN 'awaiting_confirmation'
    ELSE 'none'
  END;

  INSERT INTO public.translation_requests (
    tracking_code,
    requester_full_name,
    requester_display_name,
    whatsapp,
    email,
    game_name,
    platform,
    notes,
    request_type,
    donation_status,
    donation_amount,
    pix_txid,
    receipt_path,
    receipt_file_name,
    status,
    progress,
    audit_log,
    client_fingerprint
  )
  VALUES (
    v_tracking,
    trim(p_requester_full_name),
    trim(coalesce(nullif(p_requester_display_name, ''), split_part(trim(p_requester_full_name), ' ', 1))),
    coalesce(p_whatsapp, ''),
    coalesce(p_email, ''),
    trim(p_game_name),
    trim(p_platform),
    coalesce(p_notes, ''),
    p_request_type,
    v_donation_status,
    CASE WHEN p_request_type = 'priority_donation' THEN p_donation_amount ELSE NULL END,
    coalesce(p_pix_txid, ''),
    coalesce(p_receipt_path, ''),
    coalesce(p_receipt_file_name, ''),
    'Não iniciado',
    0,
    jsonb_build_array(
      jsonb_build_object(
        'at', now(),
        'actor', 'Sistema',
        'summary', CASE
          WHEN p_request_type = 'priority_donation'
            THEN 'Pedido prioritário enviado (aguardando confirmação do Pix pelo ADM).'
          ELSE 'Pedido gratuito registrado na fila.'
        END
      )
    ),
    coalesce(p_client_fingerprint, '')
  )
  RETURNING * INTO v_inserted;

  SELECT
    v_inserted.id,
    v_inserted.tracking_code,
    v_inserted.requester_display_name,
    v_inserted.game_name,
    v_inserted.platform,
    v_inserted.request_type,
    v_inserted.donation_status,
    (v_inserted.donation_status = 'confirmed'),
    v_inserted.status,
    v_inserted.progress,
    v_inserted.rejection_reason,
    v_inserted.supporters_count,
    v_inserted.manual_order,
    v_inserted.created_at,
    v_inserted.updated_at
  INTO v_public;

  RETURN v_public;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_translation_request(
  text, text, text, text, text, text, text, text, numeric, text, text, text, text
) TO anon, authenticated;

-- 6. RPC pública para apoiar um pedido existente (evita duplicados)
CREATE OR REPLACE FUNCTION public.increment_request_supporters(p_request_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_count integer;
BEGIN
  UPDATE public.translation_requests
     SET supporters_count = supporters_count + 1
   WHERE id = p_request_id
  RETURNING supporters_count INTO v_new_count;

  IF v_new_count IS NULL THEN
    RAISE EXCEPTION 'Pedido não encontrado.';
  END IF;

  RETURN v_new_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_request_supporters(uuid) TO anon, authenticated;

-- 7. Bucket privado para comprovantes Pix (somente ADM lê)
INSERT INTO storage.buckets (id, name, public)
VALUES ('receipts', 'receipts', false)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Publico envia comprovante" ON storage.objects;
CREATE POLICY "Publico envia comprovante"
  ON storage.objects
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (bucket_id = 'receipts');

DROP POLICY IF EXISTS "ADM visualiza comprovantes" ON storage.objects;
CREATE POLICY "ADM visualiza comprovantes"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'receipts');

DROP POLICY IF EXISTS "ADM remove comprovantes" ON storage.objects;
CREATE POLICY "ADM remove comprovantes"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'receipts');
