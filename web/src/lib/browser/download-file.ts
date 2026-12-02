/**
 * Saving a file the browser builds itself (no back-end call): the text goes into a Blob
 * and a hidden download link is clicked, so the browser saves it under `fileName`.
 */

/** Written first so spreadsheet programs read the file as UTF-8 (accented letters intact). */
const UTF8_BYTE_ORDER_MARK = '\uFEFF';

/** How long the file's object URL stays valid after the download link is clicked. */
const OBJECT_URL_LIFETIME_MS = 40_000;

interface TextFileDownload {
  fileName: string;
  text: string;
  /** e.g. `text/csv`; the file is always UTF-8. */
  mediaType: string;
}

/**
 * Hands `text` to the browser as a UTF-8 file (with a byte-order mark) named `fileName`.
 * Throws when the browser can't create the file, so the caller can say why.
 */
export function downloadTextFile({
  fileName,
  text,
  mediaType,
}: TextFileDownload): void {
  const file = new Blob([UTF8_BYTE_ORDER_MARK, text], {
    type: `${mediaType};charset=utf-8`,
  });
  const fileUrl = URL.createObjectURL(file);
  const downloadLink = document.createElement('a');
  downloadLink.href = fileUrl;
  downloadLink.download = fileName;
  downloadLink.hidden = true;
  document.body.append(downloadLink);
  try {
    downloadLink.click();
  } finally {
    downloadLink.remove();
    // Some browsers (Safari, older Firefox) read the object URL after click() returns, so
    // it is released only once the download has surely started.
    window.setTimeout(
      () => URL.revokeObjectURL(fileUrl),
      OBJECT_URL_LIFETIME_MS,
    );
  }
}
