import { describe, expect, it } from 'vitest';
import { optionNames } from '../lib/domain/option-name';

const all = ['Emile Un (#0003)', 'Emile Un (#0004)', 'Marie-Christine Tremblay', 'Marie-Christine Gagnon', 'Marie Roy', 'Marie Rousseau', 'Gaston Un', 'Employé retiré (#ME16)'];
const n = optionNames(all);

describe('a name in a dropdown', () => {
  it('puts the namesake number first', () => {
    expect([n.name('Emile Un (#0003)'), n.line('Emile Un (#0004)', '09:00'), n.line('Employé retiré (#ME16)', '09:00')]).toEqual(['#0003 Emile Un', '#0004 · 09:00 · Emile Un', '#ME16 · 09:00 · Employé retiré']);
  });
  it('tags different names that begin alike, only where the line is too short for them', () => {
    expect([n.line('Marie-Christine Tremblay', '09:00'), n.line('Marie-Christine Gagnon', '09:00')]).toEqual(['MCT · 09:00 · Marie-Christine Tremblay', 'MCG · 09:00 · Marie-Christine Gagnon']);
    expect([n.line('Marie Roy', '09:00'), n.line('Marie Rousseau', '09:00')]).toEqual(['M.Roy · 09:00 · Marie Roy', 'M.Rou · 09:00 · Marie Rousseau']);
    expect([n.line('Gaston Un', '09:00'), n.name('Gaston Un'), n.name('Marie Roy'), n.name('Marie-Christine Gagnon')]).toEqual(['09:00 · Gaston Un', 'Gaston Un', 'Marie Roy', 'Marie-Christine Gagnon']);
  });
});
