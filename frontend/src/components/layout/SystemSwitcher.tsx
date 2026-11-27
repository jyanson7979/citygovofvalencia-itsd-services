import { useEffect, useRef, useState } from 'react';
import { Check, ChevronsUpDown, FileText, Ticket } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Logo } from '@/components/ui/Logo';
import { useSidebar } from '@/components/ui/sidebar';
import { useSystem, type SystemId } from './SystemContext';

interface SystemOption {
  id: SystemId;
  label: string;
  description: string;
  icon: typeof FileText;
}

// The two systems the user can choose between.
const SYSTEM_OPTIONS: SystemOption[] = [
  {
    id: 'documents',
    label: 'Document Tracker',
    description: 'Document Management',
    icon: FileText,
  },
  {
    id: 'ticketing',
    label: 'Ticketing',
    description: 'Service Requests & Borrow Slips',
    icon: Ticket,
  },
];

/**
 * Sidebar header: "CityDocs DMS" + a dropdown to choose between
 * Document Tracker and Ticketing. Frontend only - no API calls.
 */
export function SystemSwitcher() {
  const { system, switchSystem } = useSystem();
  const { state, isMobile } = useSidebar();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const current = SYSTEM_OPTIONS.find(o => o.id === system) ?? SYSTEM_OPTIONS[0];
  const collapsed = state === 'collapsed' && !isMobile;

  // Close on outside click / Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (id: SystemId) => {
    setOpen(false);
    if (id !== system) switchSystem(id);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={collapsed ? `CityDocs DMS - ${current.label}` : undefined}
        className={cn(
          'flex w-full items-center gap-2 rounded-md px-1 py-1.5 text-left outline-none transition-colors',
          'hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring',
          open && 'bg-sidebar-accent',
          collapsed && 'justify-center px-0',
        )}
      >
        <Logo size="sm" alt="" />
        {!collapsed && (
          <>
            <div className="grid min-w-0 flex-1 leading-tight">
              <span className="truncate text-sm font-semibold text-sidebar-foreground">CityDocs DMS</span>
              <span className="truncate text-[11px] text-muted-foreground">{current.description}</span>
            </div>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" />
          </>
        )}
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Choose system"
          className={cn(
            'absolute top-full z-50 mt-1 rounded-lg border border-slate-200 bg-white p-1 shadow-lg',
            collapsed ? 'left-full ml-2 top-0 mt-0 w-60' : 'left-0 right-0',
          )}
        >
          <p className="px-2 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Systems
          </p>
          {SYSTEM_OPTIONS.map(option => {
            const Icon = option.icon;
            const active = option.id === system;
            return (
              <button
                key={option.id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => choose(option.id)}
                className={cn(
                  'flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left text-sm transition-colors',
                  active ? 'bg-brand-50 text-brand-800' : 'text-slate-700 hover:bg-slate-50',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md border',
                    active ? 'border-brand-200 bg-white text-brand-700' : 'border-slate-200 bg-slate-50 text-slate-500',
                  )}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="grid min-w-0 flex-1 leading-tight">
                  <span className="truncate font-medium">{option.label}</span>
                  <span className="truncate text-[11px] text-slate-500">{option.description}</span>
                </span>
                {active && <Check className="h-4 w-4 shrink-0 text-brand-700" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
