import type { PublicTranslationRequest } from '../types/requests';

/**
 * Ordenação oficial da fila:
 * 1) Exceções manuais definidas pelo ADM (`manualOrder !== null`), em ordem crescente.
 * 2) Pedidos com doação confirmada (`isPriority === true`) no topo, independente do valor.
 * 3) Demais pedidos abaixo.
 * 4) Dentro de cada grupo, ordenação por data e hora do pedido (mais antigos primeiro).
 */
export function sortRequestsQueue<T extends PublicTranslationRequest>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const aManual = a.manualOrder !== null && a.manualOrder !== undefined;
    const bManual = b.manualOrder !== null && b.manualOrder !== undefined;

    if (aManual && bManual && a.manualOrder !== b.manualOrder) {
      return (a.manualOrder as number) - (b.manualOrder as number);
    }
    if (aManual !== bManual) {
      return aManual ? -1 : 1;
    }

    if (a.isPriority !== b.isPriority) {
      return a.isPriority ? -1 : 1;
    }

    const timeA = Date.parse(a.createdAt) || 0;
    const timeB = Date.parse(b.createdAt) || 0;
    return timeA - timeB;
  });
}
