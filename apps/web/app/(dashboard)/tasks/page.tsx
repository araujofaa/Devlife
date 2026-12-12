'use client';

import { useState, Suspense, useMemo } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@devlife/api-client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PlusIcon, ChevronDownIcon, ChevronRightIcon, CalendarIcon, TrashIcon,
  CheckCircleIcon, ClockIcon, ListBulletIcon, XMarkIcon, CheckIcon,
  PencilIcon, ArrowPathIcon, SunIcon, CalendarDaysIcon,
  ExclamationTriangleIcon, ArrowRightIcon, PlusCircleIcon,
  ViewColumnsIcon, TableCellsIcon, PrinterIcon, FolderIcon
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import {
  formatApiDateTime, apiDateToLocalInput, localInputToApiDate,
} from '@/lib/datetime';
import {
  DndContext, DragOverlay, closestCorners, KeyboardSensor, PointerSensor,
  useSensor, useSensors, DragStartEvent, DragEndEvent, useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext, sortableKeyboardCoordinates, verticalListSortingStrategy, useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

interface Category { id: string; name: string; color: string; }
interface TaskCategory { category: Category; }
interface Subtask {
  id: string; title: string; completed: boolean; completed_at?: string | null;
  due_date?: string | null; order?: number; created_at: string;
}
interface Task {
  id: string; title: string; description?: string;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'in_progress' | 'done';
  due_date?: string; created_at: string; updated_at: string;
  subtasks?: Subtask[]; categories?: TaskCategory[];
  recurrence_type?: string | null; recurrence_interval?: number | null; recurrence_end_date?: string | null;
  start_date?: string;
  project_id?: string | null;
  project?: { name: string } | null;
}

type Tab = 'pending' | 'in_progress' | 'done' | 'all';
type QuickFilter = 'today' | 'week' | 'overdue' | null;

// Helpers
function isOverdue(date?: string | null) {
  if (!date) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(date) < today;
}

function isTaskInOverdueFilter(task: Task) {
  if (!task.due_date) return false;
  const due = new Date(task.due_date).getTime();
  if (task.status === 'done') {
    const completed = new Date(task.updated_at).getTime();
    return completed > due;
  }
  return Date.now() > due;
}

function sortSubtasks(subtasks: Subtask[]): Subtask[] {
  return [...subtasks].sort((a, b) => {
    if (!a.due_date && !b.due_date) return (a.order ?? 0) - (b.order ?? 0);
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    const aTime = new Date(a.due_date).getTime();
    const bTime = new Date(b.due_date).getTime();
    if (aTime !== bTime) return aTime - bTime;
    return (a.order ?? 0) - (b.order ?? 0);
  });
}

function filterSubtasksByRange(subtasks: Subtask[], range: { from?: string; to?: string }) {
  const from = range.from ? new Date(range.from).getTime() : null;
  const to = range.to ? new Date(range.to).getTime() : null;
  return subtasks.filter((s) => {
    if (!s.due_date) return false;
    const t = new Date(s.due_date).getTime();
    if (from && t < from) return false;
    if (to && t > to) return false;
    return true;
  });
}

function getQuickFilterRange(quick: QuickFilter): { from?: string; to?: string } {
  if (!quick) return {};
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (quick) {
    case 'today': { const to = new Date(today); to.setHours(23, 59, 59, 999); return { from: today.toISOString(), to: to.toISOString() }; }
    case 'week': { const to = new Date(today); const dayOfWeek = today.getDay(); const daysUntilSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek; to.setDate(today.getDate() + daysUntilSunday); to.setHours(23, 59, 59, 999); return { from: today.toISOString(), to: to.toISOString() }; }
    case 'overdue': { return { to: now.toISOString() }; }
    default: return {};
  }
}

// ==========================================
// COMPONENTES DE DRAG & DROP (Kanban)
// ==========================================
function KanbanCard({ task, onToggleSubtask, onEditSubtaskDate, onEditTaskDate }: { task: Task, onToggleSubtask: (taskId: string, subtaskId: string, completed: boolean) => void, onEditSubtaskDate: (taskId: string, subtaskId: string, title: string, currentValue: string) => void, onEditTaskDate: (taskId: string) => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id, data: { type: 'Task', task } });
  const [showSubtasks, setShowSubtasks] = useState(false);

  const style = { transform: CSS.Transform.toString(transform), transition, opacity: isDragging ? 0.5 : 1 };
  const completedCount = task.subtasks?.filter((s) => s.completed).length || 0;
  const totalSubtasks = task.subtasks?.length || 0;
  const progress = totalSubtasks > 0 ? Math.round((completedCount / totalSubtasks) * 100) : 0;
  const showOverdueBadge = isOverdue(task.due_date) && task.status !== 'done';

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners} className={`bg-white dark:bg-gray-800 p-2.5 rounded-md shadow-sm border cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow ${isDragging ? 'ring-2 ring-blue-500 opacity-50' : ''} ${showOverdueBadge ? 'border-red-300 dark:border-red-800 bg-red-50/30 dark:bg-red-900/10' : 'border-gray-200 dark:border-gray-700'}`}>
      
      {/* 🆕 Cabeçalho do Kanban com botão de Editar */}
      <div className="flex justify-between items-start mb-1">
        <h4 className="font-medium text-xs text-gray-900 dark:text-white line-clamp-2">{task.title}</h4>
        <div className="flex items-center gap-1 shrink-0 ml-1">
          {totalSubtasks > 0 && (
            <button onClick={() => setShowSubtasks(!showSubtasks)} onPointerDown={(e) => e.stopPropagation()} className="p-0.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-gray-500">
              {showSubtasks ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
            </button>
          )}
          <Link 
            href={`/tasks/${task.id}/edit`} 
            onClick={(e) => e.stopPropagation()} 
            onPointerDown={(e) => e.stopPropagation()}
            className="p-0.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded text-gray-400 hover:text-blue-500 transition-colors"
            title="Editar Tarefa Completa"
          >
            <PencilIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 mb-1.5">
        {task.categories?.map((tc) => (
          <span key={tc.category.id} className="px-1.5 py-0.5 rounded text-[9px] text-white font-semibold" style={{ backgroundColor: tc.category.color }}>{tc.category.name}</span>
        ))}
        {task.project && (
          <span className="flex items-center gap-1 text-[9px] bg-indigo-100 text-indigo-700 px-1 py-0.5 rounded font-semibold">
            <FolderIcon className="w-2.5 h-2.5" /> {task.project.name}
          </span>
        )}
        <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${task.priority === 'high' ? 'bg-red-100 text-red-700' : task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>
          {task.priority === 'high' ? '🔴 Alta' : task.priority === 'medium' ? '🟡 Média' : '🟢 Baixa'}
        </span>
      </div>

      <div className="mb-1">
        {task.due_date ? (
          <button onClick={(e) => { e.stopPropagation(); onEditTaskDate(task.id); }} className={`flex items-center gap-1 text-[10px] hover:underline hover:text-blue-600 transition-colors ${showOverdueBadge ? 'text-red-600 font-semibold' : 'text-gray-500'}`} title="Alterar data da tarefa">
            <CalendarIcon className="w-3 h-3" /> {formatApiDateTime(task.due_date)}
          </button>
        ) : (
          <button onClick={(e) => { e.stopPropagation(); onEditTaskDate(task.id); }} className="text-[10px] text-gray-400 hover:text-blue-500 flex items-center gap-1 transition-colors" title="Definir data">
            <PlusCircleIcon className="w-3 h-3" /> Sem data
          </button>
        )}
      </div>

      {totalSubtasks > 0 && !showSubtasks && (
        <div className="w-full mt-1.5">
          <div className="flex items-center justify-between text-[9px] text-gray-500 mb-0.5"><span>Progresso</span><span>{progress}%</span></div>
          <div className="h-1 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden"><div className={`h-full ${task.status === 'done' ? 'bg-green-500' : 'bg-blue-500'}`} style={{ width: `${progress}%` }} /></div>
        </div>
      )}

      {showSubtasks && task.subtasks && (
        <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700 space-y-1.5" onPointerDown={(e) => e.stopPropagation()}>
          <div className="text-[9px] font-semibold text-gray-500 mb-1 uppercase tracking-wider">Subtarefas ({completedCount}/{totalSubtasks})</div>
          {task.subtasks.map(sub => {
            const subOverdue = isOverdue(sub.due_date) && !sub.completed;
            return (
              <div key={sub.id} className="flex flex-col gap-0.5 group">
                <div className="flex items-start gap-1.5">
                  <input type="checkbox" checked={sub.completed} onChange={(e) => { e.stopPropagation(); onToggleSubtask(task.id, sub.id, !sub.completed); }} className="w-3 h-3 mt-0.5 rounded border-gray-300 text-blue-600 cursor-pointer shrink-0" />
                  <span className={`text-[10px] leading-tight ${sub.completed ? 'line-through text-gray-400' : 'text-gray-700 dark:text-gray-300'}`}>{sub.title}</span>
                </div>
                
                <div className="ml-4.5 flex items-center">
                  {sub.due_date ? (
                    <button onClick={(e) => { e.stopPropagation(); onEditSubtaskDate(task.id, sub.id, sub.title, apiDateToLocalInput(sub.due_date!)); }} className={`text-[9px] flex items-center gap-1 hover:underline ${subOverdue ? 'text-red-500 font-semibold' : 'text-blue-500'}`}>
                      <CalendarIcon className="w-2.5 h-2.5" /> {formatApiDateTime(sub.due_date)}
                    </button>
                  ) : (
                    <button onClick={(e) => { e.stopPropagation(); onEditSubtaskDate(task.id, sub.id, sub.title, ''); }} className="text-[9px] text-gray-400 hover:text-blue-500 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <PlusCircleIcon className="w-2.5 h-2.5" /> Data
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function KanbanColumn({ id, title, tasks, color, onToggleSubtask, onEditSubtaskDate, onEditTaskDate }: { id: string, title: string, tasks: Task[], color: string, onToggleSubtask: any, onEditSubtaskDate: any, onEditTaskDate: any }) {
  const { setNodeRef } = useDroppable({ id, data: { type: 'Column', id } });
  return (
    <div className="flex flex-col bg-gray-50 dark:bg-gray-900/50 rounded-lg p-2 border border-gray-200 dark:border-gray-800 h-[calc(100vh-200px)]">
      <div className="flex items-center justify-between mb-2 px-1">
        <h3 className="font-semibold text-xs text-gray-700 dark:text-gray-300 flex items-center gap-1.5"><span className={`w-2 h-2 rounded-full ${color}`} /> {title}</h3>
        <span className="bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 text-[10px] font-bold px-1.5 py-0.5 rounded-full">{tasks.length}</span>
      </div>
      <div ref={setNodeRef} className="flex-1 overflow-y-auto space-y-2 min-h-[100px]">
        <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          {tasks.map((task) => <KanbanCard key={task.id} task={task} onToggleSubtask={onToggleSubtask} onEditSubtaskDate={onEditSubtaskDate} onEditTaskDate={onEditTaskDate} />)}
        </SortableContext>
      </div>
    </div>
  );
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================
function TasksContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [viewMode, setViewMode] = useState<'list' | 'kanban' | 'table'>('list');
  const [activeTask, setActiveTask] = useState<Task | null>(null);

  const [expandedTasks, setExpandedTasks] = useState<Set<string>>(new Set());
  const [activeQuickFilter, setActiveQuickFilter] = useState<QuickFilter>((searchParams.get('quick') as QuickFilter) || null);
  const [activeTab, setActiveTab] = useState<Tab>((searchParams.get('status') as Tab) || 'pending');
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '', priority: searchParams.get('priority') || '',
    categoryId: searchParams.get('categoryId') || '', due_date_from: searchParams.get('due_date_from') || '',
    due_date_to: searchParams.get('due_date_to') || '', overdue: searchParams.get('overdue') === 'true',
  });
  const [page, setPage] = useState(1);
  const limit = 50;

  const [editingField, setEditingField] = useState<{ taskId: string; field: 'priority' | 'category' | 'due_date'; } | null>(null);
  const [editingSubtaskDate, setEditingSubtaskDate] = useState<{ taskId: string; subtaskId: string; title: string; currentValue: string; } | null>(null);

  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printFilter, setPrintFilter] = useState<'all' | 'completed' | 'pending'>('all');

  const quickFilterRange = useMemo(() => getQuickFilterRange(activeQuickFilter), [activeQuickFilter]);
  const hasRange = !!(quickFilterRange.from || quickFilterRange.to);

  const effectiveFilters = useMemo(() => ({ ...filters, due_date_from: quickFilterRange.from || filters.due_date_from, due_date_to: quickFilterRange.to || filters.due_date_to }), [filters, quickFilterRange]);

  // QUERIES
  const { data: categories = [] } = useQuery({ queryKey: ['categories'], queryFn: async () => (await apiClient.get('/categories')).success ? (await apiClient.get('/categories')).data : [] });
  
  const { data: stats = { allPending: 0, allInProgress: 0, allDone: 0, allTotal: 0, categories: {} } } = useQuery({
    queryKey: ['categories', 'stats'],
    queryFn: async () => {
      const res = await apiClient.get('/categories/stats');
      return res.success ? res.data : { allPending: 0, allInProgress: 0, allDone: 0, allTotal: 0, categories: {} };
    },
    staleTime: 0,
  });

  // Kanban
  const { data: kanbanData, isLoading: isKanbanLoading } = useQuery({
    queryKey: ['tasks', 'kanban', effectiveFilters, activeQuickFilter],
    queryFn: async () => {
      const params = new URLSearchParams({ limit: '1000', include_assigned: 'true', ...(effectiveFilters.search && { search: effectiveFilters.search }), ...(effectiveFilters.priority && { priority: effectiveFilters.priority }), ...(effectiveFilters.categoryId && { categoryId: effectiveFilters.categoryId }), ...(effectiveFilters.due_date_from && { due_date_from: effectiveFilters.due_date_from }), ...(effectiveFilters.due_date_to && { due_date_to: effectiveFilters.due_date_to }) });
      const res = await apiClient.get(`/tasks?${params.toString()}`);
      let allTasks = res.data.tasks;
      if (activeQuickFilter === 'overdue') allTasks = allTasks.filter((task: Task) => isTaskInOverdueFilter(task));
      return { tasks: allTasks as Task[], total: allTasks.length };
    },
    enabled: viewMode === 'kanban',
  });

  // Lista e Tabela
  const { data: tasksData, isLoading: isListLoading } = useQuery({
    queryKey: ['tasks', { page, activeTab, effectiveFilters, activeQuickFilter }],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: String(limit), include_assigned: 'true', ...(activeTab !== 'all' && { status: activeTab }), ...(effectiveFilters.search && { search: effectiveFilters.search }), ...(effectiveFilters.priority && { priority: effectiveFilters.priority }), ...(effectiveFilters.categoryId && { categoryId: effectiveFilters.categoryId }), ...(effectiveFilters.due_date_from && { due_date_from: effectiveFilters.due_date_from }), ...(effectiveFilters.due_date_to && { due_date_to: effectiveFilters.due_date_to }) });
      const res = await apiClient.get(`/tasks?${params.toString()}`);
      let allTasks = res.data.tasks;
      if (activeQuickFilter === 'overdue') allTasks = allTasks.filter((task: Task) => isTaskInOverdueFilter(task));
      return { tasks: allTasks.map((t: Task) => ({ ...t, subtasks: t.subtasks ? sortSubtasks(t.subtasks) : [] })), total: res.data.total };
    },
    enabled: viewMode === 'list' || viewMode === 'table',
  });

  const tasks = tasksData?.tasks || [];
  const total = tasksData?.total || 0;

  // MUTATIONS
  const deleteTaskMutation = useMutation({ mutationFn: async (id: string) => { const r = await apiClient.delete(`/tasks/${id}`); if(!r.success) throw new Error(r.message); return r; }, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['tasks'] }); queryClient.invalidateQueries({ queryKey: ['categories', 'stats'] }); queryClient.invalidateQueries({ queryKey: ['projects'] }); toast.success('Tarefa excluída!'); }, onError: (e: any) => toast.error(e.message) });
  const clearCompletedMutation = useMutation({ mutationFn: async () => { const r = await apiClient.delete('/tasks/clear-completed'); if(!r.success) throw new Error(r.message); return r; }, onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['tasks'] }); queryClient.invalidateQueries({ queryKey: ['categories', 'stats'] }); queryClient.invalidateQueries({ queryKey: ['projects'] }); toast.success('Tarefas concluídas removidas!'); }, onError: (e: any) => toast.error(e.message) });
  const updateTaskMutation = useMutation({ 
    mutationFn: async ({ id, data }: { id: string, data: any }) => { 
      const res = await apiClient.patch(`/tasks/${id}`, data); 
      if (!res.success) throw new Error(res.message || 'Erro ao atualizar tarefa');
      return res;
    }, 
    onSuccess: () => { 
      queryClient.invalidateQueries({ queryKey: ['tasks'] }); 
      queryClient.invalidateQueries({ queryKey: ['categories', 'stats'] }); 
      queryClient.invalidateQueries({ queryKey: ['calendarTasks'] }); 
      queryClient.invalidateQueries({ queryKey: ['dashboardStats'] }); 
      queryClient.invalidateQueries({ queryKey: ['projects'] }); 
    },
    onError: (error: any) => toast.error(error.message || 'Erro ao atualizar tarefa')
  });
  const toggleSubtaskMutation = useMutation({ mutationFn: async ({ taskId, subtaskId, completed }: { taskId: string, subtaskId: string, completed: boolean }) => { const r = await apiClient.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, { completed }); if(!r.success) throw new Error(r.message); return r; }, onSettled: () => { queryClient.invalidateQueries({ queryKey: ['tasks'] }); queryClient.invalidateQueries({ queryKey: ['categories', 'stats'] }); queryClient.invalidateQueries({ queryKey: ['calendarTasks'] }); queryClient.invalidateQueries({ queryKey: ['dashboardStats'] }); queryClient.invalidateQueries({ queryKey: ['projects'] }); }, onError: (e: any) => toast.error(e.message) });

  // HANDLERS
  const handleDelete = (id: string) => { if (confirm('Excluir esta tarefa?')) deleteTaskMutation.mutate(id); };
  
  const activeStats = filters.categoryId
    ? (stats.categories[filters.categoryId] || { pending: 0, in_progress: 0, done: 0, total: 0 })
    : { pending: stats.allPending, in_progress: stats.allInProgress, done: stats.allDone, total: stats.allTotal };

  const handleClearCompleted = () => { if (activeStats.done === 0) { toast.error('Não há tarefas concluídas para limpar'); return; } if (!confirm(`Excluir ${activeStats.done} tarefa(s) concluída(s)?`)) return; clearCompletedMutation.mutate(); };
  const handleToggleDone = (task: Task) => updateTaskMutation.mutate({ id: task.id, data: { status: task.status === 'done' ? 'pending' : 'done' } });

  const handleKanbanToggleSubtask = (taskId: string, subtaskId: string, completed: boolean) => { toggleSubtaskMutation.mutate({ taskId, subtaskId, completed }); };
  const handleQuickFilter = (quick: QuickFilter) => { const n = activeQuickFilter === quick ? null : quick; setActiveQuickFilter(n); setPage(1); };
  const handleFilterChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { const v = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value; setFilters(p => ({ ...p, [e.target.name]: v })); setPage(1); };
  const handleTabChange = (tab: Tab) => { setActiveTab(tab); setPage(1); };

  const handleEditSubtaskDate = (taskId: string, subtaskId: string, title: string, currentValue: string) => {
    setEditingSubtaskDate({ taskId, subtaskId, title, currentValue });
  };

  const handleEditTaskDate = (taskId: string) => {
    setEditingField({ taskId, field: 'due_date' });
  };

  const handleToggleCategory = (task: Task, categoryId: string) => { 
    if (task.project_id) {
      toast.error('A categoria desta tarefa é gerenciada pelo projeto.');
      return;
    }
    const currentIds = task.categories?.map((tc) => tc.category.id) || []; 
    const newIds = currentIds.includes(categoryId) ? currentIds.filter((id) => id !== categoryId) : [...currentIds, categoryId]; 
    updateTaskMutation.mutate({ id: task.id, data: { categoryIds: newIds } }); 
  };

  const handleChangePriority = (taskId: string, priority: 'low' | 'medium' | 'high') => { setEditingField(null); updateTaskMutation.mutate({ id: taskId, data: { priority } }); };
  const handleChangeDueDate = (taskId: string, dateStr: string) => { const iso = dateStr ? localInputToApiDate(dateStr) : null; setEditingField(null); updateTaskMutation.mutate({ id: taskId, data: { due_date: iso } }); };
  const saveSubtaskDate = (value: string) => { if (!editingSubtaskDate) return; const { taskId, subtaskId } = editingSubtaskDate; const iso = value ? localInputToApiDate(value) : null; setEditingSubtaskDate(null); apiClient.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, { due_date: iso }).then(() => { queryClient.invalidateQueries({ queryKey: ['tasks'] }); queryClient.invalidateQueries({ queryKey: ['projects'] }); }); };
  const removeSubtaskDate = () => { if (!editingSubtaskDate) return; const { taskId, subtaskId } = editingSubtaskDate; setEditingSubtaskDate(null); apiClient.patch(`/tasks/${taskId}/subtasks/${subtaskId}`, { due_date: null }).then(() => { queryClient.invalidateQueries({ queryKey: ['tasks'] }); queryClient.invalidateQueries({ queryKey: ['projects'] }); }); };
  const toggleExpand = (taskId: string) => { setExpandedTasks(p => { const n = new Set(p); n.has(taskId) ? n.delete(taskId) : n.add(taskId); return n; }); };

  const executePrint = () => { setShowPrintModal(false); setTimeout(() => { window.print(); }, 300); };

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const handleDragStart = (event: DragStartEvent) => { setActiveTask(event.active.data.current?.task || null); };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveTask(null);
    if (!over) return;

    const taskId = active.id as string;
    const task = active.data.current?.task as Task;
    if (!task) return;

    if (viewMode === 'kanban') {
      let newStatus = task.status;
      if (over.data.current?.type === 'Column') newStatus = over.id as any;
      else if (over.data.current?.task) newStatus = (over.data.current.task as Task).status;

      if (task.status !== newStatus) {
        queryClient.setQueryData(['tasks', 'kanban', effectiveFilters, activeQuickFilter], (old: any) => {
          if (!old) return old;
          return { ...old, tasks: old.tasks.map((t: Task) => t.id === taskId ? { ...t, status: newStatus } : t) };
        });
        updateTaskMutation.mutate({ id: taskId, data: { status: newStatus } });
        toast.success(`Movida para ${newStatus === 'pending' ? 'A Fazer' : newStatus === 'in_progress' ? 'Em Progresso' : 'Concluído'}!`);
      }
    }
  };

  const kanbanTasks = kanbanData?.tasks || [];
  const columns = [
    { id: 'pending', title: 'A Fazer', color: 'bg-amber-400', tasks: kanbanTasks.filter(t => t.status === 'pending') },
    { id: 'in_progress', title: 'Em Progresso', color: 'bg-blue-500', tasks: kanbanTasks.filter(t => t.status === 'in_progress') },
    { id: 'done', title: 'Concluído', color: 'bg-green-500', tasks: kanbanTasks.filter(t => t.status === 'done') },
  ];

  const totalPages = Math.ceil(total / limit);
  
  const tabs = [
    { id: 'pending', label: 'Pendentes', count: activeStats.pending, icon: ClockIcon, color: 'text-amber-600' },
    { id: 'in_progress', label: 'Em Progresso', count: activeStats.in_progress, icon: ArrowRightIcon, color: 'text-blue-600' },
    { id: 'done', label: 'Concluídas', count: activeStats.done, icon: CheckCircleIcon, color: 'text-green-600' },
    { id: 'all', label: 'Todas', count: activeStats.total, icon: ListBulletIcon, color: 'text-blue-600' },
  ];

  const quickFilters = [
    { id: 'today', label: 'Hoje', icon: SunIcon, color: 'text-amber-600', activeColor: 'bg-amber-500' },
    { id: 'week', label: 'Esta semana', icon: CalendarDaysIcon, color: 'text-blue-600', activeColor: 'bg-blue-600' },
    { id: 'overdue', label: 'Atrasadas', icon: ExclamationTriangleIcon, color: 'text-red-600', activeColor: 'bg-red-600' },
  ];

  return (
    <div className="flex flex-col h-full space-y-4">
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-3 print:hidden">
        <div className="flex items-center gap-4 flex-wrap">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Minhas Tarefas</h1>
          <div className="flex items-center gap-1.5 flex-wrap border-l border-gray-300 dark:border-gray-600 pl-4">
            {quickFilters.map((qf) => {
              const Icon = qf.icon;
              const isActive = activeQuickFilter === qf.id;
              return (
                <button key={qf.id} onClick={() => handleQuickFilter(qf.id as QuickFilter)} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full font-medium text-[11px] transition-all ${isActive ? `${qf.activeColor} text-white shadow-sm` : 'bg-gray-100 dark:bg-gray-800 text-gray-600 hover:bg-gray-200 dark:hover:bg-gray-700'}`}>
                  <Icon className={`w-3 h-3 ${isActive ? 'text-white' : qf.color}`} />
                  <span>{qf.label}</span>
                </button>
              );
            })}
            {activeQuickFilter && (
              <button onClick={() => handleQuickFilter(null)} className="flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-medium bg-gray-200 text-gray-600 hover:bg-gray-300 transition-all">
                <XMarkIcon className="w-3 h-3" /> Limpar
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex bg-gray-100 dark:bg-gray-700 rounded-md p-0.5">
            <button onClick={() => setViewMode('list')} className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition ${viewMode === 'list' ? 'bg-white dark:bg-gray-800 text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'}`}><ListBulletIcon className="w-3.5 h-3.5" /> Lista</button>
            <button onClick={() => setViewMode('kanban')} className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition ${viewMode === 'kanban' ? 'bg-white dark:bg-gray-800 text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'}`}><ViewColumnsIcon className="w-3.5 h-3.5" /> Kanban</button>
            <button onClick={() => setViewMode('table')} className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition ${viewMode === 'table' ? 'bg-white dark:bg-gray-800 text-blue-600 shadow-sm' : 'text-gray-600 hover:text-gray-800'}`}><TableCellsIcon className="w-3.5 h-3.5" /> Tabela</button>
          </div>
          <div className="flex gap-2">
            {viewMode === 'table' && (
              <button onClick={() => setShowPrintModal(true)} className="px-3 py-1.5 bg-emerald-600 text-white rounded-md text-xs font-medium hover:bg-emerald-700 flex items-center gap-1.5 transition-colors">
                <PrinterIcon className="w-4 h-4" /> Imprimir
              </button>
            )}
            <Link href="/tasks/create" className="px-3 py-1.5 bg-blue-600 text-white rounded-md text-xs font-medium hover:bg-blue-700 flex items-center gap-1.5"><PlusIcon className="w-4 h-4" /> Nova Tarefa</Link>
          </div>
        </div>
      </div>

      {viewMode === 'kanban' ? (
        <div className="flex-1 overflow-hidden">
          {isKanbanLoading ? <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div> : (
            <DndContext sensors={sensors} collisionDetection={closestCorners} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 h-full">
                {columns.map((col) => <KanbanColumn key={col.id} id={col.id} title={col.title} color={col.color} tasks={col.tasks} onToggleSubtask={handleKanbanToggleSubtask} onEditSubtaskDate={handleEditSubtaskDate} onEditTaskDate={handleEditTaskDate} />)}
              </div>
              <DragOverlay>{activeTask ? <KanbanCard task={activeTask} onToggleSubtask={() => {}} onEditSubtaskDate={() => {}} onEditTaskDate={() => {}} /> : null}</DragOverlay>
            </DndContext>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          <div className="print:hidden">
            <div className="border-b border-gray-200 dark:border-gray-700 mb-3">
              <div className="flex gap-1 overflow-x-auto">
                {tabs.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button key={tab.id} onClick={() => handleTabChange(tab.id as Tab)} className={`flex items-center gap-1.5 px-3 py-2 border-b-2 font-medium text-xs transition-colors whitespace-nowrap ${isActive ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400' : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700'}`}>
                      <Icon className={`w-4 h-4 ${isActive ? tab.color : ''}`} />
                      <span>{tab.label}</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${isActive ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}`}>{tab.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {activeTab === 'done' && activeStats.done > 0 && (
              <div className="mb-2 flex justify-end">
                <button onClick={handleClearCompleted} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 text-red-600 rounded-md text-xs font-medium hover:bg-red-100"><TrashIcon className="w-3.5 h-3.5" /> Limpar concluídas</button>
              </div>
            )}

            <div className="bg-white dark:bg-gray-800 p-2.5 rounded-md shadow-sm border border-gray-200 dark:border-gray-700 mb-4 grid grid-cols-1 md:grid-cols-5 gap-2 items-center">
              <input type="text" name="search" placeholder="Buscar..." value={filters.search} onChange={handleFilterChange} className="border px-2 py-1.5 text-xs rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-1 focus:ring-blue-500" />
              <select name="categoryId" value={filters.categoryId} onChange={handleFilterChange} className="border px-2 py-1.5 text-xs rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">Todas as Áreas</option>
                {categories.map((cat: Category) => (<option key={cat.id} value={cat.id}>{cat.name}</option>))}
              </select>
              <select name="priority" value={filters.priority} onChange={handleFilterChange} className="border px-2 py-1.5 text-xs rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-1 focus:ring-blue-500">
                <option value="">Prioridade</option>
                <option value="low">Baixa</option>
                <option value="medium">Média</option>
                <option value="high">Alta</option>
              </select>
              <input type="date" name="due_date_from" value={filters.due_date_from} onChange={handleFilterChange} className="border px-2 py-1.5 text-xs rounded dark:bg-gray-700 dark:border-gray-600 dark:text-white outline-none focus:ring-1 focus:ring-blue-500" />
              <div className="flex items-center gap-1.5 justify-end">
                <label htmlFor="overdue" className="text-[11px] font-medium text-gray-600 dark:text-gray-400 cursor-pointer">Atrasadas</label>
                <input type="checkbox" id="overdue" name="overdue" checked={filters.overdue} onChange={handleFilterChange} className="w-3.5 h-3.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer" />
              </div>
            </div>
          </div>

          {isListLoading && !tasksData ? (
            <div className="flex justify-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>
          ) : tasks.length === 0 ? (
            <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-lg shadow print:hidden">
              <ListBulletIcon className="w-10 h-10 mx-auto text-gray-300 mb-2" />
              <p className="text-sm text-gray-500">Nenhuma tarefa encontrada.</p>
              <Link href="/tasks/create" className="inline-flex items-center gap-1.5 mt-3 px-3 py-1.5 bg-blue-600 text-white rounded-md text-xs font-medium hover:bg-blue-700"><PlusIcon className="w-4 h-4" /> Criar Tarefa</Link>
            </div>
          ) : viewMode === 'table' ? (
            <div className="print:w-full print:m-0 print:p-0 print:border-none print:shadow-none bg-white dark:bg-gray-800 rounded-md shadow border border-gray-200 dark:border-gray-700 overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 print:border-collapse print:text-black print:w-full">
                <thead className="bg-gray-50 dark:bg-gray-900/50 print:bg-gray-100">
                  <tr>
                    <th scope="col" className="px-3 py-2 text-left text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider w-24 print:w-auto print:border print:border-gray-300">Área</th>
                    <th scope="col" className="px-3 py-2 text-left text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider min-w-[150px] print:w-auto print:border print:border-gray-300">Título</th>
                    <th scope="col" className="px-3 py-2 text-left text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider min-w-[250px] print:w-auto print:border print:border-gray-300">Etapas de Execução</th>
                    <th scope="col" className="px-3 py-2 text-left text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider w-28 print:w-auto print:border print:border-gray-300">Data Limite</th>
                    <th scope="col" className="px-3 py-2 text-left text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider w-32 print:w-auto print:border print:border-gray-300">Status</th>
                    <th scope="col" className="px-3 py-2 text-left text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider min-w-[150px] print:w-auto print:border print:border-gray-300">Obs</th>
                    {/* 🆕 Coluna de Ações */}
                    <th scope="col" className="px-3 py-2 text-center text-[10px] font-bold text-gray-600 dark:text-gray-300 uppercase tracking-wider w-16 print:hidden">Ações</th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700 print:divide-gray-300">
                  {tasks.map((task: Task) => {
                    let displaySubtasks = task.subtasks || [];
                    if (showPrintModal === false && printFilter === 'completed') displaySubtasks = displaySubtasks.filter(sub => sub.completed);
                    else if (showPrintModal === false && printFilter === 'pending') displaySubtasks = displaySubtasks.filter(sub => !sub.completed);

                    return (
                      <tr key={task.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors print:hover:bg-transparent">
                        <td className="px-3 py-2 align-middle print:border print:border-gray-300">
                          <div className="flex flex-wrap gap-1">
                            {task.categories?.map((tc) => (
                              <span key={tc.category.id} className="px-1.5 py-0.5 rounded text-[9px] text-white font-bold print:bg-transparent print:text-black print:p-0 print:text-xs print:font-normal" style={{ backgroundColor: tc.category.color }}>{tc.category.name}</span>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2 align-middle print:border print:border-gray-300">
                          <div className="text-xs font-medium text-gray-900 dark:text-white print:text-xs print:font-normal">{task.title}</div>
                          {task.recurrence_type && <span className="mt-1 inline-flex items-center gap-1 px-1 py-0.5 rounded text-[8px] font-semibold bg-purple-100 text-purple-700 print:bg-transparent print:text-gray-600"><ArrowPathIcon className="w-2.5 h-2.5" /> Recorrente</span>}
                        </td>
                        <td className="px-3 py-2 align-middle text-xs select-none print:border print:border-gray-300 print:text-xs">
                          {displaySubtasks.length > 0 ? (
                            <ul className="space-y-1">
                              {displaySubtasks.map(sub => (
                                <li key={sub.id} className="flex items-start gap-1.5">
                                  <input type="checkbox" checked={sub.completed} onChange={(e) => handleKanbanToggleSubtask(task.id, sub.id, e.target.checked)} className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 mt-0.5 shrink-0 print:hidden cursor-pointer" />
                                  <span className="hidden print:inline-block text-sm leading-none mt-0.5 mr-1">{sub.completed ? '☑' : '☐'}</span>
                                  <span className={`${sub.completed ? 'line-through text-gray-400' : 'text-gray-700 dark:text-gray-300'} print:no-underline print:text-black leading-tight`}>{sub.title}</span>
                                </li>
                              ))}
                            </ul>
                          ) : (<span className="text-gray-400 text-[10px] italic">Sem etapas</span>)}
                        </td>
                        <td className="px-3 py-2 align-middle print:border print:border-gray-300">
                          <div className={`inline-flex items-center gap-1 text-xs ${isOverdue(task.due_date) && task.status !== 'done' ? 'text-red-600 font-semibold' : 'text-gray-500'} print:text-xs print:text-black`}>
                            <CalendarIcon className="w-3.5 h-3.5 shrink-0 print:hidden" />
                            <span>{task.due_date ? formatApiDateTime(task.due_date) : 'Sem data'}</span>
                          </div>
                        </td>
                        <td className="px-3 py-2 align-middle print:border print:border-gray-300">
                          <div className="print:hidden">
                            <select value={task.status} onChange={(e) => updateTaskMutation.mutate({ id: task.id, data: { status: e.target.value } })}
                              className={`text-[10px] font-semibold px-1.5 py-1 rounded border outline-none cursor-pointer w-full transition-colors ${task.status === 'done' ? 'bg-green-50 border-green-200 text-green-700' : task.status === 'in_progress' ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-amber-50 border-amber-200 text-amber-700'}`}>
                              <option value="pending">⏳ Pendente</option>
                              <option value="in_progress">⚡ Andamento</option>
                              <option value="done">✅ Concluída</option>
                            </select>
                          </div>
                          <div className="hidden print:block text-xs font-semibold text-black">
                            {task.status === 'done' ? '✅ Concluída' : task.status === 'in_progress' ? '⚡ Em andamento' : '⏳ Pendente'}
                          </div>
                        </td>
                        <td className="px-3 py-2 align-middle text-[11px] text-gray-500 dark:text-gray-400 print:border print:border-gray-300 print:text-xs print:text-black">
                          <p className="line-clamp-2 print:line-clamp-none">{task.description || '-'}</p>
                        </td>
                        {/* 🆕 Botão de Editar na Tabela */}
                        <td className="px-3 py-2 align-middle text-center print:hidden">
                          <Link href={`/tasks/${task.id}/edit`} className="inline-block p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/30 rounded transition-colors" title="Editar Tarefa">
                            <PencilIcon className="w-4 h-4" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                {tasks.map((task: Task) => {
                  const completedCount = task.subtasks?.filter((s) => s.completed).length || 0;
                  const totalSubtasks = task.subtasks?.length || 0;
                  const progress = totalSubtasks > 0 ? Math.round((completedCount / totalSubtasks) * 100) : 0;
                  const isExpanded = expandedTasks.has(task.id);
                  const isDone = task.status === 'done';
                  const isInProgress = task.status === 'in_progress';
                  const taskIsOverdue = isOverdue(task.due_date) && !isDone;
                  const visibleSubtasks = hasRange && task.subtasks ? filterSubtasksByRange(task.subtasks, quickFilterRange) : task.subtasks || [];
                  const hiddenCount = hasRange && task.subtasks ? task.subtasks.length - visibleSubtasks.length : 0;

                  return (
                    <div key={task.id} className={`rounded-md shadow-sm border overflow-hidden transition-all ${isDone ? 'bg-gray-50 border-gray-200 opacity-70' : taskIsOverdue ? 'bg-red-50/30 border-red-200' : isInProgress ? 'bg-blue-50/30 border-blue-200' : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700'}`}>
                      <div className="p-2.5">
                        <div className="flex justify-between items-start">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <button onClick={(e) => { e.stopPropagation(); handleToggleDone(task); }} className={`flex-shrink-0 w-4 h-4 rounded-full border flex items-center justify-center transition-all ${isDone ? 'bg-green-500 border-green-500 text-white' : 'border-gray-300 hover:border-green-500'}`}>
                                {isDone && <CheckIcon className="w-2.5 h-2.5" />}
                              </button>

                              {totalSubtasks > 0 && (
                                <button onClick={() => toggleExpand(task.id)} className="p-0.5 hover:bg-gray-100 rounded text-gray-400">
                                  {isExpanded ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
                                </button>
                              )}
                              
                              <h3 className={`text-xs font-semibold truncate ${isDone ? 'line-through text-gray-400' : taskIsOverdue ? 'text-red-700' : 'text-gray-900 dark:text-white'}`}>{task.title}</h3>
                              
                              {taskIsOverdue && <span className="text-[9px] font-bold text-red-600 bg-red-100 px-1 rounded">ATRASADA</span>}
                              {task.recurrence_type && <ArrowPathIcon className="w-3 h-3 text-purple-400 shrink-0" title="Recorrente" />}
                            </div>

                            {task.description && <p className={`mt-1 text-[11px] truncate ml-6 ${isDone ? 'text-gray-400' : 'text-gray-500'}`}>{task.description}</p>}

                            <div className="flex flex-wrap items-center gap-1.5 mt-1.5 ml-6">
                              {task.project && (
                                <span className="flex items-center gap-1 bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400 px-1.5 py-0.5 rounded text-[9px] font-semibold">
                                  <FolderIcon className="w-3 h-3" /> {task.project.name}
                                </span>
                              )}
                              {task.categories?.map((tc) => <span key={tc.category.id} className={`px-1.5 py-0.5 rounded text-[9px] text-white font-medium ${isDone ? 'opacity-60' : ''}`} style={{ backgroundColor: tc.category.color }}>{tc.category.name}</span>)}
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-semibold ${task.priority === 'high' ? 'bg-red-100 text-red-700' : task.priority === 'medium' ? 'bg-yellow-100 text-yellow-700' : 'bg-green-100 text-green-700'}`}>{task.priority === 'high' ? 'Alta' : task.priority === 'medium' ? 'Média' : 'Baixa'}</span>
                              
                              {task.due_date && (
                                <button onClick={() => handleEditTaskDate(task.id)} className={`inline-flex items-center gap-1 text-[10px] hover:underline ${taskIsOverdue ? 'text-red-600 font-semibold' : 'text-gray-500'}`}>
                                  <CalendarIcon className="w-3 h-3" /> {formatApiDateTime(task.due_date)}
                                </button>
                              )}
                            </div>
                            
                            {totalSubtasks > 0 && !isExpanded && (
                              <div className="mt-1.5 ml-6 flex items-center gap-2 max-w-[200px]">
                                <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden"><div className={`h-full ${isDone ? 'bg-green-500' : 'bg-blue-500'}`} style={{ width: `${progress}%` }} /></div>
                                <span className="text-[9px] text-gray-400 font-medium">{completedCount}/{totalSubtasks}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex gap-1 ml-2 shrink-0">
                            <Link href={`/tasks/${task.id}/edit`} className="p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors" title="Editar"><PencilIcon className="w-3.5 h-3.5" /></Link>
                            <button onClick={() => handleDelete(task.id)} className="p-1 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors" title="Excluir"><TrashIcon className="w-3.5 h-3.5" /></button>
                          </div>
                        </div>
                      </div>

                      {isExpanded && task.subtasks && task.subtasks.length > 0 && (
                        <div className="border-t border-gray-100 dark:border-gray-700/50 px-3 py-2 bg-gray-50/50 dark:bg-gray-800/30 ml-6">
                          <ul className="space-y-1.5">
                            {visibleSubtasks.map((subtask) => {
                              const subOverdue = isOverdue(subtask.due_date) && !subtask.completed;
                              return (
                                <li key={subtask.id} className="flex flex-col gap-0.5 group">
                                  <div className="flex items-start gap-2">
                                    <input type="checkbox" checked={subtask.completed} onChange={() => handleKanbanToggleSubtask(task.id, subtask.id, !subtask.completed)} className="w-3.5 h-3.5 rounded mt-0.5 cursor-pointer border-gray-300 text-blue-600 shrink-0" />
                                    <span className={`text-[11px] leading-tight ${subtask.completed ? 'line-through text-gray-400' : 'text-gray-700 dark:text-gray-300'}`}>{subtask.title}</span>
                                  </div>
                                  
                                  <div className="ml-5.5 flex items-center">
                                    {subtask.due_date ? (
                                      <button onClick={() => handleEditSubtaskDate(task.id, subtask.id, subtask.title, apiDateToLocalInput(subtask.due_date!))} className={`inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded hover:bg-blue-50 transition-colors ${subOverdue ? 'text-red-600 bg-red-50 font-semibold' : 'text-blue-600 bg-blue-50'}`}>
                                        <CalendarIcon className="w-3 h-3" /> {subOverdue ? 'Atrasada: ' : 'Vence: '} {formatApiDateTime(subtask.due_date)}
                                      </button>
                                    ) : (
                                      <button onClick={() => handleEditSubtaskDate(task.id, subtask.id, subtask.title, '')} className="inline-flex items-center gap-1 text-[10px] text-gray-400 hover:text-blue-600 opacity-0 group-hover:opacity-100 transition-all">
                                        <PlusCircleIcon className="w-3 h-3" /> Adicionar data
                                      </button>
                                    )}
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {totalPages > 1 && (
                <div className="flex justify-center gap-2 mt-4 print:hidden">
                  <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="px-2 py-1 text-xs border rounded disabled:opacity-50 bg-white">Anterior</button>
                  <span className="px-2 py-1 text-xs bg-gray-50 rounded border">Pág. {page} de {totalPages}</span>
                  <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="px-2 py-1 text-xs border rounded disabled:opacity-50 bg-white">Próxima</button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* MODAL DE IMPRESSÃO */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 print:hidden">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 bg-gray-50">
              <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2"><PrinterIcon className="w-4 h-4 text-emerald-500" /> Exportar PDF</h3>
              <button onClick={() => setShowPrintModal(false)} className="text-gray-400 hover:text-gray-600"><XMarkIcon className="w-4 h-4" /></button>
            </div>
            <div className="p-4 space-y-3">
              <p className="text-xs text-gray-600">O que incluir nas <strong>Etapas</strong>?</p>
              <div className="space-y-2">
                <label className={`flex items-center gap-2 p-2 rounded border cursor-pointer ${printFilter === 'all' ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
                  <input type="radio" checked={printFilter === 'all'} onChange={() => setPrintFilter('all')} className="w-3.5 h-3.5 text-blue-600" />
                  <span className="text-xs font-medium text-gray-900">Todas as etapas</span>
                </label>
                <label className={`flex items-center gap-2 p-2 rounded border cursor-pointer ${printFilter === 'completed' ? 'border-green-500 bg-green-50' : 'border-gray-200'}`}>
                  <input type="radio" checked={printFilter === 'completed'} onChange={() => setPrintFilter('completed')} className="w-3.5 h-3.5 text-green-600" />
                  <span className="text-xs font-medium text-gray-900">Apenas Concluídas</span>
                </label>
                <label className={`flex items-center gap-2 p-2 rounded border cursor-pointer ${printFilter === 'pending' ? 'border-amber-500 bg-amber-50' : 'border-gray-200'}`}>
                  <input type="radio" checked={printFilter === 'pending'} onChange={() => setPrintFilter('pending')} className="w-3.5 h-3.5 text-amber-600" />
                  <span className="text-xs font-medium text-gray-900">Apenas Pendentes</span>
                </label>
              </div>
            </div>
            <div className="p-3 border-t border-gray-200 flex gap-2">
              <button onClick={() => setShowPrintModal(false)} className="flex-1 py-1.5 bg-gray-100 text-gray-700 rounded text-xs font-medium">Cancelar</button>
              <button onClick={executePrint} className="flex-1 py-1.5 bg-emerald-600 text-white rounded text-xs font-medium hover:bg-emerald-700 flex items-center justify-center gap-1"><PrinterIcon className="w-3.5 h-3.5" /> Gerar</button>
            </div>
          </div>
        </div>
      )}

      {/* Modais de Edição */}
      <div className="print:hidden">
        {editingField && (() => {
          const task = tasks.find((t: Task) => t.id === editingField.taskId) || kanbanData?.tasks.find((t: Task) => t.id === editingField.taskId);
          if (!task) return null;

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setEditingField(null)}>
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-4 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
                {editingField.field === 'priority' && (
                  <>
                    <h3 className="text-sm font-semibold mb-3">Alterar prioridade</h3>
                    <div className="space-y-1.5">
                      {(['low', 'medium', 'high'] as const).map((p) => (
                        <button key={p} onClick={() => handleChangePriority(task.id, p)} className={`w-full flex items-center gap-2 px-3 py-2 rounded text-xs ${task.priority === p ? 'bg-blue-50 ring-1 ring-blue-500' : 'hover:bg-gray-50'}`}>
                          <span className="text-lg">{p === 'high' ? '🔴' : p === 'medium' ? '🟡' : '🟢'}</span>
                          <span className="font-medium">{p === 'high' ? 'Alta' : p === 'medium' ? 'Média' : 'Baixa'}</span>
                          {task.priority === p && <CheckIcon className="w-4 h-4 text-blue-600 ml-auto" />}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {editingField.field === 'category' && (
                  <>
                    <h3 className="text-sm font-semibold mb-3">Áreas</h3>
                    {task.project_id ? (
                      <div className="p-3 bg-blue-50 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300 text-xs rounded border border-blue-200 dark:border-blue-800 mb-3">
                        A categoria desta tarefa é gerenciada pelo projeto. Para alterá-la, vá até o projeto e mude a Área de Atuação.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-60 overflow-y-auto">
                        {categories.map((cat: Category) => {
                          const isSelected = task.categories?.some((tc: TaskCategory) => tc.category.id === cat.id) || false;
                          return (
                            <button key={cat.id} onClick={() => handleToggleCategory(task, cat.id)} className={`w-full flex items-center gap-2 px-3 py-2 rounded text-xs ${isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'}`}>
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cat.color }} />
                              <span className="font-medium">{cat.name}</span>
                              {isSelected && <CheckIcon className="w-4 h-4 text-blue-600 ml-auto" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <button onClick={() => setEditingField(null)} className="w-full mt-3 px-3 py-1.5 bg-blue-600 text-white rounded text-xs hover:bg-blue-700">Concluir</button>
                  </>
                )}

                {editingField.field === 'due_date' && (
                  <>
                    <h3 className="text-sm font-semibold mb-3">Data de vencimento</h3>
                    <input type="datetime-local" defaultValue={task.due_date ? apiDateToLocalInput(task.due_date) : ''} id="date-editor" className="w-full border px-2 py-1.5 rounded text-xs" min={task.start_date ? apiDateToLocalInput(task.start_date) : undefined} autoFocus />
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => { const input = document.getElementById('date-editor') as HTMLInputElement; handleChangeDueDate(task.id, input.value); }} className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded text-xs">Salvar</button>
                      <button onClick={() => handleChangeDueDate(task.id, '')} className="px-3 py-1.5 bg-gray-100 text-gray-700 rounded text-xs">Remover</button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })()}

        {editingSubtaskDate && (() => {
          const parentTask = tasks.find((t: Task) => t.id === editingSubtaskDate.taskId) || kanbanData?.tasks.find((t: Task) => t.id === editingSubtaskDate.taskId);
          if (!parentTask) return null;
          const minDate = parentTask?.start_date ? apiDateToLocalInput(parentTask.start_date) : undefined;
          const maxDate = parentTask?.due_date ? apiDateToLocalInput(parentTask.due_date) : undefined;

          return (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setEditingSubtaskDate(null)}>
              <div className="bg-white dark:bg-gray-800 rounded-lg shadow-xl p-4 max-w-sm w-full mx-4" onClick={(e) => e.stopPropagation()}>
                <h3 className="text-sm font-semibold mb-1">Data da subtarefa</h3>
                <p className="text-[11px] text-gray-500 mb-3 truncate">{editingSubtaskDate.title}</p>
                <input type="datetime-local" defaultValue={editingSubtaskDate.currentValue} id="subtask-date-editor" className="w-full border px-2 py-1.5 rounded text-xs" autoFocus min={minDate} max={maxDate} />
                {(minDate || maxDate) && <p className="text-[10px] text-gray-400 mt-1">Entre {minDate ? formatApiDateTime(parentTask?.start_date!) : 'início'} e {maxDate ? formatApiDateTime(parentTask?.due_date!) : 'fim'}.</p>}
                <div className="flex gap-2 mt-3">
                  <button onClick={() => { const input = document.getElementById('subtask-date-editor') as HTMLInputElement; saveSubtaskDate(input.value); }} className="flex-1 px-3 py-1.5 bg-blue-600 text-white rounded text-xs flex items-center justify-center gap-1"><CheckIcon className="w-3.5 h-3.5" /> Salvar</button>
                  {editingSubtaskDate.currentValue && <button onClick={removeSubtaskDate} className="px-3 py-1.5 bg-red-100 text-red-700 rounded text-xs"><TrashIcon className="w-3.5 h-3.5" /></button>}
                  <button onClick={() => setEditingSubtaskDate(null)} className="px-3 py-1.5 bg-gray-100 rounded text-xs"><XMarkIcon className="w-3.5 h-3.5" /></button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-12"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>}>
      <TasksContent />
    </Suspense>
  );
}