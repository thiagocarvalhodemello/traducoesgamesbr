import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Heart,
  HelpCircle,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsUp,
  Upload,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import {
  REQUEST_PLATFORM_OPTIONS,
  type PublicTranslationRequest,
  type RequestType,
} from '../types/requests';
import {
  createTranslationRequest,
  getRequestsBackendMode,
  getSupportedRequestIds,
  listPublicRequests,
  supportExistingRequest,
} from '../services/requestsService';
import {
  formatCurrencyBrl,
  formatWhatsAppMask,
  normalizeGameTitle,
} from '../utils/formatters';
import { generatePixBrCode, generatePixQrDataUrl } from '../utils/pix';

function createMathChallenge(): { a: number; b: number } {
  return {
    a: Math.floor(Math.random() * 9) + 1,
    b: Math.floor(Math.random() * 9) + 1,
  };
}

export const RequestFormPage: React.FC = () => {
  const { pixSettings, supabaseSettings } = usePortal();
  const backendMode = getRequestsBackendMode(supabaseSettings);

  const [requestType, setRequestType] = useState<RequestType>('free');
  const [requesterFullName, setRequesterFullName] = useState('');
  const [useNickname, setUseNickname] = useState(false);
  const [requesterNickname, setRequesterNickname] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [gameName, setGameName] = useState('');
  const [platform, setPlatform] = useState('PS1');
  const [notes, setNotes] = useState('');

  // Pix state
  const [donationAmount, setDonationAmount] = useState<number>(
    pixSettings.minDonationAmount,
  );
  const [customAmountInput, setCustomAmountInput] = useState<string>(
    String(pixSettings.minDonationAmount),
  );
  const [pixAgreed, setPixAgreed] = useState(false);
  const [pixQrUrl, setPixQrUrl] = useState('');
  const [pixCopied, setPixCopied] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [pixTxid] = useState(
    () => `TGT${Date.now().toString(36).toUpperCase().slice(-10)}`,
  );

  // Anti-spam & terms
  const [honeypot, setHoneypot] = useState('');
  const [captcha, setCaptcha] = useState(createMathChallenge);
  const [captchaAnswer, setCaptchaAnswer] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  // Queue data for duplicate detection
  const [existingQueue, setExistingQueue] = useState<PublicTranslationRequest[]>([]);
  const [supportedIds, setSupportedIds] = useState<string[]>(getSupportedRequestIds);
  const [supportingId, setSupportingId] = useState<string | null>(null);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [createdRequest, setCreatedRequest] =
    useState<PublicTranslationRequest | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  useEffect(() => {
    setDonationAmount((prev) =>
      prev < pixSettings.minDonationAmount ? pixSettings.minDonationAmount : prev,
    );
    setCustomAmountInput((prev) => {
      const n = Number(prev);
      return Number.isNaN(n) || n < pixSettings.minDonationAmount
        ? String(pixSettings.minDonationAmount)
        : prev;
    });
  }, [pixSettings.minDonationAmount]);

  useEffect(() => {
    let active = true;
    listPublicRequests(supabaseSettings)
      .then((rows) => {
        if (active) setExistingQueue(rows);
      })
      .catch(() => {
        // Silent fallback if queue cannot be loaded yet
      });
    return () => {
      active = false;
    };
  }, [supabaseSettings]);

  const effectiveAmount = Math.max(
    pixSettings.minDonationAmount,
    Number.isFinite(donationAmount) ? donationAmount : pixSettings.minDonationAmount,
  );

  const pixBrCode = useMemo(() => {
    if (requestType !== 'priority_donation' || !pixAgreed || !pixSettings.pixKey.trim()) {
      return '';
    }
    try {
      return generatePixBrCode({
        pixKey: pixSettings.pixKey,
        merchantName: pixSettings.merchantName,
        merchantCity: pixSettings.merchantCity,
        amount: effectiveAmount,
        txid: pixTxid,
      });
    } catch {
      return '';
    }
  }, [requestType, pixAgreed, pixSettings, effectiveAmount, pixTxid]);

  useEffect(() => {
    if (!pixBrCode) {
      setPixQrUrl('');
      return;
    }
    let cancelled = false;
    generatePixQrDataUrl(pixBrCode)
      .then((url) => {
        if (!cancelled) setPixQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPixQrUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [pixBrCode]);

  const duplicateMatches = useMemo(() => {
    const query = normalizeGameTitle(gameName);
    if (query.length < 3) return [];
    return existingQueue
      .filter((item) => {
        const norm = normalizeGameTitle(item.gameName);
        return norm === query || norm.includes(query) || query.includes(norm);
      })
      .slice(0, 3);
  }, [gameName, existingQueue]);

  const handleSelectSuggestedAmount = (val: number) => {
    const safe = Math.max(pixSettings.minDonationAmount, val);
    setDonationAmount(safe);
    setCustomAmountInput(String(safe));
  };

  const handleCustomAmountChange = (raw: string) => {
    setCustomAmountInput(raw);
    const parsed = Number(raw.replace(',', '.'));
    if (!Number.isNaN(parsed) && parsed > 0) {
      setDonationAmount(parsed);
    }
  };

  const handleCopyPix = async () => {
    if (!pixBrCode) return;
    await navigator.clipboard.writeText(pixBrCode);
    setPixCopied(true);
    setTimeout(() => setPixCopied(false), 2500);
  };

  const handleSupportDuplicate = async (requestId: string) => {
    setSupportingId(requestId);
    try {
      const nextCount = await supportExistingRequest(supabaseSettings, requestId);
      setSupportedIds((prev) => [...prev, requestId]);
      setExistingQueue((prev) =>
        prev.map((item) =>
          item.id === requestId ? { ...item, supportersCount: nextCount } : item,
        ),
      );
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Não foi possível apoiar este pedido.',
      );
    } finally {
      setSupportingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (honeypot.trim()) {
      setSubmitError('Envio bloqueado pela proteção anti-spam.');
      return;
    }

    if (Number(captchaAnswer.trim()) !== captcha.a + captcha.b) {
      setSubmitError('Resposta do desafio anti-robô incorreta. Tente novamente.');
      setCaptcha(createMathChallenge());
      setCaptchaAnswer('');
      return;
    }

    if (!termsAccepted) {
      setSubmitError('Você precisa aceitar os Termos de Uso e Política de Privacidade.');
      return;
    }

    if (requestType === 'priority_donation') {
      if (!pixAgreed) {
        setSubmitError(
          'Para pedidos com doação, marque a opção "Li e concordo" no aviso obrigatório.',
        );
        return;
      }
      if (donationAmount < pixSettings.minDonationAmount) {
        setSubmitError(
          `O valor mínimo para doação é ${formatCurrencyBrl(pixSettings.minDonationAmount)}.`,
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const result = await createTranslationRequest(supabaseSettings, {
        requesterFullName,
        requesterNickname: useNickname ? requesterNickname : undefined,
        whatsapp,
        email,
        gameName,
        platform,
        notes,
        requestType,
        donationAmount:
          requestType === 'priority_donation' ? effectiveAmount : null,
        pixTxid: requestType === 'priority_donation' ? pixTxid : '',
        receiptFile,
      });
      setCreatedRequest(result);
      setExistingQueue((prev) => [...prev, result]);
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Erro ao enviar pedido de tradução.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (createdRequest) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="cyber-panel rounded-2xl border-[#39ff14]/55 p-7 text-center sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14]">
            <CheckCircle2 className="h-9 w-9" />
          </div>

          <h1 className="mt-4 font-display text-2xl font-black text-white sm:text-3xl">
            Pedido Registrado na Fila!
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Guarde seu código de acompanhamento para localizar o andamento na fila pública:
          </p>

          <div className="mx-auto mt-5 inline-flex items-center gap-3 rounded-xl border border-[#00f0ff]/60 bg-[#07060f] px-6 py-3">
            <span className="font-pixel text-lg text-[#00f0ff] sm:text-2xl">
              {createdRequest.trackingCode}
            </span>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(createdRequest.trackingCode);
                setCodeCopied(true);
                setTimeout(() => setCodeCopied(false), 2000);
              }}
              className="cursor-pointer rounded-lg border border-[#00f0ff]/40 bg-[#00f0ff]/10 p-2 text-[#00f0ff] hover:bg-[#00f0ff]/20"
              title="Copiar código"
            >
              {codeCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-5 rounded-xl border border-slate-800 bg-[#07060f]/80 p-4 text-left text-xs text-slate-300">
            <p>
              <strong className="text-white">Jogo:</strong> {createdRequest.gameName} ({createdRequest.platform})
            </p>
            <p className="mt-1">
              <strong className="text-white">Exibição pública:</strong> {createdRequest.requesterDisplayName}
            </p>
            <p className="mt-1">
              <strong className="text-white">Modalidade:</strong>{' '}
              {createdRequest.requestType === 'priority_donation'
                ? 'Pedido prioritário (com doação) — aguardando confirmação manual do Pix pelo ADM'
                : 'Fila normal (gratuito)'}
            </p>
          </div>

          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link
              to="/fila"
              className="neon-btn-cyan inline-flex items-center gap-2 rounded-xl px-5 py-3 font-display text-xs font-bold uppercase"
            >
              Ver Fila de Pedidos
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreatedRequest(null);
                setGameName('');
                setNotes('');
                setReceiptFile(null);
                setCaptcha(createMathChallenge());
                setCaptchaAnswer('');
              }}
              className="cursor-pointer rounded-xl border border-slate-700 bg-[#141030] px-5 py-3 font-display text-xs font-bold text-slate-200 uppercase hover:border-[#00f0ff]"
            >
              Fazer Outro Pedido
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="mb-8">
        <span className="font-mono-code text-xs font-semibold tracking-widest text-[#ff2a85] uppercase">
          // SOLICITAR NOVA TRADUÇÃO PT-BR
        </span>
        <h1 className="mt-1 font-display text-3xl font-black text-white sm:text-4xl">
          Fazer Pedido de Tradução
        </h1>
        <p className="mt-2 text-sm text-slate-300">
          Escolha entre o pedido gratuito na fila normal ou o pedido prioritário com doação via Pix para ajudar a custear IA e cotas técnicas.
        </p>
      </div>

      {/* Transparência: Como funciona */}
      <section className="cyber-panel mb-8 rounded-2xl p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-sm font-bold tracking-wider text-[#00f0ff] uppercase">
          <HelpCircle className="h-4 w-4" />
          Como funciona a fila e a prioridade
        </h2>
        <div className="mt-3 grid gap-3 text-xs leading-relaxed text-slate-300 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-800 bg-[#07060f]/80 p-3.5">
            <p className="font-display font-bold text-white">1. Fila Normal (Grátis)</p>
            <p className="mt-1">
              Entra automaticamente na Fila Pública por ordem de data e hora para análise técnica de viabilidade.
            </p>
          </div>
          <div className="rounded-xl border border-[#ff2a85]/35 bg-[#ff2a85]/5 p-3.5">
            <p className="font-display font-bold text-[#ff8dc0]">2. Doação via Pix</p>
            <p className="mt-1">
              Incentivo voluntário para custos de IA e cotas. Após confirmação manual do Pix pelo ADM, o pedido sobe para o topo da fila.
            </p>
          </div>
          <div className="rounded-xl border border-[#39ff14]/35 bg-[#39ff14]/5 p-3.5">
            <p className="font-display font-bold text-[#39ff14]">3. Privacidade Total</p>
            <p className="mt-1">
              Seu WhatsApp, e-mail e comprovantes nunca são exibidos ao público. Na fila aparece apenas o primeiro nome ou apelido.
            </p>
          </div>
        </div>
      </section>

      {backendMode === 'local' && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-[#ffe600]/40 bg-[#ffe600]/10 px-4 py-3 text-xs text-[#ffe600]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            <strong>Modo Local Ativo:</strong> O banco Supabase ainda não foi conectado no Painel ADM (aba <em>Pix & Banco</em>). Os pedidos enviados agora ficam salvos apenas neste navegador para testes.
          </span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-7">
        {/* Escolha no topo do formulário */}
        <section className="grid gap-4 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setRequestType('free')}
            className={`cursor-pointer rounded-2xl border p-5 text-left transition ${
              requestType === 'free'
                ? 'border-[#00f0ff] bg-[#00f0ff]/12 shadow-[0_0_25px_rgba(0,240,255,0.22)]'
                : 'border-slate-800 bg-[#0d0a1f]/80 hover:border-[#00f0ff]/45'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
                <ClipboardList className="h-5 w-5 text-[#00f0ff]" />
                Vamos avaliar seu pedido
              </span>
              <span className="rounded-full border border-[#00f0ff]/50 bg-[#07060f] px-2.5 py-0.5 font-mono-code text-[10px] text-[#00f0ff]">
                GRATUITO
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Pedido gratuito. Entra na fila normal por ordem de chegada (data e hora) para avaliação de viabilidade.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setRequestType('priority_donation')}
            className={`cursor-pointer rounded-2xl border p-5 text-left transition ${
              requestType === 'priority_donation'
                ? 'border-[#ff2a85] bg-[#ff2a85]/14 shadow-[0_0_25px_rgba(255,42,133,0.25)]'
                : 'border-slate-800 bg-[#0d0a1f]/80 hover:border-[#ff2a85]/45'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-display text-base font-bold text-white">
                <Heart className="h-5 w-5 text-[#ff2a85]" />
                Pedido prioritário (com doação)
              </span>
              <span className="rounded-full border border-[#ffe600]/60 bg-[#ffe600]/15 px-2.5 py-0.5 font-mono-code text-[10px] font-bold text-[#ffe600]">
                PIX • TOPO
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              Pedido privado com doação voluntária via Pix. Após confirmação do ADM, recebe selo de prioridade no topo da fila.
            </p>
          </button>
        </section>

        {/* Dados do Solicitante e Jogo */}
        <section className="cyber-panel space-y-5 rounded-2xl p-6 sm:p-8">
          <h2 className="font-display text-lg font-bold text-white">
            Dados do Pedido
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                Nome <span className="text-[#ff2a85]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={requesterFullName}
                onChange={(e) => setRequesterFullName(e.target.value)}
                placeholder="Seu nome completo ou como prefere ser chamado"
                className="w-full rounded-xl border border-[#00f0ff]/35 bg-[#07060f] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#00f0ff]"
              />
              <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-slate-400">
                <input
                  type="checkbox"
                  checked={useNickname}
                  onChange={(e) => setUseNickname(e.target.checked)}
                  className="accent-[#00f0ff]"
                />
                Usar um apelido específico na fila pública (padrão: apenas seu 1º nome)
              </label>
              {useNickname && (
                <input
                  type="text"
                  value={requesterNickname}
                  onChange={(e) => setRequesterNickname(e.target.value)}
                  placeholder="Apelido que aparecerá na fila pública"
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-xs text-white outline-none focus:border-[#00f0ff]"
                />
              )}
            </div>

            <div>
              <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                WhatsApp (opcional — nunca exibido em público)
              </label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(formatWhatsAppMask(e.target.value))}
                placeholder="(51) 99999-9999"
                className="w-full rounded-xl border border-slate-700 bg-[#07060f] px-3.5 py-2.5 font-mono-code text-sm text-white placeholder-slate-500 outline-none focus:border-[#39ff14]"
              />
              <label className="mt-3 mb-1.5 block font-mono-code text-xs text-slate-300">
                E-mail para aviso de conclusão (opcional — privado)
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="voce@exemplo.com"
                className="w-full rounded-xl border border-slate-700 bg-[#07060f] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-[#00f0ff]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                Nome do jogo <span className="text-[#ff2a85]">*</span>
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={gameName}
                onChange={(e) => setGameName(e.target.value)}
                placeholder="Ex.: Parasite Eve II, Valkyrie Profile, Chrono Cross..."
                className="w-full rounded-xl border border-[#00f0ff]/35 bg-[#07060f] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#00f0ff]"
              />
            </div>

            <div>
              <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
                Plataforma / Console <span className="text-[#ff2a85]">*</span>
              </label>
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                className="w-full rounded-xl border border-[#00f0ff]/35 bg-[#07060f] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00f0ff]"
              >
                {REQUEST_PLATFORM_OPTIONS.map((plat) => (
                  <option key={plat} value={plat}>
                    {plat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Detecção de pedidos duplicados */}
          {duplicateMatches.length > 0 && (
            <div className="rounded-xl border border-[#ffe600]/50 bg-[#ffe600]/10 p-4">
              <div className="flex items-center gap-2 font-display text-xs font-bold text-[#ffe600] uppercase">
                <Sparkles className="h-4 w-4" />
                Jogo semelhante já encontrado na fila!
              </div>
              <p className="mt-1 text-xs text-slate-200">
                Em vez de duplicar, você pode apoiar o pedido existente (+1 apoio ajuda a mostrar interesse da comunidade):
              </p>
              <div className="mt-3 space-y-2">
                {duplicateMatches.map((match) => {
                  const alreadySupported = supportedIds.includes(match.id);
                  return (
                    <div
                      key={match.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#07060f]/90 px-3 py-2 text-xs"
                    >
                      <div>
                        <span className="font-mono-code font-bold text-[#00f0ff]">
                          {match.trackingCode}
                        </span>{' '}
                        <span className="font-semibold text-white">
                          {match.gameName}
                        </span>{' '}
                        <span className="text-slate-400">
                          ({match.platform}) • {match.status} ({match.progress}%)
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={alreadySupported || supportingId === match.id}
                        onClick={() => void handleSupportDuplicate(match.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 font-mono-code text-[11px] font-bold ${
                          alreadySupported
                            ? 'border border-[#39ff14]/40 bg-[#39ff14]/15 text-[#39ff14]'
                            : 'cursor-pointer border border-[#ffe600]/60 bg-[#ffe600]/15 text-[#ffe600] hover:bg-[#ffe600]/25'
                        }`}
                      >
                        <ThumbsUp className="h-3 w-3" />
                        {alreadySupported
                          ? `Apoiado (${match.supportersCount})`
                          : `Apoiar pedido (+1 • ${match.supportersCount})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <label className="mb-1.5 block font-mono-code text-xs text-slate-300">
              Observações (opcional — versão/região do jogo, link de referência, detalhes)
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex.: Versão USA (SLUS-01040), tradução apenas de textos e menus..."
              className="w-full rounded-xl border border-slate-700 bg-[#07060f] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-[#00f0ff]"
            />
          </div>
        </section>

        {/* Seção Pix (somente se Pedido Prioritário com Doação) */}
        {requestType === 'priority_donation' && (
          <section className="cyber-panel space-y-5 rounded-2xl border-[#ff2a85]/55 p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#ff8dc0]">
                <QrCode className="h-5 w-5 text-[#ff2a85]" />
                Doação Voluntária via Pix (Prioridade na Fila)
              </h2>
              <span className="font-mono-code text-xs text-[#ffe600]">
                Mínimo: {formatCurrencyBrl(pixSettings.minDonationAmount)}
              </span>
            </div>

            {/* Escolha de valor */}
            <div>
              <label className="mb-2 block font-mono-code text-xs text-slate-300">
                Escolha o valor da doação
              </label>
              <div className="flex flex-wrap gap-2.5">
                {pixSettings.suggestedAmounts.map((amt) => {
                  const selected = Math.abs(donationAmount - amt) < 0.01;
                  return (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => handleSelectSuggestedAmount(amt)}
                      className={`cursor-pointer rounded-xl border px-4 py-2 font-display text-sm font-bold transition ${
                        selected
                          ? 'border-[#ff2a85] bg-[#ff2a85]/25 text-white shadow-[0_0_16px_rgba(255,42,133,0.4)]'
                          : 'border-slate-700 bg-[#07060f] text-slate-300 hover:border-[#ff2a85]/50'
                      }`}
                    >
                      {formatCurrencyBrl(amt)}
                    </button>
                  );
                })}

                <div className="flex items-center gap-2 rounded-xl border border-[#00f0ff]/40 bg-[#07060f] px-3 py-1.5">
                  <span className="font-mono-code text-xs text-slate-400">
                    Outro (R$):
                  </span>
                  <input
                    type="number"
                    min={pixSettings.minDonationAmount}
                    step="1"
                    value={customAmountInput}
                    onChange={(e) => handleCustomAmountChange(e.target.value)}
                    className="w-20 bg-transparent font-mono-code text-sm font-bold text-[#00f0ff] outline-none"
                  />
                </div>
              </div>
              {donationAmount < pixSettings.minDonationAmount && (
                <p className="mt-1.5 text-xs text-[#ffe600]">
                  O valor mínimo aceito é {formatCurrencyBrl(pixSettings.minDonationAmount)}.
                </p>
              )}
            </div>

            {/* Aviso obrigatório bem visível */}
            <div className="rounded-xl border-2 border-[#ffe600]/65 bg-[#ffe600]/10 p-4 text-sm leading-relaxed text-slate-100">
              <div className="mb-1.5 flex items-center gap-2 font-display text-xs font-bold tracking-wider text-[#ffe600] uppercase">
                <ShieldAlert className="h-4 w-4" />
                Aviso Obrigatório antes do Pix
              </div>
              <p>
                A doação ajuda a custear a IA e as cotas de uso necessárias para as traduções. Ela é um incentivo voluntário e não um pagamento por serviço. Não há garantia de prazo, de entrega ou de resultado. Pedidos com doação têm prioridade na fila, independentemente do valor.
              </p>
              <label className="mt-3 flex cursor-pointer items-center gap-2.5 font-display text-xs font-bold text-white">
                <input
                  type="checkbox"
                  checked={pixAgreed}
                  onChange={(e) => setPixAgreed(e.target.checked)}
                  className="h-4 w-4 accent-[#39ff14]"
                />
                Li e concordo
              </label>
            </div>

            {/* QR Code + Copia e Cola */}
            {pixAgreed && (
              <div className="rounded-xl border border-[#00f0ff]/35 bg-[#07060f]/90 p-5">
                {!pixSettings.pixKey.trim() ? (
                  <p className="text-xs text-[#ffe600]">
                    A chave Pix ainda não foi cadastrada pelo ADM no painel administrativo. Você pode enviar o pedido mesmo assim ou configurar a chave no Painel ADM (aba <em>Pix & Banco</em>).
                  </p>
                ) : (
                  <div className="grid items-center gap-6 sm:grid-cols-[220px_1fr]">
                    <div className="mx-auto flex flex-col items-center rounded-xl border border-[#00f0ff]/40 bg-white p-3">
                      {pixQrUrl ? (
                        <img
                          src={pixQrUrl}
                          alt="QR Code Pix"
                          className="h-48 w-48"
                        />
                      ) : (
                        <div className="flex h-48 w-48 items-center justify-center text-xs text-slate-800">
                          Gerando QR Code...
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="text-xs text-slate-300">
                        <p>
                          <strong className="text-white">Recebedor:</strong>{' '}
                          {pixSettings.merchantName} ({pixSettings.merchantCity})
                        </p>
                        <p className="mt-1">
                          <strong className="text-white">Valor no QR Code:</strong>{' '}
                          <span className="font-mono-code font-bold text-[#39ff14]">
                            {formatCurrencyBrl(effectiveAmount)}
                          </span>
                        </p>
                        <p className="mt-1">
                          <strong className="text-white">Identificador:</strong>{' '}
                          <span className="font-mono-code text-[#00f0ff]">
                            {pixTxid}
                          </span>
                        </p>
                      </div>

                      <div>
                        <label className="mb-1 block font-mono-code text-[11px] text-slate-400">
                          Código Pix (Copia e Cola — BR Code):
                        </label>
                        <textarea
                          readOnly
                          rows={3}
                          value={pixBrCode}
                          className="w-full rounded-lg border border-slate-700 bg-[#0d0a1f] p-2.5 font-mono-code text-[11px] text-[#7df9ff] outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleCopyPix()}
                          className="neon-btn-cyan mt-2 inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 font-display text-xs font-bold uppercase"
                        >
                          {pixCopied ? (
                            <>
                              <Check className="h-4 w-4 text-[#39ff14]" />
                              Código Pix Copiado!
                            </>
                          ) : (
                            <>
                              <Copy className="h-4 w-4" />
                              Copiar código Pix
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Comprovante opcional */}
                <div className="mt-5 border-t border-slate-800 pt-4">
                  <label className="mb-1.5 flex items-center gap-2 font-mono-code text-xs text-slate-300">
                    <Upload className="h-4 w-4 text-[#00f0ff]" />
                    Anexar comprovante do Pix (opcional — ajuda o ADM a confirmar mais rápido)
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs text-slate-300 file:mr-3 file:cursor-pointer file:rounded-lg file:border file:border-[#00f0ff]/50 file:bg-[#00f0ff]/15 file:px-3 file:py-1.5 file:font-mono-code file:text-xs file:text-[#00f0ff]"
                  />
                  {receiptFile && (
                    <p className="mt-1 font-mono-code text-[11px] text-[#39ff14]">
                      Arquivo selecionado: {receiptFile.name}
                    </p>
                  )}
                </div>

                <p className="mt-4 text-xs text-slate-400">
                  Ao enviar o pedido, ele entra como{' '}
                  <span className="text-[#ffe600]">aguardando confirmação</span> até o ADM conferir o Pix e ativar o selo prioritário.
                </p>
              </div>
            )}
          </section>
        )}

        {/* Anti-spam e Termos */}
        <section className="cyber-panel space-y-4 rounded-2xl p-6">
          {/* Honeypot oculto contra bots */}
          <input
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            aria-hidden="true"
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-3">
            <label className="font-mono-code text-xs text-slate-300">
              Verificação anti-spam: Quanto é{' '}
              <span className="font-bold text-[#00f0ff]">
                {captcha.a} + {captcha.b}
              </span>
              ?
            </label>
            <input
              type="number"
              required
              value={captchaAnswer}
              onChange={(e) => setCaptchaAnswer(e.target.value)}
              placeholder="?"
              className="w-20 rounded-lg border border-[#00f0ff]/40 bg-[#07060f] px-3 py-1.5 text-center font-mono-code text-sm text-white outline-none focus:border-[#00f0ff]"
            />
            <button
              type="button"
              onClick={() => {
                setCaptcha(createMathChallenge());
                setCaptchaAnswer('');
              }}
              className="cursor-pointer rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:border-[#00f0ff] hover:text-white"
              title="Trocar conta"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#00f0ff]"
            />
            <span>
              Li e concordo com os{' '}
              <Link
                to="/termos"
                target="_blank"
                className="text-[#00f0ff] underline hover:text-white"
              >
                Termos de Uso e Política de Privacidade
              </Link>
              . Estou ciente de que meus dados de contato são privados e não serão exibidos publicamente.
            </span>
          </label>

          {submitError && (
            <div className="rounded-xl border border-[#ff2a85]/60 bg-[#ff2a85]/15 px-4 py-3 text-xs text-[#ffd0e4]">
              {submitError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="neon-btn-pink inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-6 py-3.5 font-display text-sm font-bold tracking-wider uppercase disabled:opacity-50 sm:w-auto"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ClipboardList className="h-4 w-4" />
            )}
            Enviar Pedido de Tradução
          </button>
        </section>
      </form>
    </main>
  );
};
