import file from '@system.file';

// @system.storage is no use here: it caps values at 128 bytes.
const LOG_URI = 'internal://app/log.txt';
const FILE_NOT_FOUND = 301;

/**
 * Calls done(log), or done(null) if a log exists but could not be read;
 * the caller must then not save blindly, as that would overwrite it.
 */
export function loadLog(done) {
  file.readText({
    uri: LOG_URI,
    success: data => done(data.text || ''),
    fail: (msg, code) => {
      console.error('log read failed: ' + code + ' ' + msg);
      done(code === FILE_NOT_FOUND ? '' : null);
    }
  });
}

/** Calls done(true) once written, done(false) on failure. */
export function saveLog(log, done) {
  file.writeText({
    uri: LOG_URI,
    text: log,
    success: () => done(true),
    fail: (msg, code) => {
      console.error('log write failed: ' + code + ' ' + msg);
      done(false);
    }
  });
}
