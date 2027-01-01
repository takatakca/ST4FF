// Said on a screen that keeps showing what ST4FF holds while Clover cannot be read: without it, nobody knows why the
// names are gone.
import { Retry } from './Retry';
import { pick, type Lang } from '@/lib/core/i18n';
import { appTimeZone } from '@/lib/core/time';
import { say } from '@/lib/domain/errors';

export function RosterDown({ lang, error }: { lang: Lang; error: string }) {
  const why = say(lang, error);
  return <Retry lang={lang} wait={/429/.test(error) ? 30 : 0} at={new Date().toLocaleTimeString(lang === 'en' ? 'en-CA' : 'fr-CA', { timeZone: appTimeZone() })}
    text={`${why} ${pick(lang, 'Les noms des employés manquent ; ce qui est affiché vient de ST4FF.', 'Employee names are missing; what is shown comes from ST4FF.')}`} />;
}
