'use client';

// Prints the screen (or saves it as a PDF from the print window) without the menu, forms and buttons.
const CSS = `@media print {
  .side, .bar, .no-print, .week-nav a, button, form, summary { display: none !important; }
  .shell { display: block !important; }
  body, main, .card, .frame, .content { background: #fff !important; box-shadow: none !important; }
  body * { color: #000 !important; border-color: #bbb !important; }
  a { text-decoration: none !important; }
  .card { break-inside: auto; } tr, li { break-inside: avoid; }
}`;

// Folded sections are opened first, so that nothing is left out of the paper.
const print = () => { document.querySelectorAll<HTMLDetailsElement>('main details').forEach((d) => { d.open = true; }); window.print(); };

export function PrintButton({ label }: { label: string }) {
  return (
    <>
      <style>{CSS}</style>
      <p className="no-print"><button type="button" className="ghost" onClick={print}>{label}</button></p>
    </>
  );
}
