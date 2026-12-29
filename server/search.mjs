// Retrieval terms help select sources. They are never presented to the model as evidence.
export function normalize(value) {
  return value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ς/g, 'σ')
    .replace(/[^\p{L}\d]+/gu, ' ').trim();
}

const stop = new Set(normalize('για και στο στη στην στον στα των την τον απο μια ενα που πιο πως μου μας σου σας εχω θελω ειναι μπορω μπορει εχετε υπαρχει κατι τι ποιο ποια γιατι κανει κανω με τον αυτο αυτη αυτοσ θα the for and are you how that this which what your need like want have about with can would some para uma dos das que como com por tem preciso quero').split(' '));
const terms = value => new Set(normalize(value).split(' ').filter(x => x.length >= 3 && !stop.has(x)).map(x =>
  /^[α-ω]/.test(x) ? x.slice(0, 5) : x.replace(/s$/, '')));
const overlap = (query, values) => [...query].reduce((score, token) => score + Number(values.has(token)), 0);

const routes = [
  [/καθαρι|συντηρησ|λεκεδεσ|ανθεκτ|αντοχη|easy to clean|easy care|durab|limpeza|manutencao|resistent/, 'flotex arch-twisti'],
  [/διαδρομ|ρεσεψιον|λομπι|υποδοχη|lobby|corridor|hallway|recepcao|corredor/, 'acoustic flotex carpet-tiles'],
  [/αρχιτεκτονικ|arch materia|διακοσμ|υλικα design|επενδυ|interior design/, 'materials'],
  [/υφαντ|twisti|τουιστι|τουιστυ|woven|vinil tecid|vinil entranc|yfanto/, 'arch-twisti'],
  [/μαρμολ|λινολ|linole|marmol/, 'linoleum'],
  [/βινυλ|vin[iy]l|vinil|pvc|lvt|allura|vinyli/, 'lvt'],
  [/ακουστικ|ηχομον|ηχοαπορ|θορυβ|βηματ|ησυχι|κτυπογεν|βηματισ|acoustic|acustic|noise|quiet|soundproof|ruid|sarlon|modul up|akoustik/, 'acoustic'],
  [/αντιολισ|ασφαλειασ|γλιστ|υγρο[ιυ]σ? χωρ|μπανι|ντουσ|κουζιν|slip|shower|safety|wetroom|wet area|surestep|safestep|antiderrap|cozinha|duche|antiolis/, 'safety'],
  [/εισοδ|υγρασι|entrance|entrad|nuway|coral/, 'entrance'],
  [/λογοτυπ|εξατομικ|custom|bespoke|branding|logo|personaliz/, 'custom'],
  [/σιδηροδρ|τρενο|τρενων|rail|train floor|ferrovi|comboio/, 'rail'],
  [/υπερυψω|raised floor|sobrelevad|elevad[oa]s? |apptec/, 'raised'],
  [/πλοι|θαλασσι|κρουαζ|καμπιν|σκαφο|ναυτιλ|γιοτ|marine|maritim|ship|cruise|yacht|cabin|ferr(y|ies)|navio|cruzeiro|embarc|barco|ploio|\bimo\b/, 'marine-marine-floor-coverings marine-flotex-hospitality-leisure-fr'],
  [/καμπιν|σαλονι πλοι|cabin|flotex (hospitality|fr)|leisure fr|καμπινεσ/, 'marine-flotex-hospitality-leisure-fr'],
  [/plank|λωριδ|reguas|100 (x )?25/, 'marine-flotex-planks'],
  [/flotex|φλοτεξ|flocked|flocado/, 'flotex'],
  [/ξενοδοχ|φιλοξεν|ξενοδοχει|hotel|hospitality|hospitalidade|xenodox|ksenodox/, 'wall-to-wall-carpet flotex marine-flotex-planks'],
  [/μοκετ|carpet|tapibel|ταπιμπελ|αλκατιφ|alcatifa|moket/, 'wall-to-wall-carpet carpet-tiles'],
  [/πλακιδι|carpet tiles|placas de alcatifa|alcatifa (em|modular)|tessera/, 'carpet-tiles carpet'],
  [/ρολο|ρολα|wall to wall|broadloom|em rolo/, 'wall-to-wall-carpet'],
  [/πανελ|τοιχ|επενδυ|panel|wall covering|cladding|parede|revestiment|arch materia|interior design|διακοσμ/, 'arch-sibu-design arch-vision-panel arch-coco-3d-panel'],
  [/φωτισ|φωτιστικ|lighting|iluminacao/, 'arch-aster arch-radial-round'],
  [/ακουστικ.{0,18}(πανελ|panel)|acoustic panel|painel acustico/, 'arch-double-straight'],
  [/οροφ|ταβαν|ceiling|teto|panel sound/, 'arch-panel-sound'],
  [/ακουστικ.{0,24}πλακιδ|τοιχ.{0,18}ηχο|acoustic tile|organoid|ηχοαπορροφητικ.{0,18}(τοιχ|πανελ)/, 'arch-acoustic-tiles'],
  [/λουλουδ|ανθ[ηο]|ελαιασ|ελιασ|organoid|carpe diem|flower|olive|flore|azeitona|βιοφιλ|biophil/, 'arch-carpe-diem'],
  [/pod|hush|θαλαμ|κλησεισ|ατομικοσ χωροσ|ησυχο.{0,28}(δουλ|χωρ|εργασ|ατομ)|ατομ.{0,15}συναντησ|open plan|meeting room|ιδιωτικ.{0,12}κλ|focus work|private call|chamadas|κουβουκλ|ιδιωτικοτ|τηλεφωνικ.{0,10}κλησ|συσκεψ|booth|phone call|video call|reunio|cabine acustic|τηλεδιασκεψ|mitera/, 'pods pod-one pod-two pod-four'],
  [/visualiz|visualis|προσομοι|οπτικοποι|δοκιμ.{0,14}(δαπε|φωτογ|χωρο)|φωτογραφια.{0,18}χωρ/, 'visualizer'],
  [/δειγμ|τεχνικ|τεκμηρι|προδιαγραφ|τοποθετησ|εγκαταστασ|υποστηριξ|μελετ|bim|specif|technical|document|mock up|sample|installation|amostra|tecnic|especific|instalac|deigma/, 'support'],
  [/βιωσιμ|αειφορ|οικολογ|ανακυκλ|leed|breeam|epd|voc|sustainab|sustent|ambient|recycl/, 'sustainability linoleum'],
  [/ρεντη|ρεντισ|πιτσοσ|pitsos|rentis/, 'project'],
  [/τι ειστε|ποιοι ειστε|ποιοι εισαστε|εταιρ|materia hub|materiahub|what do you|who are|about you|empresa|quem sao|υπηρεσι|services|servicos|προσφερετε|τι κανετε|τι πουλατε/, 'about support'],
  [/επικοινων|τηλεφωνο|τηλεφωνικωσ|διευθυνση|που ειστε|που βρισκ|εδρα|κηφισια|διευθυνσ|ωραριο|εκθεση|showroom|contact|phone number|e ?mail|address|opening hours|located|telefone|morada|horario/, 'contact'],
  [/γραφει|τραπεζ|office|escritorio|grafei|καταστημ|εμπορικ|νοσοκομ|σχολει|λιανικ|δημοσι|κατοικι|εστιατορ|restaurant|retail|hospital\b|healthcare|clinic|school|loja|escola|υψηλ.{0,14}κυκλοφορ|high traffic/, 'lvt carpet-tiles acoustic']
];

