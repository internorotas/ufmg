const saoPauloCalendar = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Temporada de 2026, em dias civis de Belo Horizonte. */
export function isChristmasSeason(now: Date): boolean {
  const parts = saoPauloCalendar.formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value);
  const day = part('year') * 10000 + part('month') * 100 + part('day');
  return day >= 20261215 && day <= 20270106;
}

export const christmasThemeEnabled = isChristmasSeason(new Date());

export function applyChristmasDocumentTheme(): void {
  if (!christmasThemeEnabled) return;
  document.documentElement.dataset.season = 'christmas';
  const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeColor) themeColor.content = '#b31535';
  for (const icon of document.querySelectorAll<HTMLLinkElement>('link[rel="icon"]')) {
    icon.href = `${import.meta.env.BASE_URL}logo-natal_Icone.svg`;
    icon.type = 'image/svg+xml';
    icon.setAttribute('sizes', 'any');
  }
}
