
function removeVietnameseMarks(input: string) {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function makeChannelPrefix(channelName: string) {
  const clean = removeVietnameseMarks(channelName || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return 'CNT';
  const words = clean.split(' ').filter(Boolean);
  const prefix = words
    .filter((word) => !['va', 'voi', 'cho', 'cua', 'the', 'and', 'page', 'kenh'].includes(word.toLowerCase()))
    .slice(0, 4)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  return (prefix || clean.slice(0, 4).toUpperCase()).slice(0, 5);
}

export function makeShortPostId(channelName: string, date = new Date()) {
  const prefix = makeChannelPrefix(channelName);
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const mi = String(date.getMinutes()).padStart(2, '0');
  const random = Math.random().toString(36).slice(2, 4).toUpperCase();
  return `${prefix}-${mm}${dd}-${hh}${mi}-${random}`;
}
