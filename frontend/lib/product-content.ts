import type { Product } from "@/lib/products";

/* =========================================================
   Extra product page content: grouped specifications, what's in the box,
   warranty and care, keyed by product id.

   Values follow the WPBSA standard for snooker equipment (12 FT playing area
   3569 x 1778 mm, 52.5 mm balls, cushion height 851–876 mm) and the claims
   already made in each product's description. Figures marked "approx." are
   typical for the class of product: confirm them with the supplier before
   promising them to a customer.
   ========================================================= */

export type SpecRow = [label: string, value: string];
export type SpecGroup = { title: string; rows: SpecRow[] };

export type ProductContent = {
  specGroups: SpecGroup[];
  inTheBox: string[];
  warranty: string;
  care: string[];
  /** Shown under Delivery on tables */
  installation?: string;
};

const TABLE_INSTALL =
  "Delivered by our own team, then assembled, levelled and clothed on site. Allow 4–6 hours on the day.";

const TABLE_CARE = [
  "Brush the cloth from baulk to the top cushion after every session, with the nap.",
  "Keep the table covered when not in use and away from direct sunlight.",
  "Keep the room dry; avoid placing drinks on the cushion rails.",
  "Get the table re-levelled and the cloth checked once a year.",
];

const CUE_CARE = [
  "Store the cue flat or upright in its case, never leaning against a wall.",
  "Wipe the shaft with a dry cloth after play; avoid water and alcohol-based cleaners.",
  "Keep away from heat, damp and air-conditioner vents to prevent warping.",
  "Reshape and scuff the tip regularly; replace it when it hardens or flattens.",
];

const CLOTH_CARE = [
  "Brush in one direction, from baulk to the top cushion, to keep the nap straight.",
  "Blot spills straight away; do not rub.",
  "Use a table cover between sessions to keep dust off.",
];

const BALL_CARE = [
  "Clean with a dedicated ball cleaner or a soft, damp microfibre cloth.",
  "Store in the supplied box away from heat and direct sunlight.",
  "Rotate balls regularly so they wear evenly.",
];

