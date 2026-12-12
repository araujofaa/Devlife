export const PHASE_ORDER = [
  'INICIACAO',
  'PLANEJAMENTO',
  'EXECUCAO',
  'MONITORAMENTO',
  'ENCERRAMENTO',
] as const;

export type PhaseType = (typeof PHASE_ORDER)[number];

export const PHASE_LABEL: Record<PhaseType, string> = {
  INICIACAO: 'Iniciação',
  PLANEJAMENTO: 'Planejamento',
  EXECUCAO: 'Execução',
  MONITORAMENTO: 'Monitoramento',
  ENCERRAMENTO: 'Encerramento',
};

export const PHASE_HINT: Record<PhaseType, string> = {
  INICIACAO: 'Definir o "porquê" e o "o quê"',
  PLANEJAMENTO: 'Definir o "como" e o "quando"',
  EXECUCAO: 'Colocar a mão na massa',
  MONITORAMENTO: 'Roda em paralelo à Execução',
  ENCERRAMENTO: 'Finalizar e aprender',
};

export const PARALLEL_PHASE: PhaseType = 'MONITORAMENTO';

export function isParallelPhase(type: string): boolean {
  return type === PARALLEL_PHASE;
}