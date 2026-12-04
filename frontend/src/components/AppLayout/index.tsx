import { Clock, PenLine, UserRound } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useLinkedInStatus } from '../../hooks/useLinkedInStatus';
import { connectionSummary, expiryWarning } from '../../lib/linkedinStatus';
import { paths } from '../../routes/paths';
import { Alert } from '../Alert';
import { Logo } from '../Logo';
import { MenuItem } from '../MenuItem';
import * as S from './styles';

/**
 * Layout comum das telas logadas: menu (Escrever, Histórico, Conta, Sair), aviso de
 * expiração da conexão em todas as telas (RF06, UC03 A2) e abas no celular.
 */
export function AppLayout() {
  const { signOut } = useAuth();
  const { linkedin } = useLinkedInStatus();
  const location = useLocation();

  const warning = linkedin ? expiryWarning(linkedin) : null;
  // Na Conta o aviso já aparece no cartão da conexão.
  const showBanner = warning !== null && location.pathname !== paths.account;

  return (
    <S.Page>
      <S.SkipLink href="#conteudo">Pular para o conteúdo</S.SkipLink>

      <S.Header>
        <S.LogoLink to={paths.editor} aria-label="LinkPost: ir para Escrever">
          <Logo />
        </S.LogoLink>

        <S.DesktopNav aria-label="Menu principal">
          <ul>
            <li>
              <MenuItem to={paths.editor} end>
                Escrever
              </MenuItem>
            </li>
            <li>
              <MenuItem to={paths.history}>Histórico</MenuItem>
            </li>
            <li>
              <MenuItem to={paths.account}>Conta</MenuItem>
            </li>
            <li>
              <MenuItem onClick={signOut}>Sair</MenuItem>
            </li>
          </ul>
        </S.DesktopNav>

        {linkedin && <S.MobileStatus>{connectionSummary(linkedin, true)}</S.MobileStatus>}
      </S.Header>

      {showBanner && linkedin && (
        <S.Banner>
          <Alert
            variant={linkedin.status === 'EXPIRED' ? 'error' : 'warning'}
            action={<Link to={paths.account}>Reconectar</Link>}
          >
            {warning}
          </Alert>
        </S.Banner>
      )}

      <S.Main id="conteudo" tabIndex={-1}>
        <Outlet />
      </S.Main>

      <S.MobileTabs aria-label="Menu principal">
        <ul>
          <li>
            <MenuItem variant="tab" icon={PenLine} to={paths.editor} end>
              Escrever
            </MenuItem>
          </li>
          <li>
            <MenuItem variant="tab" icon={Clock} to={paths.history}>
              Histórico
            </MenuItem>
          </li>
          <li>
            <MenuItem variant="tab" icon={UserRound} to={paths.account}>
              Conta
            </MenuItem>
          </li>
        </ul>
      </S.MobileTabs>
    </S.Page>
  );
}
