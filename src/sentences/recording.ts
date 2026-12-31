// Which sentences have a natural recording. Only the main corpus was
// recorded; those from Tatoeba (tat-…) and Wiktionary (wik-…), and those written
// for this app (ada-…, rep-…), are read out by the browser's voice.

export function hasRecording(sentenceId: string): boolean {
  return !/^(tat|wik|ada|rep)-/.test(sentenceId);
}
