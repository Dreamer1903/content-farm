import { loadFont } from "@remotion/fonts";
import { staticFile } from "remotion";

const FONT = "Montserrat";

// Fonts are bundled in public/fonts (SIL OFL), so renders never depend on the network.
// Unicode ranges match the @fontsource subsets.
const SUBSETS = {
  latin:
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD",
  cyrillic: "U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116",
};

for (const weight of ["600", "800"]) {
  for (const [subset, unicodeRange] of Object.entries(SUBSETS)) {
    loadFont({
      family: FONT,
      url: staticFile(`fonts/montserrat-${subset}-${weight}-normal.woff2`),
      weight,
      unicodeRange,
    });
  }
}

export const theme = {
  fontFamily: FONT,
  bg: "#0A0E1A",
  accent: "#D4FF3A",
  accent2: "#5B5BFF",
  text: "#FFFFFF",
  muted: "rgba(255,255,255,0.6)",
  safeX: 80,
  safeTop: 140,
};
