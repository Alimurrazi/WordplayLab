// Builds src/data/freq-*.json: the 20,000 commonest words in film subtitles, commonest first.
import { writeFileSync } from 'node:fs';

await Promise.all(
  ['es', 'fr', 'de'].map(async (lang) => {
    const url = `https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/${lang}/${lang}_50k.txt`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    const words = (await response.text()).split('\n').map((line) => line.split(' ')[0].toLowerCase());
    const top = [...new Set(words.filter((w) => /^\p{L}+$/u.test(w)))].slice(0, 20_000);
    writeFileSync(new URL(`../src/data/freq-${lang}.json`, import.meta.url), JSON.stringify(top.join(' ')));
    console.log(lang, top.length);
  }),
);
