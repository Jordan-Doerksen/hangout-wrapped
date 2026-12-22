// Text helpers: what a word is, what an emoji is, what a laugh is. Pure functions, no state.

const URL_RE = /https?:\/\/[^\s<>]+/gi;
const MENTION_RE = /<@!?(\d+)>/g;
const CUSTOM_EMOJI_RE = /<a?:(\w+):\d+>/g;
const OTHER_TAG_RE = /<(?:#|@&)\d+>|<t:\d+(?::\w)?>|<\/[\w -]+:\d+>/g;
const EMOJI_RE = /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*)/gu;
const CODE_RE = /```[\s\S]*?```|`[^`\n]*`/g;
// haha, hahaha, ahaha, hehe, lol, lolol, lool, lmao, lmfao, lmaooo
const LAUGH_RE = /^(?:a?(?:ha){2,}h?|(?:he){2,}h?|l+o+l+(?:o+l+)*|lmf?a+o+)$/;

function links(content) {
  return (content.match(URL_RE) || []).map(u => u.replace(/[)\].,!?]+$/, ''));
}

function host(url) {
  try { return new URL(url).hostname.replace(/^www\./, '').toLowerCase(); } catch (_) { return null; }
}

function userMentions(content) {
  return Array.from(content.matchAll(MENTION_RE), m => m[1]);
}

function customEmoji(content) {
  return Array.from(content.matchAll(CUSTOM_EMOJI_RE), m => ':' + m[1] + ':');
}

function unicodeEmoji(content) {
  return content.replace(CUSTOM_EMOJI_RE, ' ').match(EMOJI_RE) || [];
}

// The prose of a message: no links, no tags, no code, no emoji markup.
function prose(content) {
  return content.replace(CODE_RE, ' ').replace(URL_RE, ' ').replace(CUSTOM_EMOJI_RE, ' ')
    .replace(MENTION_RE, ' ').replace(OTHER_TAG_RE, ' ');
}

// Lowercase words. An apostrophe inside a word is dropped, so "don't" is "dont".
function words(proseText) {
  return (proseText.toLowerCase().replace(/[\u2018\u2019']/g, '').match(/[a-z0-9]+/g) || []);
}

function isLaugh(word, list) {
  return list.includes(word) || LAUGH_RE.test(word);
}

// A shout: enough letters, all of them capitals.
function isShout(proseText, minLetters) {
  const letters = proseText.match(/\p{L}/gu) || [];
  if (letters.length < minLetters) return false;
  const joined = letters.join('');
  return joined === joined.toUpperCase() && joined !== joined.toLowerCase();
}

module.exports = { links, host, userMentions, customEmoji, unicodeEmoji, prose, words, isLaugh, isShout };
