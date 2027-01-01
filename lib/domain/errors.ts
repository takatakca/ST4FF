// ST4FF error messages in the person's language. The domain functions keep answering in English (tests and logs);
// the API routes and screens translate what a person reads. An unknown message is shown as it is.
import { langFrom, type Lang } from '../core/i18n';

const FR: Record<string, string> = {
  'This merchant is read-only.': 'Ce commerce est en lecture seule.',
  'Dates are not valid (the end cannot be before the start).': 'Dates non valides (la fin ne peut pas précéder le début).',
  'Employee is not active in Clover.': 'Cet employé n’est pas actif dans Clover.',
  'This employee already has time off on some of these days.': 'Cet employé a déjà un congé sur une partie de ces jours.',
  'Could not read Clover employees.': 'Impossible de lire les employés dans Clover.',
  'Could not read Clover shifts.': 'Impossible de lire les quarts dans Clover.',
  'Unknown employee.': 'Employé inconnu.',
  'Wage: 0 to 500 $ / hour.': 'Taux : de 0 à 500 $ l’heure.',
  'Choose an employee.': 'Choisissez un employé.',
  'Date is not valid.': 'Date non valide.',
  'This shift is already planned.': 'Ce quart est déjà prévu.',
  'Position: 1 to 60 characters.': 'Poste : de 1 à 60 caractères.',
  'Choose the hours of the position.': 'Choisissez l’horaire du poste.',
  'Details: 500 characters at most.': 'Détails : 500 caractères au plus.',
  'Choose at most 200 people, or tick nobody to reach the whole team.': 'Cochez 200 personnes au plus, ou personne pour écrire à toute l’équipe.',
  'There are already 20 postings: remove one first.': 'Il y a déjà 20 annonces : retirez-en une.',
  'This person’s onboarding is already open.': 'L’intégration de cette personne est déjà ouverte.',
  'Choose a training or permit.': 'Choisissez une formation ou un permis.',
  'Choose what to do with early arrivals.': 'Choisissez quoi faire des arrivées hâtives.',
  'Tolerance: 0 to 120 minutes.': 'Tolérance : de 0 à 120 minutes.',
  'Longest punch: 0 to 24 hours.': 'Pointage le plus long : de 0 à 24 heures.',
  'Margin after the shift: 0 to 240 minutes.': 'Marge après le quart : de 0 à 240 minutes.',
  'Attachment: PNG, JPEG or PDF, 300 KB at most.': 'Pièce jointe : PNG, JPEG ou PDF, 300 Ko au plus.',
  'Break: 5 to 180 minutes.': 'Pause : de 5 à 180 minutes.',
  'The break must be inside the shift.': 'La pause doit être à l’intérieur du quart.',
  'Reminder: 0 to 72 hours.': 'Rappel : de 0 à 72 heures.',
  'You are already clocked in.': 'Vous êtes déjà pointé.',
  'You are not clocked in.': 'Vous n’êtes pas pointé.',
  'You are already on a break.': 'Vous êtes déjà en pause.',
  'You are not on a break.': 'Vous n’êtes pas en pause.',
  'Already being recorded.': 'Déjà en cours d’enregistrement.',
  'The departure already punched is before this arrival: give the departure time.': 'Le départ déjà pointé est avant cette arrivée : indiquez l’heure de départ.',
  'A punched break falls outside these hours: give the break again, or choose to remove it.': 'Une pause pointée tombe hors de ces heures : indiquez de nouveau la pause, ou choisissez de la retirer.',
  'Give the arrival time.': 'Indiquez l’heure d’arrivée.',
  'A punch cannot be in the future.': 'Un pointage ne peut pas être dans le futur.',
  'A punch cannot be longer than 24 hours.': 'Un pointage ne peut pas dépasser 24 heures.',
  'Give both ends of the break, or neither.': 'Donnez le début et la fin de la pause, ou rien.',
  'The break must be inside the punch.': 'La pause doit être à l’intérieur du pointage.',
  'This overlaps another punch of this person.': 'Ces heures chevauchent un autre pointage de cette personne.',
  'Note: 140 characters at most.': 'Note : 140 caractères au plus.',
  'You can clock in now: no approval is needed.': 'Vous pouvez pointer maintenant : aucune approbation n’est nécessaire.',
  'Give the seven days.': 'Indiquez les sept jours.',
  'The end time must be after the start time.': 'L’heure de fin doit suivre l’heure de début.',
  'Ask for today or a later date.': 'Demandez une date d’aujourd’hui ou plus tard.',
  'You already have time off or a request on some of these days.': 'Vous avez déjà un congé ou une demande sur une partie de ces jours.',
  'Someone else has already asked for this shift.': 'Quelqu’un d’autre a déjà demandé ce quart.',
  'Nobody has asked for this shift yet.': 'Personne n’a encore demandé ce quart.',
  'Choose a shift.': 'Choisissez un quart.',
  'Choose a colleague.': 'Choisissez un collègue.',
  'This shift is not yours.': 'Ce quart n’est pas le vôtre.',
  'This shift is in the past.': 'Ce quart est passé.',
  'A swap is already waiting for this shift.': 'Un échange attend déjà pour ce quart.',
  'This request has already been answered.': 'Cette demande a déjà reçu une réponse : rechargez la page.',
  'The shift has changed since this request: ask again.': 'Le quart a changé depuis la demande : refaites-la.',
  'The colleague has not accepted yet.': 'Le collègue n’a pas encore accepté.',
  'The colleague already has a shift at that time.': 'Le collègue a déjà un quart à cette heure.',
  'Clover did not say which employee you are: open the app from Clover.': 'Clover n’a pas dit quel employé vous êtes : ouvrez l’application depuis Clover.',
  'This week has no planned shift to keep.': 'Cette semaine n’a aucun quart prévu à garder.',
  'A template already has this name.': 'Un modèle porte déjà ce nom.',
  'There are already 20 templates: remove one first.': 'Il y a déjà 20 modèles : retirez-en un.',
  'Choose a template.': 'Choisissez un modèle.',
  'Times must be HH:MM.': 'Les heures s’écrivent HH:MM, par exemple 09:00.',
  'Enter the wage as a number, for example 17.50.': 'Entrez le taux en chiffres, par exemple 17,50.',
  'The date cannot be more than 31 days in the past.': 'La date ne peut pas remonter à plus de 31 jours.',
  'The end time must differ from the start time.': 'L’heure de fin doit différer de l’heure de début.',
  'A shift cannot be longer than 16 hours.': 'Un quart ne peut pas dépasser 16 heures.',
  'JSON body required': 'Requête incomplète.',
  'Not found': 'Introuvable : rafraîchissez la page.',
  'Not saved': 'Non enregistré.',
  'Name: 1 to 40 characters.': 'Nom : de 1 à 40 caractères.',
  'Position: 1 to 30 characters.': 'Poste : de 1 à 30 caractères.',
  'There are already 20 positions: remove one first.': 'Il y a déjà 20 postes : retirez-en un.',
  'This position already exists.': 'Ce poste existe déjà.',
  'Choose a position.': 'Choisissez un poste.',
  'Target: 0 to 99 %.': 'Cible : de 0 à 99 %.',
  'This value cannot be read.': 'Cette valeur n’est pas lisible.',
  'Choose a location.': 'Choisissez un emplacement.',
  'Too many locations (20).': 'Trop d’emplacements (20).',
  'This location already exists.': 'Cet emplacement existe déjà.',
};

