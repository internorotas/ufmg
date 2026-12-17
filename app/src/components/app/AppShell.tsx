/**
 * AppShell - Layout compartilhado das páginas internas
 *
 * Aplica header consistente (voltar + título + ações opcionais), área de conteúdo
 * com largura máxima e BottomNav no fluxo do layout. Usado por /perfil, /ranking, /sobre, /mais.
 *
 * A rota / (mapa) mantém seu layout próprio (MenuLateral + Mapa em tela cheia).
 */

import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface AppShellProps {
  title: string;
  description?: ReactNode;
  backTo?: string;
  backLabel?: string;
  actions?: ReactNode;
  children: ReactNode;
  contentClassName?: string;
  /**
   * Para páginas com layout próprio de rolagem/colunas (ex: lista + painel de
   * detalhes lado a lado). Remove o padding e o `max-w` centralizado do main,
   * deixando os filhos controlarem sua própria altura/rolagem.
   */
  fullBleed?: boolean;
}

export function AppShell({
  title,
  description,
  backTo = '/',
  backLabel = 'Voltar ao mapa',
  actions,
  children,
  contentClassName,
  fullBleed = false,
}: AppShellProps) {
  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-background text-text-primary">
      <a
        href="#shell-main"
        className="sr-only absolute left-4 top-4 z-(--z-toast) bg-background px-4 py-2 text-sm font-semibold text-text-primary surface-card focus:not-sr-only focus:outline-none focus:ring-2 focus:ring-brand-primary"
      >
        Pular para conteúdo
      </a>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header className="shrink-0 pt-[env(safe-area-inset-top)] z-(--z-content-header) border-b border-(--card-border) bg-background">
          <div className="mx-auto flex min-h-14 w-full max-w-5xl flex-wrap items-center gap-2 px-2 py-1.5 sm:gap-4 sm:py-3 sm:px-6">
            <Link
              to={backTo}
              aria-label={backLabel}
              title={backLabel}
              className="rounded-md hover:bg-card-hover flex size-11 shrink-0 items-center justify-center bg-card text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <ArrowLeft size={20} aria-hidden="true" />
            </Link>
            <div className="min-w-0 flex-1 basis-36">
              <h1 className="break-words text-lg font-semibold leading-tight">{title}</h1>
              {description ? (
                <p className="mt-0.5 text-xs text-text-secondary sm:text-sm">{description}</p>
              ) : null}
            </div>
            {actions ? (
              <div className="flex max-w-full flex-wrap items-center gap-2">{actions}</div>
            ) : null}
          </div>
        </header>

        {fullBleed ? (
          <main
            id="shell-main"
            tabIndex={-1}
            className={cn('flex min-h-0 flex-1 flex-col overflow-hidden', contentClassName)}
          >
            {children}
          </main>
        ) : (
          <main
            id="shell-main"
            tabIndex={-1}
            className={cn(
              'min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-5 sm:px-6 md:pb-5',
              contentClassName,
            )}
          >
            <div className="mx-auto w-full max-w-5xl">{children}</div>
          </main>
        )}
      </div>
    </div>
  );
}
