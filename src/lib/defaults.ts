export interface CampaignConfig {
  id: string;
  title: string;
  subtitle: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  singleAttemptPerUser: boolean;
  requireWhatsappShare: boolean;
  whatsappShareTargetCount: number;
  globalWinRatePercent: number;
  featuredPrizeBanner: string;
  whatsappContactPhone: string;
  rulesOrganizer: string;
  rulesEligibility: string;
  rulesDates: string;
  rulesSelectionMethod: string;
  rulesRewards: string;
  rulesUsageConditions: string;
  rulesClaimProcess: string;
  rulesDataProtection: string;
}

export interface RewardConfig {
  id: string;
  title: string;
  description: string;
  dimensions: string;
  totalQuantity: number;
  remainingQuantity: number;
  isWinning: boolean;
  isActive: boolean;
}

export interface MysteryBoxConfig {
  id: string;
  boxNumber: number;
  label: string;
  subtitle: string;
  rewardId: string;
  probabilityWeight: number;
  isActive: boolean;
}

export interface QuestionnaireData {
  q1KnowsEbs: 'Oui' | 'Non';
  q2IsCongolese: 'Oui' | 'Non';
  q3EuropeanCountry: string;
  q4PreviousShipment: 'Oui' | 'Non';
  fullName: string;
  whatsappNumber: string;
  city: string;
  email: string;
  shareDeclared: boolean;
  declaredContactsCount: number;
  shareProofNote: string;
  consentAccepted: boolean;
}

export interface DrawOutcome {
  won: boolean;
  boxNumber: number;
  rewardId: string;
  rewardTitle: string;
  rewardDimensions: string;
  rewardDescription: string;
  drawSignature: string;
  drawTimestamp: string;
  referenceCode: string;
}

export const EUROPEAN_COUNTRIES: string[] = [
  'France',
  'Belgique',
  'Suisse',
  'Allemagne',
  'Royaume-Uni',
  'Italie',
  'Espagne',
  'Portugal',
  'Pays-Bas',
  'Luxembourg',
  'Autriche',
  'Irlande',
  'Suède',
  'Danemark',
  'Norvège',
  'Finlande',
  'Pologne',
  'Grèce',
  'République tchèque',
  'Autre pays européen',
];

export const DEFAULT_CAMPAIGN: CampaignConfig = {
  id: 'ebs-dec-2026',
  title: 'GRAND JEU-CONCOURS EBS FRET MARITIME',
  subtitle: '8 BOÎTES MYSTÈRES — TENTEZ VOTRE CHANCE !',
  startDate: '2026-12-10T00:00:00Z',
  endDate: '2026-12-31T23:59:59Z',
  isActive: true,
  singleAttemptPerUser: true,
  requireWhatsappShare: true,
  whatsappShareTargetCount: 10,
  globalWinRatePercent: 100,
  featuredPrizeBanner: '1 CARTON DE 60 × 40 × 40 CM GRATUIT POUR 1 ENVOI !',
  whatsappContactPhone: '+33 6 15 27 44 66',
  rulesOrganizer:
    'Le présent jeu-concours est organisé par EBS FRET MARITIME, opérateur de transport maritime international de colis entre l’Europe et la République du Congo. Contact officiel WhatsApp : +33 6 15 27 44 66. Ce jeu est totalement indépendant et n’est ni sponsorisé, ni géré, ni affilié aux institutions de l’Union européenne ou à WhatsApp/Meta.',
  rulesEligibility:
    'La participation est ouverte aux personnes physiques majeures résidant en Europe, ayant répondu au questionnaire de participation en 4 étapes, consenti au traitement de leurs réponses et respecté la limite de participation fixée par le présent règlement (1 participation par personne sauf modification administrative).',
  rulesDates:
    'Le jeu-concours se déroule du 10 décembre 2026 à 00h00 au 31 décembre 2026 à 23h59 (heure de Paris), sous réserve des horaires d’activation configurés par l’organisateur.',
  rulesSelectionMethod:
    'Après validation du questionnaire, le participant sélectionne une seule boîte parmi les 8 boîtes mystères numérotées de 1 à 8. Le résultat du tirage est déterminé instantanément et de manière sécurisée côté serveur selon les probabilités et les stocks de lots disponibles configurés par EBS FRET MARITIME.',
  rulesRewards:
    'Lot principal mis en jeu : 1 carton d’expédition EBS de dimensions 60 × 40 × 40 cm offert pour un (1) envoi maritime gratuit depuis l’Europe vers la République du Congo, dans la limite du stock configuré et des conditions logistiques EBS.',
  rulesUsageConditions:
    'Le lot est nominatif, non cessible et ne peut donner lieu à aucune contrepartie financière. L’envoi gratuit porte sur un carton standard de 60 × 40 × 40 cm respectant la réglementation douanière en vigueur (marchandises autorisées uniquement).',
  rulesClaimProcess:
    'En cas de gain, le participant doit finaliser l’étape de partage WhatsApp si prévue au règlement, puis soumettre le formulaire de réclamation avec ses coordonnées exactes. Toute demande reste soumise à vérification administrative par les équipes EBS FRET MARITIME avant remise du bon d’envoi.',
  rulesDataProtection:
    'Les données collectées (réponses au questionnaire, nom, numéro WhatsApp, pays et ville de résidence, e-mail facultatif) sont enregistrées uniquement avec le consentement explicite du participant afin de gérer le tirage au sort, vérifier l’éligibilité et organiser la remise des lots. Aucune donnée personnelle n’est cédée à des tiers commerciaux.',
};

