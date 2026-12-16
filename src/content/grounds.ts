// Data for the Cricket Grounds 3D explorer (/cricket-grounds).
//
// Coordinate system used by the 3D scene (metres, origin = centre of the pitch):
//   -z  : end where the bowler runs in from (ends[0])
//   +z  : striker's end (ends[1]); striker's stumps are at z = +10.06
//   +x  : off side of a right-handed striker (the bowler's left)
//   -x  : leg side of a right-handed striker
// A left-hander simply mirrors every fielder across x = 0.
//
// Boundary figures are typical rope positions measured from the centre of
// the pitch. They are approximate on purpose: the rope moves with the
// format, the pitch in use and the advertising set-up on the day.

export const PITCH_HALF = 10.06; // 22 yards / 2, stumps to centre
export const POPPING_CREASE_GAP = 1.22; // 4 ft in front of the stumps
export const CIRCLE_RADIUS = 27.43; // 30 yards from the middle stumps

export type FeatureType =
  | "pavilion"
  | "mediaCentre"
  | "scoreboard"
  | "cathedral"
  | "mountain"
  | "sea"
  | "fort"
  | "gasholder"
  | "hills"
  | "trees"
  | "city"
  | "river";

export interface GroundFeature {
  type: FeatureType;
  /** Direction from the centre: 0 = ends[0] (-z), 90 = +x, 180 = ends[1] (+z), 270 = -x. */
  angleDeg: number;
  /** Angular width (degrees) the feature replaces in the stands, if any. */
  spanDeg?: number;
  label?: string;
  color?: string;
}

export interface GroundScene {
  /** bowl = stands all round, mixed = stands with gaps/buildings, bank = grass banks and trees. */
  style: "bowl" | "mixed" | "bank";
  tiers: number;
  standColor: string;
  roof?: boolean;
  roofColor?: string;
  floodlights: "towers" | "ring" | "none";
  /** Real height difference across the ground in metres (+x side higher). */
  slopeDrop?: number;
  features: GroundFeature[];
}

export interface CricketGround {
  slug: string;
  name: string;
  shortName: string;
  city: string;
  country: string;
  flag: string;
  opened: string;
  capacity: string;
  /** [end behind the bowler in the default view, end behind the striker]. */
  ends?: [string, string];
  boundary: {
    /** [towards ends[0], towards ends[1]] in metres from the pitch centre. */
    straight: [number, number];
    /** [+x side, -x side] in metres from the pitch centre. */
    square: [number, number];
    /** Superellipse exponent: 2 = smooth oval, higher = boxier (rugby-shaped) field. */
    shape: number;
  };
  pitch: string;
  summary: string;
  knownFor: string[];
  quirk: string;
  scene: GroundScene;
}

