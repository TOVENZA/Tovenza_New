export const foundations = [
  {
    slug: 'origin', numeral: 'I', name: 'Origin', line: 'Rooted in India.',
    description: 'Tovenza begins in India, with the ambition to build an enduring institution from first principles. Its origin provides a point of reference for how it chooses to grow, what it commits to, and what it takes responsibility for.',
    principle: 'Build from what can be understood, sustained, and improved.'
  },
  {
    slug: 'order', numeral: 'II', name: 'Order', line: 'Discipline by design.',
    description: 'Clear responsibilities, repeatable processes, and decisions that can be explained give an institution the capacity to grow. Order makes it possible for each venture to develop its own craft while working to shared standards.',
    principle: 'Make responsibilities clear and decisions traceable.'
  },
  {
    slug: 'prosperity', numeral: 'III', name: 'Prosperity', line: 'Value over time.',
    description: 'Tovenza’s ambition is to develop sustainable businesses, grow organically, and reinvest over time. Economic value and social value inform the choices it makes about what to build and where to direct its resources.',
    principle: 'Earn the ability to reinvest through sustained value creation.'
  },
  {
    slug: 'continuum', numeral: 'IV', name: 'Continuum', line: 'Built to endure.',
    description: 'Founder-led independence is the starting point. The longer work is to build systems, judgement, and institutional memory that can be handed forward as people, markets, and circumstances change.',
    principle: 'Design the institution to carry knowledge across generations.'
  }
];

export const horizons = [
  {
    slug: 'recruitment', numeral: 'I', name: 'Recruitment', headline: 'The right people for the work.',
    summary: 'A structured starting point for employers defining a role and how to evaluate it.',
    sections: [
      ['Define the role', 'Describe the work, level of responsibility, location, and time frame. A useful brief makes the difference between essential skills and preferences explicit.'],
      ['Set the assessment criteria', 'Agree in advance how to evaluate work samples and interviews. Compare evidence consistently and keep the decision with the hiring team.'],
      ['Track the brief', 'Submit a hiring brief from your account to follow its status in the local workspace.']
    ],
    actions: [{ value: 'hiring-brief', label: 'Hiring brief' }, { value: 'employer-onboarding', label: 'Employer onboarding enquiry' }],
    fields: [{ key: 'role', label: 'Role title', max: 100 }, { key: 'location', label: 'Work location or arrangement', max: 100 }],
    form: 'Submit a hiring brief', detail: 'Role, location, and essential requirements',
  },
  {
    slug: 'career', numeral: 'II', name: 'Career', headline: 'Make your next move deliberate.',
    summary: 'Resources for professional positioning, career decisions, and preparing an application.',
    sections: [
      ['Understand your direction', 'Start with the work you want to do, the constraints that matter to you, and the skills you want to deepen.'],
      ['Make your experience legible', 'Describe your contribution with specific evidence, including the context and outcome of each example.'],
      ['Prepare for the next step', 'Use the resource library and record a question or goal for a future guidance session.']
    ],
    actions: [{ value: 'career-guidance', label: 'Career guidance' }, { value: 'profile-review', label: 'Professional profile review' }],
    fields: [{ key: 'focus', label: 'Target role or area', max: 100 }],
    form: 'Request career guidance', detail: 'Your goal and the decision you’re working through',
  },
  {
    slug: 'astrology', numeral: 'III', name: 'Astrology', headline: 'A study in cycles.',
    summary: 'An environment for the traditional practice of Jyotish, with separate calculation, interpretation, and review stages.',
    sections: [
      ['Calculation', 'A traditional D1 chart starts with a date, time, birthplace coordinates, and a documented sidereal convention. The chart workspace identifies the engine and method when calculation is enabled.'],
      ['Interpretation', 'Planetary positions, Vimshottari dasha, and transits each require their own method and assumptions. This workspace keeps interpretation and timing systems separate from the position calculation.'],
      ['Human review', 'Record the kind of report or review you are interested in. Please leave birth details and other sensitive information out of your request.']
    ],
    actions: [{ value: 'report-request', label: 'Traditional report enquiry' }, { value: 'human-review', label: 'Human review enquiry' }],
    form: 'Register interest in a review', detail: 'What aspect of the traditional practice are you interested in?',
  },
  {
    slug: 'fashion', numeral: 'IV', name: 'Fashion', headline: 'An eye for what lasts.',
    summary: 'An independent fashion space for exploring form, material, and versatile construction.',
    sections: [
      ['Discover the collection', 'Compare sample garments by material and category. Every editorial entry is marked as a study.'],
      ['Curate a shortlist', 'Save pieces and compare the design notes side by side. Your shortlist stays in this browser.'],
      ['Introduce a label', 'Record an enquiry about future brand participation in the local workspace.']
    ],
    actions: [{ value: 'brand-onboarding', label: 'Brand participation enquiry' }, { value: 'collection-enquiry', label: 'Collection enquiry' }],
    fields: [{ key: 'label', label: 'Sample label or collection name', max: 100 }],
    form: 'Enquire about brand participation', detail: 'Your design focus, materials, or collection concept',
  },
  {
    slug: 'real-estate', numeral: 'V', name: 'Real Estate', headline: 'Understand the ground beneath.',
    summary: 'Research tools for examining location, documentation, and the questions that deserve verification.',
    sections: [
      ['Frame the research', 'Describe the location and the intended use before comparing options. Record the reasons for each assumption.'],
      ['Gather the evidence', 'Use the diligence checklist to track the questions and source documents you want an independent specialist to verify.'],
      ['Record the enquiry', 'Describe a research topic or information need. The workspace has no property listings or transaction service.']
    ],
    actions: [{ value: 'research-enquiry', label: 'Property research enquiry' }, { value: 'document-enquiry', label: 'Document information enquiry' }],
    fields: [{ key: 'area', label: 'Research area', max: 100 }],
    form: 'Record a research enquiry', detail: 'Area of interest and the question you want to investigate',
  }
];

