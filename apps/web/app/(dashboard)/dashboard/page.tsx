'use client';

import Link from 'next/link';
import { apiClient } from '@devlife/api-client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, LineChart, Line,
} from 'recharts';
import {
  ClipboardDocumentListIcon, DocumentTextIcon, CheckCircleIcon,
  ClockIcon, ArrowRightIcon, BoltIcon, CheckIcon, 
  ExclamationTriangleIcon, FolderIcon
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import { formatApiDateTime } from '@/lib/datetime';

interface DashboardStats {
  tasks: { done: number; pending: number; total: number };
  notes: { total: number; thisMonth: number };
  charts: {
    tasksStatus: { name: string; value: number; color: string }[];
    weeklyProgress: { day: string; created: number; completed: number }[];
    priorityDistribution: { name: string; value: number; color: string }[];
    notesPerMonth: { month: string; count: number }[];
  };
}

interface AreaStats {
  allPending: number;
  allInProgress: number;
  allDone: number;
  allTotal: number;
  categories: Record<string, { pending: number; in_progress: number; done: number; total: number }>;
}

interface Task {
  id: string;
  title: string;
  priority: 'low' | 'medium' | 'high';
  due_date?: string;
  categories?: { category: { name: string; color: string } }[];
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

interface StatCardProps {
  href: string;
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  valueColor?: string;
  delay: number;
}

function StatCard({ href, label, value, icon: Icon, iconColor, valueColor = 'text-gray-900 dark:text-white', delay }: StatCardProps) {
  return (
    <motion.div variants={cardVariants} initial="hidden" animate="visible" transition={{ delay }}>
      <Link href={href} className="group block bg-white dark:bg-gray-800 rounded-xl shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-200 p-6 border border-gray-100 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 cursor-pointer">
        <div className="flex items-center justify-between">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 truncate">{label}</p>
            <p className={`text-3xl font-bold mt-1 ${valueColor}`}>{value}</p>
          </div>
          <div className="flex flex-col items-end gap-2">
            <Icon className={`w-10 h-10 ${iconColor} group-hover:scale-110 transition-transform`} />
            <ArrowRightIcon className="w-4 h-4 text-gray-300 dark:text-gray-600 opacity-0 group-hover:opacity-100 group-hover:translate-x-1 transition-all" />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

export default function DashboardPage() {
  const queryClient = useQueryClient();

  // 1. Estatísticas gerais (Endpoints antigos)
  const { data: stats, isLoading: isLoadingStats } = useQuery({
    queryKey: ['dashboardStats'],
    queryFn: async () => {
      const response = await apiClient.get('/stats/dashboard');
      if (!response.success) throw new Error('Falha ao carregar estatísticas');
      return response.data as DashboardStats;
    },
  });

  // 2. Estatísticas por área (Nosso novo endpoint otimizado)
  const { data: areaStats, isLoading: isLoadingAreas } = useQuery({
    queryKey: ['categories', 'stats'],
    queryFn: async () => {
      const res = await apiClient.get('/categories/stats');
      return res.success ? res.data as AreaStats : null;
    },
  });

  // 3. Buscar categorias (para pegar os nomes e cores, já que o /stats retorna apenas IDs)
  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await apiClient.get('/categories')).success ? (await apiClient.get('/categories')).data : [],
  });

  // 4. Foco de Hoje: Buscar 5 tarefas pendentes mais urgentes
  const { data: focusTasks = [], isLoading: isLoadingFocus } = useQuery({
    queryKey: ['tasks', 'focus'],
    queryFn: async () => {
      // 🆕 Pega o final do dia de hoje
      const todayEnd = new Date();
      todayEnd.setHours(23, 59, 59, 999);

      // 🆕 Filtra para não pegar tarefas de projetos e restringe a data até hoje
      const params = new URLSearchParams({ 
        limit: '5', 
        status: 'pending',
        exclude_project_tasks: 'true', 
        due_date_to: todayEnd.toISOString()
      });

      const res = await apiClient.get(`/tasks?${params.toString()}`);
      return res.success ? res.data.tasks as Task[] : [];
    },
  });

  // Mutação para concluir tarefas direto do Dashboard
  const completeTaskMutation = useMutation({
    mutationFn: (id: string) => apiClient.patch(`/tasks/${id}`, { status: 'done' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      queryClient.invalidateQueries({ queryKey: ['categories', 'stats'] });
      queryClient.invalidateQueries({ queryKey: ['projects'] }); 
      toast.success('Tarefa concluída!');
    },
  });

  if (isLoadingStats) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!stats) {
    return <p className="text-gray-500">Não foi possível carregar as estatísticas.</p>;
  }

  // Combina os dados de stats com as categorias para exibir a barra de progresso
  const areaProgressList = Object.entries(areaStats?.categories || {})
    .map(([id, data]) => {
      const cat = categories.find((c: any) => c.id === id);
      return { id, name: cat?.name || 'Sem nome', color: cat?.color || '#ccc', ...data };
    })
    .filter(area => area.total > 0) // Só mostra áreas que têm tarefas
    .sort((a, b) => b.pending - a.pending) // Ordena pelas que têm mais pendências
    .slice(0, 4); // Mostra apenas as 4 primeiras para não poluir

  return (
    <div className="space-y-6">
      {/* 1. Cards de Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard href="/tasks" label="Total de Tarefas" value={stats.tasks.total} icon={ClipboardDocumentListIcon} iconColor="text-blue-500" delay={0.05} />
        <StatCard href="/tasks?status=done" label="Concluídas" value={stats.tasks.done} icon={CheckCircleIcon} iconColor="text-green-500" valueColor="text-green-600" delay={0.1} />
        <StatCard href="/tasks?status=pending" label="Pendentes" value={stats.tasks.pending} icon={ClockIcon} iconColor="text-amber-500" valueColor="text-amber-600" delay={0.15} />
        <StatCard href="/notes" label="Notas" value={stats.notes.total} icon={DocumentTextIcon} iconColor="text-purple-500" delay={0.2} />
      </div>

      {/* 2. Progresso por Área + Foco de Hoje */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Coluna Esquerda (Ocupa 2 espaços): Progresso por Área */}
        <motion.div
          variants={cardVariants} initial="hidden" animate="visible" transition={{ delay: 0.25 }}
          className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700"
        >
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <FolderIcon className="w-5 h-5 text-blue-500" />
              Progresso por Área
            </h3>
            <Link href="/tasks" className="text-sm font-medium text-blue-600 hover:underline">Ver checklist</Link>
          </div>

          {isLoadingAreas ? (
            <div className="animate-pulse space-y-4">
              {[1, 2, 3].map(i => <div key={i} className="h-10 bg-gray-100 dark:bg-gray-700 rounded" />)}
            </div>
          ) : areaProgressList.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-500 dark:text-gray-400">Você ainda não tem tarefas cadastradas em áreas.</p>
              <Link href="/tasks/create" className="text-blue-600 text-sm mt-2 hover:underline">Criar primeira tarefa</Link>
            </div>
          ) : (
            <div className="space-y-5">
              {areaProgressList.map((area) => {
                const pct = area.total === 0 ? 0 : Math.round((area.done / area.total) * 100);
                return (
                  <div key={area.id}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-full" style={{ backgroundColor: area.color }} />
                        <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">{area.name}</span>
                      </div>
                      <span className="text-xs font-medium text-gray-500">
                        {area.done} de {area.total} concluídas · {pct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                      <div className="h-full rounded-full transition-all duration-1000 ease-out" style={{ width: `${pct}%`, backgroundColor: area.color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>

        {/* Coluna Direita (Ocupa 1 espaço): Foco de Hoje */}
        <motion.div
          variants={cardVariants} initial="hidden" animate="visible" transition={{ delay: 0.3 }}
          className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700 flex flex-col"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <BoltIcon className="w-5 h-5 text-amber-500" />
              Foco de Hoje
            </h3>
          </div>
          
          <div className="flex-1 overflow-y-auto pr-2 -mr-2">
            {isLoadingFocus ? (
              <div className="animate-pulse space-y-3">
                {[1, 2, 3].map(i => <div key={i} className="h-14 bg-gray-100 dark:bg-gray-700 rounded-lg" />)}
              </div>
            ) : focusTasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-6">
                <CheckCircleIcon className="w-12 h-12 text-green-400 mb-2" />
                <p className="text-sm text-gray-500 dark:text-gray-400">Tudo em dia!<br/>Nenhuma tarefa pendente para hoje.</p>
              </div>
            ) : (
              <ul className="space-y-3">
                {focusTasks.map(task => (
                  <li key={task.id} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-700 group hover:border-blue-300 transition-colors">
                    <button
                      onClick={() => completeTaskMutation.mutate(task.id)}
                      disabled={completeTaskMutation.isPending}
                      className="mt-0.5 flex-shrink-0 w-5 h-5 rounded border-2 border-gray-300 dark:border-gray-600 flex items-center justify-center hover:border-green-500 hover:bg-green-50 transition-all text-transparent hover:text-green-500"
                      title="Concluir tarefa"
                    >
                      <CheckIcon className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 dark:text-white truncate">
                        {task.title}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
                          task.priority === 'high' ? 'bg-red-100 text-red-700' : 
                          task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' : 
                          'bg-green-100 text-green-700'
                        }`}>
                          {task.priority === 'high' ? 'Alta' : task.priority === 'medium' ? 'Média' : 'Baixa'}
                        </span>
                        {task.due_date && (
                          <span className="text-xs text-gray-500 flex items-center gap-1">
                            <ClockIcon className="w-3 h-3" /> {formatApiDateTime(task.due_date)}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.div>
      </div>

      {/* 3. Gráficos Originais */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div variants={cardVariants} initial="hidden" animate="visible" transition={{ delay: 0.35 }} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Status das Tarefas</h3>
          {stats.tasks.total === 0 ? <p className="text-center text-gray-500 py-8">Sem dados ainda.</p> : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie data={stats.charts.tasksStatus} cx="50%" cy="50%" outerRadius={90} innerRadius={50} dataKey="value" label={(entry) => `${entry.name}: ${entry.value}`} labelLine={false}>
                  {stats.charts.tasksStatus.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </motion.div>

        <motion.div variants={cardVariants} initial="hidden" animate="visible" transition={{ delay: 0.4 }} className="bg-white dark:bg-gray-800 rounded-xl shadow-sm p-6 border border-gray-100 dark:border-gray-700">
          <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Progresso Semanal</h3>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={stats.charts.weeklyProgress}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis dataKey="day" stroke="#6b7280" />
              <YAxis stroke="#6b7280" allowDecimals={false} />
              <Tooltip contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: '8px', color: '#fff' }} />
              <Legend />
              <Bar dataKey="created" name="Criadas" fill="#3b82f6" radius={[4, 4, 0, 0]} />
              <Bar dataKey="completed" name="Concluídas" fill="#22c55e" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </motion.div>
      </div>
    </div>
  );
}