import type { Lang } from './index';

// Application-owned names (rooms, furniture, doors, windows) are English constants in the demonstration plans and templates.
// In Filipino they are translated for display only. Matching is on the exact default name: a household that typed its own
// name keeps it untouched (a user-entered name that happens to equal a default is indistinguishable and reads the same either way).
const BASE: Record<string, string> = {
  'Living room': 'Sala', 'Living and dining': 'Sala at kainan', 'Dining area': 'Kainan', Kitchen: 'Kusina', Bathroom: 'Banyo', Hallway: 'Pasilyo',
  'Sleeping area': 'Tulugan', Bedroom: 'Silid-tulugan', 'Second bedroom': 'Ikalawang silid-tulugan', 'Third bedroom': 'Ikatlong silid-tulugan', Passage: 'Daanan',
  Bed: 'Kama', 'Second bed': 'Ikalawang kama', 'Bunk bed': 'Double-deck na kama', 'Bedside table': 'Mesita sa tabi ng kama', 'Console table': 'Mesang pasilyo', Desk: 'Mesa',
  'Dining table and chairs': 'Mesa at mga upuan', 'Dining table': 'Mesa sa kainan', Table: 'Mesa', Chair: 'Upuan', 'Electric fan': 'Bentilador', 'Kitchen counter': 'Countertop sa kusina',
  'Laundry basket': 'Basket ng labahan', 'Potted plant': 'Halaman sa paso', Refrigerator: 'Ref', 'Shower area': 'Paliguan', Sink: 'Lababo', Slippers: 'Tsinelas',
  Sofa: 'Sopa', 'Storage cabinet': 'Kabinet', 'TV cabinet': 'Lalagyan ng TV', Toilet: 'Inidoro', Wardrobe: 'Aparador', 'Woven rug': 'Banig',
  'Front door': 'Pintuan sa harap', Window: 'Bintana', 'Hall opening': 'Bukas sa pasilyo', 'Kitchen opening': 'Bukas sa kusina',
  Breakfast: 'Almusal', Lunch: 'Tanghalian', Dinner: 'Hapunan', 'Morning assistance': 'Pagtulong sa umaga', 'Evening assistance': 'Pagtulong sa gabi',
  'Follow-up appointment': 'Balik-konsulta', 'Scheduled rehabilitation activity': 'Nakatakdang rehabilitasyon', 'Arrival home': 'Pag-uwi',
  'Evening personal care': 'Personal na pangangalaga sa gabi', 'Overnight assistance': 'Pagtulong sa magdamag', "Children’s bedtime (family)": 'Oras ng tulog ng mga bata (pamilya)',
  "Children's bedtime (family)": 'Oras ng tulog ng mga bata (pamilya)', 'Front door to bed': 'Mula pintuan hanggang kama',
  'Front entrance step': 'Baitang sa pasukan', 'Front step': 'Baitang sa harap',
};
const ENDPOINT: Record<string, string> = { Entrance: 'Pasukan', 'Front door': 'Pintuan', 'Dining table': 'Mesa', Sofa: 'Sopa' };
const THING: Record<string, string> = { bed: 'Kama', door: 'Pinto', window: 'Bintana', room: 'Kuwarto', bedroom: 'Silid-tulugan' };
const GROUP: Record<string, string> = { "Parents'": 'mga magulang', "Children's": 'mga bata', "Child's": 'bata' };
const PLACE: Record<string, string> = { Bathroom: 'banyo', Bedroom: 'silid-tulugan', Kitchen: 'kusina', Living: 'sala', Dining: 'kainan', 'Sleeping area': 'tulugan', 'Second bedroom': 'ikalawang silid-tulugan', 'Third bedroom': 'ikatlong silid-tulugan' };

