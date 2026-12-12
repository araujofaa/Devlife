'use client';

import { useState, useEffect } from 'react';
import { apiClient } from '@devlife/api-client';
import { useQueryClient } from '@tanstack/react-query';
import {
  PlusIcon, PencilIcon, TrashIcon, TagIcon, XMarkIcon,
  CheckIcon, DocumentDuplicateIcon, PlusCircleIcon,
  DocumentCheckIcon, BoltIcon, ArrowUpIcon, ArrowDownIcon
} from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

interface Category {
  id: string;
  name: string;
  color: string;
  icon: string;
  created_at: string;
}

interface TemplateItem {
  title: string;
  priority: 'low' | 'medium' | 'high';
}

interface ChecklistTemplate {
  id: string;
  category_id: string;
  name: string;
  description?: string;
  items: TemplateItem[];
}

const PRESET_COLORS = [
  '#3b82f6', '#ef4444', '#22c55e', '#f59e0b',
  '#8b5cf6', '#ec4899', '#06b6d4', '#6b7280',
  '#f97316', '#10b981',
];

export default function CategoriesPage() {
  const queryClient = useQueryClient();

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', color: '#3b82f6', icon: 'tag' });
  const [saving, setSaving] = useState(false);

  // Estados para os Templates
  const [templates, setTemplates] = useState<ChecklistTemplate[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [isEditingTemplate, setIsEditingTemplate] = useState(false);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [templateForm, setTemplateForm] = useState({ name: '', description: '' });
  const [templateItems, setTemplateItems] = useState<TemplateItem[]>([{ title: '', priority: 'medium' }]);
  const [applyingTemplateId, setApplyingTemplateId] = useState<string | null>(null);

  const fetchCategories = async () => {
    try {
      const response = await apiClient.get('/categories');
      if (response.success) setCategories(response.data);
    } catch (error) { toast.error('Erro ao carregar áreas'); } finally { setLoading(false); }
  };

  const fetchTemplates = async () => {
    try {
      const response = await apiClient.get('/templates');
      if (response.success) setTemplates(response.data);
    } catch (error) { console.error('Erro ao carregar templates:', error); }
  };

  useEffect(() => { fetchCategories(); fetchTemplates(); }, []);

  const handleSubmitCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return toast.error('Digite um nome');
    setSaving(true);
    try {
      if (editingId) {
        const response = await apiClient.patch(`/categories/${editingId}`, form);
        if (response.success) { 
          setCategories(categories.map((c) => (c.id === editingId ? response.data : c))); 
          toast.success('Área atualizada!'); 
          queryClient.invalidateQueries({ queryKey: ['categories'] });
          resetForm(); 
        }
      } else {
        const response = await apiClient.post('/categories', form);
        if (response.success) { 
          setCategories([...categories, response.data].sort((a, b) => a.name.localeCompare(b.name))); 
          toast.success('Área criada!'); 
          queryClient.invalidateQueries({ queryKey: ['categories'] });
          resetForm(); 
        }
      }
    } catch (error) { toast.error('Erro de conexão'); } finally { setSaving(false); }
  };

  const handleEditCategory = (category: Category) => {
    setForm({ name: category.name, color: category.color, icon: category.icon });
    setEditingId(category.id); setShowForm(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    if (!confirm(`Excluir a área "${name}"?`)) return;
    try {
      const response = await apiClient.delete(`/categories/${id}`);
      if (response.success) { 
        setCategories(categories.filter((c) => c.id !== id)); 
        toast.success('Área excluída!'); 
        queryClient.invalidateQueries({ queryKey: ['categories'] });
        queryClient.invalidateQueries({ queryKey: ['categories', 'stats'] });
      }
    } catch (error) { toast.error('Erro ao excluir'); }
  };

  const resetForm = () => { setForm({ name: '', color: '#3b82f6', icon: 'tag' }); setEditingId(null); setShowForm(false); };

  // ==========================================
  // FUNÇÕES DE TEMPLATES
  // ==========================================
  const openTemplateModal = (category: Category) => {
    setSelectedCategory(category);
    setIsTemplateModalOpen(true);
    resetTemplateForm();
  };

  const closeTemplateModal = () => {
    setIsTemplateModalOpen(false);
    setSelectedCategory(null);
    resetTemplateForm();
  };

  const resetTemplateForm = () => {
    setIsEditingTemplate(false);
    setEditingTemplateId(null);
    setTemplateForm({ name: '', description: '' });
    setTemplateItems([{ title: '', priority: 'medium' }]);
  };

  const handleCreateNewTemplate = () => {
    resetTemplateForm();
    setIsEditingTemplate(true);
  };

  const handleEditTemplate = (template: ChecklistTemplate) => {
    setEditingTemplateId(template.id);
    setTemplateForm({ name: template.name, description: template.description || '' });
    setTemplateItems(template.items.map(i => ({ title: i.title, priority: i.priority })));
    setIsEditingTemplate(true);
  };

  const handleAddTemplateItem = () => setTemplateItems([...templateItems, { title: '', priority: 'medium' }]);
  const handleRemoveTemplateItem = (index: number) => { if (templateItems.length > 1) setTemplateItems(templateItems.filter((_, i) => i !== index)); };
  
  const handleUpdateTemplateItem = (index: number, field: keyof TemplateItem, value: string) => {
    const newItems = [...templateItems];
    newItems[index] = { ...newItems[index], [field]: value };
    setTemplateItems(newItems);
  };

  const moveItemUp = (index: number) => {
    if (index === 0) return;
    const newItems = [...templateItems];
    [newItems[index - 1], newItems[index]] = [newItems[index], newItems[index - 1]];
    setTemplateItems(newItems);
  };

  const moveItemDown = (index: number) => {
    if (index === templateItems.length - 1) return;
    const newItems = [...templateItems];
    [newItems[index + 1], newItems[index]] = [newItems[index], newItems[index + 1]];
    setTemplateItems(newItems);
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCategory) return;
    
    const validItems = templateItems.filter(i => i.title.trim() !== '');
    if (validItems.length === 0) return toast.error('Adicione pelo menos uma tarefa');

    try {
      if (isEditingTemplate && editingTemplateId) {
        const payload = { name: templateForm.name, description: templateForm.description, items: validItems };
        const response = await apiClient.patch(`/templates/${editingTemplateId}`, payload);
        if (response.success) {
          toast.success('Template atualizado!');
          setTemplates(templates.map(t => t.id === editingTemplateId ? response.data : t));
          resetTemplateForm();
        }
      } else {
        const payload = { categoryId: selectedCategory.id, name: templateForm.name, description: templateForm.description, items: validItems };
        const response = await apiClient.post('/templates', payload);
        if (response.success) {
          toast.success('Template criado!');
          setTemplates([response.data, ...templates]);
          resetTemplateForm();
        }
      }
    } catch (error: any) { toast.error(error.message || 'Erro ao salvar template'); }
  };

  const handleApplyTemplate = async (templateId: string) => {
    setApplyingTemplateId(templateId);
    try {
      const response = await apiClient.post(`/templates/${templateId}/apply`, {});
      if (response.success) {
        toast.success(response.data.message);
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        queryClient.invalidateQueries({ queryKey: ['categories', 'stats'] });
        queryClient.invalidateQueries({ queryKey: ['dashboardStats'] });
      }
    } catch (error: any) { toast.error(error.message || 'Erro ao aplicar'); } finally { setApplyingTemplateId(null); }
  };

  const handleDeleteTemplate = async (templateId: string) => {
    if (!confirm('Excluir este template?')) return;
    try {
      const response = await apiClient.delete(`/templates/${templateId}`);
      if (response.success) { setTemplates(templates.filter(t => t.id !== templateId)); toast.success('Excluído'); }
    } catch (error) { toast.error('Erro ao excluir'); }
  };

  const categoryTemplates = templates.filter(t => t.category_id === selectedCategory?.id);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Áreas de Atuação</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">Organize suas tarefas e crie templates de checklist por área</p>
        </div>
        {!showForm && (
          <button onClick={() => setShowForm(true)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 shadow-sm">
            <PlusIcon className="w-5 h-5" /> Nova Área
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmitCategory} className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6 border border-gray-200 dark:border-gray-700">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">{editingId ? 'Editar Área' : 'Nova Área'}</h2>
            <button type="button" onClick={resetForm} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"><XMarkIcon className="w-5 h-5" /></button>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Nome *</label>
              <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required maxLength={50} autoFocus placeholder="Ex: Trabalho, Pessoal..." className="w-full border px-3 py-2 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Cor</label>
              <div className="flex flex-wrap gap-2">
                {PRESET_COLORS.map((color) => (
                  <button key={color} type="button" onClick={() => setForm({ ...form, color })} className={`w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center ${form.color === color ? 'border-gray-900 dark:border-white scale-110 shadow-md' : 'border-transparent hover:scale-105'}`} style={{ backgroundColor: color }}>
                    {form.color === color && <CheckIcon className="w-5 h-5 text-white drop-shadow-lg" />}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button type="submit" disabled={saving || !form.name.trim()} className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 font-medium">{saving ? 'Salvando...' : editingId ? 'Atualizar' : 'Criar Área'}</button>
              <button type="button" onClick={resetForm} className="px-5 py-2 bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-white rounded-lg hover:bg-gray-300 font-medium">Cancelar</button>
            </div>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600" /></div>
      ) : categories.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-gray-800 rounded-lg shadow">
          <TagIcon className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-1">Nenhuma área criada</h3>
          <p className="text-gray-500 dark:text-gray-400 mb-6">Crie áreas para organizar suas tarefas e criar templates.</p>
          <button onClick={() => setShowForm(true)} className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 inline-flex items-center gap-2"><PlusIcon className="w-5 h-5" /> Criar primeira área</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {categories.map((category) => (
            <div key={category.id} className="bg-white dark:bg-gray-800 rounded-lg shadow hover:shadow-md transition-all p-4 border-l-4 group flex flex-col justify-between" style={{ borderLeftColor: category.color }}>
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0" style={{ backgroundColor: category.color }}><TagIcon className="w-5 h-5" /></div>
                  <div className="min-w-0"><p className="font-semibold text-gray-900 dark:text-white truncate">{category.name}</p></div>
                </div>
                <div className="flex gap-1 ml-2 shrink-0">
                  <button onClick={() => handleEditCategory(category)} className="p-2 text-blue-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg transition-colors" title="Editar"><PencilIcon className="w-4 h-4" /></button>
                  <button onClick={() => handleDeleteCategory(category.id, category.name)} className="p-2 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors" title="Excluir"><TrashIcon className="w-4 h-4" /></button>
                </div>
              </div>
              <button onClick={() => openTemplateModal(category)} className="w-full mt-2 py-2 flex items-center justify-center gap-2 text-sm font-medium text-gray-700 bg-gray-50 dark:bg-gray-700/50 dark:text-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors border border-gray-200 dark:border-gray-600">
                <DocumentDuplicateIcon className="w-4 h-4" /> Gerenciar Templates
              </button>
            </div>
          ))}
        </div>
      )}

      {isTemplateModalOpen && selectedCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/50">
              <div>
                <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <DocumentDuplicateIcon className="w-5 h-5 text-blue-500" /> Templates de {selectedCategory.name}
                </h3>
                <p className="text-sm text-gray-500 mt-0.5">Crie tarefas automaticamente a partir de um modelo</p>
              </div>
              <button onClick={closeTemplateModal} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700"><XMarkIcon className="w-5 h-5" /></button>
            </div>

            <div className="p-5 overflow-y-auto flex-1">
              {!isEditingTemplate ? (
                <>
                  <button onClick={handleCreateNewTemplate} className="w-full mb-4 py-2.5 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-sm font-medium text-gray-600 dark:text-gray-400 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center justify-center gap-2">
                    <PlusCircleIcon className="w-5 h-5" /> Criar Novo Template
                  </button>

                  {categoryTemplates.length === 0 ? (
                    <div className="text-center py-8"><DocumentCheckIcon className="w-12 h-12 text-gray-300 mx-auto mb-2" /><p className="text-gray-500 text-sm">Nenhum template criado para esta área.</p></div>
                  ) : (
                    <div className="space-y-3">
                      {categoryTemplates.map(t => (
                        <div key={t.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 bg-white dark:bg-gray-800 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                          <div>
                            <h4 className="font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                              {t.name}
                              <span className="text-[10px] bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-bold">{t.items.length} tarefas</span>
                            </h4>
                            {t.description && <p className="text-xs text-gray-500 mt-1">{t.description}</p>}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button onClick={() => handleApplyTemplate(t.id)} disabled={applyingTemplateId === t.id} className="px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium hover:bg-blue-700 flex items-center gap-1.5 disabled:opacity-50">
                              <BoltIcon className="w-3.5 h-3.5" /> {applyingTemplateId === t.id ? 'Gerando...' : 'Gerar Tarefas'}
                            </button>
                            <button onClick={() => handleEditTemplate(t)} className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg transition-colors" title="Editar Template">
                              <PencilIcon className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDeleteTemplate(t.id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors" title="Excluir Template">
                              <TrashIcon className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <form onSubmit={handleSaveTemplate} className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-200">
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Nome do Template *</label>
                    <input type="text" required autoFocus placeholder="Ex: Setup de Segurança Inicial" value={templateForm.name} onChange={e => setTemplateForm({ ...templateForm, name: e.target.value })} className="w-full border px-3 py-2 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1 text-gray-700 dark:text-gray-300">Descrição (Opcional)</label>
                    <input type="text" placeholder="Breve descrição do objetivo deste checklist" value={templateForm.description} onChange={e => setTemplateForm({ ...templateForm, description: e.target.value })} className="w-full border px-3 py-2 rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none" />
                  </div>

                  <div className="pt-2">
                    <label className="block text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Tarefas do Checklist (Ordem de execução)</label>
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {templateItems.map((item, index) => (
                        <div key={index} className="flex gap-2 items-center">
                          
                          <div className="flex flex-col gap-0.5">
                            <button type="button" onClick={() => moveItemUp(index)} disabled={index === 0} className="text-gray-400 hover:text-blue-500 disabled:opacity-30"><ArrowUpIcon className="w-3.5 h-3.5" /></button>
                            <button type="button" onClick={() => moveItemDown(index)} disabled={index === templateItems.length - 1} className="text-gray-400 hover:text-blue-500 disabled:opacity-30"><ArrowDownIcon className="w-3.5 h-3.5" /></button>
                          </div>

                          <span className="text-xs font-mono text-gray-400 w-4 text-center">{index + 1}.</span>
                          <input type="text" required placeholder="Título da tarefa..." value={item.title} onChange={e => handleUpdateTemplateItem(index, 'title', e.target.value)} className="flex-1 border px-3 py-2 rounded-lg text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white focus:ring-1 focus:ring-blue-500 outline-none" />
                          <select value={item.priority} onChange={e => handleUpdateTemplateItem(index, 'priority', e.target.value)} className="border px-2 py-2 rounded-lg text-sm dark:bg-gray-700 dark:border-gray-600 dark:text-white focus:ring-1 focus:ring-blue-500 outline-none w-24">
                            <option value="low">Baixa</option>
                            <option value="medium">Média</option>
                            <option value="high">Alta</option>
                          </select>
                          <button type="button" onClick={() => handleRemoveTemplateItem(index)} disabled={templateItems.length === 1} className="p-2 text-gray-400 hover:text-red-500 disabled:opacity-30 rounded-lg hover:bg-red-50 transition-colors"><XMarkIcon className="w-4 h-4" /></button>
                        </div>
                      ))}
                    </div>
                    <button type="button" onClick={handleAddTemplateItem} className="mt-3 text-sm text-blue-600 font-medium flex items-center gap-1 hover:underline"><PlusIcon className="w-4 h-4" /> Adicionar outra tarefa</button>
                  </div>

                  <div className="flex gap-3 pt-4 border-t border-gray-100 dark:border-gray-700 mt-4">
                    <button type="submit" className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium">{editingTemplateId ? 'Salvar Alterações' : 'Salvar Template'}</button>
                    <button type="button" onClick={resetTemplateForm} className="px-4 py-2 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-200 font-medium">Cancelar</button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}