const RULE: Record<string, string> = { weekHours: 'Semaine normale (h)', multiplier: 'Taux des heures sup.', breakAfterHours: 'Pause après (h)', lateGraceMinutes: 'Tolérance de retard (min)', notify: 'Signalement à la Suite' };

const RULE_EN: Record<string, string> = { weekHours: 'Normal week (h)', multiplier: 'Overtime rate', breakAfterHours: 'Break after (h)', lateGraceMinutes: 'Late grace (min)', notify: 'Suite notice' };

const PATTERNS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^Too early: your shift starts at (\d\d:\d\d)\./, (x) => `Trop tôt : votre quart commence à ${x[1]}. Si vous travaillez déjà, demandez à un gérant d’inscrire votre arrivée.`],
  [/^One entry covers at most (\d+) days\.$/, (m) => `Une entrée couvre au plus ${m[1]} jours.`],
  [/^Message: 1 to (\d+) characters\.$/, (m) => `Message : de 1 à ${m[1]} caractères.`],
  [/^(\w+): ([\d.]+) to ([\d.]+)\.$/, (m) => `${RULE[m[1]] ?? m[1]} : de ${m[2]} à ${m[3]}.`],
  [/^Could not read shifts for (.+?): /, (m) => `Impossible de lire les quarts de ${m[1]} dans Clover.`],
];

// What Clover or the network answered is for the logs: a person gets what happened and what to do.
const CLOVER: Array<[RegExp, string, string]> = [
  [/Clover HTTP 401|Clover refused the token|merchant is not connected/, 'Clover refuse l’accès. Rouvrez l’application depuis votre tableau de bord Clover.', 'Clover refused access. Open the app again from your Clover dashboard.'],
  [/Clover HTTP 403/, 'Clover refuse cette lecture. Vérifiez les permissions de l’application dans Clover.', 'Clover refused this read. Check the app’s permissions in Clover.'],
  [/Clover network error: .*(timeout|aborted)/i, 'Clover met trop de temps à répondre. Réessayez dans un instant.', 'Clover is taking too long to answer. Try again in a moment.'],
  [/Clover HTTP 429/, 'Clover reçoit trop de demandes. Réessayez dans un instant.', 'Clover is getting too many requests. Try again in a moment.'],
  [/Clover HTTP \d+|Clover network error/, 'Clover ne répond pas pour le moment. Réessayez dans un instant.', 'Clover is not answering right now. Try again in a moment.'],
];

export function say(lang: Lang, message: string): string {
  const clover = CLOVER.find(([pattern]) => pattern.test(message));
  if (clover) {
    const who = message.match(/^Could not read shifts for (.+?): /)?.[1];
    const text = clover[lang === 'en' ? 2 : 1];
    return who ? (lang === 'en' ? `Shifts of ${who}: ${text}` : `Quarts de ${who} : ${text}`) : text;
  }
  if (lang === 'en') return message.replace(/^(weekHours|multiplier|breakAfterHours|lateGraceMinutes|notify): /, (_, k: string) => `${RULE_EN[k]}: `);
  if (FR[message]) return FR[message];
  for (const [pattern, text] of PATTERNS) { const m = message.match(pattern); if (m) return text(m); }
  return message;
}

export function langOf(req: Request): Lang {
  const cookie = /(?:^|;\s*)lang=(fr|en)\b/.exec(req.headers.get('cookie') ?? '')?.[1];
  return langFrom(cookie, req.headers.get('accept-language'));
}
