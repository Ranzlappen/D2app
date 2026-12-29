/**
 * Pure event-log logic: no @system imports, so it is unit-tested under Node.
 *
 * Runs on the watch's small JerryScript engine, which shapes this code:
 * - The JS heap is tiny (48 KB in the SDK's engine). The log therefore stays
 *   one compact string; only the rows on screen become objects.
 * - Only a subset of ES6 works: no spread, Promise, padStart, String.includes.
 * - Regular expressions are not supported at all: a single regex literal is a
 *   syntax error that stops the whole page from loading.
 *
 * Log format: newest first, one "<id> <label>\n" line per event. The id is the
 * event's epoch second in base 36; the label may be empty.
 */

/** Oldest events drop off beyond this, keeping the log under 4 KB. */
export const MAX_EVENTS = 200;
export const MAX_LABEL = 10;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Calls visit(id, ts, label, start, end) per event until it returns false.
 * log.slice(start, end) is the whole line. Damaged lines are skipped.
 */
function walk(log, visit) {
  let start = 0;
  while (start < log.length) {
    let end = log.indexOf('\n', start) + 1;
    if (end === 0) {
      end = log.length + 1;
    }
    const space = log.indexOf(' ', start);
    if (space > start && space < end) {
      const id = log.slice(start, space);
      const ts = parseInt(id, 36);
      // The round trip rejects ids that parseInt accepts only in part.
      if (ts > 0 && ts.toString(36) === id &&
        visit(id, ts, log.slice(space + 1, end - 1), start, end) === false) {
        return;
      }
    }
    start = end;
  }
}

function replaceLine(log, id, line) {
  let result = log;
  walk(log, (lineId, ts, label, start, end) => {
    if (lineId === id) {
      result = log.slice(0, start) + line + log.slice(end);
      return false;
    }
    return true;
  });
  return result;
}

export function countEvents(log) {
  let count = 0;
  walk(log, () => {
    count++;
    return true;
  });
  return count;
}

/** Two taps within one second still get distinct ids. */
export function addEvent(log, nowMs, label) {
  let ts = Math.floor(nowMs / 1000);
  while (('\n' + log).indexOf('\n' + ts.toString(36) + ' ') >= 0) {
    ts++;
  }
  const result = ts.toString(36) + ' ' + label + '\n' + log;
  let kept = 0;
  let cut = result.length;
  walk(result, (id, lineTs, lineLabel, start, end) => {
    kept++;
    cut = end;
    return kept < MAX_EVENTS;
  });
  return kept < MAX_EVENTS ? result : result.slice(0, cut);
}

export function removeEvent(log, id) {
  return replaceLine(log, id, '');
}

export function relabelEvent(log, id, label) {
  return replaceLine(log, id, id + ' ' + label + '\n');
}

function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

export function formatTime(ts) {
  const d = new Date(ts * 1000);
  return pad(d.getHours()) + ':' + pad(d.getMinutes());
}

function sameDay(a, b) {
  return a.getDate() === b.getDate() && a.getMonth() === b.getMonth() &&
    a.getFullYear() === b.getFullYear();
}

/** Days are compared by calendar date, so DST changes cannot shift them. */
export function formatWhen(ts, nowMs) {
  const d = new Date(ts * 1000);
  const now = new Date(nowMs);
  let day = d.getDate() + ' ' + MONTHS[d.getMonth()];
  if (sameDay(d, now)) {
    day = 'Today';
  } else if (sameDay(d, new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) {
    day = 'Yesterday';
  } else if (d.getFullYear() !== now.getFullYear()) {
    day += ' ' + d.getFullYear();
  }
  return day + ' ' + formatTime(ts);
}

export function countToday(log, nowMs) {
  const now = new Date(nowMs);
  let count = 0;
  walk(log, (id, ts) => {
    if (!sameDay(new Date(ts * 1000), now)) {
      return false;
    }
    count++;
    return true;
  });
  return count;
}

/** Display rows for `size` events, skipping the newest `offset`. */
export function toRows(log, nowMs, offset, size) {
  const rows = [];
  let index = 0;
  walk(log, (id, ts, label) => {
    if (index >= offset) {
      rows.push({ id: id, label: label || 'Event', when: formatWhen(ts, nowMs) });
    }
    index++;
    return rows.length < size;
  });
  return rows;
}

/** The display row for one event, or null if it is not in the log. */
export function findRow(log, nowMs, id) {
  let row = null;
  walk(log, (lineId, ts, label) => {
    if (lineId === id) {
      row = { id: id, label: label || 'Event', when: formatWhen(ts, nowMs) };
    }
    return row === null;
  });
  return row;
}

/** ['a','b','c'] -> [{id:0,a:'a',b:'b'},{id:1,a:'c',b:''}] for two-column rows. */
export function toPairs(labels) {
  const pairs = [];
  for (let i = 0; i < labels.length; i += 2) {
    pairs.push({ id: i / 2, a: labels[i], b: labels[i + 1] || '' });
  }
  return pairs;
}
