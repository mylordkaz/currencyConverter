import type { EdgeInsets } from 'react-native-safe-area-context';

// Content at least this wide (the unfolded iPhone Duo) is split at the hinge like a book.
export const WIDE_BREAKPOINT = 600;
// Horizontal padding of the screen content: roomier on the unfolded screen, where the pages are wide.
const PHONE_GUTTER = 16;
const WIDE_GUTTER = 32;
// Space kept clear around the hinge.
const HINGE_GAP = 40;

export interface PaneLayout {
  isWide: boolean;
  // Horizontal padding of the screen content.
  gutter: number;
  // Width of the left page (the list) measured inside the content gutter; 0 when stacked.
  leftWidth: number;
  // Space between the two pages, centered on the hinge; 0 when stacked.
  gap: number;
}

/** Stacked below the breakpoint; above it the pages meet at the window center, where the hinge is. */
export function paneLayout(windowWidth: number, insets: Pick<EdgeInsets, 'left' | 'right'>): PaneLayout {
  const contentWidth = windowWidth - insets.left - insets.right;
  if (contentWidth < WIDE_BREAKPOINT) return { isWide: false, gutter: PHONE_GUTTER, leftWidth: 0, gap: 0 };
  const leftWidth = Math.round(windowWidth / 2 - insets.left - WIDE_GUTTER - HINGE_GAP / 2);
  return { isWide: true, gutter: WIDE_GUTTER, leftWidth, gap: HINGE_GAP };
}
