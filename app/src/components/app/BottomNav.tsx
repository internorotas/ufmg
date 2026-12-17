/**
 * BottomNav - Barra inferior de navegação primária
 * Compartilhada pelo mapa e pelas páginas internas.
 */

import { Link, useLocation } from 'react-router-dom';
import { isNavItemActive, NAV_ITEMS } from '@/components/app/navItems';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useAnalytics } from '@/hooks/useAnalytics';
import { cn } from '@/lib/utils';

export function BottomNav() {
  const location = useLocation();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { trackEvent } = useAnalytics();

  return (
    <nav
      aria-label="Navegação principal"
      className={cn(
        'relative shrink-0 z-(--z-bottom-nav) w-full border-t border-(--card-border) bg-sidebar md:hidden',
        'pb-[env(safe-area-inset-bottom)]',
      )}
    >
      <ul className="mx-auto flex w-full max-w-5xl items-stretch justify-around px-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const resolvedTo = !isAuthenticated && item.anonymousTo ? item.anonymousTo : item.to;
          const active = isNavItemActive(location.pathname, item, resolvedTo);
          return (
            <li key={item.to} className="min-w-0 flex-auto">
              <Link
                to={resolvedTo}
                aria-current={active ? 'page' : undefined}
                onClick={() => {
                  if (!active)
                    trackEvent({
                      event: 'nav_item_clicked',
                      category: 'navigation',
                      action: 'nav_item_clicked',
                      label: item.label,
                    });
                }}
                className={cn(
                  'flex min-h-15 flex-col items-center justify-center gap-1 border-t-[3px] px-0.5 py-1 text-[clamp(0.6875rem,3vw,0.75rem)] [overflow-wrap:anywhere] font-medium',
                  'transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary dark:focus-visible:ring-brand-accent',
                  active
                    ? 'border-current font-semibold text-brand-primary dark:text-brand-accent'
                    : 'border-transparent text-text-secondary hover:text-text-primary',
                )}
              >
                <Icon size={22} aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
