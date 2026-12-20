let catalog;
export async function careerLanguages() {
  catalog ??= import('iso-639-3').then(({ iso6393 }) =>
    JSON.stringify(iso6393.filter(({ scope }) => scope !== 'special').map(({ iso6391, iso6393, name }) => [iso6391 || iso6393, name])));
  return catalog;
}
