// The bad-word filter for chat and names (the server checks names and chat with it; the page masks what it shows).
// Words are matched on the text with spaces, dots and other marks taken out and leet letters read as letters, so
// "시.발" and "sh1t" are caught; what matched is masked with * in the text as written (marks between stay).

const KO = ['씨발', '시발', '씨바', '시바', '씨빨', '쓰발', 'ㅅㅂ', 'ㅆㅂ', 'ㅅ1ㅂ', '좆', '존나', '졸라', 'ㅈㄴ', '병신', '븅신', 'ㅂㅅ', '개새끼', '개새', '새끼', 'ㅅㄲ', '지랄', 'ㅈㄹ', '미친놈', '미친년', '미친새', '닥쳐', '꺼져', '엿먹', '느금', '니애미', '니미', '애미', '애비', '섹스', '보지', '자지', '창녀', '걸레', '찐따', '장애인새', '한남충', '김치녀', '틀딱', '애자'];
const EN = ['fuck', 'fuk', 'fck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'nigger', 'nigga', 'faggot', 'retard', 'whore', 'slut', 'porn', 'penis', 'vagina', 'motherf', 'wtf', 'stfu'];
const JA = ['しね', '死ね', 'シネ', '殺す', 'ころす', 'コロス', 'クソ', 'くそ', 'ちんこ', 'チンコ', 'まんこ', 'マンコ', 'きちがい', 'キチガイ', '気違い', 'ガイジ', 'がいじ'];
/** whole words in English that hold a bad one inside (Scunthorpe, cockpit, Dickens...) */
const SAFE = ['scunthorpe', 'dickens', 'shitake', 'shiitake', 'cocktail', 'cockpit', 'peacock', 'hancock', 'therapist', 'assassin', 'class', 'pass', 'grass', 'bass', 'mass'];
/** Korean words that start like a bad one but are not (시발점 = starting point, 시바견 = shiba dog) */
const SAFE_KO = ['시발점', '시발역', '시바견', '시바이누', '새끼손가락', '애비뉴'];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's', '!': 'i' };
const WORDS = [...KO, ...EN, ...JA].map((w) => w.toLowerCase());

/** the letters that count, each with where it stands in the text */
function letters(text: string): { s: string; at: number[] } {
  let s = ''; const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let c = text[i].toLowerCase(); c = LEET[c] ?? c;
    if (/[\p{L}\p{N}]/u.test(c)) { s += c; at.push(i); }
  }
  return { s, at };
}
/** where the bad words are, as [start, end) in the letters */
function spans(s: string): [number, number][] {
  const safe: [number, number][] = [];
  for (const w of [...SAFE, ...SAFE_KO]) for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + 1)) safe.push([i, i + w.length]);
  const out: [number, number][] = [];
  for (const w of WORDS) for (let i = s.indexOf(w); i >= 0; i = s.indexOf(w, i + 1)) {
    if (!safe.some(([a, b]) => i >= a && i + w.length <= b)) out.push([i, i + w.length]);
  }
  return out;
}
export function hasBad(text: string): boolean { return spans(letters(text).s).length > 0; }
/** the text with every letter of a bad word turned into * */
export function maskBad(text: string): string {
  const { s, at } = letters(text), hit = spans(s); if (!hit.length) return text;
  const ch = [...text.split('')];
  for (const [a, b] of hit) for (let i = a; i < b; i++) ch[at[i]] = '*';
  return ch.join('');
}
