/**
 * Marks a sentence only when its wording is a clear sign. Most sentences are
 * neutral, or need real understanding to judge, and get no label. English only.
 */
const INFORMAL =
  /\b(?:gonna|wanna|gotta|kinda|sorta|dunno|lemme|gimme|ain['’]t|y['’]all|yeah|yep|nope|okay|ok|hey|hi|wow|oops|guys?|kids?|dude|buddy|mom|mum|dad|cops?|bucks|stuff|awesome|crap|damn|asshole|cool|super)\b|\b\p{L}+n['’]t\b|\b(?:i|you|he|she|it|we|they|that|there|what|who|here|how|where)['’](?:m|re|ve|ll|d|s)\b/iu;
const FORMAL =
  /\b(?:moreover|furthermore|nevertheless|nonetheless|therefore|thus|hence|consequently|accordingly|notwithstanding|whom|shall|regarding|concerning|hereby|herein|whilst|upon|commence[ds]?|endeavou?r|sincerely|in accordance with|with regard to)\b/i;

export type Register = 'Formal' | 'Informal';

export function registerOf(text: string): Register | null {
  const informal = INFORMAL.test(text);
  const formal = FORMAL.test(text);
  return informal === formal ? null : informal ? 'Informal' : 'Formal';
}
