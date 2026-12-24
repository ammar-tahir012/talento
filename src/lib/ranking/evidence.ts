// Checks that the words a model quotes are in the CV. Spaces, case and typographic marks are left out of the
// comparison, because the text of a PDF often splits a word or curls a quotation mark.

function comparable(text: string): string {
  return text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}+#]/gu, '');
}

export function quoteIsIn(resumeText: string, quote: string): boolean {
  const wanted = comparable(quote);
  return wanted.length > 1 && comparable(resumeText).includes(wanted);
}