export function trName(name: string, lang: Lang): string {
  if (lang !== 'fil' || !name) return name;
  if (BASE[name]) return BASE[name];
  const wi = name.match(/^(.*) \(what-if\)$/); if (wi) return `${trName(wi[1], lang)} (kung sakali)`;
  const g = name.match(/^(Parents'|Children's|Child's) (bed|door|room|window)$/); if (g) return `${THING[g[2]]} ng ${GROUP[g[1]]}`;
  const p = name.match(/^(.+)'s (bed|door|room|bedroom|window)$/); if (p) return `${THING[p[2]]} ni ${p[1]}`;
  const rt = name.match(/^(.+) to (.+)$/);
  if (rt) { const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1), a = ENDPOINT[cap(rt[1])] ?? BASE[cap(rt[1])], b = ENDPOINT[cap(rt[2])] ?? BASE[cap(rt[2])]; if (a && b) return `${a} papuntang ${b.charAt(0).toLowerCase()}${b.slice(1)}`; }
  const o = name.match(/^(.+) (door|window)$/); if (o && PLACE[o[1]]) return `${THING[o[2]]} ng ${PLACE[o[1]]}`;
  return name;
}

const phrases = Object.keys(BASE).sort((a, b) => b.length - a.length);
/** Lower-case English furniture phrases inside an engine message ("sofa and dining table and chairs") in Filipino. */
const trPhrase = (s: string) => phrases.reduce((acc, k) => acc.replace(new RegExp('\\b' + k.toLowerCase() + '\\b', 'g'), BASE[k].toLowerCase()), s).replace(/ and /g, ' at ');

/** Filipino form of the engine's and the schedule's own English sentences (numbers and names are carried over untouched). Unknown text is returned as is. */
export function trMsg(msg: string, lang: Lang): string {
  if (lang !== 'fil' || !msg) return msg;
  let m: RegExpMatchArray | null;
  if ((m = msg.match(/^Modeled wheelchair width exceeds the recorded door opening by ([\d.]+) cm\.(?: \((.+): ([\d.]+) cm recorded, ([\d.]+) cm modeled\.\))?$/)))
    return `Mas malapad nang ${m[1]} cm ang wheelchair sa modelo kaysa sa naitalang bukana ng pinto.${m[2] ? ` (${trName(m[2], lang)}: ${m[3]} cm ang naitala, ${m[4]} cm sa modelo.)` : ''}`;
  if ((m = msg.match(/^Modeled wheelchair width exceeds the available gap by ([\d.]+) cm(?: \((.+)\))?\.$/)))
    return `Mas malapad nang ${m[1]} cm ang wheelchair sa modelo kaysa sa pagitan.${m[2] ? ` (${trPhrase(m[2])})` : ''}`;
  if ((m = msg.match(/^The front step is ([\d.]+) cm high\. The recorded maximum threshold for this scenario is ([\d.]+) cm\.$/)))
    return `Ang baitang sa harap ay ${m[1]} cm ang taas. Ang naitalang pinakamataas na kayang daanan sa senaryong ito ay ${m[2]} cm.`;
  if ((m = msg.match(/^The modeled chair cannot make the manoeuvre needed near here: ([\d.]+) cm free, ([\d.]+) cm modeled for a full turn\.$/)))
    return `Hindi magawa ng wheelchair sa modelo ang pagliko rito: ${m[1]} cm ang bakante, ${m[2]} cm ang kailangan sa buong liko.`;
  if (msg === 'Assistance has not been arranged for this activity.') return 'Wala pang kumpirmadong tutulong.';
  if (msg === 'Transportation has not been arranged for this appointment.') return 'Wala pang naka-ayos na sasakyan para sa appointment na ito.';
  if ((m = msg.match(/^A request to (.+) is waiting for a reply\.$/))) return `Naghihintay ng sagot ang hiling kay ${m[1]}.`;
  if ((m = msg.match(/^(.+) declined this request\.$/))) return `Tumanggi si ${m[1]} sa hiling na ito.`;
  if ((m = msg.match(/^(.+) is not marked available (.+)\.$/))) return `Hindi nakatalang available si ${m[1]} sa ${m[2]}.`;
  if ((m = msg.match(/^(.+) is not marked suitable for (.+) assistance\.$/))) return `Hindi nakatalang angkop si ${m[1]} sa ${m[2]} na tulong.`;
  if ((m = msg.match(/^(.+) is assigned to two activities that overlap\.$/))) return `Dalawang gawaing magkapatong ang nakatalaga kay ${m[1]}.`;
  if (/^(An )?[Aa]rchitectural/.test(msg)) return 'Bahagi ito ng gusali. Mananatili ito hanggang magbago ang sukat, at ang anumang pagbabago ay hypothetical na dapat suriin ng propesyonal.';
  if (msg === 'Professional review needed') return 'Magtanong sa care team';
  if (msg === 'Modeled obstruction') return 'May humaharang sa daan';
  if (msg === 'Unresolved') return 'Hindi pa naaayos';
  const FIXED: Record<string, string> = {
    'A geometric model of rectangles on a floor plan. It says nothing about a person’s ability, safety or medical needs.': 'Modelong heometriko ng mga parihaba sa plano ng sahig. Wala itong sinasabi tungkol sa kakayahan, kaligtasan o pangangailangang medikal ng tao.',
    'Measurements are the family’s own inputs. Real homes may differ; check every dimension on site.': 'Ang mga sukat ay mula sa pamilya mismo. Maaaring iba ang totoong bahay; suriin ang bawat sukat sa mismong lugar.',
    'Movement checks cover wheelchair footprints only, on a grid with a few centimetres of resolution.': 'Para lang sa bakas ng wheelchair ang pagsusuri ng galaw, sa gridang may ilang sentimetro ang linaw.',
    'Professional review in this prototype is a simulation. Nothing here is a clinical approval.': 'Simulasyon lang ang pagsusuri ng propesyonal sa prototype na ito. Walang anumang medikal na pag-apruba rito.',
    'Family plan (fictional)': 'Plano ng pamilya (kathang-isip)',
    'No additional purchases recorded.': 'Walang karagdagang binili na naitala.',
    'Partial model: the sizes of the start and destination rooms were not recorded.': 'Bahagyang modelo: hindi naitala ang sukat ng panimulang silid at ng pupuntahan.',
    'Whether stairs are part of the documented plan.': 'Kung bahagi ng plano ang hagdan.',
    'Wheelchair width (what-if)': 'Lapad ng wheelchair (kung sakali)', 'Wheelchair width': 'Lapad ng wheelchair', 'Wheelchair length': 'Haba ng wheelchair',
    'Labor, transport and other costs are shown separately from purchases and may be unknown.': 'Hiwalay na ipinapakita ang gastos sa paggawa, transportasyon at iba pa, at maaaring hindi pa alam.',
  };
  if (FIXED[msg]) return FIXED[msg];
  if ((m = msg.match(/^Care plan, item (\d+)$/))) return `Plano sa pangangalaga, aytem ${m[1]}`;
  if (msg === 'No obstruction found in this model') return 'Walang nakitang sagabal sa modelong ito';
  if (msg === 'Missing measurements') return 'Kailangan ng sukat';
  if (msg === 'Unsupported movement') return 'Hindi pa suportado';
  if (msg === 'No modeled route found') return 'Walang nakitang daan sa modelo';
  if (msg === 'Calculation requires review') return 'Kailangang suriin ang kalkulasyon';
  return msg;
}
