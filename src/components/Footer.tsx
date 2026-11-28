import React from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, Github, MessageCircle, Youtube, Lock, ShieldCheck } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

export const Footer: React.FC = () => {
  const { config, adminSession } = usePortal();
  const { settings } = config;

  return (
    <footer className="mt-20 border-t border-[#00f0ff]/25 bg-[#05040b] text-slate-400">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Brand */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5">
              <Gamepad2 className="h-6 w-6 text-[#00f0ff]" />
              <span className="font-display text-base font-extrabold tracking-wider text-white">
                {settings.siteName}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-400">
              {settings.tagline}
            </p>
          </div>

          {/* WhatsApp Community Badge */}
          <div className="rounded-xl border border-[#39ff14]/35 bg-[#39ff14]/5 p-5 shadow-[0_0_24px_rgba(57,255,20,0.08)]">
            <div className="flex items-center gap-2 font-mono-code text-xs font-semibold tracking-wider text-[#39ff14] uppercase">
              <MessageCircle className="h-4 w-4" />
              {settings.whatsappRoleLabel}
            </div>
            <p className="mt-1.5 font-display text-lg font-bold text-white">
              {settings.whatsappGroupName}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              Comunidade apaixonada por videogames clássicos, preservação, ROM hacking e traduções PT-BR.
            </p>
            {settings.whatsappInviteUrl ? (
              <a
                href={settings.whatsappInviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-md border border-[#39ff14]/60 bg-[#39ff14]/15 px-3.5 py-1.5 font-display text-xs font-bold text-[#39ff14] transition hover:bg-[#39ff14]/25 hover:text-white"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Entrar no Grupo WhatsApp
              </a>
            ) : (
              <span className="mt-3 inline-block rounded border border-[#39ff14]/30 bg-[#07060f] px-2.5 py-1 font-mono-code text-[11px] text-[#39ff14]/90">
                MENÇÃO OFICIAL // RETROGAMER POA
              </span>
            )}
          </div>

          {/* Quick Links */}
          <div className="flex flex-col justify-between gap-4 md:items-end">
            <div className="flex flex-wrap items-center gap-3">
              {settings.githubUsername && (
                <a
                  href={`https://github.com/${settings.githubUsername}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#141030] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#00f0ff] hover:text-[#00f0ff]"
                >
                  <Github className="h-4 w-4" />
                  GitHub @{settings.githubUsername}
                </a>
              )}
              {settings.youtubeChannelUrl && (
                <a
                  href={settings.youtubeChannelUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-md border border-slate-700 bg-[#141030] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-[#ff2a85] hover:text-[#ff2a85]"
                >
                  <Youtube className="h-4 w-4" />
                  YouTube
                </a>
              )}
              <Link
                to="/admin"
                className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-xs font-medium transition ${
                  adminSession
                    ? 'border border-[#39ff14]/60 bg-[#39ff14]/15 text-[#39ff14] shadow-[0_0_12px_rgba(57,255,20,0.22)] hover:bg-[#39ff14]/25'
                    : 'border border-[#ff2a85]/40 bg-[#ff2a85]/10 text-[#ff99c8] hover:border-[#ff2a85] hover:text-white'
                }`}
              >
                {adminSession ? (
                  <>
                    <ShieldCheck className="h-3.5 w-3.5" />
                    ADM Ativo
                  </>
                ) : (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Painel ADM
                  </>
                )}
              </Link>
            </div>
            <p className="font-mono-code text-xs text-slate-500">
              Publicado via GitHub Actions • © {new Date().getFullYear()} {settings.siteName}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
