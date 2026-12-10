import styled, { css } from 'styled-components';
import { visuallyHidden } from '../../styles/global';
import { pageTitle, surfaceCard } from '../../styles/mixins';

// Figma: Editor (3:13) e Editor — celular (3:194)
export const Container = styled.div`
  width: 100%;
  max-width: calc(${({ theme }) => theme.sizes.editorPageWidth} + 2 * ${({ theme }) => theme.space[32]});
  margin: 0 auto;
  padding: ${({ theme }) => `${theme.space[40]} ${theme.space[32]}`};

  ${({ theme }) => theme.media.mobile} {
    padding: ${({ theme }) => theme.space[20]};
  }
`;

export const Columns = styled.div`
  display: flex;
  align-items: flex-start;
  gap: ${({ theme }) => theme.space[32]};

  ${({ theme }) => theme.media.narrow} {
    flex-direction: column;
    align-items: stretch;
  }
`;

export const EditorColumn = styled.div`
  display: flex;
  flex: 1 0 0;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[16]};
  min-width: 0;

  ${({ theme }) => theme.media.mobile} {
    gap: ${({ theme }) => theme.space[14]};
  }
`;

export const PreviewColumn = styled.div`
  flex-shrink: 0;
  width: ${({ theme }) => theme.sizes.previewWidth};
  max-width: 100%;
`;

export const TitleRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: ${({ theme }) => `${theme.space[8]} ${theme.space[16]}`};
`;

export const Title = styled.h1`
  ${pageTitle}
`;

export const ConnectionInfo = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`;

export const Form = styled.form`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[14]};
`;

export const Fieldset = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[14]};
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

export const PostBox = styled.div<{ $invalid: boolean }>`
  ${surfaceCard}
  overflow: hidden;
  border-color: ${({ $invalid, theme }) =>
    $invalid ? theme.colors.erro.texto : theme.colors.borda.padrao};

  /* O foco do texto aparece na caixa inteira (RNF12) */
  &:has(textarea:focus-visible) {
    outline: ${({ theme }) => theme.borderWidths.focus} solid
      ${({ theme }) => theme.colors.destaque.base};
    outline-offset: 2px;
  }
`;

export const TextArea = styled.textarea`
  display: block;
  width: 100%;
  min-height: ${({ theme }) => theme.sizes.editorMinHeight};
  padding: ${({ theme }) => theme.space[24]};
  field-sizing: content;
  resize: vertical;
  background: transparent;
  border: 0;
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.editor};
  line-height: ${({ theme }) => theme.lineHeights.editor};

  &::placeholder {
    color: ${({ theme }) => theme.colors.texto.secundario};
  }

  /* A borda da caixa já mostra o foco */
  &:focus-visible {
    outline: none;
  }

  ${({ theme }) => theme.media.mobile} {
    min-height: ${({ theme }) => theme.sizes.editorMinHeightMobile};
    padding: ${({ theme }) => theme.space[16]};
    font-size: ${({ theme }) => theme.fontSizes.lg};
    line-height: ${({ theme }) => theme.lineHeights.relaxed};
  }
`;

export const AttachmentArea = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[8]};
  padding: ${({ theme }) => `0 ${theme.space[24]} ${theme.space[16]}`};

  ${({ theme }) => theme.media.mobile} {
    padding: ${({ theme }) => `0 ${theme.space[12]} ${theme.space[12]}`};
  }
`;

// Figma: Arquivo anexado (3:38)
export const Attached = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[12]};
  padding: ${({ theme }) => `${theme.space[8]} ${theme.space[8]} ${theme.space[8]} ${theme.space[12]}`};
  background: ${({ theme }) => theme.colors.fundo.campo};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.padrao};
  border-radius: ${({ theme }) => theme.radii.md};

  ${({ theme }) => theme.media.mobile} {
    gap: ${({ theme }) => theme.space[10]};
    padding: ${({ theme }) => `${theme.space[6]} ${theme.space[4]} ${theme.space[6]} ${theme.space[10]}`};
  }
`;

export const Thumb = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: ${({ theme }) => theme.sizes.thumbWidth};
  height: ${({ theme }) => theme.sizes.thumbHeight};
  overflow: hidden;
  background: ${({ theme }) => theme.colors.neutro.placeholder};
  border-radius: ${({ theme }) => theme.radii.sm};
  color: ${({ theme }) => theme.colors.texto.secundario};

  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  svg {
    width: ${({ theme }) => theme.sizes.icon};
    height: ${({ theme }) => theme.sizes.icon};
  }

  ${({ theme }) => theme.media.mobile} {
    width: ${({ theme }) => theme.sizes.thumbWidthMobile};
    height: ${({ theme }) => theme.sizes.thumbHeightMobile};
  }
`;

export const FileName = styled.p`
  flex: 1 0 0;
  min-width: 0;
  overflow: hidden;
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.md};
  line-height: ${({ theme }) => theme.lineHeights.tight};
  text-overflow: ellipsis;
  white-space: nowrap;

  ${({ theme }) => theme.media.mobile} {
    font-size: ${({ theme }) => theme.fontSizes.sm};
  }