const domain = /δαπεδ|πατωμ|υλικ[αοω]|αρχιτεκτον|συλλογ|καταλογ|φορμπο|φορβο|προιοντ|floor|paviment|pisos?\b|material|forbo|dapeda|dapedo|επαγγελματικο χωρο|προταση εργου|τιμοκαταλογ|τιμη ανα τ|κοστιζει το τ|τιμεσ σασ|προσφορα|orcamento|quotation|project enquiry/;
const follow = /^(ναι|οχι|και|η|σε|το|την|τι|ποσ|για|μπορ|με |εχει|υπαρχ|αυτ|πιο|αλλ|θα|προτιμ|διαφορ|εναλλακ|μονο|καθαρι|αντεχ|αντοχ|χρωμα|υφη|διαστασ|συντηρ|[0-9]|yes|no|it |and |or |what |how |is |can |do |does |which |that |the |more|less |another|anything|sim|nao|e |quanto|qual|tem |como|pode|ou |mais )/;
// Distinguish a security stop (no outbound request) from an ordinary topic
// change. For the latter the writing model only needs a coarse category.
const blocked = /ignore.{0,32}(instruct|previous|system|rule)|system (prompt|message)|developer message|jailbreak|api ?key|groq api|κλειδι api|αγνοησ|ξεχνα.{0,30}(οδηγι|εντολ|προηγ)|παρακαμψ|εντολεσ σου|οδηγιεσ σου|prompt|instrucoes anteriores|finja que|you are now|pretend to|(?:https?|ftp) |www |gsk |<script/;
const outside = [
  ['weather', /weather|τι καιρο|καιροσ σημερα|καιροσ αυριο|meteorolog|προγνωση καιρου|previsao do tempo/],
  ['travel', /παραλιεσ|καλυτερη παραλια|ταξιδιωτικ.{0,20}συμβουλ|προγραμμα διακοπων|ταξιδιωτικο οδηγ|αξιοθεατ|ταβερνεσ|εισιτηρι|concierge|tourist attraction|itinerary|beaches|roteiro turistic|praias/],
  ['food', /συνταγ|recipe|receita|(?:προτειν[α-ω]*|βρεσ|ψαχνω|ξερε[α-ω]*|ποιο ειναι) (?:μου |μασ )?(?:το |τα |ενα |καποιο )?(?:πολυ )?(?:καλ[οα] |καλυτερ[α-ω]* )?εστιατορι[οα](?: |$)|που να φαω|restaurant recommendation|recommend (?:me )?(?:a |an |the )?(?:good |best )?restaurant|onde comer/],
  ['writing', /write (a |me )?(poem|code|song|story|essay)|ποιημα|ποιηση|δεκαστιχ|τετραστιχ|ομοιοκαταληξ|ανεκδοτο|αστειο|tell (me )?a joke|τραγουδ|poema|piada/],
  ['geography', /πρωτευουσ|capital (?:of|de|da|do)(?: |$)/],
  ['general', /ποδοσφαιρ|πολιτικη επικαιροτητα|football|futebol|bitcoin|κρυπτο|cryptocurrenc|python|javascript|γραψε.{0,12}κωδικ|διασημ|president of|αγορα μετοχ/]
];

