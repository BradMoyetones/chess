import { DEFAULT_THEME, type BoardTheme, type PieceSet } from '@chess-fw/board'
import { STANDARD } from '@chess-fw/board'

const rhos = { author: 'RhosGFX', license: 'CC0-1.0' }

export const PIECE_SETS: readonly PieceSet[] = [
  { id: 'rhosgfx-outline', name: 'Rhos contorno', ...rhos, url: '/themes/pieces/rhosgfx-outline/{c}{Role}.svg' },
  { id: 'rhosgfx-wood-outline', name: 'Rhos madera contorno', ...rhos, url: '/themes/pieces/rhosgfx-wood-outline/{c}{Role}.svg' },
]

const image = (color: string): BoardTheme => ({
  id: `rhosgfx-${color}`,
  name: `Rhos ${color}`,
  ...rhos,
  surface: { kind: 'image', src: `/themes/boards/rhosgfx-${color}.svg`, geometry: STANDARD },
})

export const BOARD_THEMES: readonly BoardTheme[] = [
  DEFAULT_THEME,
  { id: 'slate', name: 'Slate', surface: { kind: 'colors', light: '#dee3e6', dark: '#8ca2ad' } },
  image('blue'),
  image('brown'),
  image('green'),
]
