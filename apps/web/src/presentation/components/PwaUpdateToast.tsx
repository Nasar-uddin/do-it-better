import { useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Button } from './ui/button.tsx';

export function PwaUpdateToast() {
  const [isUpdating, setIsUpdating] = useState(false);

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.error('Service worker registration failed:', error);
    },
  });

  if (!needRefresh) {
    return null;
  }

  const handleReload = () => {
    setIsUpdating(true);
    void updateServiceWorker(true).catch((error) => {
      console.error('Service worker update failed:', error);
      setIsUpdating(false);
    });
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-card-foreground shadow-lg"
    >
      <RefreshCw
        className={
          isUpdating
            ? 'h-4 w-4 shrink-0 animate-spin text-primary'
            : 'h-4 w-4 shrink-0 text-primary'
        }
        aria-hidden="true"
      />
      <span className="font-medium">New version available</span>
      <Button
        size="sm"
        disabled={isUpdating}
        onClick={handleReload}
        className="h-7 px-2.5"
      >
        {isUpdating ? 'Reloading…' : 'Reload'}
      </Button>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Dismiss update notification"
        onClick={() => setNeedRefresh(false)}
        className="h-7 w-7 text-muted-foreground"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
    </div>
  );
}
