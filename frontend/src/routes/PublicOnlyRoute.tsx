import type { Location } from 'react-router-dom';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { paths } from './paths';

/** Login só para quem não entrou. Ao entrar, segue para a página pedida ou o Editor (UC01). */
export function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (isAuthenticated) {
    const from = (location.state as { from?: Location } | null)?.from;
    const target = from ? `${from.pathname}${from.search}${from.hash}` : paths.editor;
    return <Navigate to={target} replace />;
  }
  return <Outlet />;
}
