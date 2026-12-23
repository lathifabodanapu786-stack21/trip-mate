export interface DestinationItem {
  id: string;
  name: string;
  country: string;
  region: 'India' | 'International';
  tagline: string;
  description: string;
  bestSeason: string;
  typicalBudgetInr: number;
  suggestedDays: number;
  highlights: string[];
  imageUrl?: string;
  artworkVariant:
    | 'temple'
    | 'garden'
    | 'coast-city'
    | 'monument'
    | 'mountain'
    | 'backwaters'
    | 'skyline';
  palette: {
    skyStart: string;
    skyEnd: string;
    horizon: string;
    accent: string;
  };
}

export const HERO_IMAGE_URL = '/src/assets/images/hero_travel_panorama_1798046727707.jpg';

export const DESTINATIONS: DestinationItem[] = [
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    country: 'India',
    region: 'India',
    tagline: 'Heritage arches, pearls, and slow-cooked biryani',
    description: 'Explore Charminar, Golconda Fort, Hussain Sagar Lake, and bustling Laad Bazaar markets alongside timeless Hyderabadi cuisine.',
    bestSeason: 'Oct – Feb',
    typicalBudgetInr: 25000,
    suggestedDays: 4,
    highlights: ['Charminar', 'Golconda Fort', 'Salar Jung Museum', 'Hussain Sagar Lake'],
    imageUrl: '/src/assets/images/dest_hyderabad_1798046729013.jpg',
    artworkVariant: 'monument',
    palette: { skyStart: '#203E63', skyEnd: '#EAF4FF', horizon: '#142B4A', accent: '#FF9F43' },
  },
  {
    id: 'tirupati',
    name: 'Tirupati',
    country: 'India',
    region: 'India',
    tagline: 'Sacred hilltop shrines and misty Eastern Ghats',
    description: 'Home to the revered Sri Venkateswara Temple in Tirumala, serene waterfalls, Chandragiri Fort, and classic Andhra meals.',
    bestSeason: 'Sep – Feb',
    typicalBudgetInr: 14000,
    suggestedDays: 3,
    highlights: ['Tirumala Temple', 'Silathoranam', 'Chandragiri Fort', 'Talakona Waterfalls'],
    artworkVariant: 'temple',
    palette: { skyStart: '#142B4A', skyEnd: '#D9E8F6', horizon: '#203E63', accent: '#FF9F43' },
  },
  {
    id: 'goa',
    name: 'Goa',
    country: 'India',
    region: 'India',
    tagline: 'Sunlit beaches, Latin quarters, and coastal seafood',
    description: 'Blend relaxed palm-lined shores with Portuguese heritage lanes in Fontainhas, spice plantations, and calm sunset cruises.',
    bestSeason: 'Nov – Feb',
    typicalBudgetInr: 32000,
    suggestedDays: 4,
    highlights: ['Palolem Beach', 'Fontainhas', 'Fort Aguada', 'Dudhsagar Falls'],
    imageUrl: '/src/assets/images/dest_goa_1798046729319.jpg',
    artworkVariant: 'coast-city',
    palette: { skyStart: '#13B8A6', skyEnd: '#EAF4FF', horizon: '#142B4A', accent: '#FF9F43' },
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    country: 'India',
    region: 'India',
    tagline: 'Canopy parks, craft coffee, and vibrant culture',
    description: 'Wander through Lalbagh Botanical Garden and Cubbon Park, sip classic filter coffee, and enjoy contemporary dining districts.',
    bestSeason: 'Oct – Feb',
    typicalBudgetInr: 22000,
    suggestedDays: 3,
    highlights: ['Lalbagh Garden', 'Cubbon Park', 'Bangalore Palace', 'Church Street'],
    artworkVariant: 'garden',
    palette: { skyStart: '#1C4B5C', skyEnd: '#D8F1ED', horizon: '#142B4A', accent: '#13B8A6' },
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    country: 'India',
    region: 'India',
    tagline: 'Art deco promenades, ferries, and street flavours',
    description: 'Stroll Marine Drive at dusk, explore Colaba heritage architecture, take a ferry to Elephanta Caves, and taste classic street food.',
    bestSeason: 'Nov – Feb',
    typicalBudgetInr: 30000,
    suggestedDays: 4,
    highlights: ['Gateway of India', 'Marine Drive', 'Colaba Causeway', 'Elephanta Caves'],
    artworkVariant: 'coast-city',
    palette: { skyStart: '#142B4A', skyEnd: '#C8DFF2', horizon: '#203E63', accent: '#FF9F43' },
  },
  {
    id: 'delhi',
    name: 'Delhi',
    country: 'India',
    region: 'India',
    tagline: 'Mughal grandeur meets lively bazaars and wide boulevards',
    description: 'Journey through centuries from Humayun’s Tomb and Qutub Minar to Chandni Chowk spice lanes and tree-lined Lutyens avenues.',
    bestSeason: 'Oct – Mar',
    typicalBudgetInr: 24000,
    suggestedDays: 4,
    highlights: ['India Gate', 'Humayun’s Tomb', 'Qutub Minar', 'Chandni Chowk'],
    artworkVariant: 'monument',
    palette: { skyStart: '#203E63', skyEnd: '#FCE8D5', horizon: '#142B4A', accent: '#FF9F43' },
  },
  {
    id: 'jaipur',
    name: 'Jaipur',
    country: 'India',
    region: 'India',
    tagline: 'Rose-pink palaces, hilltop forts, and artisanal crafts',
    description: 'Experience Amber Fort at sunrise, marvel at Hawa Mahal latticework, shop block-printed textiles, and savour royal Rajasthani thalis.',
    bestSeason: 'Oct – Mar',
    typicalBudgetInr: 28000,
    suggestedDays: 4,
    highlights: ['Hawa Mahal', 'Amber Fort', 'City Palace', 'Jantar Mantar'],
    imageUrl: '/src/assets/images/dest_jaipur_1798046728580.jpg',
    artworkVariant: 'monument',
    palette: { skyStart: '#203E63', skyEnd: '#FCE4D0', horizon: '#142B4A', accent: '#FF9F43' },
  },
  {
    id: 'manali',
    name: 'Manali',
    country: 'India',
    region: 'India',
    tagline: 'Deodar forests, river valleys, and crisp Himalayan air',
    description: 'Escape to Solang Valley, Old Manali cafés, Hadimba Temple, and scenic mountain drives toward Atal Tunnel and Sissu.',
    bestSeason: 'Mar – Jun, Dec – Jan',
    typicalBudgetInr: 28000,
    suggestedDays: 5,
    highlights: ['Solang Valley', 'Old Manali', 'Hadimba Temple', 'Atal Tunnel'],
    artworkVariant: 'mountain',
    palette: { skyStart: '#142B4A', skyEnd: '#DCECF7', horizon: '#203E63', accent: '#13B8A6' },
  },
  {
    id: 'kerala',
    name: 'Kerala',
    country: 'India',
    region: 'India',
    tagline: 'Emerald backwaters, misty tea hills, and quiet lagoons',
    description: 'Drift across Alleppey backwaters on a houseboat, climb into Munnar tea gardens, and stroll Fort Kochi’s historic waterfront.',
    bestSeason: 'Sep – Mar',
    typicalBudgetInr: 34000,
    suggestedDays: 5,
    highlights: ['Alleppey Backwaters', 'Munnar Tea Hills', 'Fort Kochi', 'Periyar Lake'],
    artworkVariant: 'backwaters',
    palette: { skyStart: '#0F6B62', skyEnd: '#D6F3EE', horizon: '#142B4A', accent: '#13B8A6' },
  },
  {
    id: 'tokyo',
    name: 'Tokyo',
    country: 'Japan',
    region: 'International',
    tagline: 'Quiet temple gardens beside neon avenues and craft ramen',
    description: 'Balance tranquil mornings at Meiji Shrine and Asakusa with bustling Shibuya crossings, sleek museums, and midnight izakaya alleys.',
    bestSeason: 'Mar – May, Oct – Nov',
    typicalBudgetInr: 145000,
    suggestedDays: 6,
    highlights: ['Senso-ji Temple', 'Shibuya Crossing', 'Meiji Shrine', 'Shinjuku'],
    imageUrl: '/src/assets/images/dest_tokyo_1798046730564.jpg',
    artworkVariant: 'skyline',
    palette: { skyStart: '#142B4A', skyEnd: '#2B517D', horizon: '#0D1E35', accent: '#FF9F43' },
  },
  {
    id: 'paris',
    name: 'Paris',
    country: 'France',
    region: 'International',
    tagline: 'Riverfront bridges, world-class art, and corner cafés',
    description: 'Walk along the Seine between the Louvre and Eiffel Tower, enjoy warm croissants in Le Marais, and explore Montmartre lanes.',
    bestSeason: 'Apr – Jun, Sep – Oct',
    typicalBudgetInr: 165000,
    suggestedDays: 6,
    highlights: ['Eiffel Tower', 'Louvre Museum', 'Montmartre', 'Seine River Cruise'],
    imageUrl: '/src/assets/images/dest_paris_1798046730712.jpg',
    artworkVariant: 'monument',
    palette: { skyStart: '#203E63', skyEnd: '#EAF4FF', horizon: '#142B4A', accent: '#FF9F43' },
  },
  {
    id: 'singapore',
    name: 'Singapore',
    country: 'Singapore',
    region: 'International',
    tagline: 'Botanical architecture, hawker classics, and harbour lights',
    description: 'Discover Gardens by the Bay, Marina Bay waterfront walks, Sentosa Island breezes, and Michelin-listed hawker centre dishes.',
    bestSeason: 'Feb – Apr',
    typicalBudgetInr: 95000,
    suggestedDays: 5,
    highlights: ['Gardens by the Bay', 'Marina Bay Sands', 'Sentosa Island', 'Chinatown'],
    artworkVariant: 'skyline',
    palette: { skyStart: '#142B4A', skyEnd: '#1A7A76', horizon: '#0F223A', accent: '#13B8A6' },
  },
];
