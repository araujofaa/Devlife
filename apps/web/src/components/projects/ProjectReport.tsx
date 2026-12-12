'use client';

import { Calendar, CheckCircle2, Circle, AlertTriangle, Users, Flag } from 'lucide-react';
import type { Project } from '@/lib/api/projects';
import { PHASE_LABEL } from '@/lib/projectPhases';

export function ProjectReport({ project }: { project: Project }) {
  const pct = Math.round(project.progress.pct * 100);

  return (
    <div className="hidden print:block w-full bg-white text-black p-8 font-sans">
      {/* CABEÇALHO */}
      <div className="border-b-2 border-gray-300 pb-4 mb-6">
        <h1 className="text-3xl font-bold mb-2">{project.name}</h1>
        <div className="flex flex-wrap gap-4 text-sm text-gray-700">
          <span><strong>Status:</strong> {project.status === 'active' ? 'Ativo' : project.status === 'paused' ? 'Pausado' : project.status === 'completed' ? 'Concluído' : 'Cancelado'}</span>
          {project.category && <span><strong>Área:</strong> {project.category.name}</span>}
          <span><strong>Início:</strong> {project.start_date ? new Date(project.start_date).toLocaleDateString('pt-BR') : '-'}</span>
          <span><strong>Prazo Final:</strong> {project.due_date ? new Date(project.due_date).toLocaleDateString('pt-BR') : '-'}</span>
          <span><strong>Progresso Geral:</strong> {pct}%</span>
        </div>
        {project.description && (
          <p className="mt-4 text-sm text-gray-600 italic">"{project.description}"</p>
        )}
      </div>

      {/* EQUIPE */}
      <div className="mb-8 page-break-inside-avoid">
        <h2 className="text-lg font-bold border-b border-gray-200 pb-1 mb-3 flex items-center gap-2">
          <Users className="size-5" /> Equipe do Projeto
        </h2>
        {project.members.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhum membro cadastrado.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {project.members.map(m => (
              <li key={m.id} className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 bg-gray-400 rounded-full" />
                <strong>{m.name}</strong> {m.role ? <span className="text-gray-500">({m.role})</span> : ''}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-2 gap-8 mb-8">
        {/* MARCOS */}
        <div className="page-break-inside-avoid">
          <h2 className="text-lg font-bold border-b border-gray-200 pb-1 mb-3 flex items-center gap-2">
            <Flag className="size-5" /> Marcos (Milestones)
          </h2>
          {project.milestones.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum marco definido.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {project.milestones.map(m => (
                <li key={m.id} className="flex items-start gap-2">
                  {m.reached ? <CheckCircle2 className="size-4 text-green-600 mt-0.5 shrink-0" /> : <Circle className="size-4 text-gray-400 mt-0.5 shrink-0" />}
                  <div>
                    <p className={m.reached ? 'line-through text-gray-500' : ''}>{m.title}</p>
                    <p className="text-xs text-gray-500">Data: {new Date(m.date).toLocaleDateString('pt-BR')}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* RISCOS */}
        <div className="page-break-inside-avoid">
          <h2 className="text-lg font-bold border-b border-gray-200 pb-1 mb-3 flex items-center gap-2">
            <AlertTriangle className="size-5" /> Riscos Mapeados
          </h2>
          {project.risks.length === 0 ? (
            <p className="text-sm text-gray-500">Nenhum risco mapeado.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {project.risks.map(r => (
                <li key={r.id} className="border border-gray-200 p-2 rounded">
                  <div className="flex items-center justify-between mb-1">
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${r.impact === 'high' ? 'bg-red-100 text-red-700' : r.impact === 'medium' ? 'bg-amber-100 text-amber-700' : 'bg-green-100 text-green-700'}`}>
                      Impacto: {r.impact === 'high' ? 'Alto' : r.impact === 'medium' ? 'Médio' : 'Baixo'}
                    </span>
                    <span className="text-[10px] font-medium uppercase text-gray-500">Status: {r.status}</span>
                  </div>
                  <p className="font-medium">{r.description}</p>
                  {r.mitigation && <p className="text-xs text-gray-600 mt-1"><strong>Plano:</strong> {r.mitigation}</p>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* FASES E TAREFAS */}
      <div>
        <h2 className="text-xl font-bold border-b-2 border-gray-300 pb-1 mb-4">Detalhamento das Fases</h2>
        {project.phases.map(phase => (
          <div key={phase.id} className="mb-6 page-break-inside-avoid">
            <div className="flex items-center justify-between bg-gray-100 p-2 rounded-t border border-gray-200">
              <h3 className="font-bold text-sm uppercase">{PHASE_LABEL[phase.type as keyof typeof PHASE_LABEL] || phase.type}</h3>
              <span className="text-xs font-medium">{phase.progress.done} / {phase.progress.total} tarefas concluídas</span>
            </div>
            <table className="w-full text-sm border-collapse border border-gray-200">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="text-left p-2 w-10">Ok</th>
                  <th className="text-left p-2">Tarefa</th>
                  <th className="text-left p-2 w-32">Responsável</th>
                  <th className="text-left p-2 w-24">Prazo</th>
                </tr>
              </thead>
              <tbody>
                {phase.tasks.length === 0 && (
                  <tr><td colSpan={4} className="p-2 text-center text-gray-500 italic">Nenhuma tarefa.</td></tr>
                )}
                {phase.tasks.sort((a,b) => a.order - b.order).map(task => (
                  <tr key={task.id} className="border-b border-gray-200">
                    <td className="p-2 text-center">
                      {task.status === 'done' ? '☑' : '☐'}
                    </td>
                    <td className={`p-2 ${task.status === 'done' ? 'line-through text-gray-500' : ''}`}>
                      {task.title}
                      {task.description && <span className="block text-[11px] text-gray-500 print:hidden">- {task.description}</span>}
                    </td>
                    <td className="p-2 text-xs">{task.assignee?.name || '-'}</td>
                    <td className="p-2 text-xs">{task.due_date ? new Date(task.due_date).toLocaleDateString('pt-BR') : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>

      {/* RODAPÉ */}
      <div className="mt-12 pt-4 border-t border-gray-300 text-center text-xs text-gray-500">
        Relatório gerado pelo DevLife em {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}
      </div>
    </div>
  );
}