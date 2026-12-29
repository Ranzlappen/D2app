import router from '@system.router';
import { findRow, relabelEvent, removeEvent, toPairs } from '../../common/eventlog.js';
import { LABELS } from '../../common/labels.js';
import { loadLog, saveLog } from '../../common/store.js';

const CONFIRM_MS = 3000;

let log = '';
let confirmTimer = 0;

export default {
  data: {
    eventId: '', // filled in from the router params
    label: '',
    when: '',
    chips: [],
    confirming: false,
    deleteText: 'Delete'
  },
  onInit() {
    this.chips = toPairs(LABELS);
    loadLog(loaded => {
      log = loaded || '';
      const row = findRow(log, Date.now(), this.eventId);
      if (!row) {
        this.goBack();
        return;
      }
      this.label = row.label;
      this.when = row.when;
    });
  },
  onShow() {
    const list = this.$refs.list;
    if (list && list.rotation) { // crown scrolling; missing on older firmware
      list.rotation({ focus: true });
    }
  },
  onDestroy() {
    if (confirmTimer) {
      clearTimeout(confirmTimer);
    }
  },
  setLabel(label) {
    this.saveAndBack(relabelEvent(log, this.eventId, label));
  },
  onDelete() {
    if (this.confirming) {
      this.saveAndBack(removeEvent(log, this.eventId));
      return;
    }
    this.confirming = true;
    this.deleteText = 'Tap to confirm';
    confirmTimer = setTimeout(() => {
      this.confirming = false;
      this.deleteText = 'Delete';
    }, CONFIRM_MS);
  },
  saveAndBack(updated) {
    saveLog(updated, ok => {
      if (ok) {
        this.goBack();
      } else {
        this.when = 'Not saved!';
      }
    });
  },
  goBack() {
    router.replace({ uri: 'pages/index/index' });
  },
  onSwipe(e) {
    if (e.direction === 'right') {
      this.goBack();
    }
  }
};