`;

// Várias imagens: um quadro para cada, e um quadro para somar mais
export const ImageGrid = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: ${({ theme }) => theme.space[8]};
  margin: 0;
  padding: 0;
  list-style: none;
`;

const tileSize = css`
  width: ${({ theme }) => theme.sizes.imageTile};
  height: ${({ theme }) => theme.sizes.imageTile};
  border-radius: ${({ theme }) => theme.radii.md};

  ${({ theme }) => theme.media.mobile} {
    width: ${({ theme }) => theme.sizes.imageTileMobile};
    height: ${({ theme }) => theme.sizes.imageTileMobile};
  }
`;

export const ImageTile = styled.li`
  ${tileSize}
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  background: ${({ theme }) => theme.colors.neutro.placeholder};
  color: ${({ theme }) => theme.colors.texto.secundario};

  /* Sem overflow: hidden no quadro, para não cortar o foco do botão de remover */
  img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    border-radius: inherit;
  }

  & > svg {
    width: ${({ theme }) => theme.sizes.icon};
    height: ${({ theme }) => theme.sizes.icon};
  }
`;

export const TileRemove = styled.button`
  position: absolute;
  top: ${({ theme }) => theme.space[4]};
  right: ${({ theme }) => theme.space[4]};
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => theme.sizes.tileRemove};
  height: ${({ theme }) => theme.sizes.tileRemove};
  padding: 0;
  background: ${({ theme }) => theme.colors.fundo.base};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.padrao};
  border-radius: ${({ theme }) => theme.radii.pill};
  color: ${({ theme }) => theme.colors.texto.principal};

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.texto.secundario};
  }

  svg {
    width: ${({ theme }) => theme.sizes.iconSmall};
    height: ${({ theme }) => theme.sizes.iconSmall};
  }
`;

export const AddTile = styled.button`
  ${tileSize}
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  background: transparent;
  border: ${({ theme }) => theme.borderWidths.thin} dashed
    ${({ theme }) => theme.colors.borda.padrao};
  color: ${({ theme }) => theme.colors.texto.secundario};
  transition:
    background ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.fundo.chip};
    color: ${({ theme }) => theme.colors.texto.principal};
  }

  svg {
    width: ${({ theme }) => theme.sizes.icon};
    height: ${({ theme }) => theme.sizes.icon};
  }
`;

export const AttachmentSummary = styled.p`
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-variant-numeric: tabular-nums;
`;

export const LinkInput = styled.input`
  flex: 1 0 0;
  min-width: 0;
  height: ${({ theme }) => theme.sizes.control};
  padding: 0 ${({ theme }) => theme.space[4]};
  background: transparent;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.sm};
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.md};

  &::placeholder {
    color: ${({ theme }) => theme.colors.texto.secundario};
  }
`;

export const IconButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: ${({ theme }) => theme.sizes.control};
  height: ${({ theme }) => theme.sizes.control};
  padding: 0;
  background: transparent;
  border: 0;
  border-radius: ${({ theme }) => theme.radii.md};
  color: ${({ theme }) => theme.colors.texto.secundario};

  &:hover:not(:disabled) {
    color: ${({ theme }) => theme.colors.texto.principal};
  }

  svg {
    width: ${({ theme }) => theme.sizes.removeIcon};
    height: ${({ theme }) => theme.sizes.removeIcon};
  }
`;

// Figma: Barra de ações (3:44)
export const ActionBar = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[8]};
  padding: ${({ theme }) => `${theme.space[12]} ${theme.space[16]}`};
  border-top: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.padrao};

  ${({ theme }) => theme.media.mobile} {
    padding: ${({ theme }) => `${theme.space[10]} ${theme.space[12]}`};
  }
`;

// Figma: Anexar imagem / vídeo / link (3:45); ativo com fundo/chip e borda de destaque
export const AttachButton = styled.button`
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: ${({ theme }) => theme.sizes.control};
  height: ${({ theme }) => theme.sizes.control};
  padding: 0;
  background: transparent;
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.padrao};
  border-radius: ${({ theme }) => theme.radii.md};
  color: ${({ theme }) => theme.colors.texto.secundario};
  transition:
    background ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.fundo.chip};
    color: ${({ theme }) => theme.colors.texto.principal};
  }

  &[aria-pressed='true'] {
    background: ${({ theme }) => theme.colors.fundo.chip};
    border-color: ${({ theme }) => theme.colors.destaque.base};
    color: ${({ theme }) => theme.colors.destaque.base};
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }

  svg {
    width: ${({ theme }) => theme.sizes.icon};
    height: ${({ theme }) => theme.sizes.icon};
  }
`;

export const Spacer = styled.div`
  flex: 1 0 0;
  min-width: 0;
`;

