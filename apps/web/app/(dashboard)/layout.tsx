'use client';

import { useState, useEffect } from 'react';
import Sidebar from '@/components/Sidebar';
import MobileMenu from '@/components/MobileMenu';
import ThemeToggle from '@/components/ThemeToggle';
import NotificationBell from '@/components/NotificationBell';
import { usePathname } from 'next/navigation';
import { motion } from 'framer-motion';
import InstallPWA from '@/components/InstallPWA';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  // 🆕 Lógica corrigida para gerar o título do Header
  const getPageTitle = (path: string) => {
    // Se for a página de um projeto específico (/projects/ID)
    if (path.startsWith('/projects/') && path !== '/projects') {
      return 'Detalhes do Projeto'; 
    }

    // Pega o último segmento da URL (ex: 'tasks', 'notes', 'projects')
    const segment = path.split('/').filter(Boolean).pop() || 'dashboard';
    
    // Dicionário com os nomes bonitos para as rotas conhecidas
    const titles: Record<string, string> = {
      dashboard: 'Dashboard',
      tasks: 'Tarefas',
      notes: 'Notas',
      projects: 'Projetos',
      calendar: 'Calendário',
      categories: 'Áreas de Atuação',
      reports: 'Relatórios',
      profile: 'Perfil',
      settings: 'Configurações',
    };

    // Retorna o nome do dicionário ou capitaliza a primeira letra se não achar
    return titles[segment] || segment.charAt(0).toUpperCase() + segment.slice(1);
  };

  const formattedTitle = getPageTitle(pathname);

  return (
    <div className="flex min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      <div className="flex-1 lg:ml-48">
        <header className="lg:hidden sticky top-0 z-30 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MobileMenu />
            <span className="text-base font-semibold text-gray-900 dark:text-white">
              {formattedTitle}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
          </div>
        </header>

        {/* Cabeçalho Desktop */}
        <div className="hidden lg:flex sticky top-0 z-30 bg-white/80 dark:bg-gray-800/80 backdrop-blur-sm border-b border-gray-200 dark:border-gray-700 px-6 py-3 items-center justify-between">
          <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
            {formattedTitle}
          </h1>
          <div className="flex items-center gap-4">
            <NotificationBell />
            <ThemeToggle />
          </div>
        </div>

        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="p-4 md:p-5"
        >
          {children}
        </motion.main>
      </div>
      <InstallPWA />
    </div>
  );
}