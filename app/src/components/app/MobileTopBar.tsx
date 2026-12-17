/**
 * MobileTopBar - Barra superior fixa exibida apenas na rota /
 *
 * Mostra a marca e o status de autenticação como ponto de referência permanente
 * para o usuário em mobile. O MenuLateral (sidebar) aparece por cima quando
 * aberto, então não há conflito com seu próprio header.
 */

import { Route } from 'lucide-react';
import logo from '@/assets/logo-horizontal-transparente.svg';

export interface MobileTopBarProps {
  authStatus: 'booting' | 'authenticated' | 'anonymous';
  isAuthenticated: boolean;
  onAuthAction: () => void;
  /** Abre o menu de linhas e o planejador no mapa mobile. */
  onOpenMenu?: () => void;
}

export function MobileTopBar({
  authStatus,
  isAuthenticated,
  onAuthAction,
  onOpenMenu,
}: MobileTopBarProps) {
  return (
    <header
      data-slot="mobile-top-bar"
      className="shrink-0 bg-brand-primary pt-[env(safe-area-inset-top)] md:hidden"
    >
      <div className="flex min-h-14 w-full items-center gap-2 px-2.5 py-1.5">
        <div className="flex min-w-0 flex-1 items-center">
          <img
            src={logo}
            alt="Interno Rotas"
            className="h-auto w-full max-w-36"
            width="138"
            height="24"
            loading="eager"
          />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onOpenMenu ? (
            <button
              type="button"
              onClick={onOpenMenu}
              aria-label="Planejar rota e consultar linhas"
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-(--shape-sm) text-white px-2 text-xs font-semibold transition-colors hover:bg-white/15 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-primary"
            >
              <Route size={16} aria-hidden="true" />
              Planejar
            </button>
          ) : null}

          {authStatus === 'booting' ? (
            <span
              role="status"
              aria-label="Carregando sessão"
              className="inline-flex size-10 animate-pulse items-center justify-center rounded-full bg-white/20"
            />
          ) : (
            <button
              type="button"
              onClick={onAuthAction}
              aria-label={isAuthenticated ? 'Abrir seu perfil' : 'Entrar com sua conta'}
              className="inline-flex min-h-11 items-center justify-center rounded-(--shape-sm) text-white px-2 text-xs font-semibold transition-colors hover:bg-white/15 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-brand-primary"
            >
              {isAuthenticated ? 'Perfil' : 'Entrar'}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
