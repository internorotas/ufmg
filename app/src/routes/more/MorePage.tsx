/**
 * MorePage (/mais) - Hub central de navegação secundária
 *
 * Reúne em um único lugar todas as ações que antes ficavam dispersas (footer do
 * menu lateral, links soltos no header, modais legais), oferecendo a "listagem
 * de telas" que faltava ao usuário.
 */

import {
  BarChart3,
  ChevronRight,
  Clock,
  ExternalLink,
  FileText,
  Heart,
  Info,
  LifeBuoy,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  SunMoon,
  Trophy,
  UserCircle2,
} from 'lucide-react';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/app/AppShell';
import { Switch } from '@/components/ui/Switch';
import { GA_MEASUREMENT_ID } from '@/config/analytics';
import { useRotas } from '@/contexts/RotasContext';
import { useTheme } from '@/contexts/ThemeContext';
import { useAuthContext } from '@/features/auth/context/AuthContext';
import { useLogout } from '@/features/auth/hooks/useLogout';
import { useAnalytics } from '@/hooks/useAnalytics';
import { useAnalyticsConsent } from '@/hooks/useAnalyticsConsent';
import { tenantConfig } from '@/tenants/tenantConfig';

type IconComponent = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;

interface InternalItem {
  kind: 'link';
  to: string;
  icon: IconComponent;
  label: string;
  description: string;
}

interface ExternalItem {
  kind: 'external';
  href: string;
  icon: IconComponent;
  label: string;
  description: string;
  analyticsLabel: string;
}

interface ActionItem {
  kind: 'action';
  icon: IconComponent;
  label: string;
  description: string;
  onClick: () => void;
  disabled?: boolean;
  variant?: 'default' | 'danger';
}

interface SwitchItem {
  kind: 'switch';
  icon: IconComponent;
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
}

type MoreItem = InternalItem | ExternalItem | ActionItem | SwitchItem;

interface SectionProps {
  title: string;
  children: ReactNode;
}

function Section({ title, children }: SectionProps) {
  return (
    <section className="space-y-1">
      <header>
        <h2 className="text-sm font-semibold text-text-secondary">{title}</h2>
      </header>
      <div className="divide-y divide-card-border">{children}</div>
    </section>
  );
}

function ItemShell({
  icon: Icon,
  label,
  description,
  trailing,
  variant = 'default',
}: {
  icon: IconComponent;
  label: string;
  description: string;
  trailing?: ReactNode;
  variant?: 'default' | 'danger';
}) {
  return (
    <div className="flex w-full items-center gap-3">
      <span
        className={`flex size-7 shrink-0 items-center justify-center ${
          variant === 'danger'
            ? 'bg-warning-bg text-warning-text ring-1 ring-warning-border'
            : 'text-brand-primary dark:text-brand-accent'
        }`}
      >
        <Icon size={18} aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 text-left">
        <p className="flex min-w-0 items-center gap-2 text-sm font-semibold text-text-primary">
          <span className="min-w-0 flex-1 break-words">{label}</span>
        </p>
        <p className="mt-0.5 break-words text-xs text-text-secondary">{description}</p>
      </div>
      {trailing}
    </div>
  );
}

