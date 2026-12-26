import { defineStore } from "pinia";
import { getOptionalHostConfigurationApi } from "@/AppServices/applicationHost";

const startingText = `title: Welcome to Markwhen!

#Project1: #3d6bc7

timeline:
  style:
    row:
      height: 30
    event:
      bar:
        height: 12
        rx: 3
    dependency:
      strut:
        stroke-width: 0
      line:
        stroke-width: 4
    
section Welcome #welcome
now: This example timeline showcases some of markwhen's features.

Feel free to delete everything to start making your own timeline #welcome

now: You can also view an example timeline at [markwhen.com/example](https://markwhen.com/example) #welcome

Or you can save this timeline so you can refer to it later, by going to File -> Save as -> Save to browser.

now: For more information, view the documentation [here](https://docs.markwhen.com) or join the [discord](https://discord.gg/3rTpUD94ac)
#welcome

endSection
section Projects
// Supports ISO8601
2026-01/2026-03: Sub task #John
  id: ProjectStart

3 months: Sub task 2 #Michelle
More info about sub task 2

- [ ] We need to get this done
- [x] And this
- [ ] This one is extra

1 month / 1 week: Check in and verification
  id: verification

!ProjectStart.start / !verification.end: Continuous testing

2026-07-28 / 2026-08-01: Yearly planning #milestone
endSection
`;

export const useStartingText = defineStore("startingText", () => {
  let _s = startingText;
  getOptionalHostConfigurationApi()
    ?.readWelcomeExample()
    .then((text) => {
      if (text) {
        _s = text;
      }
    })
    .catch(() => {});
  return { get: () => _s };
});