export const GROUNDS: CricketGround[] = [
  // ------------------------------------------------------------------- India
  // Listed first: Narendra Modi Stadium is the default ground.
  {
    slug: "narendra-modi-stadium",
    name: "Narendra Modi Stadium",
    shortName: "Ahmedabad",
    city: "Ahmedabad",
    country: "India",
    flag: "🇮🇳",
    opened: "1982; rebuilt 2020",
    capacity: "about 132,000",
    boundary: { straight: [80, 80], square: [75, 75], shape: 2 },
    pitch: "Varied: the ground has pitches of both red and black soil, so behaviour depends on the strip used.",
    summary:
      "Rebuilt in 2020, the stadium in Motera, Ahmedabad is the largest cricket stadium in the world by capacity. It hosted the 2023 ODI World Cup final, and instead of light towers it uses LED lights fitted along the roof.",
    knownFor: [
      "World's largest cricket stadium by seating capacity",
      "2023 ODI World Cup final",
      "Roof-mounted LED lighting instead of tall light towers",
    ],
    quirk: "With so many pitches on the square, the boundary sizes change a lot depending on which strip is used.",
    scene: {
      style: "bowl",
      tiers: 3,
      standColor: "#1f3c6e",
      roof: true,
      roofColor: "#f1f1f1",
      floodlights: "ring",
      features: [{ type: "city", angleDeg: 210 }],
    },
  },
  {
    slug: "eden-gardens",
    name: "Eden Gardens",
    shortName: "Eden Gardens",
    city: "Kolkata",
    country: "India",
    flag: "🇮🇳",
    opened: "1864",
    capacity: "about 66,000",
    ends: ["High Court End", "Club House End"],
    boundary: { straight: [72, 72], square: [68, 68], shape: 2 },
    pitch: "Good for batting with turn for spinners, especially in the second half of a Test.",
    summary:
      "Eden Gardens is India's oldest active cricket stadium and one of the loudest when full. It hosted the 1987 World Cup final, the famous 2001 Test where India won after following on, and India's first day-night Test in 2019.",
    knownFor: [
      "India's comeback win after following on against Australia in 2001",
      "The 1987 World Cup final",
      "India's first pink-ball Test (2019)",
    ],
    quirk: "Evening dew in winter can make the ball wet and harder for spinners to grip in day-night games.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#384d6b",
      roof: true,
      roofColor: "#e6e6e6",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 180, spanDeg: 30, label: "Club House", color: "#e5ddc8" },
        { type: "city", angleDeg: 60 },
      ],
    },
  },
  {
    slug: "wankhede-stadium",
    name: "Wankhede Stadium",
    shortName: "Wankhede",
    city: "Mumbai",
    country: "India",
    flag: "🇮🇳",
    opened: "1974",
    capacity: "about 33,000",
    ends: ["Garware Pavilion End", "Tata End"],
    boundary: { straight: [70, 70], square: [65, 65], shape: 2 },
    pitch: "Red-soil pitch with good bounce; batting is usually fast-scoring.",
    summary:
      "The Wankhede is a compact stadium close to Marine Drive and the Arabian Sea. Its white fabric roof is one of Mumbai's landmarks, and it hosted the 2011 World Cup final that India won.",
    knownFor: [
      "India's 2011 World Cup win",
      "A white tensile-fabric roof over the stands",
      "Sea breeze that can help swing bowling in the evening",
    ],
    quirk: "Short boundaries and true bounce make big totals common, so captains defend with five fielders deep late on.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#29507a",
      roof: true,
      roofColor: "#ffffff",
      floodlights: "towers",
      features: [
        { type: "sea", angleDeg: 270, label: "Arabian Sea" },
        { type: "city", angleDeg: 90 },
      ],
    },
  },
  {
    slug: "m-chinnaswamy-stadium",
    name: "M. Chinnaswamy Stadium",
    shortName: "Chinnaswamy",
    city: "Bengaluru",
    country: "India",
    flag: "🇮🇳",
    opened: "1969",
    capacity: "about 40,000",
    ends: ["Pavilion End", "BEML End"],
    boundary: { straight: [66, 66], square: [61, 61], shape: 2 },
    pitch: "Flat and fast-scoring; the ball travels well and the short boundaries make 200 a normal T20 total.",
    summary:
      "Home of Royal Challengers Bengaluru, the Chinnaswamy is one of the smallest major grounds in India and famous for huge scores. A sub-surface drainage system lets play restart quickly after rain.",
    knownFor: [
      "Some of the biggest totals in IPL history",
      "Sub-surface (SubAir) drainage that dries the outfield in minutes",
      "Roof-top solar panels that power the stadium",
    ],
    quirk: "With short square boundaries, mistimed shots still clear the rope, so bowlers aim straighter and fuller here.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#7a2430",
      roof: true,
      roofColor: "#e8e8e8",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 0, spanDeg: 28, label: "Pavilion", color: "#e5ddc8" },
        { type: "city", angleDeg: 120 },
        { type: "trees", angleDeg: 240 },
      ],
    },
  },
  {
    slug: "ma-chidambaram-stadium",
    name: "M. A. Chidambaram Stadium",
    shortName: "Chepauk",
    city: "Chennai",
    country: "India",
    flag: "🇮🇳",
    opened: "1916",
    capacity: "about 38,000",
    ends: ["Pavilion End", "V Pattabhiraman Gate End"],
    boundary: { straight: [70, 70], square: [66, 66], shape: 2 },
    pitch: "Dry and slow, turning more and more as a match goes on: one of the best grounds in the world for spin.",
    summary:
      "Chepauk is one of India's oldest Test venues and the home of Chennai Super Kings. It hosted India's first-ever Test win in 1952 and the famous tied Test against Australia in 1986.",
    knownFor: [
      "India's first Test win (1952, against England)",
      "The tied Test against Australia in 1986",
      "A knowledgeable crowd that gave Pakistan a standing ovation after their 1999 win",
    ],
    quirk: "A sea breeze from the Bay of Bengal often arrives in the afternoon and can bring late swing for the quicks.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#c9a227",
      roof: true,
      roofColor: "#ffffff",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 0, spanDeg: 30, label: "Anna Pavilion", color: "#e5ddc8" },
        { type: "sea", angleDeg: 90, label: "Bay of Bengal" },
        { type: "city", angleDeg: 250 },
      ],
    },
  },
  {
    slug: "arun-jaitley-stadium",
    name: "Arun Jaitley Stadium",
    shortName: "Delhi",
    city: "New Delhi",
    country: "India",
    flag: "🇮🇳",
    opened: "1883",
    capacity: "about 35,000",
    boundary: { straight: [68, 68], square: [63, 63], shape: 2 },
    pitch: "Traditionally slow and low with turn later on; white-ball pitches are now much better for batting.",
    summary:
      "Known for most of its life as the Feroz Shah Kotla, Delhi's ground was renamed in 2019. It is where Anil Kumble took all ten wickets in an innings against Pakistan in 1999.",
    knownFor: [
      "Anil Kumble's 10 for 74 against Pakistan (1999)",
      "One of India's oldest international grounds",
      "Home of Delhi Capitals in the IPL",
    ],
    quirk: "Low bounce on worn pitches means bowlers attack the stumps and lbw and bowled dismissals are common.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#24427a",
      roof: true,
      roofColor: "#e6e6e6",
      floodlights: "towers",
      features: [
        { type: "fort", angleDeg: 300, label: "Feroz Shah Kotla ruins" },
        { type: "city", angleDeg: 120 },
      ],
    },
  },
  {
    slug: "rajiv-gandhi-international-stadium",
    name: "Rajiv Gandhi International Cricket Stadium",
    shortName: "Hyderabad",
    city: "Hyderabad",
    country: "India",
    flag: "🇮🇳",
    opened: "2004",
    capacity: "about 39,000",
    ends: ["Pavilion End", "North End"],
    boundary: { straight: [72, 72], square: [67, 67], shape: 2 },
    pitch: "True, hard batting pitch with good carry; spinners come into it on day four and five of Tests.",
    summary:
      "The stadium in Uppal is the home of Sunrisers Hyderabad and has seen some of the highest totals in T20 cricket. It is a regular Test venue on India's home schedule.",
    knownFor: [
      "Record-breaking IPL totals by Sunrisers Hyderabad",
      "A strong home record for India in Tests",
      "Large, open stands with a modern media centre",
    ],
    quirk: "Fast outfield and even bounce reward batters who hit through the line, so captains keep a sweeper on each side.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#e46a1f",
      roof: true,
      roofColor: "#f0f0f0",
      floodlights: "towers",
      features: [
        { type: "mediaCentre", angleDeg: 180, spanDeg: 24, label: "Media centre" },
        { type: "city", angleDeg: 60 },
      ],
    },
  },
  {
    slug: "pca-is-bindra-stadium",
    name: "Punjab Cricket Association IS Bindra Stadium",
    shortName: "Mohali",
    city: "Mohali",
    country: "India",
    flag: "🇮🇳",
    opened: "1993",
    capacity: "about 26,000",
    ends: ["Pavilion End", "City End"],
    boundary: { straight: [70, 70], square: [66, 66], shape: 2 },
    pitch: "Known for pace and bounce by Indian standards, with help for seamers early and in the evenings.",
    summary:
      "Mohali's stadium hosted the 2011 World Cup semi-final between India and Pakistan, one of the most watched cricket matches ever. Its pitches have long been among the quickest in India.",
    knownFor: [
      "India v Pakistan, 2011 World Cup semi-final",
      "Pitches with more pace and bounce than most Indian grounds",
      "Heavy winter dew under lights",
    ],
    quirk: "Winter evenings bring dew and some swing, so the side batting second often has the easier conditions.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#a8323a",
      roof: true,
      roofColor: "#ececec",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 0, spanDeg: 26, label: "Pavilion", color: "#e5ddc8" },
        { type: "city", angleDeg: 180 },
      ],
    },
  },
  {
    slug: "maharaja-yadavindra-singh-stadium",
    name: "Maharaja Yadavindra Singh International Cricket Stadium",
    shortName: "Mullanpur",
    city: "Mullanpur (New Chandigarh)",
    country: "India",
    flag: "🇮🇳",
    opened: "2021",
    capacity: "about 38,000",
    boundary: { straight: [74, 74], square: [69, 69], shape: 2 },
    pitch: "Generally balanced: some help for seamers early, then good for batting once the ball is older.",
    summary:
      "Built on the edge of Chandigarh, this new Punjab Cricket Association ground became the home of Punjab Kings in 2024. It hosted its first men's international, a T20I against South Africa, in December 2025.",
    knownFor: [
      "Home of Punjab Kings since 2024",
      "First men's international in December 2025",
      "India's newest Test venue",
    ],
    quirk: "Open country around the ground means the wind can play a part, helping one end more than the other.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#b53340",
      roof: true,
      roofColor: "#f2f2f2",
      floodlights: "towers",
      features: [
        { type: "hills", angleDeg: 0, label: "Shivalik foothills" },
        { type: "trees", angleDeg: 200 },
      ],
    },
  },
  {
    slug: "sawai-mansingh-stadium",
    name: "Sawai Mansingh Stadium",
    shortName: "Jaipur",
    city: "Jaipur",
    country: "India",
    flag: "🇮🇳",
    opened: "1969",
    capacity: "about 30,000",
    boundary: { straight: [70, 70], square: [65, 65], shape: 2 },
    pitch: "Good for batting with a quick outfield; slows down and helps spin in the second innings.",
    summary:
      "Jaipur's stadium is the home of Rajasthan Royals. MS Dhoni's 183 not out against Sri Lanka here in 2005 was for years the highest ODI score by a wicketkeeper.",
    knownFor: [
      "MS Dhoni's 183* against Sri Lanka (2005)",
      "Home of Rajasthan Royals",
      "Pink-city colours around the stands",
    ],
    quirk: "Dry desert air and a fast outfield mean anything along the ground races to the boundary.",
    scene: {
      style: "mixed",
      tiers: 2,
      standColor: "#d46a8a",
      roof: true,
      roofColor: "#f3e6e6",
      floodlights: "towers",
      features: [
        { type: "fort", angleDeg: 60, label: "Aravalli forts" },
        { type: "city", angleDeg: 220 },
      ],
    },
  },
  {
    slug: "holkar-stadium",
    name: "Holkar Cricket Stadium",
    shortName: "Indore",
    city: "Indore",
    country: "India",
    flag: "🇮🇳",
    opened: "1990",
    capacity: "about 30,000",
    boundary: { straight: [64, 64], square: [58, 58], shape: 2 },
    pitch: "Flat and true; one of the best batting surfaces in India, with very short square boundaries.",
    summary:
      "Indore's ground is one of the smallest international venues in India. Virender Sehwag made 219 here in 2011 and Rohit Sharma hit a 35-ball T20I hundred against Sri Lanka in 2017.",
    knownFor: [
      "Virender Sehwag's 219 in an ODI (2011)",
      "Rohit Sharma's 35-ball T20I hundred (2017)",
      "Some of the shortest boundaries in international cricket",
    ],
    quirk: "Square boundaries are so short that captains often keep both point and square leg on the rope.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#3a6b47",
      roof: true,
      roofColor: "#ededed",
      floodlights: "towers",
      features: [{ type: "city", angleDeg: 90 }],
    },
  },
  {
    slug: "hpca-stadium-dharamsala",
    name: "Himachal Pradesh Cricket Association Stadium",
    shortName: "Dharamsala",
    city: "Dharamsala",
    country: "India",
    flag: "🇮🇳",
    opened: "2003",
    capacity: "about 23,000",
    boundary: { straight: [72, 72], square: [68, 68], shape: 2 },
    pitch: "Lively for India: cool air and bounce give seamers help, especially in the morning.",
    summary:
      "Set about 1,450 metres up in the hills, Dharamsala has snow-capped Himalayan peaks behind the stands and is often called the most beautiful cricket ground in India.",
    knownFor: [
      "The snow-capped Dhauladhar range behind the ground",
      "One of the highest international grounds in the world",
      "Swing and seam that are rare elsewhere in India",
    ],
    quirk: "Thin mountain air helps the ball carry further, while cold mornings help the new ball swing.",
    scene: {
      style: "mixed",
      tiers: 1,
      standColor: "#a8343c",
      roof: false,
      floodlights: "towers",
      features: [
        { type: "mountain", angleDeg: 0, spanDeg: 80, label: "Dhauladhar range" },
        { type: "trees", angleDeg: 180 },
      ],
    },
  },
  {
    slug: "mca-stadium-pune",
    name: "Maharashtra Cricket Association Stadium",
    shortName: "Pune",
    city: "Pune",
    country: "India",
    flag: "🇮🇳",
    opened: "2012",
    capacity: "about 37,000",
    boundary: { straight: [72, 72], square: [66, 66], shape: 2 },
    pitch: "Red soil with bounce; white-ball games are high scoring, Test pitches can turn sharply.",
    summary:
      "Built in Gahunje on the edge of Pune, the MCA Stadium hosted its first Test in 2017, when Australia's left-arm spinner Steve O'Keefe took 12 wickets to beat India.",
    knownFor: [
      "Steve O'Keefe's 12 wickets in the first Test here (2017)",
      "A modern stadium with a large roof over the stands",
      "Hills around the ground on the Mumbai–Pune highway",
    ],
    quirk: "Red-soil Test pitches here can turn from day one, so both sides often pick three spinners.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#2c5f8a",
      roof: true,
      roofColor: "#f2f2f2",
      floodlights: "ring",
      features: [{ type: "hills", angleDeg: 270, label: "Sahyadri hills" }],
    },
  },
  {
    slug: "barsapara-cricket-stadium",
    name: "Barsapara Cricket Stadium",
    shortName: "Guwahati",
    city: "Guwahati",
    country: "India",
    flag: "🇮🇳",
    opened: "2017",
    capacity: "about 40,000",
    boundary: { straight: [72, 72], square: [68, 68], shape: 2 },
    pitch: "Good for batting with even bounce; dew makes defending totals hard in evening matches.",
    summary:
      "The Assam Cricket Association's stadium hosted its first international in 2017 and the North-East's first-ever Test, India v South Africa, in November 2025.",
    knownFor: [
      "The first Test in North-East India (November 2025)",
      "Tea taken before lunch in that Test, because of the early sunset",
      "Heavy evening dew in white-ball games",
    ],
    quirk: "The sun sets early this far east, so Test sessions start earlier than anywhere else in India.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#3f6fa0",
      roof: true,
      roofColor: "#efefef",
      floodlights: "towers",
      features: [
        { type: "hills", angleDeg: 90 },
        { type: "river", angleDeg: 300, label: "Brahmaputra" },
      ],
    },
  },
  {
    slug: "ekana-cricket-stadium",
    name: "Bharat Ratna Shri Atal Bihari Vajpayee Ekana Cricket Stadium",
    shortName: "Lucknow",
    city: "Lucknow",
    country: "India",
    flag: "🇮🇳",
    opened: "2017",
    capacity: "about 50,000",
    boundary: { straight: [74, 74], square: [70, 70], shape: 2 },
    pitch: "Often slow and low with turn, so totals here have been lower than at most IPL grounds.",
    summary:
      "The Ekana in Lucknow is one of India's biggest stadiums and the home of Lucknow Super Giants. It hosted its first international, a T20I against West Indies, in 2018.",
    knownFor: [
      "Home of Lucknow Super Giants",
      "One of the largest stadiums in India",
      "Slow pitches that reward spinners and cutters",
    ],
    quirk: "Long boundaries and slow pitches make it one of the hardest IPL grounds to clear the rope.",
    scene: {
      style: "bowl",
      tiers: 3,
      standColor: "#2b4f9e",
      roof: true,
      roofColor: "#f1f1f1",
      floodlights: "ring",
      features: [{ type: "city", angleDeg: 150 }],
    },
  },
  {
    slug: "greenfield-international-stadium",
    name: "Greenfield International Stadium",
    shortName: "Thiruvananthapuram",
    city: "Thiruvananthapuram",
    country: "India",
    flag: "🇮🇳",
    opened: "2015",
    capacity: "about 50,000",
    boundary: { straight: [72, 72], square: [68, 68], shape: 2 },
    pitch: "Bouncy for India early on, then slower; rain is never far away in Kerala.",
    summary:
      "Kerala's international ground in Kariavattom is surrounded by green hills. Its first international, India v New Zealand in 2017, was cut to eight overs a side by rain.",
    knownFor: [
      "An 8-overs-a-side first international (2017)",
      "Lush tropical setting with palm-covered hills",
      "Quick drainage that saves many rain-hit games",
    ],
    quirk: "Sudden coastal showers mean match lengths are often reduced, so DLS targets are common here.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#2e7a5a",
      roof: true,
      roofColor: "#f4f4f4",
      floodlights: "towers",
      features: [
        { type: "trees", angleDeg: 60, label: "Palm hills" },
        { type: "hills", angleDeg: 240 },
      ],
    },
  },
  {
    slug: "jsca-international-stadium",
    name: "JSCA International Stadium Complex",
    shortName: "Ranchi",
    city: "Ranchi",
    country: "India",
    flag: "🇮🇳",
    opened: "2013",
    capacity: "about 39,000",
    boundary: { straight: [72, 72], square: [68, 68], shape: 2 },
    pitch: "Dry pitches that crack and turn in Tests; good for batting under lights in white-ball games.",
    summary:
      "MS Dhoni's home ground in Ranchi hosted its first ODI in 2013. It became a Test venue in 2017 and is known for spin-friendly surfaces.",
    knownFor: [
      "MS Dhoni's home city",
      "First ODI in January 2013, India v England",
      "Spin-friendly Test pitches",
    ],
    quirk: "Cracks open up quickly on Test pitches, so batting last here is usually the hardest job.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#3b5e8c",
      roof: true,
      roofColor: "#eeeeee",
      floodlights: "towers",
      features: [{ type: "hills", angleDeg: 120 }],
    },
  },
  {
    slug: "aca-vdca-stadium",
    name: "Dr. Y. S. Rajasekhara Reddy ACA-VDCA Cricket Stadium",
    shortName: "Visakhapatnam",
    city: "Visakhapatnam",
    country: "India",
    flag: "🇮🇳",
    opened: "2003",
    capacity: "about 27,500",
    boundary: { straight: [70, 70], square: [65, 65], shape: 2 },
    pitch: "Excellent for batting, with a fast outfield; spinners come in as the pitch dries.",
    summary:
      "Visakhapatnam's stadium sits near the coast of the Bay of Bengal. A young MS Dhoni announced himself here with 148 against Pakistan in 2005, in only his fifth ODI.",
    knownFor: [
      "MS Dhoni's breakthrough 148 against Pakistan (2005)",
      "India's strong record in ODIs here",
      "Sea breeze from the Bay of Bengal",
    ],
    quirk: "Coastal humidity helps the ball swing under lights, then the dew makes it hard to grip.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#2f5d8f",
      roof: true,
      roofColor: "#f0f0f0",
      floodlights: "towers",
      features: [
        { type: "sea", angleDeg: 90, label: "Bay of Bengal" },
        { type: "hills", angleDeg: 270 },
      ],
    },
  },
  {
    slug: "vca-stadium-jamtha",
    name: "Vidarbha Cricket Association Stadium",
    shortName: "Nagpur",
    city: "Nagpur (Jamtha)",
    country: "India",
    flag: "🇮🇳",
    opened: "2008",
    capacity: "about 45,000",
    boundary: { straight: [76, 76], square: [72, 72], shape: 2 },
    pitch: "Large ground with slow pitches that turn; batting gets harder through a Test.",
    summary:
      "The VCA Stadium at Jamtha, outside Nagpur, hosted its first Test in 2008 against Australia, which was Sourav Ganguly's last Test match.",
    knownFor: [
      "Sourav Ganguly's final Test (2008)",
      "One of the biggest playing areas in India",
      "Spin-friendly Test pitches",
    ],
    quirk: "Big boundaries mean lots of twos and threes, so fit fielders in the deep save many runs.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#4a5f2e",
      roof: true,
      roofColor: "#ededed",
      floodlights: "towers",
      features: [{ type: "trees", angleDeg: 200 }],
    },
  },
  {
    slug: "niranjan-shah-stadium",
    name: "Niranjan Shah Stadium",
    shortName: "Rajkot",
    city: "Rajkot",
    country: "India",
    flag: "🇮🇳",
    opened: "2008",
    capacity: "about 28,000",
    boundary: { straight: [70, 70], square: [64, 64], shape: 2 },
    pitch: "One of the flattest batting pitches in India; big totals are normal in all formats.",
    summary:
      "The Saurashtra Cricket Association's ground in Khandheri, Rajkot, was renamed after former BCCI secretary Niranjan Shah in 2023. It hosted its first Test in 2016, against England.",
    knownFor: [
      "High-scoring ODIs and T20Is",
      "First Test in 2016 (India v England)",
      "Home of Saurashtra, Ranji Trophy champions",
    ],
    quirk: "So flat that bowlers rely on change of pace and yorkers more than swing or turn.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#8a4a2a",
      roof: true,
      roofColor: "#efefef",
      floodlights: "towers",
      features: [{ type: "city", angleDeg: 90 }],
    },
  },
  {
    slug: "shaheed-veer-narayan-singh-stadium",
    name: "Shaheed Veer Narayan Singh International Cricket Stadium",
    shortName: "Raipur",
    city: "Raipur",
    country: "India",
    flag: "🇮🇳",
    opened: "2008",
    capacity: "about 65,000",
    boundary: { straight: [76, 76], square: [72, 72], shape: 2 },
    pitch: "Slow with low bounce; seamers who hit the deck and spinners both do well.",
    summary:
      "Raipur's stadium is one of the largest in India by capacity. After years of hosting only IPL and domestic games, it held its first ODI, India v New Zealand, in January 2023.",
    knownFor: [
      "One of India's largest cricket stadiums",
      "First ODI in January 2023",
      "Big outfield with long straight boundaries",
    ],
    quirk: "Long boundaries and a slow pitch make chasing big totals hard here.",
    scene: {
      style: "bowl",
      tiers: 3,
      standColor: "#3d6e8f",
      roof: true,
      roofColor: "#efefef",
      floodlights: "towers",
      features: [{ type: "trees", angleDeg: 270 }],
    },
  },
  {
    slug: "barabati-stadium",
    name: "Barabati Stadium",
    shortName: "Cuttack",
    city: "Cuttack",
    country: "India",
    flag: "🇮🇳",
    opened: "1958",
    capacity: "about 45,000",
    boundary: { straight: [70, 70], square: [66, 66], shape: 2 },
    pitch: "Good for batting with some turn; winter dew under lights makes bowling second harder.",
    summary:
      "Odisha's main ground stands next to the old Barabati Fort, between the Mahanadi and Kathajodi rivers. It has hosted Tests, ODIs and T20Is and is known for big, loud crowds.",
    knownFor: [
      "Set beside the ruins of Barabati Fort",
      "Passionate full-house crowds for white-ball games",
      "One of the oldest international grounds in eastern India",
    ],
    quirk: "Heavy evening dew from the nearby rivers makes the ball wet for whoever bowls second.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#7a5a2c",
      roof: true,
      roofColor: "#ececec",
      floodlights: "towers",
      features: [
        { type: "fort", angleDeg: 300, label: "Barabati Fort" },
        { type: "river", angleDeg: 120, label: "Mahanadi" },
      ],
    },
  },
  {
    slug: "green-park-kanpur",
    name: "Green Park Stadium",
    shortName: "Kanpur",
    city: "Kanpur",
    country: "India",
    flag: "🇮🇳",
    opened: "1945",
    capacity: "about 32,000",
    boundary: { straight: [70, 70], square: [66, 66], shape: 2 },
    pitch: "Slow, low and spin-friendly, the classic Indian Test pitch.",
    summary:
      "Green Park, near the River Ganga, has hosted Test cricket since 1952 and is Uttar Pradesh's oldest international ground. In 2024 India beat Bangladesh here despite rain washing out more than two days.",
    knownFor: [
      "Test cricket since 1952",
      "India's rain-hit win over Bangladesh in 2024 in about two days of play",
      "Spin-friendly pitches",
    ],
    quirk: "Winter fog and early bad light can cut playing time, so captains push the scoring rate.",
    scene: {
      style: "mixed",
      tiers: 1,
      standColor: "#4a6b3a",
      roof: false,
      floodlights: "towers",
      features: [
        { type: "river", angleDeg: 0, label: "River Ganga" },
        { type: "trees", angleDeg: 180 },
      ],
    },
  },
  {
    slug: "brabourne-stadium",
    name: "Brabourne Stadium",
    shortName: "Brabourne",
    city: "Mumbai",
    country: "India",
    flag: "🇮🇳",
    opened: "1937",
    capacity: "about 20,000",
    boundary: { straight: [68, 68], square: [62, 62], shape: 2 },
    pitch: "Good batting pitch with bounce; sea air brings some swing in the evening.",
    summary:
      "The Cricket Club of India's home near Marine Drive has a classic art deco pavilion. It hosted Tests from 1948 and India's first-ever T20I, against Australia, in 2007.",
    knownFor: [
      "India's first T20I at home (2007)",
      "The art deco Cricket Club of India pavilion",
      "Women's internationals and the WPL",
    ],
    quirk: "Sea air from Back Bay helps swing bowlers in the evening, much like the Wankhede next door.",
    scene: {
      style: "mixed",
      tiers: 2,
      standColor: "#3a5a7a",
      roof: true,
      roofColor: "#f2ede0",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 0, spanDeg: 34, label: "CCI Pavilion", color: "#efe6cf" },
        { type: "sea", angleDeg: 270, label: "Back Bay" },
        { type: "city", angleDeg: 120 },
      ],
    },
  },
  {
    slug: "dy-patil-stadium",
    name: "DY Patil Stadium",
    shortName: "Navi Mumbai",
    city: "Navi Mumbai",
    country: "India",
    flag: "🇮🇳",
    opened: "2008",
    capacity: "about 45,000",
    boundary: { straight: [70, 70], square: [66, 66], shape: 2 },
    pitch: "Red soil with good pace and bounce, and plenty of runs in white-ball cricket.",
    summary:
      "The DY Patil Stadium hosted the first IPL final in 2008. In November 2025 it was where India won their first Women's World Cup, beating South Africa in the final.",
    knownFor: [
      "India's first Women's World Cup win (2025)",
      "The first IPL final (2008)",
      "Bounce and carry on red-soil pitches",
    ],
    quirk: "True bounce helps both quick bowlers and batters who like the ball coming onto the bat.",
    scene: {
      style: "bowl",
      tiers: 3,
      standColor: "#2b4b7e",
      roof: true,
      roofColor: "#f1f1f1",
      floodlights: "ring",
      features: [{ type: "hills", angleDeg: 90 }],
    },
  },
  {
    slug: "shrimant-madhavrao-scindia-stadium",
    name: "Shrimant Madhavrao Scindia Cricket Stadium",
    shortName: "Gwalior",
    city: "Gwalior",
    country: "India",
    flag: "🇮🇳",
    opened: "2024",
    capacity: "about 30,000",
    boundary: { straight: [70, 70], square: [66, 66], shape: 2 },
    pitch: "New ground with good bounce and a quick outfield.",
    summary:
      "Gwalior's new stadium hosted its first international, a T20I between India and Bangladesh, in October 2024, bringing international cricket back to the city for the first time since 2010.",
    knownFor: [
      "First international in October 2024",
      "International cricket back in Gwalior after 14 years",
      "The city where Sachin Tendulkar made the first ODI double hundred (2010, at the old ground)",
    ],
    quirk: "A brand-new outfield runs very fast, so the ball races away once it beats the infield.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#7a3048",
      roof: true,
      roofColor: "#efefef",
      floodlights: "towers",
      features: [{ type: "fort", angleDeg: 30, label: "Gwalior Fort" }],
    },
  },

  // ---------------------------------------------------------------- Australia
  {
    slug: "melbourne-cricket-ground",
    name: "Melbourne Cricket Ground (MCG)",
    shortName: "MCG",
    city: "Melbourne",
    country: "Australia",
    flag: "🇦🇺",
    opened: "1853",
    capacity: "about 100,000",
    ends: ["Members End", "Great Southern Stand End"],
    boundary: { straight: [83, 83], square: [84, 84], shape: 2 },
    pitch:
      "A drop-in pitch that usually offers carry for fast bowlers early, then settles into a good batting surface.",
    summary:
      "The MCG is the biggest cricket ground in Australia and staged the first-ever Test match in 1877. Its huge oval field, built to host Australian Rules football in winter, gives some of the longest boundaries in world cricket, so running hard between the wickets and fielders with strong arms matter more here than almost anywhere else.",
    knownFor: [
      "The Boxing Day Test, one of the biggest days on the cricket calendar",
      "Hosted the first Test match (1877) and the first ODI (1971)",
      "Crowds close to 100,000 for big World Cup matches",
    ],
    quirk:
      "With boundaries in the 80-metre range, a well-placed deep fielder can turn a likely six into a catch, and twos and threes are common.",
    scene: {
      style: "bowl",
      tiers: 3,
      standColor: "#2c3e5c",
      roof: true,
      roofColor: "#dfe6ee",
      floodlights: "towers",
      features: [{ type: "city", angleDeg: 300 }],
    },
  },
  {
    slug: "sydney-cricket-ground",
    name: "Sydney Cricket Ground (SCG)",
    shortName: "SCG",
    city: "Sydney",
    country: "Australia",
    flag: "🇦🇺",
    opened: "1848",
    capacity: "about 48,000",
    ends: ["Randwick End", "Paddington End"],
    boundary: { straight: [80, 80], square: [72, 72], shape: 2 },
    pitch:
      "Traditionally the Australian Test pitch that helps spin the most, especially later in the match.",
    summary:
      "The SCG mixes modern stands with heritage buildings: the green-roofed Members Pavilion and Ladies Stand date back more than a century. It hosts the New Year Test every January and has been a Test venue since 1882.",
    knownFor: [
      "The New Year Test and the 'Pink Test' for breast-cancer awareness",
      "Heritage Members and Ladies Stands with green copper roofs",
      "A pitch that rewards spinners more than most in Australia",
    ],
    quirk:
      "Spinners often bowl long spells here, so you will see more close catchers (short leg, silly point) than at other Australian grounds.",
    scene: {
      style: "mixed",
      tiers: 2,
      standColor: "#1f4f7a",
      roof: true,
      roofColor: "#e7ecef",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 270, spanDeg: 40, label: "Members Pavilion", color: "#3d7a5c" },
        { type: "city", angleDeg: 330 },
      ],
    },
  },
  {
    slug: "adelaide-oval",
    name: "Adelaide Oval",
    shortName: "Adelaide",
    city: "Adelaide",
    country: "Australia",
    flag: "🇦🇺",
    opened: "1871",
    capacity: "about 53,500",
    ends: ["City End", "Cathedral End"],
    boundary: { straight: [84, 84], square: [63, 63], shape: 2 },
    pitch:
      "Usually one of the best batting pitches in Australia, with spin coming into play late in a Test.",
    summary:
      "Adelaide Oval is a true oval: long straight boundaries but short square ones, so batters score heavily with cuts, pulls and sweeps. St Peter's Cathedral rises behind one end, and the heritage scoreboard from 1911 is still operated by hand. It staged the first day-night Test with a pink ball in 2015.",
    knownFor: [
      "The first day-night (pink-ball) Test, Australia v New Zealand, 2015",
      "A hand-operated heritage scoreboard from 1911",
      "Short square boundaries and very long straight ones",
    ],
    quirk:
      "Because square boundaries are about 20 metres shorter than straight ones, captains keep deep point and deep square leg busy and bowlers avoid width.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#24354f",
      roof: true,
      roofColor: "#f3f4f2",
      floodlights: "towers",
      features: [
        { type: "cathedral", angleDeg: 180, label: "St Peter's Cathedral" },
        { type: "scoreboard", angleDeg: 90, spanDeg: 18, label: "Heritage scoreboard", color: "#2f5d46" },
        { type: "river", angleDeg: 0 },
      ],
    },
  },
  {
    slug: "the-gabba",
    name: "The Gabba (Brisbane Cricket Ground)",
    shortName: "Gabba",
    city: "Brisbane",
    country: "Australia",
    flag: "🇦🇺",
    opened: "1895",
    capacity: "about 42,000",
    ends: ["Vulture Street End", "Stanley Street End"],
    boundary: { straight: [76, 76], square: [72, 72], shape: 2 },
    pitch: "Pace and bounce: one of the fastest, bounciest Test pitches in the world.",
    summary:
      "The Gabba hosted its first Test in 1931 and became famous as a fortress for Australia, where fast bowlers enjoy steep bounce. The Queensland government has announced that the stadium will be demolished after the 2032 Olympics, with Brisbane cricket moving to a new stadium at Victoria Park.",
    knownFor: [
      "Steep bounce that suits tall fast bowlers",
      "Traditionally the venue of the first Test of an Australian summer",
      "Planned to be replaced after the 2032 Brisbane Olympics",
    ],
    quirk:
      "Extra bounce brings the slips and gully into play, so pace bowlers often attack with three or four slips and a gully.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#5a2340",
      roof: true,
      roofColor: "#e9e9e9",
      floodlights: "towers",
      features: [{ type: "city", angleDeg: 20 }],
    },
  },
  {
    slug: "perth-stadium",
    name: "Perth Stadium",
    shortName: "Perth",
    city: "Perth",
    country: "Australia",
    flag: "🇦🇺",
    opened: "2018",
    capacity: "about 60,000",
    boundary: { straight: [80, 80], square: [75, 75], shape: 2 },
    pitch: "A fast, bouncy drop-in pitch in the tradition of Perth cricket.",
    summary:
      "Perth Stadium is a modern, multi-purpose bowl beside the Swan River that hosted its first Test in December 2018. Drop-in pitches keep alive Perth's reputation for pace and bounce, while the big oval gives long boundaries.",
    knownFor: [
      "One of the newest Test venues in Australia (first Test 2018)",
      "Drop-in pitches prepared for pace and carry",
      "A three-tier bowl with a lightweight roof over the seats",
    ],
    quirk:
      "The afternoon sea breeze (the 'Fremantle Doctor') can help swing bowlers from one end.",
    scene: {
      style: "bowl",
      tiers: 3,
      standColor: "#2a2f3a",
      roof: true,
      roofColor: "#efe9dc",
      floodlights: "ring",
      features: [{ type: "river", angleDeg: 90 }],
    },
  },

  // ------------------------------------------------------------- New Zealand
  {
    slug: "eden-park",
    name: "Eden Park",
    shortName: "Eden Park",
    city: "Auckland",
    country: "New Zealand",
    flag: "🇳🇿",
    opened: "1900",
    capacity: "about 50,000 (smaller for most cricket)",
    boundary: { straight: [55, 58], square: [68, 68], shape: 3.4 },
    pitch: "Drop-in pitches that are usually flat and good for batting.",
    summary:
      "Eden Park is New Zealand's national rugby stadium, so its playing field is rectangular rather than oval. That gives cricket some of the shortest straight boundaries in the international game (around 55 metres), while the square boundaries are much longer. It continues to host cricket because it was approved before the current ICC minimum boundary rules.",
    knownFor: [
      "Very short straight boundaries: mishits down the ground can still go for six",
      "A rectangular, rugby-shaped field",
      "Hosted the 2015 World Cup semi-final between New Zealand and South Africa",
    ],
    quirk:
      "Bowlers try to bowl shorter and wider so batters have to hit square, towards the longer boundaries.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#1d1d1f",
      roof: true,
      roofColor: "#dcdcdc",
      floodlights: "ring",
      features: [{ type: "hills", angleDeg: 120 }],
    },
  },
  {
    slug: "basin-reserve",
    name: "Basin Reserve",
    shortName: "Basin Reserve",
    city: "Wellington",
    country: "New Zealand",
    flag: "🇳🇿",
    opened: "1868",
    capacity: "about 11,600",
    ends: ["Vance Stand End", "Scoreboard End"],
    boundary: { straight: [70, 70], square: [65, 65], shape: 2 },
    pitch: "Grassy early, often helping seam bowlers, before becoming good to bat on.",
    summary:
      "The Basin Reserve is New Zealand's oldest Test ground and sits in the middle of a traffic roundabout in Wellington. Spectators watch from grass banks and a few small stands, and the famous Wellington wind is part of every game here.",
    knownFor: [
      "A heritage-protected ground inside a city roundabout",
      "Grass banks and a traditional, intimate atmosphere",
      "Strong winds that bowlers must bowl into or with",
    ],
    quirk:
      "Captains often choose which end each bowler uses based on the wind: the quickest bowler with the wind behind, the most accurate bowler into it.",
    scene: {
      style: "bank",
      tiers: 1,
      standColor: "#58733f",
      floodlights: "none",
      features: [
        { type: "pavilion", angleDeg: 270, spanDeg: 35, label: "Pavilion", color: "#e8e1cf" },
        { type: "trees", angleDeg: 0 },
        { type: "city", angleDeg: 200 },
        { type: "hills", angleDeg: 60 },
      ],
    },
  },
  {
    slug: "hagley-oval",
    name: "Hagley Oval",
    shortName: "Hagley Oval",
    city: "Christchurch",
    country: "New Zealand",
    flag: "🇳🇿",
    opened: "1867",
    capacity: "about 18,000 with grass banks",
    boundary: { straight: [70, 70], square: [68, 68], shape: 2 },
    pitch: "Lively for seam bowlers, especially in the first session.",
    summary:
      "Hagley Oval is set inside a large park in Christchurch, with grass banks and trees instead of big stands. It became a Test venue in 2014 and opened the 2015 Cricket World Cup.",
    knownFor: [
      "A park setting with grass banks and big trees",
      "Hosted the opening match of the 2015 World Cup",
      "Seam-friendly conditions under cloud cover",
    ],
    quirk: "On green pitches, expect four slips and a gully for the new ball.",
    scene: {
      style: "bank",
      tiers: 1,
      standColor: "#5f7d45",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 90, spanDeg: 30, label: "Pavilion", color: "#e6e0d2" },
        { type: "trees", angleDeg: 0 },
        { type: "hills", angleDeg: 230 },
      ],
    },
  },

  // --------------------------------------------------------------- Sri Lanka
  {
    slug: "r-premadasa-stadium",
    name: "R. Premadasa Stadium",
    shortName: "Premadasa",
    city: "Colombo",
    country: "Sri Lanka",
    flag: "🇱🇰",
    opened: "1986",
    capacity: "about 35,000",
    boundary: { straight: [76, 76], square: [70, 70], shape: 2 },
    pitch: "Slow and low, with grip for spinners as the match goes on.",
    summary:
      "The Premadasa is Sri Lanka's largest cricket stadium and the home of day-night international cricket in Colombo. It is famous for the 952 for 6 declared that Sri Lanka made against India in 1997, the highest team total in Test history.",
    knownFor: [
      "The highest Test total ever: 952/6 dec by Sri Lanka in 1997",
      "Hosted the 2012 World T20 final",
      "Slow surfaces where spin and changes of pace matter",
    ],
    quirk:
      "On slow pitches, captains often have a fielder at short third man and keep the inner ring tight to stop singles.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#24406b",
      roof: true,
      roofColor: "#d9dee6",
      floodlights: "towers",
      features: [{ type: "city", angleDeg: 90 }],
    },
  },
  {
    slug: "galle-international-stadium",
    name: "Galle International Stadium",
    shortName: "Galle",
    city: "Galle",
    country: "Sri Lanka",
    flag: "🇱🇰",
    opened: "1876 (as a racecourse); Test venue since 1998",
    capacity: "about 35,000 with grass banks",
    boundary: { straight: [70, 70], square: [65, 65], shape: 2 },
    pitch: "Dry and turning: one of the best Test grounds in the world for spin bowling.",
    summary:
      "Galle is one of cricket's most beautiful grounds, with the Indian Ocean on two sides and the 17th-century Galle Fort (a UNESCO World Heritage Site) overlooking the field. The ground was badly damaged by the 2004 tsunami and rebuilt. Muttiah Muralitharan took his 800th and final Test wicket here in 2010.",
    knownFor: [
      "The ramparts of Galle Fort, where fans watch for free",
      "Sea views on two sides of the ground",
      "Muralitharan's 800th Test wicket (2010)",
    ],
    quirk:
      "Spin dominates, so you will often see a slip, a leg slip, short leg and silly point all crowding the batter.",
    scene: {
      style: "mixed",
      tiers: 1,
      standColor: "#3a6b55",
      floodlights: "none",
      features: [
        { type: "fort", angleDeg: 90, label: "Galle Fort ramparts" },
        { type: "sea", angleDeg: 150, label: "Indian Ocean" },
        { type: "pavilion", angleDeg: 300, spanDeg: 45, label: "Pavilion", color: "#e9e4d6" },
        { type: "trees", angleDeg: 220 },
      ],
    },
  },
  {
    slug: "pallekele-international-cricket-stadium",
    name: "Pallekele International Cricket Stadium",
    shortName: "Pallekele",
    city: "Kandy",
    country: "Sri Lanka",
    flag: "🇱🇰",
    opened: "2009",
    capacity: "about 35,000 with grass banks",
    boundary: { straight: [75, 75], square: [70, 70], shape: 2 },
    pitch: "More help for seamers than most Sri Lankan grounds, with spin later on.",
    summary:
      "Pallekele sits in a valley near Kandy, surrounded by green hills. It has modern pavilions on one side and grass banks on the other, and hosted matches at the 2011 World Cup and the 2012 World T20.",
    knownFor: [
      "A hill-country setting surrounded by mountains",
      "Matches at the 2011 World Cup and 2012 World T20",
      "Afternoon showers that bring the covers out",
    ],
    quirk: "Rain interruptions are common, so DLS targets are part of many white-ball games here.",
    scene: {
      style: "mixed",
      tiers: 1,
      standColor: "#2f5a7a",
      roof: true,
      roofColor: "#e9eef2",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 270, spanDeg: 60, label: "Pavilions", color: "#e8e8e8" },
        { type: "hills", angleDeg: 90 },
        { type: "hills", angleDeg: 0 },
        { type: "trees", angleDeg: 120 },
      ],
    },
  },

  // ----------------------------------------------------------------- England
  {
    slug: "lords",
    name: "Lord's Cricket Ground",
    shortName: "Lord's",
    city: "London",
    country: "England",
    flag: "🏴",
    opened: "1814 (current site)",
    capacity: "about 31,000",
    ends: ["Nursery End", "Pavilion End"],
    boundary: { straight: [82, 82], square: [68, 60], shape: 2 },
    pitch: "Generally even, with help for seam bowlers under cloud.",
    summary:
      "Lord's is known as the 'Home of Cricket' and is owned by Marylebone Cricket Club (MCC), which writes the Laws of Cricket. The Victorian pavilion with its Long Room faces the futuristic Media Centre at the other end. The most famous feature is the slope: the ground falls by about 2.5 metres from one side to the other.",
    knownFor: [
      "MCC, guardians of the Laws of Cricket",
      "The Pavilion and Long Room, and the honours boards in the dressing rooms",
      "A slope of roughly 2.5 m across the field",
    ],
    quirk:
      "The slope makes the ball move: from the Pavilion End it tends to come down the hill into a right-hander, from the Nursery End away from them. (The slope is exaggerated in the 3D view so you can see it.)",
    scene: {
      style: "mixed",
      tiers: 2,
      standColor: "#f1f1ee",
      roof: true,
      roofColor: "#f8f8f6",
      floodlights: "towers",
      slopeDrop: 2.5,
      features: [
        { type: "pavilion", angleDeg: 180, spanDeg: 40, label: "The Pavilion", color: "#b5563a" },
        { type: "mediaCentre", angleDeg: 0, spanDeg: 30, label: "Media Centre", color: "#f2f2f2" },
        { type: "trees", angleDeg: 330 },
        { type: "city", angleDeg: 240 },
      ],
    },
  },
  {
    slug: "the-oval",
    name: "The Oval (Kennington Oval)",
    shortName: "The Oval",
    city: "London",
    country: "England",
    flag: "🏴",
    opened: "1845",
    capacity: "about 27,500",
    ends: ["Vauxhall End", "Pavilion End"],
    boundary: { straight: [75, 75], square: [70, 70], shape: 2 },
    pitch: "Good pace and bounce early, often taking spin late in the summer.",
    summary:
      "The Oval in south London hosted the first Test match in England, in 1880, and traditionally stages the last Test of the English summer. The Victorian gasholder frames next to the ground are one of the most recognisable backdrops in cricket.",
    knownFor: [
      "The first Test match played in England (1880)",
      "The final Test of the English summer",
      "Historic gasholders beside the ground",
    ],
    quirk: "A large, open outfield: fielders in the deep cover a lot of ground, so batters run plenty of twos.",
    scene: {
      style: "mixed",
      tiers: 2,
      standColor: "#2d3b58",
      roof: true,
      roofColor: "#ececec",
      floodlights: "towers",
      features: [
        { type: "pavilion", angleDeg: 180, spanDeg: 35, label: "Pavilion", color: "#c9b48d" },
        { type: "gasholder", angleDeg: 300, label: "Gasholders" },
        { type: "city", angleDeg: 60 },
      ],
    },
  },

  // ------------------------------------------------------------ South Africa
  {
    slug: "newlands",
    name: "Newlands",
    shortName: "Newlands",
    city: "Cape Town",
    country: "South Africa",
    flag: "🇿🇦",
    opened: "1888",
    capacity: "about 25,000",
    ends: ["Wynberg End", "Kelvin Grove End"],
    boundary: { straight: [70, 70], square: [68, 68], shape: 2 },
    pitch: "Seam movement early, then good batting; spin can play a part late in a Test.",
    summary:
      "Newlands is often called one of the most beautiful grounds in the world because of Table Mountain rising behind it. It has staged Test cricket since 1889 and still has a grass embankment where spectators sit on the slope.",
    knownFor: [
      "Table Mountain as the backdrop",
      "The traditional New Year Test in South Africa",
      "Grass embankments alongside modern stands",
    ],
    quirk: "The strong 'Cape Doctor' south-easterly wind can make one end much harder to bowl from.",
    scene: {
      style: "mixed",
      tiers: 2,
      standColor: "#304a6a",
      roof: true,
      roofColor: "#e7e7e7",
      floodlights: "towers",
      features: [
        { type: "mountain", angleDeg: 300, label: "Table Mountain" },
        { type: "trees", angleDeg: 120 },
      ],
    },
  },
  {
    slug: "the-wanderers",
    name: "The Wanderers Stadium",
    shortName: "Wanderers",
    city: "Johannesburg",
    country: "South Africa",
    flag: "🇿🇦",
    opened: "1956",
    capacity: "about 34,000",
    ends: ["Golf Course End", "Corlett Drive End"],
    boundary: { straight: [80, 80], square: [66, 66], shape: 2 },
    pitch: "Fast and bouncy, and the ball travels further in the thin air at altitude.",
    summary:
      "Nicknamed 'The Bullring' for its steep stands, the Wanderers sits about 1,750 metres above sea level. The ball flies further in the thin air, which helped South Africa chase 438 against Australia in 2006, one of the most famous ODIs ever played.",
    knownFor: [
      "South Africa's 438 chase against Australia (2006)",
      "Steep, enclosed stands that make it very loud",
      "High altitude: the ball carries further",
    ],
    quirk: "With quick, bouncy pitches, fine leg and third man are often deep and slips stay in longer.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#283c58",
      roof: true,
      roofColor: "#e8e8e8",
      floodlights: "towers",
      features: [{ type: "trees", angleDeg: 0 }, { type: "city", angleDeg: 120 }],
    },
  },

  // ------------------------------------------------------------- West Indies
  {
    slug: "kensington-oval",
    name: "Kensington Oval",
    shortName: "Kensington Oval",
    city: "Bridgetown, Barbados",
    country: "West Indies",
    flag: "🌴",
    opened: "1882",
    capacity: "about 28,000",
    ends: ["Malcolm Marshall End", "Joel Garner End"],
    boundary: { straight: [72, 72], square: [66, 66], shape: 2 },
    pitch: "Pace and carry, traditionally among the quickest in the Caribbean.",
    summary:
      "Kensington Oval in Barbados hosted the first Test in the West Indies in 1930. Its ends are named after two great Barbadian fast bowlers, and it staged the 2007 ODI World Cup final and the 2024 T20 World Cup final.",
    knownFor: [
      "The first Test in the West Indies (1930)",
      "Ends named after Malcolm Marshall and Joel Garner",
      "The 2007 and 2024 World Cup finals",
    ],
    quirk: "Sea breeze across the ground can help swing bowlers, so captains often post a third slip early.",
    scene: {
      style: "mixed",
      tiers: 2,
      standColor: "#2a4d7a",
      roof: true,
      roofColor: "#f0f0f0",
      floodlights: "towers",
      features: [{ type: "sea", angleDeg: 240, label: "Caribbean Sea" }, { type: "trees", angleDeg: 60 }],
    },
  },

  // ---------------------------------------------------------------- Pakistan
  {
    slug: "gaddafi-stadium",
    name: "Gaddafi Stadium",
    shortName: "Gaddafi",
    city: "Lahore",
    country: "Pakistan",
    flag: "🇵🇰",
    opened: "1959",
    capacity: "about 34,000",
    boundary: { straight: [75, 75], square: [70, 70], shape: 2 },
    pitch: "Flat and good for batting, with reverse swing a big factor on the abrasive surface.",
    summary:
      "Gaddafi Stadium hosted the 1996 World Cup final and was rebuilt in about four months before the 2025 Champions Trophy, raising its capacity to around 34,000 and adding a new pavilion and LED floodlights.",
    knownFor: [
      "The 1996 World Cup final, won by Sri Lanka",
      "A fast-track rebuild before the 2025 Champions Trophy",
      "Reverse swing on dry, abrasive pitches",
    ],
    quirk: "Bowlers rely on reverse swing in the later overs, so fielders work hard to keep one side of the ball dry.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#1c5a3a",
      roof: true,
      roofColor: "#eaeaea",
      floodlights: "towers",
      features: [{ type: "city", angleDeg: 90 }],
    },
  },

  // -------------------------------------------------------------------- UAE
  {
    slug: "dubai-international-cricket-stadium",
    name: "Dubai International Cricket Stadium",
    shortName: "Dubai",
    city: "Dubai",
    country: "UAE",
    flag: "🇦🇪",
    opened: "2009",
    capacity: "about 25,000",
    boundary: { straight: [75, 75], square: [70, 70], shape: 2 },
    pitch: "Slow and dry; spinners and cutters become more effective as the game goes on.",
    summary:
      "Dubai's stadium is lit by a 'ring of fire' of lights mounted on its roof instead of tall towers, so there are fewer shadows on the field. It has hosted many neutral-venue matches, including the 2021 T20 World Cup final and the 2025 Champions Trophy final.",
    knownFor: [
      "Roof-mounted 'ring of fire' floodlights",
      "2021 T20 World Cup final and 2025 Champions Trophy final",
      "Slow pitches that reward spin",
    ],
    quirk: "Night games bring dew, which is one reason captains often choose to bowl first.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#6b5a3e",
      roof: true,
      roofColor: "#e9e4da",
      floodlights: "ring",
      features: [{ type: "city", angleDeg: 0 }],
    },
  },

  // -------------------------------------------------------------- Bangladesh
  {
    slug: "shere-bangla-national-stadium",
    name: "Shere Bangla National Stadium",
    shortName: "Mirpur",
    city: "Dhaka",
    country: "Bangladesh",
    flag: "🇧🇩",
    opened: "2006 (as a cricket ground)",
    capacity: "about 25,000",
    boundary: { straight: [70, 70], square: [65, 65], shape: 2 },
    pitch: "Slow and low, with spin and cutters very effective.",
    summary:
      "The stadium in Mirpur is the home of Bangladesh cricket. It hosted the opening match of the 2011 World Cup and the 2014 World T20 final, and its slow pitches have made it a hard place for touring sides.",
    knownFor: [
      "Home of the Bangladesh team",
      "2014 World T20 final",
      "Slow, turning pitches",
    ],
    quirk: "Low bounce brings LBW and bowled into play, so bowlers attack the stumps with fielders saving one.",
    scene: {
      style: "bowl",
      tiers: 2,
      standColor: "#1f5d3d",
      roof: true,
      roofColor: "#e6e6e6",
      floodlights: "towers",
      features: [{ type: "city", angleDeg: 270 }],
    },
  },
];

