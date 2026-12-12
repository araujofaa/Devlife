'use client';

import React from 'react';
import NextLink from 'next/link';
import { usePathname } from 'next/navigation';
import {
  HomeIcon,
  ClipboardDocumentListIcon,
  DocumentTextIcon,
  UserIcon,
  Cog6ToothIcon,
  ArrowLeftStartOnRectangleIcon,
  TagIcon,
  DocumentChartBarIcon,
  CalendarDaysIcon,
  DevicePhoneMobileIcon,
} from '@heroicons/react/24/outline';
import { HomeIcon as HomeSolid } from '@heroicons/react/24/solid';
import ThemeToggle from './ThemeToggle';
import { useAuth } from '@/hooks/useAuth';
import { FolderKanban } from 'lucide-react';

const Link = NextLink as unknown as React.ComponentType<any>;
const LogoutIcon = ArrowLeftStartOnRectangleIcon as unknown as React.ComponentType<React.SVGProps<SVGSVGElement>>;

const navItems = [
  { name: 'Dashboard', href: '/dashboard', icon: HomeIcon, activeIcon: HomeSolid },
  { name: 'Tarefas', href: '/tasks', icon: ClipboardDocumentListIcon },
  { name: 'Notas', href: '/notes', icon: DocumentTextIcon },
  { name: 'Áreas de Atuação', href: '/categories', icon: TagIcon },
  { name: 'Relatórios', href: '/reports', icon: DocumentChartBarIcon },
  { name: 'Calendário', href: '/calendar', icon: CalendarDaysIcon },
  { name: 'Perfil', href: '/profile', icon: UserIcon },
  { name: 'Configurações', href: '/settings', icon: Cog6ToothIcon },
  { name: 'Instalar App', href: '/install', icon: DevicePhoneMobileIcon },
  { name: 'Projetos', href: '/projects', icon: FolderKanban, activeIcon: FolderKanban },
];

const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const { logout, user } = useAuth();

  return (
    <aside className="fixed inset-y-0 left-0 z-50 w-48 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col transition-colors duration-300">
      <div className="flex items-center justify-between p-3 border-b border-gray-200 dark:border-gray-700">
        <Link href="/dashboard" className="text-lg font-bold text-blue-600 dark:text-blue-400">
          DevLife
        </Link>
        <ThemeToggle />
      </div>

      {user && (
        <div className="px-3 py-2 border-b border-gray-200 dark:border-gray-700">
          <p className="text-xs font-medium text-gray-900 dark:text-white truncate">
            {user.name}
          </p>
          <p className="text-[10px] text-gray-500 dark:text-gray-400 truncate">{user.email}</p>
        </div>
      )}

      {/* 🆕 Menu mais compacto e fontes menores */}
      <nav className="flex-1 p-2 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href || pathname.startsWith(item.href + '/');
          const Icon = (isActive && item.activeIcon ? item.activeIcon : item.icon) as React.ComponentType<React.SVGProps<SVGSVGElement>>;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex items-center gap-2 px-2 py-1.5 rounded-md transition-all duration-200
                ${
                  isActive
                    ? 'bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }
              `}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : ''}`}
              />
              <span className="text-xs font-medium truncate">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-2 border-t border-gray-200 dark:border-gray-700">
        <button
          onClick={logout}
          className="flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
        >
          <LogoutIcon className="w-4 h-4 shrink-0" />
          <span className="text-xs font-medium truncate">Sair</span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;