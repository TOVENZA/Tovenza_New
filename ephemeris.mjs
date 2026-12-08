import { execFile, execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const runOptions = { encoding: 'utf8', timeout: 2500, maxBuffer: 24_000, env: { LANG: 'C', LC_ALL: 'C' } };
const planets = new Map([
  ['Sun', 'Sun'], ['Moon', 'Moon'], ['Mercury', 'Mercury'], ['Venus', 'Venus'],
  ['Mars', 'Mars'], ['Jupiter', 'Jupiter'], ['Saturn', 'Saturn'], ['mean Node', 'Rahu (mean node)']
]);
const signs = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

export const exampleChart = {
  date: '2000-01-01', time: '12:00', latitude: '28.7041', longitude: '77.1025'
};

export function birthInputs({ date, time, latitude, longitude }) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '1900-01-01' || date > '2099-12-31') return null;
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const instant = new Date(date + 'T' + time + ':00Z');
  if (!Number.isFinite(instant.valueOf()) || instant.toISOString().slice(0, 10) !== date) return null;
  const decimal = /^-?\d{1,3}(?:\.\d{1,4})?$/;
  if (!decimal.test(latitude) || !decimal.test(longitude) || Math.abs(Number(latitude)) > 65 || Math.abs(Number(longitude)) > 180) return null;
  return { date, time, latitude: Number(latitude), longitude: Number(longitude) };
}

function argumentsFor({ date, time, latitude, longitude }) {
  const [year, month, day] = date.split('-').map(Number);
  return [
    `-b${day}.${month}.${year}`, `-utc${time}:00`, '-sid1', '-emos', '-p0123456m',
    `-house${longitude},${latitude},W`, '-fPl', '-g,', '-head'
  ];
}

export function chartFromOutput(output) {
  const rows = new Map();
  for (const line of output.split(/\r?\n/)) {
    const [label, value] = line.split(',').map((part) => part.trim().replace(/\s+/g, ' '));
    if (!value || !/^\d{1,3}\.\d+$/.test(value)) continue;
    const angle = Number(value);
    if (angle >= 0 && angle <= 360) rows.set(label, angle % 360);
  }
  if (!['Ascendant', ...planets.keys()].every((planet) => rows.has(planet))) {
    throw new Error('The ephemeris gave an incomplete or invalid result');
  }
  const ascendant = rows.get('Ascendant');
  const first = Math.floor(ascendant / 30);
  const placements = [
    ['Ascendant', ascendant],
    ...Array.from(planets, ([key, label]) => [label, rows.get(key)]),
    ['Ketu (opposite node)', (rows.get('mean Node') + 180) % 360]
  ].map(([name, longitude]) => {
    const sign = Math.floor(longitude / 30);
    return { name, longitude, sign: signs[sign], house: (sign - first + 12) % 12 + 1 };
  });
  const houses = Array.from({ length: 12 }, (_, index) => ({
    house: index + 1, sign: signs[(first + index) % 12],
    bodies: placements.filter((item) => item.house === index + 1 && item.name !== 'Ascendant').map((item) => item.name)
  }));
  for (const [index, house] of houses.entries()) {
    if (rows.get('house ' + house.house) !== ((first + index) % 12) * 30) throw new Error('The ephemeris gave invalid whole sign houses');
  }
  return { placements, houses };
}

export function connectEphemeris(executable) {
  if (!executable) return null;
  const binary = resolve(executable);
  const reference = chartFromOutput(execFileSync(binary, argumentsFor(birthInputs(exampleChart)), runOptions));
  const expected = { Ascendant: 76.2906834, Sun: 256.5157014, Moon: 199.4706024 };
  if (reference.placements.some(({ name, longitude }) => Object.hasOwn(expected, name) && Math.abs(longitude - expected[name]) > .0005)) {
    throw new Error('Ephemeris did not match the pinned reference chart');
  }
  return async function calculate(input) {
    const { stdout } = await run(binary, argumentsFor(input), runOptions);
    return chartFromOutput(stdout);
  };
}
