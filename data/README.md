# Word level sources

From https://github.com/openlanguageprofiles/olp-en-cefrj (downloaded 2026-12-23).
`npm run build:cefr` turns them into `src/data/cefr.json`.

- **A1-B2:** The CEFR-J Wordlist Version 1.5. Compiled by Yukio Tono, Tokyo
  University of Foreign Studies. Free for research and commercial use when cited.
- **C1-C2:** Octanove Vocabulary Profile C1/C2 1.0, Octanove Labs, CC BY-SA 4.0.

# Word frequency sources

`npm run build:frequency` downloads and shortens the Spanish, French and German
lists from https://github.com/hermitdave/FrequencyWords (OpenSubtitles 2018),
CC BY-SA 4.0, into `src/data/freq-*.json`.
