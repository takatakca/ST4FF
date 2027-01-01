import { describe, expect, it } from 'vitest';
import { keptFileName } from '../lib/domain/field-limits';

describe('the name a joined file keeps', () => {
  it('is cut to 60 characters, cleaned, and ends as its content says', () => {
    expect(keptFileName('a'.repeat(80) + '.pdf', 'application/pdf')).toBe('a'.repeat(60) + '.pdf');
    expect([keptFileName('Horaire (été) #2.jpeg', 'image/jpeg'), keptFileName('!!!.png', 'image/png'), keptFileName('plan.png', 'image/png')]).toEqual(['Horaire été 2.jpg', 'fichier.png', 'plan.png']);
  });
});
