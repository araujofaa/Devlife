import { apiClient } from '@devlife/api-client';

export type ProjectStatus = 'active' | 'paused' | 'completed' | 'cancelled';
export type PhaseProgress = { done: number; total: number; pct: number };
export type Category = { id: string; name: string; color: string; icon: string; };

// 🆕 Tipo de Membro agora vincula o Usuário
export type ProjectMember = { 
  id: string; 
  project_id: string; 
  user_id: string;
  role: string | null; 
  user: { id: string; name: string; email: string; };
};

export type ProjectTask = {
  id: string; 
  title: string; 
  description: string | null; 
  status: 'pending' | 'in_progress' | 'done';
  priority: 'low' | 'medium' | 'high'; 
  due_date: string | null; 
  recurrence_type: string | null; 
  order: number;
  categories?: { category: Category }[];
  assignee_id: string | null; // 🆕
  assignee?: ProjectMember | null; // 🆕
};

export type ProjectPhase = {
  id: string; type: string; status: 'not_started' | 'in_progress' | 'completed';
  started_at: string | null; completed_at: string | null; progress: PhaseProgress; tasks: ProjectTask[];
};

export type Milestone = { id: string; project_id: string; title: string; date: string; reached: boolean; };
export type Risk = { id: string; project_id: string; description: string; impact: 'low' | 'medium' | 'high'; mitigation: string | null; status: 'open' | 'mitigated' | 'occurred'; };

export type Project = {
  id: string; name: string; description: string | null; status: ProjectStatus;
  start_date: string | null; due_date: string | null; created_at: string; updated_at: string;
  category_id: string | null;
  category?: Category | null;
  members: ProjectMember[]; // 🆕
  phases: ProjectPhase[]; 
  milestones: Milestone[];
  risks: Risk[];
  progress: { pct: number; byPhase: Record<string, PhaseProgress>; };
};

export type CreateProjectPayload = { 
  name: string; description?: string | null; start_date?: string | null; due_date?: string | null; category_id?: string | null; 
};

export type CreateTaskPayload = { 
  title: string; 
  priority?: 'low' | 'medium' | 'high'; 
  due_date?: string | null; 
  assignee_id?: string | null; // 🆕
};

export type UpdateTaskPayload = { 
  title?: string; 
  description?: string | null; 
  priority?: 'low' | 'medium' | 'high'; 
  due_date?: string | null; 
  status?: 'pending' | 'in_progress' | 'done'; 
  assignee_id?: string | null; // 🆕
};

