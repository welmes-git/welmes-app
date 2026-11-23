import { useEffect, startTransition } from 'react';
import { useStore } from '../store/useStore';
import { startClientLanguageDetection } from '../i18n';

// Commit inside the route Suspense boundary before applying saved preferences.
export default function ClientPreferences() {
  useEffect(() => {
    startTransition(() => {
      void useStore.persist.rehydrate();
      startClientLanguageDetection();
    });
  }, []);
  return null;
}
