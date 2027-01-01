// Font: our own letters, 5 columns of 8 dots each. prompt.js writes with them on the screen, and signs.js on the buildings.

export const [WIDE, HIGH] = [5, 8]; // dots of one letter
/** The order of DOTS. */
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-!'&.,:?+%";
/** Every letter is 5 columns, as two hexadecimal digits each. The lowest digit is the top. */
const DOTS = '7E1111117E7F494949363E414141227F4141413E7F494949417F090909013E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946264949493203017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43'
  + '20545478407F284444383844444428384444287F385454541800087E090218A4A49C787F0804047800447D40002040403D007F1028440000417F40007C047804787C080404783844444438FC1824241818242418FC7C08040408485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C44'
  + '3E5149453E00427F400042615149462141454B311814127F1027454545393C4A49493001710905033649494936064949291E'
  + '080808080800005F000000040300003649552250006060000000806000000036360000020151090608083E08082313086462';

/** The five columns of a letter, each as 8 bits, or null for a space. @param {string} letter */
export function dotsOf(letter) {
  const number = LETTERS.indexOf(letter);
  return number < 0 ? null : Array.from({ length: WIDE }, (_, column) => parseInt(DOTS.slice((number * WIDE + column) * 2, (number * WIDE + column) * 2 + 2), 16));
}

/** Every dot of a line of text. @param {string} text @param {(x: number, y: number) => void} put @param {number} [step] dots from one letter to the next */
export function writeText(text, put, step = WIDE + 1) {
  [...text].forEach((letter, i) => dotsOf(letter)?.forEach((dots, column) => {
    for (let row = 0; row < HIGH; row++) if ((dots >> row) & 1) put(i * step + column, row);
  }));
}