export const GROUND_COUNTRIES: string[] = Array.from(
  new Set(GROUNDS.map((ground) => ground.country)),
);

/** Ground shown when none is picked (grounds page, Rules in 3D). */
export const DEFAULT_GROUND_SLUG = "narendra-modi-stadium";

export const findGround = (slug?: string): CricketGround | undefined =>
  GROUNDS.find((ground) => ground.slug === slug);

export const groundPath = (slug: string) => `/cricket-grounds/${slug}`;

export const DEFAULT_GROUND: CricketGround = findGround(DEFAULT_GROUND_SLUG) ?? GROUNDS[0];

// ------------------------------------------------------------------ Fielding

export type FieldZone = "keeper" | "close" | "ring" | "deep";

export interface FieldingPosition {
  id: string;
  name: string;
  /** Angle seen from the striker: 0 = straight towards the bowler, +90 = square on the off side, 180 = behind. */
  angle: number;
  /** Distance from the striker's stumps in metres, or "deep" to stand just inside the rope. */
  distance: number | "deep";
  zone: FieldZone;
  description: string;
}

export const FIELDING_POSITIONS: FieldingPosition[] = [
  { id: "wk", name: "Wicket-keeper", angle: 180, distance: 14, zone: "keeper", description: "Stands behind the striker's stumps: a long way back to fast bowlers, right up at the stumps to spinners so stumpings are possible." },
  { id: "slip1", name: "First slip", angle: 168, distance: 17, zone: "close", description: "Next to the keeper on the off side, waiting for the thick edge. The most important catching position against pace." },
  { id: "slip2", name: "Second slip", angle: 160, distance: 18, zone: "close", description: "Wider than first slip, catching edges that fly a little further from the keeper." },
  { id: "slip3", name: "Third slip", angle: 152, distance: 19, zone: "close", description: "An attacking extra slip used with the new ball or when the ball is swinging." },
  { id: "gully", name: "Gully", angle: 135, distance: 18, zone: "close", description: "Between the slips and point, catching hard cuts and edges that fly upward off the face of the bat." },
  { id: "legslip", name: "Leg slip", angle: -165, distance: 14, zone: "close", description: "The leg-side mirror of first slip, waiting for glances and gloves down the leg side, often used to spinners." },
  { id: "shortleg", name: "Short leg", angle: -70, distance: 5.5, zone: "close", description: "Very close on the leg side, wearing a helmet, catching bat-pad chances against spin or short-pitched bowling." },
  { id: "sillypoint", name: "Silly point", angle: 95, distance: 5.5, zone: "close", description: "Very close on the off side, catching edges that pop up off the bat and pad against spin." },
  { id: "sillymidoff", name: "Silly mid-off", angle: 25, distance: 9, zone: "close", description: "Close in front of the batter on the off side, waiting for a mistimed drive." },
  { id: "sillymidon", name: "Silly mid-on", angle: -25, distance: 9, zone: "close", description: "Close in front of the batter on the leg side, for a mistimed push or flick." },
  { id: "point", name: "Point", angle: 100, distance: 24, zone: "ring", description: "Square on the off side inside the circle, stopping cuts and saving the single." },
  { id: "coverpoint", name: "Cover point", angle: 78, distance: 24, zone: "ring", description: "Between point and cover. Often the best fielder in the side because so many shots go there." },
  { id: "cover", name: "Cover", angle: 60, distance: 24, zone: "ring", description: "In front of square on the off side, stopping cover drives." },
  { id: "extracover", name: "Extra cover", angle: 40, distance: 25, zone: "ring", description: "Between cover and mid-off, for drives played straighter." },
  { id: "midoff", name: "Mid-off", angle: 12, distance: 30, zone: "ring", description: "Near the bowler on the off side, stopping straight drives and saving the single." },
  { id: "midon", name: "Mid-on", angle: -12, distance: 30, zone: "ring", description: "Near the bowler on the leg side, the mirror of mid-off." },
  { id: "midwicket", name: "Mid-wicket", angle: -55, distance: 24, zone: "ring", description: "In front of square on the leg side, stopping flicks and clips off the pads." },
  { id: "squareleg", name: "Square leg", angle: -85, distance: 24, zone: "ring", description: "Square of the batter on the leg side, close to where the square-leg umpire stands." },
  { id: "backsquare", name: "Backward square leg", angle: -120, distance: 22, zone: "ring", description: "Behind square on the leg side, for glances and mistimed pulls." },
  { id: "shortfine", name: "Short fine leg", angle: -155, distance: 20, zone: "ring", description: "Behind the batter on the leg side inside the circle, for fine glances and top edges." },
  { id: "shortthird", name: "Short third man", angle: 145, distance: 24, zone: "ring", description: "Behind square on the off side inside the circle, saving singles from dabs and late cuts." },
  { id: "thirdman", name: "Third man", angle: 150, distance: "deep", zone: "deep", description: "On the boundary behind the slips, collecting edges and late cuts that beat the cordon." },
  { id: "deeppoint", name: "Deep point", angle: 100, distance: "deep", zone: "deep", description: "On the off-side boundary square of the batter, for hard cuts and slashes." },
  { id: "deepcover", name: "Deep cover", angle: 68, distance: "deep", zone: "deep", description: "On the boundary in the cover region, for lofted cover drives." },
  { id: "deepextra", name: "Deep extra cover", angle: 42, distance: "deep", zone: "deep", description: "On the boundary between deep cover and long-off." },
  { id: "longoff", name: "Long-off", angle: 10, distance: "deep", zone: "deep", description: "On the boundary behind the bowler on the off side, for straight lofted drives." },
  { id: "longon", name: "Long-on", angle: -10, distance: "deep", zone: "deep", description: "On the boundary behind the bowler on the leg side." },
  { id: "cowcorner", name: "Cow corner", angle: -38, distance: "deep", zone: "deep", description: "Deep between long-on and deep mid-wicket, where slogs across the line usually go." },
  { id: "deepmid", name: "Deep mid-wicket", angle: -60, distance: "deep", zone: "deep", description: "On the leg-side boundary in front of square, for pulls and lofted flicks." },
  { id: "deepsquare", name: "Deep square leg", angle: -90, distance: "deep", zone: "deep", description: "On the boundary square on the leg side, for pulls and sweeps." },
  { id: "deepbacksq", name: "Deep backward square leg", angle: -125, distance: "deep", zone: "deep", description: "On the boundary behind square on the leg side, for hooks and paddle sweeps." },
  { id: "fineleg", name: "Fine leg", angle: -160, distance: "deep", zone: "deep", description: "On the boundary behind the keeper on the leg side, for glances, hooks and top edges." },
];

