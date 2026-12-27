export type FilterKey = 'ALL' | 'DOSTOEVSKY' | 'KAFKA' | 'CAMUS' | 'OTHERS';

export interface CropRect {
  sheet: keyof typeof SHEETS;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface BookItem {
  id: string;
  indexLabel: string;
  roman: string;
  title: string;
  titleLines: string[];
  author: string;
  filterGroup: Exclude<FilterKey, 'ALL'>;
  year: number;
  genre: string;
  originalLanguage: string;
  cropKey: string;
  spineRatio: number;
  palette: {
    coverBg: string;
    coverInk: string;
    coverMuted: string;
    coverAccent: string;
    spineBg: string;
    spineInk: string;
    spineAccent: string;
    rule: string;
  };
  titleScale?: number;
  coverVariant: 'classic' | 'framed' | 'inverted';
  synopsis: string;
  themes: string[];
  authorBio: string;
  epigraphConcept: string;
  studyNote: string;
  setting: string;
  literaryMovement: string;
}

/**
 * Modular sprite-sheet registry.
 * Replacing any sheet URL or adjusting its crop bounds updates every cover
 * across the 3D shelf and detail view without changing the motion engine.
 */
export const SHEETS = {
  hero: '/src/assets/images/hero_crime_punishment_1798408541444.jpg',
  alpha: '/src/assets/images/sheet_alpha_1798408541526.jpg',
  beta: '/src/assets/images/sheet_beta_1798408542732.jpg',
  gamma: '/src/assets/images/sheet_gamma_1798408544891.jpg',
  delta: '/src/assets/images/sheet_delta_1798408543687.jpg',
  epsilon: '/src/assets/images/sheet_epsilon_1798408545512.jpg',
} as const;

/**
 * Normalized [x0, y0, x1, y1] crop coordinates inside each artwork sheet.
 * Measured directly against the generated 2x2 lithograph plates to trim margins cleanly.
 */
export const CROPS: Record<string, CropRect> = {
  notes: { sheet: 'alpha', x0: 0.044, y0: 0.035, x1: 0.453, y1: 0.460 },
  trial: { sheet: 'alpha', x0: 0.546, y0: 0.035, x1: 0.955, y1: 0.460 },
  crime: { sheet: 'hero', x0: 0.125, y0: 0.088, x1: 0.875, y1: 0.900 },
  metamorphosis: { sheet: 'alpha', x0: 0.044, y0: 0.538, x1: 0.453, y1: 0.962 },
  stranger: { sheet: 'alpha', x0: 0.550, y0: 0.542, x1: 0.951, y1: 0.958 },
  karamazov: { sheet: 'beta', x0: 0.020, y0: 0.018, x1: 0.480, y1: 0.482 },
  castle: { sheet: 'beta', x0: 0.520, y0: 0.018, x1: 0.980, y1: 0.482 },
  nausea: { sheet: 'beta', x0: 0.020, y0: 0.518, x1: 0.480, y1: 0.982 },
  double: { sheet: 'beta', x0: 0.520, y0: 0.518, x1: 0.980, y1: 0.982 },
  fall: { sheet: 'gamma', x0: 0.036, y0: 0.028, x1: 0.461, y1: 0.468 },
  idiot: { sheet: 'gamma', x0: 0.539, y0: 0.028, x1: 0.964, y1: 0.468 },
  blindOwl: { sheet: 'gamma', x0: 0.036, y0: 0.530, x1: 0.461, y1: 0.970 },
  demons: { sheet: 'gamma', x0: 0.539, y0: 0.530, x1: 0.964, y1: 0.970 },
  disquiet: { sheet: 'delta', x0: 0.043, y0: 0.034, x1: 0.455, y1: 0.464 },
  ivanIlyich: { sheet: 'delta', x0: 0.545, y0: 0.034, x1: 0.957, y1: 0.464 },
  steppenwolf: { sheet: 'delta', x0: 0.043, y0: 0.535, x1: 0.455, y1: 0.964 },
  tunnel: { sheet: 'delta', x0: 0.545, y0: 0.535, x1: 0.957, y1: 0.964 },
  dunes: { sheet: 'epsilon', x0: 0.010, y0: 0.010, x1: 0.488, y1: 0.488 },
  hunger: { sheet: 'epsilon', x0: 0.512, y0: 0.010, x1: 0.990, y1: 0.488 },
  plague: { sheet: 'epsilon', x0: 0.010, y0: 0.512, x1: 0.488, y1: 0.990 },
};

/**
 * Returns CSS background-size & background-position rules that cleanly isolate
 * a normalized crop rectangle inside a sprite sheet without distortion.
 */
export function getCropBackgroundStyle(cropKey: string): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
} {
  const rect = CROPS[cropKey];
  const url = SHEETS[rect.sheet];
  const w = rect.x1 - rect.x0;
  const h = rect.y1 - rect.y0;
  const posX = w >= 1 ? 0 : (rect.x0 / (1 - w)) * 100;
  const posY = h >= 1 ? 0 : (rect.y0 / (1 - h)) * 100;
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${(100 / w).toFixed(3)}% ${(100 / h).toFixed(3)}%`,
    backgroundPosition: `${posX.toFixed(3)}% ${posY.toFixed(3)}%`,
  };
}

/**
 * Computes SVG <image> coordinates so a clipped rectangle (fx, fy, fw, fh)
 * reveals the exact normalized crop sub-rect of its sprite sheet.
 */
export function getSvgCropImageAttrs(
  cropKey: string,
  fx: number,
  fy: number,
  fw: number,
  fh: number,
): { href: string; x: number; y: number; width: number; height: number } {
  const rect = CROPS[cropKey];
  const cw = rect.x1 - rect.x0;
  const ch = rect.y1 - rect.y0;
  const fullW = fw / cw;
  const fullH = fh / ch;
  return {
    href: SHEETS[rect.sheet],
    x: fx - rect.x0 * fullW,
    y: fy - rect.y0 * fullH,
    width: fullW,
    height: fullH,
  };
}

export const BOOKS: BookItem[] = [
  {
    id: 'notes-from-underground',
    indexLabel: '01',
    roman: 'I',
    title: 'Notes from Underground',
    titleLines: ['Notes from', 'Underground'],
    author: 'Fyodor Dostoevsky',
    filterGroup: 'DOSTOEVSKY',
    year: 1864,
    genre: 'Philosophical Fiction',
    originalLanguage: 'Russian',
    cropKey: 'notes',
    spineRatio: 0.136,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#2C2620',
      coverInk: '#EAE0CE',
      coverMuted: '#B8AC96',
      coverAccent: '#C2A882',
      spineBg: '#2A241E',
      spineInk: '#EAE0CE',
      spineAccent: '#B59B74',
      rule: 'rgba(234,224,206,0.28)',
    },
    synopsis:
      'A bitter, retired civil servant retreats beneath Saint Petersburg to record an acid monologue against utopian rationalism, insisting that human freedom lives in spite, caprice, and consciousness itself.',
    themes: ['Free Will', 'Alienation', 'Hyper-Consciousness', 'Anti-Rationalism'],
    authorBio:
      'Fyodor Dostoevsky (1821–1881) was a Russian novelist and essayist whose psychological depth and moral inquiries transformed modern European fiction after his years of Siberian exile.',
    epigraphConcept: 'Spite as the last refuge of a mind that refuses to become a piano key.',
    studyNote:
      'Split into two starkly contrasted halves—a ferocious philosophical polemic followed by a humiliating episode from youth—the novella pioneers the unreliable confessional voice later echoed throughout existentialist literature.',
    setting: 'Saint Petersburg, Russia',
    literaryMovement: 'Psychological Realism',
  },
  {
    id: 'the-trial',
    indexLabel: '02',
    roman: 'II',
    title: 'The Trial',
    titleLines: ['The Trial'],
    author: 'Franz Kafka',
    filterGroup: 'KAFKA',
    year: 1925,
    genre: 'Existential Fiction',
    originalLanguage: 'German',
    cropKey: 'trial',
    spineRatio: 0.148,
    coverVariant: 'framed',
    palette: {
      coverBg: '#DDD2BE',
      coverInk: '#24211D',
      coverMuted: '#655D51',
      coverAccent: '#4A4339',
      spineBg: '#3D3933',
      spineInk: '#ECE3D3',
      spineAccent: '#ABA08F',
      rule: 'rgba(36,33,29,0.28)',
    },
    synopsis:
      'On the morning of his thirtieth birthday, bank clerk Josef K. is arrested for an unnamed offense and drawn into a labyrinthine attic judiciary whose laws can never be read and whose verdict hovers everywhere.',
    themes: ['Bureaucratic Absurdity', 'Guilt', 'Opaque Power', 'Existential Dread'],
    authorBio:
      'Franz Kafka (1883–1924) was a German-speaking Bohemian writer from Prague whose nocturnal stories and unfinished novels gave modern language its enduring vision of administrative anxiety.',
    epigraphConcept: 'A court that waits behind every ordinary corridor and attic door.',
    studyNote:
      'Published posthumously by Max Brod against Kafka’s instructions, the novel replaces conventional suspense with spatial disorientation: every office, stairway, and chapel bends inward toward an unreachable center.',
    setting: 'Unnamed Central European City',
    literaryMovement: 'Modernist Absurdism',
  },
  {
    id: 'crime-and-punishment',
    indexLabel: '03',
    roman: 'III',
    title: 'Crime and Punishment',
    titleLines: ['Crime and', 'Punishment'],
    author: 'Fyodor Dostoevsky',
    filterGroup: 'DOSTOEVSKY',
    year: 1866,
    genre: 'Psychological Fiction',
    originalLanguage: 'Russian',
    cropKey: 'crime',
    spineRatio: 0.168,
    coverVariant: 'classic',
    palette: {
      coverBg: '#E6D9C3',
      coverInk: '#26201A',
      coverMuted: '#6D6050',
      coverAccent: '#6B2F2C',
      spineBg: '#5B2B28',
      spineInk: '#EDE2CF',
      spineAccent: '#C9B190',
      rule: 'rgba(38,32,26,0.26)',
    },
    synopsis:
      'Impoverished former student Rodion Raskolnikov convinces himself that an extraordinary mind stands above moral law. After committing a brutal murder in sweltering Saint Petersburg, he discovers that conscience executes its own slow trial.',
    themes: ['Guilt and Redemption', 'Moral Transgression', 'Poverty', 'Pride'],
    authorBio:
      'Fyodor Dostoevsky (1821–1881) composed his major novels under severe financial pressure, turning Saint Petersburg’s garrets, taverns, and canals into arenas of intense spiritual and ideological collision.',
    epigraphConcept: 'The fevered boundary between theory conceived in a garret and blood spilled on floorboards.',
    studyNote:
      'Written as a serial in The Russian Messenger, the novel pairs detective-story tension with polyphonic debate—pitting Raskolnikov’s utilitarian theory against Porfiry Petrovich’s psychological patience and Sonya’s quiet endurance.',
    setting: 'Saint Petersburg, Russia',
    literaryMovement: 'Psychological Realism',
  },
  {
    id: 'the-metamorphosis',
    indexLabel: '04',
    roman: 'IV',
    title: 'The Metamorphosis',
    titleLines: ['The', 'Metamorphosis'],
    author: 'Franz Kafka',
    filterGroup: 'KAFKA',
    year: 1915,
    genre: 'Absurdist Novella',
    originalLanguage: 'German',
    cropKey: 'metamorphosis',
    spineRatio: 0.132,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#3A3026',
      coverInk: '#EAE0CE',
      coverMuted: '#B8A891',
      coverAccent: '#BFA176',
      spineBg: '#46382C',
      spineInk: '#ECE2D0',
      spineAccent: '#C2A882',
      rule: 'rgba(234,224,206,0.28)',
    },
    titleScale: 0.92,
    synopsis:
      'Traveling salesman Gregor Samsa wakes to find himself transformed into a monstrous vermin. Even as his body ceases to belong to him, his first panic is missing the early train and forfeiting his family’s livelihood.',
    themes: ['Alienation', 'Utility and Value', 'Family Obligation', 'Body and Identity'],
    authorBio:
      'Franz Kafka (1883–1924) worked as an insurance lawyer by day in Prague and wrote his most luminous, haunting works late at night, publishing only a slender selection during his lifetime.',
    epigraphConcept: 'How quickly affection turns to inventory once a body can no longer labor.',
    studyNote:
      'What makes the novella devastating is its matter-of-fact tone: the miracle happens in the very first sentence and is never explained, freeing the narrative to examine the quiet brutality of domestic habit.',
    setting: 'The Samsa Family Apartment',
    literaryMovement: 'Modernism',
  },
  {
    id: 'the-stranger',
    indexLabel: '05',
    roman: 'V',
    title: 'The Stranger',
    titleLines: ['The Stranger'],
    author: 'Albert Camus',
    filterGroup: 'CAMUS',
    year: 1942,
    genre: 'Philosophical Novel',
    originalLanguage: 'French',
    cropKey: 'stranger',
    spineRatio: 0.138,
    coverVariant: 'classic',
    palette: {
      coverBg: '#ECE2CC',
      coverInk: '#24201A',
      coverMuted: '#726755',
      coverAccent: '#9A7D43',
      spineBg: '#C8B894',
      spineInk: '#24201A',
      spineAccent: '#6B562B',
      rule: 'rgba(36,32,26,0.24)',
    },
    synopsis:
      'In French Algiers, Meursault moves through his mother’s funeral, a fleeting romance, and a blinding midday shooting with radical indifference to social scripts—until society condemns him less for murder than for refusing to weep.',
    themes: ['The Absurd', 'Indifference', 'Truth vs. Performance', 'Mortality'],
    authorBio:
      'Albert Camus (1913–1960) was a French-Algerian novelist, journalist, and philosopher awarded the Nobel Prize in Literature in 1957 for illuminating the problem of human conscience in an indifferent universe.',
    epigraphConcept: 'A bleached horizon where heat, silence, and sincerity dissolve expectation.',
    studyNote:
      'Composed in crisp, stripped-back sentences written in the passé composé, Part I observes life as pure sensation while Part II reinterprets those exact moments into a prosecutorial narrative.',
    setting: 'Algiers, Algeria',
    literaryMovement: 'Philosophy of the Absurd',
  },
  {
    id: 'the-brothers-karamazov',
    indexLabel: '06',
    roman: 'VI',
    title: 'The Brothers Karamazov',
    titleLines: ['The Brothers', 'Karamazov'],
    author: 'Fyodor Dostoevsky',
    filterGroup: 'DOSTOEVSKY',
    year: 1880,
    genre: 'Philosophical Novel',
    originalLanguage: 'Russian',
    cropKey: 'karamazov',
    spineRatio: 0.174,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#252930',
      coverInk: '#EBE1CE',
      coverMuted: '#AEB2B7',
      coverAccent: '#C0A574',
      spineBg: '#2A3038',
      spineInk: '#EBE1CE',
      spineAccent: '#BEA372',
      rule: 'rgba(235,225,206,0.26)',
    },
    titleScale: 0.94,
    synopsis:
      'Three radically opposed brothers—sensual Dmitri, skeptical Ivan, and luminous novice Alyosha—converge around their dissolute father’s murder, testing faith, reason, and moral responsibility on a grand tragic stage.',
    themes: ['Faith and Doubt', 'Patricide', 'Active Love', 'Moral Responsibility'],
    authorBio:
      'Fyodor Dostoevsky (1821–1881) completed this final masterwork just four months before his death; it stands as the culmination of his lifelong inquiry into belief, suffering, and human freedom.',
    epigraphConcept: 'Three paths diverging from a single fractured inheritance.',
    studyNote:
      'At its philosophical center sits “The Grand Inquisitor,” Ivan’s prose poem asking whether humanity truly desires terrible freedom—or simply miracle, mystery, and authority.',
    setting: 'Skotoprigonyevsk, Russia',
    literaryMovement: 'Philosophical Realism',
  },
  {
    id: 'the-castle',
    indexLabel: '07',
    roman: 'VII',
    title: 'The Castle',
    titleLines: ['The Castle'],
    author: 'Franz Kafka',
    filterGroup: 'KAFKA',
    year: 1926,
    genre: 'Existential Fiction',
    originalLanguage: 'German',
    cropKey: 'castle',
    spineRatio: 0.154,
    coverVariant: 'framed',
    palette: {
      coverBg: '#DFDACD',
      coverInk: '#282924',
      coverMuted: '#636559',
      coverAccent: '#525A49',
      spineBg: '#5A6050',
      spineInk: '#EEE9DD',
      spineAccent: '#BFC3B3',
      rule: 'rgba(40,41,36,0.25)',
    },
    synopsis:
      'Summoned—or perhaps merely mistaken—as a land surveyor, K. arrives in a snowbound village ruled by a distant hilltop castle. Every errand, messenger, and official promise draws him closer to nothing at all.',
    themes: ['Inaccessibility', 'Outsider Status', 'Exhaustion', 'Hierarchy'],
    authorBio:
      'Franz Kafka (1883–1924) began The Castle in a mountain resort in early 1922; left abruptly unfinished mid-sentence, it was released posthumously to quiet, lasting astonishment.',
    epigraphConcept: 'A silhouette on the ridge that grows farther with every step taken toward it.',
    studyNote:
      'Where The Trial traps its protagonist inside chambers of accusation, The Castle locks K. outside—turning yearning for recognition into an endless winter pilgrimage through rumor and snow.',
    setting: 'Snowbound Alpine Village',
    literaryMovement: 'Modernist Absurdism',
  },
  {
    id: 'nausea',
    indexLabel: '08',
    roman: 'VIII',
    title: 'Nausea',
    titleLines: ['Nausea'],
    author: 'Jean-Paul Sartre',
    filterGroup: 'OTHERS',
    year: 1938,
    genre: 'Existential Novel',
    originalLanguage: 'French',
    cropKey: 'nausea',
    spineRatio: 0.146,
    coverVariant: 'classic',
    palette: {
      coverBg: '#DED7C5',
      coverInk: '#26251F',
      coverMuted: '#65604F',
      coverAccent: '#4C523B',
      spineBg: '#464B37',
      spineInk: '#ECE6D6',
      spineAccent: '#B6B49B',
      rule: 'rgba(38,37,31,0.26)',
    },
    synopsis:
      'In the seaside town of Bouville, solitary historian Antoine Roquentin keeps a journal charting a sudden, vertiginous revulsion: objects, tree roots, and his own hands strip away their comforting labels and confront him with raw existence.',
    themes: ['Contingency', 'Existence Before Essence', 'Solitude', 'Meaning'],
    authorBio:
      'Jean-Paul Sartre (1905–1980) was a French philosopher, playwright, and novelist whose postwar writings established existentialism as a defining cultural and ethical movement of the twentieth century.',
    epigraphConcept: 'When words fall off a chestnut root, nothing remains but sheer unasked-for being.',
    studyNote:
      'Framed as discovered diary pages, Nausea translates austere phenomenology into vivid sensory shock—culminating in Roquentin’s park-bench epiphany about the superfluousness of matter.',
    setting: 'Bouville, France',
    literaryMovement: 'Existentialism',
  },
  {
    id: 'the-double',
    indexLabel: '09',
    roman: 'IX',
    title: 'The Double',
    titleLines: ['The Double'],
    author: 'Fyodor Dostoevsky',
    filterGroup: 'DOSTOEVSKY',
    year: 1846,
    genre: 'Psychological Novella',
    originalLanguage: 'Russian',
    cropKey: 'double',
    spineRatio: 0.136,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#27313C',
      coverInk: '#E6E2D8',
      coverMuted: '#9FB0C0',
      coverAccent: '#8CA3BA',
      spineBg: '#2F3B48',
      spineInk: '#E6E2D8',
      spineAccent: '#9FB3C7',
      rule: 'rgba(230,226,216,0.26)',
    },
    synopsis:
      'After a humiliating evening in Saint Petersburg, meek clerk Yakov Petrovich Golyadkin encounters a man identical to himself in name, face, and history—yet bold, charming, and ruthlessly eager to usurp his life.',
    themes: ['Split Identity', 'Paranoia', 'Social Status', 'The Doppelgänger'],
    authorBio:
      'Fyodor Dostoevsky (1821–1881) published The Double at twenty-four, immediately after Poor Folk; though early critics found it unsettling, its portrait of fractured consciousness proved decades ahead of its time.',
    epigraphConcept: 'Two clerks bowing politely to each other down a narrowing mirror corridor.',
    studyNote:
      'Blending Gogol’s grotesque bureaucracy with acute clinical dread, the novella blurs outer conspiracy and inner disintegration until no stable boundary remains between Golyadkin and his rival.',
    setting: 'Saint Petersburg, Russia',
    literaryMovement: 'Early Psychological Fiction',
  },
  {
    id: 'the-fall',
    indexLabel: '10',
    roman: 'X',
    title: 'The Fall',
    titleLines: ['The Fall'],
    author: 'Albert Camus',
    filterGroup: 'CAMUS',
    year: 1956,
    genre: 'Philosophical Novel',
    originalLanguage: 'French',
    cropKey: 'fall',
    spineRatio: 0.134,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#233142',
      coverInk: '#EAE3D6',
      coverMuted: '#9DAEC2',
      coverAccent: '#B59B69',
      spineBg: '#2C3D52',
      spineInk: '#ECE5D8',
      spineAccent: '#B89E6C',
      rule: 'rgba(234,227,214,0.24)',
    },
    synopsis:
      'Over five misty evenings in an Amsterdam bar, former Parisian defense lawyer Jean-Baptiste Clamence delivers an unsettling confession to a silent listener—unmasking every virtue he once practiced as polished vanity.',
    themes: ['Self-Deception', 'Complicity', 'Judgment', 'Vanity'],
    authorBio:
      'Albert Camus (1913–1960) wrote The Fall near the end of his life, turning away from North African sunlight toward the concentric, wintry canals of northern Europe.',
    epigraphConcept: 'Concentric canals echoing the circles of an unquiet conscience.',
    studyNote:
      'Structured as a dramatic monologue with the interlocutor deliberately erased from the page, the novel draws the reader directly into Clamence’s trap: his confession is really an accusation aimed outward.',
    setting: 'Amsterdam, Netherlands',
    literaryMovement: 'Existential Moral Fiction',
  },
  {
    id: 'the-idiot',
    indexLabel: '11',
    roman: 'XI',
    title: 'The Idiot',
    titleLines: ['The Idiot'],
    author: 'Fyodor Dostoevsky',
    filterGroup: 'DOSTOEVSKY',
    year: 1869,
    genre: 'Philosophical Novel',
    originalLanguage: 'Russian',
    cropKey: 'idiot',
    spineRatio: 0.166,
    coverVariant: 'framed',
    palette: {
      coverBg: '#E4E2DC',
      coverInk: '#252B33',
      coverMuted: '#646F7D',
      coverAccent: '#486082',
      spineBg: '#6B7A8C',
      spineInk: '#F0ECE3',
      spineAccent: '#D2D8DF',
      rule: 'rgba(37,43,51,0.24)',
    },
    synopsis:
      'Prince Lev Myshkin returns from a Swiss sanatorium possessing unguarded compassion and radical honesty. Placed inside cynical Saint Petersburg society, his innocence exposes every hidden cruelty around him.',
    themes: ['Innocence', 'Compassion', 'Beauty and Suffering', 'Social Corruption'],
    authorBio:
      'Fyodor Dostoevsky (1821–1881) drafted The Idiot in Geneva, Vevey, and Florence while mourning the loss of his infant daughter, pouring his longing for pure moral goodness into Prince Myshkin.',
    epigraphConcept: 'A quiet lantern held inside a cold drawing room full of calculating shadows.',
    studyNote:
      'Dostoevsky set himself the perilous task of portraying a “positively beautiful human being.” The resulting tension between Myshkin’s luminous empathy and the society’s violent passions fuels one of literature’s bleakest finales.',
    setting: 'Saint Petersburg, Russia',
    literaryMovement: 'Psychological Realism',
  },
  {
    id: 'the-blind-owl',
    indexLabel: '12',
    roman: 'XII',
    title: 'The Blind Owl',
    titleLines: ['The Blind Owl'],
    author: 'Sadegh Hedayat',
    filterGroup: 'OTHERS',
    year: 1937,
    genre: 'Surrealist Fiction',
    originalLanguage: 'Persian',
    cropKey: 'blindOwl',
    spineRatio: 0.135,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#271E20',
      coverInk: '#E7DCD0',
      coverMuted: '#B89E9B',
      coverAccent: '#A66C68',
      spineBg: '#462629',
      spineInk: '#ECE0D4',
      spineAccent: '#BA8984',
      rule: 'rgba(231,220,208,0.24)',
    },
    synopsis:
      'An isolated pen-case painter addresses his own shadow on the wall, recounting an opium-haunted vision of an ethereal woman, an enigmatic old man, and recurring motifs that fold memory into nightmare.',
    themes: ['Obsession', 'Madness', 'Recurring Memory', 'Spectral Beauty'],
    authorBio:
      'Sadegh Hedayat (1903–1951) was the preeminent pioneer of modern Persian fiction, fusing traditional Iranian imagery with European modernism, folklore, and stark existential pessimism.',
    epigraphConcept: 'There are sores that slowly erode the soul in solitude like a quiet shadow.',
    studyNote:
      'Originally mimeographed in fifty copies in Bombay to evade censorship, The Blind Owl mirrors its own first half inside a darker second register—echoing motifs like a prism turning in dim lamplight.',
    setting: 'Rey and Tehran, Iran',
    literaryMovement: 'Modernist Surrealism',
  },
  {
    id: 'demons',
    indexLabel: '13',
    roman: 'XIII',
    title: 'Demons',
    titleLines: ['Demons'],
    author: 'Fyodor Dostoevsky',
    filterGroup: 'DOSTOEVSKY',
    year: 1872,
    genre: 'Political & Philosophical Novel',
    originalLanguage: 'Russian',
    cropKey: 'demons',
    spineRatio: 0.172,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#321F1E',
      coverInk: '#ECE0CE',
      coverMuted: '#C2A69F',
      coverAccent: '#B55B4D',
      spineBg: '#5A2622',
      spineInk: '#EFE3D1',
      spineAccent: '#C98A77',
      rule: 'rgba(236,224,206,0.25)',
    },
    synopsis:
      'When charismatic nihilist Nikolai Stavrogin and ruthless schemer Pyotr Verkhovensky return to a quiet provincial town, competing ideologies ignite into conspiracy, arson, and moral catastrophe.',
    themes: ['Ideological Fanaticism', 'Nihilism', 'Conspiracy', 'Spiritual Crisis'],
    authorBio:
      'Fyodor Dostoevsky (1821–1881) drew inspiration from an actual political murder in 1869 Moscow to warn against utopian movements that treat living human beings as disposable instruments.',
    epigraphConcept: 'Ideas unleashed in salons returning as smoke across the rooftops at night.',
    studyNote:
      'Also translated as The Possessed or The Devils, the novel moves effortlessly from bitter provincial comedy to apocalyptic tragedy, centered around the enigmatic void of Stavrogin.',
    setting: 'Provincial Russian Town',
    literaryMovement: 'Philosophical Realism',
  },
  {
    id: 'the-book-of-disquiet',
    indexLabel: '14',
    roman: 'XIV',
    title: 'The Book of Disquiet',
    titleLines: ['The Book of', 'Disquiet'],
    author: 'Fernando Pessoa',
    filterGroup: 'OTHERS',
    year: 1982,
    genre: 'Fragmentary Prose',
    originalLanguage: 'Portuguese',
    cropKey: 'disquiet',
    spineRatio: 0.162,
    coverVariant: 'classic',
    palette: {
      coverBg: '#E3D9C7',
      coverInk: '#292622',
      coverMuted: '#6F685C',
      coverAccent: '#485B6E',
      spineBg: '#6B6254',
      spineInk: '#EEE7D9',
      spineAccent: '#CFC5B3',
      rule: 'rgba(41,38,34,0.24)',
    },
    titleScale: 0.94,
    synopsis:
      'Compiled decades after the author’s death from a wooden trunk of loose notes, these luminous meditations by assistant bookkeeper Bernardo Soares turn quiet Lisbon rain, office tedium, and passing clouds into an intimate cathedral of consciousness.',
    themes: ['Interiority', 'Tedium and Wonder', 'Multiple Selves', 'Melancholy'],
    authorBio:
      'Fernando Pessoa (1888–1935) was a Portuguese poet and clerk who spent most of his life quietly in Lisbon inventing dozens of distinct literary heteronyms, leaving over 25,000 manuscripts behind.',
    epigraphConcept: 'A desk by a wet window where entire empires of daydream arise between ledger lines.',
    studyNote:
      'Published in full only in 1982—forty-seven years after Pessoa’s death—the book resists linear plot altogether. Each fragment stands complete as an atmospheric diary entry of perception and doubt.',
    setting: 'Baixa District, Lisbon',
    literaryMovement: 'Modernist Lyric Prose',
  },
  {
    id: 'the-death-of-ivan-ilyich',
    indexLabel: '15',
    roman: 'XV',
    title: 'The Death of Ivan Ilyich',
    titleLines: ['The Death of', 'Ivan Ilyich'],
    author: 'Leo Tolstoy',
    filterGroup: 'OTHERS',
    year: 1886,
    genre: 'Philosophical Novella',
    originalLanguage: 'Russian',
    cropKey: 'ivanIlyich',
    spineRatio: 0.133,
    coverVariant: 'framed',
    palette: {
      coverBg: '#E5DFD3',
      coverInk: '#22211E',
      coverMuted: '#635F56',
      coverAccent: '#3D3B35',
      spineBg: '#32302C',
      spineInk: '#EAE3D6',
      spineAccent: '#A59E91',
      rule: 'rgba(34,33,30,0.24)',
    },
    titleScale: 0.89,
    synopsis:
      'A respected magistrate who built his life around proper appearances slips on a curtain ladder and succumbs to a slow, fatal illness. Stripped of polite distraction, he asks whether everything he called success was quietly false.',
    themes: ['Mortality', 'Authenticity', 'Social Pretense', 'Compassion'],
    authorBio:
      'Leo Tolstoy (1828–1910) was a Russian novelist and moral thinker whose later works stripped prose down to austere clarity after his own intense spiritual crisis in middle age.',
    epigraphConcept: 'One sharp beam of morning light revealing the unlived rooms of a lifetime.',
    studyNote:
      'Opening with colleagues quietly calculating promotions at Ilyich’s funeral, Tolstoy reverses conventional chronology to dissect bourgeois vanity with surgical restraint.',
    setting: 'Imperial Russian Court Town',
    literaryMovement: 'Realism',
  },
  {
    id: 'steppenwolf',
    indexLabel: '16',
    roman: 'XVI',
    title: 'Steppenwolf',
    titleLines: ['Steppenwolf'],
    author: 'Hermann Hesse',
    filterGroup: 'OTHERS',
    year: 1927,
    genre: 'Psychological Novel',
    originalLanguage: 'German',
    cropKey: 'steppenwolf',
    spineRatio: 0.149,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#232C3B',
      coverInk: '#EAE2D2',
      coverMuted: '#A1B0C6',
      coverAccent: '#86A0C4',
      spineBg: '#354D78',
      spineInk: '#EFE9DD',
      spineAccent: '#C0CFE4',
      rule: 'rgba(234,226,210,0.26)',
    },
    synopsis:
      'Reclusive intellectual Harry Haller believes he contains two warring natures—a civilized citizen and a wild wolf of the steppes—until a night of music, strangers, and the surreal Magic Theater shatters his rigid division.',
    themes: ['Duality', 'Self-Transformation', 'Humor', 'Bourgeois Alienation'],
    authorBio:
      'Hermann Hesse (1877–1962) was a German-born Swiss poet, novelist, and painter awarded the Nobel Prize in Literature in 1946 for his lyrical explorations of spiritual individuality.',
    epigraphConcept: 'The wolf trotting silently along the curb is only one shadow among a thousand.',
    studyNote:
      'Blending realistic lodging-house solitude with jazz-age surrealism and a mysterious inset pamphlet, the novel insists that human identity is never a tidy binary but an open theater of possibilities.',
    setting: 'Interwar European City',
    literaryMovement: 'Modernist Expressionism',
  },
  {
    id: 'the-tunnel',
    indexLabel: '17',
    roman: 'XVII',
    title: 'The Tunnel',
    titleLines: ['The Tunnel'],
    author: 'Ernesto Sabato',
    filterGroup: 'OTHERS',
    year: 1948,
    genre: 'Psychological Novel',
    originalLanguage: 'Spanish',
    cropKey: 'tunnel',
    spineRatio: 0.136,
    coverVariant: 'inverted',
    palette: {
      coverBg: '#222828',
      coverInk: '#E7E1D6',
      coverMuted: '#9FB0AE',
      coverAccent: '#7C9996',
      spineBg: '#2B3636',
      spineInk: '#EAE4D8',
      spineAccent: '#90AEAA',
      rule: 'rgba(231,225,214,0.24)',
    },
    synopsis:
      'From a prison cell, painter Juan Pablo Castel confesses why he murdered María Iribarne—the single stranger who seemed to glimpse a tiny hidden window inside one of his canvases, promising an end to his airtight loneliness.',
    themes: ['Obsession', 'Isolation', 'Jealousy', 'Subjectivity'],
    authorBio:
      'Ernesto Sabato (1911–2011) was an Argentine physicist turned novelist and essayist who later chaired Argentina’s commission investigating the disappeared, earning deep moral esteem across Latin America.',
    epigraphConcept: 'Parallel glass corridors running side by side without ever touching.',
    studyNote:
      'Admired by Albert Camus, who championed its French translation, The Tunnel strips existential solitude to razor tension: Castel’s relentless logic ironically blinds him to every human reality.',
    setting: 'Buenos Aires, Argentina',
    literaryMovement: 'Existential Noir',
  },
  {
    id: 'the-woman-in-the-dunes',
    indexLabel: '18',
    roman: 'XVIII',
    title: 'The Woman in the Dunes',
    titleLines: ['The Woman', 'in the Dunes'],
    author: 'Kōbō Abe',
    filterGroup: 'OTHERS',
    year: 1962,
    genre: 'Allegorical Fiction',
    originalLanguage: 'Japanese',
    cropKey: 'dunes',
    spineRatio: 0.147,
    coverVariant: 'classic',
    palette: {
      coverBg: '#E4D2B3',
      coverInk: '#28211A',
      coverMuted: '#6D5B44',
      coverAccent: '#825C36',
      spineBg: '#9B7B54',
      spineInk: '#F5ECDC',
      spineAccent: '#E2CFB0',
      rule: 'rgba(40,33,26,0.24)',
    },
    titleScale: 0.91,
    synopsis:
      'An amateur entomologist misses the last bus along a windswept coast and accepts shelter inside a sunken house at the bottom of a dune pit. By morning the rope ladder is gone, and he must shovel shifting sand alongside its quiet inhabitant.',
    themes: ['Captivity and Freedom', 'Routine', 'Persistence', 'Identity'],
    authorBio:
      'Kōbō Abe (1924–1993) was a Japanese novelist, playwright, and photographer celebrated for austere, Kafka-inflected allegories of urban displacement and fluid identity.',
    epigraphConcept: 'Grains measured against a quiet insistence to dig one more hour before dawn.',
    studyNote:
      'Rendered with crisp scientific detachment, the shifting sand acts simultaneously as prison, clock, and teacher—gradually transforming the protagonist’s panic into unexpected curiosity.',
    setting: 'Coastal Sand Dunes, Japan',
    literaryMovement: 'Postwar Surrealism',
  },
  {
    id: 'hunger',
    indexLabel: '19',
    roman: 'XIX',
    title: 'Hunger',
    titleLines: ['Hunger'],
    author: 'Knut Hamsun',
    filterGroup: 'OTHERS',
    year: 1890,
    genre: 'Psychological Fiction',
    originalLanguage: 'Norwegian',
    cropKey: 'hunger',
    spineRatio: 0.142,
    coverVariant: 'framed',
    palette: {
      coverBg: '#DBD4C6',
      coverInk: '#26231F',
      coverMuted: '#665E52',
      coverAccent: '#4E463A',
      spineBg: '#4A433A',
      spineInk: '#EDE5D7',
      spineAccent: '#B9AE9C',
      rule: 'rgba(38,35,31,0.26)',
    },
    synopsis:
      'An unnamed young writer wanders the chilly streets of Kristiania on the edge of starvation, swinging violently between lucid pride, desperate generosity, and hallucinatory flashes of invention.',
    themes: ['Poverty', 'Pride', 'Creative Fever', 'Perception'],
    authorBio:
      'Knut Hamsun (1859–1952) was a Norwegian novelist who received the Nobel Prize in Literature in 1920; Hunger revolutionized European prose by tracing the restless interior weather of the mind.',
    epigraphConcept: 'Footsteps echoing along empty lamplit cobbles when pride outlasts bread.',
    studyNote:
      'Dispensing with conventional plot, Hamsun records minute fluctuations of nervous energy—making Hunger one of the earliest landmarks of psychological modernism.',
    setting: 'Kristiania (Oslo), Norway',
    literaryMovement: 'Early Modernism',
  },
  {
    id: 'the-plague',
    indexLabel: '20',
    roman: 'XX',
    title: 'The Plague',
    titleLines: ['The Plague'],
    author: 'Albert Camus',
    filterGroup: 'CAMUS',
    year: 1947,
    genre: 'Philosophical Chronicle',
    originalLanguage: 'French',
    cropKey: 'plague',
    spineRatio: 0.156,
    coverVariant: 'classic',
    palette: {
      coverBg: '#E1DBC9',
      coverInk: '#262720',
      coverMuted: '#646556',
      coverAccent: '#525C46',
      spineBg: '#4E5644',
      spineInk: '#EFECE2',
      spineAccent: '#C5C8B5',
      rule: 'rgba(38,39,32,0.24)',
    },
    synopsis:
      'When an epidemic forces the coastal city of Oran into strict quarantine, citizens face exile, boredom, and dread together. Quietly, Dr. Bernard Rieux and a handful of neighbors choose ordinary decency over despair.',
    themes: ['Solidarity', 'Exile', 'Resilience', 'Moral Duty'],
    authorBio:
      'Albert Camus (1913–1960) drafted The Plague during the occupation of France; its measured chronicle voice turns communal crisis into an enduring meditation on human decency.',
    epigraphConcept: 'A shadow moving steadily across sunlit arches while quiet hands keep tending the lamps.',
    studyNote:
      'Told as an objective municipal chronicle whose narrator reveals himself only near the close, the novel refuses heroism in favor of steady, unglamorous persistence.',
    setting: 'Oran, Algeria',
    literaryMovement: 'Humanist Existentialism',
  },
];

export const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: 'ALL', label: 'ALL' },
  { key: 'DOSTOEVSKY', label: 'DOSTOEVSKY' },
  { key: 'KAFKA', label: 'KAFKA' },
  { key: 'CAMUS', label: 'CAMUS' },
  { key: 'OTHERS', label: 'OTHERS' },
];

export const DEFAULT_BOOK_ID = 'crime-and-punishment'; // index 2
export const COLLECTION_YEAR_RANGE = '1846—1982';
