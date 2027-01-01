// A planned break said next to a shift. Display only.
import type { Lang } from '../core/i18n';

export const pauseLabel = (lang: Lang, pause: { from: string; minutes: number }) => `${lang === 'en' ? 'break' : 'pause'} ${pause.from} (${pause.minutes} min)`;