export const approvedHorizons = [
  { slug: 'career', name: 'Career' },
  { slug: 'astrology', name: 'Astrology' },
  { slug: 'learning-and-business', name: 'Learning & Business' }
];

export const careerResources = [
  {
    slug: 'direction', topic: 'Direction', name: 'A decision brief for your next role',
    description: 'Compare the work you want with the trade-offs you can accept.',
    body: ['Write one sentence that describes the work you want to do more often. List three requirements and three preferences.', 'For each option, gather a comparable piece of evidence. Score certainty separately from desirability, and identify the smallest action that would resolve a major unknown.']
  },
  {
    slug: 'profile', topic: 'Positioning', name: 'Rewrite your profile around evidence',
    description: 'Build a professional narrative around the work you can demonstrate.',
    body: ['Choose three examples of work that show the skills you want to use again. For each one, record the situation, your responsibility, and the effect of your decision.', 'Use the strongest example to write a short introduction. Keep project names and metrics only where you have permission and can substantiate them.']
  },
  {
    slug: 'interview', topic: 'Applications', name: 'Prepare a focused interview',
    description: 'Build a concise set of work examples and questions for the hiring team.',
    body: ['Read the role description and identify the decisions the person will own. Prepare an example for each of the two most important responsibilities.', 'Ask how the team defines a good outcome, what constraints it works under, and what you would be expected to learn first.']
  }
];

export const products = [
  { slug: 'column-coat', name: 'The Column Coat', category: 'Outerwear', material: 'Wool twill', tone: 'Oxblood', note: 'A long straight line with a controlled shoulder and a deep overlapping front.' },
  { slug: 'fold-shirt', name: 'The Fold Shirt', category: 'Separates', material: 'Cotton poplin', tone: 'Ivory', note: 'A crisp, boxy study with an unbroken placket and room through the sleeve.' },
  { slug: 'meridian-trouser', name: 'The Meridian Trouser', category: 'Separates', material: 'Linen blend', tone: 'Charcoal', note: 'A fluid straight leg with a soft front pleat and minimal external seams.' },
  { slug: 'arc-wrap', name: 'The Arc Wrap', category: 'Accessories', material: 'Silk twill', tone: 'Muted rose', note: 'A broad, lightweight wrap designed around clean folds and a modest sheen.' },
  { slug: 'field-jacket', name: 'The Field Jacket', category: 'Outerwear', material: 'Cotton canvas', tone: 'Sable', note: 'A compact utility silhouette with a wide collar and an understated fastening.' }
];