export const positionById = (id: string) =>
  FIELDING_POSITIONS.find((position) => position.id === id);

export interface FieldPresetEntry {
  id: string;
  /** Override the default distance (e.g. keeper standing up to the stumps). */
  distance?: number;
}

export interface FieldPreset {
  id: string;
  name: string;
  format: string;
  /** Maximum fielders allowed outside the 30-yard circle, or null for no limit. */
  maxOutside: number | null;
  bowler: string;
  description: string;
  fielders: FieldPresetEntry[];
}

export const FIELD_PRESETS: FieldPreset[] = [
  {
    id: "t20-powerplay",
    name: "T20 powerplay",
    format: "T20 · overs 1–6",
    maxOutside: 2,
    bowler: "Fast bowler",
    description:
      "Only two fielders may be outside the 30-yard circle during the first six overs of a 20-over innings, so batters try to hit over the infield. One slip stays in to look for an early wicket.",
    fielders: [
      { id: "wk" },
      { id: "slip1" },
      { id: "point" },
      { id: "cover" },
      { id: "midoff" },
      { id: "midon" },
      { id: "midwicket" },
      { id: "backsquare" },
      { id: "thirdman" },
      { id: "fineleg" },
    ],
  },
  {
    id: "t20-death",
    name: "T20 death overs",
    format: "T20 · overs 17–20",
    maxOutside: 5,
    bowler: "Fast bowler aiming yorkers",
    description:
      "After the powerplay, up to five fielders can be in the deep. At the death the captain uses all five to protect the boundary and keeps the inner ring to stop easy singles.",
    fielders: [
      { id: "wk" },
      { id: "point" },
      { id: "cover" },
      { id: "midwicket" },
      { id: "shortfine" },
      { id: "thirdman" },
      { id: "longoff" },
      { id: "longon" },
      { id: "deepmid" },
      { id: "deepbacksq" },
    ],
  },
  {
    id: "odi-powerplay",
    name: "ODI first powerplay",
    format: "ODI · overs 1–10",
    maxOutside: 2,
    bowler: "New-ball swing bowler",
    description:
      "In the first ten overs of a 50-over innings only two fielders may be outside the circle. With the ball new and swinging, captains attack with two slips and a gully.",
    fielders: [
      { id: "wk" },
      { id: "slip1" },
      { id: "slip2" },
      { id: "gully" },
      { id: "cover" },
      { id: "midoff" },
      { id: "midon" },
      { id: "squareleg" },
      { id: "thirdman" },
      { id: "fineleg" },
    ],
  },
  {
    id: "odi-middle-spin",
    name: "ODI middle overs (spin)",
    format: "ODI · overs 11–40",
    maxOutside: 4,
    bowler: "Off-spinner",
    description:
      "Between overs 11 and 40, four fielders may be outside the circle. A spinner usually keeps a slip, the keeper stands up to the stumps, and the four deep fielders guard the leg side and deep point.",
    fielders: [
      { id: "wk", distance: 1.5 },
      { id: "slip1", distance: 4 },
      { id: "cover" },
      { id: "midoff" },
      { id: "midwicket" },
      { id: "backsquare" },
      { id: "longon" },
      { id: "deepmid" },
      { id: "deeppoint" },
      { id: "deepsquare" },
    ],
  },
  {
    id: "test-new-ball",
    name: "Test: new-ball attack",
    format: "Test · no circle limit",
    maxOutside: null,
    bowler: "Fast bowler",
    description:
      "There are no fielding-circle restrictions in Test cricket. With a new ball, captains crowd the slip cordon to catch edges and leave the outfield largely empty.",
    fielders: [
      { id: "wk", distance: 15 },
      { id: "slip1" },
      { id: "slip2" },
      { id: "slip3" },
      { id: "gully" },
      { id: "point" },
      { id: "cover" },
      { id: "midoff" },
      { id: "midon" },
      { id: "fineleg" },
    ],
  },
  {
    id: "test-spin",
    name: "Test: spin attack",
    format: "Test · no circle limit",
    maxOutside: null,
    bowler: "Off-spinner",
    description:
      "On a turning pitch, close catchers surround the batter: slip, leg slip, short leg and silly point wait for edges off bat and pad, with the keeper standing up.",
    fielders: [
      { id: "wk", distance: 1.5 },
      { id: "slip1", distance: 4 },
      { id: "sillypoint" },
      { id: "shortleg" },
      { id: "legslip", distance: 4 },
      { id: "cover" },
      { id: "midoff" },
      { id: "midon" },
      { id: "midwicket" },
      { id: "deepsquare" },
    ],
  },
  {
    id: "all-positions",
    name: "All fielding positions",
    format: "Position map",
    maxOutside: null,
    bowler: "—",
    description:
      "Every common fielding position at once, so you can see where each one is. A real side only has nine fielders plus the bowler and keeper, so a captain picks nine of these for each ball.",
    fielders: FIELDING_POSITIONS.map((position) => ({ id: position.id })),
  },
];

