// Content shared by every direction. Facts come from the current andre-vu-folio site
// and Fuse documentation. No em dashes in any copy.
export const PERSON = {
  name: 'André Vu',
  role: 'UX Designer and Technologist',
  location: 'Oslo, Norway',
  email: 'hello@andrevu.studio',
  about:
    'I design digital products and build them. For eight years I have crafted experiences that feel human, and the design systems and front-end code that hold them together.',
  ringText:
    'My work lives where interface design meets the code that ships it: calm layouts, honest systems, and motion that explains instead of decorates.',
};

// accent: used by the poster generator and the card frames
export const PROJECTS = [
  {
    id: 'elmera',
    name: 'Fuse design system',
    client: 'Elmera Group',
    title: 'Building Fuse',
    status: { label: 'In preview', kind: 'shipped' },
    year: '2026',
    tags: ['Design systems', 'Product design'],
    frameAlt: [
      'Fuse design system, from colours and type to finished buttons.',
      'How the confirm button looks for Fjordkraft private, Fjordkraft company and Gudbrandsdal Energi.',
      'Branded default buttons use 12 pixels of padding per side in dense layouts and 32 in comfortable layouts.',
      'Two themed move forms show the same meter point ID error with a clear instruction to enter all 18 digits.',
    ],
    blurb:
      'One button, seven brands. How I helped design Fuse for Elmera Group.',
    href: 'work/elmera.html',
    accent: '#ff5b1f',
    ink: '#14231c',
    paper: '#f3efe6',
  },
  {
    id: 'nordlys',
    name: 'Nordlys',
    client: 'Nordlys Bank',
    title: 'Money Without the Noise',
    status: { label: 'Building', kind: 'building' },
    year: '2026',
    tags: ['Mobile banking', 'UX', 'Product'],
    blurb:
      'A mobile bank for people who would rather not think about their bank. One calm home screen, spending that explains itself, and a savings flow that turns a vague intention into a weekly habit.',
    href: null,
    accent: '#3fe0b0',
    ink: '#081c2a',
    paper: '#e9f4f1',
  },
  {
    id: 'atlas',
    name: 'Atlas Journeys',
    client: 'Atlas Journeys',
    title: 'Planning That Feels Like Going',
    status: { label: 'Shipped', kind: 'shipped' },
    year: '2025',
    tags: ['Travel platform', 'UX', 'Art direction'],
    blurb:
      'A trip planner that starts with the place instead of the form. Routes, stays and days are laid out on one living map, so planning a journey feels like the first day of it.',
    href: null,
    accent: '#e2733d',
    ink: '#2a1a12',
    paper: '#f6ece1',
  },
  {
    id: 'fjord',
    name: 'Fjord & Co',
    client: 'Fjord & Co',
    title: 'A Quieter Storefront',
    status: { label: 'Shipped', kind: 'shipped' },
    year: '2025',
    tags: ['E-commerce', 'Design', 'Development'],
    blurb:
      'An outdoor clothing store rebuilt around fewer, better decisions. Product pages read like field notes, the cart never interrupts, and the whole storefront loads before the kettle boils.',
    href: null,
    accent: '#2f5d8a',
    ink: '#0f1d2b',
    paper: '#eef2f5',
  },
  {
    id: 'polar',
    name: 'Polar Archive',
    client: 'Polar Archive',
    title: 'Reading the Far North',
    status: { label: 'Archived', kind: 'archived' },
    year: '2024',
    tags: ['Editorial', 'UX', 'Photography'],
    blurb:
      'A digital archive of Arctic expedition photography. Long-form stories, a searchable index of 4,000 plates, and a reading mode that gets out of the way of the pictures.',
    href: null,
    accent: '#9fb8c8',
    ink: '#101418',
    paper: '#f4f4f1',
  },
];

// Order of the 3D ring. 'about' is a text surface, 'field' opens Studio Module.
export const RING = ['elmera', 'nordlys', 'about', 'atlas', 'field', 'fjord', 'polar'];
