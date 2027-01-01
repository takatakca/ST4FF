// ST4FF's side of the shared shell: hooks, menu sections, authorized actions, device kinds, what each plan adds.
// Employees and shifts are read live from Clover; the scheduled task only drops team messages older than 90 days.
import type { AppHooks } from '../hooks';
import type { AppAction, AppSection, DeviceKind, TierFeatures } from '../nav';
import { sweepMessages } from './messages';
import { sweepLeave } from './leave';
import { sweepOutbox } from './outbox';
import { sweepSwaps } from './swaps';
import { sweepRequests } from './time-off';
import { queueReminders } from './reminders';
import { sweepReads } from './message-reads';
import { sweepFiles } from './attachments';
import { closeAllForgotten } from './timeclock';
import { notifyAlerts, recordAll } from './notify';
import { recordEmployeeChange, sweepJournal } from './journal';
import { getMerchant, merchantTier } from '../clover/oauth';
import { localDate } from '../core/time';

export const hooks: AppHooks = {
  async tick() { return { messagesRemoved: await sweepMessages(), alertsLogged: await recordAll(), alertsSent: await notifyAlerts(), logRemoved: await sweepJournal(), leaveRemoved: await sweepLeave(), outboxRemoved: await sweepOutbox(), swapsRemoved: await sweepSwaps(), requestsRemoved: await sweepRequests(), remindersQueued: await queueReminders(), readsRemoved: await sweepReads(), filesRemoved: await sweepFiles(), punchesClosed: await closeAllForgotten() }; },
  // Employee added, changed or removed in Clover → a line in the VIP alert log.
  async onCloverEvent(e) {
    if (e.prefix === 'E' && merchantTier(await getMerchant(e.merchantId)) === 'vip') await recordEmployeeChange(e.merchantId, e.objectId, e.type, localDate(), e.ts);
  },
};

