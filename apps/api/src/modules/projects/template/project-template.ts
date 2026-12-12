export const PHASE_ORDER = [
  'INICIACAO', 'PLANEJAMENTO', 'EXECUCAO', 'MONITORAMENTO', 'ENCERRAMENTO',
] as const;

export type PhaseType = (typeof PHASE_ORDER)[number];

export const SEQUENTIAL_PHASES: PhaseType[] = [
  'INICIACAO', 'PLANEJAMENTO', 'EXECUCAO', 'ENCERRAMENTO',
];

export const PARALLEL_PHASE: PhaseType = 'MONITORAMENTO';

export type TemplateTask = {
  title: string;
  description?: string;
  priority?: 'low' | 'medium' | 'high';
  recurrence_type?: string;
  recurrence_interval?: number;
};

export const PHASE_TEMPLATES: Record<PhaseType, TemplateTask[]> = {
  INICIACAO: [
    { title: 'Definir objetivo principal e resultado esperado', priority: 'high' },
    { title: 'Listar envolvidos (cliente, equipe, aprovadores)' },
    { title: 'Definir escopo (o que entra e o que não entra)' },
    { title: 'Levantar restrições de orçamento e prazo final' },
    { title: 'Obter aprovação formal para iniciar', priority: 'high' },
  ],
  PLANEJAMENTO: [
    { title: 'Quebrar entregas grandes em tarefas menores (EAP/WBS)' },
    { title: 'Estimar tempo e responsável por tarefa' },
    { title: 'Definir marcos (milestones) e datas de entrega' },
    { title: 'Listar ferramentas, recursos e compras necessárias' },
    { title: 'Mapear principais riscos do projeto' },
  ],
  EXECUCAO: [
    { title: 'Realizar reunião de kick-off com a equipe', priority: 'high' },
    { title: 'Executar tarefas operacionais por prioridade' },
    { title: 'Produzir entregas parciais e protótipos' },
    { title: 'Registrar decisões importantes' },
  ],
  MONITORAMENTO: [
    {
      title: 'Fazer check-in semanal de progresso',
      recurrence_type: 'weekly',
      recurrence_interval: 1,
      priority: 'high',
    },
    { title: 'Revisar gastos e horas consumidas' },
    { title: 'Validar entregas parciais com o cliente' },
    { title: 'Reajustar prazos ou prioridades' },
  ],
  ENCERRAMENTO: [
    { title: 'Realizar entrega final e coletar aceite', priority: 'high' },
    { title: 'Arquivar documentos, senhas e arquivos finais' },
    { title: 'Fazer reunião de lições aprendidas' },
    { title: 'Encerrar contratos e pagamentos pendentes' },
    { title: 'Celebrar com a equipe' },
  ],
};