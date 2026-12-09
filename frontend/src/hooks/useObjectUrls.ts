import { useEffect, useRef, useState } from 'react';

const EMPTY = new Map<File, string>();

/**
 * URLs locais para mostrar os arquivos escolhidos na prévia, por arquivo. Cada
 * um mantém a sua URL enquanto estiver na lista (somar ou tirar imagens não
 * recarrega as outras); ao sair dela, ou ao sair da tela, a URL é liberada.
 * `files` precisa manter a mesma referência enquanto não muda.
 */
export function useObjectUrls(files: readonly File[]): ReadonlyMap<File, string> {
  const current = useRef(EMPTY);
  const [urls, setUrls] = useState(EMPTY);

  useEffect(() => {
    const previous = current.current;
    const next = new Map<File, string>();
    for (const file of files) {
      next.set(file, previous.get(file) ?? URL.createObjectURL(file));
    }
    for (const [file, url] of previous) {
      if (!next.has(file)) URL.revokeObjectURL(url);
    }
    current.current = next;
    setUrls(next);
  }, [files]);

  useEffect(
    () => () => {
      for (const url of current.current.values()) URL.revokeObjectURL(url);
      current.current = EMPTY;
    },
    [],
  );

  return urls;
}