export const sections: AppSection[] = [
  // No `view` here: without `staff.view` the screen shows the person's schedule instead (components/Panel.tsx, Week).
  { slug: '', fr: 'Semaine', en: 'Week', icon: 'clock', hintFr: 'La semaine selon votre rôle : heures et coûts de l’équipe, ou l’horaire. Imprimable.', hintEn: 'The week by your role: the team’s hours and costs, or the schedule. Printable.' },
  { slug: 'clock', fr: 'Pointeuse', en: 'Time clock', icon: 'clock', tier: 'premium', view: 'staff.team_week', hintFr: 'Arrivée, pause, départ, et l’écart avec l’horaire.', hintEn: 'Clock in, break, clock out, and the gap with the schedule.' },
  { slug: 'report', fr: 'Rapports', en: 'Reports', icon: 'chart', tier: 'premium', view: 'staff.view', hintFr: 'La semaine : prévu, pointé, coût prévu et congés.', hintEn: 'The week: planned, punched, planned cost and time off.' },
  { slug: 'timesheets', fr: 'Feuilles de temps', en: 'Timesheets', icon: 'clock', tier: 'premium', view: 'staff.view', hintFr: 'Les pointages de la semaine par personne, à imprimer.', hintEn: 'The week’s punches per person, to print.' },
  { slug: 'team', fr: 'Équipe', en: 'Team', icon: 'users', hub: true, hintFr: 'Votre équipe : les écrans que votre rôle ouvre.', hintEn: 'Your team: the screens your role opens.' },
  { slug: 'employees', parent: 'team', fr: 'Employés', en: 'Employees', icon: 'user', view: 'staff.view', hintFr: 'Lus dans Clover : nom et rôle, avec recherche.', hintEn: 'Read from Clover: name and role, with search.' },
  { slug: 'wages', parent: 'team', fr: 'Taux horaires', en: 'Hourly wages', icon: 'money', view: 'staff.wages', hintFr: 'Clover ne garde pas les salaires : entrez-les ici.', hintEn: 'Clover does not keep wages: enter them here.' },
  { slug: 'schedule', parent: 'team', fr: 'Horaires planifiés', en: 'Planned schedule', icon: 'calendar', tier: 'premium', view: 'staff.schedule', hintFr: 'Les quarts prévus, avec recherche, copie de semaine et impression.', hintEn: 'Planned shifts, with search, week copy and printing.' },
  { slug: 'swaps', parent: 'team', fr: 'Échanges de quarts', en: 'Shift swaps', icon: 'repeat', tier: 'premium', view: 'staff.team_week', hintFr: 'Proposer un quart, l’accepter, puis l’approuver.', hintEn: 'Offer a shift, accept it, then approve it.' },
  { slug: 'requests', parent: 'team', fr: 'Disponibilités et demandes', en: 'Availability and requests', icon: 'clock', tier: 'premium', view: 'staff.team_week', hintFr: 'Vos disponibilités et vos demandes de congé.', hintEn: 'Your availability and time off requests.' },
  { slug: 'onboarding', parent: 'team', fr: 'Intégration', en: 'Onboarding', icon: 'check', tier: 'premium', view: 'staff.team_week', hintFr: 'Les premiers jours : étapes, documents et sécurité.', hintEn: 'The first days: steps, documents and safety.' },
  { slug: 'jobs', parent: 'team', fr: 'Offres d’emploi', en: 'Job postings', icon: 'megaphone', tier: 'premium', view: 'staff.team_week', hintFr: 'Les postes ouverts, vus par l’équipe.', hintEn: 'Open positions, seen by the team.' },
  { slug: 'leave', parent: 'team', fr: 'Congés', en: 'Time off', icon: 'calendar', tier: 'premium', view: 'staff.schedule', hintFr: 'Qui est absent et quand, sans motif. Les horaires le signalent.', hintEn: 'Who is away and when, with no reason. Schedules flag it.' },
  { slug: 'messages', parent: 'team', fr: 'Messages', en: 'Messages', icon: 'chat', tier: 'premium', view: 'staff.read_messages', hintFr: 'Des mots courts à l’équipe, lus ici et sur les appareils.', hintEn: 'Short notes to the team, read here and on devices.' },
  { slug: 'alerts', fr: 'Alertes', en: 'Alerts', icon: 'megaphone', tier: 'vip', view: 'staff.view', hintFr: 'Retards, quarts non fermés, pauses à vérifier.', hintEn: 'Late arrivals, shifts left open, breaks to check.' },
  { slug: 'outbox', fr: 'File d’envoi', en: 'Outbox', icon: 'out', tier: 'vip', view: 'staff.view', hintFr: 'Les alertes à envoyer. Aucune voie n’est branchée.', hintEn: 'Alerts waiting to be sent. No channel is connected.' },
  { slug: 'locations', fr: 'Emplacements', en: 'Locations', icon: 'store', tier: 'vip', view: 'staff.locations', hintFr: 'Vos emplacements et les rôles souhaités pour chacun.', hintEn: 'Your locations and the roles wished for each.' },
  { slug: 'payroll', fr: 'Export de paie', en: 'Payroll export', icon: 'download', tier: 'vip', view: 'staff.wages', hintFr: 'Heures régulières et supplémentaires en fichier CSV ou JSON.', hintEn: 'Regular and overtime hours as a CSV or JSON file.' },
];

export const actions: AppAction[] = [
  { key: 'staff.view', fr: 'Voir les heures et le coût de main-d’œuvre', en: 'See hours and labour cost', min: 'manager' },
  { key: 'staff.wages', fr: 'Voir et changer les taux horaires', en: 'See and change hourly wages', min: 'admin' },
  { key: 'staff.schedule', fr: 'Planifier des quarts', en: 'Plan shifts', min: 'manager' },
  { key: 'staff.locations', fr: 'Configurer les emplacements', en: 'Set up locations', min: 'owner' },
  { key: 'staff.team_week', fr: 'Voir l’horaire de l’équipe', en: 'See the team schedule', min: 'employee' },
  { key: 'staff.read_messages', fr: 'Lire les messages d’équipe', en: 'Read team messages', min: 'employee' },
  { key: 'staff.post_messages', fr: 'Écrire et retirer des messages d’équipe', en: 'Post and remove team messages', min: 'manager' },
];

