import { BoardPinoutSpec, PinCategory } from './pinout-data';
import { USER_BOARD_PHOTOS } from './user-board-photos';
import { USER_PINOUT_SVGS } from './user-pinout-svgs';

export type FilterKind = 'all' | PinCategory;
export type BoardViewMode = 'pinout' | 'photo';

/**
 * Renders the user-provided pinout SVG diagram or realistic board photo.
 */
export function renderBoardDiagramSvg(
  board: BoardPinoutSpec,
  _activeFilter: FilterKind,
  _selectedPin: string | undefined,
  viewMode: BoardViewMode = 'pinout'
): string {
  if (viewMode === 'photo') {
    const photoSrc = USER_BOARD_PHOTOS[board.id];
    if (photoSrc) {
      return `<img src="${photoSrc}" alt="${board.name}" class="bare-board-photo" />`;
    }
  }
  const rawSvg = USER_PINOUT_SVGS[board.id];
  if (!rawSvg) {
    return `<div style="padding:16px;text-align:center;">No SVG diagram available for ${board.name}</div>`;
  }
  return rawSvg.replace(
    /<svg\b([^>]*)>/,
    (_m, attrs: string) =>
      `<svg${attrs.replace(/\s+(width|height)="[^"]*"/g, '')} class="bare-board-svg">`
  );
}
