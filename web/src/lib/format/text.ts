const LINE_BREAKS_WITH_SURROUNDING_SPACE = /\s*[\r\n]+\s*/g;

/**
 * Back-end text that can carry line breaks (e.g. the activity name "Is Data\nValid?")
 * on one line, each break read as a single space.
 */
export function singleLineText(text: string): string {
  return text.replace(LINE_BREAKS_WITH_SURROUNDING_SPACE, ' ');
}
