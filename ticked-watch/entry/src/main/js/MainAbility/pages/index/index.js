import app from '@system.app';
import router from '@system.router';
import { addEvent, countEvents, countToday, formatTime, toPairs, toRows } from '../../common/eventlog.js';
import { LABELS } from '../../common/labels.js';
import { loadLog, saveLog } from '../../common/store.js';

const PAGE_SIZE = 10; // rows live on the small JS heap; see eventlog.js
const FLASH_MS = 1500;
const LOG_TEXT = '+ Log now';

let log = '';
let offset = 0;
let flashTimer = 0;

export default {
  data: {
    summary: '',
    logText: LOG_TEXT,
    chips: [],
    rows: [],
    pagerText: '', // '' hides the pager
    unreadable: false
  },
  onInit() {
    offset = 0;
    this.chips = toPairs(LABELS);
    loadLog(loaded => {
      log = loaded || '';
      this.unreadable = loaded === null;
      this.refresh();
    });
  },
  onShow() {
    const list = this.$refs.list;
    if (list && list.rotation) { // crown scrolling; missing on older firmware
      list.rotation({ focus: true });
    }
  },
  onDestroy() {
    if (flashTimer) {
      clearTimeout(flashTimer);
    }
  },
  refresh() {
    const now = Date.now();
    this.rows = toRows(log, now, offset, PAGE_SIZE);
    if (countEvents(log) > offset + PAGE_SIZE) {
      this.pagerText = 'Older';
    } else {
      this.pagerText = offset > 0 ? 'Newest' : '';
    }
    this.summary = this.unreadable ? 'Could not read log' : countToday(log, now) + ' today';
    this.logText = this.unreadable ? 'Start new log' : LOG_TEXT;
  },
  logPlain() {
    if (this.unreadable) {
      // Explicit choice by the user: the next save replaces the bad file.
      this.unreadable = false;
      this.refresh();
      return;
    }
    this.logLabel('');
  },
  logLabel(label) {
    if (this.unreadable) {
      return;
    }
    const now = Date.now();
    const updated = addEvent(log, now, label);
    saveLog(updated, ok => {
      if (ok) {
        log = updated;
        offset = 0;
        this.refresh();
      }
      this.flash(ok ? 'Logged ' + formatTime(now / 1000) : 'Not saved!');
    });
  },
  // Lite Wearable has no toast API, so the button itself confirms.
  flash(text) {
    if (flashTimer) {
      clearTimeout(flashTimer);
    }
    this.logText = text;
    flashTimer = setTimeout(() => {
      this.logText = LOG_TEXT;
    }, FLASH_MS);
  },
  turnPage() {
    offset = this.pagerText === 'Older' ? offset + PAGE_SIZE : 0;
    this.refresh();
    const list = this.$refs.list;
    if (list && list.scrollTo) {
      list.scrollTo({ index: 2 + this.chips.length }); // first event row
    }
  },
  openEvent(id) {
    router.replace({ uri: 'pages/event/event', params: { eventId: id } });
  },
  onSwipe(e) {
    if (e.direction === 'right') {
      app.terminate();
    }
  }
};
