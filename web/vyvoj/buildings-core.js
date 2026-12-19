(function (root) {
  'use strict';
  const api = {
    contains(x, y, rings) {
      let inside = false;
      for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [ax, ay] = ring[i], [bx, by] = ring[j];
        if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
      }
      return inside;
    },
    visible(b, year, uncertain, unknown, isolate = false) {
      if (isolate) return !b.suspicious && b.year === year && (uncertain || !b.uncertain);
      if (b.suspicious || b.year === null) return unknown;
      return b.year <= year && (uncertain || !b.uncertain);
    },
    center(b) {
      const points = b.rings.flat();
      return [0, 1].map(i => points.reduce((sum, p) => sum + p[i], 0) / points.length);
    },
    dateLabel(b) {
      if (!b.date) return 'Datum dokončení není uvedeno';
      const [y, m, d] = b.date.split('-');
      return `${Number(d)}. ${Number(m)}. ${y}`;
    },
    historicalEvidence(relation) {
      if (relation === 'overlap') return 'Mapa 1826: na části dnešního půdorysu je zakreslena stavba. Dokládá zástavbu místa, nikoli totožnost nebo rok vzniku dnešního domu.';
      if (relation === 'near') return 'Mapa 1826: poblíž dnešního půdorysu je zakreslena stavba. Souvislost s dnešním domem není potvrzena.';
      if (relation === 'unmatched') return 'Mapa 1826: v kontrolovaném výřezu nebyl přiřazen historický půdorys. Samotná absence nedokazuje rok výstavby.';
      return 'Pro tento objekt zatím není přiřazen historický doklad. Rok vzniku není nezávisle ověřen.';
    },
    confidence(b) {
      if (b.suspicious) return 'Údaj vyžaduje ověření; nezařazen do časové osy.';
      if (!b.date) return 'Bez časového zařazení. Šedý obrys ukazuje pouze dnešní polohu.';
      if (b.uncertain) return 'Přesnost dne a měsíce: neověřena (1. leden nebo 31. prosinec). To samo nezpochybňuje evidovaný rok. Jistota roku vzniku: bez nezávislého ověření.';
      return 'Přesnost dne a měsíce: konkrétní údaj registru, neověřený stavebním spisem. Jistota roku vzniku: bez nezávislého ověření. Datum dokončení není datum zápisu do databáze.';
    }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BuildingsCore = api;
})(typeof window === 'undefined' ? globalThis : window);
