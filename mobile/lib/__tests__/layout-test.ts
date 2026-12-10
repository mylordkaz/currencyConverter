import { describe, expect, it } from '@jest/globals';
import { paneLayout } from '@/lib/layout';

const noInsets = { left: 0, right: 0 };
const duoColumn = { left: 0, right: 84 };

describe('paneLayout', () => {
  it('stacks on phone widths and the folded Duo front screen', () => {
    expect(paneLayout(393, noInsets)).toEqual({ isWide: false, gutter: 16, leftWidth: 0, gap: 0 });
    expect(paneLayout(440, duoColumn)).toEqual({ isWide: false, gutter: 16, leftWidth: 0, gap: 0 });
  });

  it('measures the breakpoint on the width left after the sensor column', () => {
    expect(paneLayout(680, duoColumn).isWide).toBe(false);
    expect(paneLayout(684, duoColumn).isWide).toBe(true);
  });

  it('puts the page boundary at the window center regardless of the sensor column', () => {
    // 900 / 2 = 450 from the window edge, minus the 32 gutter and half the 40 gap.
    expect(paneLayout(900, noInsets)).toEqual({ isWide: true, gutter: 32, leftWidth: 398, gap: 40 });
    expect(paneLayout(900, duoColumn)).toEqual({ isWide: true, gutter: 32, leftWidth: 398, gap: 40 });
    expect(paneLayout(900, { left: 20, right: 0 }).leftWidth).toBe(378);
  });
});