export const projectsApi = {
  async list(status?: ProjectStatus): Promise<Project[]> {
    const query = status ? `?status=${status}` : '';
    const response = await apiClient.get<Project[]>(`/projects${query}`);
    return response.data as Project[]; 
  },
  
  async get(id: string): Promise<Project> {
    const response = await apiClient.get<Project>(`/projects/${id}`);
    return response.data as Project; 
  },
  
  async create(payload: CreateProjectPayload): Promise<Project> {
    const response = await apiClient.post<Project>('/projects', payload);
    return response.data as Project;
  },
  
  async update(id: string, payload: Partial<CreateProjectPayload> & { status?: ProjectStatus }): Promise<Project> {
    const response = await apiClient.patch<Project>(`/projects/${id}`, payload);
    return response.data as Project;
  },
  
  async remove(id: string): Promise<{ success: boolean; id: string }> {
    const response = await apiClient.delete<{ success: boolean; id: string }>(`/projects/${id}`);
    return response.data as { success: boolean; id: string };
  },
  
  async completePhase(id: string, phase_type: string): Promise<Project> {
    const response = await apiClient.post<Project>(`/projects/${id}/phases/complete`, { phase_type });
    if (!response.success) throw new Error(response.message || 'Erro ao concluir fase');
    return response.data as Project;
  },
  
  async updatePhase(projectId: string, phaseType: string, payload: { started_at?: string | null, completed_at?: string | null }): Promise<Project> {
    const response = await apiClient.patch<Project>(`/projects/${projectId}/phases/${phaseType}`, payload);
    if (!response.success) throw new Error(response.message || 'Erro ao atualizar fase');
    return response.data as Project;
  },
  
  async toggleTask(taskId: string, done: boolean): Promise<void> {
    const res = await apiClient.patch(`/tasks/${taskId}`, { status: done ? 'done' : 'pending' });
    if (!res.success) throw new Error(res.message || 'Erro ao alterar status');
  },
  
  async updateTask(taskId: string, payload: UpdateTaskPayload): Promise<void> {
    const res = await apiClient.patch(`/tasks/${taskId}`, payload);
    if (!res.success) throw new Error(res.message || 'Erro ao atualizar tarefa');
  },
  
  async createTask(projectId: string, phaseType: string, payload: CreateTaskPayload): Promise<Project> {
    const response = await apiClient.post<Project>(`/projects/${projectId}/phases/${phaseType}/tasks`, payload);
    if (!response.success) throw new Error(response.message || 'Erro ao criar tarefa');
    return response.data as Project;
  },
  
  async deleteTask(taskId: string): Promise<void> {
    const res = await apiClient.delete(`/tasks/${taskId}`);
    if (!res.success) throw new Error(res.message || 'Erro ao excluir tarefa');
  },

  async updateTaskDetails(projectId: string, taskId: string, payload: UpdateTaskPayload): Promise<Project> {
    const res = await apiClient.patch<Project>(`/projects/${projectId}/tasks/${taskId}`, payload);
    if (!res.success) throw new Error(res.message || 'Erro ao atualizar tarefa');
    return res.data as Project;
  },

  async reorderTasks(projectId: string, orderedIds: string[]): Promise<Project> {
    const res = await apiClient.patch<Project>(`/projects/${projectId}/tasks/reorder`, { orderedIds });
    if (!res.success) throw new Error(res.message || 'Erro ao reordenar tarefas');
    return res.data as Project;
  },

  async createMilestone(projectId: string, payload: { title: string, date: string }): Promise<Project> {
    const response = await apiClient.post<Project>(`/projects/${projectId}/milestones`, payload);
    if (!response.success) throw new Error(response.message || 'Erro ao criar marco');
    return response.data as Project;
  },
  async updateMilestone(projectId: string, milestoneId: string, payload: { title?: string, date?: string, reached?: boolean }): Promise<Project> {
    const response = await apiClient.patch<Project>(`/projects/${projectId}/milestones/${milestoneId}`, payload);
    if (!response.success) throw new Error(response.message || 'Erro ao atualizar marco');
    return response.data as Project;
  },
  async deleteMilestone(projectId: string, milestoneId: string): Promise<Project> {
    const response = await apiClient.delete<Project>(`/projects/${projectId}/milestones/${milestoneId}`);
    if (!response.success) throw new Error(response.message || 'Erro ao excluir marco');
    return response.data as Project;
  },

  async createRisk(projectId: string, payload: { description: string, impact: string, mitigation?: string | null }): Promise<Project> {
    const response = await apiClient.post<Project>(`/projects/${projectId}/risks`, payload);
    if (!response.success) throw new Error(response.message || 'Erro ao criar risco');
    return response.data as Project;
  },
  async updateRisk(projectId: string, riskId: string, payload: { description?: string, impact?: string, mitigation?: string | null, status?: string }): Promise<Project> {
    const response = await apiClient.patch<Project>(`/projects/${projectId}/risks/${riskId}`, payload);
    if (!response.success) throw new Error(response.message || 'Erro ao atualizar risco');
    return response.data as Project;
  },
  async deleteRisk(projectId: string, riskId: string): Promise<Project> {
    const response = await apiClient.delete<Project>(`/projects/${projectId}/risks/${riskId}`);
    if (!response.success) throw new Error(response.message || 'Erro ao excluir risco');
    return response.data as Project;
  },

  // 🆕 API de Membros por e-mail
  async createMember(projectId: string, payload: { email: string, role?: string | null }): Promise<Project> {
    const res = await apiClient.post<Project>(`/projects/${projectId}/members`, payload);
    if (!res.success) throw new Error(res.message || 'Erro ao adicionar membro');
    return res.data as Project;
  },
  async deleteMember(projectId: string, memberId: string): Promise<Project> {
    const res = await apiClient.delete<Project>(`/projects/${projectId}/members/${memberId}`);
    if (!res.success) throw new Error(res.message || 'Erro ao remover membro');
    return res.data as Project;
  },
};