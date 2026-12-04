import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import * as S from './styles';

type CommonProps = {
  children: ReactNode;
  /** `menu`: item do cabeçalho (desktop). `tab`: aba da barra inferior (celular). */
  variant?: S.MenuItemVariant;
  icon?: LucideIcon;
};

type LinkProps = CommonProps & {
  to: string;
  /** Só fica ativo na rota exata (para a rota "/"). */
  end?: boolean;
};

type ActionProps = CommonProps & {
  onClick: () => void;
};

export type MenuItemProps = LinkProps | ActionProps;

/** Item de navegação: link com estado ativo (aria-current) ou ação, como Sair. */
export function MenuItem(props: MenuItemProps) {
  const { children, variant = 'menu', icon: Icon } = props;
  const content = (
    <>
      {Icon && <Icon aria-hidden="true" />}
      {children}
    </>
  );

  if ('to' in props) {
    return (
      <S.LinkItem to={props.to} end={props.end} $variant={variant}>
        {content}
      </S.LinkItem>
    );
  }

  return (
    <S.ButtonItem type="button" onClick={props.onClick} $variant={variant}>
      {content}
    </S.ButtonItem>
  );
}