export const DEFAULT_REWARDS: RewardConfig[] = [
  {
    id: 'reward-carton-60x40x40',
    title: 'Carton EBS 60 × 40 × 40 cm Gratuit (1 Envoi)',
    description:
      'Vous avez remporté un carton EBS de 60 × 40 × 40 cm pour un envoi gratuit vers la République du Congo, selon les conditions du règlement du concours.',
    dimensions: '60 × 40 × 40 cm',
    totalQuantity: 50,
    remainingQuantity: 50,
    isWinning: true,
    isActive: true,
  },
  {
    id: 'reward-none',
    title: 'Boîte vide — Merci pour votre participation',
    description:
      "Merci d'avoir participé au Grand Jeu-Concours EBS FRET MARITIME. Nous vous remercions pour votre confiance.",
    dimensions: '',
    totalQuantity: 10000,
    remainingQuantity: 10000,
    isWinning: false,
    isActive: true,
  },
];

export const DEFAULT_MYSTERY_BOXES: MysteryBoxConfig[] = [
  { id: 'box-1', boxNumber: 1, label: 'Boîte N° 1', subtitle: 'Conteneur Atlantique', rewardId: 'reward-carton-60x40x40', probabilityWeight: 18, isActive: true },
  { id: 'box-2', boxNumber: 2, label: 'Boîte N° 2', subtitle: 'Escale Pointe-Noire', rewardId: 'reward-carton-60x40x40', probabilityWeight: 15, isActive: true },
  { id: 'box-3', boxNumber: 3, label: 'Boîte N° 3', subtitle: 'Cap Brazzaville', rewardId: 'reward-carton-60x40x40', probabilityWeight: 22, isActive: true },
  { id: 'box-4', boxNumber: 4, label: 'Boîte N° 4', subtitle: 'Fret Express Europe', rewardId: 'reward-carton-60x40x40', probabilityWeight: 12, isActive: true },
  { id: 'box-5', boxNumber: 5, label: 'Boîte N° 5', subtitle: 'Cargo Océan', rewardId: 'reward-carton-60x40x40', probabilityWeight: 20, isActive: true },
  { id: 'box-6', boxNumber: 6, label: 'Boîte N° 6', subtitle: 'Ligne Maritime Sud', rewardId: 'reward-carton-60x40x40', probabilityWeight: 14, isActive: true },
  { id: 'box-7', boxNumber: 7, label: 'Boîte N° 7', subtitle: 'Pavillon EBS Or', rewardId: 'reward-carton-60x40x40', probabilityWeight: 25, isActive: true },
  { id: 'box-8', boxNumber: 8, label: 'Boîte N° 8', subtitle: 'Coffre du Capitaine', rewardId: 'reward-carton-60x40x40', probabilityWeight: 16, isActive: true },
];

export const OFFICIAL_SHARE_URL = 'https://ebsquiz.netlify.app/';
export const OFFICIAL_WEBSITE_URL = 'https://ebsfret.netlify.app/';

export const ASSETS = {
  logo: '/assets/aistudio/IMG_20261122_171018_76267fa9.jpg',
  heroShip: '/src/assets/images/hero_cargo_ship_1796396254504.jpg',
  boxClosed: '/src/assets/images/mystery_box_closed_1796396253826.jpg',
  boxOpen: '/src/assets/images/mystery_box_open_1796396254948.jpg',
  carton: '/src/assets/images/ebs_shipping_carton_1796396256349.jpg',
};
