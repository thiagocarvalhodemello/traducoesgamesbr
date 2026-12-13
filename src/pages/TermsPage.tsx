import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, FileText, ShieldCheck } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

export const TermsPage: React.FC = () => {
  const { config } = usePortal();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link
        to="/fazer-pedido"
        className="mb-6 inline-flex items-center gap-2 font-display text-xs font-semibold tracking-wider text-[#00f0ff] uppercase hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Voltar para Pedidos
      </Link>

      <div className="cyber-panel space-y-6 rounded-2xl p-6 sm:p-10">
        <div className="flex items-center gap-3 border-b border-[#00f0ff]/20 pb-4">
          <FileText className="h-6 w-6 text-[#00f0ff]" />
          <h1 className="font-display text-2xl font-black text-white sm:text-3xl">
            Termos de Uso & Política de Privacidade
          </h1>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-slate-300">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-[#00f0ff]">
            <ShieldCheck className="h-4 w-4" />
            1. Privacidade e Proteção de Dados (LGPD)
          </h2>
          <p>
            O portal <strong>{config.settings.siteName}</strong> coleta apenas as informações estritamente necessárias para organizar a Fila de Pedidos de tradução: nome, jogo, plataforma e, opcionalmente, WhatsApp, e-mail e comprovante de doação.
          </p>
          <p>
            <strong>Nenhum número de WhatsApp, endereço de e-mail ou comprovante é exibido publicamente.</strong> Na fila pública são mostrados apenas o primeiro nome (ou apelido escolhido), o código do pedido, o jogo, a plataforma, o status, o percentual e a data/hora.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-300">
          <h2 className="font-display text-base font-bold text-[#ff8dc0]">
            2. Sobre Pedidos e Doações Voluntárias (Pix)
          </h2>
          <p>
            A doação ajuda a custear a IA e as cotas de uso necessárias para as traduções. Ela é um incentivo voluntário e não um pagamento por serviço. Não há garantia de prazo, de entrega ou de resultado. Pedidos com doação têm prioridade na fila, independentemente do valor, após confirmação manual pelo administrador.
          </p>
          <p>
            Pedidos considerados tecnicamente inviáveis podem receber o status <em>Recusado/Inviável</em> acompanhado do respectivo motivo explicativo.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-300">
          <h2 className="font-display text-base font-bold text-[#39ff14]">
            3. Propriedade Intelectual e Patches
          </h2>
          <p>
            Todos os projetos divulgados consistem em traduções e patches feitos por fãs, sem hospedagem ou distribuição de ROMs/ISOs comerciais protegidas por direitos autorais.
          </p>
          <p className="font-semibold text-white">
            Todos os jogos, nomes e marcas citados pertencem aos seus respectivos proprietários.
          </p>
        </section>
      </div>
    </main>
  );
};
