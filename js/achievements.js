// Achievements & medals. evaluate() is called after every state change.
import { state, save, streak, bestStreak, level } from './store.js';
import { toast, confetti } from './ui.js';
import * as sfx from './sfx.js';
import { t } from './i18n.js';
export const achName = a => t('ach.' + a.id, a.name);
export const achDesc = a => t('achd.' + a.id, a.desc);

export function explore() {
  state.explore ||= { lost: 0, deutero: 0, original: 0, trs: {}, synced: 0 };
  return state.explore;
}
const readCount = () => Object.keys(state.read).length;
const readIn = (book, n) => { let c = 0; for (let i = 1; i <= n; i++) if (state.read[`${book}.${i}`]) c++; return c === n; };
const CH = { GEN: 50, EXO: 40, LEV: 27, NUM: 36, DEU: 34, MAT: 28, MRK: 16, LUK: 24, JHN: 21 };
const goldCount = () => Object.values(state.trivia.medals).filter(m => m === 'gold').length;

export const ACHIEVEMENTS = [
  // Reading
  { id: 'read1', icon: '📖', name: 'First Steps', desc: 'Finish your first chapter', cat: 'Reading', test: () => readCount() >= 1 },
  { id: 'read10', icon: '🕯️', name: 'Lamp Lit', desc: 'Finish 10 chapters', cat: 'Reading', test: () => readCount() >= 10 },
  { id: 'read50', icon: '🪔', name: 'Steady Flame', desc: 'Finish 50 chapters', cat: 'Reading', test: () => readCount() >= 50 },
  { id: 'read150', icon: '🔥', name: 'Burning Bright', desc: 'Finish 150 chapters', cat: 'Reading', test: () => readCount() >= 150 },
  { id: 'read500', icon: '☀️', name: 'Light to My Path', desc: 'Finish 500 chapters', cat: 'Reading', test: () => readCount() >= 500 },
  { id: 'read1189', icon: '👑', name: 'Cover to Cover', desc: 'Finish all 1,189 chapters', cat: 'Reading', test: () => readCount() >= 1189 },
  { id: 'gospels', icon: '✝️', name: 'Four Witnesses', desc: 'Finish all four Gospels', cat: 'Reading', test: () => ['MAT', 'MRK', 'LUK', 'JHN'].every(b => readIn(b, CH[b])) },
  { id: 'torah', icon: '📜', name: 'The Torah', desc: 'Finish Genesis through Deuteronomy', cat: 'Reading', test: () => ['GEN', 'EXO', 'LEV', 'NUM', 'DEU'].every(b => readIn(b, CH[b])) },
  { id: 'psalm119', icon: '🎵', name: 'The Long Psalm', desc: 'Finish Psalm 119', cat: 'Reading', test: () => !!state.read['PSA.119'] },
  // Highlights & notes
  { id: 'hl1', icon: '🖍️', name: 'Marked', desc: 'Highlight your first verse', cat: 'Study', test: () => Object.keys(state.highlights).length >= 1 },
  { id: 'hl25', icon: '🌈', name: 'Colorful Pages', desc: 'Highlight 25 verses', cat: 'Study', test: () => Object.keys(state.highlights).length >= 25 },
  { id: 'hl100', icon: '🎨', name: 'Illuminated', desc: 'Highlight 100 verses', cat: 'Study', test: () => Object.keys(state.highlights).length >= 100 },
  { id: 'note1', icon: '✍️', name: 'Thinker', desc: 'Write your first note', cat: 'Study', test: () => Object.keys(state.notes).length >= 1 },
  { id: 'note10', icon: '📓', name: 'Journal Keeper', desc: 'Write 10 notes', cat: 'Study', test: () => Object.keys(state.notes).length >= 10 },
  // Habits
  { id: 'streak3', icon: '🌱', name: 'Planted', desc: '3-day streak', cat: 'Habits', test: () => bestStreak() >= 3 },
  { id: 'streak7', icon: '🌿', name: 'Rooted', desc: '7-day streak', cat: 'Habits', test: () => bestStreak() >= 7 },
  { id: 'streak30', icon: '🌳', name: 'Planted by Streams', desc: '30-day streak (Psalm 1:3)', cat: 'Habits', test: () => bestStreak() >= 30 },
  { id: 'streak100', icon: '🏔️', name: 'Unshakable', desc: '100-day streak', cat: 'Habits', test: () => bestStreak() >= 100 },
  { id: 'daily7', icon: '🌅', name: 'Morning Manna', desc: 'Open 7 daily verses', cat: 'Habits', test: () => Object.keys(state.daily).length >= 7 },
  { id: 'daily30', icon: '🗓️', name: 'Daily Bread', desc: 'Open 30 daily verses', cat: 'Habits', test: () => Object.keys(state.daily).length >= 30 },
  { id: 'daily100', icon: '🍞', name: 'Bread of Life', desc: 'Open 100 daily verses', cat: 'Habits', test: () => Object.keys(state.daily).length >= 100 },
  // Stories
  { id: 'story1', icon: '🧭', name: 'Adventurer', desc: 'Finish your first story', cat: 'Stories', test: () => Object.keys(state.stories).length >= 1 },
  { id: 'story10', icon: '🗺️', name: 'Pilgrim', desc: 'Finish 10 stories', cat: 'Stories', test: () => Object.keys(state.stories).length >= 10 },
  { id: 'storyAll', icon: '🌍', name: 'The Whole Story', desc: 'Finish every story, Creation to New Creation', cat: 'Stories', test: (ctx) => ctx.storyTotal && Object.keys(state.stories).length >= ctx.storyTotal },
  // Trivia
  { id: 'quiz1', icon: '❓', name: 'Curious', desc: 'Play your first trivia game', cat: 'Trivia', test: () => state.trivia.games >= 1 },
  { id: 'perfect', icon: '💯', name: 'Flawless', desc: 'Get a perfect score', cat: 'Trivia', test: () => state.trivia.perfect >= 1 },
  { id: 'perfect5', icon: '🎯', name: 'Sharpshooter', desc: '5 perfect games', cat: 'Trivia', test: () => state.trivia.perfect >= 5 },
  { id: 'correct100', icon: '🧠', name: 'Well Studied', desc: '100 correct answers', cat: 'Trivia', test: () => state.trivia.correct >= 100 },
  { id: 'correct500', icon: '🦉', name: 'Wise as Solomon', desc: '500 correct answers', cat: 'Trivia', test: () => state.trivia.correct >= 500 },
  { id: 'lvl5', icon: '⭐', name: 'Rising Star', desc: 'Reach level 5', cat: 'Trivia', test: () => level().level >= 5 },
  { id: 'lvl10', icon: '🌟', name: 'Shining Star', desc: 'Reach level 10', cat: 'Trivia', test: () => level().level >= 10 },
  { id: 'lvl20', icon: '💫', name: 'Like the Stars Forever', desc: 'Reach level 20 (Daniel 12:3)', cat: 'Trivia', test: () => level().level >= 20 },
  { id: 'gold1', icon: '🥇', name: 'Gold Medalist', desc: 'Win a gold medal in any category', cat: 'Trivia', test: () => goldCount() >= 1 },
  { id: 'goldAll', icon: '🏆', name: 'Champion', desc: 'Gold medals in every category', cat: 'Trivia', test: (ctx) => ctx.catTotal && goldCount() >= ctx.catTotal },
  { id: 'lightning15', icon: '⚡', name: 'Lightning Round', desc: 'Score 15+ in Lightning mode', cat: 'Trivia', test: () => state.trivia.lightning >= 15 },
  { id: 'dailyq7', icon: '📅', name: 'Faithful Contender', desc: 'Finish 7 Daily Challenges', cat: 'Trivia', test: () => Object.keys(state.trivia.daily).length >= 7 },
  { id: 'qstreak10', icon: '🔗', name: 'On a Roll', desc: '10 correct answers in a row', cat: 'Trivia', test: () => state.trivia.streakBest >= 10 },
  // Explorer
  { id: 'trs5', icon: '🌐', name: 'Polyglot Reader', desc: 'Read in 5 different translations', cat: 'Explorer', test: () => Object.keys(explore().trs).length >= 5 },
  { id: 'original', icon: 'א', name: 'Back to the Source', desc: 'Open the Hebrew or Greek text', cat: 'Explorer', test: () => explore().original > 0 },
  { id: 'deutero', icon: '🏛️', name: 'Ancient Library', desc: 'Open a deuterocanonical book', cat: 'Explorer', test: () => explore().deutero > 0 },
  { id: 'lost', icon: '🗝️', name: 'Lost & Found', desc: 'Open a lost book (like Enoch)', cat: 'Explorer', test: () => explore().lost > 0 },
  { id: 'listen10', icon: '🎧', name: 'Hearing the Word', desc: 'Listen to 10 minutes of read-aloud', cat: 'Explorer', test: () => (state.listenSecs || 0) >= 600 },
  { id: 'listen60', icon: '📻', name: 'Faith Comes by Hearing', desc: 'Listen to 60 minutes (Romans 10:17)', cat: 'Explorer', test: () => (state.listenSecs || 0) >= 3600 },
  { id: 'music', icon: '🎶', name: 'Make a Joyful Noise', desc: 'Save a song or playlist to Worship', cat: 'Explorer', test: () => state.music.saved.length >= 1 },
  { id: 'explore3', icon: '🧭', name: 'Explorer', desc: 'Open 3 Explore sections', cat: 'Explorer', test: () => Object.keys(explore().sections || {}).length >= 3 },
  { id: 'exploreAll', icon: '🗺️', name: 'Cartographer', desc: 'Open all 7 Explore sections', cat: 'Explorer', test: () => Object.keys(explore().sections || {}).length >= 7 },
  { id: 'favStation', icon: '📻', name: 'Tuned In', desc: 'Favorite a radio station', cat: 'Explorer', test: () => Object.keys(state.music.favStations || {}).length >= 1 },
  { id: 'kids10', icon: '🧸', name: 'Star Collector', desc: 'Earn 10 stars in Kids Zone', cat: 'Kids', test: () => (state.kids?.stars || 0) >= 10 },
  { id: 'kids50', icon: '🌠', name: 'Superstar', desc: 'Earn 50 stars in Kids Zone', cat: 'Kids', test: () => (state.kids?.stars || 0) >= 50 },
  { id: 'kidsVerse5', icon: '💡', name: 'Hidden in My Heart', desc: 'Learn 5 memory verses', cat: 'Kids', test: () => Object.keys(state.kids?.verses || {}).length >= 5 },
  { id: 'kidsStories', icon: '📚', name: 'Bookworm', desc: 'Read 10 Kids Zone stories', cat: 'Kids', test: () => Object.keys(state.kids?.stories || {}).length >= 10 },
  { id: 'synced', icon: '🔄', name: 'Everywhere I Go', desc: 'Move your progress to another device', cat: 'Explorer', test: () => explore().synced > 0 },
];

let ctx = {};
export function setContext(c) { Object.assign(ctx, c); }
let busy = false;
export function evaluate(silent = false) {
  if (busy) return; busy = true;
  const fresh = [];
  for (const a of ACHIEVEMENTS) {
    if (state.ach[a.id]) continue;
    let ok = false; try { ok = a.test(ctx); } catch { }
    if (ok) { state.ach[a.id] = Date.now(); fresh.push(a); }
  }
  if (fresh.length) {
    save();
    if (!silent) {
      fresh.forEach((a, i) => setTimeout(() => toast(`${a.icon}  ${achName(a)}`, 'award'), i * 900));
      confetti(60); sfx.play('achievement');
    }
  }
  busy = false;
  return fresh;
}
export const unlockedCount = () => ACHIEVEMENTS.filter(a => state.ach[a.id]).length;