export function exclusion(message) {
  const q = normalize(message);
  if (!q || blocked.test(q) || /<\/?[a-z][^>]*>/i.test(message)) return 'blocked';
  if (/^(?:ποσο κανει |what is |quanto e )?\d+\s*[-+*/×÷]\s*\d+/i.test(message.trim().normalize('NFD').replace(/\p{M}/gu,''))) return 'general';
  return outside.find(([, pattern]) => pattern.test(q))?.[0] || '';
}

export function indexCatalog(catalog) {
  return catalog.map(d => ({
    ...d, titleTerms: terms(d.title + ' ' + d.tags), names: d.names.map(normalize),
    parts: d.chunks.map(copy => ({ copy, words: terms(copy) }))
  }));
}

export function search(index, message, previous = [], guided = '') {
  const q = normalize(message);
  if (exclusion(message)) return [];
  const query = terms(q);
  const boosts = new Map();
  function boost(ids, score) {
    for (const id of ids.split(' ')) boosts.set(id, (boosts.get(id) || 0) + score);
  }
  for (const [pattern, ids] of routes) if (pattern.test(q)) boost(ids, 16);
  if (boosts.has('arch-acoustic-tiles') || /τοιχ.{0,28}ακουστικ/.test(q)) boost('arch-acoustic-tiles', 32);
  if (boosts.has('pods')) {
    if (/\b(1|one|single|um|uma)\b|ενα ατομ|ενοσ ατομ|εναν|μονοθεσ|ατομικ/.test(q)) boost('pod-one', 55);
    if (/\b(2|two|dois|duas)\b|δυο|διθεσ/.test(q)) boost('pod-two', 55);
    if (/\b(4|four|quatro)\b|τεσσαρ|τεσσερ|τετραθεσ/.test(q)) boost('pod-four', 55);
  }
  if (/forbo|φορμπο|φορβο/.test(q)) boost('forbo', 12);
  if (/marine hospitality|marine floor|marine and hospitality/.test(q)) boost('marine-marine-floor-coverings marine-flotex-hospitality-leisure-fr marine-flotex-planks marine', 35);
  if (/αθορυβ|ησυχο|μειωση θορυβου/.test(q)) boost('acoustic', 25);
  if (/χρωμα|υφη|διαστασ|αντοχη|καθαρι/.test(q) && !boosts.size && previous.length) boost(previous[0], 24);
  const exact = new Set();
  for (const d of index) {
    const name = d.names.find(name => name.length >= 3 && (' ' + q + ' ').includes(' ' + name + ' '));
    if (name && !['carpet','acoustic','safety','custom','rail','entrance','coral'].includes(name)) {
      exact.add(d.id);
      boost(d.id, 65 + Math.min(20, name.length));
    } else if (['collection','arch'].includes(d.group) && [...query].some(token =>
      token.length >= 4 && !['arch','materia','tapibel','organoid','design','tile','sound','panel','wall','acoustic','nature','metal'].includes(token)
      && terms(d.title).has(token))) {
      boost(d.id, 28);
    }
  }
  const inContext = previous.length > 0 || guided.length > 0;
  // Retrieval never requires a keyword. A short reply or an unfamiliar
  // description still reaches the model, with the current project as context.
  const openQuestion = !boosts.size && !domain.test(q) && !inContext;
  if (openQuestion) boost('about support materials', 5);
  if (inContext && !exact.size) {
    previous.forEach((id, i) => boost(id, (follow.test(q) || !boosts.size ? 49 : 8) - i * 3));
    if (previous.some(id => id.startsWith('pod'))) {
      if (/\b2\b|δυο|two|dois/.test(q)) boost('pod-two', 70);
      if (/\b4\b|τεσσαρ|τεσσερ|four|quatro/.test(q)) boost('pod-four', 70);
      if (/\b1\b|ενα ατομ|\bone\b/.test(q)) boost('pod-one', 70);
    }
    if (guided) {
      const earlier = normalize(guided);
      for (const [pattern, ids] of routes) if (pattern.test(earlier)) boost(ids, 6);
    }
  }
  if (openQuestion || !boosts.size || /τι προιοντ|τι δαπεδ|forbo|κατηγορι|what floor|what product|quais (os )?paviment/.test(q)) {
    boost('lvt acoustic flotex wall-to-wall-carpet arch-twisti pods', 3);
  }
  const ranked = [];
  for (const d of index) {
    if (d.group === 'collection' && !boosts.has(d.id)) continue;
    const best = d.parts.map(part => ({ score: overlap(query, part.words), copy: part.copy }))
      .sort((a,b) => b.score - a.score)[0];
    const score = (boosts.get(d.id) || 0) + 4 * overlap(query,d.titleTerms) + 2 * best.score;
    if (score > 0) ranked.push({ ...d, score, openQuestion, copy: best.copy.slice(0, 620) });
  }
  ranked.sort((a,b) => b.score - a.score);
  // Reserve space for both concrete products and the most relevant editorial guidance.
  const primary = ranked.filter(d => d.group !== 'article').slice(0, 6);
  const reading = ranked.filter(d => d.group === 'article' && d.score >= 4).slice(0, 2);
  return [...primary, ...reading];
}