export const findPreset = (id: string) =>
  FIELD_PRESETS.find((preset) => preset.id === id) || FIELD_PRESETS[0];

// ---------------------------------------------------------------- Geometry

/** Boundary rope distance from the pitch centre in the direction (ux, uz). */
export const boundaryRadius = (
  ground: CricketGround,
  ux: number,
  uz: number,
): number => {
  const { straight, square, shape } = ground.boundary;
  const a = uz < 0 ? straight[0] : straight[1];
  const b = ux >= 0 ? square[0] : square[1];
  const n = shape;
  const term = Math.pow(Math.abs(ux) / b, n) + Math.pow(Math.abs(uz) / a, n);
  return 1 / Math.pow(term, 1 / n);
};

export const isInsideBoundary = (ground: CricketGround, x: number, z: number) => {
  const r = Math.hypot(x, z);
  if (r < 0.001) return true;
  return r <= boundaryRadius(ground, x / r, z / r);
};

/** True if the point is inside the 30-yard fielding circle. */
export const isInsideCircle = (x: number, z: number): boolean => {
  if (Math.abs(z) <= PITCH_HALF) return Math.abs(x) <= CIRCLE_RADIUS;
  const end = z > 0 ? PITCH_HALF : -PITCH_HALF;
  return Math.hypot(x, z - end) <= CIRCLE_RADIUS;
};

