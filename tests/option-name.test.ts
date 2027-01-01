import { describe, expect, it } from 'vitest';
import { optionMark, optionName, withoutMark } from '../lib/domain/option-name';

describe('a name in a dropdown', () => {
  it('puts the namesake number first and leaves other names alone', () => {
    expect([optionName('Emile Un (#0003)'), optionName('Emile Un'), optionName('Cuisine (soir)')]).toEqual(['#0003 Emile Un', 'Emile Un', 'Cuisine (soir)']);
    expect([optionMark('Emile Un (#0003)'), optionMark('Emile Un'), withoutMark('Emile Un (#0003)')]).toEqual(['#0003 · ', '', 'Emile Un']);
  });
});