export const deviceKinds: DeviceKind[] = [{ kind: 'team', fr: 'Appareil d’équipe', en: 'Team device' }];

export const tierFeatures: TierFeatures = {
  base: [
    ['Employés et rôles lus dans Clover', 'Employees and roles read from Clover'],
    ['Heures par employé selon les quarts Clover, semaine par semaine', 'Hours per employee from Clover shifts, week by week'],
    ['Coût de main-d’œuvre selon vos taux horaires', 'Labour cost from your hourly wages'],
    ['Quart ouvert depuis plus de 12 heures signalé', 'Shift open for more than 12 hours flagged'],
  ],
  premium: [
    ['Main-d’œuvre en % des ventes Clover', 'Labour as a % of Clover sales'],
    ['Horaires planifiés comparés au réel', 'Planned schedules compared with the real ones'],
    ['Messages à l’équipe, lus au tableau de bord et sur les appareils', 'Team messages, read on the dashboard and on devices'],
    ['Échanges de quarts : proposés, acceptés, puis approuvés par un gérant', 'Shift swaps: offered, accepted, then approved by a manager'],
    ['Modèles de semaine à appliquer en une fois', 'Week templates applied in one step'],
    ['Disponibilités et demandes de congé saisies par l’employé', 'Availability and time off requests entered by the employee'],
    ['Quarts ouverts offerts à l’équipe, approuvés par un gérant', 'Open shifts offered to the team, approved by a manager'],
    ['Pointeuse : arrivée, pause, départ, correction par un gérant, écart avec l’horaire', 'Time clock: in, break, out, manager correction, gap with the schedule'],
    ['Notes sur les quarts', 'Notes on shifts'],
    ['Publication de l’horaire, postes, feuilles de temps et cible de main-d’œuvre', 'Schedule publication, positions, timesheets and labour target'],
    ['Offres d’emploi internes, ouvertes ou fermées', 'Internal job postings, open or closed'],
    ['Intégration : liste à cocher, documents demandés et reçus, points de sécurité', 'Onboarding: checklist, documents asked and received, safety points'],
    ['Rapport de la semaine à l’écran et à imprimer', 'Weekly report on screen and printable'],
    ['Fiche employé avec échéances de formations et de permis', 'Employee file with training and permit deadlines'],
    ['Coût projeté de la semaine planifiée', 'Projected cost of the planned week'],
    ['Pointeuse : arrivées hâtives et départ automatique, au choix du commerce', 'Time clock: early arrivals and automatic clock-out, as the business chooses'],
    ['Pièce jointe aux messages (image ou PDF)', 'Attachment on messages (image or PDF)'],
    ['Rappels à l’écran, pauses prévues et prises, messages ciblés avec accusés de lecture', 'On-screen reminders, planned and taken breaks, targeted messages with read receipts'],
    ['Congés notés par le gérant, signalés dans les horaires', 'Time off noted by the manager, flagged in schedules'],
    ['Horaire de la semaine affiché sur un appareil du commerce', 'The week’s schedule shown on a store device'],
  ],
  vip: [
    ['Heures supplémentaires calculées selon vos règles', 'Overtime computed from your rules'],
    ['Alertes à l’écran : retard, quart non fermé, pause à vérifier', 'On-screen alerts: late, shift left open, break to check'],
    ['Export de paie en CSV ou JSON', 'Payroll export as CSV or JSON'],
    ['Journal des alertes, dont les employés modifiés dans Clover', 'Alert log, including employees changed in Clover'],
  ],
};
