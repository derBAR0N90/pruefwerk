import { expect, test } from "vitest";
import { codeZuEtikett } from "../src/helpers/codeZuEtikett";

test.each([
  ["455411320", "455411320"],
  ["  455411320\r\n", "455411320"],
  ["\u001d455411320", "455411320"],
  ["GER-0042 A", "GER-0042 A"],
  ["https://example.com/asset/455411320", "455411320"],
  ["https://example.com/a/?id=455411320&lang=de", "455411320"],
  // nicht eindeutig: lieber alles zeigen als eine falsche Nummer raten
  ["https://example.com/123456/455411320", "https://example.com/123456/455411320"],
  ["https://example.com/info", "https://example.com/info"],
  ["   ", ""],
])("%j wird zu %j", (code, etikett) => {
  expect(codeZuEtikett(code)).toBe(etikett);
});
