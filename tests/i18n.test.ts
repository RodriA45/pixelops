import { describe, it, expect } from 'vitest';
import { dictionaries, t } from '@/lib/i18n';

describe('i18n dictionaries', () => {
  it('has identical non-empty keys in es and en', () => {
    const esKeys = Object.keys(dictionaries.es).sort();
    const enKeys = Object.keys(dictionaries.en).sort();
    expect(esKeys).toEqual(enKeys);
    expect(esKeys.length).toBeGreaterThan(40);
    for (const key of esKeys) {
      const k = key as keyof typeof dictionaries.es;
      expect(dictionaries.es[k].trim().length).toBeGreaterThan(0);
      expect(dictionaries.en[k].trim().length).toBeGreaterThan(0);
    }
  });

  it('returns localized string via t()', () => {
    expect(t('es', 'mode.demo')).not.toEqual(t('en', 'mode.demo'));
    expect(t('es', 'app.brand')).toBe('PixelOps');
    expect(t('en', 'app.brand')).toBe('PixelOps');
  });
});
