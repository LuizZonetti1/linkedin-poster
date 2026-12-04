import { useContext } from 'react';
import { LinkedInStatusContext } from '../contexts/LinkedInStatusContext';

export function useLinkedInStatus() {
  const context = useContext(LinkedInStatusContext);
  if (!context) {
    throw new Error('useLinkedInStatus precisa estar dentro de <LinkedInStatusProvider>');
  }
  return context;
}
