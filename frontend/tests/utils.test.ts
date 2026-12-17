import test from 'node:test';
import assert from 'node:assert/strict';
import { displayToIso, formatDateTime, formatDay, isoToDisplay, localDateIso, maskDisplayDate } from '../src/utils/dates.ts';

test('dates and times are shown in IST whatever the time zone', () => {
  // 20:00 UTC on 4 March is 01:30 IST on 5 March.
  assert.equal(localDateIso('2026-03-04T20:00:00Z'), '2026-03-05');
  assert.equal(formatDay('2026-03-04T20:00:00Z'), '05-Mar-2026');
  assert.equal(formatDateTime('2026-03-04T20:00:00Z'), '05-Mar-2026 01:30');
});
import { toCsv } from '../src/utils/csv.ts';

test('dates convert between ISO and dd-mm-yyyy and reject impossible dates', () => {
  assert.equal(isoToDisplay('2026-03-05'), '05-03-2026');
  assert.equal(displayToIso('05-03-2026'), '2026-03-05');
  assert.equal(displayToIso('31-02-2026'), '');
  assert.equal(displayToIso('05-03-1800'), '');
  assert.equal(maskDisplayDate('05032026'), '05-03-2026');
  assert.equal(maskDisplayDate('0503'), '05-03');
  assert.equal(formatDay('2026-03-05T10:00:00'), '05-Mar-2026');
});

test('csv quotes cells and neutralises spreadsheet formulas', () => {
  const csv = toCsv(['a', 'b'], [['x,y', 'say "hi"'], ['=SUM(A1)', '+1']]);
  assert.equal(csv, 'a,b\r\n"x,y","say ""hi"""\r\n\'=SUM(A1),\'+1');
});
