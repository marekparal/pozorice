// Formuláře potřebují volitelnou PHP část (odeslat.php). Na čistě statickém hostingu
// (v ../config.js je php: false) je nahradí věta s kontaktem na provozovatele webu
// (../config.js, položka kontakt). Když kontakt vyplněný není, odkáže na stránku
// s veřejnými kontakty.
document.addEventListener('DOMContentLoaded', function () {
  var web = window.POZORICE_WEB || {};
  if (web.php === true) return;
  var kontakt = typeof web.kontakt === 'string' ? web.kontakt.trim() : '';
  document.querySelectorAll('form[action="odeslat.php"]').forEach(function (form) {
    var note = document.createElement('p');
    note.className = 'formular-vypnut';
    var link = document.createElement('a');
    if (kontakt) {
      note.append('Formulář je v této verzi webu vypnutý. Napište prosím na ');
      link.href = 'mailto:' + kontakt;
      link.textContent = kontakt;
    } else {
      note.append('Formulář je v této verzi webu vypnutý. Podnět nebo vzpomínku lze předat přes úřad městyse – ');
      link.href = 'kontakty.html';
      link.textContent = 'kontakty najdete zde';
    }
    note.append(link, '.');
    form.replaceWith(note);
  });
});
