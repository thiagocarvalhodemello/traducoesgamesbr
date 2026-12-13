import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Gamepad2,
  Menu,
  X,
  MessageCircle,
  AlertTriangle,
  RotateCcw,
  ClipboardList,
  ListOrdered,
  Wrench,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';

export const Navbar: React.FC = () => {
  const { config, whatsappGroups, isDraft, discardLocalDraft } = usePortal();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const handleSectionNav = (sectionId: string) => {
    setMobileOpen(false);
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
      }, 120);
    } else {
      document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleFooterGroupsNav = () => {
    setMobileOpen(false);
    document.getElementById('rodape-grupos')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-50 border-b border-[#00f0ff]/25 bg-[#07060f]/90 backdrop-blur-md">
      {isDraft && (
        <div className="border-b border-[#ffe600]/40 bg-[#ffe600]/10 px-4 py-1.5 text-xs text-[#ffe600]">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-2 font-mono-code">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              Modo Pré-visualização Local ativo (alterações salvas apenas no seu navegador até publicar no GitHub).
            </span>
            <div className="flex items-center gap-3">
              <Link
                to="/admin"
                className="underline decoration-[#ffe600]/60 underline-offset-2 hover:text-white"
              >
                Abrir Painel ADM
              </Link>
              <button
                type="button"
                onClick={() => void discardLocalDraft()}
                className="inline-flex cursor-pointer items-center gap-1 rounded border border-[#ffe600]/40 px-2 py-0.5 hover:bg-[#ffe600]/20"
              >
                <RotateCcw className="h-3 w-3" />
                Descartar Rascunho
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="group flex items-center gap-3"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-lg border border-[#00f0ff]/60 bg-[#141030] shadow-[0_0_15px_rgba(0,240,255,0.35)] transition group-hover:border-[#ff2a85] group-hover:shadow-[0_0_18px_rgba(255,42,133,0.5)]">
            <Gamepad2 className="h-5 w-5 text-[#00f0ff] transition group-hover:text-[#ff2a85]" />
          </div>
          <div className="leading-tight">
            <span className="font-display block text-sm font-extrabold tracking-wider text-white sm:text-base">
              {config.settings.siteName}
            </span>
            <span className="font-mono-code block max-w-[260px] truncate text-[10px] tracking-widest text-[#39ff14] sm:max-w-none">
              {whatsappGroups.length > 0
                ? `${config.settings.whatsappRoleLabel}: ${whatsappGroups.map((g) => g.name).join(' • ')}`
                : config.settings.whatsappRoleLabel}
            </span>
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-5 lg:flex">
          <Link
            to="/"
            className={`font-display text-xs font-semibold tracking-wider uppercase transition ${
              location.pathname === '/'
                ? 'text-[#00f0ff] neon-text-cyan'
                : 'text-slate-300 hover:text-[#00f0ff]'
            }`}
          >
            Início
          </Link>
          <button
            type="button"
            onClick={() => handleSectionNav('projetos')}
            className="font-display cursor-pointer text-xs font-semibold tracking-wider text-slate-300 uppercase transition hover:text-[#00f0ff]"
          >
            Traduções
          </button>
          <Link
            to="/fila"
            className={`inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-wider uppercase transition ${
              location.pathname === '/fila'
                ? 'text-[#00f0ff] neon-text-cyan'
                : 'text-slate-300 hover:text-[#00f0ff]'
            }`}
          >
            <ListOrdered className="h-3.5 w-3.5" />
            Fila de Pedidos
          </Link>
          <Link
            to="/patcher"
            className={`inline-flex items-center gap-1.5 font-display text-xs font-semibold tracking-wider uppercase transition ${
              location.pathname === '/patcher'
                ? 'text-[#00f0ff] neon-text-cyan'
                : 'text-slate-300 hover:text-[#00f0ff]'
            }`}
          >
            <Wrench className="h-3.5 w-3.5" />
            Aplicar Patch
          </Link>
          <Link
            to="/fazer-pedido"
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-display text-xs font-bold tracking-wider uppercase transition ${
              location.pathname === '/fazer-pedido'
                ? 'border-[#ff2a85] bg-[#ff2a85]/25 text-white shadow-[0_0_14px_rgba(255,42,133,0.35)]'
                : 'border-[#ff2a85]/55 bg-[#ff2a85]/15 text-[#ff8dc0] hover:border-[#ff2a85] hover:bg-[#ff2a85]/25 hover:text-white'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            Fazer Pedido
          </Link>
          <button
            type="button"
            onClick={handleFooterGroupsNav}
            className="font-display inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold tracking-wider text-[#39ff14] uppercase transition hover:text-white"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            Entrar no grupo
          </button>
        </nav>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Abrir menu"
          className="inline-flex items-center justify-center rounded-md border border-[#00f0ff]/40 bg-[#141030] p-2 text-[#00f0ff] lg:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-[#00f0ff]/20 bg-[#0d0a1f]/98 px-4 py-4 lg:hidden">
          <div className="flex flex-col gap-2.5">
            <Link
              to="/"
              onClick={() => setMobileOpen(false)}
              className="rounded-md px-3 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
            >
              Início
            </Link>
            <button
              type="button"
              onClick={() => handleSectionNav('projetos')}
              className="rounded-md px-3 py-2 text-left font-display text-xs font-semibold tracking-wider text-slate-200 uppercase hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
            >
              Traduções
            </button>
            <Link
              to="/fila"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
            >
              <ListOrdered className="h-4 w-4 text-[#00f0ff]" />
              Fila de Pedidos
            </Link>
            <Link
              to="/patcher"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 font-display text-xs font-semibold tracking-wider text-slate-200 uppercase hover:bg-[#00f0ff]/10 hover:text-[#00f0ff]"
            >
              <Wrench className="h-4 w-4 text-[#00f0ff]" />
              Aplicar Patch
            </Link>
            <Link
              to="/fazer-pedido"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center gap-2 rounded-md border border-[#ff2a85]/50 bg-[#ff2a85]/15 px-3 py-2 font-display text-xs font-bold tracking-wider text-white uppercase"
            >
              <ClipboardList className="h-4 w-4 text-[#ff2a85]" />
              Fazer Pedido
            </Link>
            <button
              type="button"
              onClick={handleFooterGroupsNav}
              className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-left font-display text-xs font-semibold tracking-wider text-[#39ff14] uppercase hover:bg-[#39ff14]/10"
            >
              <MessageCircle className="h-4 w-4" />
              Entrar no grupo
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
