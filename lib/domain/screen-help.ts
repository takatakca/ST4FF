// What each ST4FF screen does, in the words of its own buttons. Shown folded at the bottom of the screen.
type Line = [string, string];

export const SCREEN_HELP: Record<string, Line[]> = {
  '': [
    ['Les heures viennent des pointages Clover ; le coût, des taux entrés dans « Taux horaires ».', 'Hours come from Clover clock-ins; the cost from the wages entered in “Hourly wages”.'],
    ['Les flèches changent de semaine. « Imprimer le résumé » permet aussi d’enregistrer en PDF.', 'The arrows change the week. “Print the summary” can also save as PDF.'],
  ],
  employees: [['La recherche accepte un nom ou un rôle, sans tenir compte des accents. On ajoute un employé dans Clover.', 'Search takes a name or a role, ignoring accents. Employees are added in Clover.']],
  wages: [['Choisissez un employé, entrez son taux à l’heure. Sans taux, le coût est marqué partiel.', 'Choose an employee and enter the hourly wage. Without it the cost is marked partial.']],
  schedule: [
    ['Planifiez jusqu’à plusieurs semaines d’avance ; « Copier la semaine précédente » ne double pas les quarts identiques.', 'Plan several weeks ahead; “Copy the previous week” does not double identical shifts.'],
    ['Un quart qui finit avant de commencer (22:00 → 06:00) se termine le lendemain.', 'A shift ending before it starts (22:00 → 06:00) ends the next day.'],
    ['Cherchez un nom, ou imprimez l’horaire de la semaine affichée.', 'Search a name, or print the schedule of the week shown.'],
  ],
  swaps: [
    ['Proposez un de vos quarts à venir à un collègue. Il accepte ou dit non dans ce même écran.', 'Offer one of your upcoming shifts to a colleague. They accept or decline on this same screen.'],
    ['Quand le collègue a accepté, un gérant approuve : l’horaire change seulement à ce moment.', 'Once the colleague accepts, a manager approves: the schedule changes only then.'],
  ],
  clock: [
    ['Pointez votre arrivée, vos pauses et votre départ. L’écran montre l’écart avec le quart prévu.', 'Clock in, take breaks and clock out. The screen shows the gap with the planned shift.'],
    ['Un gérant peut corriger : l’ancienne valeur et son nom sont gardés. La paie reste calculée avec Clover.', 'A manager can correct: the previous value and their name are kept. Payroll is still worked out from Clover.'],
  ],
  requests: [
    ['Demandez un congé par les dates seulement ; un gérant approuve ou refuse ici.', 'Ask for time off with dates only; a manager approves or refuses here.'],
    ['Indiquez vos jours et heures habituels. L’horaire affiche « Hors disponibilité » sans rien bloquer.', 'Give your usual days and hours. The schedule shows “Outside availability” without blocking anything.'],
  ],
  leave: [['Notez l’employé et les dates, sans motif. L’horaire affiche « En congé » ; rien n’est bloqué.', 'Note the employee and dates, with no reason. The schedule shows “Time off”; nothing is blocked.']],
  messages: [['Les messages se lisent ici et sur un appareil d’équipe (page /team). Gardés 90 jours.', 'Messages are read here and on a team device (page /team). Kept 90 days.']],
  alerts: [['« Vérifier maintenant » remplit le journal ; « Marquer vue » retire une alerte des « à voir ». Cherchez ou filtrez au besoin.', '“Check now” fills the log; “Mark seen” removes an alert from the new ones. Search or filter as needed.']],
  outbox: [['Aucun fournisseur de courriel ou de texto n’est branché : rien ne part, « Réessayer » échoue pour l’instant.', 'No e-mail or SMS provider is connected: nothing leaves, “Retry” fails for now.']],
  locations: [['Saisie de vos emplacements et des rôles souhaités. Ces réglages ne sont pas encore appliqués.', 'Enter your locations and the roles you want. These settings are not applied yet.']],
  payroll: [['Choisissez 1, 2 ou 4 semaines, vérifiez l’aperçu, puis téléchargez CSV ou JSON. Rien n’est envoyé.', 'Choose 1, 2 or 4 weeks, check the preview, then download CSV or JSON. Nothing is sent.']],
};
