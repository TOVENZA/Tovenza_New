// Demo inputs contain no customer data. Live adapters must supply separately verified records.
export const profiles = {
  operations: { name: 'Sample operations associate', evidence: { reporting: 'Produced weekly operations reports.', coordination: 'Coordinated handoffs with three teams.' } },
  analytics: { name: 'Sample reporting intern', evidence: { reporting: 'Built a recurring reporting dashboard.', sql: 'Wrote joins to reconcile sample transactions.' } }
};
export const roles = {
  analyst: { name: 'Business analyst', skills: ['reporting', 'sql', 'requirements'] },
  lead: { name: 'Operations lead', skills: ['coordination', 'reporting', 'facilitation'] }
};
export function analyzeResume(profile, role) {
  const evidence = Object.entries(profile.evidence);
  return {
    transferable: evidence.filter(([skill]) => role.skills.includes(skill)),
    gaps: role.skills.filter((skill) => !Object.hasOwn(profile.evidence, skill)),
    options: Object.values(roles).sort((a, b) =>
      b.skills.filter((skill) => Object.hasOwn(profile.evidence, skill)).length -
      a.skills.filter((skill) => Object.hasOwn(profile.evidence, skill)).length).map(({ name }) => name)
  };
}

export const demoJobs = [
  { employer: 'Google', role: 'Business analyst (synthetic fixture)', source: 'Google Careers', apply: 'https://www.google.com/about/careers/applications/', verifiedAt: null, valid: false },
  { employer: 'Microsoft', role: 'Operations analyst (synthetic fixture)', source: 'Microsoft Careers', apply: 'https://careers.microsoft.com/', verifiedAt: null, valid: false }
];
export function verifiedJobs(records, now = Date.now()) {
  // Validate already-checked provider records; this does not itself verify that a posting is open.
  // Daily slots follow the founder's India-local calendar, not UTC.
  const day = (date) => new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(date);
  const today = day(new Date(now));
  const seen = new Set();
  return records.filter((job) => {
    const hosts = { Google: ['www.google.com', 'careers.google.com'], Microsoft: ['careers.microsoft.com', 'jobs.careers.microsoft.com'] };
    try {
      const url = new URL(job.apply);
      const postingPath = job.employer === 'Google'
        ? /^\/(?:about\/careers\/applications\/)?jobs\/results\/\d+(?:-[^/]+)?\/?$/
        : /^\/(?:v2\/)?global\/en\/job\/\d+(?:\/[^/]+)?\/?$/;
      const checked = Date.parse(job.verifiedAt);
      if (!(job.valid === true && Boolean(job.role?.trim() && job.source?.trim()) && url.protocol === 'https:' &&
        !url.username && !url.password && !url.port && hosts[job.employer]?.includes(url.hostname) && postingPath.test(url.pathname) &&
        Number.isFinite(checked) && checked <= now && day(new Date(checked)) === today)) return false;
      // Remove fragments and known tracking parameters when comparing posting links.
      url.hash = '';
      for (const key of [...url.searchParams.keys()]) {
        if (/^(?:utm_.+|gclid|fbclid|msclkid)$/i.test(key)) url.searchParams.delete(key);
      }
      url.searchParams.sort();
      const identity = url.href;
      if (seen.has(identity)) return false;
      seen.add(identity);
      return true;
    } catch { return false; }
  }).slice(0, 10);
}

export const tracks = {
  skills: {
    label: 'Skill gap', levels: [
      { slug: 'evidence', title: 'Evidence and communication', action: 'Write one work example with an action and measurable outcome.', rubric: 'A reviewer can identify what you did and the evidence for the outcome.' },
      { slug: 'analysis', title: 'Structured analysis', action: 'Compare two decisions using the same criteria and state one uncertainty.', rubric: 'Both alternatives use the same criteria and the uncertainty has a next check.' },
      { slug: 'practice', title: 'Deliberate practice', action: 'Repeat one exercise and compare results against the original rubric.', rubric: 'Show both attempts and one concrete change.' }
    ]
  },
  business: {
    label: 'Business mechanics', levels: [
      { slug: 'problem', title: 'Problem and customer', action: 'Define one customer and the problem they encounter.', rubric: 'State the problem without assuming that your solution is needed.' },
      { slug: 'economics', title: 'Unit economics', action: 'For a synthetic sale of 100 units of currency and 60 in direct cost, calculate the contribution before fixed costs.', rubric: '100 − 60 = 40. List one cost the example excludes.' },
      { slug: 'experiment', title: 'Validation experiment', action: 'Choose one assumption, an observable test, and a threshold for acting.', rubric: 'The threshold would let you decide whether to continue or revise.' }
    ]
  }
};

export const chartProfiles = {
  delhi: { name: 'Delhi demonstration', date: '2000-01-01', utc: '12:00', time: '17:30', zone: 'Asia/Kolkata', coords: '28.7041, 77.1025', ascendant: 76.29, planets: { Sun: 256.52, Moon: 199.47, Mars: 310.21, Mercury: 242.19, Jupiter: 10.25, Venus: 219.18, Saturn: 16.42 } },
  london: { name: 'London demonstration', date: '2000-01-01', utc: '12:00', time: '12:00', zone: 'Europe/London', coords: '51.5072, −0.1276', ascendant: 5.2, planets: { Sun: 256.52, Moon: 199.47, Mars: 310.21, Mercury: 242.19, Jupiter: 10.25, Venus: 219.18, Saturn: 16.42 } }
};
const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];
export function demoPlacements(profile, division) {
  const ascendant = Math.floor((profile.ascendant * division % 360) / 30);
  return Object.entries(profile.planets).map(([planet, longitude]) => {
    const degree = longitude * division % 360;
    const sign = Math.floor(degree / 30);
    return { planet, sign: signs[sign], house: (sign - ascendant + 12) % 12 + 1, degree: (degree % 30).toFixed(2) };
  });
}

// A deliberately narrow illustrative rule over D1 fixtures. This is not a full Yoga or strength model.
export function demoChartIndicators(profile) {
  const rulers = ['Mars', 'Venus', 'Mercury', 'Moon', 'Sun', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Saturn', 'Jupiter'];
  const firstSign = Math.floor(profile.ascendant / 30);
  const lord = (house) => rulers[(firstSign + house - 1) % 12];
  const angularLords = new Set([1, 4, 7, 10].map(lord));
  const trinalLords = new Set([5, 9].map(lord));
  const d1 = demoPlacements(profile, 1);
  const candidates = d1.flatMap((a, i) => d1.slice(i + 1)
    .filter((b) => a.sign === b.sign && (angularLords.has(a.planet) && trinalLords.has(b.planet) ||
      angularLords.has(b.planet) && trinalLords.has(a.planet)))
    .map((b) => a.planet + ' and ' + b.planet + ' share ' + a.sign));
  return { candidates, angular: d1.filter(({ house }) => [1, 4, 7, 10].includes(house)).map(({ planet }) => planet) };
}