export const Counter = styled.p<{ $over: boolean }>`
  flex-shrink: 0;
  color: ${({ $over, theme }) => ($over ? theme.colors.erro.texto : theme.colors.texto.secundario)};
  font-size: ${({ theme }) => theme.fontSizes.sm};
  font-variant-numeric: tabular-nums;
  font-weight: ${({ $over, theme }) =>
    $over ? theme.fontWeights.semibold : theme.fontWeights.regular};
  white-space: nowrap;

  ${({ theme }) => theme.media.mobile} {
    font-size: ${({ theme }) => theme.fontSizes.xs};
  }
`;

// Figma: Visibilidade (3:58), um select nativo com aparência de pílula
export const VisibilityField = styled.div<{ $grow: boolean }>`
  position: relative;
  display: flex;
  flex: ${({ $grow }) => ($grow ? '1 0 0' : '0 0 auto')};
  min-width: 0;

  svg {
    position: absolute;
    top: 50%;
    right: ${({ theme }) => theme.space[14]};
    width: ${({ theme }) => theme.sizes.iconSmall};
    height: ${({ theme }) => theme.sizes.iconSmall};
    color: ${({ theme }) => theme.colors.texto.secundario};
    transform: translateY(-50%);
    pointer-events: none;
  }
`;

export const HiddenLabel = styled.label`
  ${visuallyHidden}
`;

export const Select = styled.select<{ $tall: boolean }>`
  width: 100%;
  height: ${({ $tall, theme }) => ($tall ? theme.sizes.input : theme.sizes.control)};
  padding: ${({ theme }) => `0 ${theme.space[40]} 0 ${theme.space[16]}`};
  appearance: none;
  background: ${({ theme }) => theme.colors.fundo.chip};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ theme }) => theme.colors.borda.padrao};
  border-radius: ${({ theme }) => theme.radii.pill};
  color: ${({ theme }) => theme.colors.texto.principal};
  font-size: ${({ theme }) => theme.fontSizes.md};
  font-weight: ${({ theme }) => theme.fontWeights.medium};
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

// Figma: Opções (3:230), só no celular
export const MobileOptions = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space[10]};

  & > button {
    flex: 1 0 0;
    min-width: 0;
    min-height: ${({ theme }) => theme.sizes.input};
  }
`;

export const FieldError = styled.p`
  color: ${({ theme }) => theme.colors.erro.texto};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`;

export const Progress = styled.p`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[8]};
  color: ${({ theme }) => theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.sm};
`;

export const HiddenInput = styled.input`
  display: none;
`;

// RF19: publicar agora ou agendar. Figma: Opção de publicação (14:119), no Editor
// (3:13), no Editor — celular (3:194) e, com o campo de data e hora, no Editor — agendar (15:133).
export const WhenGroup = styled.fieldset`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space[12]};
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
`;

export const WhenLegend = styled.legend`
  ${visuallyHidden}
`;

export const WhenOptions = styled.div`
  display: flex;
  gap: ${({ theme }) => theme.space[8]};
`;

export const WhenOption = styled.label<{ $checked: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ theme }) => theme.space[8]};
  height: ${({ theme }) => theme.sizes.control};
  padding: 0 ${({ theme }) => theme.space[16]};
  background: ${({ $checked, theme }) => ($checked ? theme.colors.fundo.chip : 'transparent')};
  border: ${({ theme }) => theme.borderWidths.thin} solid
    ${({ $checked, theme }) => ($checked ? theme.colors.destaque.base : theme.colors.borda.padrao)};
  border-radius: ${({ theme }) => theme.radii.pill};
  color: ${({ $checked, theme }) =>
    $checked ? theme.colors.texto.principal : theme.colors.texto.secundario};
  font-size: ${({ theme }) => theme.fontSizes.md};
  font-weight: ${({ theme }) => theme.fontWeights.medium};
  cursor: pointer;
  transition:
    background ${({ theme }) => theme.transitions.fast},
    color ${({ theme }) => theme.transitions.fast};

  input {
    ${visuallyHidden}
  }

  /* O rádio fica escondido; o foco aparece no rótulo (RNF12) */
  &:has(input:focus-visible) {
    outline: ${({ theme }) => theme.borderWidths.focus} solid
      ${({ theme }) => theme.colors.destaque.base};
    outline-offset: 2px;
  }

  &:hover {
    color: ${({ theme }) => theme.colors.texto.principal};
  }

  &:has(input:disabled) {
    opacity: 0.5;
    cursor: not-allowed;
  }

  svg {
    width: ${({ theme }) => theme.sizes.iconSmall};
    height: ${({ theme }) => theme.sizes.iconSmall};
    color: ${({ $checked, theme }) =>
      $checked ? theme.colors.destaque.base : theme.colors.texto.secundario};
  }
`;

export const WhenField = styled.div`
  width: 100%;
  max-width: ${({ theme }) => theme.sizes.scheduleField};

  /* Ícone e calendário nativos do datetime-local no tema escuro */
  input {
    color-scheme: dark;
  }
`;
