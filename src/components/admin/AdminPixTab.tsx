import React, { useEffect, useState } from 'react';
import { Database, QrCode } from 'lucide-react';
import type { PixSettings, PortalConfig, SupabaseSettings } from '../../types/portal';
import { generatePixBrCode, generatePixQrDataUrl } from '../../utils/pix';
import { formatCurrencyBrl } from '../../utils/formatters';

interface AdminPixTabProps {
  draft: PortalConfig;
  updateDraft: (updater: (prev: PortalConfig) => PortalConfig) => void;
}

const DEFAULT_PIX: PixSettings = {
  pixKey: '',
  merchantName: 'THIAGO GAMES TRADUCOES',
  merchantCity: 'PORTO ALEGRE',
  minDonationAmount: 5,
  suggestedAmounts: [5, 10, 20, 50],
};

const DEFAULT_SUPABASE: SupabaseSettings = {
  url: '',
  anonKey: '',
};

export const AdminPixTab: React.FC<AdminPixTabProps> = ({
  draft,
  updateDraft,
}) => {
  const pix: PixSettings = {
    ...DEFAULT_PIX,
    ...(draft.settings.pix ?? {}),
  };
  const supabase: SupabaseSettings = {
    ...DEFAULT_SUPABASE,
    ...(draft.settings.supabase ?? {}),
  };

  const [amountsInput, setAmountsInput] = useState(
    pix.suggestedAmounts.join(', '),
  );
  const [previewQr, setPreviewQr] = useState('');
  const [previewCode, setPreviewCode] = useState('');

  useEffect(() => {
    setAmountsInput(pix.suggestedAmounts.join(', '));
  }, [pix.suggestedAmounts]);

  useEffect(() => {
    if (!pix.pixKey.trim()) {
      setPreviewQr('');
      setPreviewCode('');
      return;
    }
    try {
      const code = generatePixBrCode({
        pixKey: pix.pixKey,
        merchantName: pix.merchantName,
        merchantCity: pix.merchantCity,
        amount: Math.max(1, pix.minDonationAmount || 5),
        txid: 'PREVIEWADM',
      });
      setPreviewCode(code);
      void generatePixQrDataUrl(code).then(setPreviewQr);
    } catch {
      setPreviewQr('');
      setPreviewCode('');
    }
  }, [pix.pixKey, pix.merchantName, pix.merchantCity, pix.minDonationAmount]);

  const updatePix = (patch: Partial<PixSettings>) => {
    updateDraft((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        pix: {
          ...DEFAULT_PIX,
          ...(prev.settings.pix ?? {}),
          ...patch,
        },
      },
    }));
  };

  const updateSupabase = (patch: Partial<SupabaseSettings>) => {
    updateDraft((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        supabase: {
          ...DEFAULT_SUPABASE,
          ...(prev.settings.supabase ?? {}),
          ...patch,
        },
      },
    }));
  };

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-12">
      {/* Pix Config */}
      <div className="cyber-panel space-y-5 rounded-2xl p-6 lg:col-span-7">
        <div className="flex items-center gap-2 border-b border-[#00f0ff]/20 pb-3">
          <QrCode className="h-5 w-5 text-[#ff2a85]" />
          <h2 className="font-display text-lg font-bold text-white">
            Configurações do Pix (Doações & Prioridade)
          </h2>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block font-mono-code text-xs text-slate-300">
              Chave Pix (CPF/CNPJ, E-mail, Telefone +55... ou Chave Aleatória)
            </label>
            <input
              type="text"
              value={pix.pixKey}
              onChange={(e) => updatePix({ pixKey: e.target.value })}
              placeholder="Ex.: seuemail@dominio.com ou chave aleatória UUID"
              className="w-full rounded-lg border border-[#ff2a85]/45 bg-[#07060f] px-3 py-2.5 font-mono-code text-sm text-white outline-none focus:border-[#ff2a85]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-code text-xs text-slate-300">
              Nome do Recebedor (máx. 25 caracteres)
            </label>
            <input
              type="text"
              maxLength={25}
              value={pix.merchantName}
              onChange={(e) => updatePix({ merchantName: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-code text-xs text-slate-300">
              Cidade (máx. 15 caracteres)
            </label>
            <input
              type="text"
              maxLength={15}
              value={pix.merchantCity}
              onChange={(e) => updatePix({ merchantCity: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-code text-xs text-slate-300">
              Valor Mínimo (R$)
            </label>
            <input
              type="number"
              min={1}
              step="1"
              value={pix.minDonationAmount}
              onChange={(e) =>
                updatePix({
                  minDonationAmount: Math.max(1, Number(e.target.value) || 5),
                })
              }
              className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 text-sm text-white outline-none focus:border-[#00f0ff]"
            />
          </div>

          <div>
            <label className="mb-1 block font-mono-code text-xs text-slate-300">
              Botões Sugeridos (R$ separados por vírgula)
            </label>
            <input
              type="text"
              value={amountsInput}
              onChange={(e) => {
                setAmountsInput(e.target.value);
                const parsed = e.target.value
                  .split(',')
                  .map((v) => Number(v.trim()))
                  .filter((n) => Number.isFinite(n) && n > 0);
                if (parsed.length > 0) {
                  updatePix({ suggestedAmounts: parsed });
                }
              }}
              placeholder="5, 10, 20, 50"
              className="w-full rounded-lg border border-slate-700 bg-[#07060f] px-3 py-2 font-mono-code text-sm text-white outline-none focus:border-[#00f0ff]"
            />
          </div>
        </div>

        {/* Supabase Config */}
        <div className="mt-6 border-t border-slate-800 pt-5">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5 text-[#00f0ff]" />
            <h3 className="font-display text-base font-bold text-white">
              Conexão Supabase (Fila Pública + Privacidade ADM)
            </h3>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Execute o arquivo <code className="text-[#00f0ff]">supabase/schema.sql</code> no SQL Editor do seu projeto Supabase, crie seu usuário ADM em <em>Authentication → Users</em> e cole abaixo a URL e a Anon Key pública do projeto.
          </p>

          <div className="mt-4 grid gap-4">
            <div>
              <label className="mb-1 block font-mono-code text-xs text-slate-300">
                Supabase Project URL
              </label>
              <input
                type="url"
                value={supabase.url}
                onChange={(e) => updateSupabase({ url: e.target.value })}
                placeholder="https://xxxxxxxxxxxx.supabase.co"
                className="w-full rounded-lg border border-[#00f0ff]/35 bg-[#07060f] px-3 py-2 font-mono-code text-xs text-white outline-none focus:border-[#00f0ff]"
              />
            </div>

            <div>
              <label className="mb-1 block font-mono-code text-xs text-slate-300">
                Supabase Anon Public Key
              </label>
              <input
                type="text"
                value={supabase.anonKey}
                onChange={(e) => updateSupabase({ anonKey: e.target.value })}
                placeholder="eyJhbGciOi..."
                className="w-full rounded-lg border border-[#00f0ff]/35 bg-[#07060f] px-3 py-2 font-mono-code text-xs text-white outline-none focus:border-[#00f0ff]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live QR Code Preview */}
      <div className="cyber-panel flex flex-col items-center justify-center rounded-2xl p-6 text-center lg:col-span-5">
        <h3 className="font-display text-sm font-bold text-[#00f0ff] uppercase">
          Pré-visualização do QR Code Pix
        </h3>
        <p className="mt-1 text-xs text-slate-400">
          Teste em tempo real com o valor mínimo ({formatCurrencyBrl(pix.minDonationAmount)}).
        </p>

        {previewQr ? (
          <div className="mt-5 space-y-4">
            <div className="mx-auto inline-block rounded-xl border border-[#00f0ff]/50 bg-white p-3">
              <img src={previewQr} alt="Preview QR Pix" className="h-52 w-52" />
            </div>
            <textarea
              readOnly
              rows={3}
              value={previewCode}
              className="w-full rounded-lg border border-slate-700 bg-[#07060f] p-2.5 font-mono-code text-[11px] text-[#7df9ff]"
            />
          </div>
        ) : (
          <div className="mt-6 rounded-xl border border-dashed border-slate-700 p-8 text-xs text-slate-400">
            Preencha a <strong>Chave Pix</strong> ao lado para gerar o QR Code no padrão BR Code.
          </div>
        )}
      </div>
    </div>
  );
};
