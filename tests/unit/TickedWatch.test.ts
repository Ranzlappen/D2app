import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';
import {
  MAX_EVENTS, MAX_LABEL, addEvent, countEvents, countToday, findRow, formatWhen, relabelEvent, removeEvent, toPairs, toRows
} from '../../ticked-watch/entry/src/main/js/MainAbility/common/eventlog.js';
import { LABELS } from '../../ticked-watch/entry/src/main/js/MainAbility/common/labels.js';

const at = (y: number, mo: number, d: number, h: number, mi: number): number =>
  new Date(y, mo - 1, d, h, mi).getTime();
const NOW = at(2026, 3, 2, 14, 32);

const labels = (log: string): string[] => toRows(log, NOW, 0, MAX_EVENTS).map(r => r.label);
const ids = (log: string): string[] => toRows(log, NOW, 0, MAX_EVENTS).map(r => r.id);

test('addEvent puts the newest event first', () => {
  assert.deepEqual(labels(addEvent(addEvent('', NOW, 'Meds'), NOW + 60_000, 'two words')), ['two words', 'Meds']);
});

test('taps in the same second get distinct ids', () => {
  const log = addEvent(addEvent(addEvent('', NOW, 'a'), NOW + 10, 'b'), NOW + 20, 'c');
  assert.equal(new Set(ids(log)).size, 3);
});

test('an empty log and damaged lines are harmless', () => {
  assert.equal(countEvents(''), 0);
  assert.deepEqual(toRows('', NOW, 0, 5), []);
  const log = addEvent(addEvent('', NOW, 'a'), NOW + 1000, 'b');
  const damaged = `??? x\n\n${log}abc\nab! x\n x\n`;
  assert.deepEqual(labels(damaged), ['b', 'a']);
  assert.deepEqual(labels(log.slice(0, -1)), ['b', 'a'], 'cut-off final newline');
});

test('a full log drops its oldest event and stays under 4 KB', () => {
  let log = '';
  for (let i = 0; i < MAX_EVENTS; i++) {
    log = addEvent(log, NOW + i * 1000, 'x'.repeat(MAX_LABEL));
  }
  const oldest = ids(log)[MAX_EVENTS - 1];
  assert.equal(countEvents(log), MAX_EVENTS);
  log = addEvent(log, NOW + 500_000, 'x'.repeat(MAX_LABEL));
  assert.equal(countEvents(log), MAX_EVENTS);
  assert.equal(findRow(log, NOW, oldest), null);
  assert.ok(Buffer.byteLength(log) < 4096);
});

test('relabelEvent and removeEvent touch only the matching event', () => {
  const log = addEvent(addEvent(addEvent('', NOW, 'a'), NOW + 1000, ''), NOW + 2000, 'c');
  const middle = ids(log)[1];
  assert.deepEqual(labels(relabelEvent(log, middle, 'z')), ['c', 'z', 'a']);
  assert.deepEqual(labels(removeEvent(log, middle)), ['c', 'a']);
  assert.equal(removeEvent(log, 'nope'), log);
  assert.equal(findRow(log, NOW, middle)?.label, 'Event');
});

test('formatWhen names today and yesterday, across month and year ends', () => {
  assert.equal(formatWhen(at(2026, 3, 2, 9, 5) / 1000, NOW), 'Today 09:05');
  assert.equal(formatWhen(at(2026, 3, 1, 23, 59) / 1000, NOW), 'Yesterday 23:59');
  assert.equal(formatWhen(at(2026, 2, 28, 8, 0) / 1000, NOW), '28 Feb 08:00');
  assert.equal(formatWhen(at(2025, 12, 31, 8, 0) / 1000, at(2026, 1, 1, 0, 1)), 'Yesterday 08:00');
  assert.equal(formatWhen(at(2025, 12, 12, 8, 0) / 1000, NOW), '12 Dec 2025 08:00');
});

test('countToday ignores earlier days', () => {
  const log = addEvent(addEvent(addEvent('', NOW - 86_400_000, 'a'), NOW - 60_000, 'b'), NOW, 'c');
  assert.equal(countToday(log, NOW), 2);
});

test('toRows pages through the log and names unlabelled events', () => {
  const log = addEvent(addEvent(addEvent('', NOW, 'a'), NOW + 1000, ''), NOW + 2000, 'c');
  assert.deepEqual(toRows(log, NOW, 0, 2).map(r => r.label), ['c', 'Event']);
  assert.deepEqual(toRows(log, NOW, 2, 2).map(r => r.label), ['a']);
});

test('toPairs lays labels out two per row', () => {
  assert.deepEqual(toPairs(['a', 'b', 'c']), [{ id: 0, a: 'a', b: 'b' }, { id: 1, a: 'c', b: '' }]);
});

test('configured labels are unique and fit the button and the file format', () => {
  assert.equal(new Set(LABELS).size, LABELS.length);
  for (const label of LABELS) {
    assert.match(label, /^[\x20-\x7e]+$/);
    assert.ok(label.length <= MAX_LABEL, label);
  }
});

test('watch code has no regex literals (JerryScript on the watch cannot parse them)', () => {
  const root = join(__dirname, '../../ticked-watch/entry/src/main/js');
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter(f => f.endsWith('.js'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const source = ts.createSourceFile(file, readFileSync(join(root, file), 'utf8'), ts.ScriptTarget.ES2015);
    const visit = (node: ts.Node): void => {
      assert.notEqual(node.kind, ts.SyntaxKind.RegularExpressionLiteral, `regex in ${file}`);
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
});