function renderItem(item: MoreItem, key: string): ReactNode {
  if (item.kind === 'link') {
    return (
      <Link key={key} to={item.to} className="more-row">
        <ItemShell
          icon={item.icon}
          label={item.label}
          description={item.description}
          trailing={
            <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-text-tertiary" />
          }
        />
      </Link>
    );
  }

  if (item.kind === 'external') {
    return (
      <a key={key} href={item.href} target="_blank" rel="noopener noreferrer" className="more-row">
        <ItemShell
          icon={item.icon}
          label={item.label}
          description={item.description}
          trailing={
            <ExternalLink size={16} aria-hidden="true" className="shrink-0 text-text-tertiary" />
          }
        />
      </a>
    );
  }

  if (item.kind === 'switch') {
    return (
      <button
        key={key}
        type="button"
        role="switch"
        aria-checked={item.checked}
        onClick={item.onToggle}
        disabled={item.disabled}
        className="more-row disabled:cursor-not-allowed disabled:opacity-60"
      >
        <ItemShell
          icon={item.icon}
          label={item.label}
          description={item.description}
          trailing={<Switch checked={item.checked} disabled={item.disabled} />}
        />
      </button>
    );
  }

  return (
    <button
      key={key}
      type="button"
      onClick={item.onClick}
      disabled={item.disabled}
      className={`more-row disabled:cursor-not-allowed disabled:opacity-60 ${
        item.variant === 'danger' ? 'hover:bg-warning-bg/40 hover:border-warning-border' : ''
      }`}
    >
      <ItemShell
        icon={item.icon}
        label={item.label}
        description={item.description}
        variant={item.variant}
      />
    </button>
  );
}

const appVersion = import.meta.env.VITE_APP_VERSION;

