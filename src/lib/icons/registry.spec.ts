import { describe, expect, it } from 'vitest';
import { RAW, ICONS, pathOf } from './registry';

describe('icon registry', () => {
	it('every icon (outline and fill) is a single path in the 0 -960 960 960 viewBox', () => {
		for (const [name, variants] of Object.entries(RAW)) {
			for (const svg of variants) {
				expect(svg.match(/<path/g)?.length, name).toBe(1);
				expect(svg, name).toContain('viewBox="0 -960 960 960"');
			}
		}
	});

	it('parses a non-empty d for every icon', () => {
		for (const [name, [o, f]] of Object.entries(ICONS)) {
			expect(o.length, name).toBeGreaterThan(10);
			expect(f.length, name).toBeGreaterThan(10);
		}
	});

	it('pathOf rejects an svg without a path', () => {
		expect(() => pathOf('<svg></svg>')).toThrow();
	});
});
