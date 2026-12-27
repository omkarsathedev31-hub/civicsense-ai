import { describe, expect, it } from 'vitest';
import { ago, aiMethod, deadline, duration, percent } from './format.js';

const now = Date.parse('2026-01-10T00:00:00Z');
describe('format', () => {
  it('says so when there is no data instead of showing 0', () => { expect(duration(null)).toBe('No data yet'); expect(percent(null)).toBe('No data yet'); expect(percent(0)).toBe('0%'); });
  it('formats durations', () => { expect([duration(0.5), duration(5), duration(72)]).toEqual(['30 min', '5 h', '3 days']); });
  it('formats deadlines and ages', () => { expect(deadline('2026-01-12T00:00:00Z', now)).toBe('2 days left'); expect(deadline('2026-01-09T21:00:00Z', now)).toBe('3 h overdue'); expect(ago('2026-01-10T00:00:00Z', now)).toBe('just now'); });
  it('names the fallback method honestly', () => { expect(aiMethod('fallback:multilingual-keyword-rules + model:clip-vit-b32-zero-shot')).toBe('built-in keyword rules (fallback, not a trained model); CLIP image model (zero-shot)'); });
});
