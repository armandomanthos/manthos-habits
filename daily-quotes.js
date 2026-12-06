/* Korte citaten; niet-Nederlandse citaten zijn eigen vertalingen. */
(() => {
  const med = 'https://en.wikisource.org/wiki/The_Thoughts_of_the_Emperor_Marcus_Aurelius_Antoninus/Book_';
  const roman = {2: 'II', 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 10: 'X'};
  const ench = 'https://classics.mit.edu/Epictetus/epicench.html';
  const ethics = 'https://classics.mit.edu/Aristotle/nicomachaen.2.ii.html';
  const nasa = 'https://www.nasa.gov/podcasts/houston-we-have-a-podcast/the-artemis-ii-astronauts-2/';
  const quote = (text, author, source, url) => ({text, author, source: source + ' · eigen vertaling', url});
  const marcus = (text, section) => quote(text, 'Marcus Aurelius', 'Meditaties ' + section, med + roman[section.split('.')[0]]);
  const epictetus = (text, section) => quote(text, 'Epictetus', 'Handboek ' + section, ench);
  const aristotle = (text, section) => quote(text, 'Aristoteles', 'Ethica Nicomachea ' + section, ethics);
  const seneca = (text, letter, section) => quote(text, 'Seneca', 'Brieven aan Lucilius ' + letter + '.' + section, 'https://en.wikisource.org/wiki/Moral_letters_to_Lucilius/Letter_' + letter);
  const astronaut = (text, author) => quote(text, author, 'NASA-interview, The Artemis II Astronauts', nasa);

  window.MANTHOS_DAILY_QUOTES = {
    warrior: [
      epictetus('Sommige dingen heb je in de hand, andere niet.', 1),
      astronaut('Een beetje angst helpt je juist om scherp te blijven.', 'Jeremy Hansen'),
      aristotle('Moedig word je door moedig te handelen.', 'II.1'),
      seneca('We lijden vaker in onze verbeelding dan in werkelijkheid.', 13, 5),
      marcus('Het obstakel voor je handelen kan je juist helpen vooruit te komen.', '5.20'),
      epictetus('Wil je beter worden? Accepteer dan dat anderen je soms voor dwaas aanzien.', 13),
      seneca('Terwijl we uitstellen, snelt het leven voorbij.', 1, 2),
      marcus('Verspil geen tijd aan praten over hoe een goed mens hoort te zijn. Wees er een.', '10.16'),
      quote('Zonder strijd is er geen vooruitgang.', 'Frederick Douglass', 'Toespraak over de emancipatie in West-Indië, 1857', 'https://libraryweb.org/~digitized/books/Two_Speeches_by_Frederick_Douglass.pdf#page=24')
    ],
    guardian: [
      marcus('Wat de bijenkorf niet ten goede komt, komt ook de bij niet ten goede.', '6.54'),
      {text: 'Alleen kun je niets, je moet het samen doen.', author: 'Johan Cruijff', source: 'Cruyff Foundation · Kom in actie', url: 'https://www.cruyff-foundation.org/kom-in-actie/'},
      seneca('Kies zorgvuldig wie je als vriend toelaat. Is de vriendschap er eenmaal, vertrouw hem dan.', 3, 2),
      marcus('We zijn gemaakt om samen te werken, zoals handen en voeten.', '2.1'),
      seneca('Zoek het gezelschap van mensen die het beste in je naar boven halen.', 7, 8),
      marcus('Als je iemand hebt geholpen, waarom zou je dan ook nog lof of iets terug verwachten?', '7.73'),
      marcus('Mensen bestaan voor elkaar. Leer ze iets, of verdraag ze.', '8.59'),
      quote('Verandering hangt af van wat we doen, hoe we denken en wat we onze kinderen leren.', 'Barack Obama', 'Herdenking van de marsen van Selma, 2015', 'https://obamawhitehouse.archives.gov/the-press-office/2015/03/07/remarks-president-50th-anniversary-selma-montgomery-marches')
    ],
    craftsman: [
      aristotle('Wat je moet leren om het te kunnen, leer je door het te doen.', 'II.1'),
      astronaut('Ik heb altijd al graag gesleuteld en uitgezocht hoe dingen werken.', 'Christina Koch'),
      seneca('Filosofie leert je handelen, niet praten.', 20, 2),
      marcus('Van mening veranderen als iemand je terecht corrigeert, doet niets af aan je vrijheid.', '8.16'),
      aristotle('We onderzoeken deugd niet om te weten wat het is, maar om beter te worden.', 'II.2'),
      seneca('Blijf leren leven zolang je leeft.', 76, 3),
      epictetus('Kijk bij wat je overkomt welk vermogen je hebt om ermee om te gaan.', 10),
      marcus('Sta op om het werk te doen waarvoor je als mens gemaakt bent.', '5.1'),
      quote('Eén kind, één leraar, één boek en één pen kunnen de wereld veranderen.', 'Malala Yousafzai', 'Toespraak bij de Verenigde Naties, 2013', 'https://www.un.org/webcast/pdfs/unia1397.pdf#page=3'),
      quote('Goed gedaan is beter dan mooi gezegd.', 'Benjamin Franklin', 'Poor Richard’s Almanack, 1737', 'https://hamilton.gilderlehrman.org/supporting-document/poor-richards-almanac')
    ]
  };
})();
