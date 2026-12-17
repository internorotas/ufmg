import { ArrowUpRight, Bus, HandCoins, ShieldCheck, Sparkles } from 'lucide-react';
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AppShell } from '@/components/app/AppShell';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { useAnalytics } from '@/hooks/useAnalytics';
import { tenantConfig } from '@/tenants/tenantConfig';

function AboutLink({
  href,
  label,
  description,
  onClick,
}: {
  href: string;
  label: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className="flex min-h-11 items-center justify-between border-b border-card-border py-3 hover:underline text-left"
    >
      <div>
        <p className="text-sm font-semibold text-text-primary">{label}</p>
        <p className="mt-1 text-xs text-text-secondary">{description}</p>
      </div>
      <ArrowUpRight size={16} aria-hidden="true" className="text-text-tertiary" />
    </a>
  );
}

export function AboutPage() {
  const { trackEvent, trackPageView } = useAnalytics();

  useEffect(() => {
    trackPageView('/sobre');
  }, [trackPageView]);

  const handleExternalClick = (label: string) => {
    trackEvent({
      category: 'navigation',
      action: 'click_outbound_link',
      label,
    });
  };

  return (
    <AppShell title="Sobre">
      <div className="flex flex-col gap-5">
        <header className="max-w-2xl">
          <h2 className="text-xl font-semibold">Transparência do Interno Rotas</h2>
          <p className="mt-2 text-sm leading-6 text-text-secondary">
            Consulte linhas, horários e paradas de {tenantConfig.institutionName}. O GPS
            colaborativo ajuda a estimar a chegada dos ônibus.
          </p>
          <Link
            to="/ranking"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-primary dark:text-brand-accent hover:underline"
          >
            Ver ranking público
          </Link>
        </header>

        <section className="grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Bus size={18} aria-hidden="true" />
                Como consultar as linhas
              </CardTitle>
              <CardDescription>
                Consulte o mapa e os horários sem precisar entrar na sua conta.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-text-secondary">
              <p>
                Escolha uma linha para ver o trajeto ou abra Horários e itinerário para consultar as
                partidas e localizar uma parada no mapa.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <HandCoins size={18} aria-hidden="true" />
                Como o projeto se sustenta
              </CardTitle>
              <CardDescription>
                O projeto é sustentado por apoio comunitário voluntário e um único espaço reservado
                a parceiros.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-text-secondary">
              <div className="border-t border-card-border pt-3">
                <p className="font-semibold text-text-primary">Apoio pontual</p>
                <p className="mt-1">
                  Uma contribuição única, processada pelo Mercado Pago, para ajudar custos de
                  operação e manutenção.
                </p>
              </div>
              <div className="border-t border-card-border pt-3">
                <p className="font-semibold text-text-primary">Apoio mensal</p>
                <p className="mt-1">
                  Cobrança mensal automática processada pelo Mercado Pago, com cancelamento a
                  qualquer momento e sem desbloquear funcionalidades essenciais.
                </p>
              </div>
              <div className="border-t border-card-border pt-3">
                <p className="font-semibold text-text-primary">Parceiro institucional</p>
                <p className="mt-1">
                  Um espaço público rotulado como Parceiro, controlado pelo admin, sem scripts,
                  pixels, iframes ou rotação publicitária agressiva.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck size={18} aria-hidden="true" />
                Privacidade e limites do apoio financeiro
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-text-secondary">
              <div className="border-t border-card-border pt-3">
                <p className="font-semibold text-text-primary">sem anúncios intrusivos</p>
                <p className="mt-1">
                  Não usamos takeover de tela, autoplay, intersticial nem formatos que atrapalhem a
                  consulta de transporte.
                </p>
              </div>
              <div className="border-t border-card-border pt-3">
                <p className="font-semibold text-text-primary">sem tracking de terceiros</p>
                <p className="mt-1">
                  O espaço de Parceiro não injeta SDK externo, script, pixel ou iframe. O app só
                  registra analytics internos mínimos no clique.
                </p>
              </div>
              <div className="border-t border-card-border pt-3">
                <p className="font-semibold text-text-primary">
                  Funcionalidades essenciais gratuitas
                </p>
                <p className="mt-1">
                  Mapa, ETA, linhas, paradas e GPS colaborativo continuam disponíveis sem depender
                  de apoio financeiro.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles size={18} aria-hidden="true" />
                Links relevantes
              </CardTitle>
              <CardDescription>
                Referências oficiais do projeto, contato e código-fonte público.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {tenantConfig.publicRepositoryUrl ? (
                <AboutLink
                  href={tenantConfig.publicRepositoryUrl}
                  label="Repositório público"
                  description="Código do frontend, histórico e documentação pública do app."
                  onClick={() => handleExternalClick('Repositório público')}
                />
              ) : null}
              <AboutLink
                href="https://forms.gle/5e9MHq9pp1p8T5Px5"
                label="Contato e feedback"
                description="Canal para relato de problema, dúvida e retorno sobre o projeto."
                onClick={() => handleExternalClick('Contato e feedback')}
              />
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}
