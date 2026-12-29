/* The rating scale of the league: a rating (H10B, W7C) and its salary in millions. From the league's own file (the sheet "Data
 * validation" of Évaluation): it gives the salary of every one of the 1,298 rated players in it. The older scale in the sheet
 * COTES of Inscription is out of date for the women: do not use it.
 *
 * A SUGGESTION, NEVER A SALARY (owner, 2026-12-29: "it should not mess with any salary in place, it can work as a suggestion
 * for new input, but it's a hand curated thing used by the league and is vital to its good operation"). Nothing here writes: an admin
 * types a rating instead of a number, or takes the salary offered where there is none. A salary in place is never compared or corrected. */
(function (root) {
  'use strict';
  // from 12C up: one million per step, then H6 to H1 by three
  var scale = {}, H = { H6: 21, H5: 24, H4: 27, H3: 30, H2: 33, H1: 36 }, n, i;
  for (n = 12, i = 1; n >= 7; n--) ['C', 'B', 'A'].forEach(function (x) { scale['H' + n + x] = i++; });
  for (n = 8, i = 1; n >= 1; n--) ['C', 'B', 'A'].forEach(function (x) { scale['W' + n + x] = i++; });
  Object.keys(H).forEach(function (k) { scale[k] = H[k]; });
  /** The salary the scale gives for a rating as people type it ("h10b", "W 7C"), or null. */
  var salaryOf = function (cote) { var k = String(cote == null ? '' : cote).replace(/\s/g, '').toUpperCase(); return Object.prototype.hasOwnProperty.call(scale, k) ? scale[k] : null; };
  root.LDScale = { scale: scale, salaryOf: salaryOf };
})(typeof window !== 'undefined' ? window : globalThis);