export type Handedness = "right" | "left";

/** World position (x, z) of a fielding position on this ground. */
export const resolveFieldPosition = (
  ground: CricketGround,
  position: FieldingPosition,
  handedness: Handedness,
  distanceOverride?: number,
): { x: number; z: number } => {
  const side = handedness === "right" ? 1 : -1;
  const rad = (position.angle * Math.PI) / 180;
  const dirX = Math.sin(rad) * side;
  const dirZ = -Math.cos(rad);
  const at = (d: number) => ({ x: dirX * d, z: PITCH_HALF + dirZ * d });

  if (distanceOverride !== undefined) return at(distanceOverride);
  if (position.distance !== "deep") return at(position.distance);

  // Walk out along the ray from the striker until just inside the rope.
  let lo = 0;
  let hi = 200;
  for (let i = 0; i < 40; i += 1) {
    const mid = (lo + hi) / 2;
    const p = at(mid);
    if (isInsideBoundary(ground, p.x, p.z)) lo = mid;
    else hi = mid;
  }
  return at(Math.max(lo - 4.5, 30));
};

export interface PresetCheck {
  outside: number;
  behindSquareLeg: number;
}

/** Counts used for the live rules checker shown under the 3D view. */
export const checkPreset = (
  ground: CricketGround,
  preset: FieldPreset,
  handedness: Handedness,
): PresetCheck => {
  let outside = 0;
  let behindSquareLeg = 0;
  preset.fielders.forEach((entry) => {
    const position = positionById(entry.id);
    if (!position || position.id === "wk") return;
    const p = resolveFieldPosition(ground, position, handedness, entry.distance);
    if (!isInsideCircle(p.x, p.z)) outside += 1;
    // Law 28.4: behind the popping crease line on the leg side.
    const legSide = handedness === "right" ? p.x < 0 : p.x > 0;
    if (legSide && p.z > PITCH_HALF - POPPING_CREASE_GAP + 0.01) behindSquareLeg += 1;
  });
  return { outside, behindSquareLeg };
};

