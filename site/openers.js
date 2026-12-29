// Openers: the first thing an agent says to camera, for the three kinds of video they make. ___ is a blank for them to fill.
const shot = (dur, ...words) => ({ dur, words });
/** Each kind of video, and the scenes a new one starts with. */
export const KINDS = {
  home: { name: "A home", scenes: [shot(4, "the best room"), shot(4, "the detail people miss"), shot(4, "come and see it")] },
  teach: { name: "Teach something", scenes: [shot(5, "what most people do"), shot(6, "do this instead"), shot(3, "save this for later")] },
  day: { name: "A day in my life", scenes: [shot(3, "first stop"), shot(3, "on the road"), shot(4, "at the viewing"), shot(4, "the part nobody sees"), shot(4, "what today taught me")] },
};
/** The kinds of opener. `type` is how results are compared later. */
export const FAMILIES = {
  feeling: { name: "Honest feeling", type: "feeling", tip: "Say it quietly and look into the camera." }, suspense: { name: "Suspense", type: "suspense", tip: "Stop there. Let the next shot answer it." }, take: { name: "Hot take", type: "opinion", tip: "Say it straight, then give your reason." },
  you: { name: "Speaks to someone", type: "callout", tip: "Name one kind of viewer, not everyone." }, chat: { name: "Starts a chat", type: "question", tip: "Ask it for real, and reply to the answers." }, learned: { name: "Hard-won advice", type: "lesson", tip: "Give the lesson in the next line." },
};
export const OPENERS = {
  home: {
    feeling: ["I didn't expect to love this one.", "I went quiet when I walked in here.", "This is the room I keep thinking about."],
    suspense: ["It looks ordinary. Then you open this door.", "Wait until you see what's behind me.", "I nearly walked past this one."],
    take: ["Unpopular opinion: skip the big living room.", "I'd choose this view over a bigger home.", "The photos don't do this home any favours."],
    you: ["If you've outgrown your place, look at this.", "If you work from home, see this corner.", "If you've been looking for months, stay with me."],
    chat: ["Be honest, would you live here?", "Which room would you fight over?", "Is it just me, or is this kitchen perfect?"],
    learned: ["Here's what I check first in any home.", "I've seen a lot of kitchens. Look at this one.", "Don't look at the paint. Look at this."],
  },
  teach: {
    feeling: ["I wish I'd told my first client this.", "This is the call I hate making.", "I still think about the buyer who ___."],
    suspense: ["Everything was fine until the inspection.", "They were ready to sign. Then I saw this.", "One line in the contract changed everything."],
    take: ["You won't like this, but your price is too high.", "Unpopular opinion: don't renovate before you sell.", "Everyone says buy now. I'd ask this first."],
    you: ["If you're buying your first home, start here.", "If your home isn't selling, check this.", "If you're scared of overpaying, this is for you."],
    chat: ["Quick question for anyone selling this year.", "Do you know what this fee is for?", "What confuses you most about buying a home?"],
    learned: ["Let me save you a bad viewing.", "I see this mistake at almost every viewing.", "If I could teach buyers one thing, it's this."],
  },
  day: {
    feeling: ["Nobody tells you how quiet this job can be.", "Today I needed a win.", "I nearly gave this job up. Here's why I didn't."],
    suspense: ["It started like any normal viewing day.", "My first viewing just cancelled. Watch this.", "I was not ready for this phone call."],
    take: ["Being an agent isn't what you see on TV.", "The best part of my job isn't the sale.", "I tell clients not to buy. Often."],
    you: ["If you've thought about becoming an agent, watch this.", "If you think agents only open doors, come with me.", "For anyone working while everyone else rests."],
    chat: ["Guess how many viewings I have today.", "I have ten minutes before a viewing. Help me.", "What do you think I do all day?"],
    learned: ["Things I learned the hard way as an agent.", "What I'd tell myself on day one.", "This is what a client taught me today."],
  },
};
/** One line from each family. `turn` moves on to the next set. */
export const openersFor = (kind, turn = 0) => Object.entries(OPENERS[kind] || OPENERS.home).map(([family, list]) => ({ family, line: list[turn % list.length], ...FAMILIES[family] }));
/** The scenes of a new video that starts with this line. */
export const openerScenes = (kind, line) => [{ dur: 3, backdrop: "window", layers: [{ role: "key", text: line, x: 0.5, y: 0.32, align: "center", anim: "none", size: line.length > 36 ? 108 : 132 }] },
  ...KINDS[kind].scenes.map(({ dur, words }, i) => ({ dur, backdrop: ["arch", "sun", "window"][i % 3], layers: [{ role: "small", text: words[0], x: 0.5, y: 0.7, align: "center", anim: "rise", size: 84 }] }))];
