# Third-Party Notices

Ante Meridiem is licensed under the [MIT License](LICENSE). It bundles or references the following third-party assets in addition to its npm dependencies (see `package-lock.json` for exact package versions).

## Bundled Fonts

### iA Writer Mono, Duo, and Quattro (`public/_fonts/iAWriter*S-*.woff2`)

- **Upstream:** <https://github.com/iaolo/iA-Fonts>
- **License:** SIL Open Font License, Version 1.1 (full text in [`public/_fonts/OFL.txt`](public/_fonts/OFL.txt))
- **Copyright:**
  - Copyright © 2017 IBM Corp. with Reserved Font Name "Plex"
  - Copyright © 2018 Information Architects Inc. with Reserved Font Name "iA Writer"

## Optional Remote Font Reference

### Virgil

- `src/index.css` declares an optional `@font-face` referencing `https://excalidraw.com/Virgil.woff2`. No font file is bundled in this repository; it is only requested if the user selects `Virgil` in editor settings.
