// Nastavení webu Pozořice. Jediné místo, kde se zapínají volitelné služby v PHP.
//
// php: false – web běží jen ze souborů (jakýkoli hosting). Živé polohy autobusů
//              jsou vypnuté a formuláře ve Vodě nahradí odkaz na kontakt.
// php: true  – na serveru běží PHP a složka api/ je nastavená (viz README, část
//              „Volitelné služby v PHP“).
// kontakt    – e-mail toho, kdo web provozuje. Ukáže se ve Vodě místo formulářů,
//              když PHP neběží. Prázdný = odkaz na stránku s veřejnými kontakty.
window.POZORICE_WEB = { php: false, kontakt: '' };

(function () {
  if (window.POZORICE_WEB.php === true) return;
  // Bez PHP nemá přepínač živých autobusů ve 3D modelu co ukazovat.
  var style = document.createElement('style');
  style.textContent = 'label:has(#liveBus),label:has(#quick-liveBus),#liveBusStatus,.busLegend{display:none}';
  document.head.appendChild(style);
})();
