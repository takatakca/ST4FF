import { describe, expect, it } from 'vitest';
import { plainWords } from '../lib/domain/plain-words';
import { inWords, spoken } from '../lib/domain/spoken';

const req = (lang: string, accept = 'application/json') => new Request('http://x/', { headers: { cookie: `lang=${lang}`, accept } });

describe('shared refusals in the person’s language', () => {
  it('translates what the shared layer says, keeps English and unknown messages', () => {
    expect(inWords('fr', 'Your role (Employee) cannot do this; Admin or higher can. The owner can change it in Account → Authorized actions.')).toContain('Votre rôle (Employé)');
    expect(inWords('fr', 'Not signed in: open the app from your Clover dashboard.')).toContain('plus connecté');
    expect(inWords('en', 'Not signed in: x')).toBe('Not signed in: x');
    expect(inWords('fr', 'Déjà en français.')).toBe('Déjà en français.');
  });
  it('says a broken server in words, without the detail, and in plain text for a link', async () => {
    const broken = spoken(async () => { throw new Error('secret detail'); });
    const res = await broken(req('fr'));
    expect(res.status).toBe(500);
    expect(JSON.stringify(await res.json())).not.toContain('secret');
    expect((await broken(req('fr', 'text/html'))).headers.get('content-type')).toContain('text/plain');
  });
});

describe('browser jargon on the shared form', () => {
  it('is replaced; ordinary messages are kept', () => {
    for (const raw of ['Failed to fetch', 'Load failed', 'HTTP 502']) for (const l of ['fr', 'en'] as const) expect(plainWords(l, raw)).not.toMatch(/fetch|HTTP|Load failed/);
    expect(plainWords('fr', 'Message : de 1 à 500 caractères.')).toBe('Message : de 1 à 500 caractères.');
  });
});
