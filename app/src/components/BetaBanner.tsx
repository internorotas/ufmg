import { useCallback, useState } from 'react';
import { SystemBanner } from './SystemBanner';

const STORAGE_KEY = 'beta_banner_dismissed';

function isDismissed(): boolean {
  try {
    return sessionStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function BetaBanner() {
  const [dismissed, setDismissed] = useState(isDismissed);

  const handleDismiss = useCallback(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setDismissed(true);
  }, []);

  if (dismissed) return null;

  return (
    <SystemBanner
      variant="warning"
      role="status"
      className="mb-0 rounded-none border-x-0 border-t-0 py-0"
      onDismiss={handleDismiss}
      description="Versão beta. O serviço pode oscilar."
    />
  );
}
