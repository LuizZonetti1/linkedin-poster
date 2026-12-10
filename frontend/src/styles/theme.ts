/**
 * Tema do LinkPost. As cores espelham as variáveis do Figma (coleção de cores:
 * `fundo/base`, `destaque/base` etc.); tamanhos, raios e espaçamentos vêm dos frames.
 * Nenhum componente usa cor, fonte ou espaçamento fora daqui.
 */
export const theme = {
  colors: {
    fundo: {
      base: '#0b0f14',
      superficie: '#131a22',
      campo: '#0f151c',
      chip: '#1a2430',
    },
    borda: {
      padrao: '#233040',
      sutil: '#1e2833',
    },
    texto: {
      principal: '#e6edf3',
      secundario: '#9aa7b4',
    },
    destaque: {
      base: '#a3e635',
      sobre: '#0b0f14',
    },
    neutro: {
      placeholder: '#233040',
    },
    sucesso: {
      fundo: '#1b2a12',
      texto: '#bef264',
    },
    aviso: {
      fundo: '#2a2310',
      borda: '#5c4a14',
      texto: '#fcd34d',
    },
    erro: {
      fundo: '#2a1416',
      borda: '#5c2328',
      texto: '#fda4af',
    },
    /**
     * Cartão "Como vai aparecer" (Figma 3:68): imita o feed claro do LinkedIn.
     * No Figma estas cores não são variáveis; ficam aqui para não haver cor solta.
     */
    previa: {
      fundo: '#ffffff',
      texto: '#101828',
      textoSecundario: '#475467',
      midia: '#e4e7ec',
      avatar: '#d0d5dd',
      /** Escurece a última imagem do mosaico, sob o "+N" das que não aparecem. */
      sobreposicao: 'rgba(16, 24, 40, 0.6)',
      textoSobreposicao: '#ffffff',
    },
  },

  fonts: {
    body: "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
    heading: "'Space Grotesk', 'Inter', system-ui, sans-serif",
  },

  fontWeights: {
    regular: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
  },

  /** Em rem, para respeitar o tamanho de fonte escolhido no navegador (base 16 px). */
  fontSizes: {
    xs: '0.75rem', // 12
    sm: '0.8125rem', // 13
    md: '0.875rem', // 14
    base: '0.9375rem', // 15
    lg: '1rem', // 16
    editor: '1.0625rem', // 17
    xl: '1.125rem', // 18
    '2xl': '1.25rem', // 20
    '3xl': '1.5rem', // 24
    '4xl': '2rem', // 32
  },

  lineHeights: {
    tight: 1.2,
    base: 1.5,
    relaxed: 1.55,
    editor: 1.6,
  },

  letterSpacings: {
    label: '0.06em',
  },

  radii: {
    sm: '6px',
    md: '10px',
    preview: '12px',
    lg: '14px',
    xl: '16px',
    pill: '999px',
  },

  /** Espaçamentos usados nos frames, em px, pela chave do próprio valor. */
  space: {
    2: '2px',
    4: '4px',
    6: '6px',
    8: '8px',
    10: '10px',
    12: '12px',
    14: '14px',
    16: '16px',
    18: '18px',
    20: '20px',
    22: '22px',
    24: '24px',
    28: '28px',
    32: '32px',
    40: '40px',
  },

  sizes: {
    logo: '28px',
    icon: '20px',
    iconSmall: '16px',
    control: '44px',
    input: '48px',
    controlLarge: '52px',
    tabBar: '64px',
    listItem: '80px',
    statusDot: '10px',
    avatar: '40px',
    removeIcon: '18px',
    thumbWidth: '56px',
    thumbHeight: '40px',
    thumbWidthMobile: '44px',
    thumbHeightMobile: '32px',
    /** Quadro de cada imagem anexada no Editor, quando o post tem imagens. */
    imageTile: '72px',
    imageTileMobile: '60px',
    tileRemove: '28px',
    previewMedia: '170px',
    previewMediaMax: '320px',
    /** Altura das imagens no mosaico da prévia: linha inteira, metade e um terço. */
    mosaicFull: '220px',
    mosaicHalf: '180px',
    mosaicThird: '120px',
    editorMinHeight: '260px',
    editorMinHeightMobile: '200px',
    previewWidth: '380px',
    /** Campo de data e hora do agendamento (RF19). */
    scheduleField: '320px',
    loginWidth: '400px',
    contentWidth: '960px',
    editorPageWidth: '1160px',
  },

  borderWidths: {
    thin: '1px',
    focus: '2px',
  },

  transitions: {
    fast: '120ms ease',
  },

  /** Abaixo de 768 px vale o layout do frame "Editor — celular". */
  queries: {
    mobile: '(max-width: 767px)',
  },
  media: {
    mobile: '@media (max-width: 767px)',
    desktop: '@media (min-width: 768px)',
    /** Abaixo disto a prévia do Editor sai da coluna lateral e vai para baixo. */
    narrow: '@media (max-width: 1099px)',
  },
} as const;

export type Theme = typeof theme;
