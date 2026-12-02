/**
 * Saving a file the browser builds itself (no back-end call): the text goes into a Blob
 * and a hidden download link is clicked, so the browser saves it under `fileName`.
 */

/** Written first so spreadsheet programs read the file as UTF-8 (accented letters intact). */
const UTF8_BYTE_ORDER_MARK = '﻿';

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
    // Released once the browser has taken the file from the link's click.
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 0);
  }
}
