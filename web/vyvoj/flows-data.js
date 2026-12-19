// Statické podklady pro území městyse. Rok vydání a rok ukazatele jsou odlišná pole.
(() => {
  const plan = 'https://pozorice.cz/files/pozorice/gallery/7473/63b4219d128c2_03-pozo-odu.pdf';
  const card = 'https://www.jmk.cz/archiv/ozp/PRVK_JMK/A_TextovaTabulkovaCast/CZ0643_Brno-venkov/A3_karty_obci/397_01_Pozo%C5%99ice_VK.pdf';
  const secap = 'https://www.slavkovskebojiste.cz/evt_file.php?file=1579';
  const report = 'https://pozorice.cz/files/pozorice/gallery/9516/64fed8dec72f2_PozorickyZpravodaj-2023-3.pdf';
  const water = {group:'Pitná voda', unit:'m³', period:'year', evidence:'local_balance',
    source:plan, publicationDate:'2009-02', sourceLabel:'Územní plán Pozořice · Z.4.4, bilance AQUATIS 2004'};
  const regional = {source:card, publicationDate:null, evidence:'local_balance'};
  const energy = {group:'Energie', unit:'MWh', period:'year', evidence:'model',
    source:secap+'#page=34', publicationDate:'2023', sourceLabel:'MAS Slavkovské bojiště · SECAP Pozořice, tab. 14'};
  const waste = {group:'Odpady', unit:'t', period:'year', evidence:'reported',
    source:secap+'#page=47', publicationDate:'2023', sourceLabel:'MAS Slavkovské bojiště · SECAP Pozořice, graf 12'};
  const collection = {...waste, source:report, sourceLabel:'Městys Pozořice · Pozořický zpravodaj 3/2023, Množství odpadů v roce 2022'};
  const recovered = {...collection, group:'Získáno zpět',
    sourceLabel:'Městys Pozořice · Pozořický zpravodaj 3/2023, osvědčení Elektrowin'};
  const all = [
    {...water, id:'water_billed_total', label:'Fakturovaná pitná voda celkem', values:{2000:55600,2004:56900},
      note:'Veřejný vodovod, všichni odběratelé v Pozořicích. Bilance VFC zahrnuje domácnosti i ostatní zákazníky. Odběr ze soukromých studní se zde neeviduje.',
      detailByYear:{2000:'Z toho obyvatelům 45 100 m³ za rok.',2004:'Z toho obyvatelům 46 400 m³ za rok.'}},
    {...water, id:'water_billed_residents', label:'Voda fakturovaná obyvatelům', values:{2000:45100,2004:46400},
      note:'Řádek VFD udává část celkových fakturovaných dodávek, kterou odebrali obyvatelé.'},
    {...regional, id:'water_intensity', group:'Pitná voda', label:'Voda na osobu a den', unit:'l/os./den', period:'state', values:{2017:73.68},
      sourceLabel:'Jihomoravský kraj · karta PRVK Pozořice, D.1',
      note:'Měrná fakturovaná spotřeba obyvatelstva podle krajské bilance. Údaj vyjadřuje intenzitu odběru.'},
    {...regional, id:'wastewater_production', group:'Odpadní voda', label:'Produkce odpadních vod', unit:'m³', period:'day', values:{2017:276.17},
      sourceLabel:'Jihomoravský kraj · karta PRVK Pozořice, E.1 a E.3',
      note:'Qspl je bilanční produkce odpadní vody v obci. Gravitační kanalizace vznikla v letech 2009–2010. Splašky odtékají přes Sivice, Tvarožnou a Jiříkovice až na ČOV Brno–Modřice. Množství opětovně využité vody neznáme.'},
    {...energy, id:'energy_residential', label:'Obytné budovy · odhad SECAP', values:{2010:24424,2022:19303},
      note:'Model zohledňuje vytápění, stáří a plochu obytných staveb i místní šetření. Mezi roky 2010 a 2022 vzrostl počet domácností v modelu o 89, spotřeba energie klesla o 21 % a spotřeba elektřiny vzrostla.',
      detailByYear:{2010:'649 domácností v modelu.',2022:'738 domácností v modelu.'}},
    ...[
      ['electricity','Elektřina',3906,5486],['gas','Zemní plyn',15015,11868],
      ['coal','Uhlí',979,162],['wood','Dřevo a dřevní hmota',4524,1787]
    ].map(([id,label,early,late])=>({...energy,id:'energy_'+id,label:label+' · obytné budovy',
      values:{2010:early,2022:late},note:'Složka roční spotřeby obytných budov podle modelu SECAP.'})),
    {...energy, id:'energy_sectors', label:'Sektory zahrnuté v bilanci', values:{2010:25982}, evidence:'derived',
      source:secap+'#page=17', sourceLabel:'MAS Slavkovské bojiště · SECAP Pozořice, tab. 10',
      note:'Součet pěti zaokrouhlených řádků tabulky 10 podle modelu SECAP. Obecní budovy a zařízení 1 227, terciární sektor 127, obytné budovy 24 229, veřejné osvětlení 119 a průmysl 280 MWh. Doprava je mimo bilanci. Tabulka 14 používá pro historické srovnání bydlení vlastní model.'},
    {...waste, id:'waste_secap', label:'Směsný + tříděný + bioodpad', values:{2017:577.2,2018:555.8,2019:533.3,2020:589.4,2021:589.4,2022:669.5},
      note:'Součet tří kategorií v grafu SECAP. Širší výkaz městyse eviduje také stavební suť a další proudy.',
      detailByYear:{2022:'Třídění včetně bioodpadu dosáhlo přibližně 60 %. V roce 2022 výrazně přibylo evidovaného bioodpadu. Celkovou míru skutečné recyklace neznáme.'}},
    {...waste, id:'waste_sorting', label:'Podíl třídění včetně bioodpadu (≈)', unit:'%', period:'state', values:{2022:60},
      note:'Přibližný odečet křivky třídění v grafu SECAP zahrnuje bioodpad. Celkovou míru skutečné recyklace komunálních odpadů neznáme.'},
    ...[['mixed','Směsný komunální odpad',257.22],['bio','Bioodpad',261.26],['paper','Papír a lepenka',73.19],
      ['plastic','Plasty a nápojové kartony',57.25],['glass','Sklo',25.23]].map(([id,label,value])=>({
      ...collection,id:'collection_'+id,label:label+' · výkaz městyse',values:{2022:value},
      note:'Samostatný proud podle roční zprávy městyse o svozu. Městys vykazuje i další druhy odpadu.'})),
    ...[['iron','Železo',6217.62],['copper','Měď',216.09],['aluminium','Hliník',264.67]].map(([id,label,kg])=>({
      ...recovered,id:'recovered_'+id,label:label+' ze spotřebičů',values:{2022:kg/1000},
      note:'Elektrowin vyčíslil '+kg.toLocaleString('cs-CZ')+' kg materiálu vráceného do výroby z odevzdaných spotřebičů. Celkovou míru recyklace obce neznáme.'}))
  ];
  window.flowSeries = all.map(series=>({...series,municipalityCode:'583677',verifiedOn:'2026-11-02'}));
})();
