// Contenuti del sito. La carta è trascritta dal menu PDF; [nome, descrizione, prezzo, allergeni]
export const LOCALE = { tel: '+39 327 021 3199', wa: '393270213199', via: 'Via Campi Flegrei 16', citta: '80078 Pozzuoli (NA)' };

export const TAGLI = [
  { id: 'testa', p: '70,295 178,295 175,326 160,350 150,376 145,406 146,425 70,425', d: [-34, -4] },
  { n: 1, nome: 'Collo', en: 'Neck', t: 'Muscolo che lavora tanto, saporito e ricco di tessuto connettivo. Vuole cotture lente.', p: '178,295 175,326 160,350 150,376 145,406 146,418 154,417 183,401 197,395 200,365 206,340 209,324 209,295', d: [-20, -10] },
  { n: 2, nome: 'Sottopaletta e copertina', en: 'Chuck and Blade', t: 'Sta sopra la spalla, con buone venature di grasso. Dà il meglio in brasati e macinati.', p: '209,295 209,324 206,340 200,365 197,395 215,391 233,389 250,389 248,370 247,345 248,295', d: [-10, -16] },
  { n: 3, nome: 'Costata', en: 'Fore Rib', t: 'Il taglio di casa: si cuoce con l’osso, alla brace. Il suo cuore, senza osso, è il cuberoll.', vai: 'bistecche', cta: 'Le bistecche in carta', p: '248,295 247,345 248,370 250,389 270,390 285,392 299,396 303,380 303,350 300,330 299,295', d: [-1, -30] },
  { n: 4, nome: 'Controfiletto', en: 'Sirloin', t: 'La lombata. Da qui viene l’entrecôte, e nella parte interna c’è il filetto, il più tenero di tutti.', vai: 'tagliate', cta: 'Tagliate e filetti in carta', p: '299,295 300,330 303,350 303,380 299,396 320,403 340,411 351,417 361,400 372,370 379,345 379,295', d: [11, -18] },
  { n: 5, nome: 'Scamone', en: 'Rump', t: 'Tra lombata e coscia: magro, compatto, adatto a bistecche e arrosti.', p: '379,295 379,345 372,370 361,400 351,417 366,427 380,437 400,415 412,395 420,376 425,345 425,295', d: [22, -14] },
  { n: 6, nome: 'Fesa e sottofesa', en: 'Topside and Silverside', t: 'La parte larga della coscia, magra e regolare. È il taglio delle fettine e della bresaola.', p: '425,295 425,345 420,376 426,400 428,420 426,445 420,458 409,466 409,476 425,479 440,476 454,466 458,420 480,420 480,295', d: [36, -8] },
  { n: 7, nome: 'Coda', en: 'Oxtail', t: 'Poca carne, tanto sapore. Ore di cottura e diventa un sugo.', p: '458,420 480,420 480,500 459,500 459,450', d: [42, 12] },
  { n: 8, nome: 'Spalla', en: 'Clod', t: 'Più muscoli insieme: spezzatini, bolliti, macinati.', p: '154,417 183,401 195,420 205,435 213,446 200,455 194,469 150,480', d: [-30, 12] },
  { n: 9, nome: 'Reale', en: 'Thick Rib', t: 'Prime costole, carne succosa e venata. Da stracotto.', p: '183,401 197,395 215,391 233,389 238,405 248,420 262,431 245,431 232,435 225,445 213,446 205,435 195,420', d: [-14, 8] },
  { n: 10, nome: 'Biancostato', en: 'Thin Rib', t: 'Le costine del bovino: strati di carne e grasso da sciogliere piano.', p: '233,389 250,389 270,390 285,392 299,396 310,405 325,423 310,428 290,431 262,431 248,420 238,405', d: [0, 4] },
  { n: 11, nome: 'Petto', en: 'Brisket', t: 'Il brisket dei barbecue americani: fibra lunga e cottura lunghissima.', p: '225,445 232,435 245,431 262,431 290,431 310,428 325,423 335,435 341,450 341,475 262,475 262,455 245,449', d: [0, 22] },
  { n: 12, nome: 'Pancia', en: 'Thin Flank', t: 'Sottile, a fibra lunga, molto saporita. Si cuoce in fretta e si taglia controfibra.', p: '299,396 320,403 340,411 351,417 366,427 380,437 395,451 409,465 409,482 341,482 341,450 335,435 325,423 310,405', d: [14, 14] },
  { n: 13, nome: 'Noce', en: 'Thick Flank', t: 'Davanti alla coscia, tenera e magra.', p: '420,376 412,395 400,415 380,437 395,451 409,466 420,458 426,445 428,420 426,400', d: [24, 8] },
  { n: 14, nome: 'Muscolo anteriore', en: 'Shin', t: 'Pieno di collagene: dà corpo a brodi e ragù.', p: '213,446 225,445 245,449 262,455 262,580 190,580 194,469 200,455', d: [-14, 34] },
  { n: 15, nome: 'Muscolo posteriore', en: 'Leg', t: 'Da qui si ricava l’ossobuco. Cottura lenta, sempre.', p: '409,476 425,479 440,476 454,466 456,490 456,580 380,580 408,482', d: [28, 32] },
];