// ------------------------------------------------------------- Field rules

export const FIELD_RULES: { title: string; body: string }[] = [
  {
    title: "The pitch: 22 yards",
    body: "The pitch is 22 yards (20.12 m) long between the two sets of stumps and 10 feet (3.05 m) wide. Each set of stumps is 28 inches (71.1 cm) tall and 9 inches (22.86 cm) wide. The pitch sits in the 'square', the specially prepared strip in the middle of the ground where several pitches are kept.",
  },
  {
    title: "Creases",
    body: "The bowling crease runs through the stumps. The popping crease is 4 feet (1.22 m) in front of it: a batter is 'in their ground' when part of their bat or body is grounded behind it, and the bowler's front foot must land with some part behind it or it is a no-ball. The return creases are at right angles, 4 ft 4 in (1.32 m) either side of the middle stump, and the bowler's back foot must land inside them.",
  },
  {
    title: "The 30-yard circle",
    body: "In limited-overs cricket a white line or ring of discs marks two semicircles of 30 yards (27.43 m) radius drawn from the middle stump at each end, joined by straight lines. It exists only for fielding restrictions: it decides how many fielders count as being 'in the deep'.",
  },
  {
    title: "Fielding restrictions (men's internationals)",
    body: "T20Is: in the powerplay (the first 30% of the overs, overs 1–6 in a full game) at most 2 fielders may be outside the circle, then at most 5. ODIs: at most 2 in overs 1–10, 4 in overs 11–40 and 5 in overs 41–50. Domestic leagues and local competitions often use their own versions, so check your playing conditions.",
  },
  {
    title: "Behind square on the leg side",
    body: "Under Law 28.4, no more than two fielders (not counting the keeper) may be behind the popping crease on the leg side when the ball is delivered. Breaking this is a no-ball. This law dates from the 'Bodyline' series and applies in every format.",
  },
  {
    title: "The boundary",
    body: "Hitting the ball over the rope on the full scores six; reaching the rope after bouncing scores four. For men's internationals the ICC says boundaries should be between 65 yards (59.43 m) and 90 yards (82.3 m) from the centre of the pitch, with at least 3 yards between the rope and the fence. Older venues approved before the rule (like Eden Park) are exempt.",
  },
  {
    title: "Boundary catches",
    body: "A fielder can jump from inside the field, catch or parry the ball while in the air beyond the rope and still complete a fair catch, but under the latest ICC playing conditions a fielder who touches the ball while airborne beyond the boundary must then land back inside it. Touching the ground beyond the rope while in contact with the ball means six (or four).",
  },
  {
    title: "Sightscreens and ends",
    body: "Large screens behind each end give batters a plain background to see the ball: white for red-ball cricket, black when a white ball is used. Each end of a ground usually has a name (for example the Pavilion End and the Nursery End at Lord's), so commentators can say which end a bowler is operating from.",
  },
];
