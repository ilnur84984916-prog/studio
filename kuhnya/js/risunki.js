/* Готовые рисунки блюд: какой к какому названию. Нужен и сайту, и страницам menyu/pdf.html, menyu/ekran.html — поэтому без K. */
window.RISUNKI = (() => {
  const list = [
    [/манты/, 'manty'], [/компот/, 'kompot_stakan'], [/(^| )морс( |$)/, 'mors'], [/бизнес ланч/, 'lanch'], [/^карт\S* пюре/, 'pyure'], [/треугольник/, 'treugolnik'], [/токмач|^лапша домашняя/, 'tokmach'], [/^плов/, 'plov'], [/губадия/, 'gubadiya'],
    [/^капуст(а яз|ный салат)/, 'kapustnyi'], [/оливье/, 'olivye'], [/^самса/, 'samsa'], [/^(куриная котлета|котлета куриная)/, 'kotleta_kur'], [/^татарский суп/, 'tatarskiy_sup'], [/^борщ/, 'borshch'], [/^сельдь под шубой/, 'seld_shuba'], [/^кыстыб/, 'kystybyi'], [/^рис отварной/, 'ris'], [/^лагман \d/, 'lagman'], [/^цезарь/, 'tsezar'],
    [/^паста с ветчиной/, 'pasta'], [/^тефтели/, 'tefteli'], [/горбуша/, 'gorbusha'], [/^свекла с/, 'svekla_orehi'], [/^запечен+ая телятина/, 'telyatina'], [/^солянка/, 'solyanka'], [/^макароны$/, 'makarony_garnir'], [/^(говяжья котлета|котлета говяж)/, 'kotleta_gov'], [/^пицца домашняя/, 'pizza_dom'], [/^гречка/, 'grechka'],
    [/^сметанник/, 'smetannik'], [/^пельмени с бульоном/, 'pelmeni_bulon'], [/^шашлыки? из кур/, 'shashlyk_kur'], [/^мясо по татарски$/, 'myaso_tat'], [/^королевская ватрушка/, 'vatrushka'],
  ];
  const words = t => String(t || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9]+/g, ' ').trim();
  return { list, words, find: name => { const n = words(name), r = list.find(r => r[0].test(n)); return r ? `img/dish/${r[1]}.webp` : null; } };
})();