export const diligence = [
  ['location', 'Describe locality and intended use', 'Record the location and what you want to learn about access, context, and use.'],
  ['title', 'List records for independent verification', 'Identify ownership and title documents relevant to the research question.'],
  ['approvals', 'Identify applicable permissions', 'Ask a locally qualified specialist which planning, construction, or occupancy documents apply.'],
  ['conditions', 'Record physical condition questions', 'List potential questions about access, utilities, maintenance, and structural condition.'],
  ['costs', 'List assumptions about ongoing costs', 'Record cost categories and mark assumptions that need independent evidence.']
];

export const statuses = ['received', 'in-review', 'resolved', 'closed'];
export const transitions = {
  received: ['in-review', 'closed'],
  'in-review': ['received', 'resolved', 'closed'],
  resolved: ['in-review', 'closed'],
  closed: []
};

export const labels = { received: 'Received', 'in-review': 'In review', resolved: 'Resolved', closed: 'Closed' };
export const contact = {
  slug: 'general', name: 'Tovenza',
  actions: [{ value: 'general-enquiry', label: 'General enquiry' }],
  form: 'Send an enquiry', detail: 'How can we help?'
};

export function horizonBySlug(slug) {
  return horizons.find((horizon) => horizon.slug === slug);
}

export function findTopic(slug) {
  return slug === contact.slug ? contact : horizonBySlug(slug);
}

const searchPages = [
  { name: 'The Aperture', url: '/', description: 'The entry to Tovenza, a global institutional group in development.', area: 'Institution' },
  { name: 'The Institution', url: '/institution', description: 'Tovenza’s philosophy and four foundations.', area: 'Institution' },
  ...foundations.map((item) => ({ name: item.name, url: '/institution#' + item.slug, description: item.description, area: 'Institution' })),
  ...horizons.map((item) => ({ name: item.name, url: '/ventures/' + item.slug, description: item.summary, area: item.name })),
  ...careerResources.map((item) => ({ name: item.name, url: '/ventures/career/resources/' + item.slug, description: item.description, area: 'Career' })),
  ...products.map((item) => ({ name: item.name, url: '/ventures/fashion/collection/' + item.slug, description: 'Sample design study. ' + item.material + '. ' + item.note, area: 'Fashion' })),
  { name: 'Due diligence checklist', url: '/ventures/real-estate#checklist', description: 'Keep track of location, documentation, and the questions you want verified.', area: 'Real Estate' },
  { name: 'Contact', url: '/contact', description: 'Record a general enquiry in the Tovenza workspace.', area: 'Institution' },
  { name: 'Workspace notice', url: '/workspace', description: 'Scope of the local validation workspace and browser storage summary.', area: 'Institution' },
  { name: 'Privacy Notice', url: '/privacy', description: 'DPDP-compliant local-processing privacy notice and Grievance Officer contact.', area: 'Institution' },
  { name: 'Terms of Use', url: '/terms', description: 'Validation scope, acceptable use, and horizon disclaimers.', area: 'Institution' }
];

export function search(query, area, published = [], approvedOnly = false) {
  const terms = query.toLocaleLowerCase('en-IN').match(/[\p{L}\p{N}]+/gu)?.slice(0, 12) ?? [];
  const entries = [...searchPages, ...published.map(({ slug, title, body }) => ({
    name: title, description: body.slice(0, 160), url: '/notes/' + slug, area: 'Institution'
  }))];
  if (approvedOnly) {
    const learning = approvedHorizons.at(-1);
    entries.push({ name: learning.name, url: '/ventures/' + learning.slug, description: '', area: learning.name });
  }
  return entries.filter((page) => {
    if (approvedOnly && page.area !== 'Institution' && !approvedHorizons.some(({ name }) => page.area === name)) return false;
    if (area && area !== page.area) return false;
    const indexed = (page.name + ' ' + page.description + ' ' + page.area).toLocaleLowerCase('en-IN');
    return terms.every((term) => indexed.includes(term));
  });
}