export const PRODUCT_CONTENT: Record<string, ProductContent> = {
  /* ---------------- Snooker tables ---------------- */
  "table-12ft-featured": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "12 FT Tournament Snooker Table"],
          ["Standard", "Built to WPBSA full-size tournament dimensions"],
          ["Ideal for", "Clubs, academies and dedicated home snooker rooms"],
          ["Finish", "Polished solid mahogany"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Playing area", "3569 × 1778 mm (11 ft 8.5 in × 5 ft 10 in)"],
          ["Overall size", "approx. 3820 × 2030 mm"],
          ["Bed height", "851–876 mm to top of cushion rail, adjustable"],
          ["Recommended room", "approx. 6.9 × 5.2 m (for a 58 in cue on every side)"],
          ["Weight", "approx. 1.4 tonnes installed"],
        ],
      },
      {
        title: "Playing surface",
        rows: [
          ["Slate", "5-piece, 45 mm diamond-honed Italian slate"],
          ["Cloth", "Strachan 6811 tournament baize, 100% wool"],
          ["Cushions", "Tournament-profile rubber, 37 mm nose height"],
          ["Pockets", "Cut to the WPBSA template, solid brass irons with leather nets"],
          ["Ball size", "52.5 mm snooker balls"],
        ],
      },
      {
        title: "Construction",
        rows: [
          ["Frame", "Hand-carved solid mahogany underframe"],
          ["Legs", "8 turned legs with micro-adjustable brass levellers"],
          ["Assembly", "On-site installation by our fitting team"],
        ],
      },
    ],
    inTheBox: [
      "Table frame, 5-piece slate bed and cushions",
      "Strachan 6811 bed and cushion cloth, fitted",
      "6 brass pocket irons with leather nets",
      "Levelling kit and fixings",
    ],
    warranty: "10 years on the frame and slate against manufacturing defects. 1 year on cloth and cushions.",
    care: TABLE_CARE,
    installation: TABLE_INSTALL,
  },

  "classic-12": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "Professional Classic Snooker Table"],
          ["Standard", "Full regulation 12 FT playing surface"],
          ["Ideal for", "Practice rooms, clubs and private collections"],
          ["Finish shown", "Natural oak with forest green cloth"],
          ["Custom finishes", "Other timbers and cloth colours available on order"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Playing area", "3569 × 1778 mm"],
          ["Overall size", "approx. 3820 × 2030 mm"],
          ["Bed height", "851–876 mm, adjustable"],
          ["Recommended room", "approx. 6.9 × 5.2 m"],
          ["Weight", "approx. 1.3 tonnes installed"],
        ],
      },
      {
        title: "Playing surface",
        rows: [
          ["Slate", "5-piece precision-honed slate, approx. 45 mm"],
          ["Cloth", "Tournament-grade wool baize"],
          ["Cushions", "Match-profile cushion rubber"],
          ["Pockets", "Brass irons with leather nets"],
        ],
      },
      {
        title: "Construction",
        rows: [
          ["Frame", "Solid oak underframe"],
          ["Legs", "8 legs with adjustable levellers"],
          ["Lead time", "Made to order"],
        ],
      },
    ],
    inTheBox: [
      "Table frame, slate bed and cushions",
      "Bed and cushion cloth, fitted",
      "6 pocket irons with leather nets",
      "Levelling kit and fixings",
    ],
    warranty: "10 years on the frame and slate against manufacturing defects. 1 year on cloth and cushions.",
    care: TABLE_CARE,
    installation: TABLE_INSTALL,
  },

  "tournament-12": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "Tournament Series Snooker Table"],
          ["Standard", "Engineered to international match standards"],
          ["Ideal for", "Tournament rooms and premium clubs"],
          ["Finish shown", "Walnut with forest green cloth"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Playing area", "3569 × 1778 mm"],
          ["Overall size", "approx. 3820 × 2030 mm"],
          ["Bed height", "851–876 mm, adjustable"],
          ["Recommended room", "approx. 6.9 × 5.2 m"],
          ["Weight", "approx. 1.4 tonnes installed"],
        ],
      },
      {
        title: "Playing surface",
        rows: [
          ["Slate", "5-piece precision-honed slate, approx. 45 mm"],
          ["Cloth", "Tournament wool baize"],
          ["Cushions", "Tournament-grade cushion rubber"],
          ["Pockets", "Brass pocket rails with genuine leather drops"],
        ],
      },
      {
        title: "Construction",
        rows: [
          ["Frame", "Solid walnut underframe"],
          ["Legs", "8 legs with adjustable levellers"],
          ["Lead time", "Made to order"],
        ],
      },
    ],
    inTheBox: [
      "Table frame, slate bed and cushions",
      "Bed and cushion cloth, fitted",
      "6 brass pocket rails with leather drops",
      "Levelling kit and fixings",
    ],
    warranty: "10 years on the frame and slate against manufacturing defects. 1 year on cloth and cushions.",
    care: TABLE_CARE,
    installation: TABLE_INSTALL,
  },

  "club-10": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "Premium Club Snooker Table"],
          ["Size", "10 FT club format"],
          ["Ideal for", "Home lounges, hospitality spaces and compact clubs"],
          ["Finish shown", "Oak with forest green cloth"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Playing area", "approx. 2794 × 1397 mm (110 × 55 in)"],
          ["Overall size", "approx. 3050 × 1650 mm"],
          ["Bed height", "approx. 860 mm, adjustable"],
          ["Recommended room", "approx. 5.9 × 4.5 m"],
          ["Weight", "approx. 900 kg installed"],
        ],
      },
      {
        title: "Playing surface",
        rows: [
          ["Slate", "Precision Italian slate bed"],
          ["Cloth", "Strachan club cloth, fitted"],
          ["Cushions", "Club-profile cushion rubber"],
          ["Ball size", "52.5 mm (full size) or 2 in balls"],
        ],
      },
      {
        title: "Construction",
        rows: [
          ["Frame", "Solid oak underframe"],
          ["Legs", "6 legs with adjustable levellers"],
          ["Accessories", "Complete accessory bundle included"],
        ],
      },
    ],
    inTheBox: [
      "Table frame, slate bed and cushions",
      "Strachan club cloth, fitted",
      "Accessory bundle: cues, ball set, triangle, rest and brush",
      "Levelling kit and fixings",
    ],
    warranty: "10 years on the frame and slate against manufacturing defects. 1 year on cloth and cushions.",
    care: TABLE_CARE,
    installation: TABLE_INSTALL,
  },

  "compact-8": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "Compact Professional Snooker Table"],
          ["Size", "8 FT, room-friendly"],
          ["Ideal for", "Homes and rooms where space is limited"],
          ["Finish shown", "Natural oak with green cloth"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Playing area", "approx. 2235 × 1118 mm (88 × 44 in)"],
          ["Overall size", "approx. 2490 × 1370 mm"],
          ["Bed height", "approx. 860 mm, adjustable"],
          ["Recommended room", "approx. 5.2 × 4.1 m"],
          ["Weight", "approx. 450 kg installed"],
        ],
      },
      {
        title: "Playing surface",
        rows: [
          ["Slate", "One-piece precision-honed slate"],
          ["Cloth", "Wool-blend baize"],
          ["Cushions", "Club-profile cushion rubber"],
          ["Ball size", "2 in snooker balls recommended"],
        ],
      },
      {
        title: "Construction",
        rows: [
          ["Frame", "Solid timber frame"],
          ["Legs", "4 legs with adjustable levellers"],
        ],
      },
    ],
    inTheBox: [
      "Table with one-piece slate bed and cushions",
      "Cloth, fitted",
      "Levelling kit and fixings",
    ],
    warranty: "5 years on the frame and slate against manufacturing defects. 1 year on cloth and cushions.",
    care: TABLE_CARE,
    installation: TABLE_INSTALL,
  },

  /* ---------------- Cues ---------------- */
  "cue-stick-featured": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "Professional Snooker Cue Stick"],
          ["Construction", "Hand-spliced, 2-piece"],
          ["Ideal for", "Club and competitive players"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Length", "58 in (147 cm)"],
          ["Weight", "18.2 oz (approx. 516 g)"],
          ["Tip diameter", "9.5 mm"],
          ["Butt diameter", "approx. 29 mm"],
          ["Balance point", "approx. 16–17 in from the butt end"],
        ],
      },
      {
        title: "Materials",
        rows: [
          ["Shaft", "Grade AAA North American straight-grain ash"],
          ["Butt", "Genuine ebony, 4-point hand splice"],
          ["Tip", "9.5 mm laminated pressed leather"],
          ["Ferrule", "Brass"],
          ["Joint", "Quick-release machined brass vacuum joint"],
        ],
      },
    ],
    inTheBox: ["2-piece cue", "Cue sleeve", "Chalk cube"],
    warranty: "1 year against warping and manufacturing defects in normal use. Tips are not covered.",
    care: CUE_CARE,
  },

  "baize-master-cue-set": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "Maple Emperor Professional Cue Set"],
          ["Construction", "Hand-spliced, 2-piece with extender"],
          ["Ideal for", "Players who want a complete matched set"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Length", "58 in (147 cm), 64 in with extender"],
          ["Weight", "18–18.5 oz (approx. 510–525 g)"],
          ["Tip diameter", "9.5 mm"],
        ],
      },
      {
        title: "Materials",
        rows: [
          ["Shaft", "Grade-A North American ash"],
          ["Butt", "Ebony and maple splice"],
          ["Tip", "9.5 mm pressed leather"],
          ["Joint", "Solid brass quick-release vacuum joint"],
        ],
      },
    ],
    inTheBox: ["2-piece cue", "6 in mini-butt extender", "Leatherette hard case", "Chalk cube"],
    warranty: "1 year against warping and manufacturing defects in normal use. Tips are not covered.",
    care: CUE_CARE,
  },

  "ash-cue": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Model", "Heritage Ash Snooker Cue"],
          ["Ideal for", "Everyday and club play"],
        ],
      },
      {
        title: "Dimensions",
        rows: [
          ["Length", "57–58 in"],
          ["Weight", "approx. 17.5–18.5 oz"],
          ["Tip diameter", "9.5–10 mm"],
        ],
      },
      {
        title: "Materials",
        rows: [
          ["Shaft", "Straight-grain ash"],
          ["Tip", "Pressed leather"],
          ["Ferrule", "Brass"],
        ],
      },
    ],
    inTheBox: ["Cue", "Cue sleeve"],
    warranty: "1 year against warping and manufacturing defects in normal use. Tips are not covered.",
    care: CUE_CARE,
  },

  /* ---------------- Balls ---------------- */
  "snooker-balls-15-featured": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Set", "15 red match balls"],
          ["Grade", "Match grade"],
          ["Ideal for", "Replacing or upgrading the reds on a full-size table"],
        ],
      },
      {
        title: "Ball",
        rows: [
          ["Diameter", "52.5 mm (2 1/16 in), WPBSA size"],
          ["Weight per ball", "approx. 142 g"],
          ["Weight tolerance", "±0.5 g across the set"],
          ["Material", "Phenolic resin"],
          ["Finish", "Scratch-resistant high-gloss polish"],
        ],
      },
    ],
    inTheBox: ["15 red balls", "Partitioned presentation storage box"],
    warranty: "1 year against cracking and chipping in normal play.",
    care: BALL_CARE,
  },

  "ball-set": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Set", "Full snooker set"],
          ["Ideal for", "Full-size tables"],
        ],
      },
      {
        title: "Ball",
        rows: [
          ["Diameter", "52.5 mm (2 1/16 in)"],
          ["Material", "Phenolic resin"],
        ],
      },
    ],
    inTheBox: ["15 reds, 6 colours and a cue ball", "Storage box"],
    warranty: "1 year against cracking and chipping in normal play.",
    care: BALL_CARE,
  },

  /* ---------------- Cloth ---------------- */
  "table-cloth-featured": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Type", "Bed and cushion cloth set"],
          ["Fits", "12 FT, 10 FT or 8 FT tables"],
          ["Colour", "Tournament green"],
        ],
      },
      {
        title: "Cloth",
        rows: [
          ["Material", "100% fine worsted wool"],
          ["Weight", "30 oz per yard"],
          ["Nap", "Directional, for true ball control"],
          ["Treatment", "Stain and spill resistant"],
        ],
      },
      {
        title: "Cut",
        rows: [
          ["Bed cloth", "1 piece, pre-cut to table size"],
          ["Cushion strips", "6 matching strips"],
        ],
      },
    ],
    inTheBox: ["Bed cloth", "6 cushion strips"],
    warranty: "Free from weaving defects at delivery. Wear from play is not covered.",
    care: CLOTH_CARE,
    installation: "Fitting by our team can be booked in Hyderabad; ask us on WhatsApp.",
  },

  "strachan-6811-cloth": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Brand", "Strachan"],
          ["Range", "6811 Tournament"],
          ["Type", "Bed and cushion cloth set for 12 FT tables"],
          ["Colour", "Tournament green"],
        ],
      },
      {
        title: "Cloth",
        rows: [
          ["Composition", "100% pure new wool"],
          ["Weight", "32 oz / yd²"],
          ["Nap", "Precision short nap for a true, predictable roll"],
          ["Finish", "SpillGuard stain-resistant finish"],
        ],
      },
      {
        title: "Cut",
        rows: [
          ["Bed cloth", "1 piece, pre-cut for 12 FT"],
          ["Cushion strips", "6 matching strips"],
        ],
      },
    ],
    inTheBox: ["Bed cloth", "6 cushion strips"],
    warranty: "Free from weaving defects at delivery. Wear from play is not covered.",
    care: CLOTH_CARE,
    installation: "Fitting by our team can be booked in Hyderabad; ask us on WhatsApp.",
  },

  /* ---------------- Scoreboards ---------------- */
  "riley-edwardian-scoreboard": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Style", "Edwardian, Riley-style"],
          ["Games", "Snooker and billiards"],
          ["Format", "Manual pointer and slide board"],
        ],
      },
      {
        title: "Build",
        rows: [
          ["Cabinet", "Solid polished plantation mahogany"],
          ["Score track", "Engraved metal track up to 100 points"],
          ["Markers", "Traditional brass slide pointers and frame counters"],
          ["Size", "approx. 900 × 300 mm"],
        ],
      },
      {
        title: "Mounting",
        rows: [["Fixing", "Concealed heavy-duty wall brackets"]],
      },
    ],
    inTheBox: ["Scoreboard", "Wall brackets and screws"],
    warranty: "1 year against manufacturing defects.",
    care: [
      "Dust with a soft dry cloth; use furniture wax on the timber twice a year.",
      "Polish the brass with a non-abrasive brass cleaner.",
    ],
  },

  "pro-electronic-scoreboard": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Type", "Electronic 2-player snooker scoreboard"],
          ["Features", "Break score calculator, match timer, frame tally"],
        ],
      },
      {
        title: "Display",
        rows: [
          ["Digits", "4 in (100 mm) red and green LED"],
          ["Screen", "Anti-glare, readable across the room"],
        ],
      },
      {
        title: "Controls & power",
        rows: [
          ["Controls", "2 wireless infrared handheld remotes"],
          ["Power", "220 V AC with surge protection"],
          ["Mounting", "Wall mount"],
        ],
      },
    ],
    inTheBox: ["Scoreboard", "2 remote controls with batteries", "Power adapter", "Wall mounting kit"],
    warranty: "1 year on electronics against manufacturing defects.",
    care: [
      "Wipe the screen with a dry microfibre cloth only.",
      "Use a surge-protected socket and switch off when not in use for long periods.",
    ],
  },

  /* ---------------- Lighting ---------------- */
  "tournament-table-lights": {
    specGroups: [
      {
        title: "General",
        rows: [
          ["Type", "Full-table canopy luminaire"],
          ["Fits", "12 FT tables (suits 10 FT)"],
        ],
      },
      {
        title: "Lighting",
        rows: [
          ["Colour temperature", "5000 K neutral daylight"],
          ["Colour rendering", "CRI 95+ for true ball colours"],
          ["Power", "120 W LED"],
          ["Flicker", "Flicker-free drivers"],
          ["Coverage", "Even, shadowless light across the whole bed"],
        ],
      },
      {
        title: "Build",
        rows: [
          ["Frame", "Matte black architectural frame"],
          ["Suspension", "Adjustable steel cables"],
          ["Supply", "220–240 V AC"],
        ],
      },
    ],
    inTheBox: ["Canopy frame with LED arrays", "Suspension cables and ceiling fixings", "Driver unit"],
    warranty: "2 years on LEDs and drivers.",
    care: [
      "Switch off and let it cool before cleaning.",
      "Dust the diffusers with a soft dry cloth.",
      "Electrical connection should be done by a qualified electrician.",
    ],
    installation: "Hanging and wiring can be arranged with your table installation.",
  },
};

/** Content for a product; falls back to its own specs when nothing is written yet */
export function getProductContent(product: Product): ProductContent {
  const content = PRODUCT_CONTENT[product.id];
  if (content) return content;
  return {
    specGroups: product.specs.length
      ? [{ title: "Specifications", rows: product.specs.map((s) => [s.label, s.value] as SpecRow) }]
      : [],
    inTheBox: [],
    warranty: "",
    care: [],
    installation: product.type === "table" ? TABLE_INSTALL : undefined,
  };
}