export const CARTA = [
  { id: 'antipasti', nome: 'Antipasti', intro: 'Assaggi della casa e salumi d’eccellenza, pensati per la condivisione.', voci: [
    ['Antipasto Capohorn', 'Sei assaggi in sequenza: stracotto di manzo, frittella di riso e spinaci, tapas di maialino nero, bruschetta, carpaccio di Black Angus, polpetta al ragù napoletano', '18', '1,2,7,8,15'],
    ['Tagliere IGP', 'Per due persone', '28', '1,7,15'],
    ['Degustazione formaggi', 'Schiena d’asino giovane, pecorino toscano dolce, provolone piccante stra-stagionato, pecorino sardo stagionato, con mostarde, salse, mieli e noci', '22', '1,7'],
    ['Croquetas de Jamón', '1 pz. Tocchetto di Jamón Ibérico 100% de Bellota e besciamella', '4', '1,2,7,15'],
    ['Stracotto di manzo', 'Ripassato ai ferri, glassa di aceto balsamico e scaglie di grana padano', '8', '7'],
    ['Tapas di maialino nero', '2 pz. In agrodolce, cotto a bassa temperatura', '6', '8,15'],
    ['Polpette al ragù', '4 pz.', '8', '1,7,15'], ['Polpette con fonduta Capohorn', '4 pz.', '8', '1,7,15'],
    ['Tacos', '1 pz. Carne di scottona, bacon e cheddar', '5', '7,15'],
    ['Bruschetta al pomodoro', 'Pomodorini freschi, olio evo e basilico', '5', '1'],
    ['Bruschetta Capohorn', '1 pz. Crema di zucca e fonduta al pecorino', '2', '1,15'],
    ['Bruschetta Vecchi Sapori', '1 pz. Lardo di Colonnata, rosmarino e pepe nero, cuore di pane in cassetta', '2', '1,15'],
    ['Straccetti di pollo', 'Piccanti, aromatizzati al vino e spezie campane', '7', '1,14,15'],
    ['Frittelle', '4 pz. Di riso e spinaci con fonduta Capohorn', '8', '1,2,7,15'],
    ['Nuggets di pollo', '2 pz. Con salsa agrodolce', '5', '1,7,14,15'],
    ['Patate fresche fritte', 'Semplici 4 · con cheddar 5 · con fonduta 5 · con salsiccia 5,5 · con bacon e cheddar 6,5 (7) · con salsiccia e fonduta 7 (7,15)', '4–7', ''] ] },
  { id: 'primi', nome: 'Primi', intro: 'La tradizione della pasta napoletana incontra le nostre carni.', voci: [
    ['Genovese con zito spezzato', 'Ragù napoletano di carne e cipolle', '13,5', '1,9,15'], ['Scarpariello', 'Datterino, parmigiano e peperoncino', '13', '1,7,14'],
    ['Spaghettone cacio e pepe', 'Con tartare di filetto francese', '17', '1,7,15'], ['Fusilloni vellutata di zucca', 'Crumble di salsiccia, speck e fonduta al pecorino', '15', '1,7,14,15'],
    ['Pasta gluten free', 'Qualsiasi primo piatto', '13,5', ''] ] },
  { id: 'crudi', nome: 'Crudi e selezione', intro: 'La carne nella sua espressione più autentica.', voci: [
    ['Carpaccio di Black Angus', 'Fettine sottilissime servite a crudo', '18', '15'], ['Tartare lime e pepe rosa', 'Filetto di manzo francese, 120 gr', '16', '15'],
    ['Tartare in purezza', 'Sale Maldon e olio extravergine d’oliva, 120 gr', '15', ''], ['Tartare pesto di basilico e pomodorini', 'Con pomodorini semi-dry, 120 gr', '17', ''],
    ['Cecina', '80 gr. Salume di vacca spagnola, stagionato a lungo e affumicato in maniera naturale. Con crostini, stracciata di bufala e olio al basilico', '28', '1,7'],
    ['Jamón 100% de Bellota', '80 gr. Suini allevati allo stato brado nella Sierra de Aracena e nei Picos de Aroche', '28', '1'],
    ['Bresaola di Wagyu', '80 gr. Wagyu australiano, lavorazione italiana. Con crostini, stracciata di bufala e olio al basilico', '28', '1,7'] ] },
  { id: 'bistecche', nome: 'Bistecche', intro: 'Territori, razze e tradizioni di allevamento differenti. La scelta inizia dalla carne.', voci: [
    ['Rubia Gallega', '', '180', ''], ['Simmental extra marezzatura', 'Germania, selezione Discarlux. Elevata presenza di grasso intramuscolare', '140', ''],
    ['Galiziana', 'Spagna, selezione Discarlux. Carattere deciso, grasso particolarmente saporito', '120', ''], ['Simmental', 'Germania, selezione Discarlux. Succulenta, gusto delicato ma persistente', '115', ''],
    ['Vergara Angus Spagna', 'Selezione spagnola di Aberdeen Angus, elevata marezzatura', '110', ''], ['Marchigiana', 'Italia, selezione Meat Premium. Tendenzialmente magra, fibra compatta', '90', ''],
    ['Frisona', 'Belgio, selezione Discarlux. Fibra morbida, equilibrio tra magro e grasso', '90', ''], ['Red Krowa', 'Polonia. Rosso intenso e marcata marezzatura', '85', ''] ] },
  { id: 'tagliate', nome: 'Tagliate, cuberoll, filetti', intro: 'Tagli diversi, la stessa brace.', voci: [
    ['Tagliata di filetto', 'Con rucola e scaglie di grana', '32', '7'], ['Tagliata di entrecôte Irlanda', 'Con rucola e scaglie di grana', '30', '7'],
    ['Cuberoll Black Angus Australia', '300 gr', '11/hg', ''], ['Cuberoll Black Angus Uruguay', '300 gr', '11/hg', ''], ['Cuberoll Irlanda sel. Kepak', '300 gr', '9/hg', ''],
    ['Filetto alla brace', '250 gr. Provenienza Francia', '30', ''], ['Filetto al pepe verde', '250 gr', '32', '1,7,15'], ['Filetto al vino rosso', '250 gr', '32', '1,7,12'], ['Filetto al limone', '250 gr', '32', '1,7'] ] },
  { id: 'panini', nome: 'Panini e hamburger', intro: 'Da gustare a due mani. Anche gluten free, + 2,50.', voci: [
    ['Americano', 'Bun al sesamo, hamburger 200 gr, crispy bacon, cipolla caramellata, cheddar, insalata croccante', '12', '1,7'],
    ['Gustoso', 'Bun al sesamo, hamburger 200 gr, parmigiana di melanzane, scamorza di Agerola, crispy bacon, patate fresche fritte', '12', '1,7,15'],
    ['Italiano medio', 'Bun al sesamo, hamburger 200 gr, scamorza di Agerola, crudo di Parma, rucola, melanzane a funghetto', '12,5', '1,7'],
    ['Iberico', 'Hamburger di Rubia Gallega, Jamón de Bellota 100% Ibérico stagionato 36 mesi, songino e la nostra mayo spicy', '15', ''],
    ['Zingara', 'Fette croccanti di pane in pala, crudo di Parma, scamorza di Agerola, insalata, pomodoro', '8', '1,7'],
    ['Il Chianchiere', 'Sfilatino all’olio, entrecôte Kepak irlandese, friarielli e fonduta', '16', '1,7,14'],
    ['Hamburger all’italiana', 'Al piatto. Macina Capo Horn 200 gr, scamorza di Agerola, bacon e parmigiana di melanzane', '11', '1,7,15'],
    ['Hamburger Capohorn', 'Al piatto. Macina Capo Horn 200 gr, patate al forno, melanzane a funghetto, scamorza affumicata di Agerola', '14', '1,7,15'] ] },
  { id: 'contorni', nome: 'Contorni e dolci', intro: 'Verdure, cotture alla brace e dolci fatti ogni giorno nel nostro laboratorio.', voci: [
    ['Parmigiana rossa', '', '5,5', '1,7,15'], ['Patate al forno', '', '5,5', '15'], ['Verdure grigliate miste', '', '5,5', '14'], ['Cipolla caramellata', '', '5,5', ''],
    ['Purè al parmigiano', '', '8', '7,15'], ['Funghi porcini', '', '7,5', '14'], ['Funghi champignon', '', '6', '14'],
    ['Contorni', 'Melanzane a funghetto, melanzane alla brace, zucca alla brace, patate fresche fritte, friarielli, insalata, pomodoro, zucchine', '3', ''],
    ['Pan di Stelle', '', '5,5', '1,5,7'], ['Cheesecake', 'Lotus, Nutella, frutti di bosco o pistacchio', '5,5', '1,7'], ['Tiramisù', '', '5,5', '1,7'], ['Croccante all’amarena', '', '5,5', '1,7,8'], ['Croccante al caramello', '', '5,5', '1,5,7'] ] },
  { id: 'bere', nome: 'Da bere', intro: '', voci: [
    ['Leffe rossa', '8,2% · 33 cl', '5', ''], ['Leffe chiara', '6,6% · 33 cl', '5', ''], ['Schöfferhofer Weizen', '5% · 50 cl', '6,5', ''], ['DAB Kellerbier', 'Cruda non filtrata, 5,6% · 50 cl', '6,5', ''], ['Radeberger Pilsner', '4,8% · 50 cl', '6,5', ''], ['Norbertus Edelstark', '7,5% · 50 cl', '6,5', ''], ['Norbertus Kardinal', '7,5% · 50 cl', '6,5', ''], ['Birra senza glutine', '', '4,5', ''], ['Birra 0% alcool', '', '4,5', ''],
    ['Acqua naturale o gasata, Ferrarelle', '', '2,5', ''], ['Coca-Cola, Coca-Cola Zero, Fanta, Sprite', '', '3', ''],
    ['Gin tonic', 'Hendrick’s 8 · Tanqueray, Gin Mare, Roku, Nordés 12', '8–12', ''], ['Distillati', 'Diplomático Mantuano 6 · Reserva Exclusiva 8 · Zacapa 8 · François Peyrot 7 · Nikka 7 · Talisker Port Ruighe 9', '6–9', ''] ] },
];
export const ALLERGENI = ['Glutine', 'Uova e derivati', 'Pesce', 'Molluschi', 'Arachidi e derivati', 'Soia', 'Lattosio', 'Frutta a guscio', 'Sedano', 'Senape', 'Sesamo', 'Anidride solforosa e solfiti', 'Lupini', 'Peperoncino', 'Pepe'];
export const PERCORSI = [
  { nome: 'Opus', prezzo: 60, t: 'La carne in cinque atti, dal crudo alla brace.', atti: [['Sottile', 'Bresaola di Wagyu australiano'], ['Crudo', 'Tartare di filetto, lime e pepe rosa'], ['Croccante', 'Croquetas de Jamón Ibérico'], ['Succoso', 'Cubetto di entrecôte, lardo di Colonnata, purè'], ['Intenso', 'Costata selezionata del giorno']] },
  { nome: 'Convivio', prezzo: 45, t: 'Il piacere della tavola, dalla cucina alla brace.', atti: [['Antipasto', 'I sei assaggi Capohorn'], ['Primo a scelta', 'Fusilloni alla zucca, genovese o cacio e pepe'], ['La brace', 'Tagliata di entrecôte Angus irlandese']] },
];
