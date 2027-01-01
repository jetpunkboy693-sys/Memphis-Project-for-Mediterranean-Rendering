// Plaques: what can be read on the boards in front of statues and treasures. The texts lie in landmarks.bin, as a title and a few sentences with a bar between them.

/** @param {string} text */
export function writePlaque(text) {
  const [title, words = ''] = text.split('|');
  return { title, text: words };
}