function formatarUltimaAtualizacao(updatedAt?: string): string {
  if (!updatedAt) return 'Indisponível no momento';
  return new Date(updatedAt).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function MorePage() {
  const { isAuthenticated, authStatus } = useAuthContext();
  const { dataSource, dataUpdatedAt } = useRotas();
  const { logout, isPending: isLogoutPending } = useLogout();
  const { theme, toggleTheme } = useTheme();
  const { trackPageView, trackEvent } = useAnalytics();
  const {
    consent: analyticsConsent,
    accept: acceptAnalytics,
    decline: declineAnalytics,
  } = useAnalyticsConsent();

  useEffect(() => {
    trackPageView('/mais');
  }, [trackPageView]);

  const identidade: MoreItem[] = useMemo(() => {
    if (isAuthenticated) {
      return [
        {
          kind: 'link',
          to: '/perfil',
          icon: UserCircle2,
          label: 'Meu perfil',
          description: 'Pontos, emblemas e preferências de privacidade.',
        },
        {
          kind: 'action',
          icon: LogOut,
          label: 'Encerrar sessão',
          description: 'Sai da conta neste dispositivo.',
          disabled: isLogoutPending || authStatus === 'booting',
          variant: 'danger',
          onClick: () => {
            trackEvent({
              category: 'navigation',
              action: 'click_internal_link',
              label: 'Logout (Mais)',
            });
            void logout();
          },
        },
      ];
    }

    return [
      {
        kind: 'link',
        to: '/login',
        icon: LogIn,
        label: 'Entrar',
        description: 'Entre com Google para contribuir com GPS e aparecer no ranking.',
      },
    ];
  }, [authStatus, isAuthenticated, isLogoutPending, logout, trackEvent]);

  const engajamento: MoreItem[] = useMemo(
    () => [
      {
        kind: 'link',
        to: '/ranking',
        icon: Trophy,
        label: 'Ranking',
        description: 'Veja o top 10 público ou a visão completa com login.',
      },
    ],
    [],
  );

  const sobreELegal: MoreItem[] = useMemo(() => {
    const baseItems: MoreItem[] = [
      {
        kind: 'link',
        to: '/sobre',
        icon: Info,
        label: 'Sobre o projeto',
        description: 'Como o app funciona, apoio financeiro e privacidade.',
      },
      {
        kind: 'link',
        to: '/privacidade',
        icon: ShieldCheck,
        label: 'Política de privacidade',
        description: 'Como tratamos dados de localização e identificação.',
      },
      {
        kind: 'link',
        to: '/termos',
        icon: FileText,
        label: 'Termos de uso',
        description: 'Regras de uso, responsabilidades e limites do serviço.',
      },
      {
        kind: 'external',
        href: 'https://forms.gle/5e9MHq9pp1p8T5Px5',
        icon: LifeBuoy,
        label: 'Reportar problema',
        description: 'Canal direto de feedback, dúvidas e relatos legais.',
        analyticsLabel: 'Contato',
      },
    ];

    if (tenantConfig.publicRepositoryUrl) {
      baseItems.push({
        kind: 'external',
        href: tenantConfig.publicRepositoryUrl,
        icon: Heart,
        label: 'Código aberto',
        description: 'Repositório público com o histórico do frontend.',
        analyticsLabel: 'Repositório público',
      });
    }

    return baseItems;
  }, []);

  const preferencias: MoreItem[] = useMemo(() => {
    const items: MoreItem[] = [
      {
        kind: 'switch',
        icon: SunMoon,
        label: 'Modo escuro',
        description: `Aparência ${theme === 'dark' ? 'escura' : 'clara'} ativa.`,
        checked: theme === 'dark',
        onToggle: () => {
          trackEvent({
            category: 'preferences',
            action: 'toggle_theme',
            label: theme === 'dark' ? 'to_light' : 'to_dark',
          });
          toggleTheme();
        },
      },
    ];

    if (GA_MEASUREMENT_ID) {
      items.push({
        kind: 'switch',
        icon: BarChart3,
        label: 'Analytics de uso',
        description:
          analyticsConsent === 'accepted'
            ? 'Coleta de métricas ativa. Nenhum dado pessoal identificável.'
            : 'Coleta de métricas desativada.',
        checked: analyticsConsent === 'accepted',
        onToggle: () => {
          if (analyticsConsent === 'accepted') {
            declineAnalytics();
          } else {
            acceptAnalytics();
          }
        },
      });
    }

    return items;
  }, [theme, toggleTheme, trackEvent, analyticsConsent, acceptAnalytics, declineAnalytics]);

  return (
    <AppShell title="Mais" description="Atalhos, conta e informações do projeto" backTo="/">
      <div className="mx-auto max-w-2xl space-y-5">
        <Section title={isAuthenticated ? 'Sua conta' : 'Conta'}>
          {identidade.map((item, index) => renderItem(item, `identidade-${index}`))}
        </Section>

        <Section title="Comunidade">
          {engajamento.map((item, index) => renderItem(item, `engajamento-${index}`))}
        </Section>

        <Section title="Preferências">
          {preferencias.map((item, index) => renderItem(item, `preferencias-${index}`))}
        </Section>

        <Section title="Sobre e legal">
          {sobreELegal.map((item, index) => renderItem(item, `sobre-legal-${index}`))}
        </Section>

        <section className="space-y-1">
          <header>
            <h2 className="text-sm font-semibold text-text-secondary">Como funciona</h2>
          </header>

          <div className="surface-card-sm flex items-center gap-3 bg-card p-4">
            <span className="flex size-7 shrink-0 items-center justify-center bg-success-bg text-success-text">
              <RefreshCw size={18} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text-primary">
                Última atualização dos dados
              </p>
              <p className="mt-0.5 text-xs text-text-secondary">
                {formatarUltimaAtualizacao(dataUpdatedAt)}
                {dataSource === 'source-fallback' && ' · usando dados locais de segurança'}
              </p>
            </div>
          </div>

          <div className="surface-card-sm bg-card p-4 text-sm text-text-secondary">
            <p className="mb-2 flex items-center gap-2 font-semibold text-text-primary">
              <Clock
                size={16}
                aria-hidden="true"
                className="text-brand-primary dark:text-brand-accent"
              />
              Frequência de atualização
            </p>
            <ul className="list-disc space-y-1 pl-5">
              <li>Previsões de chegada: a cada 15 segundos</li>
              <li>
                Posição de quem compartilha GPS: a cada 5 segundos em movimento, 30 segundos parado
              </li>
            </ul>
          </div>
        </section>
      </div>

      <footer className="pt-4 text-center">
        <a
          href="https://github.com/internorotas"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-text-secondary hover:text-text-primary transition-colors"
        >
          Desenvolvido com{' '}
          <Heart size={12} fill="currentColor" className="text-danger-solid" aria-hidden="true" />{' '}
          por Igor Martins
        </a>
        {appVersion && <p className="mt-0.5 text-xs text-text-tertiary">v{appVersion}</p>}
      </footer>
    </AppShell>
  );
}
