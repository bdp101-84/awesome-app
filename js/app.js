// Non Negotiables Habit Tracker — app logic
(() => {
  // ---------------------------------------------------------------- config
  const STORAGE_KEY = "daily-rhythm-data";
  const CLAUDE_MODEL_STORAGE_KEY = "shift-claude-model";
  const SUPABASE_URL = "https://pbshbjjqckdyaiucitph.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_I0MFJSHTuou1AmFW8ATyIA_Yx2PxVuc";
  const supabaseClient = window.supabase?.createClient ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : null;

  const FREEZES_PER_YEAR = 30;
  const PTS_HABIT = 10, PTS_PERFECT = 50, PTS_STREAK_STEP = 5, PTS_STREAK_MAX = 150, PTS_BADGE = 250;

  const REQUIRED_HABITS = [
    { id: "required-wake-up-early", name: "Wake up early", icon: "sun" },
    { id: "required-drink-water", name: "Drink 64 ounces of water", icon: "drop" },
    { id: "required-read", name: "Read", icon: "book" },
    { id: "required-stretch", name: "Stretch", icon: "stretch" },
    { id: "required-be-active", name: "Be active", icon: "run" },
    { id: "required-positive-thing", name: "Say one positive thing to someone", icon: "heart" },
    { id: "required-meditate", name: "Meditate", icon: "lotus" },
    { id: "required-reflect", name: "Reflect", icon: "pen" }
  ];
  const REQUIRED_IDS = REQUIRED_HABITS.map((h) => h.id);
  // Personal goals for some non-negotiables. A goal locks for 99 successful days (with 3 days to change your mind).
  const LEVEL_NAMES = { advanced: "Advanced", intermediate: "Intermediate", beginner: "Beginner", steady: "Steady riser", slacker: "Slacker rising", bruh: "Bruhhhh Really (wake up my bro Samer)" };
  const GOALS = {
    "required-wake-up-early": { kind: "wake", levels: { advanced: "04:00", intermediate: "05:00", beginner: "06:00", steady: "07:00", slacker: "08:00", bruh: "09:00" }, blurb: { beginner: "Still crushing it", steady: "Up with the sun. Solid.", slacker: "Hey, you're up. That counts.", bruh: "Bruhhhh. Really? Fine, it still counts." } },
    "required-read": { kind: "timer", levels: { advanced: 20, intermediate: 15, beginner: 10 }, styles: ["Read", "Audiobook", "Podcast", "Journal"], title: "Read, listen or journal" },
    "required-stretch": { kind: "timer", fixed: 10 },
    "required-meditate": { kind: "timer", levels: { advanced: 10, beginner: 5 }, styles: ["Meditate", "Sit still"], title: "Meditate or sit still" },
    "required-be-active": { kind: "activity" }
  };
  const GOAL_LOCK_DAYS = 99, GOAL_GRACE_DAYS = 3, WAKE_GRACE_MIN = 60;
  const ACTIVITY_TYPES = ["Walk", "Run", "Gym", "Bike", "Sports", "Yoga", "Swim", "Hike", "Other"];

  // Check-ins at day 1, 30, 90, 180 and 365 rate the same 8 parts of life each time, so change can be measured.
  const LIFE_AREAS = ["Energy", "Sleep", "Mood", "Confidence", "Calm", "Fitness", "Focus", "Relationships"];
  const FEEL = ["Much worse", "A bit worse", "About the same", "A bit better", "Much better"];
  const EXPECT = ["Fell short", "Met them", "Exceeded them", "Blew them away"];
  const HABIT_NAMES = REQUIRED_HABITS.map((h) => h.name);
  // Paid add-ons (monthly). Until payments are set up, people say if they'd pay the price, so we know what to launch first.
  // Paste your Google Calendar booking page link here to show a "Book a time" button on the consult.
  const BOOKING_URL = "https://calendar.app.google/ANhc6qb4HxKruuaz9";
  const PRICE_ANSWERS = ["Yes, sign me up", "Maybe", "Too much for me"];
  // Daily reflection: 3 ways the day went. Paste a YouTube link here to also show your own perseverance video on bad days.
  const MOTIVATION_VIDEO_URL = "";
  const REFLECT_OPTIONS = [
    { mood: "awesome", label: "My day was exactly what I needed. I'm awesome.", short: "Awesome day", emoji: "🔥", cls: "btn gold" },
    { mood: "improve", label: "My day was great, but there are things I can improve.", short: "Great day, notes to improve", emoji: "💪", cls: "btn blue" },
    { mood: "reset", label: "I had a bad day, but I'm still awesome. Tomorrow I start new.", short: "Fresh start tomorrow", emoji: "🛡️", cls: "btn" }
  ];
  const COMEBACK_LINES = ["Every Viking falls.", "Legends are the ones who get back up.", "Today doesn't define you.", "Tomorrow, you rise again. Skål!"];
  const ADDONS = [
    { id: "coach-weekly", name: "Weekly coach check-ins", price: 5, desc: "Every week a coach reviews your progress, cheers your wins and keeps you accountable.", icon: "pen" },
    { id: "consult-monthly", name: "Monthly 1-on-1 consult", price: 100, desc: "A full 45-minute video call each month to dig into goals, nutrition, mindset and what's stuck. Deeper than the quick 15-minute check-in in Workout programs. Pick a time that works for you.", icon: "heart", booking: true },
    { id: "programs", name: "Workout programs", price: 100, desc: "Workout programs from your coach, personalized to your goals and the equipment you have access to, automated weekly accountability check-ins and a monthly 15-minute check-in with your coach. Logging lifts and cardio, PR alerts and progress charts come with every membership.", icon: "run" },
    { id: "meals", name: "Nutrition programming", price: 100, desc: "Meal plans from your coach built around your goals, grocery lists, and weekly nutrition check-ins to adjust as you go. Food tracking itself is included with your membership.", icon: "meal" },
    { id: "bundle", name: "The full Viking bundle", price: 200, desc: "All four: weekly check-ins, a monthly 1-on-1, workout programs and meal plans.", icon: "chest", bundle: true }
  ];
  const MEMBERSHIP = { id: "member", name: "Non Negotiables membership", price: 9.99, desc: "Everything you need to track: streaks, badges, food tracking with calorie and protein goals, workout logging with PRs and progress charts, the leaderboard, check-ins and your Viking coach. Add-ons are for when you want your coach to program your workouts or nutrition for you.", icon: "sun" };
  const CAN_BUY = !window.Capacitor?.isNativePlatform?.();
  const RATE_NOW = { type: "ratings", q: "Rate your life right now", hint: "1 = struggling, 5 = thriving" };
  const NPS = { type: "nps", key: "nps", q: "How likely are you to recommend Non Negotiables to a friend?" };
  const FEEL_Q = { type: "choice", key: "feel", q: "How do you feel compared to when you started?", options: FEEL };
  const EXPECT_Q = { type: "choice", key: "expectations", q: "Has Non Negotiables met your expectations?", options: EXPECT };
  const STORY_OK = { type: "consent", key: "story_ok", q: "You can share my answers as a story (first name only)." };
  const CHECKINS = [
    { day: 0, name: "Starting point", intro: "Where are you today? We'll ask again at 30 days so you can see how far you've come.", qs: [
      RATE_NOW,
      { type: "text", q: "Why did you start Non Negotiables?" },
      { type: "text", q: "What would make the next 30 days a win for you?" },
      { type: "choice", q: "Which non-negotiable will be hardest for you?", options: HABIT_NAMES }] },
    { day: 30, name: "30-day check-in", intro: "30 days in. Let's see what's changed.", qs: [
      RATE_NOW, FEEL_Q, EXPECT_Q,
      { type: "choice", q: "Which non-negotiable made the biggest difference?", options: HABIT_NAMES },
      { type: "choice", q: "Which one has been hardest?", options: HABIT_NAMES },
      { type: "text", q: "What almost made you quit?" },
      NPS,
      { type: "text", q: "What's one thing we should add or change?" }] },
    { day: 90, name: "90-day check-in", intro: "90 days. This is where habits become who you are.", qs: [
      RATE_NOW, FEEL_Q, EXPECT_Q,
      { type: "choice", q: "Which habit feels automatic now?", options: HABIT_NAMES },
      { type: "choice", q: "Are your goals still the right level?", options: ["Too easy", "Just right", "Too hard"] },
      { type: "text", q: "What has changed in your life outside the app?" },
      { type: "choice", key: "worth_it", q: "Is Non Negotiables worth $9.99 a month to you?", options: ["Yes, easily", "Maybe", "Not yet"] },
      NPS,
      { type: "text", q: "What should we add or change?" }] },
    { day: 180, name: "6-month check-in", intro: "Half a year of keeping your word. Tell us about it.", qs: [
      RATE_NOW, FEEL_Q, EXPECT_Q,
      { type: "text", q: "What's your biggest win in the last 6 months?" },
      { type: "choice", q: "What keeps you going most?", options: ["My streak", "Points and badges", "Rewards", "The leaderboard", "The Viking", "How I feel"] },
      { type: "text", q: "What helps you on hard days?" },
      NPS,
      { type: "text", q: "What would you tell someone on day 1?" },
      STORY_OK] },
    { day: 365, name: "1-year check-in", intro: "One full year. You're a different person. Let's write it down.", qs: [
      RATE_NOW, FEEL_Q, EXPECT_Q,
      { type: "text", q: "How are you different from a year ago?" },
      { type: "text", q: "What's your proudest moment this year?" },
      { type: "choice", q: "Which non-negotiable mattered most?", options: HABIT_NAMES },
      { type: "choice", q: "Will you keep going next year?", options: ["Yes", "Maybe", "No"] },
      { type: "text", q: "What would make year two even better?" },
      NPS, STORY_OK] }
  ];
  const QUEST_ICONS = {
    sun: '<circle cx="16" cy="16" r="6" fill="#ffc21a"/><g stroke="#ff9a1a" stroke-width="2.6" stroke-linecap="round"><path d="M16 3v4M16 25v4M3 16h4M25 16h4M6.8 6.8l2.8 2.8M22.4 22.4l2.8 2.8M6.8 25.2l2.8-2.8M22.4 9.6l2.8-2.8"/></g>',
    drop: '<path d="M16 4c5 7 8 11 8 15a8 8 0 0 1-16 0c0-4 3-8 8-15z" fill="#5cc8ff" stroke="#2a9fd8" stroke-width="2"/><path d="M12 19a4 4 0 0 0 4 4" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
    book: '<path d="M4 7c4-2 8-2 12 1v18c-4-3-8-3-12-1z" fill="#2f80ed" stroke="#1f5fbf" stroke-width="2" stroke-linejoin="round"/><path d="M28 7c-4-2-8-2-12 1v18c4-3 8-3 12-1z" fill="#6aa8ff" stroke="#1f5fbf" stroke-width="2" stroke-linejoin="round"/>',
    stretch: '<circle cx="16" cy="6" r="3.4" fill="#ff7a1a"/><path d="M6 11l10 3 10-3M16 14v6l-6 8M16 20l6 8" stroke="#d65a00" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    run: '<circle cx="20" cy="6" r="3.4" fill="#3fc35b"/><path d="M8 14l6-3 5 3 3 5M14 11l-2 8 6 4-2 6M12 19l-6 3" stroke="#2a9a42" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    heart: '<path d="M16 27S4 19.5 4 11.5A6 6 0 0 1 16 9a6 6 0 0 1 12 2.5C28 19.5 16 27 16 27z" fill="#ff4b4b" stroke="#d62f2f" stroke-width="2" stroke-linejoin="round"/>',
    lotus: '<path d="M16 6c3 4 3 10 0 16-3-6-3-12 0-16z" fill="#a46bff"/><path d="M5 13c5 0 9 4 11 9-6 0-10-3-11-9zM27 13c-5 0-9 4-11 9 6 0 10-3 11-9z" fill="#c9a6ff" stroke="#7a45d6" stroke-width="1.6"/><path d="M5 25h22" stroke="#7a45d6" stroke-width="2.4" stroke-linecap="round"/>',
    chest: '<rect x="4" y="12" width="24" height="15" rx="3" fill="#a0522d" stroke="#6b3418" stroke-width="2"/><path d="M4 15c0-5 4-9 12-9s12 4 12 9z" fill="#c8743a" stroke="#6b3418" stroke-width="2"/><rect x="13" y="14" width="6" height="7" rx="1.5" fill="#ffc21a" stroke="#8a6200" stroke-width="1.6"/>',
    meal: '<circle cx="16" cy="17" r="11" fill="#fff" stroke="#3fc35b" stroke-width="2.4"/><circle cx="16" cy="17" r="6" fill="#b7efc2"/><path d="M16 3c1 2 3 3 5 3-1 2-3 3-5 2z" fill="#3fc35b"/>',
    pen: '<path d="M6 26l2-7L21 6l5 5-13 13z" fill="#ffc21a" stroke="#8a4b20" stroke-width="2" stroke-linejoin="round"/><path d="M18 9l5 5" stroke="#8a4b20" stroke-width="2"/>'
  };
  const BADGES = [
    { days: 1, name: "First Oath" }, { days: 7, name: "Week Warrior" },
    { days: 30, name: "Shield Bearer" }, { days: 60, name: "Axe Swinger" }, { days: 90, name: "Longship Rower" },
    { days: 120, name: "Raider" }, { days: 150, name: "Berserker" }, { days: 180, name: "Shieldwall Captain" },
    { days: 210, name: "Jarl" }, { days: 240, name: "Storm Caller" }, { days: 270, name: "Rune Master" },
    { days: 300, name: "Thunder Hammer" }, { days: 330, name: "Valkyrie's Chosen" }, { days: 365, name: "Legend of Valhalla" }
  ];
  const TIER_COLORS = [
    ["#ffd37a", "#e09a2a"], ["#ff9f6b", "#e0602a"], ["#d9a06b", "#a8662f"], ["#d7dde5", "#8f9cac"], ["#ffd84a", "#d99a00"],
    ["#ff8fa3", "#d6476a"], ["#ff6b4a", "#c2361a"], ["#6ad4ff", "#1f8fd6"], ["#7cf0b0", "#1fa866"], ["#b89bff", "#6a3fd6"],
    ["#5f7bff", "#2a3fd6"], ["#ffb347", "#d65a00"], ["#f0e6ff", "#a46bff"], ["#ffe680", "#ff7a1a"]
  ];
  // Shout-outs are automatic: a 7-day streak, 30 days, then every 30 days. Sticker and T-shirt are redeemed with points.
  const nextShoutout = (best) => (best < 7 ? 7 : best < 30 ? 30 : (Math.floor(best / 30) + 1) * 30);
  const shoutoutsUpTo = (best) => [...(best >= 7 ? [7] : []), ...Array.from({ length: Math.floor(best / 30) }, (_, i) => (i + 1) * 30)];
  const REWARDS = [
    { id: "sticker", days: 180, cost: 20000, name: "Viking sticker pack", desc: "Die-cut stickers mailed to your door.", art: "sticker" },
    { id: "tshirt", days: 365, cost: 40000, name: "Non Negotiables T-shirt", desc: "Can't be bought. Only earned.", art: "shirt" }
  ];
  const REWARD_ART = {
    megaphone: '<path d="M6 18v-6l16-7v20L6 18z" fill="#ff7a1a" stroke="#d65a00" stroke-width="2" stroke-linejoin="round"/><path d="M8 18l2 7h4l-2-7" fill="#ffc21a" stroke="#d65a00" stroke-width="2" stroke-linejoin="round"/><path d="M26 11c2 2 2 6 0 8" stroke="#d65a00" stroke-width="2.4" fill="none" stroke-linecap="round"/>',
    sticker: '<circle cx="16" cy="16" r="12" fill="#3fc35b" stroke="#2a9a42" stroke-width="2"/><path d="M28 16a12 12 0 0 1-12 12c0-7 5-12 12-12z" fill="#e9fbe9" stroke="#2a9a42" stroke-width="2"/><path d="M10 13c1-2 4-2 5 0M18 13c1-2 4-2 5 0M11 19c3 3 7 3 10 0" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
    shirt: '<path d="M11 4l5 3 5-3 8 5-3 6-3-1v14H9V14l-3 1-3-6z" fill="#2f80ed" stroke="#1f5fbf" stroke-width="2" stroke-linejoin="round"/><path d="M12 14h8M16 14v8" stroke="#ffc21a" stroke-width="2.4" stroke-linecap="round"/>'
  };

  // ---------------------------------------------------------------- dom helpers
  const $ = (id) => document.getElementById(id);
  const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; };
  const svgIcon = (inner, vb = "0 0 32 32") => `<svg viewBox="${vb}" aria-hidden="true">${inner}</svg>`;
  const useIcon = (id, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  // ---------------------------------------------------------------- dates (local)
  const dateKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const parseKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); };
  const today = () => dateKey();
  const yearOf = (k) => Number(k.slice(0, 4));
  const fmtDay = (k, opts = { month: "short", day: "numeric" }) => new Intl.DateTimeFormat(undefined, opts).format(parseKey(k));

  // ---------------------------------------------------------------- state
  function freshState() {
    return { habits: [], tasks: [], log: {}, freezes: { planned: [], auto: [] }, claims: {}, seenBadges: [], settings: { reminders: true, reminderTime: "19:00", autoFreeze: true, sound: true }, notified: {} };
  }
  function loadState() {
    let s;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      s = raw ? JSON.parse(raw) : freshState();
      if (!Array.isArray(s.habits) || !Array.isArray(s.tasks)) throw new Error("bad format");
    } catch (e) {
      console.error("Could not read saved data:", e);
      s = freshState();
      setTimeout(() => showNotice("Saved data could not be read, so the tracker started fresh."), 0);
    }
    const base = freshState();
    s.log ||= {}; s.freezes ||= base.freezes; s.freezes.planned ||= []; s.freezes.auto ||= [];
    s.claims ||= {}; s.seenBadges ||= []; s.notified ||= {}; s.goals ||= {}; s.activity ||= {}; s.checkins ||= {}; s.amounts ||= {}; s.interest ||= {}; s.body ||= { unit: "lb", goal: "lose", target: null, entries: [], seenWins: [] };
    // Required days of the week. Days before the first plan stay "every day", so old streaks keep their meaning.
    s.weekPlan ||= []; s.reflections ||= {};
    if (!s.weekPlan.length) s.weekPlan.push({ from: today(), days: [1, 2, 3, 4, 5] });
    s.settings = { ...base.settings, ...(s.settings || {}) };

    // required habits always exist
    for (const req of REQUIRED_HABITS) {
      const existing = s.habits.find((h) => h.id === req.id || (h.category === "Non-negotiables" && String(h.name ?? "").trim().toLowerCase() === req.name.toLowerCase()));
      if (existing) { existing.locked = true; existing.category = "Non-negotiables"; existing.id = existing.id || req.id; }
      else s.habits.push({ id: req.id, name: req.name, category: "Non-negotiables", streak: 0, lastCompletedDate: null, locked: true });
    }
    // map any renamed legacy required habit ids onto the canonical ids
    for (const req of REQUIRED_HABITS) {
      const h = s.habits.find((x) => x.locked && x.name.toLowerCase() === req.name.toLowerCase());
      if (h && h.id !== req.id) { renameInLog(s.log, h.id, req.id); h.id = req.id; }
    }
    // migrate old streak counters into a day-by-day log (once)
    if (!s.migratedLog) {
      for (const h of s.habits) {
        if (!h.lastCompletedDate) continue;
        const n = Math.max(1, Number(h.streak) || 1);
        for (let i = 0; i < n && i < 3650; i++) addToLog(s.log, addDays(h.lastCompletedDate, -i), h.id);
      }
      s.migratedLog = true;
    }
    s.startDate ||= Object.keys(s.log).sort()[0] || today();
    return s;
  }
  function renameInLog(log, from, to) { for (const d in log) log[d] = [...new Set(log[d].map((x) => (x === from ? to : x)))]; }
  function addToLog(log, d, id) { (log[d] ||= []); if (!log[d].includes(id)) log[d].push(id); }

  let state = loadState();
  // Fields that change without the person doing anything; they don't count as edits for the backup.
  const VOLATILE = new Set(["sync", "savedAt", "h", "subs", "access", "ownerId", "rewardBal", "health"]);
  function stateHash(st = state) {
    const str = JSON.stringify(st, (k, v) => (VOLATILE.has(k) ? undefined : v));
    let h = 5381; for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return `${h >>> 0}:${str.length}`;
  }
  function persist() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { console.error(e); showNotice("Your changes show now but couldn't be saved in this browser."); }
  }
  function save() {
    const h = stateHash(); if (h !== state.h) { state.h = h; state.savedAt = new Date().toISOString(); }
    persist(); queueBackup();
  }

  // ---------------------------------------------------------------- game engine
  const isDone = (d, id) => (state.log[d] || []).includes(id);
  const isPerfect = (d) => REQUIRED_IDS.every((id) => isDone(d, id));
  const isFrozen = (d) => state.freezes.planned.includes(d) || state.freezes.auto.includes(d);
  // ---- my week: required days (Mon-Fri by default). Set once, repeats every week until changed in Settings.
  const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0], MIN_REQUIRED_DAYS = 2;
  const weekdayOf = (d) => parseKey(d).getDay();
  function requiredDaysOn(d) {
    let days = [0, 1, 2, 3, 4, 5, 6];
    for (const p of [...state.weekPlan].sort((a, b) => (a.from < b.from ? -1 : 1))) if (p.from <= d) days = p.days;
    return days;
  }
  const currentWeek = () => requiredDaysOn(addDays(today(), 1));
  // A rest day is optional: skipping it never breaks a streak; finishing all 8 still counts.
  const isRest = (d) => !requiredDaysOn(d).includes(weekdayOf(d));
  const isExcused = (d) => isFrozen(d) || isRest(d);
  // New accounts set their week on day one; after that, changes start tomorrow.
  function setWeek(days) {
    const t = today(), from = t === state.startDate ? t : addDays(t, 1);
    state.weekPlan = state.weekPlan.filter((p) => p.from < from);
    state.weekPlan.push({ from, days: [...days].sort() });
    save(); refresh(); scheduleNative();
    return from;
  }
  function weekChips(selected, onChange) {
    const row = make("div", "seg week-days"), picked = new Set(selected);
    for (const n of WEEK_ORDER) {
      const b = make("button", `opt${picked.has(n) ? " on" : ""}`); b.type = "button"; b.dataset.day = n;
      const paint = () => { const on = picked.has(n); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.replaceChildren(make("span", "wk-check", on ? "✓" : ""), make("span", "", DAY_NAMES[n].slice(0, 3))); };
      paint();
      b.addEventListener("click", () => {
        if (picked.has(n) && picked.size <= MIN_REQUIRED_DAYS) { showNotice(`Keep at least ${MIN_REQUIRED_DAYS} required days a week.`); return; }
        picked.has(n) ? picked.delete(n) : picked.add(n);
        paint(); onChange([...picked]);
      });
      row.append(b);
    }
    // Lets a level button pick a set of days.
    row.setDays = (days) => { picked.clear(); days.forEach((d) => picked.add(d)); row.querySelectorAll(".opt").forEach((b) => b.dispatchEvent(new Event("repaint"))); onChange([...picked]); };
    row.querySelectorAll(".opt").forEach((b) => b.addEventListener("repaint", () => { const n = Number(b.dataset.day), on = picked.has(n); b.classList.toggle("on", on); b.setAttribute("aria-pressed", String(on)); b.firstChild.textContent = on ? "✓" : ""; }));
    return row;
  }
  const weekText = (days) => {
    const set = new Set(days);
    if (set.size === 7) return "Every day";
    if (set.size === 5 && [1, 2, 3, 4, 5].every((n) => set.has(n))) return "Monday to Friday";
    return WEEK_ORDER.filter((n) => set.has(n)).map((n) => DAY_NAMES[n].slice(0, 3)).join(", ");
  };
  // ---- goals
  const goalOf = (id) => {
    const def = GOALS[id]; if (!def) return null;
    const g = state.goals[id] || {};
    const level = def.levels ? (def.levels[g.level] !== undefined ? g.level : "beginner") : null;
    return { def, level, setOn: g.setOn || null, style: g.style || def.styles?.[0], value: def.levels ? def.levels[level] : def.fixed };
  };
  const fmtTime = (hhmm) => { const [h, m] = hhmm.split(":").map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
  const habitName = (req) => (GOALS[req.id]?.styles ? goalOf(req.id).style : req.name);
  function goalText(id) {
    const g = goalOf(id); if (!g) return "";
    const lvl = g.level ? ` · ${LEVEL_NAMES[g.level]}` : "";
    if (g.def.kind === "wake") return `Up by ${fmtTime(g.value)}${lvl}`;
    if (g.def.kind === "timer") return `${g.value} min${lvl}`;
    const acts = state.activity[today()] || [];
    return acts.length ? acts.map((a) => `${a.type} · ${a.min} min`).join(", ") : "Log any activity";
  }
  const successSince = (id, from) => Object.keys(state.log).filter((d) => d >= from && (state.log[d] || []).includes(id)).length;
  function goalLock(id) {
    const g = goalOf(id);
    if (!g?.def.levels || !g.setOn) return { locked: false };
    const daysIn = Math.round((parseKey(today()) - parseKey(g.setOn)) / 864e5);
    if (daysIn < GOAL_GRACE_DAYS) return { locked: false, grace: GOAL_GRACE_DAYS - daysIn };
    const won = successSince(id, g.setOn);
    return won >= GOAL_LOCK_DAYS ? { locked: false, earned: true } : { locked: true, won };
  }
  // Wake-up check-ins close an hour after the goal time, starting the day after the goal was chosen.
  function wakeWindowClosed() {
    const g = goalOf("required-wake-up-early");
    if (!g.setOn || today() <= g.setOn) return false;
    const [h, m] = g.value.split(":").map(Number), now = new Date();
    return now.getHours() * 60 + now.getMinutes() > h * 60 + m + WAKE_GRACE_MIN;
  }
  const freezesUsedIn = (year) => [...new Set([...state.freezes.planned, ...state.freezes.auto])].filter((d) => yearOf(d) === year).length;
  const freezesLeft = (year = yearOf(today())) => Math.max(0, FREEZES_PER_YEAR - freezesUsedIn(year));

  function compute() {
    const t = today(), season = yearOf(t);
    let s = 0, best = 0, points = 0, seasonPoints = 0, todayPoints = 0;
    const streakAt = {}, badgeDates = {};
    const start = state.startDate < t ? state.startDate : t;
    for (let d = start, guard = 0; d <= t && guard < 4000; d = addDays(d, 1), guard++) {
      let p = (state.log[d] || []).length * PTS_HABIT;
      if (isPerfect(d)) {
        s++;
        p += PTS_PERFECT + Math.min(PTS_STREAK_MAX, PTS_STREAK_STEP * (s - 1));
      } else if (isExcused(d) || d === t) {
        // frozen and rest days keep the streak; today is still in progress
      } else s = 0;
      if (s > best) {
        for (const b of BADGES) if (b.days > best && b.days <= s) { badgeDates[b.days] = d; p += PTS_BADGE; }
        best = s;
      }
      streakAt[d] = s;
      points += p;
      if (yearOf(d) === season) seasonPoints += p;
      if (d === t) todayPoints = p;
    }
    const earned = BADGES.filter((b) => best >= b.days);
    return { streak: s, best, points, seasonPoints, todayPoints, streakAt, badgeDates, earned };
  }

  // Use freeze days automatically when that is the only thing between the user and a broken streak.
  function autoFreeze() {
    if (!state.settings.autoFreeze) return null;
    const t = today(), gap = [];
    let d = addDays(t, -1);
    while (d >= state.startDate && !isPerfect(d) && !isFrozen(d) && gap.length < 400) { if (!isRest(d)) gap.push(d); d = addDays(d, -1); }
    if (!gap.length || d < state.startDate) return null;
    const anchor = compute().streakAt[d] || 0;
    if (anchor < 1) return null;
    const byYear = {};
    gap.forEach((g) => (byYear[yearOf(g)] = (byYear[yearOf(g)] || 0) + 1));
    if (Object.entries(byYear).some(([y, n]) => n > freezesLeft(Number(y)))) return null;
    state.freezes.auto.push(...gap);
    save();
    return { days: gap.length, streak: anchor };
  }

  function habitStreak(id) {
    let d = isDone(today(), id) ? today() : addDays(today(), -1), n = 0;
    for (let g = 0; g < 4000 && d >= state.startDate; g++, d = addDays(d, -1)) {
      if (isDone(d, id)) n++;
      else if (isExcused(d)) continue;
      else break;
    }
    return n;
  }

  // ---------------------------------------------------------------- sound
  let audio;
  function tone(notes) {
    if (!state.settings.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const now = audio.currentTime;
      notes.forEach(([f, t, len = .14, type = "triangle", vol = .18]) => {
        const o = audio.createOscillator(), g = audio.createGain();
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0, now + t); g.gain.linearRampToValueAtTime(vol, now + t + .01); g.gain.exponentialRampToValueAtTime(.001, now + t + len);
        o.connect(g).connect(audio.destination); o.start(now + t); o.stop(now + t + len + .02);
      });
    } catch { /* sound is optional */ }
  }
  const sfx = {
    check: () => tone([[880, 0], [1320, .07, .18]]),
    uncheck: () => tone([[440, 0, .1, "sine", .12]]),
    perfect: () => tone([[523, 0], [659, .1], [784, .2], [1047, .32, .4]]),
    badge: () => tone([[392, 0], [523, .12], [659, .24], [784, .36], [1047, .5, .6, "square", .08]])
  };

  // ---------------------------------------------------------------- viking
  const viking = window.createViking ? window.createViking($("viking-stage"), { confettiHost: document.body }) : null;
  const say = (text) => { $("viking-message").textContent = text; };
  // Daily Viking wisdom: the same quote for everyone on a given day.
  const QUOTES = window.VIKING_QUOTES || ["Skål! Let's keep today's oath."];
  const quoteFor = (d) => { const n = Math.round((parseKey(d) - parseKey("2026-01-01")) / 864e5); return QUOTES[((n % QUOTES.length) + QUOTES.length) % QUOTES.length]; };
  $("viking-stage").addEventListener("click", () => say(`“${quoteFor(today())}”`));

  // ---------------------------------------------------------------- modal
  let modalViking = null;
  function openModal({ title, body, art, actions = [{ label: "Continue", cls: "btn" }], viking: withViking, onOpen }) {
    $("modal-title").textContent = title;
    const fp = document.getElementById("freeze-panel"); if (fp && fp.closest("#modal-body") && freezeHolder) freezeHolder.append(fp);
    const bodyEl = $("modal-body"); bodyEl.replaceChildren();
    (Array.isArray(body) ? body : [body]).filter(Boolean).forEach((n) => bodyEl.append(typeof n === "string" ? make("p", "", n) : n));
    const artEl = $("modal-art"); artEl.replaceChildren(); artEl.hidden = !art && !withViking;
    if (withViking && window.createViking) { modalViking = window.createViking(artEl, { tap: true, idle: false, confettiHost: document.body }); }
    else if (art) artEl.innerHTML = art;
    const acts = $("modal-actions"); acts.replaceChildren();
    actions.forEach((a) => {
      const b = make("button", a.cls || "btn", a.label); b.type = "button";
      b.addEventListener("click", () => { closeModal(); a.run?.(); });
      acts.append(b);
    });
    $("modal").hidden = false;
    acts.firstElementChild?.focus({ preventScroll: true }); $("modal").querySelector(".modal-card").scrollTop = 0;
    onOpen?.(modalViking);
  }
  function closeModal() { $("modal").hidden = true; modalViking = null; }
  $("modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeModal(); $("settings").hidden = true; } });

  // queue so several celebrations don't stack on top of each other
  const queue = [];
  function celebrateLater(fn) { queue.push(fn); if (queue.length === 1) runQueue(); }
  function runQueue() {
    if (!queue.length) return;
    queue[0]();
    const wait = setInterval(() => { if ($("modal").hidden) { clearInterval(wait); queue.shift(); setTimeout(runQueue, 250); } }, 200);
  }

  // ---------------------------------------------------------------- badges art
  function badgeSVG(b, i) {
    const [c1, c2] = TIER_COLORS[i % TIER_COLORS.length];
    const id = `bg${b.days}`;
    return `<svg viewBox="0 0 86 96" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>
      <path d="M43 3 80 15v30c0 24-17 40-37 48C23 85 6 69 6 45V15z" fill="url(#${id})" stroke="${c2}" stroke-width="3"/>
      <path d="M43 12 71 21v24c0 19-13 32-28 38C28 77 15 64 15 45V21z" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="2.5"/>
      <text x="43" y="52" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="900" font-size="${b.days >= 100 ? 24 : 28}" fill="#fff" stroke="${c2}" stroke-width="1">${b.days}</text>
      <text x="43" y="66" text-anchor="middle" font-family="Nunito, sans-serif" font-weight="900" font-size="9" fill="#fff" letter-spacing="1">${b.days === 1 ? "DAY" : "DAYS"}</text></svg>`;
  }

  // ---------------------------------------------------------------- rendering
  let G = compute();

  function renderTop() {
    $("stat-streak").textContent = G.streak;
    $("chip-streak").classList.toggle("dim", !isPerfect(today()));
    $("stat-points").textContent = G.points.toLocaleString();
    $("stat-freezes").textContent = freezesLeft();
  }

  function renderToday() {
    const t = today();
    $("today-label").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(new Date());
    const done = REQUIRED_IDS.filter((id) => isDone(t, id)).length, total = REQUIRED_IDS.length;
    const frac = done / total;
    $("ring-fill").setAttribute("stroke-dashoffset", String(263.9 * (1 - frac)));
    $("ring-text").textContent = `${done}/${total}`;
    $("nn-bar").style.width = `${frac * 100}%`;
    const frozen = isFrozen(t), perfect = done === total, rest = !frozen && isRest(t);
    $("today-title").textContent = perfect ? "Oath kept!" : frozen ? "Frozen day" : rest ? "Bonus day" : `${total - done} to go`;
    $("nn-sub").textContent = perfect ? "All done. Your streak is safe today."
      : frozen ? "Today is frozen, so your streak is safe. Doing them still earns points."
      : rest ? `${DAY_NAMES[weekdayOf(t)]} is optional. Your streak is safe. Finish all of them to grow it anyway.`
      : "Complete all of them to keep your streak alive.";
    $("today-points").querySelector("span").textContent = `${G.todayPoints} pts today`;
    const useToday = $("use-freeze-today");
    useToday.hidden = false;
    useToday.innerHTML = `${useIcon("i-snow")}${frozen ? "Today is frozen ✓" : "Sick or freeze days"}`;

    const note = lastNote(t), nb = $("note-reminder");
    nb.hidden = !note || state.noteSeen === t;
    if (note) $("note-reminder-text").textContent = `"${note.note}"`;

    const list = $("nn-list"); list.replaceChildren();
    for (const req of REQUIRED_HABITS) {
      const habit = state.habits.find((h) => h.id === req.id);
      const isOn = isDone(t, req.id);
      const li = make("li");
      const b = make("button", `quest${isOn ? " done" : ""}`); b.type = "button";
      b.setAttribute("aria-pressed", String(isOn));
      b.dataset.id = req.id;
      const icon = make("span", "q-icon"); icon.innerHTML = svgIcon(QUEST_ICONS[req.icon]);
      const text = make("span");
      text.append(make("span", "q-name", GOALS[req.id]?.styles ? habitName(req) : habit?.name || req.name));
      const hs = habitStreak(req.id), gt = req.id === "required-reflect" && state.reflections[t] ? REFLECT_OPTIONS.find((o) => o.mood === state.reflections[t].mood)?.short : goalText(req.id);
      text.append(make("span", "q-sub", [gt, hs ? `🔥 ${plural(hs, "day")}` : (gt ? "" : "+10 pts")].filter(Boolean).join(" · ")));
      const check = make("span", "q-check"); check.innerHTML = useIcon("i-check", "");
      b.append(icon, text, check);
      b.addEventListener("click", () => questTap(req.id, b));
      li.append(b); list.append(li);
    }
    renderFoodCard(); renderStepsCard();
    const setup = $("goal-setup");
    if (setup) setup.hidden = Boolean(state.goalsChosen);
    const due = dueCheckin(), rb = $("checkin-due");
    if (rb) {
      rb.hidden = !due || state.checkinSnooze === today();
      if (due) { $("checkin-due-title").textContent = `Your ${due.name.toLowerCase()} is ready`; $("checkin-due-text").textContent = due.day ? "A few questions. See how far you've come." : "Rate where you are today, so you can see how far you go."; }
    }

    // extra habits
    const groups = $("habit-groups"); groups.replaceChildren();
    const extras = state.habits.filter((h) => !h.locked);
    if (!extras.length) groups.append(make("p", "empty", "No extra habits yet. Add one above."));
    for (const cat of ["Health", "Success", "Productivity", "Non-negotiables"]) {
      const items = extras.filter((h) => h.category === cat);
      if (!items.length) continue;
      const g = make("section", "group");
      const h3 = make("h3"); h3.append(make("span", `tag ${cat}`, cat)); g.append(h3);
      for (const h of items) {
        const on = isDone(t, h.id);
        const row = make("div", `row${on ? " done" : ""}`);
        const tick = make("button", "tick"); tick.type = "button"; tick.innerHTML = useIcon("i-check", "");
        tick.setAttribute("aria-pressed", String(on)); tick.setAttribute("aria-label", `Mark ${h.name} done today`);
        tick.addEventListener("click", () => toggleHabit(h.id, tick));
        const name = make("div", "row-name"); name.append(make("span", "", h.name));
        if (h.coachId) name.append(make("span", "tag coach-tag", "From COACH"));
        const hs = habitStreak(h.id); name.append(make("small", "", hs ? `🔥 ${plural(hs, "day")} streak` : "+10 pts"));
        const rm = make("button", "link-btn", "Remove"); rm.type = "button"; rm.setAttribute("aria-label", `Remove ${h.name}`);
        rm.addEventListener("click", () => {
          if (h.coachId && !confirm(`Remove "${h.name}"? COACH will stop seeing your progress on it.`)) return;
          if (h.coachId && supabaseClient && currentUser) void supabaseClient.rpc("respond_coach_habit", { p_id: h.coachId, p_status: "removed" });
          state.habits = state.habits.filter((x) => x.id !== h.id); save(); refresh();
        });
        row.append(tick, name, rm); g.append(row);
      }
      groups.append(g);
    }

    // tasks
    // One-time tasks: unfinished ones carry over (with a "from yesterday" tag); finished ones clear the next day.
    {
      const before = state.tasks.length;
      for (const task of state.tasks) { task.added ||= t; if (task.completed) task.doneOn ||= t; }
      state.tasks = state.tasks.filter((x) => !(x.completed && x.doneOn < t));
      if (state.tasks.length !== before) save();
    }
    const tl = $("task-list"); tl.replaceChildren();
    if (!state.tasks.length) tl.append(make("p", "empty", "No tasks yet."));
    const order = { High: 0, Medium: 1, Low: 2 };
    const tasks = [...state.tasks].sort((a, b) => Number(a.completed) - Number(b.completed) || (order[a.priority] ?? 3) - (order[b.priority] ?? 3));
    if (tasks.length) {
      const g = make("section", "group");
      for (const task of tasks) {
        const row = make("div", `row${task.completed ? " done" : ""}`);
        const tick = make("button", "tick"); tick.type = "button"; tick.innerHTML = useIcon("i-check", "");
        tick.setAttribute("aria-pressed", String(Boolean(task.completed))); tick.setAttribute("aria-label", `Mark ${task.name} done`);
        tick.addEventListener("click", () => { task.completed = !task.completed; task.doneOn = task.completed ? today() : null; if (task.completed) sfx.check(); save(); refresh(); });
        const name = make("div", "row-name"); name.append(make("span", "", task.name));
        const meta = make("small"); meta.append(make("span", `prio ${task.priority || "Medium"}`, `${task.priority || "Medium"} Priority`), document.createTextNode(` ${task.category || ""}`));
        if (!task.completed && task.added < t) {
          const days = Math.round((Date.parse(t) - Date.parse(task.added)) / 864e5);
          meta.append(make("span", "task-carry", days === 1 ? "🔁 from yesterday" : `🔁 ${days} days ago`));
        }
        name.append(meta);
        const rm = make("button", "link-btn", "Delete"); rm.type = "button"; rm.setAttribute("aria-label", `Delete ${task.name}`);
        rm.addEventListener("click", () => { state.tasks = state.tasks.filter((x) => x.id !== task.id); save(); refresh(); });
        row.append(tick, name, rm); g.append(row);
      }
      tl.append(g);
    }
    $("task-progress").textContent = state.tasks.filter((x) => !x.completed).length;
    renderTimeLeft();
  }

  function renderTimeLeft() {
    const now = new Date(), end = new Date(now); end.setHours(24, 0, 0, 0);
    const mins = Math.max(0, Math.round((end - now) / 60000));
    const pill = $("time-left");
    const perfect = isPerfect(today()), frozen = isFrozen(today()), rest = isRest(today());
    pill.querySelector("span").textContent = perfect ? "Done for today" : frozen ? "Streak frozen" : rest ? "Optional today" : `${Math.floor(mins / 60)}h ${mins % 60}m left`;
    pill.classList.toggle("good", perfect);
    pill.classList.toggle("warn", !perfect && !frozen && !rest && mins < 240);
  }

  function renderSaga() {
    $("saga-streak").textContent = G.streak;
    renderProgress();
    $("saga-best").textContent = `Best: ${plural(G.best, "day")}`;
    $("streak-hero").classList.toggle("cold", G.streak === 0);
    const path = $("saga-path"); path.replaceChildren();
    const t = today();
    const next = BADGES.find((b) => b.days > G.streak);
    // Days ahead that can grow the streak (rest and frozen days don't need to).
    let chestOffset = null;
    if (next) {
      let need = next.days - G.streak - (isPerfect(t) ? 1 : 0), k = isPerfect(t) ? 0 : -1;
      while (need > 0 && k < 800) { k++; if (k === 0 || !isExcused(addDays(t, k))) need--; }
      chestOffset = need > 0 ? null : Math.max(0, k);
      if (isPerfect(t) && next.days - G.streak <= 0) chestOffset = 0;
    }
    const offsets = [0, 46, 70, 46, 0, -46, -70, -46];
    let i = 0;
    for (let k = -6; k <= 7; k++, i++) {
      const d = addDays(t, k);
      if (d < state.startDate && k < 0) continue;
      let cls = "future", label = fmtDay(d, { weekday: "short", day: "numeric" }), inner = "";
      if (k === 0) { cls = isPerfect(d) ? "today done" : "today"; inner = isPerfect(d) ? useIcon("i-check", "") : String(REQUIRED_IDS.filter((id) => isDone(d, id)).length); label = "Today"; }
      else if (k < 0) {
        if (isPerfect(d)) { cls = "done"; inner = useIcon("i-check", ""); }
        else if (isFrozen(d)) { cls = "frozen"; inner = useIcon("i-snow", ""); }
        else if (isRest(d)) { cls = "rest"; inner = "–"; }
        else { cls = "missed"; inner = "✕"; }
      } else {
        if (isFrozen(d)) { cls = "frozen"; inner = useIcon("i-snow", ""); }
        else if (isRest(d)) { cls = "future rest"; inner = "–"; }
        if (chestOffset !== null && k === chestOffset) { cls = "chest"; inner = useIcon("i-chest", ""); label = `${next.name}`; }
      }
      const node = make("div", `saga-node ${cls}`);
      node.style.transform = `translateX(${offsets[i % offsets.length]}px)`;
      const dot = make("div", "saga-dot"); dot.innerHTML = inner;
      node.append(dot, make("span", "saga-label", label));
      path.append(node);
    }
    if (chestOffset !== null && chestOffset > 7) path.append(make("p", "sub", `Next badge, ${next.name}, in ${plural(chestOffset, "day")}.`));

    // freezes
    const year = yearOf(t), left = freezesLeft(year);
    $("freeze-year").textContent = year;
    $("freeze-left").textContent = left;
    const meter = $("freeze-meter"); meter.replaceChildren();
    for (let n = 0; n < FREEZES_PER_YEAR; n++) meter.append(make("i", n < left ? "" : "used"));
    $("auto-freeze").checked = state.settings.autoFreeze;
    const fl = $("freeze-list"); fl.replaceChildren();
    const upcoming = state.freezes.planned.filter((d) => d >= t).sort();
    for (const d of upcoming) {
      const li = make("li"); li.innerHTML = useIcon("i-snow");
      li.append(document.createTextNode(fmtDay(d, { weekday: "short", month: "short", day: "numeric" })));
      const rm = make("button", "link-btn", "Cancel"); rm.type = "button";
      rm.addEventListener("click", () => { state.freezes.planned = state.freezes.planned.filter((x) => x !== d); save(); refresh(); });
      li.append(rm); fl.append(li);
    }
    const start = $("freeze-start"), end = $("freeze-end");
    start.min = t; end.min = start.value || t;
  }

  function renderRewards() {
    renderAddons();
    $("r-points").textContent = G.points.toLocaleString();
    $("r-badges").textContent = G.earned.length;
    $("r-best").textContent = G.best;
    const ms = $("milestones"); ms.replaceChildren();
    const bal = rewardBalance();
    $("reward-balance").textContent = `${bal.toLocaleString()} points to spend`;
    { // automatic shout-outs
      const next = nextShoutout(G.best), prev = next === 7 ? 0 : next === 30 ? 7 : next - 30, got = shoutoutsUpTo(G.best);
      const li = make("li", "reward shout");
      const art = make("div", "r-art"); art.innerHTML = svgIcon(REWARD_ART.megaphone);
      const info = make("div");
      info.append(make("h3", "", "Shout-outs · automatic"), make("p", "sub", `7 days, 30 days, then every month. Next at ${next} days.`));
      const bar = make("div", "bar"); const fill = make("i"); fill.style.width = `${Math.min(100, Math.max(0, ((G.best - prev) / (next - prev)) * 100))}%`; bar.append(fill); info.append(bar);
      li.append(art, info, make("span", got.length ? "tag Health" : "sub", got.length ? `${got.length} earned` : `${next - G.best} to go`)); ms.append(li);
    }
    for (const r of REWARDS) {
      const ready = G.best >= r.days, claimed = state.claims[r.id], afford = bal >= r.cost;
      const li = make("li", `reward${claimed ? " claimed" : ready && afford ? " ready" : ""}`);
      const art = make("div", "r-art"); art.innerHTML = svgIcon(REWARD_ART[r.art]);
      const info = make("div");
      info.append(make("h3", "", r.name), make("p", "sub", `${r.days}-day streak + ${r.cost.toLocaleString()} points · ${r.desc}`));
      const bar = make("div", "bar"); const fill = make("i"); fill.style.width = `${Math.min(100, (G.best / r.days) * 100)}%`; bar.append(fill); info.append(bar);
      let action;
      if (claimed) action = make("span", "tag Health", "Redeemed");
      else if (ready && afford) { action = make("button", "btn gold small", "Redeem"); action.type = "button"; action.addEventListener("click", () => claimReward(r)); }
      else if (ready) action = make("span", "sub", `${(r.cost - bal).toLocaleString()} pts to go`);
      else action = make("span", "sub", `${r.days - G.best} days to go`);
      li.append(art, info, action); ms.append(li);
    }
    const bg = $("badges"); bg.replaceChildren();
    for (const cb of state.challengeBadges || []) {
      const info = challengeInfo(cb.id), btn = make("button", "badge earned"); btn.type = "button";
      btn.innerHTML = FINISHER_ART;
      btn.append(make("b", "", `${info.month} Finisher`), make("span", "", `Earned ${fmtDay(cb.on)}`));
      btn.addEventListener("click", () => openModal({ title: `${info.month} Finisher`, art: FINISHER_ART, body: `You finished all ${CHALLENGE_DAYS} days of the ${info.name}. Skål!` }));
      bg.append(btn);
    }
    BADGES.forEach((b, i) => {
      const earned = G.best >= b.days;
      const btn = make("button", `badge ${earned ? "earned" : "locked"}`); btn.type = "button";
      btn.innerHTML = badgeSVG(b, i);
      btn.append(make("b", "", b.name), make("span", "", earned ? `Earned ${G.badgeDates[b.days] ? fmtDay(G.badgeDates[b.days]) : ""}` : `${b.days - G.best} days to go`));
      btn.addEventListener("click", () => openModal({ title: b.name, art: badgeSVG(b, i), body: earned ? `You earned this with a ${b.days}-day streak. Skål!` : `Reach a ${b.days}-day streak to unlock it. You're ${b.days - G.best} days away.` }));
      bg.append(btn);
    });
  }

  function renderSeason() {
    const now = new Date(), end = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    if ($("month-label")) $("month-label").textContent = `${MONTH_NAMES[now.getMonth()]} leaderboard`;
    const ms = end - now, days = Math.floor(ms / 864e5), hrs = Math.floor((ms % 864e5) / 36e5), mins = Math.floor((ms % 36e5) / 6e4);
    const c = $("season-count"); if (!c) return; c.replaceChildren();
    [[days, "days"], [hrs, "hours"], [mins, "mins"]].forEach(([n, l]) => { const d = make("div"); d.append(make("b", "", n), make("span", "", l)); c.append(d); });
  }

  // ---------------------------------------------------------------- monthly 30-day challenge
  // A challenge runs each month from the 1st. Join anytime: your 30 days start the day you join (or on the 1st).
  // Finish all 30 (frozen and bonus days are fine) for a finisher badge. "Share" makes an Instagram Story image.
  const CHALLENGE_FIRST = "2027-01", CHALLENGE_DAYS = 30, CHALLENGE_TEASE = 5;
  const CHALLENGE_NAMES = { "01": "30-Day Non Negotiables Challenge", "02": "Iron Month Challenge" };
  const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const shortDay = (d) => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(parseKey(d));
  function challengeInfo(id) {
    const m = Number(id.slice(5, 7)), month = MONTH_NAMES[m - 1];
    return { id, start: `${id}-01`, month, name: CHALLENGE_NAMES[id.slice(5, 7)] || `${month} 30-Day Challenge` };
  }
  // What can be joined today: next month's challenge in the last few days before it, else this month's.
  // Monthly challenges are switched off: the monthly leaderboard on the Ranks tab replaces them.
  const CHALLENGES_ON = false;
  function openChallenge() {
    if (!CHALLENGES_ON) return null;
    const t = today(), next = `${addDays(`${t.slice(0, 7)}-01`, 32).slice(0, 7)}-01`;
    const toNext = Math.round((parseKey(next) - parseKey(t)) / 864e5);
    if (toNext <= CHALLENGE_TEASE && next.slice(0, 7) >= CHALLENGE_FIRST) return challengeInfo(next.slice(0, 7));
    return t.slice(0, 7) >= CHALLENGE_FIRST ? challengeInfo(t.slice(0, 7)) : null;
  }
  function challengeDays(c) {
    const t = today();
    return Array.from({ length: CHALLENGE_DAYS }, (_, i) => {
      const d = addDays(c.start, i);
      return d > t ? "future" : isPerfect(d) ? "kept" : d === t ? "today" : isExcused(d) ? "excused" : "missed";
    });
  }
  const FINISHER_ART = `<svg viewBox="0 0 86 96" aria-hidden="true"><defs><linearGradient id="finx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset="1" stop-color="#e09a2a"/></linearGradient></defs><path d="M43 3 80 15v30c0 24-17 40-37 48C23 85 6 69 6 45V15z" fill="url(#finx)" stroke="#b06f00" stroke-width="3"/><path d="M43 13 70 22v22c0 18-12 30-27 36-15-6-27-18-27-36V22z" fill="#1E316E"/><text x="43" y="58" text-anchor="middle" font-size="26" font-weight="900" fill="#ffc21a" font-family="Nunito, system-ui, sans-serif">30</text><text x="43" y="72" text-anchor="middle" font-size="9" font-weight="900" fill="#fff" font-family="Nunito, system-ui, sans-serif">DAYS</text></svg>`;

  function renderChallenge() {
    const card = $("challenge-card"); if (!card) return;
    if (!CHALLENGES_ON) { card.hidden = true; return; }
    const c = state.challenge || null, offer = openChallenge(), t = today();
    const dots = $("ch-dots"), join = $("ch-join"), share = $("ch-share");
    dots.replaceChildren(); dots.hidden = true; join.hidden = true; share.hidden = true;
    card.classList.remove("won");
    if (!c && !offer) { card.hidden = true; return; }
    card.hidden = false;
    if (!c) {
      $("ch-kicker").textContent = t < offer.start ? `Starts ${shortDay(offer.start)}` : "Running now";
      $("ch-title").textContent = offer.name;
      $("ch-sub").textContent = t < offer.start ? "8 non-negotiables. 30 days. Finishers get a shout-out and a badge." : "Join anytime: your 30 days start today. Finishers get a shout-out and a badge.";
      join.textContent = "Join the challenge"; join.hidden = false;
      return;
    }
    const info = challengeInfo(c.id), days = challengeDays(c), end = addDays(c.start, CHALLENGE_DAYS - 1);
    const kept = days.filter((s) => s === "kept").length, finished = days.every((s) => s === "kept" || s === "excused");
    const over = finished || t > end;
    $("ch-kicker").textContent = info.name;
    if (t < c.start) {
      const n = Math.round((parseKey(c.start) - parseKey(t)) / 864e5);
      $("ch-title").textContent = `You're in! Day 1 is ${shortDay(c.start)}`;
      $("ch-sub").textContent = `${plural(n, "day")} to go. Tell your friends, so you have company on the leaderboard.`;
      share.textContent = "📸 Share that I'm in"; share.dataset.kind = "in"; share.hidden = false;
      return;
    }
    dots.hidden = false;
    days.forEach((s, i) => { const dot = make("i", `ch-dot ${s}`); dot.title = `Day ${i + 1}: ${s}`; dots.append(dot); });
    share.hidden = false;
    if (!over) {
      const dayN = days.indexOf("today") + 1 || days.filter((s) => s !== "future").length;
      $("ch-title").textContent = `Day ${dayN} of ${CHALLENGE_DAYS}`;
      $("ch-sub").textContent = days.includes("missed") ? `${plural(kept, "day")} kept. Missed one? Keep going: every day you keep counts.` : `${plural(kept, "day")} kept. Perfect so far 🔥`;
      share.textContent = "📸 Share my day"; share.dataset.kind = "day";
    } else {
      card.classList.toggle("won", finished);
      $("ch-title").textContent = finished ? "Challenge finished! 🏆" : `Challenge over: ${kept} of ${CHALLENGE_DAYS} days kept`;
      $("ch-sub").textContent = finished ? "You earned the finisher badge. Skål, Viking!" : "Proud of you for showing up. Ready for the next one?";
      share.textContent = "📸 Share it"; share.dataset.kind = finished ? "done" : "day";
      if (offer && offer.id !== c.id) { join.textContent = `Join ${offer.month}`; join.hidden = false; }
    }
    if (finished && !c.finished) {
      c.finished = t;
      state.challengeBadges = [...(state.challengeBadges || []).filter((b) => b.id !== c.id), { id: c.id, on: t }];
      save();
      celebrateLater(() => {
        if (state.settings.sound) sfx.badge();
        openModal({ title: "Challenge finished! 🏆", art: FINISHER_ART,
          body: [`You kept your non-negotiables for all ${CHALLENGE_DAYS} days of the ${info.name}.`, "You earned the finisher badge. Share it and tag us for a shout-out!"],
          actions: [{ label: "📸 Share it", run: () => void shareCard("done") }, { label: "Skål!", cls: "btn ghost" }] });
      });
    }
  }
  async function joinChallenge() {
    const c = state.challenge, offer = openChallenge();
    if (!offer || (c && c.id === offer.id)) return;
    const t = today();
    state.challenge = { id: offer.id, joined: t, start: t > offer.start ? t : offer.start };
    save(); refresh();
    void pushChallengeJoin();
    const soon = state.challenge.start > t;
    openModal({ title: "You're in! 🛡️", viking: true,
      body: [soon ? `Day 1 is ${shortDay(state.challenge.start)}. Keep all 8 non-negotiables for 30 days.` : "Day 1 is today. Keep all 8 non-negotiables for 30 days.",
        "Frozen and bonus days are fine. Finish all 30 for the finisher badge and a shout-out."],
      actions: [{ label: "📸 Share that I'm in", run: () => void shareCard("in") }, { label: "Let's go", cls: "btn ghost" }] });
  }
  async function pushChallengeJoin() {
    const c = state.challenge;
    if (!c || !supabaseClient || !currentUser) return;
    const { error } = await supabaseClient.from("nn_challenge_joins").upsert({ user_id: currentUser.id, challenge: c.id, start_day: c.start }, { onConflict: "user_id,challenge", ignoreDuplicates: true });
    if (error) console.warn("Challenge join not saved:", error.message);
  }

  // ---- Share card: a 1080x1920 image for an Instagram or TikTok Story
  const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  function fitFont(x, text, weight, size, max) { let s = size; do { x.font = `${weight} ${s}px Nunito, system-ui, -apple-system, sans-serif`; s -= 2; } while (x.measureText(text).width > max && s > 20); }
  async function drawShareCard(kind) {
    const c = state.challenge || null, info = c ? challengeInfo(c.id) : null, t = today();
    const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920;
    const x = cv.getContext("2d");
    const g = x.createLinearGradient(0, 0, 0, 1920); g.addColorStop(0, "#2a4494"); g.addColorStop(1, "#101a40");
    x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
    x.fillStyle = "rgba(255,194,26,.10)"; x.beginPath(); x.arc(540, 470, 420, 0, Math.PI * 2); x.fill();
    try { await document.fonts?.ready; } catch { /* fonts are optional */ }
    const img = await loadImg("icons/icon-512.png");
    if (img) { x.save(); x.beginPath(); x.roundRect ? x.roundRect(350, 250, 380, 380, 84) : x.rect(350, 250, 380, 380); x.clip(); x.drawImage(img, 350, 250, 380, 380); x.restore(); }
    x.textAlign = "center";
    const line = (text, y, size, color, weight = 900) => { fitFont(x, text, weight, size, 960); x.fillStyle = color; x.fillText(text, 540, y); };
    line((info && kind !== "streak" ? info.name : "Non Negotiables").toUpperCase(), 740, 50, "#ffc21a");
    const done = REQUIRED_IDS.filter((id) => isDone(t, id)).length, days = c ? challengeDays(c) : null;
    if (kind === "in") {
      line("I'M IN", 980, 240, "#ffffff");
      line(c && c.start > t ? `Day 1: ${shortDay(c.start)}` : "Day 1 starts today", 1090, 72, "#cfe0ff", 800);
      line("8 non-negotiables. 30 days. Zero excuses.", 1200, 54, "#ffffff", 800);
    } else if (kind === "done") {
      line(`${CHALLENGE_DAYS}/${CHALLENGE_DAYS}`, 990, 250, "#ffc21a");
      line("CHALLENGE FINISHED 🏆", 1100, 76, "#ffffff");
      line("Finisher badge earned", 1190, 56, "#cfe0ff", 800);
    } else if (days) {
      const n = days.indexOf("today") + 1 || Math.min(CHALLENGE_DAYS, days.filter((s) => s !== "future").length);
      line(`DAY ${n}`, 990, 250, "#ffffff");
      line(`of ${CHALLENGE_DAYS}`, 1080, 72, "#cfe0ff", 800);
      line(`${done}/${REQUIRED_IDS.length} non-negotiables today ${done === REQUIRED_IDS.length ? "✅" : "💪"}`, 1190, 60, "#ffffff", 800);
    } else {
      line(`🔥 ${G.streak}`, 990, 250, "#ffffff");
      line(G.streak === 1 ? "day streak" : "day streak", 1080, 72, "#cfe0ff", 800);
      line(`${done}/${REQUIRED_IDS.length} non-negotiables today ${done === REQUIRED_IDS.length ? "✅" : "💪"}`, 1190, 60, "#ffffff", 800);
    }
    if (days && kind !== "in") {
      const colors = { kept: "#3fc35b", excused: "#5cc8ff", missed: "#ff6b6b", today: "#ffc21a", future: "rgba(255,255,255,.18)" };
      days.forEach((s, i) => {
        const cx = 540 + ((i % 10) - 4.5) * 84, cy = 1330 + Math.floor(i / 10) * 84;
        x.beginPath(); x.arc(cx, cy, 30, 0, Math.PI * 2); x.fillStyle = colors[s]; x.fill();
      });
    }
    if (kind !== "in" && G.streak > 0 && days) line(`🔥 ${G.streak}-day streak`, 1650, 56, "#ffffff", 800);
    line("Join me 👉 nonnegotiablesapp.com", 1770, 52, "#ffffff", 800);
    line("@nonnegotiablesapp", 1850, 46, "#ffc21a");
    return new Promise((ok) => cv.toBlob(ok, "image/png"));
  }
  async function shareCard(kind) {
    const blob = await drawShareCard(kind);
    if (!blob) return showNotice("Couldn't make the image. Try again.");
    const file = new File([blob], "non-negotiables.png", { type: "image/png" });
    const text = "Keeping my non-negotiables 🛡️ Join me: nonnegotiablesapp.com @nonnegotiablesapp";
    if (navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], text }); return; }
      catch (e) { if (e?.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(blob);
    const pic = make("img", "share-preview"); pic.src = url; pic.alt = "Your share image";
    const dl = make("a", "btn blue share-dl", "Save image"); dl.href = url; dl.download = "non-negotiables.png";
    openModal({ title: "Share your day 📸", body: [pic, dl, "On a phone, press and hold the image to save it. Then post it to your Story and tag @nonnegotiablesapp for a shout-out."],
      actions: [{ label: "Done", cls: "btn ghost", run: () => setTimeout(() => URL.revokeObjectURL(url), 1000) }] });
  }

  function refresh() {
    G = compute();
    renderTop(); renderToday(); renderChallenge(); renderSaga(); renderBody(); renderTrain(); renderRewards(); renderSeason(); renderReminder(); scheduleNative(); schedulePush(); queueSync();
  }

  // ---------------------------------------------------------------- actions
  function floatText(el, text) {
    const r = el.getBoundingClientRect();
    const f = make("div", "floater", text);
    f.style.left = `${r.left + r.width - 30}px`; f.style.top = `${r.top}px`;
    document.body.append(f); setTimeout(() => f.remove(), 1000);
  }

  // ---------------------------------------------------------------- goals: tap, timers, activity, editor
  function questTap(id, el) {
    const t = today(), def = GOALS[id];
    if (id === "required-reflect" && !isDone(t, id)) return openReflect(el);
    if (id === "required-reflect") delete state.reflections[t];
    if (isDone(t, id) || !def) return toggleHabit(id, el);
    if (def.kind === "wake") {
      if (wakeWindowClosed()) {
        const g = goalOf(id);
        return openModal({ title: "Check-in closed for today", art: svgIcon(QUEST_ICONS.sun), body: [`Your goal is up by ${fmtTime(g.value)}. Wake-up check-ins close an hour after that.`, "Tomorrow, check in as soon as you're up!"] });
      }
      return toggleHabit(id, el);
    }
    if (def.kind === "timer") return openTimer(id, el);
    if (def.kind === "activity") return openActivity(id, el);
  }

  // ---- daily reflection
  function lastNote(before) {
    for (let d = addDays(before, -1), g = 0; g < 7; g++, d = addDays(d, -1)) {
      const r = state.reflections[d];
      if (r?.note) return { day: d, note: r.note };
    }
    return null;
  }
  function saveReflection(mood, note, el) {
    const t = today();
    state.reflections[t] = { mood, ...(note ? { note } : {}) };
    if (!isDone(t, "required-reflect")) toggleHabit("required-reflect", document.querySelector('.quest[data-id="required-reflect"]') || el);
    else { save(); refresh(); }
    scheduleNative();
  }
  function openReflect(el) {
    const prev = lastNote(today());
    const intro = make("p", "", "How did today go? Be honest. Every answer counts as your reflection.");
    const picks = make("div", "reflect-opts");
    for (const o of REFLECT_OPTIONS) {
      const b = make("button", `${o.cls} reflect-opt`); b.type = "button";
      b.append(make("span", "reflect-emoji", o.emoji), make("span", "", o.label));
      b.addEventListener("click", () => {
        closeModal();
        if (o.mood === "awesome") { saveReflection("awesome", "", el); say("That's what a Viking looks like. Proud of you!"); viking?.celebrate?.(); }
        else if (o.mood === "improve") openImproveNote(el);
        else openComeback(el);
      });
      picks.append(b);
    }
    const body = [intro, picks];
    if (prev) body.push(make("p", "small-note", `Your last note (${fmtDay(prev.day, { weekday: "short" })}): "${prev.note}"`));
    openModal({ title: "Reflect on today", body, actions: [{ label: "Not yet", cls: "btn ghost" }] });
  }
  function openImproveNote(el) {
    const ta = make("textarea", "field reflect-note"); ta.rows = 4; ta.maxLength = 300;
    ta.placeholder = "e.g. Put my phone away by 9 PM. Prep tomorrow's water bottle tonight.";
    ta.value = state.reflections[today()]?.note || "";
    openModal({
      title: "What will you do better?",
      body: [make("p", "", "Great day! Write a note to your future self. We'll remind you tomorrow morning."), ta],
      actions: [{ label: "Save my note", cls: "btn blue", run: () => {
        const note = ta.value.trim().slice(0, 300);
        saveReflection("improve", note, el);
        say(note ? "Noted. I'll remind you tomorrow. Keep sharpening that axe!" : "Great day, warrior!");
        viking?.cheer?.();
      } }, { label: "Back", cls: "btn ghost", run: () => openReflect(el) }]
    });
    setTimeout(() => ta.focus(), 50);
  }
  function youtubeEmbed(url) {
    const m = String(url).match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
    return m ? `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&playsinline=1` : "";
  }
  // Bad day: a short Viking comeback clip (original animation), plus your own video if you add one above.
  function openComeback(el) {
    saveReflection("reset", "", el);
    const clip = make("div", "comeback-clip");
    const line = make("p", "comeback-line"); clip.append(line);
    const quote = make("p", "small-note comeback-quote", `"${quoteFor(addDays(today(), 1))}"`);
    const body = [clip, quote];
    const embed = youtubeEmbed(MOTIVATION_VIDEO_URL);
    if (embed) {
      const f = document.createElement("iframe");
      f.className = "comeback-video"; f.src = embed; f.title = "Perseverance video";
      f.allow = "encrypted-media; picture-in-picture"; f.allowFullscreen = true;
      body.push(f);
    }
    let timers = [];
    const play = (v) => {
      timers.forEach(clearTimeout); timers = [];
      const steps = [() => v?.sadness?.(), () => v?.worried?.(), () => v?.cheer?.(), () => v?.celebrate?.()];
      COMEBACK_LINES.forEach((text, i) => timers.push(setTimeout(() => {
        if ($("modal").hidden || !line.isConnected) return;
        line.classList.remove("show"); void line.offsetWidth;
        line.textContent = text; line.classList.add("show");
        steps[i]?.();
      }, i * 1700)));
    };
    openModal({
      title: "Still awesome.", body, viking: true,
      actions: [{ label: "I'll rise tomorrow", cls: "btn", run: () => { say("Rest up. Tomorrow we ride again!"); viking?.wave?.(); } },
        { label: "Watch again", cls: "btn ghost", run: () => openComebackReplay() }],
      onOpen: (v) => play(v)
    });
    function openComebackReplay() { openComeback(el); }
  }

  let activeTimer = null;
  function openTimer(id, el) {
    const g = goalOf(id), req = REQUIRED_HABITS.find((h) => h.id === id), total = g.value * 60;
    if (!activeTimer || activeTimer.id !== id) activeTimer = { id, total, left: total, endsAt: 0, running: false };
    const T = activeTimer;
    const clock = make("div", "timer-clock"), bar = make("div", "timer-bar"), fill = make("i"); bar.append(fill);
    const startBtn = make("button", "btn", "Start"); startBtn.type = "button";
    const skip = make("button", "link-btn", "I already did it"); skip.type = "button";
    const wrap = make("div", "timer"); wrap.append(clock, bar, startBtn, skip);
    const left = () => (T.running ? Math.max(0, (T.endsAt - Date.now()) / 1000) : T.left);
    const draw = () => {
      const s = Math.ceil(left());
      clock.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
      fill.style.width = `${(1 - left() / T.total) * 100}%`;
      startBtn.textContent = T.running ? "Pause" : T.left < T.total ? "Resume" : "Start";
    };
    const finish = () => {
      clearInterval(T.tick); activeTimer = null; closeModal();
      if (!isDone(today(), id)) toggleHabit(id, document.querySelector(`.quest[data-id="${id}"]`) || el);
    };
    startBtn.addEventListener("click", () => {
      if (T.running) { T.left = left(); T.running = false; clearInterval(T.tick); }
      else { T.endsAt = Date.now() + T.left * 1000; T.running = true; sfx.check(); }
      draw();
    });
    skip.addEventListener("click", finish);
    clearInterval(T.tick);
    T.tick = setInterval(() => {
      if ($("modal").hidden || !clock.isConnected) { if (T.running) return; clearInterval(T.tick); return; }
      draw(); if (T.running && left() <= 0) finish();
    }, 250);
    openModal({ title: `${habitName(req)} · ${g.value} min`, body: [wrap, "Keep the app open. Your Viking checks it off when time's up."], viking: true, actions: [{ label: "Close", cls: "btn ghost" }] });
    draw();
  }

  function openActivity(id, el) {
    let type = ACTIVITY_TYPES[0];
    const chips = make("div", "chips-row");
    ACTIVITY_TYPES.forEach((a) => {
      const c = make("button", `opt${a === type ? " on" : ""}`, a); c.type = "button";
      c.addEventListener("click", () => { type = a; chips.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === c)); });
      chips.append(c);
    });
    const lbl = make("label", "lbl", "Minutes"); lbl.htmlFor = "activity-min";
    const min = make("input", "field"); min.id = "activity-min"; min.type = "number"; min.min = "1"; min.max = "600"; min.value = "30"; min.inputMode = "numeric";
    openModal({
      title: "Log your activity", art: svgIcon(QUEST_ICONS.run),
      body: [chips, lbl, min, make("p", "small-note", HK ? "Tip: connect Apple Health in Settings and workouts from Garmin or Apple Watch check this off for you." : "In the iPhone app, workouts from Apple Health (Garmin, Apple Watch) check this off for you.")],
      actions: [{ label: "Log it", cls: "btn moss", run: () => {
        const m = Math.max(1, Math.min(600, Math.round(Number(min.value) || 0)));
        (state.activity[today()] ||= []).push({ type, min: m }); save();
        if (!isDone(today(), id)) toggleHabit(id, document.querySelector(`.quest[data-id="${id}"]`) || el); else refresh();
      } }, { label: "Cancel", cls: "btn ghost" }]
    });
  }

  function openGoals() {
    const picks = {}, rows = [];
    let weekPick = currentWeek();
    {
      const tip = make("div", "goal-tip");
      tip.append(make("b", "", "💡 Just so you know"),
        make("p", "", `After you pick a goal you have ${GOAL_GRACE_DAYS} days to change your mind. Then it locks for ${GOAL_LOCK_DAYS} successful days, so pick one you can keep.`),
        make("p", "", "You can change it anytime. Lowering it keeps your progress. Raising the bar (like 6 AM → 5 AM) starts your count over at the new level."));
      rows.push(tip);
    }
    {
      const box = make("div", "goal-row");
      const DAY_LEVELS = [
        { name: "Beginner", range: "2–3 days", days: [1, 3, 5] },
        { name: "Intermediate", range: "3–4 days", days: [1, 2, 4, 5] },
        { name: "Advanced", range: "5–6 days", days: [1, 2, 3, 4, 5] }
      ];
      const levelOf = (n) => (n <= 3 ? "Beginner" : n === 4 ? "Intermediate" : n <= 6 ? "Advanced" : "Every day");
      const summary = make("p", "wk-summary");
      const levels = make("div", "seg wk-levels");
      const paintLevels = () => {
        const n = new Set(weekPick).size, lv = levelOf(n);
        summary.textContent = `✓ ${plural(n, "day")} a week · ${lv}`;
        levels.querySelectorAll(".opt").forEach((o) => o.classList.toggle("on", o.dataset.level === lv));
      };
      const chips = weekChips(weekPick, (d) => { weekPick = d; paintLevels(); });
      for (const L of DAY_LEVELS) {
        const o = make("button", "opt"); o.type = "button"; o.dataset.level = L.name;
        o.append(make("b", "", L.name), make("small", "", L.range));
        o.addEventListener("click", () => chips.setDays(L.days));
        levels.append(o);
      }
      box.append(make("h3", "", "Required days"),
        make("p", "small-note", "How many days a week are your non-negotiables required? Pick a level, then tap days to adjust. Other days are optional bonus days: skipping them never breaks your streak."),
        levels, make("p", "small-note wk-tap", "Tap a day to turn it on or off:"), chips, summary);
      paintLevels();
      if (today() !== state.startDate) box.append(make("p", "small-note", "Changes start tomorrow."));
      rows.push(box);
    }
    for (const id of Object.keys(GOALS)) {
      const def = GOALS[id]; if (!def.levels && !def.styles) continue;
      const g = goalOf(id), lock = goalLock(id), req = REQUIRED_HABITS.find((h) => h.id === id);
      picks[id] = { level: g.level, style: g.style };
      const box = make("div", "goal-row");
      box.append(make("h3", "", def.title || req.name));
      if (def.styles) {
        const st = make("div", "seg");
        def.styles.forEach((name) => {
          const o = make("button", `opt${name === g.style ? " on" : ""}`, name); o.type = "button";
          o.addEventListener("click", () => { picks[id].style = name; st.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === o)); });
          st.append(o);
        });
        box.append(st);
      }
      // Levels run hardest first. Any level can be picked; raising the bar starts a fresh count at the new level.
      const seg = make("div", "seg"), order = Object.keys(def.levels), warn = make("p", "small-note locked");
      warn.hidden = true;
      Object.entries(def.levels).forEach(([lv, val]) => {
        const label = `${LEVEL_NAMES[lv]} · ${def.kind === "wake" ? fmtTime(val) : `${val} min`}`;
        const o = make("button", `opt${lv === g.level ? " on" : ""}`, label); o.type = "button";
        o.addEventListener("click", () => {
          picks[id].level = lv; seg.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === o));
          const higher = g.setOn && order.indexOf(lv) < order.indexOf(g.level);
          warn.hidden = !higher;
          warn.textContent = higher ? `This raises your goal. Your ${GOAL_LOCK_DAYS}-day count starts over at the new level when you save.` : "";
        });
        seg.append(o);
      });
      box.append(seg, warn);
      const note = lock.locked ? `${lock.won} of ${GOAL_LOCK_DAYS} successful days. You can change your goal anytime. Raising it starts the count over.`
        : lock.earned ? `You earned it: ${GOAL_LOCK_DAYS}+ successful days. Level up or adjust anytime.`
        : lock.grace ? `You can still change this for ${plural(lock.grace, "day")}. Then it locks for ${GOAL_LOCK_DAYS} successful days.`
        : `Pick your level. It locks for ${GOAL_LOCK_DAYS} successful days, so choose one you can keep.`;
      if (def.blurb?.[g.level]) box.append(make("p", "small-note", `${LEVEL_NAMES[g.level]}: ${def.blurb[g.level]}`));
      box.append(make("p", `small-note${lock.locked ? " locked" : ""}`, note));
      rows.push(box);
    }
    rows.push(make("p", "small-note", "Stretch is 10 minutes for everyone. Be active counts any workout you log. Wake-up check-ins close an hour after your goal time."));
    openModal({
      title: "My goals", body: rows,
      actions: [{ label: "Save goals", cls: "btn", run: () => {
        const t = today();
        for (const [id, p] of Object.entries(picks)) {
          const cur = state.goals[id] || {}, g = goalOf(id);
          const order = Object.keys(GOALS[id].levels || {}), lowered = cur.setOn && order.indexOf(p.level) > order.indexOf(g.level);
          const levelChanged = p.level !== g.level || !cur.setOn;
          // Lowering a goal keeps your progress; raising it (or a first pick) starts a fresh count.
          state.goals[id] = { ...cur, level: p.level, style: p.style, setOn: levelChanged && !lowered ? t : cur.setOn };
        }
        if (weekText(weekPick) !== weekText(currentWeek())) setWeek(weekPick);
        state.goalsChosen = true; save(); refresh();
        say("Goals set. A Viking keeps his word. Let's go!"); viking?.cheer?.();
      } }, { label: "Cancel", cls: "btn ghost" }]
    });
  }

  function chipGroup(options, pick, cls = "seg") {
    const row = make("div", cls); let value = null;
    options.forEach((o) => {
      const c = make("button", "opt", String(o)); c.type = "button";
      c.addEventListener("click", () => { value = o; row.querySelectorAll(".opt").forEach((x) => x.classList.toggle("on", x === c)); pick?.(o); });
      row.append(c);
    });
    return { row, get: () => value };
  }

  // Habit progress, worked out from what people already log. Last 30 days vs the 30 before.
  function rateFor(id, from, to) {
    const t = today(); let done = 0, days = 0;
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (d < state.startDate || isFrozen(d)) continue;
      const did = isDone(d, id);
      if (isRest(d) && !did) continue; // optional day
      if (d === t && !did) continue; // today isn't over yet
      days++; if (did) done++;
    }
    return days ? Math.round((100 * done) / days) : null;
  }
  function habitProgress() {
    const t = today(), a = addDays(t, -29), b = addDays(t, -30), c = addDays(t, -59);
    const rows = REQUIRED_HABITS.map((h) => ({ id: h.id, name: GOALS[h.id]?.styles ? habitName(h) : h.name, now: rateFor(h.id, a, t), before: rateFor(h.id, c, b) }));
    const valid = rows.filter((r) => r.now !== null);
    const overall = valid.length ? Math.round(valid.reduce((n, r) => n + r.now, 0) / valid.length) : null;
    const mins = (id) => Object.keys(state.log).filter((d) => isDone(d, id)).reduce((n, d) => n + (Number(state.amounts[d]?.[id]) || goalOf(id).value || 0), 0);
    const totals = {
      read: mins("required-read"), meditate: mins("required-meditate"), stretch: mins("required-stretch"),
      active: Object.values(state.activity).flat().reduce((n, x) => n + (Number(x.min) || 0), 0),
      early: Object.keys(state.log).filter((d) => isDone(d, "required-wake-up-early")).length
    };
    return { rows, overall, totals };
  }
  function renderProgress() {
    const box = $("progress-list"); if (!box) return;
    const P = habitProgress(); box.replaceChildren();
    P.rows.forEach((r) => {
      const li = make("li", "prog-row");
      const top = make("div", "prog-top");
      top.append(make("span", "prog-name", r.name));
      const right = make("span", "prog-num", r.now === null ? "–" : `${r.now}%`);
      if (r.now !== null && r.before !== null && r.now !== r.before) {
        const diff = r.now - r.before;
        right.append(make("small", diff > 0 ? "up" : "down", ` ${diff > 0 ? "▲" : "▼"} ${Math.abs(diff)}`));
      }
      top.append(right);
      const bar = make("div", "timer-bar"), fill = make("i"); fill.style.width = `${r.now || 0}%`; bar.append(fill);
      li.append(top, bar); box.append(li);
    });
    $("progress-overall").textContent = P.overall === null ? "Check in today to start tracking." : `${P.overall}% of your non-negotiables done in the last 30 days.`;
    const tot = $("progress-totals"); tot.replaceChildren();
    const fmtMin = (m) => (m >= 120 ? `${Math.round(m / 6) / 10} hr` : `${m} min`);
    [[fmtMin(P.totals.read), "reading & listening"], [fmtMin(P.totals.meditate), "meditating"], [fmtMin(P.totals.stretch), "stretching"],
     [fmtMin(P.totals.active), "active"], [String(P.totals.early), "early mornings"]].forEach(([v, l]) => {
      const st = make("div", "stat"); st.append(make("b", "", v), make("span", "", l)); tot.append(st);
    });
  }

  const daysIn = () => Math.round((parseKey(today()) - parseKey(state.startDate)) / 864e5) + 1;
  function dueCheckin() {
    const n = daysIn();
    const open = CHECKINS.filter((c) => c.day <= n && !(c.day === 0 && n >= 30));
    const last = open[open.length - 1];
    if (!last || state.checkins[last.day]) return null;
    if (CHECKINS.some((c) => c.day > last.day && state.checkins[c.day])) return null;
    return last;
  }

  function openCheckin(c) {
    const getters = [], body = [make("p", "", c.intro)];
    c.qs.forEach((q) => {
      const box = make("div", "goal-row");
      if (q.type === "consent") {
        const lab = make("label", "consent"), cb = make("input"); cb.type = "checkbox";
        lab.append(cb, make("span", "", q.q)); box.append(lab);
        getters.push(() => ({ q, a: cb.checked })); body.push(box); return;
      }
      box.append(make("h3", "q-title", q.q));
      if (q.type === "ratings") {
        if (q.hint) box.append(make("p", "small-note", q.hint));
        const vals = {};
        LIFE_AREAS.forEach((area) => {
          const r = make("div", "rate-row"); r.append(make("span", "rate-name", area));
          const g = chipGroup([1, 2, 3, 4, 5], (v) => (vals[area] = v), "rate-btns");
          g.row.setAttribute("role", "group"); g.row.setAttribute("aria-label", area);
          r.append(g.row); box.append(r);
        });
        getters.push(() => ({ q, a: { ...vals } }));
      } else if (q.type === "text") {
        const t = make("textarea", "field"); t.rows = 3; t.maxLength = 2000; t.setAttribute("aria-label", q.q);
        box.append(t); getters.push(() => ({ q, a: t.value.trim().slice(0, 2000) }));
      } else {
        const g = chipGroup(q.type === "nps" ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] : q.options, null, q.type === "nps" ? "seg nps" : "seg");
        if (q.type === "nps") box.append(g.row, make("p", "small-note", "0 = not at all, 10 = definitely"));
        else box.append(g.row);
        getters.push(() => ({ q, a: g.get() }));
      }
      body.push(box);
    });
    body.push(make("p", "small-note", currentUser
      ? "Your answers go to the Non Negotiables team to help make the app better."
      : "Saved on this phone. Sign in on the Ranks tab and they'll be sent to the Non Negotiables team to help make the app better."));
    openModal({
      title: c.name, body,
      actions: [{ label: "Send my answers", cls: "btn", run: () => {
        const res = getters.map((g) => g());
        const P = habitProgress();
        const rec = { day: c.day, at: today(), ratings: {}, answers: [], sent: false,
          habit_stats: { overall: P.overall, last30: Object.fromEntries(P.rows.map((r) => [r.name, r.now])), totals: P.totals } };
        for (const { q, a } of res) {
          if (q.type === "ratings") rec.ratings = a;
          else if (q.key) rec[q.key] = a;
          if (q.type !== "ratings" && a !== null && a !== "") rec.answers.push({ q: q.q, a });
        }
        state.checkins[c.day] = rec; state.checkinSnooze = null; save(); refresh();
        void sendCheckins();
    void sendInterest();
        showProgress(c);
      } }, { label: "Later", cls: "btn ghost", run: () => { state.checkinSnooze = today(); save(); refresh(); } }]
    });
  }

  function showProgress(c) {
    const now = state.checkins[c.day]?.ratings || {};
    const first = CHECKINS.map((x) => state.checkins[x.day]).find((r) => r && r.day < c.day && Object.keys(r.ratings || {}).length);
    if (!first || !Object.keys(now).length) {
      say(c.day ? "Thanks, warrior. Your words make this app better." : "Starting point saved. Now let's go change your life!");
      viking?.cheer?.(); return;
    }
    const list = make("ul", "then-now");
    LIFE_AREAS.forEach((area) => {
      const a = first.ratings[area], b = now[area]; if (!a || !b) return;
      const li = make("li", b > a ? "up" : b < a ? "down" : "");
      li.append(make("span", "", area), make("b", "", `${a} → ${b}`));
      list.append(li);
    });
    const gained = LIFE_AREAS.filter((x) => now[x] > (first.ratings[x] || 9)).length;
    celebrateLater(() => openModal({
      title: "You then vs. you now", viking: true,
      body: [gained ? `${gained} of ${LIFE_AREAS.length} parts of your life went up since ${first.day ? `day ${first.day}` : "day 1"}.` : "Keep going. Change takes time, and you're showing up.", list],
      actions: [{ label: "Keep going", cls: "btn" }],
      onOpen: (v) => gained && setTimeout(() => v?.celebrate(), 250)
    }));
  }

  async function sendCheckins() {
    if (!supabaseClient || !currentUser || sendCheckins.busy) return;
    sendCheckins.busy = true;
    try {
      for (const rec of Object.values(state.checkins)) {
        if (rec.sent) continue;
        const { error } = await supabaseClient.from("nn_feedback").insert({
          milestone: rec.day, ratings: rec.ratings, answers: rec.answers,
          feel: rec.feel ?? null, expectations: rec.expectations ?? null, nps: rec.nps ?? null,
          worth_it: rec.worth_it ?? null, story_ok: Boolean(rec.story_ok), habit_stats: rec.habit_stats || {}
        });
        if (!error || error.code === "23505") { rec.sent = true; save(); }
        else console.warn("Check-in not sent yet:", error.message);
      }
    } finally { sendCheckins.busy = false; }
  }

  const SOLO_TOTAL = ADDONS.filter((a) => !a.bundle).reduce((n, a) => n + a.price, 0);
  function renderAddons() {
    const ul = $("addons"); if (!ul) return; ul.replaceChildren();
    $("levelup-sub").textContent = CAN_BUY ? "Monthly. Cancel anytime from this page." : "Monthly add-ons, coming soon. Tap I'm interested to save your spot.";
    [MEMBERSHIP, ...ADDONS].forEach((a) => {
      const own = owns(a.id);
      if (CAN_BUY || own) {
        const li = make("li", `reward addon${a.bundle ? " bundle" : ""}${own ? " picked" : ""}`);
        const art = make("div", "r-art"); art.innerHTML = svgIcon(QUEST_ICONS[a.icon]);
        const text = make("div");
        if (a.bundle) text.append(make("span", "addon-tag", `Best value · save $${SOLO_TOTAL - a.price}`));
        const h = make("h3", "", a.name); h.append(make("span", "addon-price", ` $${a.price}/mo`));
        text.append(h, make("p", "sub", a.desc));
        if (own) text.append(make("p", "addon-note", "✓ Active on your account"));
        const btns = make("div", "addon-btns");
        if (own) {
          if (CAN_BUY && own.from_stripe) { const m = make("button", "btn ghost small", "Manage"); m.type = "button"; m.addEventListener("click", openBilling); btns.append(m); }
        } else {
          const b = make("button", a.bundle || a.id === "member" ? "btn gold small" : "btn small", `Join · $${a.price}/mo`); b.type = "button";
          b.addEventListener("click", () => startCheckout(a.id));
          btns.append(b);
        }
        if (a.booking && BOOKING_URL && own) {
          const book = make("a", "btn blue small", "Book a time"); book.href = BOOKING_URL; book.target = "_blank"; book.rel = "noopener";
          btns.append(book);
        }
        li.append(art, text, btns); ul.append(li);
        return;
      }
      if (a.id === "member") return;
      const mine = state.interest[a.id]?.removed ? null : state.interest[a.id];
      const li = make("li", `reward addon${a.bundle ? " bundle" : ""}${mine ? " picked" : ""}`);
      const art = make("div", "r-art"); art.innerHTML = svgIcon(QUEST_ICONS[a.icon]);
      const text = make("div");
      if (a.bundle) text.append(make("span", "addon-tag", `Best value · save $${SOLO_TOTAL - a.price}`));
      const h = make("h3", "", a.name); h.append(make("span", "addon-price", ` $${a.price}/mo`));
      text.append(h, make("p", "sub", a.desc));
      if (mine) text.append(make("p", "addon-note", `✓ You're on the list${mine.price ? ` · ${mine.price}` : ""}`));
      const btns = make("div", "addon-btns");
      const b = make("button", mine ? "btn ghost small" : a.bundle ? "btn gold small" : "btn small", mine ? "Change" : "I'm interested"); b.type = "button";
      b.addEventListener("click", () => openInterest(a));
      btns.append(b);
      if (a.booking && BOOKING_URL) {
        const book = make("a", "btn blue small", "Book a time"); book.href = BOOKING_URL; book.target = "_blank"; book.rel = "noopener";
        btns.append(book);
      }
      li.append(art, text, btns); ul.append(li);
    });
  }

  function openInterest(a) {
    const cur = state.interest[a.id]?.removed ? null : state.interest[a.id];
    const price = chipGroup(PRICE_ANSWERS);
    if (cur?.price) price.row.querySelectorAll(".opt").forEach((o) => { if (o.textContent === cur.price) o.click(); });
    const lbl = make("label", "lbl", "Anything you'd want it to include? (optional)"); lbl.htmlFor = "interest-note";
    const note = make("textarea", "field"); note.id = "interest-note"; note.rows = 2; note.maxLength = 500; note.value = cur?.note || "";
    const actions = [{ label: cur ? "Save" : "Count me in", cls: "btn", run: () => {
      state.interest[a.id] = { price: price.get(), note: note.value.trim().slice(0, 500), sent: false }; save(); renderAddons();
      void sendInterest();
      say(a.bundle ? "Noted! We'll tell you when the bundle is ready." : `Noted! We'll tell you when ${a.name.toLowerCase()} ${a.id === "consult-monthly" ? "is" : "are"} ready.`); viking?.cheer?.();
    } }];
    if (cur) actions.push({ label: "Take me off the list", cls: "btn ghost", run: () => {
      state.interest[a.id] = { removed: true, sent: false }; save(); renderAddons(); void sendInterest();
    } });
    actions.push({ label: "Cancel", cls: "btn ghost" });
    openModal({
      title: a.name, art: svgIcon(QUEST_ICONS[a.icon]),
      body: [a.desc, make("h3", "q-title", `Would you pay $${a.price} a month for this?`), price.row, lbl, note,
        make("p", "small-note", currentUser ? "Coming soon. This just saves your spot. You won't be charged."
          : "Coming soon. This just saves your spot. You won't be charged. Sign in on the Ranks tab so we can count you.")],
      actions
    });
  }

  // ---------------------------------------------------------------- payments (Stripe, website only)
  // Prices live on the server. The iPhone/Android apps don't sell here (store rules); people who paid on the web are unlocked there too.
  function owns(id) { return (state.subs?.list || []).find((e) => e.product === id) || null; }
  async function fetchEntitlements() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_entitlements");
    if (error) { console.warn("Couldn't check purchases:", error.message); return; }
    state.subs = { list: (data || []).map((e) => ({ product: e.product, from_stripe: Boolean(e.from_stripe) })), checked: new Date().toISOString() };
    save(); renderAddons();
  }
  async function payRequest(body) {
    const { data, error } = await supabaseClient.functions.invoke("stripe", { body: { ...body, return_url: location.origin + location.pathname } });
    if (!error) return data || {};
    let info = {}; try { info = await error.context?.json?.() || {}; } catch { /* not JSON */ }
    return { error: info.error || "Payments are busy. Try again in a minute.", owned: info.owned };
  }
  async function startCheckout(product, promo) {
    if (!CAN_BUY) return;
    if (!supabaseClient || !currentUser) { showNotice("Sign in first, so your purchase unlocks your account."); go("ranks"); return; }
    if (startCheckout.busy) return; startCheckout.busy = true;
    say("Opening secure checkout...");
    try {
      const r = await payRequest({ action: "checkout", product, promo: promo || undefined });
      if (r.url) { location.href = r.url; return; }
      if (r.owned) { await fetchEntitlements(); await checkTrainAccess(); showNotice("You already have this. Tap Manage to change it."); return; }
      showNotice(r.error);
    } finally { startCheckout.busy = false; }
  }
  // Ask the server to look up this account's subscriptions in Stripe right now (in case Stripe's message is late).
  async function syncFromStripe() {
    if (!supabaseClient || !currentUser) return;
    try { await payRequest({ action: "sync" }); } catch (e) { console.warn("Sync failed:", e?.message || e); }
  }
  async function openBilling() {
    if (!supabaseClient || !currentUser) return;
    const r = await payRequest({ action: "portal" });
    if (r.url) location.href = r.url; else showNotice(r.error);
  }
  // Back from Stripe: ?paid=<product> or ?checkout=cancelled
  const RETURN = new URLSearchParams(location.search);
  if (RETURN.has("paid") || RETURN.has("checkout")) history.replaceState(null, "", location.pathname + location.hash);
  async function afterCheckout() {
    if (afterCheckout.done) return; afterCheckout.done = true;
    const paid = RETURN.get("paid");
    if (RETURN.get("checkout") === "cancelled") { showNotice("Checkout cancelled. You weren't charged."); return; }
    if (!paid) return;
    const name = paid === "member" ? MEMBERSHIP.name : ADDONS.find((a) => a.id === paid)?.name || "Your purchase";
    openModal({ title: "Payment received!", viking: true, body: [`Unlocking ${name.toLowerCase()} on your account. Skål!`, "It usually takes a few seconds. You'll get a receipt by email."], onOpen: (v) => v?.cheer?.() });
    for (let i = 0; i < 8 && !owns(paid); i++) {
      if (i === 1 || i === 4) await syncFromStripe();
      await fetchEntitlements(); if (!owns(paid)) await new Promise((r) => setTimeout(r, 2500));
    }
    await checkTrainAccess(); await checkNutritionAccess(); await fetchNutritionPlan(); await checkAccess();
    if (!owns(paid)) showNotice("Still unlocking. Wait a minute, then tap Check again. Your card is safe with Stripe.");
  }

  async function sendInterest() {
    if (!supabaseClient || !currentUser || sendInterest.busy) return;
    sendInterest.busy = true;
    try {
      for (const [id, v] of Object.entries(state.interest)) {
        if (v.sent) continue;
        const r = v.removed
          ? await supabaseClient.from("nn_interest").delete().eq("addon", id)
          : await supabaseClient.from("nn_interest").upsert({ user_id: currentUser.id, addon: id, price: v.price ?? null, note: v.note || null, updated_at: new Date().toISOString() }, { onConflict: "user_id,addon" });
        if (r.error) { console.warn("Interest not sent yet:", r.error.message); continue; }
        if (v.removed) delete state.interest[id]; else v.sent = true;
        save();
      }
    } finally { sendInterest.busy = false; }
  }

  function toggleHabit(id, el) {
    const t = today(), wasPerfect = isPerfect(t), before = G;
    const list = (state.log[t] ||= []);
    const on = !list.includes(id);
    if (on && LN && !state.askedNotify) { state.askedNotify = true; setTimeout(() => void askNativePermission(), 1200); }
    if (on) list.push(id); else state.log[t] = list.filter((x) => x !== id);
    if (GOALS[id]?.kind === "timer" || GOALS[id]?.kind === "wake") {
      const a = (state.amounts[t] ||= {});
      if (on) a[id] = goalOf(id).value; else delete a[id];
    }
    const habit = state.habits.find((h) => h.id === id);
    if (habit) { habit.streak = habitStreak(id); habit.lastCompletedDate = isDone(t, id) ? t : (habit.lastCompletedDate === t ? null : habit.lastCompletedDate); }
    save();
    refresh();
    queueSync();

    if (!on) { sfx.uncheck(); return; }
    sfx.check();
    const target = document.querySelector(`.quest[data-id="${id}"]`) || el;
    if (target) { target.classList.add("pop"); floatText(target, `+${PTS_HABIT}`); }

    const nowPerfect = isPerfect(t);
    if (nowPerfect && !wasPerfect) {
      const gained = G.todayPoints;
      sfx.perfect();
      say(`Oath kept! ${plural(G.streak, "day")} strong. Skål!`);
      viking?.celebrate();
      celebrateLater(() => openModal({
        title: G.streak > 1 ? `${G.streak}-day streak!` : "Day complete!",
        viking: true,
        body: [`All 8 non-negotiables done. +${gained} points today.`, G.streak > 1 ? "Come back tomorrow to keep the fire burning." : "Do it again tomorrow to start your streak."],
        actions: [{ label: "Keep going", cls: "btn" }],
        onOpen: (v) => setTimeout(() => v?.celebrate(), 250)
      }));
    } else if (REQUIRED_IDS.includes(id)) {
      const left = REQUIRED_IDS.filter((x) => !isDone(t, x)).length;
      say(left === 1 ? "One more! Finish strong." : `Nice! ${left} to go.`);
      viking?.cheer();
    } else {
      say("Bonus points! Your Viking approves.");
      viking?.cheer();
    }

    // new badges
    for (const b of G.earned) {
      if (before.best < b.days && !state.seenBadges.includes(b.days)) {
        state.seenBadges.push(b.days); save();
        const i = BADGES.indexOf(b);
        celebrateLater(() => { sfx.badge(); openModal({ title: "New badge!", art: badgeSVG(b, i), body: [make("h3", "", b.name), `You reached a ${b.days}-day streak. +${PTS_BADGE} bonus points.`], actions: [{ label: "See my badges", cls: "btn gold", run: () => go("rewards") }, { label: "Continue", cls: "btn ghost" }] }); });
      }
    }
    for (const r of REWARDS) {
      if (before.best < r.days && G.best >= r.days) {
        celebrateLater(() => openModal({ title: "You earned a reward!", art: svgIcon(REWARD_ART[r.art]), body: [make("h3", "", r.name), `${r.desc} Redeem it with ${r.cost.toLocaleString()} points.`], actions: [{ label: "Redeem it", cls: "btn gold", run: () => claimReward(r) }, { label: "Later", cls: "btn ghost" }] }));
      }
    }
    const newShout = shoutoutsUpTo(G.best).filter((d) => d > before.best).pop();
    if (newShout) {
      celebrateLater(() => { sfx.badge(); openModal({ title: "Shout-out! 📣", art: svgIcon(REWARD_ART.megaphone), viking: false,
        body: [make("h3", "", `${newShout}-day streak!`), "Legend. You're on the Viking shout-outs wall on the Ranks tab, and we'll give you a shout-out on our socials."],
        actions: [{ label: "See the wall", cls: "btn gold", run: () => go("ranks") }, { label: "Continue", cls: "btn ghost" }] }); });
      queueSync(1500);
    }
  }

  function toggleFreezeToday() {
    const t = today();
    if (isFrozen(t)) {
      state.freezes.planned = state.freezes.planned.filter((d) => d !== t);
      state.freezes.auto = state.freezes.auto.filter((d) => d !== t);
      save(); refresh(); say("Today is unfrozen. Let's go!"); return;
    }
    if (freezesLeft() < 1) { openModal({ title: "No freezes left", body: "You've used all 30 freeze days this year." }); return; }
    openModal({
      title: "Take a sick day?",
      art: svgIcon('<circle cx="16" cy="16" r="13" fill="#eaf7ff" stroke="#5cc8ff" stroke-width="2"/><use href="#i-snow" x="6" y="6" width="20" height="20"/>'),
      body: [`This uses 1 of your ${freezesLeft()} freeze days. Your ${plural(G.streak, "day")} streak stays safe.`, "Rest up. The Viking will hold the line."],
      actions: [{ label: "Freeze today", cls: "btn ice", run: () => { state.freezes.planned.push(t); save(); refresh(); say("Rest up, warrior. Your streak is frozen and safe."); viking?.wave(); } }, { label: "Cancel", cls: "btn ghost" }]
    });
  }

  function planFreeze(e) {
    e.preventDefault();
    const a = $("freeze-start").value, b = $("freeze-end").value, t = today();
    if (!a || !b) return;
    if (b < a) { showNotice("The last day must be on or after the first day."); return; }
    if (a < t) { showNotice("Planned freezes must start today or later."); return; }
    const days = [];
    for (let d = a; d <= b && days.length < 400; d = addDays(d, 1)) if (!isFrozen(d) && !isRest(d)) days.push(d);
    if (!days.length) { showNotice("Those days are already optional or frozen, so no freeze is needed."); return; }
    const byYear = {};
    days.forEach((d) => (byYear[yearOf(d)] = (byYear[yearOf(d)] || 0) + 1));
    const over = Object.entries(byYear).find(([y, n]) => n > freezesLeft(Number(y)));
    if (over) { showNotice(`That's ${plural(over[1], "day")} in ${over[0]}, but only ${freezesLeft(Number(over[0]))} freeze days are left that year.`); return; }
    state.freezes.planned.push(...days);
    save(); refresh();
    $("freeze-form").reset();
    say(`Enjoy your time off! ${plural(days.length, "day")} frozen.`);
    viking?.wave();
  }

  // ---------------------------------------------------------------- reminders & notifications
  // Nudges: noon and 5 PM if you're behind pace, then your reminder time, 9:30 PM and 11 PM while anything is left,
  // and a note the next morning if a day was missed.
  const PACE = [{ key: "noon", h: 12, m: 0, off: 4, expect: 3 }, { key: "afternoon", h: 17, m: 0, off: 5, expect: 5 }];
  function timeLeftAt(dt) {
    const mins = 24 * 60 - (dt.getHours() * 60 + dt.getMinutes());
    return mins >= 120 ? `${Math.round(mins / 60)} hours` : `${mins} minutes`;
  }
  function nudgesFor(d, left) {
    const [Y, M, D] = d.split("-").map(Number), total = REQUIRED_IDS.length, done = total - left, out = [];
    const [rh, rm] = (state.settings.reminderTime || "19:00").split(":").map(Number);
    const at = (h, m) => new Date(Y, M - 1, D, h, m);
    const streakLine = d === today() && G.streak > 0 ? ` Your ${G.streak}-day streak is on the line!` : " Your Viking is waiting.";
    for (const p of PACE) {
      if (done >= p.expect) continue;
      const t = at(p.h, p.m);
      out.push({ key: p.key, off: p.off, at: t, title: "You're falling behind",
        body: `${done} of ${total} done, ${timeLeftAt(t)} left today. Knock out ${p.expect - done} more to get back on pace.` });
    }
    const rt = at(rh, rm);
    out.push({ key: "reminder", off: 1, at: rt, title: "Non Negotiables", body: `${plural(left, "non-negotiable")} left, ${timeLeftAt(rt)} to go.${streakLine}` });
    const last = at(21, 30);
    if (last > rt) out.push({ key: "last", off: 2, at: last, title: "Last call, Viking!", body: `${plural(left, "non-negotiable")} left and ${timeLeftAt(last)} to go. Finish strong.` });
    const fin = at(23, 0);
    if (fin > rt) out.push({ key: "final", off: 6, at: fin, title: "1 hour left!", body: `${plural(left, "non-negotiable")} still open. Finish now, or take a sick day to protect your streak.` });
    return out.sort((a, b) => a.at - b.at);
  }
  function missedText(isToday) {
    if (isToday && G.streak > 0) {
      return state.settings.autoFreeze && freezesLeft() > 0
        ? `Yesterday slipped, but a freeze day kept your ${G.streak}-day streak safe. Make today count!`
        : `Yesterday slipped and your ${G.streak}-day streak reset. Start a new one today, Viking.`;
    }
    return "Yesterday slipped. Check in today and get back on track.";
  }
  function behindNow() {
    const t = today(), left = REQUIRED_IDS.filter((id) => !isDone(t, id)).length, now = new Date();
    const passed = nudgesFor(t, left).filter((n) => n.at <= now && (n.key === "noon" || n.key === "afternoon"));
    return passed.length ? { done: REQUIRED_IDS.length - left } : null;
  }

  function reminderDue() {
    const [h, m] = (state.settings.reminderTime || "19:00").split(":").map(Number);
    const now = new Date();
    return state.settings.reminders && (now.getHours() > h || (now.getHours() === h && now.getMinutes() >= m));
  }
  function renderReminder() {
    const t = today(), left = REQUIRED_IDS.filter((id) => !isDone(t, id)).length;
    const late = reminderDue(), behind = state.settings.reminders ? behindNow() : null;
    const show = left > 0 && !isExcused(t) && (late || Boolean(behind));
    $("reminder-banner").hidden = !show;
    if (!show) return;
    const rest = timeLeftAt(new Date());
    $("reminder-text").textContent = !late && behind
      ? `You're behind pace: ${behind.done} of ${REQUIRED_IDS.length} done, ${rest} left today.`
      : G.streak > 0 ? `${plural(left, "non-negotiable")} left, ${rest} to go. Your ${G.streak}-day streak is on the line!` : `${plural(left, "non-negotiable")} left, ${rest} to go.`;
  }
  let worriedShown = false;
  async function checkReminder() {
    renderTimeLeft(); renderReminder();
    const t = today(), left = REQUIRED_IDS.filter((id) => !isDone(t, id)).length;
    if (!$("reminder-banner").hidden && !worriedShown && viking) { worriedShown = true; viking.worried(); say("Hurry! The day's slipping away and your oath isn't done."); }
    if (!left || isExcused(t) || !state.settings.reminders || LN || pushOn) return;
    const now = new Date(), due = nudgesFor(t, left).filter((n) => n.at <= now).pop();
    if (!due) return;
    const key = `${t}|${due.key}`;
    if (state.notified[key]) return;
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    state.notified = { ...Object.fromEntries(Object.entries(state.notified).filter(([k]) => k.startsWith(t))), [key]: true }; save();
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) await reg.showNotification(due.title, { body: due.body, icon: "icons/icon-192.png", badge: "icons/icon-192.png", tag: "daily-reminder" });
      else new Notification(due.title, { body: due.body, icon: "icons/icon-192.png" });
    } catch (e) { console.warn("Notification failed", e); }
  }
  // Phone app (iPhone/Android): real reminders that arrive even when the app is closed.
  const LN = window.Capacitor?.isNativePlatform?.() ? window.capacitorLocalNotifications?.LocalNotifications : null;
  let nativePerm = "prompt";
  async function nativePermission() {
    try { nativePerm = (await LN.checkPermissions()).display; } catch (e) { console.warn(e); }
    return nativePerm;
  }
  async function askNativePermission() {
    try { nativePerm = (await LN.requestPermissions()).display; } catch (e) { console.warn(e); }
    if (nativePerm === "granted") { state.settings.reminders = true; save(); }
    scheduleNative();
    return nativePerm;
  }
  function scheduleNative() {
    if (!LN) return;
    clearTimeout(scheduleNative.t);
    scheduleNative.t = setTimeout(() => void scheduleNativeNow(), 400);
  }
  async function scheduleNativeNow() {
    try {
      if ((await nativePermission()) !== "granted") return;
      const pending = await LN.getPending();
      if (pending.notifications.length) await LN.cancel({ notifications: pending.notifications.map((n) => ({ id: n.id })) });
      if (!state.settings.reminders) return;
      const t = today(), now = new Date(), list = [];
      for (let i = 0; i < 7; i++) {
        const d = addDays(t, i);
        const [Y, M, D] = d.split("-").map(Number);
        const id = (Y * 10000 + M * 100 + D) * 10;
        if (isPerfect(d) || isFrozen(d)) continue;
        if (isRest(d)) {
          // Optional day: just the morning quote, no nudges.
          const am = new Date(Y, M - 1, D, 8, 0);
          if (am > now) list.push({ id: id + 3, title: "Bonus day", body: `${quoteFor(d)} Today is optional. Finish all 8 to grow your streak anyway.`, schedule: { at: am, allowWhileIdle: true } });
          continue;
        }
        const left = i === 0 ? REQUIRED_IDS.filter((x) => !isDone(t, x)).length : REQUIRED_IDS.length;
        const morning = new Date(Y, M - 1, D, 8, 0);
        const remind = state.reflections[addDays(d, -1)]?.note;
        if (morning > now) list.push({ id: id + 3, title: remind ? "Your note from yesterday" : "Today's Viking wisdom", body: remind || quoteFor(d), schedule: { at: morning, allowWhileIdle: true } });
        for (const n of nudgesFor(d, left)) if (n.at > now) list.push({ id: id + n.off, title: n.title, body: n.body, schedule: { at: n.at, allowWhileIdle: true } });
        const next = new Date(Y, M - 1, D + 1, 7, 30);
        if (next > now) list.push({ id: id + 7, title: "You missed a day", body: missedText(i === 0), schedule: { at: next, allowWhileIdle: true } });
      }
      if (list.length) await LN.schedule({ notifications: list });
    } catch (e) { console.warn("Phone reminders failed", e); }
  }

  // Website / home-screen app: the server sends the nudges (web push), so they arrive even when the app is closed.
  // On iPhone this works once the app is added to the home screen (iOS 16.4 or later).
  const PUSH_OK = !window.Capacitor?.isNativePlatform?.() && window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  let pushOn = false, pushSent = "";
  const fromB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
  async function pushSubscription(create) {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return null;
    let sub = await reg.pushManager.getSubscription();
    if (!sub && create) {
      const { data, error } = await supabaseClient.functions.invoke("push-reminders", { body: { action: "key" } });
      if (error) { let why = error.message; try { const r = error.context; why = `${r.status}: ${(await r.json()).error || why}`; } catch { /* keep the general message */ } throw new Error(why); }
      if (!data?.publicKey) throw new Error("No push key");
      sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: fromB64u(data.publicKey) });
    }
    return sub;
  }
  // Days with no nudges: frozen, rest, sick and finished days.
  function pushSkipDays() {
    const t = today(), out = [];
    for (let i = 0; i < 30; i++) { const d = addDays(t, i); if (isExcused(d) || isPerfect(d)) out.push(d); }
    return out;
  }
  async function syncPush(create = false) {
    if (!PUSH_OK || !supabaseClient || !currentUser || Notification.permission !== "granted") { pushOn = false; return false; }
    try {
      const sub = await pushSubscription(create || state.settings.reminders);
      if (!sub) { pushOn = false; return false; }
      const j = sub.toJSON();
      const args = { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "",
        p_remind_at: state.settings.reminderTime || "19:00", p_enabled: !!state.settings.reminders, p_skip_days: pushSkipDays() };
      const key = JSON.stringify(args);
      if (key !== pushSent) { const { error } = await supabaseClient.rpc("push_subscribe", args); if (error) throw error; pushSent = key; }
      pushOn = !!state.settings.reminders;
      return true;
    } catch (e) { console.warn("Push reminders not set up:", e?.message || e); syncPush.err = e?.message || String(e); pushOn = false; return false; }
  }
  function schedulePush() {
    if (!PUSH_OK || !currentUser) return;
    clearTimeout(schedulePush.t);
    schedulePush.t = setTimeout(() => void syncPush(), 1500);
  }
  async function pushSignOut() {
    try { const sub = PUSH_OK && await pushSubscription(false); if (sub) await supabaseClient.rpc("push_unsubscribe", { p_endpoint: sub.endpoint }); } catch (e) { console.warn(e); }
    pushOn = false; pushSent = "";
  }

  function renderNotifyStatus() {
    const s = $("notify-status"), btn = $("enable-notifications");
    if (LN) {
      if (nativePerm === "granted") { s.textContent = "Phone reminders are on."; btn.hidden = true; }
      else if (nativePerm === "denied") { s.textContent = "Reminders are off. Turn them on in your phone's Settings, under Non Negotiables, Notifications."; btn.hidden = true; }
      else { s.textContent = "A nudge if your non-negotiables aren't done."; btn.hidden = false; }
      return;
    }
    if (!("Notification" in window)) { s.textContent = "This browser can't show notifications. Add the app to your home screen first."; btn.hidden = true; return; }
    if (Notification.permission === "granted" && pushOn) { s.textContent = "Reminders are on, even when the app is closed."; btn.hidden = true; }
    else if (Notification.permission === "granted") { s.textContent = "Notifications are on for this device."; btn.hidden = !PUSH_OK || !currentUser; }
    else if (Notification.permission === "denied") { s.textContent = "Notifications are blocked. Turn them on in your browser settings."; btn.hidden = true; }
    else { s.textContent = "A nudge if your non-negotiables aren't done."; btn.hidden = false; }
  }

  // ---------------------------------------------------------------- supabase: account, leaderboard, rewards, chat
  let currentUser = null, currentDisplayName = "", hasJoined = false, pointsColumn = true, boardHidden = false;
  let claudeConversation = [], claudeSending = false;

  function showNotice(message) { document.body.classList.toggle("has-open-panel", [...document.querySelectorAll(".modal")].some((m) => !m.hidden)); if (!$("gate").hidden) gateMsg(message); const n = $("notice"); n.textContent = message; n.hidden = false; clearTimeout(showNotice.t); showNotice.t = setTimeout(() => (n.hidden = true), 7000); }
  const setStatus = (m) => { $("leaderboard-status").textContent = m; };

  function updateAuthUI() {
    const signedIn = Boolean(currentUser);
    $("leaderboard-auth-form").hidden = signedIn;
    $("leaderboard-account").hidden = !signedIn;
    $("leaderboard-account-label").textContent = currentDisplayName ? `Signed in as ${currentDisplayName}` : "Signed in";
    $("leaderboard-join").hidden = !signedIn || !boardHidden;
    $("leaderboard-leave").hidden = !signedIn || boardHidden;
    $("leaderboard-rename").hidden = !signedIn;
    refreshChatStatus();
  }

  const AV_COLORS = ["#ff7a1a", "#2f80ed", "#3fc35b", "#a46bff", "#ff4b4b", "#1fa8a0"];
  let boardMode = "month", boardKind = "streak", stepsMode = "today";
  const boardChallenge = () => (CHALLENGES_ON ? state.challenge?.id || openChallenge()?.id || null : null);
  async function loadLeaderboard() {
    const modes = $("board-mode"), cid = boardChallenge();
    if (modes) {
      const ch = modes.querySelector('[data-mode="challenge"]'); if (ch) ch.hidden = !cid;
      if (!cid && boardMode === "challenge") boardMode = "month";
      modes.querySelectorAll(".opt").forEach((o) => o.classList.toggle("on", o.dataset.mode === boardMode));
    }
    if (boardMode === "challenge" && cid) {
      $("board-note").textContent = `${challengeInfo(cid).name}: days with all 8 non-negotiables kept. Join on the Today tab.`;
      const r = await supabaseClient.rpc("challenge_board", { p_challenge: cid });
      if (r.error) { drawLeaderboard([], "days"); $("leaderboard-list").firstElementChild.textContent = "The challenge leaderboard isn't switched on yet."; return; }
      return drawLeaderboard((r.data || []).map((x) => ({ ...x, score: x.kept, streak_days: null })), "days", "No one has joined the challenge yet. Be the first!");
    }
    // Step leaders (supabase-steps.sql), side by side with the streak/points board.
    const stepsRes = await supabaseClient.rpc("get_steps_board", { p_day: today() });
    const stepRows = stepsRes.error ? null : stepsRes.data || [];
    document.querySelectorAll("#board-kind .opt").forEach((o) => o.classList.toggle("on", o.dataset.kind === boardKind));
    document.querySelectorAll("#steps-mode .opt").forEach((o) => o.classList.toggle("on", o.dataset.smode === stepsMode));
    if (modes) modes.hidden = boardKind === "steps";
    $("steps-mode").hidden = boardKind !== "steps";
    if (boardKind === "steps") {
      if (!stepRows) { $("board-note").textContent = ""; drawLeaderboard([], "steps", "The step leaderboard isn't switched on yet."); return; }
      const key = stepsMode === "month" ? "month_steps" : "today_steps";
      $("board-note").textContent = stepsMode === "month" ? "Every member, ranked by total steps this month." : "Every member, ranked by steps today. Add yours on the Today tab.";
      return drawLeaderboard([...stepRows].sort((a, b) => b[key] - a[key] || a.display_name.localeCompare(b.display_name))
        .map((r) => ({ ...r, score: r[key], sub: stepsMode === "month" ? `today ${r.today_steps.toLocaleString()}` : "" })), "steps", "No steps yet. Add yours on the Today tab!");
    }
    // Ongoing board: every member, all-time points and longest streak (supabase-ranks-alltime.sql).
    const all = await supabaseClient.rpc("get_alltime_board");
    if (!all.error) {
      const rows = [...(all.data || [])].sort((a, b) => (b.month_points || 0) - (a.month_points || 0) || b.points - a.points || a.display_name.localeCompare(b.display_name));
      renderLeaders(rows, stepRows);
      if (boardMode === "streak") {
        $("board-note").textContent = "Every member, ranked by their longest streak ever.";
        return drawLeaderboard([...rows].sort((a, b) => b.best - a.best || b.points - a.points).map((r) => ({ ...r, score: r.best, sub: `${r.points.toLocaleString()} pts` })), "days");
      }
      if (boardMode === "points") {
        $("board-note").textContent = "Every member, ranked by points since they joined.";
        return drawLeaderboard([...rows].sort((a, b) => b.points - a.points || b.best - a.best).map((r) => ({ ...r, score: r.points, sub: `🔥 best ${r.best}` })), "pts");
      }
      $("board-note").textContent = "Every member, ranked by points this month. Everyone starts at zero on the 1st.";
      return drawLeaderboard(rows.map((r) => ({ ...r, score: r.month_points || 0, sub: `🔥 ${r.streak_days}` })), "pts");
    }
    if ($("board-note")) $("board-note").textContent = "Ranked by verified points this season. Check-ins count while you're signed in.";
    const season = yearOf(today());
    const v = await supabaseClient.rpc("get_leaderboard", { p_season: season });
    if (!v.error) return drawLeaderboard((v.data || []).map((r) => ({ ...r, score: r.points })), "pts");
    let res = await supabaseClient.from("streak_leaderboard").select(pointsColumn ? "user_id, display_name, streak_days, points, season" : "user_id, display_name, streak_days");
    if (res.error && pointsColumn) { pointsColumn = false; res = await supabaseClient.from("streak_leaderboard").select("user_id, display_name, streak_days"); }
    if (res.error) throw res.error;
    const rows = res.data.map((r) => ({ ...r, score: pointsColumn ? (r.season === season ? r.points || 0 : 0) : r.streak_days }))
      .sort((a, b) => b.score - a.score || a.display_name.localeCompare(b.display_name));
    drawLeaderboard(rows, pointsColumn ? "pts" : "days");
  }
  // The banner at the top of Ranks: who leads in points and in longest streak.
  function renderLeaders(rows, stepRows) {
    const box = $("leader-cards"); if (!box) return;
    box.replaceChildren();
    const card = (icon, label, name, val) => { const c = make("div", "leader-card"); c.append(make("span", "lc-icon", icon), make("small", "", label), make("b", "", name), make("span", "", val)); return c; };
    // This month's leader (banner).
    const lead = rows[0];
    if (!lead || !lead.month_points) { $("leader-title").textContent = "The throne is empty"; box.append(make("p", "", "No points yet this month. Keep your non-negotiables today to take the lead!")); }
    else {
      $("leader-title").textContent = `👑 ${lead.display_name} is leading`;
      box.append(card("👑", "Leading this month", lead.display_name, `${lead.month_points.toLocaleString()} pts`));
      const me = currentUser && rows.findIndex((r) => r.user_id === currentUser.id);
      if (me > 0) box.append(card("⚔️", "You", `#${me + 1}`, `${(rows[me].month_points || 0).toLocaleString()} pts · ${(lead.month_points - (rows[me].month_points || 0)).toLocaleString()} behind`));
    }
    // All-time records.
    const rec = $("record-cards"); if (!rec) return;
    rec.replaceChildren();
    const byPts = [...rows].sort((a, b) => b.points - a.points)[0], byStreak = [...rows].sort((a, b) => b.best - a.best || b.points - a.points)[0];
    $("records-panel").hidden = !(byPts && byPts.points);
    if (byPts && byPts.points) rec.append(card("🏆", "Most points ever", byPts.display_name, `${byPts.points.toLocaleString()} pts`));
    if (byStreak && byStreak.best) rec.append(card("🔥", "Longest streak ever", byStreak.display_name, plural(byStreak.best, "day")));
    const onNow = [...rows].sort((a, b) => b.streak_days - a.streak_days)[0];
    if (onNow && onNow.streak_days) rec.append(card("⚡", "Longest streak going now", onNow.display_name, plural(onNow.streak_days, "day")));
    const bestSteps = (stepRows || []).filter((r) => r.best_steps).sort((a, b) => b.best_steps - a.best_steps)[0];
    if (bestSteps) { rec.append(card("👟", "Most steps in a day", bestSteps.display_name, `${bestSteps.best_steps.toLocaleString()} steps`)); $("records-panel").hidden = false; }
  }
  function drawLeaderboard(rows, unit, empty = "No one has joined yet. Be the first!") {
    const list = $("leaderboard-list"); list.replaceChildren();
    const pod = $("podium"); pod.replaceChildren(); pod.hidden = rows.length < 2;
    if (!rows.length) { list.append(make("li", "", empty)); return; }
    if (rows.length >= 2) {
      [[1, "p2"], [0, "p1"], [2, "p3"]].forEach(([i, cls]) => {
        const r = rows[i]; const p = make("div", `p ${cls}`);
        if (r) {
          const av = make("div", "av", (r.display_name || "?").trim().charAt(0).toUpperCase()); av.style.background = AV_COLORS[i % AV_COLORS.length];
          p.append(av, make("div", "name", r.display_name), make("div", "pts", `${r.score.toLocaleString()} ${unit === "days" && r.score === 1 ? "day" : unit}`));
        }
        p.append(make("div", "block", r ? String(i + 1) : ""));
        pod.append(p);
      });
    }
    rows.forEach((r, i) => {
      const li = make("li", r.user_id === currentUser?.id ? "me" : "");
      li.append(make("span", "n", String(i + 1)), make("span", "who", r.display_name), make("span", "v", `${r.score.toLocaleString()} ${unit === "days" && r.score === 1 ? "day" : unit}`), make("span", "sub", r.sub != null ? r.sub : r.streak_days == null ? "" : `🔥${r.streak_days}`));
      list.append(li);
    });
  }

  async function refreshSignedInUser(user) {
    if (currentUser && currentUser.id !== user.id) clearChat("A different account signed in. Start a new conversation.");
    const { data, error } = await supabaseClient.from("streak_leaderboard").select("display_name").eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    currentUser = user; hasJoined = Boolean(data);
    currentDisplayName = data?.display_name || user.user_metadata?.display_name?.trim() || "";
    updateAuthUI();
    ACCESS.authReady = true; ACCESS.view = null; BACKUP.ready = true;
    void syncBackup(); void checkAccess(); void pushChallengeJoin(); void syncPush(); setTimeout(() => void loadCoachHabits(), 2500);
    setTimeout(async () => { if (LN) await nativePermission(); promptNotifications(); }, 1500);
    void checkTrainAccess(); void checkNutritionAccess(); void fetchNutritionPlan(); void fetchFoodShare(); void fetchDM(true); void sendTrainWeeks(); void fetchEntitlements().then(afterCheckout);
    const hb = await supabaseClient.rpc("my_board_hidden"); boardHidden = hb.data === true; updateAuthUI();
    setStatus(boardHidden ? "You're hidden from the leaderboard." : "You're on the leaderboard. Check-ins update it automatically.");
    try { await loadLeaderboard(); } catch (e) { console.warn("Leaderboard not loaded:", e?.message || e); }
    queueSync(0);
  }

  function leaderboardRow(name) {
    const row = { user_id: currentUser.id, display_name: name, streak_days: G.streak, updated_at: new Date().toISOString() };
    if (pointsColumn) { row.points = G.seasonPoints; row.season = yearOf(today()); }
    return row;
  }
  async function upsertRow(name) {
    let { error } = await supabaseClient.from("streak_leaderboard").upsert(leaderboardRow(name), { onConflict: "user_id" });
    if (error && pointsColumn && /points|season|column/i.test(error.message || "")) {
      pointsColumn = false;
      ({ error } = await supabaseClient.from("streak_leaderboard").upsert(leaderboardRow(name), { onConflict: "user_id" }));
    }
    if (error) throw error;
  }
  // Verified check-ins: today's non-negotiables and freeze days are saved to the account.
  // The server only accepts check-ins for today, and it counts streaks and points itself.
  let verified = false, myStats = null;
  function queueSync(delay = 800) {
    if (!supabaseClient || !currentUser) return;
    clearTimeout(queueSync.t);
    queueSync.t = setTimeout(() => void syncNow(), delay);
  }
  async function syncNow() {
    if (!supabaseClient || !currentUser || syncNow.busy) return;
    syncNow.busy = true;
    try {
      const t = today(), days = [addDays(t, -1), t];
      const { data, error } = await supabaseClient.from("checkins").select("day, habit_id").in("day", days);
      if (error) throw error;
      const server = new Set(data.map((r) => `${r.day}|${r.habit_id}`));
      const local = new Set(days.flatMap((d) => (state.log[d] || []).filter((id) => REQUIRED_IDS.includes(id)).map((id) => `${d}|${id}`)));
      for (const k of local) {
        if (server.has(k)) continue;
        const [day, habit_id] = k.split("|");
        const r = await supabaseClient.from("checkins").insert({ day, habit_id });
        if (r.error && r.error.code !== "23505") console.warn("Check-in not saved", day, habit_id, r.error.message);
      }
      for (const k of server) {
        if (local.has(k)) continue;
        const [day, habit_id] = k.split("|");
        await supabaseClient.from("checkins").delete().eq("day", day).eq("habit_id", habit_id);
      }
      await syncCoachHabitDays(days);
      const since = addDays(t, -31);
      const fz = await supabaseClient.from("freeze_days").select("day").gte("day", since);
      if (!fz.error) {
        const have = new Set(fz.data.map((r) => r.day));
        const mine = new Set([...state.freezes.planned, ...state.freezes.auto].filter((d) => d >= since));
        for (const d of mine) {
          if (have.has(d)) continue;
          const r = await supabaseClient.from("freeze_days").insert({ day: d, kind: d >= t ? "planned" : "auto" });
          if (r.error) console.warn("Freeze day not saved", d, r.error.message);
        }
        for (const d of have) if (!mine.has(d) && d > addDays(t, 1)) await supabaseClient.from("freeze_days").delete().eq("day", d);
      }
      await syncWeek(t);
      verified = true;
    } catch (e) {
      console.warn("Will sync check-ins later:", e.message || e);
    } finally {
      syncNow.busy = false;
    }
    void sendCheckins();
    await loadMyStats();
    void loadRewardsServer();
    await loadLeaderboard().catch((e) => console.warn(e));
  }
  // Required days go to the server too, so verified streaks follow the same rules.
  async function syncWeek(t) {
    try {
      const wp = await supabaseClient.from("nn_week_plan").select("from_day, days");
      if (!wp.error) {
        const have = new Map(wp.data.map((r) => [r.from_day, [...r.days].sort().join(",")]));
        // The server's first plan starts today (it can't rewrite the past); later ones start tomorrow or after.
        const plans = state.weekPlan.filter((p) => p.from > t);
        if (!have.size) plans.unshift({ from: t, days: requiredDaysOn(t) });
        for (const p of plans) {
          const key = [...p.days].sort().join(",");
          if (have.get(p.from) === key) continue;
          const r = await supabaseClient.from("nn_week_plan").upsert({ from_day: p.from, days: p.days }, { onConflict: "user_id,from_day" });
          if (r.error) console.warn("Week not saved", p.from, r.error.message); else have.set(p.from, key);
        }
        const mine = new Set(state.weekPlan.map((p) => p.from));
        for (const d of have.keys()) if (!mine.has(d) && d > t) await supabaseClient.from("nn_week_plan").delete().eq("from_day", d);
      }
    } catch (e) { console.warn("Week sync later:", e.message || e); }
  }
  async function loadMyStats() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_stats", { p_season: yearOf(today()) });
    if (error || !data?.[0]) return;
    myStats = data[0];
    let msg = `Verified: ${myStats.streak}-day streak · ${myStats.season_points.toLocaleString()} pts this season.`;
    if (G.streak > myStats.streak) msg += " Days checked off before you signed in stay on this device and don't count for prizes.";
    setStatus(msg);
  }
  async function renameOnBoard() {
    const name = (prompt("Your first name or a nickname for the leaderboard:", currentDisplayName.split(" ")[0] || "") || "").trim();
    if (!name) return;
    try { await upsertRow(name); currentDisplayName = name; hasJoined = true; updateAuthUI(); setStatus(`Saved! You show as ${name.split(/\s+/)[0]}.`); await loadLeaderboard(); }
    catch (e) { showNotice(`Couldn't save: ${e.message || "unexpected error"}`); }
  }
  async function joinLeaderboard() {
    const h = await supabaseClient.rpc("set_board_hidden", { p_hidden: false });
    if (!h.error) { boardHidden = false; updateAuthUI(); setStatus("You're back on the leaderboard."); await loadLeaderboard(); return; }
    const input = $("leaderboard-display-name");
    const name = (input.value.trim() || currentDisplayName).trim();
    if (!name) { go("ranks"); showNotice("Enter a display name first."); input.focus(); return; }
    try {
      await upsertRow(name);
      currentDisplayName = name; hasJoined = true; updateAuthUI();
      setStatus("You joined! Only your display name and score are shown."); await loadLeaderboard();
    } catch (e) { showNotice(`Could not join: ${e.message || "unexpected error"}`); }
  }
  async function leaveLeaderboard() {
    if (!confirm("Hide yourself from the leaderboard? Other members won't see your name or points.")) return;
    const h = await supabaseClient.rpc("set_board_hidden", { p_hidden: true });
    if (!h.error) { boardHidden = true; updateAuthUI(); setStatus("You're hidden from the leaderboard."); await loadLeaderboard(); return; }
    try {
      const { error } = await supabaseClient.from("streak_leaderboard").delete().eq("user_id", currentUser.id);
      if (error) throw error;
      hasJoined = false; updateAuthUI(); setStatus("You stopped sharing your score."); await loadLeaderboard();
    } catch (e) { showNotice(`Could not leave: ${e.message || "unexpected error"}`); }
  }
  async function signUp() {
    const name = $("leaderboard-display-name").value.trim(), email = $("leaderboard-email").value.trim(), password = $("leaderboard-password").value;
    if (!email || password.length < 8) return showNotice("Enter a valid email and a password of at least 8 characters.");
    if (!name) return showNotice("Choose a display name first.");
    try {
      const { data, error } = await supabaseClient.auth.signUp({ email, password, options: { data: { display_name: name } } });
      if (error) throw error;
      if (data.session) { await refreshSignedInUser(data.user); setStatus("Account created! Join the leaderboard when you're ready."); }
      else setStatus("Account created. Check your email to confirm it, then sign in here.");
    } catch (e) { showNotice(`Could not create your account: ${e.message || "unexpected error"}`); }
  }
  async function signIn() {
    const email = $("leaderboard-email").value.trim(), password = $("leaderboard-password").value;
    if (!email || !password) return showNotice("Enter your email and password.");
    try {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await refreshSignedInUser(data.user);
    } catch (e) { showNotice(`Could not sign in: ${e.message || "unexpected error"}`); }
  }
  // Delete my account (required by Apple): cancels any subscription and erases the account and all its data.
  function askDeleteAccount() {
    if (!supabaseClient || !currentUser) return showNotice("Sign in first.");
    const lbl = make("label", "lbl", 'Type DELETE to confirm'); lbl.htmlFor = "delete-confirm";
    const inp = make("input", "field"); inp.id = "delete-confirm"; inp.autocomplete = "off"; inp.autocapitalize = "characters";
    openModal({ title: "Delete your account?", body: [
      "This permanently erases your account: habits, streaks, points, rewards, weigh-ins, backups and chat history. It can't be undone.",
      "Any membership is cancelled right away, so you won't be charged again.", lbl, inp],
      actions: [{ label: "Delete forever", cls: "btn danger", run: async () => {
        if (inp.value.trim().toUpperCase() !== "DELETE") { showNotice("Not deleted. Type DELETE exactly to confirm."); return; }
        if (askDeleteAccount.busy) return; askDeleteAccount.busy = true; say("Deleting your account...");
        try {
          const r = await payRequest({ action: "delete_account" });
          if (!r.deleted) { showNotice(r.error || "Couldn't delete the account. Try again in a minute."); return; }
          await supabaseClient.auth.signOut().catch(() => {});
          localStorage.removeItem(STORAGE_KEY);
          openModal({ title: "Account deleted", body: ["Your account and data are gone. Thanks for training with us. Skål! 🛡️"], actions: [{ label: "OK", cls: "btn", run: () => location.reload() }] });
        } finally { askDeleteAccount.busy = false; }
      } }, { label: "Keep my account", cls: "btn ghost" }] });
  }
  async function signOut() {
    try {
      await pushSignOut();
      const { error } = await supabaseClient.auth.signOut();
      if (error) throw error;
      currentUser = null; currentDisplayName = ""; hasJoined = false; clearChat(); updateAuthUI(); if (state.train) { state.train.access = { ok: false, checked: null }; state.train.coach = false; state.train.prog = null; builder.open = false; save(); renderTrain(); } state.subs = { list: [], checked: null }; state.access = null; clearTimeout(BACKUP.t); save(); renderAddons(); renderGate();
      setStatus("You're signed out."); $("leaderboard-list").replaceChildren(make("li", "", "Sign in to see the leaderboard.")); $("podium").hidden = true;
    } catch (e) { showNotice(`Could not sign out: ${e.message || "unexpected error"}`); }
  }
  async function initAccount() {
    if (!supabaseClient) {
      const w = $("leaderboard-config-warning"); w.textContent = "The leaderboard isn't connected right now."; w.hidden = false;
      $("leaderboard-signup").disabled = true; $("leaderboard-signin").disabled = true; refreshChatStatus(); return;
    }
    $("leaderboard-auth-form").addEventListener("submit", (e) => { e.preventDefault(); signIn(); });
    $("leaderboard-signup").addEventListener("click", signUp);
    $("leaderboard-signin").addEventListener("click", signIn);
    $("leaderboard-join").addEventListener("click", joinLeaderboard);
    $("leaderboard-leave").addEventListener("click", leaveLeaderboard);
    $("leaderboard-rename").addEventListener("click", () => void renameOnBoard());
    $("leaderboard-signout").addEventListener("click", signOut);
    $("delete-account").addEventListener("click", askDeleteAccount);
    initGate();
    try {
      const { data, error } = await supabaseClient.auth.getSession();
      if (error) throw error;
      if (data.session) await refreshSignedInUser(data.session.user);
      else { setStatus("Create an account to join the leaderboard and chat with your coach."); refreshChatStatus(); }
    } catch (e) { console.error(e); setStatus("Couldn't reach the leaderboard. You can keep tracking; it will sync later."); }
    finally { ACCESS.authReady = true; renderGate(); }
  }

  // Points left to spend on rewards: the server's number once signed in, otherwise this device's.
  function rewardBalance() {
    if (state.rewardBal && state.rewardBal.uid === currentUser?.id) return state.rewardBal.balance;
    return Math.max(0, G.points - REWARDS.filter((r) => state.claims[r.id]).reduce((n, r) => n + r.cost, 0));
  }
  async function loadRewardsServer() {
    if (!supabaseClient || !currentUser) return;
    const uid = currentUser.id;
    const sh = await supabaseClient.rpc("claim_shoutouts");
    if (sh.error) return; // not set up on the server yet
    const b = await supabaseClient.rpc("my_reward_balance");
    if (!b.error && b.data && currentUser?.id === uid) { state.rewardBal = { uid, ...b.data }; save(); renderRewards(); }
    void loadShoutoutWall();
  }
  async function loadShoutoutWall() {
    const { data, error } = await supabaseClient.rpc("recent_shoutouts");
    const wall = $("shoutout-wall");
    if (error) { $("shoutouts-panel").hidden = true; return; }
    $("shoutouts-panel").hidden = false;
    wall.replaceChildren(...(data.length ? data.map((r) => {
      const li = make("li"); li.innerHTML = useIcon("i-flame");
      li.append(make("b", "", r.display_name), make("span", "", ` hit a ${r.days}-day streak!`), make("small", "sub", fmtDay(String(r.created_at).slice(0, 10), { month: "short", day: "numeric" })));
      return li;
    }) : [make("li", "sub", "No shout-outs yet. Hit a 7-day streak to be first on the wall!")]));
  }
  function claimReward(r) {
    if (state.claims[r.id]) return;
    if (!currentUser) { go("ranks"); return showNotice("Sign in to redeem rewards."); }
    const name = make("input", "field"); name.maxLength = 100; name.autocomplete = "name"; name.placeholder = "Full name";
    const addr = make("textarea", "field"); addr.rows = 3; addr.maxLength = 400; addr.autocomplete = "street-address"; addr.placeholder = "Street, city, state, ZIP";
    const lbl = (t, f) => { const l = make("label", "lbl", t); return [l, f]; };
    openModal({ title: `Redeem: ${r.name}`, art: svgIcon(REWARD_ART[r.art]),
      body: [`This uses ${r.cost.toLocaleString()} of your ${rewardBalance().toLocaleString()} points. Where should we mail it?`, ...lbl("Name", name), ...lbl("Shipping address", addr)],
      actions: [{ label: `Redeem for ${r.cost.toLocaleString()} points`, cls: "btn gold", run: () => submitClaim(r, name.value.trim(), addr.value.trim()) }, { label: "Cancel", cls: "btn ghost" }] });
  }
  async function submitClaim(r, shipName, shipAddress) {
    if (!shipName || shipAddress.length < 10) { showNotice("Add your name and full shipping address."); return claimReward(r); }
    const { error } = await supabaseClient.from("reward_claims").insert({ user_id: currentUser.id, reward: r.id, streak_days: G.best, ship_name: shipName, ship_address: shipAddress });
    if (error && !/duplicate|unique/i.test(error.message || "")) {
      const m = error.message || "";
      return openModal({ title: "Not yet", body: /Verified streak|Not enough points/i.test(m)
        ? [`Rewards are checked against the check-ins saved to your account. ${m}`, "Keep checking in while signed in and you'll get there!"]
        : "Couldn't redeem right now. Your points are safe. Try again in a minute." });
    }
    state.claims[r.id] = today(); save(); await loadRewardsServer(); refresh();
    openModal({ title: "Redeemed! 🎉", art: svgIcon(REWARD_ART[r.art]), body: `Your ${r.name} is on its way. We'll ship it to ${shipName} within 2 weeks. Skål!` });
  }

  // chat
  function refreshChatStatus() {
    const st = $("claude-chat-status");
    st.textContent = !supabaseClient ? "Chat isn't connected right now." : !currentUser ? "Sign in on the Ranks tab to chat." : "Ready. Your conversation stays in this tab.";
    const log = $("claude-chat-log");
    if (!claudeConversation.length && log.children.length === 1) log.firstElementChild.textContent = currentUser ? "Ask your coach anything." : "Sign in to start a conversation.";
    updateChatControls();
  }
  function updateChatControls() {
    const input = $("claude-chat-input"), send = $("claude-chat-send");
    const can = Boolean(supabaseClient && currentUser) && !claudeSending;
    input.disabled = !can; send.disabled = !can || !input.value.trim();
    $("claude-model-selector").disabled = claudeSending;
  }
  function appendMsg(role, content) {
    const log = $("claude-chat-log");
    if (!claudeConversation.length && log.children.length === 1 && log.firstElementChild.tagName === "P") log.replaceChildren();
    const m = make("div", `msg ${role}`); m.append(make("small", "", role === "user" ? "You" : "Coach"), document.createTextNode(content));
    log.append(m); log.scrollTop = log.scrollHeight; return m;
  }
  function clearChat(msg = "Sign in to start a conversation.") { claudeConversation = []; $("claude-chat-log").replaceChildren(make("p", "sub", msg)); }
  async function chatError(error) {
    if (error?.context instanceof Response) { try { const b = await error.context.clone().json(); if (typeof b.error === "string") return b.error; } catch { /* ignore */ } }
    return error?.message || "Unexpected error while contacting your coach.";
  }
  async function sendChat() {
    if (!supabaseClient || !currentUser || claudeSending) return;
    const input = $("claude-chat-input"), content = input.value.trim();
    if (!content) return;
    const messages = [...claudeConversation.slice(-18), { role: "user", content }];
    const bubble = appendMsg("user", content);
    claudeSending = true; $("claude-chat-status").textContent = "Your coach is thinking..."; updateChatControls();
    try {
      const { data, error } = await supabaseClient.functions.invoke("claude-chat", { body: { model: $("claude-model-selector").value, messages } });
      if (error) throw error;
      if (typeof data?.reply !== "string" || !data.reply.trim()) throw new Error("Your coach returned an empty reply.");
      claudeConversation = [...messages, { role: "assistant", content: data.reply }];
      appendMsg("assistant", data.reply); input.value = "";
      $("claude-chat-status").textContent = Number.isInteger(data.remaining) ? `${data.remaining} messages left today.` : "Ready.";
    } catch (e) {
      bubble.remove();
      if (!$("claude-chat-log").children.length) $("claude-chat-log").append(make("p", "sub", "Your message wasn't sent. It's still in the box."));
      $("claude-chat-status").textContent = await chatError(e);
    } finally { claudeSending = false; updateChatControls(); }
  }
  function initChat() {
    const sel = $("claude-model-selector");
    try { const saved = localStorage.getItem(CLAUDE_MODEL_STORAGE_KEY); if ([...sel.options].some((o) => o.value === saved)) sel.value = saved; } catch { /* ignore */ }
    sel.addEventListener("change", () => { try { localStorage.setItem(CLAUDE_MODEL_STORAGE_KEY, sel.value); $("claude-model-status").textContent = "Saved in this browser."; } catch { /* ignore */ } });
    $("claude-chat-form").addEventListener("submit", (e) => { e.preventDefault(); void sendChat(); });
    $("claude-chat-input").addEventListener("input", updateChatControls);
    refreshChatStatus();
  }

  // ---------------------------------------------------------------- routing
  const VIEWS = ["today", "saga", "body", "train", "rewards", "ranks", "coach"];
  function go(view) { if (location.hash !== `#${view}`) location.hash = view; else route(); }
  function route() {
    const h = location.hash.slice(1);
    const view = VIEWS.includes(h) ? h : "today";
    document.querySelectorAll("main > .view").forEach((v) => (v.hidden = v.dataset.view !== view));
    document.querySelectorAll(".tab").forEach((t) => (t.dataset.view === view ? t.setAttribute("aria-current", "page") : t.removeAttribute("aria-current")));
    if (VIEWS.includes(h)) window.scrollTo({ top: 0 });
    if (view === "train") void checkTrainAccess();
    if (view === "body") void checkNutritionAccess();
    if ((view === "coach" || view === "today") && Date.now() - (fetchDM.at || 0) > 30000) { fetchDM.at = Date.now(); void fetchDM(true); }
    if ((view === "body" || view === "today") && Date.now() - (fetchNutritionPlan.at || 0) > 60000) { fetchNutritionPlan.at = Date.now(); void fetchNutritionPlan(); }
    else if (h) document.getElementById(h)?.scrollIntoView({ behavior: "smooth" });
  }
  window.addEventListener("hashchange", route);

  // ---------------------------------------------------------------- body: weight + body fat (optional, private to the account)
  const KG_PER_LB = 0.45359237;
  const toUnit = (kg) => (state.body.unit === "kg" ? kg : kg / KG_PER_LB);
  const fromUnit = (v) => (state.body.unit === "kg" ? v : v * KG_PER_LB);
  const fmtW = (kg, dp = 1) => `${toUnit(kg).toFixed(dp).replace(/\.0$/, "")} ${state.body.unit}`;
  const bodyEntries = () => [...state.body.entries].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));

  function bodyWins() {
    const E = bodyEntries(), B = state.body, wins = [];
    if (!E.length) return wins;
    wins.push({ id: "first", name: "First weigh-in", desc: "You started tracking. That's step one." });
    const W = E.filter((e) => e.kg), F = E.filter((e) => e.bf);
    const step = B.unit === "kg" ? 2 : 5;
    if (W.length > 1) {
      const delta = toUnit(W[W.length - 1].kg) - toUnit(W[0].kg);
      const dir = B.goal === "gain" ? 1 : -1;
      if (B.goal !== "maintain") {
        for (let n = step; n <= Math.floor(dir * delta + 1e-9); n += step)
          wins.push({ id: `w${B.goal}${n}${B.unit}`, name: `${dir < 0 ? "Down" : "Up"} ${n} ${B.unit}`, desc: `${dir < 0 ? "Lost" : "Gained"} ${n} ${B.unit} since your first weigh-in.` });
      } else {
        const span = (parseKey(W[W.length - 1].d) - parseKey(W[0].d)) / 864e5;
        const tol = B.unit === "kg" ? 1 : 2, within = W.every((e) => Math.abs(toUnit(e.kg) - toUnit(W[0].kg)) <= tol);
        for (const days of [30, 90, 180]) if (within && span >= days) wins.push({ id: `hold${days}`, name: `Held steady ${days} days`, desc: `Within ${tol} ${B.unit} of where you started.` });
      }
      if (B.target && B.goal !== "maintain") {
        const tgt = fromUnit(B.target), last = W[W.length - 1].kg;
        if ((B.goal === "lose" && last <= tgt) || (B.goal === "gain" && last >= tgt)) wins.push({ id: `target${Math.round(tgt * 10)}`, name: "Goal weight reached!", desc: `You hit ${fmtW(tgt)}.` });
      }
    }
    if (F.length > 1) {
      const drop = F[0].bf - F[F.length - 1].bf;
      for (let n = 1; n <= Math.floor(drop + 1e-9); n++) wins.push({ id: `bf${n}`, name: `Body fat down ${n}%`, desc: `From ${F[0].bf}% to ${F[F.length - 1].bf}%.` });
    }
    // weeks in a row with at least one entry, ending this week or last
    const weekOf = (d) => Math.floor((parseKey(d) - parseKey("2024-01-01")) / (7 * 864e5));
    const weeks = new Set(E.map((e) => weekOf(e.d)));
    let w = weekOf(today()); if (!weeks.has(w)) w--;
    let run = 0; while (weeks.has(w)) { run++; w--; }
    for (const n of [4, 12, 26, 52]) if (run >= n) wins.push({ id: `weeks${n}`, name: `${n} weeks of check-ins`, desc: `You logged your body ${n} weeks in a row.` });
    return wins;
  }

  function lineChart(points, { unit, target } = {}) {
    const W = 600, H = 220, P = { l: 44, r: 16, t: 16, b: 28 };
    const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("class", "body-chart"); svg.setAttribute("role", "img");
    const el = (tag, attrs, text) => { const n = document.createElementNS(ns, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; svg.append(n); return n; };
    const xs = points.map((p) => parseKey(p.d).getTime()), ys = points.map((p) => p.v);
    let lo = Math.min(...ys, target ?? Infinity), hi = Math.max(...ys, target ?? -Infinity);
    if (hi - lo < 1) { lo -= 1; hi += 1; }
    const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
    const x0 = Math.min(...xs), x1 = Math.max(...xs) === x0 ? x0 + 864e5 : Math.max(...xs);
    const X = (t) => P.l + ((t - x0) / (x1 - x0)) * (W - P.l - P.r);
    const Y = (v) => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
    for (let i = 0; i <= 3; i++) {
      const v = lo + ((hi - lo) * i) / 3, y = Y(v);
      el("line", { x1: P.l, x2: W - P.r, y1: y, y2: y, class: "grid" });
      el("text", { x: P.l - 8, y: y + 4, "text-anchor": "end", class: "axis" }, v.toFixed(hi - lo < 10 ? 1 : 0));
    }
    if (target != null) {
      el("line", { x1: P.l, x2: W - P.r, y1: Y(target), y2: Y(target), class: "target" });
      el("text", { x: W - P.r, y: Y(target) - 6, "text-anchor": "end", class: "axis goal" }, `Goal ${target.toFixed(1).replace(/\.0$/, "")}`);
    }
    if (points.length > 1) el("polyline", { points: points.map((p, i) => `${X(xs[i])},${Y(p.v)}`).join(" "), class: "line" });
    points.forEach((p, i) => el("circle", { cx: X(xs[i]), cy: Y(p.v), r: i === points.length - 1 ? 6 : 4, class: i === points.length - 1 ? "dot last" : "dot" }));
    const fmtD = (t) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
    el("text", { x: P.l, y: H - 6, class: "axis" }, fmtD(x0));
    if (xs.length > 1) el("text", { x: W - P.r, y: H - 6, "text-anchor": "end", class: "axis" }, fmtD(x1));
    svg.setAttribute("aria-label", `${unit} over time, latest ${ys[ys.length - 1]}`);
    return svg;
  }

  // ------------------------------------------------------------------ Food tracking (included with the membership)
  // Snap a photo of a meal: the server asks Claude for calories and macros (the photo isn't stored), the member
  // checks the numbers and saves. Calorie and protein goals show on Today and check themselves off (bonus points,
  // never part of the streak). Personalized nutrition programming is the separate Meal plans add-on.
  const FOOD_KEEP_DAYS = 120, FOOD_IDS = ["food-cal", "food-protein"];
  const MEALS = ["Breakfast", "Lunch", "Dinner", "Snack"];
  const FOOD = () => (state.food ||= { access: {}, goal: null, days: {} });
  const hasNutrition = () => Boolean(currentUser && ((state.access?.uid === currentUser.id && state.access.member) || (FOOD().access.ok && FOOD().access.checked && Date.now() - Date.parse(FOOD().access.checked) < 7 * 864e5)));
  const foodDay = (d) => FOOD().days[d] || [];
  const foodTotals = (d) => foodDay(d).reduce((t, x) => ({ cal: t.cal + (x.cal || 0), p: t.p + (x.p || 0), c: t.c + (x.c || 0), f: t.f + (x.f || 0) }), { cal: 0, p: 0, c: 0, f: 0 });
  const n0 = (n) => Math.round(n).toLocaleString();
  function mealNow() { const h = new Date().getHours(); return h < 11 ? "Breakfast" : h < 15 ? "Lunch" : h >= 17 && h < 21 ? "Dinner" : "Snack"; }

  function calStatus(total, goal) {
    const g = goal.cal, mode = goal.mode || "lose";
    const done = mode === "gain" ? total >= g : mode === "maintain" ? total >= g * 0.9 && total <= g * 1.1 : total >= g * 0.8 && total <= g;
    const over = mode === "gain" ? false : total > (mode === "maintain" ? g * 1.1 : g);
    const label = mode === "gain" ? `${n0(g)} or more` : mode === "maintain" ? `about ${n0(g)}` : `${n0(g)} or less`;
    const sub = over ? `Over by ${n0(total - g)}` : done ? "On target ✓" : `${n0(Math.max(0, g - total))} to go`;
    return { done, over, label, sub };
  }
  // Keep today's bonus habits in step with what's logged: checked when the goal is met, unchecked if it no longer is.
  function syncFoodHabits(celebrate) {
    const G = FOOD().goal; if (!G || !hasNutrition()) return;
    const t = today(), tot = foodTotals(t), list = (state.log[t] ||= []);
    const want = { "food-cal": tot.cal > 0 && calStatus(tot.cal, G).done, "food-protein": G.protein > 0 && tot.p >= G.protein };
    const hit = [];
    for (const id of FOOD_IDS) {
      const has = list.includes(id);
      if (want[id] && !has) { list.push(id); hit.push(id === "food-cal" ? "Calorie goal" : "Protein goal"); }
      if (!want[id] && has) state.log[t] = (state.log[t] || []).filter((x) => x !== id);
    }
    save();
    if (celebrate && hit.length) { sfx.check(); showNotice(`🎯 ${hit.join(" and ")} hit! +${PTS_HABIT * hit.length} pts`); }
  }

  async function checkNutritionAccess() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_nutrition_access");
    if (error) { console.warn("Nutrition access check failed:", error.message); return error.message || "error"; }
    const was = hasNutrition();
    FOOD().access = { ok: data === true, checked: new Date().toISOString() }; save();
    if (was !== hasNutrition()) refresh(); else { renderFoodCard(); renderFoodPanel(); }
  }

  function goalRow(name, have, sub, pct, done, over) {
    const row = make("div", `food-goal${done ? " done" : ""}${over ? " over" : ""}`);
    const tick = make("span", "fg-tick"); tick.innerHTML = useIcon("i-check", "");
    const text = make("div", "fg-text");
    const top = make("div", "fg-top"); top.append(make("b", "", name), make("span", "", have));
    const bar = make("div", "fg-bar"); const fill = make("span"); fill.style.width = `${Math.min(100, Math.round(pct))}%`; bar.append(fill);
    text.append(top, bar, make("small", "", sub));
    row.append(tick, text); return row;
  }
  function foodGoalRows(d, host) {
    const G = FOOD().goal, tot = foodTotals(d);
    if (!G) return;
    const cs = calStatus(tot.cal, G);
    host.append(goalRow("Calories", `${n0(tot.cal)} / ${cs.label}`, tot.cal ? cs.sub : "Nothing logged yet", (tot.cal / G.cal) * 100, tot.cal > 0 && cs.done, cs.over));
    if (G.protein > 0) host.append(goalRow("Protein", `${n0(tot.p)} / ${n0(G.protein)} g`, tot.p >= G.protein ? "Goal hit ✓" : `${n0(G.protein - tot.p)} g to go`, (tot.p / G.protein) * 100, tot.p >= G.protein, false));
  }

  // Today tab: a small card under the non-negotiables. Only for members with the add-on.
  function renderFoodCard() {
    const el = $("food-card"); if (!el) return;
    const t = today(), tot = foodTotals(t), G = FOOD().goal;
    el.hidden = !hasNutrition() || (!G && !foodDay(t).length && FOOD().hideCard); if (el.hidden) return;
    el.replaceChildren();
    const head = make("div", "food-head");
    head.append(make("b", "", "🍽️ Food today"));
    const add = make("button", "btn small gold", "🍽️ Log food"); add.type = "button"; add.addEventListener("click", () => openFoodAdd(t));
    head.append(add); el.append(head);
    checkinPrompt(el); planMealsToday(el);
    if (!G) {
      el.append(make("p", "sub", "New: snap a photo of a meal to count calories and protein. Set a goal and it checks itself off here, like your habits."));
      const b = make("button", "btn small", "Set my goals"); b.type = "button"; b.addEventListener("click", openFoodGoals);
      const no = make("button", "link-btn", "Not now"); no.type = "button"; no.style.marginLeft = "12px";
      no.addEventListener("click", () => { FOOD().hideCard = true; save(); renderFoodCard(); showNotice("Hidden. Food tracking is always on your Body tab."); });
      el.append(b); if (!foodDay(t).length) el.append(no);
    } else foodGoalRows(t, el);
    const more = make("p", "food-more");
    more.append(document.createTextNode(`Carbs ${n0(tot.c)} g · Fat ${n0(tot.f)} g · ${plural(foodDay(t).length, "food")} `));
    const see = make("button", "link-btn", "See all"); see.type = "button"; see.addEventListener("click", () => go("body"));
    more.append(see); el.append(more);
  }

  // Body tab: the full log for members, or what the add-on does for everyone else.
  let foodViewDay = null;
  function renderFoodPanel() {
    const el = $("food-panel"); if (!el) return;
    el.replaceChildren(); el.classList.toggle("paywall", !hasNutrition());
    if (!hasNutrition()) { renderFoodLocked(el); return; }
    const t = today(); if (!foodViewDay || foodViewDay > t) foodViewDay = t;
    const d = foodViewDay, tot = foodTotals(d);
    const head = make("div", "panel-head");
    head.append(make("h2", "", "🍽️ Food"));
    const btns = make("div", "head-btns");
    const goals = make("button", "btn small ghost", FOOD().goal ? "🎯 Goals" : "🎯 Set goals"); goals.type = "button"; goals.addEventListener("click", openFoodGoals);
    if (PLAN()) {
      const mp = make("button", "btn small ghost", "📅 Meal plan"); mp.type = "button"; mp.addEventListener("click", openMealPlan);
      const gl = make("button", "btn small ghost", "🛒 Groceries"); gl.type = "button"; gl.addEventListener("click", openGroceryList);
      btns.append(mp, gl);
    }
    btns.append(goals); head.append(btns); el.append(head);

    const nav = make("div", "food-daynav");
    const prev = make("button", "btn small ghost", "‹"); prev.type = "button"; prev.setAttribute("aria-label", "Day before");
    prev.addEventListener("click", () => { foodViewDay = addDays(d, -1); renderFoodPanel(); });
    const next = make("button", "btn small ghost", "›"); next.type = "button"; next.setAttribute("aria-label", "Next day"); next.disabled = d >= t;
    next.addEventListener("click", () => { foodViewDay = addDays(d, 1); renderFoodPanel(); });
    const label = d === t ? "Today" : d === addDays(t, -1) ? "Yesterday" : new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date(`${d}T12:00`));
    nav.append(prev, make("b", "", label), next); el.append(nav);

    const add = make("button", "btn gold block", "🍽️ Log food"); add.type = "button"; add.addEventListener("click", () => openFoodAdd(d)); el.append(add);
    if (FOOD().shared) el.append(make("p", "sub food-shared", "👀 COACH can see your food log to help you hit your goals."));
    const stats = make("div", "food-stats");
    for (const [v, l] of [[n0(tot.cal), "calories"], [`${n0(tot.p)} g`, "protein"], [`${n0(tot.c)} g`, "carbs"], [`${n0(tot.f)} g`, "fat"]]) { const s = make("div", "stat"); s.append(make("b", "", v), make("span", "", l)); stats.append(s); }
    el.append(stats);
    const goalsHost = make("div", "food-goals"); foodGoalRows(d, goalsHost); if (goalsHost.children.length) el.append(goalsHost);

    const items = foodDay(d);
    if (!items.length) el.append(make("p", "empty", d === t ? "Nothing logged yet today. Tap Log food and snap a photo of your meal." : "Nothing logged this day."));
    for (const meal of MEALS) {
      const mine = items.filter((x) => (x.meal || "Snack") === meal);
      if (!mine.length) continue;
      const g = make("section", "group food-meal");
      const h = make("h3"); h.append(make("span", "", meal), make("small", "", ` ${n0(mine.reduce((n, x) => n + (x.cal || 0), 0))} cal`)); g.append(h);
      for (const x of mine) {
        const row = make("div", "row");
        const name = make("div", "row-name"); name.append(make("span", "", x.name));
        name.append(make("small", "", [x.portion, `${n0(x.cal)} cal · P ${n0(x.p)} · C ${n0(x.c)} · F ${n0(x.f)}`].filter(Boolean).join(" · ")));
        const rm = make("button", "link-btn", "Delete"); rm.type = "button"; rm.setAttribute("aria-label", `Delete ${x.name}`);
        rm.addEventListener("click", () => { FOOD().days[d] = foodDay(d).filter((y) => y.id !== x.id); if (d === t) syncFoodHabits(false); save(); syncNutritionDay(d); refresh(); });
        row.append(name, rm); g.append(row);
      }
      el.append(g);
    }
    // Last 7 days, for a quick sense of the week.
    const week = []; for (let i = 0; i < 7; i++) { const dd = addDays(t, -i); if (foodDay(dd).length) week.push(foodTotals(dd)); }
    if (week.length > 1) el.append(make("p", "sub food-week", `Last 7 days (${plural(week.length, "day")} logged): about ${n0(week.reduce((n, x) => n + x.cal, 0) / week.length)} calories and ${n0(week.reduce((n, x) => n + x.p, 0) / week.length)} g protein a day.`));
  }

  function renderFoodLocked(el) {
    el.append(make("h2", "", "🍽️ Food tracking"));
    el.append(make("p", "sub", currentUser ? "Food tracking is included with your membership. Tap below to turn it on." : "Sign in to track your food. It's included with your membership."));
    const b = make("button", "btn gold block", currentUser ? "Turn on food tracking" : "Sign in"); b.type = "button"; b.style.marginTop = "12px";
    b.addEventListener("click", async () => {
      if (!currentUser) { go("ranks"); return; }
      b.disabled = true; b.textContent = "Checking…";
      const err = await checkNutritionAccess();
      if (hasNutrition()) return;
      b.disabled = false; b.textContent = "Turn on food tracking";
      openModal({ title: "Couldn't turn it on yet", body: err ? ["We couldn't reach the server. Close the app, open it again, and try once more.", `Details: ${err}`] : ["Food tracking comes with an active membership. If you just joined, wait a minute and try again."] });
    });
    el.append(b);
  }
  // Shrink a photo before sending it: 1024 px on the long side is plenty to recognise food.
  function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => {
        const k = Math.min(1, 1024 / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.8).split(",")[1]);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That photo couldn't be opened. Try another one.")); };
      img.src = url;
    });
  }

  function openFoodAdd(day = today()) {
    if (!hasNutrition()) { go("body"); return; }
    const wrap = make("div", "food-add");
    const file = make("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true;
    const snap = make("button", "btn gold food-snap", "📷 Take a picture"); snap.type = "button";
    const manual = make("button", "btn blue food-snap", "✍️ Add manually"); manual.type = "button";
    const choose = make("div", "food-choose"); choose.append(snap, manual);
    const hintL = make("label", "lbl", "What is it? (optional, helps accuracy)"); hintL.htmlFor = "food-hint";
    const hint = make("input", "field"); hint.id = "food-hint"; hint.placeholder = "e.g. 2 eggs, toast with butter"; hint.maxLength = 200;
    const status = make("p", "sub food-status"); status.setAttribute("aria-live", "polite");
    const editor = make("div", "food-editor"); editor.hidden = true;
    const photoBits = make("div", "food-photo-bits"); photoBits.append(hintL, hint);
    // Foods logged before, newest first, one per name: tap to add again.
    const recent = [];
    for (const d of Object.keys(FOOD().days).sort().reverse()) for (const e of [...FOOD().days[d]].reverse()) {
      const k = (e.name || "").trim().toLowerCase();
      if (k && k !== "food" && !recent.some((r) => r.name.trim().toLowerCase() === k) && recent.length < 8) recent.push(e);
    }
    const recentBox = make("div", "food-recent");
    if (recent.length) {
      recentBox.append(make("h3", "", "Quick add from recent"));
      for (const e of recent) {
        const b = make("button", "chip", `${e.name} · ${n0(e.cal)} cal`); b.type = "button";
        b.addEventListener("click", () => { mode("manual"); addItems([{ name: e.name, portion: e.portion, calories: e.cal, protein: e.p, carbs: e.c, fat: e.f }]); });
        recentBox.append(b);
      }
    }
    wrap.append(make("p", "", "Take a picture and we'll fill in calories and macros, or add it yourself. You can fix anything before saving."), choose, file, photoBits, status, recentBox, editor);
    let addItems = null, manualMode = false;
    const mode = (m) => { manualMode = m === "manual"; photoBits.hidden = manualMode; snap.classList.toggle("on", !manualMode); manual.classList.toggle("on", manualMode); };
    snap.addEventListener("click", () => { mode("photo"); file.click(); });
    manual.addEventListener("click", () => { mode("manual"); if (addItems) { addItems([{}]); } else showEditor([{ name: "", portion: "", calories: 0, protein: 0, carbs: 0, fat: 0 }], ""); });
    file.addEventListener("change", async () => {
      const f = file.files?.[0]; file.value = ""; if (!f) return;
      snap.disabled = true; status.textContent = "Reading your photo… about 10 seconds.";
      try {
        const data = await shrinkPhoto(f);
        const r = await supabaseClient.functions.invoke("claude-chat", { body: { action: "food", model: $("claude-model-selector").value, image: { type: "image/jpeg", data }, hint: hint.value.trim() } });
        if (r.error) throw r.error;
        const items = Array.isArray(r.data?.items) ? r.data.items : [];
        if (!items.length) { status.textContent = "We couldn't spot any food in that photo. Try again, or type it in."; return; }
        status.textContent = "";
        showEditor(items, r.data.note || "");
      } catch (e) { status.textContent = e?.context ? await chatError(e) : e?.message || "Couldn't read that photo. Try again, or type it in."; }
      finally { snap.disabled = false; }
    });

    function showEditor(items, note) {
      if (addItems && !editor.hidden) { addItems(items); return; }
      editor.hidden = false; editor.replaceChildren();
      let meal = day === today() ? mealNow() : "Lunch";
      const seg = make("div", "seg food-meals"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Meal");
      const segBtns = MEALS.map((m) => { const b = make("button", `opt${m === meal ? " on" : ""}`, m); b.type = "button"; b.addEventListener("click", () => { meal = m; segBtns.forEach((x) => x.classList.toggle("on", x === b)); saveBtn.textContent = `Save to ${meal}`; }); return b; });
      seg.append(...segBtns);
      const list = make("div", "food-items");
      const total = make("p", "food-total");
      const rows = [];
      const num = (label, v) => { const l = make("label", "food-num"); const i = make("input", "field"); i.type = "number"; i.inputMode = "numeric"; i.min = "0"; i.max = "9999"; i.value = String(v || 0); l.append(make("span", "", label), i); return [l, i]; };
      function addRow(it) {
        const box = make("div", "food-item");
        const top = make("div", "food-item-top");
        const name = make("input", "field"); name.value = it.name || ""; name.placeholder = "Food name"; name.maxLength = 60; name.setAttribute("aria-label", "Food name");
        const x = make("button", "link-btn", "✕"); x.type = "button"; x.setAttribute("aria-label", "Remove this food");
        top.append(name, x);
        const [lc, cal] = num("Calories", it.calories), [lp, p] = num("Protein g", it.protein), [lcb, c] = num("Carbs g", it.carbs), [lf, f] = num("Fat g", it.fat);
        const nums = make("div", "food-nums"); nums.append(lc, lp, lcb, lf);
        box.append(top); if (it.portion) box.append(make("small", "food-portion", it.portion)); box.append(nums);
        const row = { box, name, cal, p, c, f, portion: it.portion || "" };
        x.addEventListener("click", () => { rows.splice(rows.indexOf(row), 1); box.remove(); upd(); });
        [cal, p, c, f].forEach((i) => i.addEventListener("input", upd));
        rows.push(row); list.append(box);
      }
      const v = (i) => Math.max(0, Math.min(9999, Math.round(Number(i.value) || 0)));
      function upd() {
        const t = rows.reduce((a, r) => ({ cal: a.cal + v(r.cal), p: a.p + v(r.p), c: a.c + v(r.c), f: a.f + v(r.f) }), { cal: 0, p: 0, c: 0, f: 0 });
        total.textContent = `Total: ${n0(t.cal)} cal · ${n0(t.p)} g protein · ${n0(t.c)} g carbs · ${n0(t.f)} g fat`;
        saveBtn.disabled = !rows.length;
      }
      const more = make("button", "link-btn", "+ Add another food"); more.type = "button";
      more.addEventListener("click", () => { addRow({}); upd(); rows[rows.length - 1].name.focus(); });
      const saveBtn = make("button", "btn gold block", `Save to ${meal}`); saveBtn.type = "button";
      saveBtn.addEventListener("click", () => {
        const keep = rows.filter((r) => r.name.value.trim() || v(r.cal));
        if (!keep.length) { showNotice("Add a food name or calories first."); return; }
        const arr = (FOOD().days[day] ||= []);
        for (const r of keep) arr.push({ id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`, name: r.name.value.trim() || "Food", portion: r.portion, cal: v(r.cal), p: v(r.p), c: v(r.c), f: v(r.f), meal, at: new Date().toISOString() });
        const cutoff = addDays(today(), -FOOD_KEEP_DAYS);
        for (const k of Object.keys(FOOD().days)) if (k < cutoff) delete FOOD().days[k];
        save(); closeModal(); syncNutritionDay(day);
        if (day === today()) syncFoodHabits(true);
        foodViewDay = day; refresh();
        const added = keep.reduce((n, r) => n + v(r.cal), 0);
        if (!(day === today() && FOOD().goal)) showNotice(`Logged ${plural(keep.length, "food")} · ${n0(added)} cal`);
      });
      items.forEach(addRow);
      addItems = (list2) => { list2.forEach(addRow); upd(); const last = rows[rows.length - 1]; if (last && !last.name.value) last.name.focus(); editor.scrollIntoView({ block: "start", behavior: "smooth" }); };
      editor.append(make("h3", "", "Check and save"), seg, list, more, total);
      if (note) editor.append(make("p", "sub", note));
      editor.append(make("p", "sub", manualMode ? "Tip: nutrition labels list calories, protein, carbs and fat per serving." : "Photo estimates can be off. Change anything that looks wrong."), saveBtn);
      upd();
      if (manualMode && rows[0] && !rows[0].name.value) rows[0].name.focus();
      editor.scrollIntoView({ block: "start", behavior: "smooth" });
    }
    openModal({ title: day === today() ? "Log food" : `Log food for ${day}`, body: [wrap], actions: [{ label: "Close", cls: "btn ghost" }] });
  }

  function openFoodGoals() {
    const CG = FOOD().goal;
    if (CG?.byCoach) {
      openModal({ title: "🎯 Your nutrition goals", body: [`COACH set your daily goals: ${n0(CG.cal)} calories and ${n0(CG.protein)} g protein.`, "Want them changed? Say so in your weekly check-in."],
        actions: [{ label: "📅 My meal plan", cls: "btn", run: openMealPlan }, { label: "Close", cls: "btn ghost" }] });
      return;
    }
    const F = FOOD(), cur = F.goal || {};
    let mode = cur.mode || (state.body?.goal === "gain" ? "gain" : state.body?.goal === "maintain" ? "maintain" : "lose");
    const wrap = make("div", "food-goalform");
    const seg = make("div", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Your goal");
    const MODES = [["lose", "Lose weight"], ["maintain", "Maintain"], ["gain", "Build muscle"]];
    const btns = MODES.map(([k, l]) => { const b = make("button", `opt${k === mode ? " on" : ""}`, l); b.type = "button"; b.addEventListener("click", () => { mode = k; btns.forEach((x) => x.classList.toggle("on", x === b)); explain(); }); return b; });
    seg.append(...btns);
    const calL = make("label", "lbl", "Daily calories"); calL.htmlFor = "food-goal-cal";
    const cal = make("input", "field"); cal.id = "food-goal-cal"; cal.type = "number"; cal.inputMode = "numeric"; cal.min = "800"; cal.max = "6000"; cal.value = cur.cal || "";
    const pL = make("label", "lbl", "Daily protein (grams)"); pL.htmlFor = "food-goal-p";
    const p = make("input", "field"); p.id = "food-goal-p"; p.type = "number"; p.inputMode = "numeric"; p.min = "0"; p.max = "400"; p.value = cur.protein ?? "";
    const how = make("p", "sub");
    function explain() { how.textContent = mode === "lose" ? "Checks off when you eat close to your number without going over." : mode === "gain" ? "Checks off when you reach your number." : "Checks off when you're within 10% of your number."; }
    explain();
    const sug = make("button", "btn small ghost", "✨ Suggest numbers for me"); sug.type = "button";
    const sugNote = make("p", "sub");
    sug.addEventListener("click", () => {
      const last = [...(state.body?.entries || [])].filter((e) => e.kg).sort((a, b) => (a.d < b.d ? -1 : 1)).pop();
      if (!last) { cal.value = 2000; p.value = 120; sugNote.textContent = "Starting numbers. Log your weight on this tab for a suggestion that fits you."; return; }
      const lb = last.kg * 2.2046;
      cal.value = Math.round((lb * (mode === "lose" ? 12 : mode === "gain" ? 16 : 14)) / 50) * 50;
      p.value = Math.min(250, Math.round((lb * 0.8) / 5) * 5);
      sugNote.textContent = `Based on your weight of ${Math.round(state.body.unit === "kg" ? last.kg : lb)} ${state.body.unit || "lb"}. Change them anytime.`;
    });
    wrap.append(make("p", "", "What's your goal?"), seg, calL, cal, pL, p, how, sug, sugNote,
      make("p", "sub", "General estimates, not medical advice. If you have a health condition, check with your doctor."));
    const actions = [{ label: "Save goals", cls: "btn gold", run: () => {
      const c = Math.round(Number(cal.value) || 0), pr = Math.round(Number(p.value) || 0);
      if (!c) { showNotice("Type a daily calorie number, or tap Suggest numbers for me."); return; }
      F.goal = { mode, cal: Math.max(800, Math.min(6000, c)), protein: Math.max(0, Math.min(400, pr)) }; save(); syncFoodLog(today());
      syncFoodHabits(false); refresh(); showNotice("Goals saved. They're on your Today tab now.");
    } }];
    if (F.goal) actions.push({ label: "Remove goals", cls: "btn ghost", run: () => { F.goal = null; const t = today(); state.log[t] = (state.log[t] || []).filter((x) => !FOOD_IDS.includes(x)); save(); refresh(); } });
    actions.push({ label: "Cancel", cls: "btn ghost" });
    openModal({ title: "🎯 Nutrition goals", body: [wrap], actions });
  }

  // ------------------------------------------------------------------ Nutrition programming ($100 add-on)
  // The coach sends a weekly meal plan with calorie and protein targets. The client sees today's meals on Today,
  // taps "Ate it" to log a planned meal, gets a grocery list, and answers a weekly check-in. Daily totals go to the
  // server so the coach sees how the week went. Templates: js/meals.js, plus the coach's own (nn_meal_templates).
  const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const dowIdx = (d) => (new Date(`${d}T12:00`).getDay() + 6) % 7;
  const MF = () => window.MEAL_FOODS || {};
  const PLAN = () => FOOD().meals?.plan?.days ? FOOD().meals : null;
  function fracText(n) {
    const w = Math.floor(n + 1e-9), r = Math.round((n - w) * 4) / 4;
    const fr = { 0: "", 0.25: "¼", 0.5: "½", 0.75: "¾", 1: "" }[r];
    return `${r === 1 ? w + 1 : w || ""}${fr ?? String(+(n - w).toFixed(2)).replace(/^0/, "")}` || "0";
  }
  function itemText([k, q]) {
    const f = MF()[k]; if (!f) return "";
    const a = f.a * q, many = a > 1 + 1e-9;
    const unit = f.u && many && ["cup", "slice", "scoop", "can"].includes(f.u) ? `${f.u}s` : f.u;
    return f.u ? `${fracText(a)} ${unit} ${f.n}` : `${fracText(a)} ${many && f.pl ? f.pl : f.n}`;
  }
  const mealWhat = (m) => m.text || (m.items || []).map(itemText).filter(Boolean).join(", ");
  const templateWeek = (t) => ({ days: [0, 1, 2, 0, 1, 2, 0].map((i) => JSON.parse(JSON.stringify(t.days[i % t.days.length]))) });

  async function fetchNutritionPlan() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_nutrition_plan");
    if (error) { console.warn("Meal plan check failed:", error.message); void fetchFoodShare(); return; }
    const F = FOOD(), before = JSON.stringify(F.meals || null);
    if (!data?.has) { F.meals = null; if (F.goal?.byCoach) F.goal = null; }
    else {
      F.meals = { has: true, checkedIn: Boolean(data.checked_in), ...(data.plan ? { plan: data.plan, name: data.plan_name, note: data.note || "", updated: data.updated_at } : {}) };
      if (data.plan) F.goal = { mode: data.mode, cal: data.cal, protein: data.protein, byCoach: true };
    }
    void fetchFoodShare();
    save();
    if (JSON.stringify(F.meals || null) !== before) { syncFoodHabits(false); refresh(); }
  }
  // Send one day's totals (clients with Nutrition programming only), so the coach can see the week.
  // ------------------------------------------------------------------ Steps (Today card + step leaderboard)
  // Entered by hand for now (copy the total from the phone's Health app or a watch). Apple Health / Health Connect
  // will fill it in automatically after the app rebuild. Hitting the daily goal is a bonus habit: +10 pts, no streak effect.
  const STEPS_ID = "steps-goal", STEPS_MAX = 100000;
  const STEPS = () => (state.steps ||= { goal: 8000, days: {} });
  const stepsOn = (d) => STEPS().days[d] || 0;
  function syncStepsHabit(celebrate) {
    const t = today(), list = (state.log[t] ||= []), hit = stepsOn(t) >= STEPS().goal, has = list.includes(STEPS_ID);
    if (hit && !has) { list.push(STEPS_ID); save(); if (celebrate) { sfx.check(); showNotice(`👟 Step goal hit! +${PTS_HABIT} pts`); } }
    if (!hit && has) { state.log[t] = list.filter((x) => x !== STEPS_ID); save(); }
  }
  function sendSteps(d) {
    if (!supabaseClient || !currentUser) return;
    void supabaseClient.rpc("sync_steps", { p_day: d, p_steps: stepsOn(d) })
      .then(({ error }) => { if (error) console.warn("Steps not sent:", error.message); });
  }
  function setSteps(d, n) {
    n = Math.max(0, Math.min(STEPS_MAX, Math.round(Number(n) || 0)));
    STEPS().days[d] = n;
    const cutoff = addDays(today(), -120);
    for (const k of Object.keys(STEPS().days)) if (k < cutoff) delete STEPS().days[k];
    save(); if (d === today()) syncStepsHabit(true); sendSteps(d); refresh();
  }
  function renderStepsCard() {
    const el = $("steps-card"); if (!el) return;
    if (STEPS().hideCard) { el.hidden = true; return; }
    el.hidden = false; el.replaceChildren();
    const t = today(), n = stepsOn(t), goal = STEPS().goal, pct = Math.min(100, Math.round((n / goal) * 100));
    const head = make("div", "food-head");
    head.append(make("b", "", "👟 Steps today"), make("span", `steps-num${n >= goal ? " done" : ""}`, `${n0(n)} / ${n0(goal)}${n >= goal ? " ✓" : ""}`));
    const bar = make("div", "steps-bar"); const fill = make("span"); fill.style.width = `${pct}%`; bar.append(fill);
    const form = make("form", "steps-form");
    const input = make("input", "field"); input.type = "number"; input.inputMode = "numeric"; input.min = "0"; input.max = String(STEPS_MAX);
    input.placeholder = n ? "Update today's total" : "Today's total steps"; input.setAttribute("aria-label", "Today's total steps");
    const save1 = make("button", "btn small gold", n ? "Update" : "Save"); save1.type = "submit";
    form.append(input, save1);
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = Number(input.value); if (!input.value || !(v >= 0)) { showNotice("Type today's total steps."); return; }
      if (v > STEPS_MAX) { showNotice(`That's more than ${n0(STEPS_MAX)}. Check the number.`); return; }
      setSteps(t, v); if (v < goal) showNotice(`Saved: ${n0(v)} steps. ${n0(goal - v)} to go!`);
    });
    const wk = Array.from({ length: 7 }, (_, i) => stepsOn(addDays(t, -i))), logged = wk.filter(Boolean).length;
    const foot = make("p", "food-more");
    foot.append(document.createTextNode(`${logged ? `7-day average: ${n0(wk.reduce((a, b) => a + b, 0) / logged)} · ` : "Copy the total from your phone's Health app or watch. "}`));
    const g = make("button", "link-btn", "Change goal"); g.type = "button";
    g.addEventListener("click", () => {
      const v = Number(prompt("Daily step goal:", String(goal)));
      if (!(v >= 1000 && v <= 50000)) { if (v) showNotice("Pick a goal between 1,000 and 50,000."); return; }
      STEPS().goal = Math.round(v); save(); syncStepsHabit(true); refresh();
    });
    const hide = make("button", "link-btn", "Hide"); hide.type = "button"; hide.style.marginLeft = "10px";
    hide.addEventListener("click", () => { STEPS().hideCard = true; save(); refresh(); showNotice("Steps hidden. Turn them back on in ⚙️ Settings."); });
    foot.append(g, hide);
    el.append(head, bar, form, foot);
  }

  // ------------------------------------------------------------------ Coach sees chosen clients' food logs
  // supabase-food-share.sql. Food normally stays on the phone; for clients COACH turns on, each day's foods are copied up.
  function syncFoodLog(d) {
    if (!FOOD().shared || !supabaseClient || !currentUser) return;
    const items = foodDay(d).map((x) => ({ name: x.name, portion: x.portion || "", meal: x.meal || "", cal: x.cal, p: x.p, c: x.c, f: x.f }));
    const g = FOOD().goal || {};
    void supabaseClient.rpc("sync_food_log", { p_day: d, p_items: items, p_goal_cal: g.cal || null, p_goal_p: g.protein || null })
      .then(({ error }) => { if (error) console.warn("Food log not shared:", error.message); });
  }
  async function fetchFoodShare() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_food_share");
    if (error) return;
    const was = Boolean(FOOD().shared);
    FOOD().shared = data === true; save();
    // Just turned on (or once a day): send the last 7 days so COACH sees recent history.
    if (FOOD().shared && (!was || FOOD().sharedSent !== today())) {
      FOOD().sharedSent = today(); save();
      for (let i = 0; i < 7; i++) { const d = addDays(today(), -i); if (foodDay(d).length || i === 0) syncFoodLog(d); }
    }
    if (was !== FOOD().shared) renderFoodPanel();
  }

  // Train > Coach tools > Client food logs.
  async function openCoachFood() {
    const box = make("div", "cn-coach");
    box.append(make("p", "sub", "Pick the clients whose food logs you want to see. They'll see a note that you can view their log. Turning someone off deletes the copy."));
    const addRow = make("form", "add-row dm-add");
    const who = make("select", "field"); who.setAttribute("aria-label", "Member"); who.append(new Option("Loading…", ""));
    const on = make("button", "btn small gold", "Turn on"); on.type = "submit";
    addRow.append(who, on);
    const list = make("ul", "ch-coach-list"); list.append(make("li", "sub", "Loading…"));
    box.append(make("h3", "", "See someone's food log"), addRow, make("h3", "", "Clients you can see"), list);
    openModal({ title: "🍽️ Client food logs", body: box, actions: [{ label: "Done", cls: "btn ghost" }] });
    const load = async () => {
      const { data, error } = await supabaseClient.rpc("coach_food_people");
      list.replaceChildren();
      if (error) { list.append(make("li", "sub", "Not set up yet. Run supabase-food-share.sql in Supabase.")); who.replaceChildren(new Option("—", "")); return; }
      const shared = data.filter((r) => r.shared), others = data.filter((r) => !r.shared);
      who.replaceChildren(new Option(others.length ? "Pick a member" : "No other members", ""), ...others.map((r) => new Option(r.display_name, r.user_id)));
      if (!shared.length) list.append(make("li", "sub", "Nobody yet. Pick a member above and tap Turn on."));
      for (const r of shared) {
        const li = make("li");
        li.append(make("b", "", r.display_name));
        const todayTxt = r.today_cal != null ? `Today: ${n0(r.today_cal)}${r.goal_cal ? ` / ${n0(r.goal_cal)}` : ""} cal · ${n0(r.today_p)}${r.goal_p ? ` / ${n0(r.goal_p)}` : ""} g protein`
          : r.last_day ? `Nothing logged today. Last log: ${r.last_day}` : "No food logged yet (they need to open the app once)";
        li.append(make("span", "sub", todayTxt));
        const view = make("button", "btn small gold", "View log"); view.type = "button"; view.addEventListener("click", () => void openClientFoodLog(r));
        const off = make("button", "link-btn", "Turn off"); off.type = "button"; off.style.marginLeft = "12px";
        off.addEventListener("click", async () => { if (!confirm(`Stop seeing ${r.display_name}'s food log? The copy will be deleted.`)) return; await supabaseClient.rpc("coach_food_allow", { p_user: r.user_id, p_on: false }); void load(); });
        li.append(view, off); list.append(li);
      }
    };
    addRow.addEventListener("submit", async (e) => {
      e.preventDefault(); if (!who.value) { showNotice("Pick a member first."); return; }
      const name = who.selectedOptions[0].textContent;
      const { error } = await supabaseClient.rpc("coach_food_allow", { p_user: who.value, p_on: true });
      if (error) { showNotice(error.message); return; }
      showNotice(`You can now see ${name}'s food log. Their last 7 days show up the next time they open the app.`); void load();
    });
    await load();
  }
  async function openClientFoodLog(r) {
    const box = make("div", "cf-log");
    box.append(make("p", "sub", "Loading…"));
    openModal({ title: `🍽️ ${r.display_name}`, body: box, actions: [{ label: "Back", cls: "btn ghost", run: () => void openCoachFood() }] });
    const { data, error } = await supabaseClient.rpc("coach_food_log", { p_user: r.user_id });
    box.replaceChildren();
    if (error) { box.append(make("p", "sub", error.message)); return; }
    if (!data.length) { box.append(make("p", "sub", "No food logged yet. Their log shows up after they open the app and log food.")); return; }
    const days = data.filter((x) => x.items.length).length;
    const avg = (k) => Math.round(data.filter((x) => x.items.length).reduce((a, x) => a + x[k], 0) / (days || 1));
    box.append(make("p", "cf-avg", `${plural(days, "day")} logged · average ${n0(avg("cal"))} cal · ${n0(avg("p"))} g protein`));
    const fmt = (d) => new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date(`${d}T12:00`));
    for (const x of data) {
      const day = make("details", "cf-day"); if (x === data[0]) day.open = true;
      const hit = x.goal_cal ? (x.cal >= x.goal_cal * 0.9 && x.cal <= x.goal_cal * 1.1 ? "✅" : x.cal > x.goal_cal * 1.1 ? "🔺" : "🔻") : "";
      day.append(make("summary", "", `${fmt(x.day)} · ${n0(x.cal)}${x.goal_cal ? ` / ${n0(x.goal_cal)}` : ""} cal ${hit} · ${n0(x.p)}${x.goal_p ? ` / ${n0(x.goal_p)}` : ""} g protein`));
      if (!x.items.length) day.append(make("p", "sub", "Nothing logged."));
      for (const meal of ["Breakfast", "Lunch", "Dinner", "Snack", ""]) {
        const its = x.items.filter((i) => (i.meal || "") === meal || (meal === "" && !["Breakfast", "Lunch", "Dinner", "Snack"].includes(i.meal)));
        if (!its.length) continue;
        day.append(make("b", "cf-meal", meal || "Other"));
        const ul = make("ul", "cf-items");
        for (const i of its) ul.append(make("li", "", `${i.name}${i.portion ? ` (${i.portion})` : ""} · ${n0(i.cal)} cal · P ${i.p} · C ${i.c} · F ${i.f}`));
        day.append(ul);
      }
      day.append(make("small", "sub", `Carbs ${n0(x.c)} g · Fat ${n0(x.f)} g`));
      box.append(day);
    }
    const msg = make("button", "btn block", "💬 Message about this"); msg.type = "button";
    msg.addEventListener("click", () => void openDMThread({ user_id: r.user_id, display_name: r.display_name }));
    box.append(msg);
  }

  function syncNutritionDay(d) {
    syncFoodLog(d);
    if (!FOOD().meals?.has || !supabaseClient || !currentUser) return;
    const t = foodTotals(d), items = foodDay(d);
    void supabaseClient.rpc("sync_nutrition_day", { p_day: d, p_cal: Math.round(t.cal), p_p: Math.round(t.p), p_c: Math.round(t.c), p_f: Math.round(t.f), p_planned: items.filter((x) => x.planned).length, p_logged: items.length })
      .then(({ error }) => { if (error) console.warn("Nutrition day not sent:", error.message); });
  }

  // Today: the plan's meals for today, each with one tap to log it.
  function planMealsToday(host) {
    const P = PLAN(); if (!P) return;
    const t = today(), meals = P.plan.days[dowIdx(t)] || [];
    const box = make("div", "plan-today");
    box.append(make("p", "plan-title", "Today's meals from COACH"));
    meals.forEach((m, i) => {
      const id = `plan-${t}-${i}`, ate = foodDay(t).some((x) => x.id === id);
      const row = make("div", `plan-meal${ate ? " ate" : ""}`);
      const txt = make("div", "plan-text");
      txt.append(make("b", "", `${m.meal}: ${m.name}`), make("small", "", `${mealWhat(m)} · ${n0(m.cal)} cal · ${n0(m.p)} g protein`));
      const b = make("button", `btn small${ate ? " ghost" : ""}`, ate ? "✓ Ate it" : "Ate it"); b.type = "button";
      b.setAttribute("aria-pressed", String(ate)); b.setAttribute("aria-label", `${ate ? "Undo" : "Log"} ${m.meal}: ${m.name}`);
      b.addEventListener("click", () => {
        const arr = (FOOD().days[t] ||= []);
        if (ate) FOOD().days[t] = arr.filter((x) => x.id !== id);
        else arr.push({ id, name: m.name, portion: "From your plan", cal: m.cal, p: m.p, c: m.c, f: m.f, meal: MEALS.includes(m.meal) ? m.meal : "Snack", planned: true, at: new Date().toISOString() });
        save(); syncFoodHabits(!ate); syncNutritionDay(t); refresh();
      });
      row.append(txt, b); box.append(row);
    });
    if (!meals.length) box.append(make("p", "sub", "No planned meals today. Log what you eat with a photo."));
    host.append(box);
  }
  function checkinPrompt(host) {
    const M = FOOD().meals; if (!M?.has || !M.plan || M.checkedIn) return;
    const row = make("div", "plan-checkin");
    row.append(make("span", "", "📋 Your weekly nutrition check-in is ready"));
    const b = make("button", "btn small gold", "Start"); b.type = "button"; b.addEventListener("click", openNutritionCheckin);
    row.append(b); host.append(row);
  }

  function openNutritionCheckin() {
    const wrap = make("div", "food-goalform"), unit = state.body?.unit || "lb";
    const last = [...(state.body?.entries || [])].filter((e) => e.kg).sort((a, b) => (a.d < b.d ? -1 : 1)).pop();
    const wl = make("label", "lbl", `Your weight this week (${unit}, optional)`); wl.htmlFor = "nc-weight";
    const w = make("input", "field"); w.id = "nc-weight"; w.type = "number"; w.inputMode = "decimal"; w.step = "0.1";
    if (last) w.value = (unit === "kg" ? last.kg : last.kg * 2.2046).toFixed(1);
    const pick = (label, opts) => {
      let val = null; const seg = make("div", "seg nc-seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", label);
      const bs = opts.map(([v, l]) => { const b = make("button", "opt", l); b.type = "button"; b.addEventListener("click", () => { val = v; bs.forEach((x) => x.classList.toggle("on", x === b)); }); return b; });
      seg.append(...bs); return [seg, () => val];
    };
    const [energy, getEnergy] = pick("Energy", [[1, "😴 1"], [2, "2"], [3, "3"], [4, "4"], [5, "⚡ 5"]]);
    const [hunger, getHunger] = pick("Hunger", [[1, "🙂 1"], [2, "2"], [3, "3"], [4, "4"], [5, "😫 5"]]);
    const [days, getDays] = pick("Days on plan", [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n, String(n)]));
    const nl = make("label", "lbl", "Anything COACH should know? (optional)"); nl.htmlFor = "nc-note";
    const note = make("textarea", "field"); note.id = "nc-note"; note.rows = 3; note.maxLength = 500; note.placeholder = "e.g. Weekends were hard, I want more breakfast ideas";
    wrap.append(wl, w, make("p", "lbl", "Energy this week (1 = low, 5 = great)"), energy, make("p", "lbl", "Hunger this week (1 = fine, 5 = starving)"), hunger,
      make("p", "lbl", "How many days did you follow your plan?"), days, nl, note);
    openModal({ title: "📋 Weekly nutrition check-in", body: [wrap], actions: [
      { label: "Send to COACH", cls: "btn gold", run: async () => {
        const wt = Number(w.value) || null;
        const { error } = await supabaseClient.rpc("submit_nutrition_checkin", { p_weight: wt, p_unit: wt ? unit : "", p_energy: getEnergy(), p_hunger: getHunger(), p_days: getDays(), p_note: note.value.trim() });
        if (error) { showNotice("Couldn't send your check-in. Check your internet and try again."); return; }
        if (wt && !(state.body.entries || []).some((e) => e.d === today() && e.kg)) {
          const kg = unit === "kg" ? wt : wt / 2.2046, e = state.body.entries.find((x) => x.d === today());
          if (e) e.kg = +kg.toFixed(2); else state.body.entries.push({ d: today(), kg: +kg.toFixed(2) });
        }
        FOOD().meals.checkedIn = true; save(); refresh(); showNotice("Check-in sent to COACH 💪");
      } },
      { label: "Later", cls: "btn ghost" }] });
  }

  function openMealPlan() {
    const P = PLAN(); if (!P) return;
    let day = dowIdx(today());
    const wrap = make("div", "plan-week");
    const tabs = make("div", "seg plan-tabs"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Day");
    const list = make("div");
    const tb = WEEKDAYS.map((w, i) => { const b = make("button", `opt${i === day ? " on" : ""}`, w); b.type = "button"; b.addEventListener("click", () => { day = i; tb.forEach((x) => x.classList.toggle("on", x === b)); draw(); }); return b; });
    tabs.append(...tb);
    function draw() {
      list.replaceChildren();
      const meals = P.plan.days[day] || [];
      const tot = meals.reduce((a, m) => ({ cal: a.cal + m.cal, p: a.p + m.p }), { cal: 0, p: 0 });
      list.append(make("p", "sub", `${n0(tot.cal)} cal · ${n0(tot.p)} g protein`));
      for (const m of meals) { const d = make("div", "plan-meal"); const x = make("div", "plan-text"); x.append(make("b", "", `${m.meal}: ${m.name}`), make("small", "", `${mealWhat(m)} · ${n0(m.cal)} cal · P ${n0(m.p)} · C ${n0(m.c)} · F ${n0(m.f)}`)); d.append(x); list.append(d); }
    }
    draw();
    wrap.append(make("p", "", `${P.name} · ${n0(FOOD().goal?.cal || 0)} cal · ${n0(FOOD().goal?.protein || 0)} g protein a day`));
    if (P.note) wrap.append(make("p", "plan-note", `COACH: "${P.note}"`));
    wrap.append(tabs, list);
    openModal({ title: "📅 My meal plan", body: [wrap], actions: [{ label: "🛒 Grocery list", cls: "btn", run: openGroceryList }, { label: "Close", cls: "btn ghost" }] });
  }

  function openGroceryList() {
    const P = PLAN(); if (!P) return;
    const sum = {}, other = [];
    for (const d of P.plan.days) for (const m of d) {
      if (m.text || !m.items) { other.push(`${m.name}: ${mealWhat(m)}`); continue; }
      for (const [k, q] of m.items) sum[k] = (sum[k] || 0) + q;
    }
    const bySec = {};
    for (const [k, q] of Object.entries(sum).sort((x, y) => (MF()[x[0]]?.n || "").localeCompare(MF()[y[0]]?.n || ""))) { const f = MF()[k]; if (f) (bySec[f.sec] ||= []).push(itemText([k, Math.ceil(q * 4) / 4])); }
    const wrap = make("div", "grocery");
    wrap.append(make("p", "sub", "Everything for the week's plan. Tap an item to cross it off. Meat and fish are cooked weight, so buy about a third more raw."));
    const done = (FOOD().groceryDone ||= {}), key = P.updated || "plan";
    if (done.key !== key) { FOOD().groceryDone = { key, items: [] }; }
    for (const sec of ["Meat & fish", "Dairy & eggs", "Produce", "Bakery", "Pantry"]) {
      if (!bySec[sec]) continue;
      wrap.append(make("h3", "", sec));
      const ul = make("ul", "grocery-list");
      for (const txt of bySec[sec]) {
        const li = make("li", FOOD().groceryDone.items.includes(txt) ? "got" : "", txt); li.tabIndex = 0; li.setAttribute("role", "checkbox");
        li.setAttribute("aria-checked", String(li.classList.contains("got")));
        li.addEventListener("click", () => { const g = FOOD().groceryDone.items, on = !g.includes(txt); if (on) g.push(txt); else g.splice(g.indexOf(txt), 1); li.classList.toggle("got", on); li.setAttribute("aria-checked", String(on)); save(); });
        ul.append(li);
      }
      wrap.append(ul);
    }
    if (other.length) { wrap.append(make("h3", "", "Also on your plan")); const ul = make("ul", "grocery-list"); for (const o of [...new Set(other)]) ul.append(make("li", "", o)); wrap.append(ul); }
    openModal({ title: "🛒 Grocery list", body: [wrap], actions: [{ label: "Done", cls: "btn ghost" }] });
  }

  // ---- Coach: Train → Coach tools → Client nutrition
  async function openCoachNutrition() {
    const box = make("div", "cn-coach");
    box.append(make("p", "sub", "Clients with Nutrition programming (or the full bundle). Send each one a weekly meal plan, and see how their week went."));
    const list = make("ul", "ch-coach-list"); list.append(make("li", "sub", "Loading…")); box.append(list);
    openModal({ title: "🥗 Client nutrition", body: box, actions: [{ label: "Done", cls: "btn ghost" }] });
    const { data, error } = await supabaseClient.rpc("coach_meal_clients");
    list.replaceChildren();
    if (error) { list.append(make("li", "sub", "Nutrition programming isn't set up yet. Run supabase-nutrition-coach.sql in Supabase.")); return; }
    if (!data.length) list.append(make("li", "sub", "No clients with Nutrition programming yet. When someone buys it, they show up here."));
    for (const r of data) {
      const li = make("li");
      li.append(make("b", "", r.display_name));
      li.append(make("span", "sub", r.plan_name ? `${r.plan_name} · ${n0(r.cal)} cal · ${n0(r.protein)} g protein` : "No plan yet"));
      li.append(make("span", "sub", r.days_logged ? `Last 7 days: logged ${plural(r.days_logged, "day")} · about ${n0(r.avg_cal)} cal and ${n0(r.avg_protein)} g protein a day · ${plural(r.planned_meals, "planned meal")} eaten` : "Nothing logged in the last 7 days"));
      if (r.last_week) li.append(make("span", "sub", `Check-in (week of ${r.last_week}): ${[r.last_weight ? `${r.last_weight} ${r.last_unit || ""}` : "", r.last_energy ? `energy ${r.last_energy}/5` : "", r.last_hunger ? `hunger ${r.last_hunger}/5` : "", r.last_days != null ? `on plan ${r.last_days}/7 days` : ""].filter(Boolean).join(" · ")}${r.last_note ? ` · "${r.last_note}"` : ""}`));
      const b = make("button", "btn small gold", r.plan_name ? "Edit plan" : "Create plan"); b.type = "button";
      b.addEventListener("click", () => void openCoachPlanEditor(r));
      li.append(b); list.append(li);
    }
  }

  async function openCoachPlanEditor(client) {
    const [{ data: info }, { data: mine }] = await Promise.all([
      supabaseClient.rpc("coach_client_plan", { p_user: client.user_id }),
      supabaseClient.from("nn_meal_templates").select("*").order("name")]);
    const cur = info?.plan;
    const templates = [...(window.MEAL_TEMPLATES || []).map((t) => ({ key: `b:${t.id}`, name: t.name, mode: t.mode, cal: t.cal, protein: t.protein, plan: templateWeek(t) })),
      ...(mine || []).map((t) => ({ key: `m:${t.id}`, name: `⭐ ${t.name}`, mode: t.mode, cal: t.cal, protein: t.protein, plan: t.plan }))];
    let D = cur ? { name: cur.plan_name, mode: cur.mode, cal: cur.cal, protein: cur.protein, plan: cur.plan, note: cur.note || "" } : null, day = 0;
    const wrap = make("div", "cn-editor");
    const tl = make("label", "lbl", "Start from a template"); tl.htmlFor = "cn-template";
    const sel = make("select", "field"); sel.id = "cn-template"; sel.append(new Option(cur ? "Keep the current plan" : "Pick a template…", ""));
    for (const t of templates) sel.append(new Option(t.name, t.key));
    const body = make("div");
    wrap.append(tl, sel, body);
    if (info?.checkins?.length) {
      const c = info.checkins[0];
      wrap.prepend(make("p", "plan-note", `Latest check-in (week of ${c.week}): ${[c.weight ? `${c.weight} ${c.unit || ""}` : "", c.energy ? `energy ${c.energy}/5` : "", c.hunger ? `hunger ${c.hunger}/5` : "", c.days_on_plan != null ? `on plan ${c.days_on_plan}/7` : ""].filter(Boolean).join(" · ")}${c.note ? ` · "${c.note}"` : ""}`));
    }
    sel.addEventListener("change", () => {
      const t = templates.find((x) => x.key === sel.value); if (!t) return;
      D = { name: t.name.replace(/^⭐ /, ""), mode: t.mode, cal: t.cal, protein: t.protein, plan: JSON.parse(JSON.stringify(t.plan)), note: D?.note || "" }; draw();
    });
    function field(label, value, type, onInput, attrs = {}) {
      const l = make("label", "lbl", label); const i = make(type === "textarea" ? "textarea" : "input", "field");
      if (type !== "textarea") i.type = type; Object.assign(i, attrs); i.value = value ?? ""; i.addEventListener("input", () => onInput(i.value)); l.append(i); return l;
    }
    function draw() {
      body.replaceChildren();
      if (!D) { body.append(make("p", "sub", "Pick a template above to start. You can change anything before you send it.")); return; }
      body.append(field("Plan name", D.name, "text", (v) => (D.name = v), { maxLength: 60 }));
      const seg = make("div", "seg"); seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Goal");
      const mb = [["lose", "Lose weight"], ["maintain", "Maintain"], ["gain", "Build muscle"]].map(([k, l]) => { const b = make("button", `opt${D.mode === k ? " on" : ""}`, l); b.type = "button"; b.addEventListener("click", () => { D.mode = k; mb.forEach((x) => x.classList.toggle("on", x === b)); }); return b; });
      seg.append(...mb); body.append(seg);
      const row = make("div", "cn-targets");
      row.append(field("Calories a day", D.cal, "number", (v) => (D.cal = Math.round(Number(v) || 0)), { min: 800, max: 6000 }), field("Protein (g) a day", D.protein, "number", (v) => (D.protein = Math.round(Number(v) || 0)), { min: 0, max: 400 }));
      body.append(row);
      body.append(field("Note for your client (optional)", D.note, "textarea", (v) => (D.note = v), { maxLength: 500, rows: 2 }));
      const tabs = make("div", "seg plan-tabs"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Day");
      const tb = WEEKDAYS.map((w, i) => { const b = make("button", `opt${i === day ? " on" : ""}`, w); b.type = "button"; b.addEventListener("click", () => { day = i; draw(); }); return b; });
      tabs.append(...tb); body.append(tabs);
      const meals = (D.plan.days[day] ||= []);
      const dayTot = make("p", "food-total");
      const upd = () => { const t = meals.reduce((a, m) => ({ cal: a.cal + (m.cal || 0), p: a.p + (m.p || 0) }), { cal: 0, p: 0 }); dayTot.textContent = `${WEEKDAYS[day]}: ${n0(t.cal)} cal · ${n0(t.p)} g protein (target ${n0(D.cal)} / ${n0(D.protein)} g)`; };
      body.append(dayTot);
      meals.forEach((m, i) => {
        const card = make("div", "food-item");
        const top = make("div", "food-item-top");
        const ms = make("select", "field cn-meal"); for (const x of MEALS) ms.append(new Option(x, x)); ms.value = MEALS.includes(m.meal) ? m.meal : "Snack"; ms.addEventListener("change", () => (m.meal = ms.value)); ms.setAttribute("aria-label", "Meal");
        const nm = make("input", "field"); nm.value = m.name; nm.maxLength = 60; nm.setAttribute("aria-label", "Meal name"); nm.addEventListener("input", () => (m.name = nm.value));
        const x = make("button", "link-btn", "✕"); x.type = "button"; x.setAttribute("aria-label", "Remove meal"); x.addEventListener("click", () => { meals.splice(i, 1); draw(); });
        top.append(ms, nm, x);
        const what = make("textarea", "field cn-what"); what.rows = 2; what.value = mealWhat(m); what.maxLength = 300; what.setAttribute("aria-label", "What's in it");
        what.addEventListener("input", () => { m.text = what.value; delete m.items; });
        const nums = make("div", "food-nums");
        for (const [k, l] of [["cal", "Calories"], ["p", "Protein g"], ["c", "Carbs g"], ["f", "Fat g"]]) {
          const lab = make("label", "food-num"); const inp = make("input", "field"); inp.type = "number"; inp.min = "0"; inp.value = m[k] || 0;
          inp.addEventListener("input", () => { m[k] = Math.max(0, Math.round(Number(inp.value) || 0)); upd(); }); lab.append(make("span", "", l), inp); nums.append(lab);
        }
        card.append(top, what, nums); body.append(card);
      });
      upd();
      const add = make("button", "link-btn", "+ Add a meal"); add.type = "button"; add.addEventListener("click", () => { meals.push({ meal: "Snack", name: "New meal", text: "", cal: 0, p: 0, c: 0, f: 0 }); draw(); });
      const copy = make("button", "link-btn", `Copy ${WEEKDAYS[day]} to every day`); copy.type = "button"; copy.style.marginLeft = "14px";
      copy.addEventListener("click", () => { if (!confirm(`Replace every other day with ${WEEKDAYS[day]}'s meals?`)) return; D.plan.days = D.plan.days.map((_, i) => (i === day ? meals : JSON.parse(JSON.stringify(meals)))); draw(); });
      body.append(add, copy);
      const send = make("button", "btn gold block", `Send to ${client.display_name}`); send.type = "button"; send.style.marginTop = "14px";
      send.addEventListener("click", async () => {
        if (!D.name.trim()) { showNotice("Give the plan a name."); return; }
        if (D.cal < 800 || D.cal > 6000) { showNotice("Calories should be between 800 and 6,000."); return; }
        send.disabled = true;
        const { error } = await supabaseClient.rpc("coach_set_client_plan", { p_user: client.user_id, p_plan_name: D.name.trim(), p_mode: D.mode, p_cal: D.cal, p_protein: D.protein, p_plan: D.plan, p_note: D.note });
        send.disabled = false;
        if (error) { showNotice(`Couldn't send: ${error.message}`); return; }
        showNotice(`Plan sent to ${client.display_name} ✅`); void openCoachNutrition();
      });
      const tpl = make("button", "btn ghost block", "⭐ Save as my template"); tpl.type = "button"; tpl.style.marginTop = "10px";
      tpl.addEventListener("click", async () => {
        const name = prompt("Template name", D.name); if (!name?.trim()) return;
        const { error } = await supabaseClient.from("nn_meal_templates").insert({ name: name.trim().slice(0, 60), mode: D.mode, cal: D.cal, protein: D.protein, plan: D.plan });
        showNotice(error ? `Couldn't save the template: ${error.message}` : `Saved "${name.trim()}" to your templates ⭐`);
      });
      body.append(send, tpl);
    }
    draw();
    openModal({ title: `🥗 ${client.display_name}'s meal plan`, body: [wrap], actions: [{ label: "Back", cls: "btn ghost", run: () => void openCoachNutrition() }] });
  }

  // ------------------------------------------------------------------ Direct messages with COACH
  // Only clients the coach turns on (supabase-coach-messages.sql) see "Message COACH". Nobody else can read a conversation.
  const DM = { allowed: false, unread: 0, messages: [], coachUnread: 0 };
  function dmDot() {
    const tab = document.querySelector('.tab[data-view="coach"]'); if (!tab) return;
    const n = DM.unread + DM.coachUnread;
    tab.classList.toggle("has-dot", n > 0);
    const b = $("coach-dms"); if (b) b.textContent = DM.coachUnread ? `💬 Messages (${DM.coachUnread})` : "💬 Messages";
  }
  async function fetchDM(notify) {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_dm");
    if (!error && data) {
      const before = DM.unread;
      DM.allowed = Boolean(data.allowed); DM.unread = Number(data.unread) || 0; DM.messages = data.messages || [];
      if (notify && DM.unread > before) showNotice("💬 New message from COACH. It's on the Coach tab.");
    }
    if (T().coach) { const r = await supabaseClient.rpc("coach_dm_unread"); if (!r.error) DM.coachUnread = Number(r.data) || 0; }
    renderDMCard(); dmDot();
  }
  function renderDMCard() {
    const el = $("dm-card"); if (!el) return;
    el.hidden = !DM.allowed; if (!DM.allowed) return;
    el.replaceChildren();
    const txt = make("div");
    txt.append(make("h2", "", "💬 Message COACH"), make("p", "sub", DM.unread ? `${plural(DM.unread, "new message")} from COACH` : "Send COACH a message. COACH replies here, usually within a day."));
    const b = make("button", "btn gold", DM.unread ? "Read" : "Open"); b.type = "button"; b.addEventListener("click", () => openDMThread(null));
    el.append(txt, b);
  }
  // One chat screen for both sides. member = null for the client; { user_id, display_name } for the coach.
  async function openDMThread(member) {
    const wrap = make("div", "dm-thread");
    const log = make("div", "chat-log dm-log"); log.setAttribute("role", "log"); log.setAttribute("aria-live", "polite");
    const form = make("form", "dm-form");
    const input = make("textarea", "field"); input.rows = 2; input.maxLength = 1000; input.placeholder = member ? `Reply to ${member.display_name}` : "Type a message to COACH";
    input.setAttribute("aria-label", "Message");
    const send = make("button", "btn gold", "Send"); send.type = "submit";
    form.append(input, send);
    wrap.append(log, form);
    if (!member) wrap.append(make("p", "sub", "For emergencies, call 911. Messages are private between you and COACH."));
    let last = "";
    const draw = (msgs) => {
      const sig = JSON.stringify(msgs.map((m) => m.id)); if (sig === last) return; last = sig;
      log.replaceChildren();
      if (!msgs.length) log.append(make("p", "sub", member ? "No messages yet. Say hi!" : "No messages yet. Say hi to COACH!"));
      for (const m of msgs) {
        const mine = member ? m.from_coach : !m.from_coach;
        const d = make("div", `msg ${mine ? "user" : "assistant"}`);
        const when = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(m.at));
        d.append(make("small", "", `${mine ? "You" : member ? member.display_name : "COACH"} · ${when}`), document.createTextNode(m.body));
        log.append(d);
      }
      log.scrollTop = log.scrollHeight;
    };
    const load = async () => {
      if (member) { const { data, error } = await supabaseClient.rpc("coach_dm_thread", { p_user: member.user_id }); if (!error) draw(data || []); }
      else { await supabaseClient.rpc("read_dm"); await fetchDM(false); draw(DM.messages); }
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const body = input.value.trim(); if (!body) return;
      send.disabled = true;
      const { error } = member ? await supabaseClient.rpc("coach_send_dm", { p_user: member.user_id, p_body: body }) : await supabaseClient.rpc("send_dm", { p_body: body });
      send.disabled = false;
      if (error) { showNotice(error.message || "Couldn't send. Check your internet and try again."); return; }
      input.value = ""; void load();
      // Ping the other person's phone (if they turned on notifications).
      void supabaseClient.functions.invoke("push-reminders", { body: { action: "dm" } }).catch(() => {});
    });
    openModal({ title: member ? `💬 ${member.display_name}` : "💬 COACH", body: [wrap], actions: member ? [{ label: "Back", cls: "btn ghost", run: () => void openCoachDMs() }] : [{ label: "Close", cls: "btn ghost" }] });
    await load();
    // Check for replies every 15 seconds while this screen is open.
    const timer = setInterval(() => { if ($("modal").hidden || !document.body.contains(log)) { clearInterval(timer); void fetchDM(false); return; } void load(); }, 15000);
  }
  // Coach: Train > Coach tools > Messages. Pick who can message you, and read / reply.
  async function openCoachDMs() {
    const box = make("div", "cn-coach");
    box.append(make("p", "sub", "Only the clients you turn on here can message you. Everyone else won't see the button."));
    const list = make("ul", "ch-coach-list"); list.append(make("li", "sub", "Loading…"));
    const addRow = make("form", "add-row dm-add");
    const who = make("select", "field"); who.setAttribute("aria-label", "Member"); who.append(new Option("Loading…", ""));
    const on = make("button", "btn small gold", "Turn on"); on.type = "submit";
    addRow.append(who, on);
    box.append(make("h3", "", "Let someone message you"), addRow, make("h3", "", "Clients who can message you"), list);
    openModal({ title: "💬 Messages", body: box, actions: [{ label: "Done", cls: "btn ghost" }] });
    const load = async () => {
      const { data, error } = await supabaseClient.rpc("coach_dm_people");
      list.replaceChildren();
      if (error) { list.append(make("li", "sub", "Messages aren't set up yet. Run supabase-coach-messages.sql in Supabase.")); who.replaceChildren(new Option("—", "")); return; }
      const allowed = data.filter((r) => r.allowed), others = data.filter((r) => !r.allowed);
      who.replaceChildren(new Option(others.length ? "Pick a member" : "No other members", ""), ...others.map((r) => new Option(r.display_name, r.user_id)));
      if (!allowed.length) list.append(make("li", "sub", "Nobody yet. Pick a member above and tap Turn on."));
      for (const r of allowed) {
        const li = make("li");
        li.append(make("b", "", `${r.display_name}${r.unread ? ` · ${r.unread} new` : ""}`));
        li.append(make("span", "sub", r.last_body ? `"${r.last_body.slice(0, 80)}${r.last_body.length > 80 ? "…" : ""}"` : "No messages yet"));
        const open = make("button", "btn small gold", r.unread ? "Read" : "Open"); open.type = "button"; open.addEventListener("click", () => void openDMThread(r));
        const off = make("button", "link-btn", "Turn off"); off.type = "button"; off.style.marginLeft = "12px";
        off.addEventListener("click", async () => { if (!confirm(`Stop ${r.display_name} from messaging you? Old messages stay here.`)) return; await supabaseClient.rpc("coach_dm_allow", { p_user: r.user_id, p_on: false }); void load(); });
        li.append(open, off); list.append(li);
      }
    };
    addRow.addEventListener("submit", async (e) => {
      e.preventDefault(); if (!who.value) { showNotice("Pick a member first."); return; }
      const name = who.selectedOptions[0].textContent;
      const { error } = await supabaseClient.rpc("coach_dm_allow", { p_user: who.value, p_on: true });
      if (error) { showNotice(error.message); return; }
      showNotice(`${name} can now message you. They'll see "Message COACH" on their Coach tab.`); void load();
    });
    await load(); void fetchDM(false);
  }

  function renderBody() {
    renderFoodPanel();
    const B = state.body, E = bodyEntries(), W = E.filter((e) => e.kg), F = E.filter((e) => e.bf);
    if (!$("body-date").value) $("body-date").value = today();
    $("body-date").max = today();
    document.querySelectorAll("#body-unit .opt").forEach((o) => o.classList.toggle("on", o.dataset.unit === B.unit));
    document.querySelectorAll("#body-goal .opt").forEach((o) => o.classList.toggle("on", o.dataset.goal === B.goal));
    $("body-weight-lbl").textContent = `Weight (${B.unit})`;
    $("body-target-lbl").textContent = `Goal weight (${B.unit}, optional)`;
    $("body-target-row").hidden = B.goal === "maintain";
    if (document.activeElement !== $("body-target")) $("body-target").value = B.target ?? "";
    const stats = $("body-stats"); stats.replaceChildren();
    const stat = (v, l, cls = "") => { const d = make("div", `stat ${cls}`); d.append(make("b", "", v), make("span", "", l)); stats.append(d); };
    if (W.length) {
      const ch = toUnit(W[W.length - 1].kg) - toUnit(W[0].kg);
      stat(fmtW(W[W.length - 1].kg), "now");
      stat(`${ch > 0 ? "+" : ""}${ch.toFixed(1).replace(/\.0$/, "")} ${B.unit}`, "since start", (B.goal === "lose" ? ch < 0 : B.goal === "gain" ? ch > 0 : Math.abs(ch) < 2) && W.length > 1 ? "good" : "");
    }
    if (F.length) {
      const ch = F[F.length - 1].bf - F[0].bf;
      stat(`${F[F.length - 1].bf}%`, "body fat");
      if (F.length > 1) stat(`${ch > 0 ? "+" : ""}${ch.toFixed(1).replace(/\.0$/, "")}%`, "body fat change", ch < 0 ? "good" : "");
    }
    $("body-empty").hidden = E.length > 0;
    const wc = $("body-weight-chart"); wc.replaceChildren();
    if (W.length) wc.append(make("h3", "", "Weight"), lineChart(W.map((e) => ({ d: e.d, v: +toUnit(e.kg).toFixed(1) })), { unit: B.unit, target: B.goal !== "maintain" && B.target ? +B.target : null }));
    const fc = $("body-fat-chart"); fc.replaceChildren();
    if (F.length) fc.append(make("h3", "", "Body fat %"), lineChart(F.map((e) => ({ d: e.d, v: e.bf })), { unit: "%" }));
    // wins
    const wins = bodyWins();
    for (const id of ["body-wins", "rewards-body-wins"]) {
      const ul = $(id); if (!ul) continue; ul.replaceChildren();
      wins.forEach((w) => { const li = make("li", "body-win"); li.append(make("b", "", w.name), make("span", "", w.desc)); ul.append(li); });
    }
    $("rewards-body").hidden = !wins.length;
    $("body-wins-empty").hidden = wins.length > 0;
    // history
    const hist = $("body-history"); hist.replaceChildren();
    [...E].reverse().slice(0, 30).forEach((e) => {
      const li = make("li");
      li.append(make("span", "", fmtDay(e.d, { weekday: "short", month: "short", day: "numeric" })),
        make("b", "", [e.kg ? fmtW(e.kg) : null, e.bf ? `${e.bf}% fat` : null].filter(Boolean).join(" · ")));
      const rm = make("button", "link-btn", "Delete"); rm.type = "button";
      rm.addEventListener("click", () => { state.body.entries = state.body.entries.filter((x) => x !== e); save(); renderBody(); });
      li.append(rm); hist.append(li);
    });
  }

  function saveBodyEntry(ev) {
    ev.preventDefault();
    const d = $("body-date").value || today();
    const wRaw = parseFloat($("body-weight").value), fRaw = parseFloat($("body-fat").value);
    const w = Number.isFinite(wRaw) ? wRaw : null, f = Number.isFinite(fRaw) ? fRaw : null;
    if (w === null && f === null) { showNotice("Add your weight, your body fat, or both."); return; }
    const maxW = state.body.unit === "kg" ? 400 : 900, minW = state.body.unit === "kg" ? 20 : 45;
    if (w !== null && (w < minW || w > maxW)) { showNotice(`That weight looks off. Enter it in ${state.body.unit}.`); return; }
    if (f !== null && (f < 2 || f > 70)) { showNotice("Body fat should be between 2% and 70%."); return; }
    if (d > today()) { showNotice("You can't log a future day."); return; }
    const before = new Set(bodyWins().map((x) => x.id));
    const existing = state.body.entries.find((e) => e.d === d);
    const entry = existing || { d };
    delete entry.hk; // typed in by hand: Apple Health won't overwrite it
    if (w !== null) entry.kg = +fromUnit(w).toFixed(2);
    if (f !== null) entry.bf = Math.round(f * 10) / 10;
    if (!existing) state.body.entries.push(entry);
    save();
    $("body-weight").value = ""; $("body-fat").value = ""; $("body-date").value = today();
    renderBody();
    const fresh = bodyWins().filter((x) => !before.has(x.id) && !state.body.seenWins.includes(x.id));
    state.body.seenWins.push(...fresh.map((x) => x.id)); save();
    if (fresh.length) {
      sfx.badge();
      openModal({ title: fresh.length > 1 ? "New body wins!" : "New body win!", viking: true,
        body: fresh.map((x) => { const p = make("p", ""); p.append(make("b", "", x.name), document.createTextNode(` · ${x.desc}`)); return p; }),
        actions: [{ label: "Keep going", cls: "btn" }], onOpen: (v) => setTimeout(() => v?.celebrate(), 250) });
    } else {
      say("Logged. What gets measured gets conquered.");
    }
  }

  $("body-form").addEventListener("submit", saveBodyEntry);
  document.querySelectorAll("#body-unit .opt").forEach((o) => o.addEventListener("click", () => {
    if (state.body.target) state.body.target = +(o.dataset.unit === "kg" ? state.body.target * KG_PER_LB : state.body.target / KG_PER_LB).toFixed(1);
    state.body.unit = o.dataset.unit; save(); renderBody();
  }));
  document.querySelectorAll("#body-goal .opt").forEach((o) => o.addEventListener("click", () => { state.body.goal = o.dataset.goal; save(); renderBody(); }));
  $("body-target").addEventListener("change", (e) => { const v = parseFloat(e.target.value); state.body.target = Number.isFinite(v) && v > 0 ? v : null; save(); renderBody(); });

  // ---------------------------------------------------------------- wiring
  $("habit-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("habit-name"), name = input.value.trim();
    if (!name) return;
    state.habits.push({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, name, category: $("habit-category").value, streak: 0, lastCompletedDate: null });
    input.value = ""; save(); refresh(); input.focus();
  });
  $("task-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("task-name"), name = input.value.trim();
    if (!name) return;
    state.tasks.push({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, name, priority: $("task-priority").value, category: $("task-category").value, completed: false, added: today() });
    input.value = ""; save(); refresh(); input.focus();
  });
  // "Sick or freeze days": sick today (freeze now), or plan freeze days ahead (vacation, travel).
  // The freeze planner lives in a hidden holder and moves into the pop-up while it's open.
  var freezeHolder = make("div"); freezeHolder.hidden = true; document.body.append(freezeHolder);
  if ($("freeze-panel")) freezeHolder.append($("freeze-panel"));
  function openFreezeDays() {
    const t = today(), frozen = isFrozen(t), perfect = isPerfect(t);
    const box = make("div", "freeze-choose");
    box.append(make("p", "sub", `You have ${plural(freezesLeft(), "freeze day")} left this year. A freeze day keeps your streak safe.`));
    const sick = make("button", "btn ice block freeze-choice");
    sick.type = "button";
    sick.innerHTML = frozen ? "<b>Unfreeze today</b><small>I'm feeling better and want to do my habits</small>" : "<b>🤒 I'm sick today</b><small>Freeze today right now</small>";
    sick.disabled = perfect && !frozen;
    if (perfect && !frozen) sick.innerHTML = "<b>Today is already done ✅</b><small>No need to freeze it</small>";
    sick.addEventListener("click", () => { $("modal").hidden = true; setTimeout(toggleFreezeToday, 50); });
    const plan = make("button", "btn block freeze-choice ghost");
    plan.type = "button"; plan.innerHTML = "<b>📅 Plan freeze days</b><small>Vacation, travel or a busy week ahead</small>";
    plan.addEventListener("click", () => {
      box.replaceChildren($("freeze-panel"));
      $("freeze-panel").querySelector("h2").hidden = true;
      if (!$("freeze-start").value) { $("freeze-start").value = addDays(t, 1); $("freeze-end").value = addDays(t, 1); }
      $("freeze-start").min = t; $("freeze-end").min = $("freeze-start").value;
    });
    box.append(sick, plan);
    openModal({ title: "Sick or freeze days ❄️", body: box, actions: [{ label: "Done", cls: "btn ghost" }] });
  }
  $("use-freeze-today").addEventListener("click", openFreezeDays);
  $("open-goals").addEventListener("click", openGoals);
  $("goal-setup-btn").addEventListener("click", openGoals);
  $("note-reminder-btn").addEventListener("click", () => { state.noteSeen = today(); save(); refresh(); });
  $("checkin-due-btn").addEventListener("click", () => { const c = dueCheckin(); if (c) openCheckin(c); });
  $("freeze-form").addEventListener("submit", planFreeze);
  $("freeze-start").addEventListener("change", () => { $("freeze-end").min = $("freeze-start").value; if (!$("freeze-end").value || $("freeze-end").value < $("freeze-start").value) $("freeze-end").value = $("freeze-start").value; });
  $("auto-freeze").addEventListener("change", (e) => { state.settings.autoFreeze = e.target.checked; save(); });

  $("open-settings").addEventListener("click", () => {
    $("reminders-on").checked = state.settings.reminders; $("reminder-time").value = state.settings.reminderTime; $("sound-on").checked = state.settings.sound; $("steps-on").checked = !STEPS().hideCard; $("compact-on").checked = !!state.settings.compact;
    renderNotifyStatus(); renderWeekSettings(); renderAccountBox(); $("settings").hidden = false;
    if (LN) void nativePermission().then(renderNotifyStatus); $("close-settings").focus();
  });
  // Settings > Your account: manage/cancel membership, sign out, delete account, all in one obvious place.
  function renderAccountBox() {
    const box = $("acct-box"); box.hidden = !(supabaseClient && currentUser);
    if (box.hidden) return;
    const coach = Boolean(state.access?.coach);
    $("acct-who").textContent = `Signed in${currentDisplayName ? ` as ${currentDisplayName}` : ""}.${coach ? " Coach account: free forever." : ""}`;
    $("acct-manage").hidden = coach;
    $("acct-manage-note").textContent = coach ? "" : CAN_BUY ? "Change your card, see receipts or cancel anytime. Cancel during the free trial and you won't be charged." : "Memberships are managed on our website: sign in there, then Settings > Your account.";
    $("acct-delete").hidden = coach;
  }
  $("acct-manage").addEventListener("click", async () => {
    if (!CAN_BUY) { const a = make("a"); a.href = "https://nonnegotiablesapp.com"; a.target = "_blank"; a.rel = "noopener"; document.body.append(a); a.click(); a.remove(); return; }
    const r = await payRequest({ action: "portal" });
    if (r.url) { location.href = r.url; return; }
    showNotice(/No subscriptions/.test(r.error || "") ? "There's no paid membership on this account (free code or coach access), so there's nothing to cancel." : r.error);
  });
  $("acct-signout").addEventListener("click", () => { $("settings").hidden = true; void signOut(); });
  $("acct-delete").addEventListener("click", () => { $("settings").hidden = true; askDeleteAccount(); });
  function renderWeekSettings() {
    const t = today(), tomorrow = addDays(t, 1);
    const pending = requiredDaysOn(tomorrow), now = requiredDaysOn(t);
    $("week-days").replaceChildren(weekChips(pending, (d) => {
      const from = setWeek(d);
      $("week-note").textContent = from === t ? `Required: ${weekText(d)}.` : `Saved. Starting tomorrow: ${weekText(d)}.`;
    }));
    $("week-note").textContent = weekText(pending) === weekText(now) ? `Required: ${weekText(now)}. Changes start tomorrow.` : `Today: ${weekText(now)}. Starting tomorrow: ${weekText(pending)}.`;
  }
  $("close-settings").addEventListener("click", () => ($("settings").hidden = true));
  $("settings").addEventListener("click", (e) => { if (e.target.id === "settings") $("settings").hidden = true; });
  $("reminders-on").addEventListener("change", (e) => { state.settings.reminders = e.target.checked; save(); renderReminder(); scheduleNative(); schedulePush(); });
  $("reminder-time").addEventListener("change", (e) => { state.settings.reminderTime = e.target.value || "19:00"; save(); renderReminder(); scheduleNative(); schedulePush(); });
  $("sound-on").addEventListener("change", (e) => { state.settings.sound = e.target.checked; save(); });
  // Compact view: smaller Viking, tighter cards, two habits per row, so more fits on a phone screen.
  // The challenge card sits under the 8 non-negotiables so the list starts on the first screen.
  // Cards that come and go (check-in, note to self, Apple Health, the challenge) sit under the list too.
  if ($("nn-list")) { let after = $("nn-list"); for (const id of ["food-card", "steps-card", "checkin-due", "note-reminder", "health-card", "challenge-card"]) { const el = $(id); if (el) { after.after(el); after = el; } } }
  const applyCompact = () => document.body.classList.toggle("compact", !!state.settings.compact);
  $("steps-on").addEventListener("change", (e) => { STEPS().hideCard = !e.target.checked; save(); refresh(); });
  $("compact-on").addEventListener("change", (e) => { state.settings.compact = e.target.checked; save(); applyCompact(); });
  applyCompact();
  $("enable-notifications").addEventListener("click", () => void enableNotifications());
  async function enableNotifications() {
    if (LN) { await askNativePermission(); $("reminders-on").checked = state.settings.reminders; renderNotifyStatus(); return; }
    const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const homeSteps = ["On iPhone, notifications only work from the home-screen app:", "1. Open nonnegotiablesapp.com in Safari.", "2. Tap the Share button (square with an arrow), then Add to Home Screen.", "3. Open Non Negotiables from your home screen, sign in, and tap this button again."];
    if (iPhone && !navigator.standalone) { openModal({ title: "Add the app to your home screen first", body: homeSteps }); return; }
    if (!("Notification" in window) || !PUSH_OK) { openModal({ title: "Notifications aren't available here", body: iPhone ? homeSteps : ["This browser can't show notifications. Try Chrome, Safari or Edge."] }); return; }
    let p = "default";
    try { p = await Notification.requestPermission(); } catch (e) { console.warn(e); }
    if (p === "granted") {
      state.settings.reminders = true; $("reminders-on").checked = true; save();
      syncPush.err = "";
      if (await syncPush(true)) {
        void supabaseClient.functions.invoke("push-reminders", { body: { action: "test" } }).catch(() => {});
        showNotice("Notifications are on ✅ You'll get a test notification in a moment.");
      } else openModal({ title: "Almost there", body: ["Notifications are allowed on this device, but we couldn't connect them to your account.", currentUser ? "Check your internet, then tap the button again." : "Sign in first, then tap the button again.", syncPush.err ? `Details: ${syncPush.err}` : ""] });
    } else if (p === "denied") {
      openModal({ title: "Notifications are blocked", body: iPhone ? ["Turn them on in your iPhone's Settings → Notifications → Non Negotiables → Allow Notifications.", "Then come back and tap this button again."] : ["Click the lock or settings icon next to the web address, allow Notifications, then tap this button again."] });
    } else showNotice("No problem. Tap the button again anytime to turn notifications on.");
    renderNotifyStatus();
  }

  // ---------------------------------------------------------------- train: workouts and cardio (Workout programs add-on)
  const TRAIN_PRICE = 100;
  const MOVEMENTS = ["Back Squat", "Front Squat", "Deadlift", "Romanian Deadlift", "Bench Press", "Incline Bench Press", "Overhead Press",
    "Push Press", "Barbell Row", "Pull-up", "Chin-up", "Dip", "Push-up", "Power Clean", "Clean and Jerk", "Snatch", "Thruster",
    "Hip Thrust", "Walking Lunge", "Bulgarian Split Squat", "Dumbbell Bench Press", "Dumbbell Shoulder Press", "Kettlebell Swing",
    "Goblet Squat", "Lat Pulldown", "Leg Press", "Bicep Curl", "Tricep Extension", "Wall Ball", "Box Jump"];
  const MACHINES = [
    { id: "row", name: "Rower", per: 500 }, { id: "ski", name: "SkiErg", per: 500 }, { id: "bikeerg", name: "BikeErg", per: 1000 },
    { id: "airbike", name: "Air bike (Assault / Echo)", per: 1000 }, { id: "run", name: "Run", per: 1000 }, { id: "other", name: "Other cardio", per: 1000 }];
  const machineOf = (id) => MACHINES.find((m) => m.id === id) || MACHINES[MACHINES.length - 1];
  const T = () => (state.train ||= { access: { ok: false, checked: null }, lifts: [], cardio: [], mode: "program", promo: null });
  const e1rm = (kg, reps) => (reps <= 1 ? kg : kg * (1 + reps / 30));
  const moveKey = (s) => s.trim().toLowerCase().replace(/\s+/g, " ");
  const fmtSecs = (s) => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };
  // Times can be typed with or without colons: "8:36", "836" (8:36), "1:02:30", "10230" (1:02:30), "8" (8 minutes).
  const parseTime = (v) => {
    let t = String(v).trim().replace(/[.,;\s]/g, ":");
    if (/^\d+$/.test(t)) t = t.length <= 2 ? `${t}:00` : t.length <= 4 ? `${t.slice(0, -2)}:${t.slice(-2)}` : `${t.slice(0, -4)}:${t.slice(-4, -2)}:${t.slice(-2)}`;
    const p = t.split(":").map(Number);
    if (!p.length || p.length > 3 || p.some((n) => !Number.isFinite(n) || n < 0) || p.slice(1).some((n) => n >= 60)) return null;
    return p.reduce((a, n) => a * 60 + n, 0) || null;
  };
  // Time entry as three small boxes (hr, min, sec), so nobody has to type colons. The original input stays,
  // hidden, and always holds the time as h:mm:ss or m:ss for the code that reads it. Returns the wrapper to show.
  function timeBox(input) {
    const wrap = make("div", "time-split");
    const box = (ph, max) => { const x = make("input", "field"); x.type = "number"; x.inputMode = "numeric"; x.min = "0"; x.max = String(max); x.placeholder = ph; x.setAttribute("aria-label", ph === "hr" ? "Hours" : ph === "min" ? "Minutes" : "Seconds"); return x; };
    const h = box("hr", 99), m = box("min", 999), sec = box("sec", 59);
    const fill = () => {
      const p = String(input.value || "").split(":").map(Number);
      const [hh, mm, ss] = p.length === 3 ? p : p.length === 2 ? [0, p[0], p[1]] : [0, 0, 0];
      h.value = hh || ""; m.value = input.value ? String(mm || 0) : ""; sec.value = input.value ? String(ss || 0) : "";
    };
    const sync = () => {
      if (!h.value && !m.value && !sec.value) { input.value = ""; return; }
      const hh = Math.max(0, Math.floor(Number(h.value) || 0)), mm = Math.max(0, Math.floor(Number(m.value) || 0)), ss = Math.max(0, Math.floor(Number(sec.value) || 0));
      input.value = hh ? `${hh}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}` : `${mm}:${String(ss).padStart(2, "0")}`;
    };
    for (const x of [h, m, sec]) x.addEventListener("input", sync);
    input.hidden = true; input.tabIndex = -1;
    input.addEventListener("timebox-refresh", fill);
    if (input.parentNode) input.replaceWith(wrap);
    const lbl = (t) => make("span", "time-unit", t);
    wrap.append(input, h, lbl("hr"), m, lbl("min"), sec, lbl("sec"));
    fill();
    return wrap;
  }
  const fmtDist = (m) => (m >= 1000 ? `${(m / 1000).toFixed(2).replace(/\.?0+$/, "")} km` : `${Math.round(m)} m`);
  // Program cardio can be set and logged in meters, kilometers, miles or calories.
  const CARDIO_UNITS = { m: "Meters", km: "Kilometers", mi: "Miles", cal: "Calories" };
  const toMeters = (v, u) => (u === "km" ? v * 1000 : u === "mi" ? v * 1609.344 : v);
  const fromMeters = (m, u) => (u === "km" ? m / 1000 : u === "mi" ? m / 1609.344 : m);
  const trimNum = (n) => String(Math.round(n * 100) / 100);
  const fmtDistIn = (m, u) => (u === "mi" ? `${trimNum(m / 1609.344)} mi` : u === "km" ? `${trimNum(m / 1000)} km` : fmtDist(m));
  const hasTrain = () => Boolean(T().access.ok && T().access.checked && Date.now() - Date.parse(T().access.checked) < 7 * 864e5);

  async function checkTrainAccess() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_train_access");
    if (error) { console.warn("Train access check failed:", error.message); return; }
    T().access = { ok: data === true, checked: new Date().toISOString() }; save(); renderTrain();
    if (data === true) { void checkCoach(); void fetchPrograms().then(sendProgramResults); }
  }

  // Best numbers for one movement, from entries before (and not including) `skip`.
  function liftBests(key, skip) {
    const b = { kg: 0, e1: 0, reps: 0, vol: 0, n: 0 };
    for (const e of T().lifts) {
      if (e === skip || moveKey(e.move) !== key) continue;
      b.n++; let vol = 0;
      for (const s of e.sets) { b.kg = Math.max(b.kg, s.kg); b.reps = Math.max(b.reps, s.r); if (s.r <= 12) b.e1 = Math.max(b.e1, e1rm(s.kg, s.r)); vol += s.kg * s.r; }
      b.vol = Math.max(b.vol, vol);
    }
    return b;
  }
  function liftPRs(entry) {
    const key = moveKey(entry.move), old = liftBests(key, entry), out = [];
    if (!old.n) return { first: true, prs: [] };
    const top = Math.max(...entry.sets.map((s) => s.kg)), reps = Math.max(...entry.sets.map((s) => s.r));
    const e1 = Math.max(0, ...entry.sets.filter((s) => s.r <= 12).map((s) => e1rm(s.kg, s.r)));
    const vol = entry.sets.reduce((a, s) => a + s.kg * s.r, 0);
    if (top > 0 && top > old.kg + 0.01) out.push(`Heaviest ${entry.move}: ${fmtW(top)} (was ${fmtW(old.kg)})`);
    else if (e1 > old.e1 + 0.01 && old.e1 > 0) out.push(`Estimated 1-rep max: ${fmtW(e1)} (was ${fmtW(old.e1)})`);
    if (top === 0 && reps > old.reps) out.push(`Most reps in a set: ${reps} (was ${old.reps})`);
    if (vol > old.vol + 0.01 && old.vol > 0 && !out.length) out.push(`Most volume in one session: ${fmtW(vol, 0)} (was ${fmtW(old.vol, 0)})`);
    return { first: false, prs: out };
  }
  function cardioBests(machine, skip) {
    const b = { pace: Infinity, m: 0, cal: 0, n: 0, times: {} };
    for (const c of T().cardio) {
      if (c === skip || c.machine !== machine) continue;
      b.n++;
      const per = machineOf(machine).per;
      if (c.m >= per / 2) b.pace = Math.min(b.pace, (c.s / c.m) * per);
      b.m = Math.max(b.m, c.m); b.cal = Math.max(b.cal, c.cal || 0);
      if (c.m) b.times[c.m] = Math.min(b.times[c.m] ?? Infinity, c.s);
    }
    return b;
  }
  function cardioPRs(c) {
    const old = cardioBests(c.machine, c), mc = machineOf(c.machine), out = [];
    if (!old.n) return { first: true, prs: [] };
    const pace = c.m >= mc.per / 2 ? (c.s / c.m) * mc.per : Infinity;
    if (c.m && old.times[c.m] !== undefined && c.s < old.times[c.m]) out.push(`Fastest ${fmtDist(c.m)}: ${fmtSecs(c.s)} (was ${fmtSecs(old.times[c.m])})`);
    else if (pace < old.pace) out.push(`Fastest pace: ${fmtSecs(pace)} per ${fmtDist(mc.per)} (was ${fmtSecs(old.pace)})`);
    if (c.m > old.m) out.push(`Longest distance: ${fmtDist(c.m)} (was ${fmtDist(old.m)})`);
    if ((c.cal || 0) > old.cal && old.cal > 0) out.push(`Most calories: ${c.cal} (was ${old.cal})`);
    return { first: false, prs: out };
  }
  function afterWorkout(title, res, isToday, activity) {
    const body = res.first ? ["First one logged. That's your starting line. Beat it next time!"] : res.prs.length ? res.prs.map((p) => `🏆 ${p}`) : ["Logged. Every rep counts. Keep stacking them."];
    const actions = [{ label: "Nice!", cls: res.prs.length ? "btn gold" : "btn" }];
    if (isToday && !isDone(today(), "required-be-active")) actions.unshift({ label: "Also check off Be active", cls: "btn moss", run: () => {
      (state.activity[today()] ||= []).push(activity); save();
      toggleHabit("required-be-active", document.querySelector('.quest[data-id="required-be-active"]') || document.body);
    } });
    openModal({ title: res.prs.length ? "New PR!" : title, body, viking: true, actions, onOpen: (v) => (res.prs.length ? v?.celebrate?.() : v?.cheer?.()) });
    if (res.prs.length) { sfx.perfect?.(); say(`New PR! ${res.prs[0]}. Odin is impressed.`); }
  }

  function setRow(r = "", w = "") {
    const row = make("div", "set-row");
    const n = make("span", "set-n");
    const reps = make("input", "field"); reps.type = "number"; reps.min = "1"; reps.max = "999"; reps.inputMode = "numeric"; reps.placeholder = "Reps"; reps.value = r; reps.setAttribute("aria-label", "Reps");
    const wt = make("input", "field"); wt.type = "number"; wt.min = "0"; wt.step = "0.5"; wt.inputMode = "decimal"; wt.placeholder = `Weight (${state.body.unit})`; wt.value = w; wt.setAttribute("aria-label", "Weight");
    const rm = make("button", "link-btn", "✕"); rm.type = "button"; rm.setAttribute("aria-label", "Remove set");
    rm.addEventListener("click", () => { if ($("lift-sets").children.length > 1) { row.remove(); numberSets(); } });
    row.append(n, reps, wt, rm);
    return row;
  }
  const numberSets = () => [...$("lift-sets").children].forEach((r, i) => (r.querySelector(".set-n").textContent = `Set ${i + 1}`));

  function saveLift(e) {
    e.preventDefault();
    const move = $("lift-move").value.trim().replace(/\s+/g, " ").slice(0, 40), d = $("lift-date").value || today();
    if (!move) { showNotice("Pick or type a movement."); return; }
    if (d > today()) { showNotice("You can't log a workout in the future."); return; }
    const sets = [];
    for (const row of $("lift-sets").children) {
      const [r, w] = row.querySelectorAll("input");
      if (!r.value && !w.value) continue;
      const reps = Math.round(Number(r.value)), wt = Number(w.value || 0);
      if (!(reps >= 1 && reps <= 999) || !(wt >= 0 && wt <= (state.body.unit === "kg" ? 600 : 1300))) { showNotice("Check your reps and weight."); return; }
      sets.push({ r: reps, kg: Math.round(fromUnit(wt) * 100) / 100 });
    }
    if (!sets.length) { showNotice("Add at least one set with reps."); return; }
    const entry = { id: `l${Date.now()}`, d, move, sets, ...($("lift-prog").checked ? { prog: true } : {}) };
    $("lift-prog").checked = false;
    T().lifts.push(entry); save();
    const res = liftPRs(entry);
    $("lift-sets").replaceChildren(setRow()); numberSets();
    T().chart = { kind: "lift", key: moveKey(move) };
    renderTrain();
    afterWorkout(`${move} logged`, res, d === today(), { type: "Gym", min: 30 });
  }
  function saveCardio(e) {
    e.preventDefault();
    const machine = $("cardio-machine").value, d = $("cardio-date").value || today();
    const dist = Number($("cardio-dist").value), unit = $("cardio-dist-unit").value, secs = parseTime($("cardio-time").value), cal = Math.round(Number($("cardio-cal").value || 0));
    if (d > today()) { showNotice("You can't log a workout in the future."); return; }
    const m = unit === "km" ? dist * 1000 : unit === "mi" ? dist * 1609.344 : dist;
    const calOnly = !$("cardio-dist").value && cal > 0;
    if (!calOnly && !(m >= 10 && m <= 400000)) { showNotice("Enter the distance, or just the calories."); return; }
    if (!secs || secs > 24 * 3600) { showNotice("Enter the time as minutes:seconds, e.g. 7:45."); return; }
    if (!(cal >= 0 && cal <= 9999)) { showNotice("Check the calories."); return; }
    const race = $("cardio-race").checked ? ($("cardio-race-name").value.trim().slice(0, 40) || "Race") : null;
    const c = { id: `c${Date.now()}`, d, machine, m: calOnly ? 0 : Math.round(m), s: secs, ...(!calOnly && unit !== "m" ? { u: unit } : {}), ...(cal ? { cal } : {}), ...(race ? { race } : {}), ...($("cardio-prog").checked ? { prog: true } : {}) };
    T().cardio.push(c); save();
    const res = cardioPRs(c);
    $("cardio-form").reset(); $("cardio-race-name").hidden = true; $("cardio-machine").value = machine; $("cardio-date").value = today();
    T().chart = { kind: "cardio", key: machine };
    renderTrain();
    afterWorkout(`${machineOf(machine).name} logged`, res, d === today(), { type: machine === "run" ? "Run" : machine === "row" || machine === "ski" ? "Other" : "Bike", min: Math.max(1, Math.round(secs / 60)) });
  }

  // Progress chart, bests and history for the picked movement or machine.
  function renderTrainProgress() {
    const S = T(), pick = $("train-pick"), box = $("train-chart"), stats = $("train-stats");
    const moves = [...new Map(S.lifts.map((e) => [moveKey(e.move), e.move])).entries()];
    const machines = [...new Set(S.cardio.map((c) => c.machine))];
    const opts = [...moves.map(([k, name]) => ({ v: `lift|${k}`, t: name })), ...machines.map((m) => ({ v: `cardio|${m}`, t: machineOf(m).name }))];
    pick.replaceChildren(...opts.map((o) => new Option(o.t, o.v)));
    $("train-progress").hidden = !opts.length;
    if (!opts.length) return;
    let cur = S.chart ? `${S.chart.kind}|${S.chart.key}` : opts[0].v;
    if (!opts.some((o) => o.v === cur)) cur = opts[0].v;
    pick.value = cur;
    const [kind, key] = cur.split("|");
    box.replaceChildren(); stats.replaceChildren();
    const stat = (v, l) => { const d = make("div", "stat"); d.append(make("b", "", v), make("span", "", l)); stats.append(d); };
    if (kind === "lift") {
      const list = S.lifts.filter((e) => moveKey(e.move) === key).sort((a, b) => (a.d < b.d ? -1 : 1));
      const byDay = {};
      for (const e of list) for (const s of e.sets) { const v = s.kg > 0 ? (s.r <= 12 ? e1rm(s.kg, s.r) : s.kg) : s.r; byDay[e.d] = Math.max(byDay[e.d] || 0, v); }
      const bw = list.every((e) => e.sets.every((s) => s.kg === 0));
      const pts = Object.entries(byDay).sort().map(([d, v]) => ({ d, v: bw ? v : Math.round(toUnit(v) * 10) / 10 }));
      const b = liftBests(key, null);
      if (bw) { stat(String(b.reps), "most reps"); } else { stat(fmtW(b.kg, 1), "heaviest"); stat(b.e1 ? fmtW(b.e1, 0) : "–", "est. 1-rep max"); }
      stat(String(b.n), "sessions");
      $("train-chart-title").textContent = bw ? "Most reps per session" : `Estimated 1-rep max (${state.body.unit})`;
      box.append(lineChart(pts, { unit: bw ? "reps" : state.body.unit }));
    } else {
      const mc = machineOf(key), list = S.cardio.filter((c) => c.machine === key && c.m >= mc.per / 2).sort((a, b) => (a.d < b.d ? -1 : 1));
      const byDay = {};
      for (const c of list) { const p = (c.s / c.m) * mc.per; byDay[c.d] = Math.min(byDay[c.d] ?? Infinity, p); }
      const pts = Object.entries(byDay).sort().map(([d, v]) => ({ d, v: Math.round(v) }));
      const b = cardioBests(key, null);
      stat(Number.isFinite(b.pace) ? fmtSecs(b.pace) : "–", `best pace /${fmtDist(mc.per)}`); stat(fmtDist(b.m), "longest"); stat(String(b.n), "sessions");
      $("train-chart-title").textContent = `Pace per ${fmtDist(mc.per)} in seconds (lower is faster)`;
      if (pts.length) box.append(lineChart(pts, { unit: "seconds" }));
    }
    // progressions: this month vs the month before
    const prog = $("train-prog"); prog.replaceChildren();
    const t = today(), a = addDays(t, -27), b0 = addDays(t, -55);
    for (const [k, name] of moves) {
      const best = (from, to) => Math.max(0, ...S.lifts.filter((e) => moveKey(e.move) === k && e.d >= from && e.d <= to).flatMap((e) => e.sets.filter((s) => s.kg > 0 && s.r <= 12).map((s) => e1rm(s.kg, s.r))));
      const now = best(a, t), before = best(b0, addDays(a, -1));
      if (now && before) { const pct = Math.round(((now - before) / before) * 100); prog.append(make("li", pct > 0 ? "up" : pct < 0 ? "down" : "", `${name}: ${pct > 0 ? "▲" : pct < 0 ? "▼" : "="} ${Math.abs(pct)}% est. 1-rep max vs last month`)); }
    }
    for (const m of machines) {
      const mc = machineOf(m);
      const best = (from, to) => Math.min(Infinity, ...S.cardio.filter((c) => c.machine === m && c.d >= from && c.d <= to && c.m >= mc.per / 2).map((c) => (c.s / c.m) * mc.per));
      const now = best(a, t), before = best(b0, addDays(a, -1));
      if (Number.isFinite(now) && Number.isFinite(before)) { const pct = Math.round(((before - now) / before) * 100); prog.append(make("li", pct > 0 ? "up" : pct < 0 ? "down" : "", `${mc.name}: ${pct > 0 ? "▲ faster" : pct < 0 ? "▼ slower" : "= same"} pace by ${Math.abs(pct)}% vs last month`)); }
    }
    $("train-prog-wrap").hidden = !prog.children.length;
  }
  function renderTrainHistory() {
    const S = T(), list = $("train-history"); list.replaceChildren();
    const all = [...S.lifts.map((e) => ({ ...e, kind: "lift", ref: e })), ...S.cardio.map((c) => ({ ...c, kind: "cardio", ref: c }))]
      .sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : b.id.localeCompare(a.id))).slice(0, 30);
    $("train-empty").hidden = all.length > 0;
    for (const e of all) {
      const li = make("li");
      const what = e.kind === "lift"
        ? `${e.move}: ${e.sets.map((s) => (s.kg ? `${s.r}×${toUnit(s.kg).toFixed(1).replace(/\.0$/, "")}` : `${s.r} reps`)).join(", ")}${e.sets.some((s) => s.kg) ? ` ${state.body.unit}` : ""}`
        : `${machineOf(e.machine).name}: ${e.m ? fmtDistIn(e.m, e.u) : `${e.cal} cal`} in ${fmtSecs(e.s)}${e.cal && e.m ? ` · ${e.cal} cal` : ""}`;
      const dateEl = make("span", "th-date", fmtDay(e.d, { weekday: "short", month: "short", day: "numeric" }));
      if (e.race) dateEl.append(make("span", "tag", `🏁 ${e.race}`));
      if (e.prog) dateEl.append(make("span", "tag", "Program"));
      li.append(dateEl, make("span", "th-what", what));
      const rm = make("button", "link-btn", "Delete"); rm.type = "button";
      rm.addEventListener("click", () => {
        if (e.kind === "lift") S.lifts = S.lifts.filter((x) => x !== e.ref); else S.cardio = S.cardio.filter((x) => x !== e.ref);
        save(); renderTrain();
      });
      li.append(rm); list.append(li);
    }
  }
  function renderTrainLocked() {
    const S = T(), signedIn = Boolean(currentUser);
    $("train-price").textContent = S.promo ? `$${(S.promo.cents / 100).toFixed(0)}/month` : `$${TRAIN_PRICE}/month`;
    const off = S.promo ? Math.round(100 - S.promo.cents / TRAIN_PRICE) : 0;
    $("train-price-note").textContent = S.promo ? `Promo ${S.promo.code}: ${off > 0 ? `${off}% off $${TRAIN_PRICE}` : "applied"}. On top of your app membership. Cancel anytime.` : "Monthly add-on. Cancel anytime.";
    $("train-signin").hidden = signedIn;
    $("train-buy").hidden = !signedIn; $("train-promo-form").hidden = !signedIn; $("train-promo-label").hidden = !signedIn; $("train-recheck").hidden = !signedIn;
    const want = !CAN_BUY && state.interest.programs && !state.interest.programs.removed;
    $("train-buy").textContent = want ? "You're on the list ✓" : `Unlock for ${$("train-price").textContent}`;
    $("train-buy").disabled = Boolean(want);
  }
  function renderTrain() {
    if (!$("view-train")) return;
    // Everyone can log lifts and cardio and see their progress. Personalized programming (Program) is the paid add-on.
    const S = T(), paid = hasTrain();
    if (!paid && S.mode === "program" && !S.modeChosen) S.mode = "lift";
    $("train-open").hidden = false;
    if ($("train-locked").parentNode !== $("train-open")) $("program-box").after($("train-locked"));
    $("train-locked").hidden = !(S.mode === "program" && !paid);
    if (!paid) renderTrainLocked();
    document.querySelectorAll("#train-mode .opt").forEach((o) => o.classList.toggle("on", o.dataset.mode === S.mode));
    document.querySelectorAll("#train-unit .opt").forEach((o) => o.classList.toggle("on", o.dataset.unit === state.body.unit));
    $("lift-form").hidden = S.mode !== "lift"; $("cardio-form").hidden = S.mode !== "cardio"; $("program-box").hidden = S.mode !== "program" || !paid;
    const progBtn = document.querySelector('#train-mode .opt[data-mode="program"]');
    if (progBtn) progBtn.textContent = paid ? "Program" : "Program 🔒";
    if (S.mode === "program" && paid) renderProgram();
    for (const id of ["lift-prog", "cardio-prog"]) { const l = $(id)?.closest("label"); if (l) l.hidden = !paid; if (!paid && $(id)) $(id).checked = false; }
    for (const id of ["lift-date", "cardio-date"]) { if (!$(id).value) $(id).value = today(); $(id).max = today(); }
    if (!$("lift-sets").children.length) { $("lift-sets").append(setRow(), setRow(), setRow()); numberSets(); }
    $("lift-sets").querySelectorAll("input[aria-label=Weight]").forEach((i) => (i.placeholder = `Weight (${state.body.unit})`));
    $("train-week").hidden = !paid; if (paid) renderTrainWeek();
    renderTrainCardio(); renderTrainProgress(); renderTrainHistory();
    renderBuilder();
  }

  // Monday of the week a day is in.
  const weekOf = (d) => addDays(d, -((weekdayOf(d) + 6) % 7));
  function weekSummary(ws) {
    const S = T(), we = addDays(ws, 6), inWk = (x) => x.d >= ws && x.d <= we;
    const lifts = S.lifts.filter(inWk), cardio = S.cardio.filter(inWk);
    return { lifts: lifts.length, cardio: cardio.length, km: Math.round(cardio.reduce((a, c) => a + c.m, 0) / 100) / 10,
      races: cardio.filter((c) => c.race).length, prog: [...lifts, ...cardio].filter((x) => x.prog).length };
  }
  function renderTrainWeek() {
    const S = T(); S.weekly ||= {};
    const ws = weekOf(today()), sum = weekSummary(ws), done = S.weekly[ws];
    $("train-week-sum").textContent = `This week: ${plural(sum.lifts, "lift session")}, ${plural(sum.cardio, "cardio session")} (${sum.km} km)` +
      `${sum.races ? `, ${plural(sum.races, "race")}` : ""}${sum.prog ? `, ${sum.prog} from your program` : ""}.`;
    const last = S.weekly[addDays(ws, -7)];
    $("train-week-focus").hidden = !last?.next;
    if (last?.next) $("train-week-focus").textContent = `Your focus this week: ${last.next}`;
    $("train-week-form").hidden = Boolean(done); $("train-week-done").hidden = !done;
    if (done) $("train-week-done").textContent = `Check-in sent for this week ✓ (${done.rate}/5). Next one opens Monday.`;
    document.querySelectorAll("#train-week-rate .opt").forEach((o) => o.classList.toggle("on", Number(o.dataset.rate) === S.weekRate));
  }
  async function sendTrainWeeks() {
    if (!supabaseClient || !currentUser || sendTrainWeeks.busy) return;
    sendTrainWeeks.busy = true;
    try {
      for (const [ws, w] of Object.entries(T().weekly || {})) {
        if (w.sent) continue;
        const { error } = await supabaseClient.from("nn_train_checkins").upsert({ user_id: currentUser.id, week_start: ws, rating: w.rate, win: w.win || null, next_focus: w.next || null, stats: w.stats }, { onConflict: "user_id,week_start" });
        if (error) { console.warn("Weekly check-in not sent:", error.message); break; }
        w.sent = true; save();
      }
    } finally { sendTrainWeeks.busy = false; }
  }
  function renderTrainCardio() {
    const S = T(), box = $("train-cardio-chart"), stats = $("train-cardio-stats");
    $("train-cardio").hidden = !S.cardio.length;
    if (!S.cardio.length) return;
    stats.replaceChildren(); box.replaceChildren();
    const stat = (v, l) => { const d = make("div", "stat"); d.append(make("b", "", v), make("span", "", l)); stats.append(d); };
    stat(String(S.cardio.filter((c) => c.machine === "run").length), "runs");
    stat(String(S.cardio.filter((c) => c.race).length), "races");
    stat(String([...S.lifts, ...S.cardio].filter((x) => x.prog).length), "program workouts");
    const ws = weekOf(today()), pts = [];
    for (let i = 11; i >= 0; i--) { const w = addDays(ws, -7 * i), we = addDays(w, 6); pts.push({ d: w, v: S.cardio.filter((c) => c.d >= w && c.d <= we).length }); }
    const first = pts.findIndex((p) => p.v > 0);
    box.append(lineChart(pts.slice(Math.min(first, pts.length - 2)), { unit: "sessions" }));
    const races = S.cardio.filter((c) => c.race).sort((a, b) => (a.d < b.d ? 1 : -1));
    $("train-races-wrap").hidden = !races.length;
    $("train-races").replaceChildren(...races.map((c) => make("li", "", `🏁 ${c.race} · ${fmtDay(c.d, { month: "short", day: "numeric", year: "numeric" })}: ${fmtDist(c.m)} in ${fmtSecs(c.s)} (${fmtSecs((c.s / c.m) * machineOf(c.machine).per)} per ${fmtDist(machineOf(c.machine).per)})`)));
  }
  function initTrain() {
    $("lift-moves").replaceChildren(...MOVEMENTS.map((m) => new Option(m)));
    $("cardio-machine").replaceChildren(...MACHINES.map((m) => new Option(m.name, m.id)));
    $("train-mode").addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o) return; T().mode = o.dataset.mode; T().modeChosen = true; save(); renderTrain(); });
    $("train-unit").addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o) return; state.body.unit = o.dataset.unit; save(); renderTrain(); renderBody(); });
    $("lift-add-set").addEventListener("click", () => {
      const last = $("lift-sets").lastElementChild, [r, w] = last ? [...last.querySelectorAll("input")].map((i) => i.value) : ["", ""];
      $("lift-sets").append(setRow(r, w)); numberSets();
    });
    $("lift-form").addEventListener("submit", saveLift);
    timeBox($("cardio-time"));
    $("cardio-form").addEventListener("submit", saveCardio);
    $("cardio-machine").addEventListener("change", () => { $("cardio-dist-unit").value = machineOf($("cardio-machine").value).per === 500 ? "m" : $("cardio-dist-unit").value; });
    $("train-pick").addEventListener("change", (e) => { const [kind, key] = e.target.value.split("|"); T().chart = { kind, key }; save(); renderTrainProgress(); });
    // Returns true when the code is valid and applied.
    async function applyTrainPromo(code) {
      if (!code || !supabaseClient || !currentUser) return false;
      const { data, error } = await supabaseClient.rpc("check_promo_code", { p_code: code, p_product: "programs" });
      if (error) { showNotice("Couldn't check that code right now. Try again soon."); return false; }
      if (data === null || data === undefined) { showNotice(`The code ${code} isn't valid. Check the spelling, or clear the box to pay full price.`); return false; }
      T().promo = { code, cents: data }; save(); renderTrainLocked();
      say(`Code ${code} applied. Welcome to the family!`); viking?.cheer?.();
      return true;
    }
    $("train-promo-form").addEventListener("submit", (e) => { e.preventDefault(); void applyTrainPromo($("train-promo").value.trim().toUpperCase()); });
    $("train-buy").addEventListener("click", async () => {
      // A code typed but not applied yet gets applied first, so nobody pays full price by mistake.
      const typed = $("train-promo").value.trim().toUpperCase();
      if (typed && typed !== T().promo?.code) {
        if (!(await applyTrainPromo(typed))) return;
        if (CAN_BUY) { openModal({ title: `Code ${typed} applied ✅`, body: [`Your price is now ${$("train-price").textContent}.`], actions: [{ label: `Continue for ${$("train-price").textContent}`, cls: "btn gold", run: () => void startCheckout("programs", typed) }, { label: "Not now", cls: "btn ghost" }] }); return; }
      }
      const S = T();
      if (CAN_BUY) { void startCheckout("programs", S.promo?.code); return; }
      state.interest.programs = { price: S.promo ? `$${S.promo.cents / 100}/mo with ${S.promo.code}` : `$${TRAIN_PRICE}/mo`, note: "From the Train tab", sent: false };
      save(); void sendInterest(); renderTrainLocked(); renderAddons();
      openModal({ title: "You're on the list!", viking: true, body: ["Payments open very soon. We'll unlock Train on your account the moment they do.", "Already paid or got access from your coach? Tap \"I already have access\"."], onOpen: (v) => v?.cheer?.() });
    });
    $("train-recheck").addEventListener("click", async () => { await checkTrainAccess(); if (!hasTrain()) showNotice("No access on this account yet. If you just paid, give it a minute and try again."); });
    $("train-signin").addEventListener("click", () => go("ranks"));
    $("cardio-race").addEventListener("change", (e) => { $("cardio-race-name").hidden = !e.target.checked; if (e.target.checked) $("cardio-race-name").focus(); });
    $("train-week-rate").replaceChildren(...[1, 2, 3, 4, 5].map((n) => { const b = make("button", "opt", String(n)); b.type = "button"; b.dataset.rate = n; return b; }));
    $("train-week-rate").addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o) return; T().weekRate = Number(o.dataset.rate); renderTrainWeek(); });
    $("train-week-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const S = T(), ws = weekOf(today());
      if (!S.weekRate) { showNotice("Tap a number from 1 to 5 first."); return; }
      (S.weekly ||= {})[ws] = { rate: S.weekRate, win: $("train-week-win").value.trim().slice(0, 200), next: $("train-week-next").value.trim().slice(0, 200), stats: weekSummary(ws), sent: false };
      S.weekRate = null; $("train-week-form").reset(); save(); renderTrainWeek(); void sendTrainWeeks();
      say("Check-in sent. Your coach will see it. Skål!"); viking?.cheer?.(); sfx.perfect?.();
    });
  }


  // ---------------------------------------------------------------- coach programs
  // The coach writes programs (weeks of workouts with demo videos); members log what they did.
  const DOW_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const P = () => (T().prog ||= { programs: [], workouts: [], results: {}, fetched: null });
  const ytId = (url) => { const m = String(url || "").match(/(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/); return m ? m[1] : ""; };
  const dayDate = (prog, n) => addDays(prog.start_day, n - 1);
  const dayNumOf = (prog, d) => Math.round((parseKey(d) - parseKey(prog.start_day)) / 864e5) + 1;
  const mondayOf = (d) => addDays(d, -((weekdayOf(d) + 6) % 7));
  const workoutsOf = (pid) => P().workouts.filter((w) => w.program_id === pid);
  const itemTarget = (it) => it.t === "lift"
    ? [it.sets && it.reps ? `${it.sets} × ${it.reps}` : it.sets ? `${it.sets} sets` : it.reps ? `${it.reps} reps` : "", it.load ? `@ ${it.load}` : ""].filter(Boolean).join(" ")
    : it.t === "cardio" ? [it.dist ? (it.unit === "cal" ? `${it.dist} cal` : it.unit === "mi" || it.unit === "km" ? `${it.dist} ${it.unit}` : fmtDist(it.dist)) : "", it.time ? `in ${it.time}` : ""].filter(Boolean).join(" ") : "";
  const itemName = (it) => (it.t === "cardio" ? it.name || machineOf(it.machine).name : it.name || "Note");

  async function checkCoach() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_is_coach");
    if (error) return; // programs file not run yet
    T().coach = data === true; save(); renderTrain(); if (T().coach) void fetchDM(false);
  }
  async function fetchPrograms() {
    if (!supabaseClient || !currentUser || fetchPrograms.busy) return;
    fetchPrograms.busy = true;
    try {
      const pr = await supabaseClient.from("nn_programs").select("*").order("start_day", { ascending: false });
      if (pr.error) { console.warn("Programs not loaded:", pr.error.message); return; }
      const ids = pr.data.map((p) => p.id);
      const wk = ids.length ? await supabaseClient.from("nn_program_workouts").select("*").in("program_id", ids).order("day_num") : { data: [] };
      if (wk.error) return;
      const rs = await supabaseClient.from("nn_program_results").select("workout_id, done_on, results, note").eq("user_id", currentUser.id);
      const S = P();
      S.programs = pr.data; S.workouts = wk.data; S.fetched = new Date().toISOString();
      if (!rs.error) for (const r of rs.data) S.results[r.workout_id] = { ...S.results[r.workout_id], done_on: r.done_on, results: r.results, note: r.note, sent: true };
      save(); renderTrain(); if (builder.open) renderBuilder();
    } finally { fetchPrograms.busy = false; }
  }
  async function sendProgramResults() {
    if (!supabaseClient || !currentUser) return;
    for (const [wid, r] of Object.entries(P().results)) {
      if (r.sent || !P().workouts.some((w) => w.id === wid)) continue;
      const { error } = await supabaseClient.from("nn_program_results").upsert({ user_id: currentUser.id, workout_id: wid, done_on: r.done_on, results: r.results, note: r.note || null }, { onConflict: "user_id,workout_id" });
      if (error) { console.warn("Result not sent:", error.message); return; }
      r.sent = true; save();
    }
  }

  // ---- member view
  function currentProgram() {
    const live = P().programs.filter((p) => p.active);
    if (!live.length) return null;
    const t = today();
    const running = live.find((p) => t >= p.start_day && dayNumOf(p, t) <= p.weeks * 7);
    let prog = live.find((p) => p.id === T().progSel) || running || live[0];
    return prog;
  }
  function videoButton(id) {
    const wrap = make("div", "video-wrap");
    const btn = make("button", "btn small blue", "▶ Watch demo"); btn.type = "button";
    btn.addEventListener("click", () => {
      if (wrap.querySelector("iframe")) { wrap.querySelector("iframe").remove(); btn.textContent = "▶ Watch demo"; return; }
      const f = document.createElement("iframe");
      f.src = `https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`;
      f.title = "Movement demo"; f.allow = "accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"; f.allowFullscreen = true;
      f.className = "video-frame"; wrap.append(f); btn.textContent = "Hide video";
    });
    wrap.append(btn);
    return wrap;
  }
  function renderProgram() {
    const box = $("program-box"); box.replaceChildren();
    const S = P(), prog = currentProgram();
    if (!prog) {
      box.append(make("p", "sub", T().coach ? "No live program yet. Open Program builder above to write one." : "No program yet. When your coach posts your workouts they'll show up here."));
      return;
    }
    const live = S.programs.filter((p) => p.active);
    if (live.length > 1) {
      const sel = make("select", "field"); sel.setAttribute("aria-label", "Program");
      sel.append(...live.map((p) => new Option(p.title, p.id))); sel.value = prog.id;
      sel.addEventListener("change", () => { T().progSel = sel.value; T().progDay = null; save(); renderProgram(); });
      box.append(sel);
    }
    const total = prog.weeks * 7, t = today(), todayN = dayNumOf(prog, t);
    let n = T().progDay && T().progDay >= 1 && T().progDay <= total ? T().progDay : Math.min(Math.max(todayN, 1), total);
    const ws = workoutsOf(prog.id), doneN = ws.filter((w) => S.results[w.id]).length;
    const head = make("div", "prog-head");
    head.append(make("h3", "", prog.title), make("p", "sub", `${todayN < 1 ? `Starts ${fmtDay(prog.start_day, { weekday: "long", month: "short", day: "numeric" })}` : todayN > total ? "Finished" : `Week ${Math.ceil(todayN / 7)} of ${prog.weeks}`} · ${doneN} of ${plural(ws.length, "workout")} done`));
    const bar = make("div", "prog-bar"); const fill = make("span"); fill.style.width = `${ws.length ? Math.round((doneN / ws.length) * 100) : 0}%`; bar.append(fill); head.append(bar);
    if (prog.notes) head.append(make("p", "prog-notes", prog.notes));
    box.append(head);
    // week strip
    const wk = Math.ceil(n / 7), strip = make("div", "week-strip");
    const nav = (dir) => { const b = make("button", "link-btn", dir < 0 ? "‹" : "›"); b.type = "button"; b.setAttribute("aria-label", dir < 0 ? "Previous week" : "Next week");
      b.disabled = dir < 0 ? wk <= 1 : wk >= prog.weeks; b.addEventListener("click", () => { T().progDay = Math.min(Math.max(n + 7 * dir, 1), total); renderProgram(); }); return b; };
    const days = make("div", "week-days-strip");
    for (let i = 0; i < 7; i++) {
      const dn = (wk - 1) * 7 + i + 1, w = ws.find((x) => x.day_num === dn), d = dayDate(prog, dn);
      const b = make("button", `wday${dn === n ? " on" : ""}${w ? " has" : ""}${w && S.results[w.id] ? " done" : ""}${d === t ? " today" : ""}`); b.type = "button";
      b.append(make("span", "", DOW_SHORT[i]), make("b", "", w && S.results[w.id] ? "✓" : String(parseKey(d).getDate())));
      b.addEventListener("click", () => { T().progDay = dn; renderProgram(); });
      days.append(b);
    }
    strip.append(nav(-1), make("span", "wk-label", `Week ${wk}`), nav(1));
    box.append(strip, days);
    // the day's workout
    const w = ws.find((x) => x.day_num === n), d = dayDate(prog, n);
    const card = make("div", "workout-card");
    card.append(make("p", "th-date", fmtDay(d, { weekday: "long", month: "short", day: "numeric" })));
    if (!w) { card.append(make("p", "sub", "Rest day. Recover, walk, stretch. 💤")); box.append(card); return; }
    card.append(make("h3", "", w.title));
    if (w.notes) card.append(make("p", "prog-notes", w.notes));
    const done = S.results[w.id], prevRes = done?.results?.items || [];
    const inputs = [];
    (w.items || []).forEach((it, i) => {
      const el = make("div", `w-item w-${it.t}`);
      el.append(make("h4", "", itemName(it)));
      const tgt = itemTarget(it); if (tgt) el.append(make("p", "w-target", tgt));
      if (it.notes) el.append(make("p", "sub", it.notes));
      if (it.video) el.append(videoButton(it.video));
      const prev = prevRes.find((r) => r.i === i);
      if (it.t === "lift") {
        const n = Math.min(Math.max(Number(it.sets) || (prev?.sets?.length ?? 3), 1), 12), rows = [];
        const sets = make("div", "lift-sets");
        for (let k = 0; k < n; k++) {
          const ps = prev?.sets?.[k];
          const row = setRow(ps ? ps.r : /^\d+$/.test(String(it.reps || "")) ? it.reps : "", ps && ps.kg ? toUnit(ps.kg).toFixed(1).replace(/\.0$/, "") : "");
          sets.append(row); rows.push(row);
        }
        [...sets.children].forEach((r, k) => (r.querySelector(".set-n").textContent = `Set ${k + 1}`));
        el.append(sets); inputs.push({ i, it, rows, sets });
      } else if (it.t === "cardio") {
        const num = (ph, val) => { const x = make("input", "field"); x.type = "number"; x.min = "0"; x.step = "any"; x.inputMode = "decimal"; x.placeholder = ph; x.value = val ?? ""; x.setAttribute("aria-label", ph); return x; };
        const time = make("input", "field"); time.value = prev?.s ? fmtSecs(prev.s) : ""; time.setAttribute("aria-label", "Time");
        const timeUI = timeBox(time);
        if (it.unit === "cal") {
          // A calorie target (e.g. 50 cal on the air bike): log calories and time.
          const cal = num("Calories", prev?.cal ?? "");
          const row = make("div", "date-row"); row.append(cal, timeUI); el.append(row); inputs.push({ i, it, cal, time });
        } else {
          const u0 = prev?.u || it.unit || "m";
          const unit = make("select", "field"); unit.setAttribute("aria-label", "Distance unit");
          for (const k of ["m", "km", "mi"]) unit.append(new Option(k, k)); unit.value = u0;
          const dist = num("Distance", prev?.m ? trimNum(fromMeters(prev.m, u0)) : "");
          const cal = num("Calories (optional)", prev?.cal ?? "");
          const dwrap = make("div", "dist-row"); dwrap.append(dist, unit);
          const row = make("div", "date-row"); row.append(dwrap, timeUI);
          el.append(row, cal); inputs.push({ i, it, dist, unit, cal, time });
        }
      }
      card.append(el);
    });
    const note = make("textarea", "field"); note.rows = 2; note.maxLength = 300; note.placeholder = "Note to your coach (optional)"; note.value = done?.note || ""; note.setAttribute("aria-label", "Note to your coach");
    card.append(note);
    const btn = make("button", "btn moss block", done ? `Done ✓ ${fmtDay(done.done_on)} · Update` : "Complete workout"); btn.type = "button";
    const tooOld = d < addDays(t, -30);
    if (d > t) { btn.disabled = true; btn.textContent = `Opens ${fmtDay(d, { weekday: "short", month: "short", day: "numeric" })}`; }
    else if (tooOld && !done) { btn.disabled = true; btn.textContent = "Too long ago to log"; }
    btn.addEventListener("click", () => completeWorkout(prog, w, d, inputs, note.value));
    card.append(btn);
    box.append(card);
  }
  function completeWorkout(prog, w, d, inputs, noteText) {
    const S = T(), items = [], newLifts = [], newCardio = [];
    for (const inp of inputs) {
      if (inp.it.t === "lift") {
        const sets = [];
        for (const row of inp.rows) {
          const [r, wt] = row.querySelectorAll("input");
          if (!r.value && !wt.value) continue;
          const reps = Math.round(Number(r.value)), kg = Number(wt.value || 0);
          if (!(reps >= 1 && reps <= 999) || !(kg >= 0 && kg <= (state.body.unit === "kg" ? 600 : 1300))) { showNotice(`Check the reps and weight for ${itemName(inp.it)}.`); return; }
          sets.push({ r: reps, kg: Math.round(fromUnit(kg) * 100) / 100 });
        }
        if (sets.length) { items.push({ i: inp.i, sets }); newLifts.push({ id: `l${Date.now()}${inp.i}`, d, move: (inp.it.name || "Lift").slice(0, 40), sets, prog: true, pw: w.id }); }
      } else {
        const hasDist = Boolean(inp.dist?.value), u = inp.unit ? inp.unit.value : "m";
        const m = hasDist ? Math.round(toMeters(Number(inp.dist.value), u)) : 0, cal = inp.cal.value ? Math.round(Number(inp.cal.value)) : 0;
        const secs = inp.time.value ? parseTime(inp.time.value) : null;
        if (!hasDist && !inp.time.value && !inp.cal.value) continue;
        const name = itemName(inp.it);
        if (hasDist && !(m >= 10 && m <= 400000)) { showNotice(`Check the distance for ${name}.`); return; }
        if (!(cal >= 0 && cal <= 9999)) { showNotice(`Check the calories for ${name}.`); return; }
        if (!m && !cal) { showNotice(inp.dist ? `Enter the distance or calories for ${name}.` : `Enter the calories for ${name}.`); return; }
        if (!secs || secs > 24 * 3600) { showNotice(`Enter the time for ${name}, e.g. 7:45.`); return; }
        items.push({ i: inp.i, m, s: secs, ...(cal ? { cal } : {}), ...(m && u !== "m" ? { u } : {}) });
        newCardio.push({ id: `c${Date.now()}${inp.i}`, d, machine: inp.it.machine || "other", m, s: secs, ...(cal ? { cal } : {}), ...(m && u !== "m" ? { u } : {}), prog: true, pw: w.id });
      }
    }
    if (!items.length && inputs.length) { showNotice("Enter at least one set or result first."); return; }
    // replace an earlier log of this workout
    S.lifts = S.lifts.filter((e) => e.pw !== w.id); S.cardio = S.cardio.filter((c) => c.pw !== w.id);
    const prs = [], firsts = [];
    for (const e of newLifts) { S.lifts.push(e); const r = liftPRs(e); prs.push(...r.prs); firsts.push(r.first); }
    for (const c of newCardio) { S.cardio.push(c); const r = cardioPRs(c); prs.push(...r.prs); firsts.push(r.first); }
    P().results[w.id] = { done_on: d, results: { items }, note: noteText.trim().slice(0, 300), sent: false };
    save(); renderTrain(); void sendProgramResults();
    const res = { first: !prs.length && firsts.length > 0 && firsts.every(Boolean), prs };
    afterWorkout(`${w.title} done!`, res.prs.length || res.first ? res : { first: false, prs: [] }, d === today(), { type: "Gym", min: 45 });
  }

  // ---- coach builder
  const builder = { open: false, pid: null, day: null, draft: null, aud: "all", people: [], members: [], results: [] };
  async function loadCoachExtras() {
    if (!supabaseClient || !T().coach) return;
    const m = await supabaseClient.rpc("coach_train_members");
    if (!m.error) builder.members = m.data;
    if (builder.pid) {
      const r = await supabaseClient.rpc("coach_program_results", { p_program: builder.pid });
      if (!r.error) builder.results = r.data;
      const pm = await supabaseClient.from("nn_program_members").select("user_id").eq("program_id", builder.pid);
      if (!pm.error) builder.people = pm.data.map((x) => x.user_id);
    } else { builder.results = []; builder.people = []; }
    renderBuilder();
  }
  function openBuilder() {
    builder.open = true;
    builder.pid = builder.pid || P().programs[0]?.id || null;
    fillProgramForm(); renderBuilder(); void loadCoachExtras();
    $("coach-builder").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function fillProgramForm() {
    const p = P().programs.find((x) => x.id === builder.pid);
    $("b-title").value = p?.title || ""; $("b-notes").value = p?.notes || "";
    $("b-start").value = p?.start_day || (weekdayOf(today()) === 1 ? today() : mondayOf(addDays(today(), 7)));
    $("b-weeks").value = p?.weeks || 4; $("b-active").checked = p ? p.active : true;
    builder.aud = p && !p.for_all ? "some" : "all"; builder.day = null; builder.draft = null;
  }
  function renderBuilder() {
    const S = P();
    $("coach-builder").hidden = !builder.open;
    $("train-main").hidden = builder.open;
    ["train-week", "train-cardio", "train-progress"].forEach((id) => { if (builder.open) $(id).hidden = true; });
    $("train-coach").hidden = !T().coach || builder.open;
    if (!builder.open) return;
    const sel = $("b-prog");
    sel.replaceChildren(new Option("New program…", ""), ...S.programs.map((p) => new Option(`${p.title}${p.active ? "" : " (hidden)"}`, p.id)));
    sel.value = builder.pid || "";
    $("b-del").hidden = !builder.pid;
    document.querySelectorAll("#b-aud .opt").forEach((o) => o.classList.toggle("on", o.dataset.aud === builder.aud));
    const ppl = $("b-people"); ppl.hidden = builder.aud !== "some"; ppl.replaceChildren();
    if (builder.aud === "some") {
      if (!builder.members.length) ppl.append(make("p", "sub", "No one else has signed up yet."));
      else ppl.append(make("p", "sub", "Everyone with an account. People you pick get this program in their Train tab, even without buying Train."));
      const find = make("input", "field"); find.type = "search"; find.placeholder = "Search by name"; find.setAttribute("aria-label", "Search people");
      if (builder.members.length > 8) ppl.append(find);
      const lines = [];
      for (const m of builder.members) {
        const l = make("label", "check-line"); const c = make("input"); c.type = "checkbox"; c.value = m.user_id; c.checked = builder.people.includes(m.user_id);
        c.addEventListener("change", () => { builder.people = c.checked ? [...new Set([...builder.people, m.user_id])] : builder.people.filter((x) => x !== m.user_id); });
        l.append(c, document.createTextNode(` ${m.display_name}`));
        if (m.has_train) { const t = make("small", "sub", "· has Train"); t.style.cssText = "display:inline;margin-left:6px"; l.append(t); }
        ppl.append(l); lines.push([l, String(m.display_name).toLowerCase()]);
      }
      find.addEventListener("input", () => { const q = find.value.trim().toLowerCase(); for (const [l, n] of lines) l.hidden = Boolean(q) && !n.includes(q) && !l.querySelector("input").checked; });
    }
    // calendar
    const p = S.programs.find((x) => x.id === builder.pid);
    $("b-cal-wrap").hidden = !p; $("b-results-wrap").hidden = !p;
    const cal = $("b-cal"); cal.replaceChildren();
    if (p) {
      const ws = workoutsOf(p.id);
      for (let wk = 1; wk <= p.weeks; wk++) {
        const row = make("div", "b-week");
        const head = make("div", "b-week-head"); head.append(make("b", "", `Week ${wk}`), make("span", "sub", fmtDay(dayDate(p, (wk - 1) * 7 + 1))));
        if (wk < p.weeks && ws.some((w) => Math.ceil(w.day_num / 7) === wk)) {
          const cp = make("button", "link-btn", "Copy to next week"); cp.type = "button";
          cp.addEventListener("click", () => copyWeek(p, wk)); head.append(cp);
        }
        row.append(head);
        const days = make("div", "b-days");
        for (let i = 0; i < 7; i++) {
          const dn = (wk - 1) * 7 + i + 1, w = ws.find((x) => x.day_num === dn);
          const b = make("button", `b-day${w ? " has" : ""}${builder.day === dn ? " on" : ""}`); b.type = "button";
          b.append(make("span", "", DOW_SHORT[i]), make("b", "", w ? w.title : "+"));
          b.addEventListener("click", () => editDay(p, dn));
          days.append(b);
        }
        row.append(days); cal.append(row);
      }
    }
    renderEditor(p);
    // results
    const list = $("b-results"); list.replaceChildren();
    if (p) {
      if (!builder.results.length) list.append(make("li", "", "No results yet."));
      for (const r of builder.results) {
        const w = S.workouts.find((x) => x.id === r.workout_id);
        const li = make("li");
        li.append(make("span", "th-date", `${r.display_name} · ${fmtDay(r.done_on, { weekday: "short", month: "short", day: "numeric" })}`), make("span", "th-what", w ? w.title : "Workout"));
        const lines = (r.results?.items || []).map((x) => {
          const it = w?.items?.[x.i]; if (!it) return "";
          return x.sets ? `${itemName(it)}: ${x.sets.map((s) => (s.kg ? `${s.r}×${toUnit(s.kg).toFixed(1).replace(/\.0$/, "")}` : `${s.r}`)).join(", ")}${x.sets.some((s) => s.kg) ? ` ${state.body.unit}` : " reps"}`
            : `${itemName(it)}: ${[x.m ? fmtDistIn(x.m, x.u || it.unit) : "", x.cal ? `${x.cal} cal` : ""].filter(Boolean).join(" · ")} in ${fmtSecs(x.s)}`;
        }).filter(Boolean);
        for (const l of lines) li.append(make("span", "b-res-line", l));
        if (r.note) li.append(make("span", "b-res-note", `“${r.note}”`));
        list.append(li);
      }
    }
  }
  function editDay(p, dn) {
    const w = workoutsOf(p.id).find((x) => x.day_num === dn);
    builder.day = dn;
    builder.draft = { id: w?.id || null, title: w?.title || "", notes: w?.notes || "", items: JSON.parse(JSON.stringify(w?.items || [])) };
    renderBuilder();
    $("b-editor").scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function itemEditor(it, idx) {
    const D = builder.draft, card = make("div", `b-item b-${it.t}`);
    const head = make("div", "b-item-head"); head.append(make("b", "", it.t === "lift" ? "Lift" : it.t === "cardio" ? "Cardio" : "Note"));
    const ctl = make("span", "b-item-ctl");
    const mk = (label, aria, fn) => { const b = make("button", "link-btn", label); b.type = "button"; b.setAttribute("aria-label", aria); b.addEventListener("click", fn); ctl.append(b); };
    mk("↑", "Move up", () => { if (idx > 0) { [D.items[idx - 1], D.items[idx]] = [D.items[idx], D.items[idx - 1]]; renderEditorItems(); } });
    mk("↓", "Move down", () => { if (idx < D.items.length - 1) { [D.items[idx + 1], D.items[idx]] = [D.items[idx], D.items[idx + 1]]; renderEditorItems(); } });
    mk("✕", "Remove", () => { D.items.splice(idx, 1); renderEditorItems(); });
    head.append(ctl); card.append(head);
    const field = (key, ph, opts = {}) => {
      const i = make(opts.area ? "textarea" : "input", "field");
      if (opts.type) i.type = opts.type; if (opts.list) i.setAttribute("list", opts.list); if (opts.area) i.rows = 2;
      i.placeholder = ph; i.maxLength = opts.max || 80; i.setAttribute("aria-label", ph);
      i.value = key === "video" ? (it.video ? `https://youtu.be/${it.video}` : "") : it[key] ?? "";
      i.addEventListener("input", () => {
        if (key === "video") { it.video = ytId(i.value); i.classList.toggle("bad", Boolean(i.value.trim()) && !it.video); }
        else if (opts.type === "number") it[key] = i.value === "" ? undefined : Number(i.value);
        else it[key] = i.value;
      });
      return i;
    };
    if (it.t === "lift") {
      card.append(field("name", "Movement, e.g. Back Squat", { list: "lift-moves", max: 40 }));
      const lab = make("div", "b-3 b-lab"); lab.append(make("span", "", "Sets"), make("span", "", "Reps"), make("span", "", "Load"));
      const r = make("div", "b-3"); r.append(field("sets", "Sets", { type: "number" }), field("reps", "Reps (5 or 8-10)", { max: 12 }), field("load", "Load (135 lb, 75%, RPE 8)", { max: 30 })); card.append(lab, r);
    } else if (it.t === "cardio") {
      const s = make("select", "field"); s.setAttribute("aria-label", "Machine"); s.append(...MACHINES.map((m) => new Option(m.name, m.id))); s.value = it.machine || "row";
      s.addEventListener("change", () => (it.machine = s.value)); it.machine ||= s.value;
      const u = make("select", "field"); u.setAttribute("aria-label", "Measure by");
      for (const [k, v] of Object.entries(CARDIO_UNITS)) u.append(new Option(`Measure in ${v.toLowerCase()}`, k)); u.value = it.unit || "m";
      card.append(s, u);
      const labU = make("span", "", CARDIO_UNITS[u.value]);
      const lab = make("div", "date-row b-lab"); lab.append(labU, make("span", "", "Target time"));
      const dist = field("dist", CARDIO_UNITS[u.value], { type: "number" }); dist.step = "any";
      u.addEventListener("change", () => { it.unit = u.value === "m" ? undefined : u.value; labU.textContent = CARDIO_UNITS[u.value]; dist.placeholder = CARDIO_UNITS[u.value]; dist.setAttribute("aria-label", CARDIO_UNITS[u.value]); });
      const r = make("div", "date-row"); r.append(dist, field("time", "e.g. 8:00", { max: 12 })); card.append(lab, r);
    }
    if (it.t !== "note") card.append(field("video", "YouTube demo link (optional)", { max: 200 }));
    card.append(field("notes", it.t === "note" ? "Instructions, e.g. Rest 2 min between sets" : "Coaching cues (optional)", { area: true, max: 300 }));
    return card;
  }
  function renderEditorItems() {
    const box = $("b-items"); box.replaceChildren(...(builder.draft?.items || []).map(itemEditor));
  }
  function renderEditor(p) {
    $("b-editor").hidden = !p || !builder.draft;
    if (!p || !builder.draft) return;
    const wk = Math.ceil(builder.day / 7), dow = DOW_SHORT[(builder.day - 1) % 7];
    $("b-ed-day").textContent = `Week ${wk} · ${dow} ${fmtDay(dayDate(p, builder.day))}`;
    $("b-w-title").value = builder.draft.title; $("b-w-notes").value = builder.draft.notes;
    $("b-w-del").hidden = !builder.draft.id;
    renderEditorItems();
  }
  async function saveProgram(e) {
    e.preventDefault();
    if (!supabaseClient) return;
    const title = $("b-title").value.trim(), weeks = Math.round(Number($("b-weeks").value));
    if (!title) { showNotice("Give the program a name."); return; }
    if (!(weeks >= 1 && weeks <= 52)) { showNotice("Weeks must be 1 to 52."); return; }
    const start = mondayOf($("b-start").value || today());
    const row = { title, notes: $("b-notes").value.trim() || null, start_day: start, weeks, for_all: builder.aud === "all", active: $("b-active").checked, updated_at: new Date().toISOString() };
    const q = builder.pid ? supabaseClient.from("nn_programs").update(row).eq("id", builder.pid).select().single() : supabaseClient.from("nn_programs").insert(row).select().single();
    const { data, error } = await q;
    if (error) { showNotice(`Couldn't save: ${error.message}`); return; }
    builder.pid = data.id;
    await supabaseClient.from("nn_program_members").delete().eq("program_id", data.id);
    if (builder.aud === "some" && builder.people.length) {
      const r = await supabaseClient.from("nn_program_members").insert(builder.people.map((u) => ({ program_id: data.id, user_id: u })));
      if (r.error) showNotice(`Saved, but people list failed: ${r.error.message}`);
    }
    say(`Program saved. Starts ${fmtDay(start, { weekday: "long", month: "short", day: "numeric" })}.`);
    await fetchPrograms(); fillProgramForm(); renderBuilder(); void loadCoachExtras();
  }
  async function deleteProgram() {
    if (!builder.pid || !confirm("Delete this program and all its workouts and results?")) return;
    const { error } = await supabaseClient.from("nn_programs").delete().eq("id", builder.pid);
    if (error) { showNotice(`Couldn't delete: ${error.message}`); return; }
    builder.pid = null; await fetchPrograms(); fillProgramForm(); renderBuilder();
  }
  async function saveWorkout() {
    const D = builder.draft, p = P().programs.find((x) => x.id === builder.pid);
    if (!D || !p) return;
    D.title = $("b-w-title").value.trim(); D.notes = $("b-w-notes").value.trim();
    if (!D.title) { showNotice("Give the workout a name."); return; }
    const items = D.items.map((it) => Object.fromEntries(Object.entries(it).filter(([, v]) => v !== undefined && v !== "" && !(typeof v === "number" && !Number.isFinite(v)))))
      .filter((it) => it.t === "note" ? it.notes : it.t === "cardio" || it.name);
    if (D.items.some((it) => it.t === "lift" && !String(it.name || "").trim())) { showNotice("Every lift needs a movement name."); return; }
    const { data, error } = await supabaseClient.from("nn_program_workouts").upsert({ program_id: p.id, day_num: builder.day, title: D.title, notes: D.notes || null, items, updated_at: new Date().toISOString() }, { onConflict: "program_id,day_num" }).select().single();
    if (error) { showNotice(`Couldn't save: ${error.message}`); return; }
    D.id = data.id;
    say("Workout saved."); builder.day = null; builder.draft = null;
    await fetchPrograms(); renderBuilder();
  }
  async function deleteWorkout() {
    const D = builder.draft; if (!D?.id || !confirm("Delete this workout?")) return;
    const { error } = await supabaseClient.from("nn_program_workouts").delete().eq("id", D.id);
    if (error) { showNotice(`Couldn't delete: ${error.message}`); return; }
    builder.day = null; builder.draft = null; await fetchPrograms(); renderBuilder();
  }
  async function copyWeek(p, wk) {
    const src = workoutsOf(p.id).filter((w) => Math.ceil(w.day_num / 7) === wk);
    const rows = src.map((w) => ({ program_id: p.id, day_num: w.day_num + 7, title: w.title, notes: w.notes, items: w.items, updated_at: new Date().toISOString() }));
    if (workoutsOf(p.id).some((w) => Math.ceil(w.day_num / 7) === wk + 1) && !confirm(`Week ${wk + 1} already has workouts. Replace the matching days?`)) return;
    const { error } = await supabaseClient.from("nn_program_workouts").upsert(rows, { onConflict: "program_id,day_num" });
    if (error) { showNotice(`Couldn't copy: ${error.message}`); return; }
    say(`Week ${wk} copied to week ${wk + 1}. Now bump the weights!`);
    await fetchPrograms(); renderBuilder();
  }
  function initPrograms() {
    $("coach-open").addEventListener("click", openBuilder);
    $("builder-close").addEventListener("click", () => { builder.open = false; builder.draft = null; builder.day = null; renderBuilder(); renderTrain(); });
    $("b-prog").addEventListener("change", (e) => { builder.pid = e.target.value || null; fillProgramForm(); renderBuilder(); void loadCoachExtras(); });
    $("b-new").addEventListener("click", () => { builder.pid = null; fillProgramForm(); renderBuilder(); $("b-title").focus(); });
    $("b-aud").addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o) return; builder.aud = o.dataset.aud; renderBuilder(); });
    $("b-prog-form").addEventListener("submit", saveProgram);
    $("b-del").addEventListener("click", deleteProgram);
    const add = (t) => { builder.draft.items.push(t === "lift" ? { t, sets: 3, reps: "8" } : t === "cardio" ? { t, machine: "row" } : { t }); renderEditorItems(); };
    $("b-add-lift").addEventListener("click", () => add("lift"));
    $("b-add-cardio").addEventListener("click", () => add("cardio"));
    $("b-add-note").addEventListener("click", () => add("note"));
    $("b-w-title").addEventListener("input", (e) => (builder.draft.title = e.target.value));
    $("b-w-notes").addEventListener("input", (e) => (builder.draft.notes = e.target.value));
    $("b-w-save").addEventListener("click", saveWorkout);
    $("b-w-del").addEventListener("click", deleteWorkout);
    $("b-w-close").addEventListener("click", () => { builder.day = null; builder.draft = null; renderBuilder(); });
  }

  // ---------------------------------------------------------------- account gate: sign up, 7-day free trial, then membership
  // Everyone needs an account. Members (paying, on trial, given access) and coaches get in; others see the trial screen.
  var ACCESS = { authReady: false, view: null, mode: "up" };
  const TRIAL_DAYS = 7;
  const fresher = (iso, days) => Boolean(iso) && Date.now() - new Date(iso).getTime() < days * 864e5;
  function gateMsg(m) { const el = $("gate-msg"); el.textContent = m || ""; el.hidden = !m; }
  function gateView() {
    if (!supabaseClient) return null;
    const a = state.access;
    if (!ACCESS.authReady) return a?.member && fresher(a.checked, 7) ? null : "loading";
    if (!currentUser) return ACCESS.view === "check" ? "check" : "auth";
    if (a && a.uid === currentUser.id) return a.member && fresher(a.checked, 7) ? null : a.member ? "loading" : "pay";
    return "loading";
  }
  function renderGate() {
    const v = gateView(), gate = $("gate");
    gate.hidden = !v; document.body.classList.toggle("gated", Boolean(v));
    if (!v) { gateMsg(""); return; }
    for (const id of ["loading", "auth", "check", "pay"]) $(`gate-${id}`).hidden = v !== id;
    const up = ACCESS.mode === "up", had = Boolean(state.access?.hadTrial);
    $("gate-sub").textContent = v === "auth" ? (up ? `Create your account to start your ${TRIAL_DAYS}-day free trial.` : "Welcome back, Viking. Sign in to continue.")
      : v === "pay" ? (had ? "Welcome back! Join again to pick up right where you left off." : "Last step: start your free week.") : "";
    document.querySelectorAll("#gate-mode .opt").forEach((o) => o.classList.toggle("on", o.dataset.mode === ACCESS.mode));
    $("gate-name-row").hidden = !up; $("gate-forgot").hidden = up; $("gate-agree").hidden = !up;
    $("gate-submit").textContent = up ? "Create my account" : "Sign in";
    $("gate-password").autocomplete = up ? "new-password" : "current-password";
    $("gate-trial").hidden = !CAN_BUY; $("gate-fine").hidden = !CAN_BUY; $("gate-native").hidden = CAN_BUY;
    $("gate-trial").textContent = had ? `Join for $${MEMBERSHIP.price}/month` : `Start my ${TRIAL_DAYS}-day free trial`;
    $("gate-fine").textContent = had ? "Billed monthly. Cancel anytime in the app."
      : `$0 today. After ${TRIAL_DAYS} days it's $${MEMBERSHIP.price}/month until you cancel. Cancel anytime in the app before your trial ends and you won't be charged.`;
  }
  async function checkAccess() {
    if (!supabaseClient || !currentUser) return renderGate();
    const uid = currentUser.id;
    const { data, error } = await supabaseClient.rpc("my_access");
    if (currentUser?.id !== uid) return;
    if (error) {
      // Not set up on the server yet: don't lock anyone out.
      if (error.code === "PGRST202" || /my_access/.test(error.message || "")) state.access = { uid, member: true, coach: false, hadTrial: false, checked: new Date().toISOString(), setup: false };
      else if (!(state.access?.uid === uid && state.access.member)) gateMsg("Couldn't check your membership. Check your internet, then tap Check again.");
      save(); return renderGate();
    }
    state.access = { uid, member: Boolean(data?.member), coach: Boolean(data?.coach), hadTrial: Boolean(data?.had_trial), checked: new Date().toISOString() };
    save(); renderGate();
  }
  async function gateSubmit(e) {
    e.preventDefault(); gateMsg("");
    const up = ACCESS.mode === "up", name = $("gate-name").value.trim(), email = $("gate-email").value.trim(), password = $("gate-password").value;
    if (!/^\S+@\S+\.\S+$/.test(email)) return gateMsg("Enter your email address.");
    if (password.length < 8) return gateMsg("Your password needs at least 8 characters.");
    if (up && !name) return gateMsg("Enter your first name.");
    const btn = $("gate-submit"); btn.disabled = true;
    try {
      if (up) {
        const { data, error } = await supabaseClient.auth.signUp({ email, password, options: { data: { display_name: name }, emailRedirectTo: location.origin + location.pathname } });
        if (error) throw error;
        if (data.session) await refreshSignedInUser(data.user);
        else if (data.user && !data.user.identities?.length) { ACCESS.mode = "in"; renderGate(); gateMsg("That email already has an account. Sign in instead."); }
        else { ACCESS.view = "check"; $("gate-check-email").textContent = email; renderGate(); }
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await refreshSignedInUser(data.user);
      }
    } catch (err) {
      const m = err.message || "";
      gateMsg(/confirm/i.test(m) ? "Confirm your email first: tap the link we sent you, then sign in."
        : /invalid login/i.test(m) ? "That email and password don't match. Try again, or tap Forgot your password?"
        : /already registered/i.test(m) ? "That email already has an account. Sign in instead."
        : /rate limit/i.test(m) ? "Lots of people are signing up right now. Please try again in a few minutes, or email hello@nonnegotiablesapp.com."
        : `Something went wrong: ${m || "please try again"}`);
      if (/already registered/i.test(m)) { ACCESS.mode = "in"; renderGate(); }
    } finally { btn.disabled = false; }
  }
  function askNewPassword() {
    const f = make("input", "field"); f.type = "password"; f.minLength = 8; f.autocomplete = "new-password"; f.placeholder = "New password (8+ characters)";
    openModal({ title: "Choose a new password", body: [f], actions: [{ label: "Save password", cls: "btn", run: async () => {
      if (f.value.length < 8) { showNotice("Your password needs at least 8 characters."); return askNewPassword(); }
      const { error } = await supabaseClient.auth.updateUser({ password: f.value });
      showNotice(error ? `Couldn't change it: ${error.message}` : "Password changed. You're signed in.");
    } }, { label: "Cancel", cls: "btn ghost" }] });
  }
  function initGate() {
    $("gate-auth").addEventListener("submit", gateSubmit);
    $("gate-mode").addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o) return; ACCESS.mode = o.dataset.mode; gateMsg(""); renderGate(); });
    $("gate-forgot").addEventListener("click", async () => {
      const email = $("gate-email").value.trim();
      if (!/^\S+@\S+\.\S+$/.test(email)) return gateMsg("Type your email above first, then tap Forgot your password? again.");
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      gateMsg(error ? `Couldn't send it: ${error.message}` : `We sent a reset link to ${email}. Open it on this device.`);
    });
    $("gate-check-signin").addEventListener("click", () => { ACCESS.view = null; ACCESS.mode = "in"; renderGate(); $("gate-password").focus(); });
    $("gate-trial").addEventListener("click", () => startCheckout("member"));
    $("gate-recheck").addEventListener("click", async () => { gateMsg(""); await syncFromStripe(); await checkAccess(); await fetchEntitlements(); if (gateView() === "pay") gateMsg("No membership on this account yet. If you just paid, wait a minute and tap Check again."); });
    $("gate-signout").addEventListener("click", signOut);
    $("gate-delete").addEventListener("click", askDeleteAccount);
    $("gate-code-open").addEventListener("click", () => { $("gate-code-form").hidden = false; $("gate-code-open").hidden = true; $("gate-code").focus(); });
    $("gate-code-form").addEventListener("submit", async (e) => {
      e.preventDefault(); gateMsg("");
      const code = $("gate-code").value.trim().toUpperCase();
      if (!code) return gateMsg("Type your code first.");
      const btn = e.submitter || $("gate-code-form").querySelector("button"); btn.disabled = true;
      try {
        const { data, error } = await supabaseClient.rpc("redeem_free_code", { p_code: code });
        if (error || !data?.ok) return gateMsg(data?.error || "Couldn't check that code. Try again in a minute.");
        await checkAccess(); void fetchEntitlements();
        showNotice(data.days ? `Code accepted! You're in free for ${data.days} days. Skål!` : "Code accepted! You're in. Skål!");
      } finally { btn.disabled = false; }
    });
    supabaseClient.auth.onAuthStateChange((event) => { if (event === "PASSWORD_RECOVERY") setTimeout(askNewPassword, 300); });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && currentUser) { void syncBackup(); if (!fresher(state.access?.checked, 0.04)) void checkAccess(); } });
  }

  // ---------------------------------------------------------------- cloud backup: the whole tracker follows the account
  var BACKUP = { ready: false, t: null, busy: false };
  function queueBackup(delay = 4000) {
    if (!BACKUP?.ready || !currentUser || state.ownerId !== currentUser.id) return;
    clearTimeout(BACKUP.t); BACKUP.t = setTimeout(() => void syncBackup(), delay);
  }
  const loggedDays = (st) => Object.values(st?.log || {}).filter((v) => Array.isArray(v) && v.length).length;
  async function syncBackup() {
    if (!supabaseClient || !currentUser || BACKUP.busy) return;
    BACKUP.busy = true;
    try {
      const uid = currentUser.id;
      const { data: row, error } = await supabaseClient.from("nn_backups").select("data, updated_at").eq("user_id", uid).maybeSingle();
      if (error) { console.warn("Backup check failed:", error.message); return; }
      if (currentUser?.id !== uid) return;
      const mine = state.ownerId === uid;
      let action;
      if (!row) action = state.ownerId && !mine ? "fresh" : "upload";
      else if (!mine) action = state.ownerId == null && loggedDays(state) > loggedDays(row.data) ? "upload" : "restore";
      else {
        const localChanged = stateHash() !== state.sync?.hash, serverChanged = row.updated_at !== state.sync?.rev;
        action = !serverChanged ? (localChanged ? "upload" : "none")
          : !localChanged ? "restore" : (row.data?.savedAt || "") > (state.savedAt || "") ? "restore" : "upload";
      }
      if (action === "upload") return await uploadBackup(uid);
      if (action === "restore" || action === "fresh") {
        const next = action === "restore" ? row.data : freshState();
        next.ownerId = uid; next.sync = action === "restore" ? { rev: row.updated_at, hash: null } : {}; next.access = state.access?.uid === uid ? state.access : null;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        try { sessionStorage.setItem("nn-restored", action); } catch { /* private mode */ }
        location.reload();
      }
    } finally { BACKUP.busy = false; }
  }
  async function uploadBackup(uid) {
    state.ownerId = uid;
    const hash = stateHash(), data = JSON.parse(JSON.stringify(state));
    delete data.sync; delete data.subs; delete data.access; delete data.health;
    const r = await supabaseClient.from("nn_backups").upsert({ user_id: uid, data }, { onConflict: "user_id" }).select("updated_at").single();
    if (r.error) { console.warn("Backup not saved:", r.error.message); return; }
    state.sync = { rev: r.data.updated_at, hash }; persist();
  }
  try { if (sessionStorage.getItem("nn-restored") === "restore") { sessionStorage.removeItem("nn-restored"); setTimeout(() => say("Welcome back! Your progress is restored from your account."), 1500); } else sessionStorage.removeItem("nn-restored"); } catch { /* private mode */ }

  // ---------------------------------------------------------------- start
  renderGate();
  initTrain();
  initPrograms();
  const frozeNow = autoFreeze();
  route();
  refresh();
  // Brand new: ask for the week and goals right away. After that they stick until changed.
  if (!state.goalsChosen && !Object.keys(state.log).length) setTimeout(function goalsWhenReady() {
    if (state.goalsChosen) return;
    if (!$("gate").hidden || !$("modal").hidden) return setTimeout(goalsWhenReady, 1000);
    openGoals();
  }, 600);
  // ---------------------------------------------------------------- Apple Health (iPhone app only)
  // Reads what Garmin, MyFitnessPal, Apple Watch, smart scales etc. already send to Apple Health, and checks off habits for you:
  // a workout -> Be active, 64 oz of water -> Drink water, mindful minutes -> Meditate, weigh-ins -> Body tab. Never unchecks anything.
  const HEALTH_READ = ["workouts", "dietaryWater", "mindfulness", "weight", "bodyFat"];
  const WATER_GOAL_L = 64 * 0.0295735; // 64 fl oz
  const HK_TYPES = { running: "Run", runningTreadmill: "Run", walking: "Walk", hiking: "Hike", cycling: "Bike", bikingStationary: "Bike", swimming: "Swim", swimmingPool: "Swim", swimmingOpenWater: "Swim",
    yoga: "Yoga", traditionalStrengthTraining: "Gym", functionalStrengthTraining: "Gym", strengthTraining: "Gym", weightlifting: "Gym", crossTraining: "Gym", highIntensityIntervalTraining: "Gym", rowing: "Gym", rowingMachine: "Gym", elliptical: "Gym",
    basketball: "Sports", soccer: "Sports", tennis: "Sports", pickleball: "Sports", golf: "Sports", baseball: "Sports", volleyball: "Sports", hockey: "Sports" };
  const HK = window.Capacitor?.isNativePlatform?.() && window.Capacitor.getPlatform?.() === "ios" && window.Capacitor.registerPlugin ? window.Capacitor.registerPlugin("Health") : null;
  const HEALTH = () => (state.health ||= { on: false, seen: [], last: null });
  const dayStart = (d) => { const [Y, M, D] = d.split("-").map(Number); return new Date(Y, M - 1, D); };
  const localKey = (iso) => { const x = new Date(iso); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  function renderHealth() {
    if (!HK) return;
    $("health-box").hidden = false;
    const h = HEALTH();
    $("health-connect").textContent = h.on ? "Sync now" : "Connect";
    $("health-card").hidden = h.on || Boolean(h.hideCard);
    $("health-status").textContent = h.on ? (h.last ? `Connected. Last synced ${new Date(h.last).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.` : "Connected.") : "Connect Garmin, MyFitnessPal, Apple Watch and more.";
  }
  async function connectHealth() {
    try {
      const a = await HK.isAvailable();
      if (!a.available) return showNotice("Apple Health isn't available on this device.");
      await HK.requestAuthorization({ read: HEALTH_READ });
      HEALTH().on = true; save(); renderHealth();
      const got = await syncHealth(true);
      $("settings").hidden = true;
      openModal({ title: "Apple Health connected! ❤️", viking: true, body: [
        "From now on, every time you open the app:",
        "✅ A workout from Garmin, Apple Watch and others checks off Be active", "💧 64 oz of water logged in MyFitnessPal checks off Drink water",
        "🧘 Mindful minutes count toward Meditate", "⚖️ Weigh-ins fill in your Body tab",
        got ? got : "Nothing to add yet today. Go get after it!",
        "Not seeing something? In the Health app, tap your picture → Apps → Non Negotiables and turn everything on."] });
    } catch (e) { console.warn(e); showNotice("Couldn't connect to Apple Health. Try again, or check the Health app's settings."); }
  }
  async function syncHealth(quiet = false) {
    if (!HK || !HEALTH().on || syncHealth.busy) return "";
    syncHealth.busy = true;
    const done = [];
    try {
      const t = today(), from = dayStart(t).toISOString(), to = new Date().toISOString(), h = HEALTH();
      // Workouts today -> Be active
      const w = await HK.queryWorkouts({ startDate: from, endDate: to, limit: 50 }).catch(() => ({ workouts: [] }));
      for (const x of w.workouts || []) {
        const id = x.platformId || `${x.startDate}|${x.workoutType}`, min = Math.round((x.duration || 0) / 60);
        if (h.seen.includes(id) || min < 1 || localKey(x.startDate) !== t) continue;
        h.seen.push(id);
        (state.activity[t] ||= []).push({ type: HK_TYPES[x.workoutType] || "Other", min, source: x.sourceName || "Apple Health" });
        done.push(`${HK_TYPES[x.workoutType] || "Workout"} · ${min} min${x.sourceName ? ` from ${x.sourceName}` : ""}`);
      }
      h.seen = h.seen.slice(-200);
      const habits = [];
      if ((state.activity[t] || []).some((a) => a.source) && !isDone(t, "required-be-active")) habits.push("required-be-active");
      // Water today -> Drink water
      const water = await HK.queryAggregated({ dataType: "dietaryWater", startDate: from, endDate: to, bucket: "day", aggregation: "sum" }).catch(() => null);
      const litres = (water?.samples || []).reduce((n, s) => n + (Number(s.value) || 0), 0);
      if (litres >= WATER_GOAL_L && !isDone(t, "required-drink-water")) { habits.push("required-drink-water"); done.push(`${Math.round(litres / 0.0295735)} oz of water`); }
      // Mindful minutes today -> Meditate
      const mind = await HK.readSamples({ dataType: "mindfulness", startDate: from, endDate: to, limit: 100 }).catch(() => ({ samples: [] }));
      const mins = (mind.samples || []).reduce((n, s) => n + (Number(s.value) || 0), 0);
      if (mins >= (goalOf("required-meditate").value || 5) && !isDone(t, "required-meditate")) { habits.push("required-meditate"); done.push(`${Math.round(mins)} mindful minutes`); }
      // Weigh-ins (last 60 days) -> Body tab, without overwriting anything typed in
      const since = new Date(Date.now() - 60 * 864e5).toISOString();
      const [wt, bf] = await Promise.all([
        HK.readSamples({ dataType: "weight", startDate: since, endDate: to, limit: 200 }).catch(() => ({ samples: [] })),
        HK.readSamples({ dataType: "bodyFat", startDate: since, endDate: to, limit: 200 }).catch(() => ({ samples: [] }))]);
      let added = 0;
      const entryFor = (d) => { let e = state.body.entries.find((x) => x.d === d); if (!e) { e = { d, hk: true }; state.body.entries.push(e); } return e; };
      for (const s of wt.samples || []) { const d = localKey(s.startDate), e = state.body.entries.find((x) => x.d === d); if (e?.kg && !e.hk) continue; const kg = +Number(s.value).toFixed(2); if (kg > 20 && kg < 400 && entryFor(d).kg !== kg) { entryFor(d).kg = kg; added++; } }
      for (const s of bf.samples || []) { const d = localKey(s.startDate), e = state.body.entries.find((x) => x.d === d); if (e?.bf && !e.hk) continue; let v = Number(s.value); if (v <= 1) v *= 100; v = Math.round(v * 10) / 10; if (v >= 2 && v <= 70 && entryFor(d).bf !== v) { entryFor(d).bf = v; added++; } }
      if (added) done.push(`${plural(added, "weigh-in")} on your Body tab`);
      h.last = new Date().toISOString(); save();
      for (const id of habits) toggleHabit(id, document.querySelector(`.quest[data-id="${id}"]`) || document.body);
      if (!habits.length) refresh();
      renderHealth();
      if (done.length && !quiet) showNotice(`From Apple Health: ${done.join(", ")}.`);
    } catch (e) { console.warn("Apple Health sync failed:", e); }
    finally { syncHealth.busy = false; }
    return done.length ? `Added: ${done.join(", ")}.` : "";
  }
  // Invite people to connect once (after the tour), plus a card on Today until they connect or hide it.
  // A calm start: on the visit with the tour nothing else is asked. Reminders come on the next visit,
  // Apple Health at least a day after the reminders question. One question per visit.
  const askedThisVisit = () => TOUR_STATE.firstRun || ASKED.visit;
  const ASKED = { visit: false };
  function promptHealth() {
    const h = HEALTH();
    if (!HK || h.on || h.asked) return;
    if (askedThisVisit() || (state.notifyAskedOn && state.notifyAskedOn >= today())) return;
    if (!state.goalsChosen || !state.tourDone || TOUR_STATE.on || !$("gate").hidden || !$("modal").hidden || !$("settings").hidden) return setTimeout(promptHealth, 1500);
    h.asked = true; ASKED.visit = true; save();
    openModal({ title: "Connect Apple Health? ❤️", viking: true,
      body: ["Let your other apps do the work. Once connected:", "✅ Garmin or Apple Watch workouts check off Be active", "💧 64 oz of water in MyFitnessPal checks off Drink water",
        "🧘 Mindful minutes count toward Meditate", "⚖️ Weigh-ins fill in your Body tab", "You choose exactly what to share. It stays private to your account."],
      actions: [{ label: "Connect Apple Health", cls: "btn", run: () => void connectHealth() }, { label: "Not now", cls: "btn ghost", run: () => showNotice("No problem. Connect anytime from the card on Today or in Settings.") }] });
  }
  // Ask once for notifications, right after a new account finishes setup (goals and tour).
  // On an iPhone in Safari, notifications need the home-screen app, so show how to add it instead.
  // Reminders are asked first, right after goals (before the tour): the coach recommends them.
  const isIosSafari = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !LN && !navigator.standalone && !("Notification" in window);
  function notifyAskable() {
    if (!currentUser) return false;
    const iosSafari = isIosSafari();
    if (iosSafari ? state.notifyTipShown : state.notifyAsked) return false;
    return iosSafari || (LN ? nativePerm === "prompt" : PUSH_OK && Notification.permission === "default");
  }
  const coachPick = () => make("p", "coach-pick", "⭐ Coach recommends this one so you stay on track");
  function promptNotifications() {
    if (!notifyAskable()) return;
    const iosSafari = isIosSafari();
    if (!state.goalsChosen || TOUR_STATE.on || !$("gate").hidden || !$("modal").hidden || !$("settings").hidden) return setTimeout(promptNotifications, 1500);
    ASKED.visit = true; state.notifyAskedOn = today();
    if (iosSafari) {
      openModal({ title: "Get your daily reminders 🔔", viking: true,
        body: [coachPick(), "Add Non Negotiables to your home screen so we can nudge you before the day ends:", "1. Tap the Share button (the square with an arrow)", "2. Tap Add to Home Screen, then Add",
          "3. Open the Viking icon and tap Allow when we ask about notifications"],
        actions: [{ label: "Got it", cls: "btn" }] });
      state.notifyTipShown = true; save();
      return;
    }
    state.notifyAsked = true; save();
    openModal({ title: "Want a nudge before the day ends? 🔔", viking: true,
      body: [coachPick(), "We'll only remind you when your non-negotiables aren't done:", `⏰ At your reminder time (${fmtTime(state.settings.reminderTime || "19:00")}, change it in Settings)`, "🔥 At 9:30 PM and 11 PM if anything is left",
        "No nudges on finished, frozen or rest days."],
      actions: [{ label: "Turn on reminders", cls: "btn", run: () => void enableNotifications() }, { label: "Not now", cls: "btn ghost", run: () => showNotice("No problem. Turn them on anytime in Settings.") }] });
  }
  // ---------------------------------------------------------------- coach habits
  // A coach sends a habit; the member accepts or says no thanks. Accepted habits join the member's bonus habits,
  // and the coach sees which days that one habit was checked off. Nothing else in the account is shared.
  async function syncCoachHabitDays(days) {
    const mine = state.habits.filter((h) => h.coachId);
    if (!mine.length) return;
    const ids = mine.map((h) => h.coachId);
    const { data, error } = await supabaseClient.from("nn_coach_habit_days").select("habit_id, day").in("habit_id", ids).in("day", days);
    if (error) return;
    const server = new Set(data.map((r) => `${r.habit_id}|${r.day}`));
    for (const h of mine) for (const d of days) {
      const k = `${h.coachId}|${d}`, on = isDone(d, h.id);
      if (on && !server.has(k)) await supabaseClient.from("nn_coach_habit_days").insert({ habit_id: h.coachId, day: d });
      if (!on && server.has(k)) await supabaseClient.from("nn_coach_habit_days").delete().eq("habit_id", h.coachId).eq("day", d);
    }
  }
  async function loadCoachHabits() {
    if (!supabaseClient || !currentUser) return;
    const { data, error } = await supabaseClient.rpc("my_coach_habits");
    if (error || !Array.isArray(data)) return; // setup file not run yet
    let changed = false;
    for (const ch of data) {
      const hid = `coach-${ch.id}`, local = state.habits.find((h) => h.id === hid);
      if (ch.status === "accepted" && !local) { state.habits.push(coachHabit(ch)); changed = true; }
      if (ch.status === "removed" && local) { state.habits = state.habits.filter((h) => h.id !== hid); changed = true; }
    }
    if (changed) { save(); refresh(); }
    askCoachHabits(data.filter((ch) => ch.status === "pending"));
  }
  const coachHabit = (ch) => ({ id: `coach-${ch.id}`, name: ch.name, category: ch.category || "Health", coach: "COACH", coachId: ch.id, streak: 0, lastCompletedDate: null });
  function askCoachHabits(list) {
    if (!list.length) return;
    if (!$("gate").hidden || !$("modal").hidden || !$("settings").hidden || TOUR_STATE.on || !state.goalsChosen) return setTimeout(() => askCoachHabits(list), 1500);
    const [ch, ...rest] = list;
    const answer = async (status) => {
      const { error } = await supabaseClient.rpc("respond_coach_habit", { p_id: ch.id, p_status: status });
      if (error) { showNotice("Couldn't save your answer. Try again in a minute."); return; }
      if (status === "accepted" && !state.habits.some((h) => h.id === `coach-${ch.id}`)) { state.habits.push(coachHabit(ch)); save(); refresh(); say("New habit from COACH. Let's go!"); }
      setTimeout(() => askCoachHabits(rest), 600);
    };
    openModal({ title: "COACH added a habit for you", viking: true,
      body: [`💪 ${ch.name}`, ...(ch.note ? [`“${ch.note}”`] : []),
        "It goes in your bonus habits. It earns points but never breaks your streak.",
        `If you accept, COACH can see which days you check off this habit, and nothing else.`],
      actions: [{ label: "Accept", cls: "btn", run: () => void answer("accepted") }, { label: "No thanks", cls: "btn ghost", run: () => void answer("declined") }] });
  }
  // Coach side: send habits to members and see progress.
  async function openCoachHabits() {
    const box = make("div", "ch-coach");
    const form = make("form", "ch-coach-form");
    const who = make("select", "field"); who.setAttribute("aria-label", "Member"); who.append(new Option("Loading members…", ""));
    const name = make("input", "field"); name.placeholder = "Habit, e.g. 10 min mobility"; name.maxLength = 40; name.setAttribute("aria-label", "Habit");
    const cat = make("select", "field"); cat.setAttribute("aria-label", "Category"); for (const c of ["Health", "Success", "Productivity"]) cat.append(new Option(c, c));
    const note = make("input", "field"); note.placeholder = "Note for them (optional)"; note.maxLength = 200; note.setAttribute("aria-label", "Note");
    const send = make("button", "btn gold block", "Send habit"); send.type = "submit";
    form.append(who, name, cat, note, send);
    const list = make("ul", "ch-coach-list");
    box.append(make("p", "sub", "They'll get a note in the app to accept it. Once they accept, you see their progress on that habit only."), form, make("h3", "", "Habits you've sent"), list);
    const load = async () => {
      const { data, error } = await supabaseClient.rpc("coach_habit_progress");
      list.replaceChildren();
      if (error) { list.append(make("li", "sub", "Coach habits aren't set up yet. Run supabase-coach-habits.sql in Supabase.")); return; }
      if (!data.length) list.append(make("li", "sub", "Nothing sent yet."));
      for (const r of data) {
        const li = make("li");
        const status = r.status === "accepted" ? `✅ ${r.last7}/7 days this week · ${r.last30}/30 days` : r.status === "pending" ? "⏳ Waiting for them to accept" : "Said no thanks";
        li.append(make("b", "", `${r.display_name}: ${r.name}`), make("span", "sub", status));
        if (r.status !== "declined") {
          const rm = make("button", "link-btn", "Take back"); rm.type = "button";
          rm.addEventListener("click", async () => { if (!confirm(`Take back "${r.name}" from ${r.display_name}?`)) return; await supabaseClient.rpc("coach_remove_habit", { p_id: r.id }); void load(); });
          li.append(rm);
        }
        list.append(li);
      }
    };
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!who.value) { showNotice("Pick a member first."); return; }
      if (!name.value.trim()) { showNotice("Name the habit."); return; }
      send.disabled = true;
      const { error } = await supabaseClient.rpc("coach_send_habit", { p_user: who.value, p_name: name.value.trim(), p_category: cat.value, p_note: note.value.trim() });
      send.disabled = false;
      if (error) { showNotice(`Couldn't send: ${error.message}`); return; }
      say(`Sent! ${who.selectedOptions[0].textContent} will see it next time they open the app.`);
      name.value = ""; note.value = ""; void load();
    });
    openModal({ title: "Client habits", body: box, actions: [{ label: "Done", cls: "btn ghost" }] });
    const m = await supabaseClient.rpc("coach_train_members");
    who.replaceChildren(new Option(m.error || !m.data.length ? "No members yet" : "Pick a member", ""), ...(m.data || []).map((x) => new Option(x.display_name, x.user_id)));
    void load();
  }
  $("coach-habits").addEventListener("click", () => void openCoachHabits());
  $("coach-nutrition").addEventListener("click", () => void openCoachNutrition());
  $("coach-dms").addEventListener("click", () => void openCoachDMs());
  $("coach-food").addEventListener("click", () => void openCoachFood());
  $("ch-join").addEventListener("click", () => void joinChallenge());
  $("ch-share").addEventListener("click", (e) => void shareCard(e.currentTarget.dataset.kind || "day"));
  $("board-kind")?.addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o || o.dataset.kind === boardKind) return; boardKind = o.dataset.kind; if (supabaseClient && currentUser) loadLeaderboard().catch((er) => console.warn(er)); });
  $("steps-mode")?.addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o || o.dataset.smode === stepsMode) return; stepsMode = o.dataset.smode; if (supabaseClient && currentUser) loadLeaderboard().catch((er) => console.warn(er)); });
  $("board-mode")?.addEventListener("click", (e) => { const o = e.target.closest(".opt"); if (!o || o.dataset.mode === boardMode) return; boardMode = o.dataset.mode; if (supabaseClient && currentUser) loadLeaderboard().catch((er) => console.warn("Leaderboard not loaded:", er?.message || er)); });
  if (HK) {
    $("health-card-btn").addEventListener("click", () => void connectHealth());
    $("health-card-x").addEventListener("click", () => { HEALTH().hideCard = true; save(); renderHealth(); showNotice("Hidden. You can still connect Apple Health in Settings."); });
    setTimeout(promptHealth, 4000);
    $("health-connect").addEventListener("click", async () => {
      if (!HEALTH().on) return connectHealth();
      const got = await syncHealth(true); $("settings").hidden = true;
      showNotice(got ? `From Apple Health: ${got.replace(/^Added: /, "")}` : "Apple Health is synced. Nothing new since last time.");
    });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void syncHealth(); });
    renderHealth(); setTimeout(() => void syncHealth(), 2500);
  }

  // ---------------------------------------------------------------- first-time walkthrough: the Viking shows each tab
  const TOUR = [
    { view: "today", quick: true, sel: [], title: "Welcome, Viking! ⚔️", text: "Here's a quick look around: 5 steps. You can replay the full tour anytime from Settings (the gear, top right)." },
    { view: "today", quick: true, sel: ["#nn-list"], title: "Your daily non-negotiables", text: "These are the habits you do every day. Tap each one when it's done. Finish them all to keep your streak alive." },
    { view: "today", sel: ["#open-goals"], title: "My goals", text: "Pick your level: what time you wake up, how long you read and meditate. Once chosen, a goal locks for 99 successful days, so pick one you can keep." },
    { view: "today", sel: ["#use-freeze-today"], title: "Sick or freeze days", text: "Under the weather? Tap here to freeze today. Going on vacation? Plan freeze days ahead. Your streak stays safe. You get 30 freeze days a year." },
    { view: "today", quick: true, sel: [".chips"], title: "Streak, points and freezes", text: "🔥 Streak: days in a row you finished everything. ⚡ Points: earned for every habit. ❄️ Freezes: protect your streak on a sick day. Tap any of them to learn more." },
    { view: "today", quick: true, sel: ["nav.tabs"], title: "Everything else lives down here", text: "Today is home base. The other tabs hold your progress, workouts, rewards, the leaderboard and your Viking coach. Explore them whenever you like." },
    { view: "saga", sel: ["#streak-hero"], title: "Progress: how you're doing", text: "See your streak, your best ever and how each habit is going over the last 30 days. Plan vacation days here too, so they don't break your streak." },
    { view: "body", sel: ["#body-form", "#view-body .panel"], title: "Body: track your weight", text: "Log your weight and body fat to see your progress chart and unlock body wins. This is private: only you can see it." },
    // Train: what's inside when it's locked, a tour of each option when it's open.
    { view: "train", sel: ["#levelup-panel"], title: "Level up", text: "More ways to train with us: weekly coach check-ins, a monthly 1-on-1, workout programs, meal plans, or the full Viking bundle to save." },
    { view: "train", sel: ["#train-mode"], title: "Train: pick your workout 💪", text: "Strength logs lifts. Cardio logs runs, rows, bikes and races. Both are free for members. Program is personalized programming from your coach, a monthly add-on (promo codes welcome)." },
    { view: "train", sel: ["#program-box:not([hidden])", "#lift-form:not([hidden])", "#cardio-form:not([hidden])"], title: "Log it", text: "Enter your sets, reps and weight, or distance and time for cardio. Tick \u201cPart of my program\u201d so your coach sees it. New PRs trigger an alert automatically." },
    { view: "train", if: () => hasTrain(), sel: ["#train-week"], title: "Weekly check-in", text: "Once a week, rate your training, share your biggest win and set next week's focus. It keeps you accountable and your coach in the loop." },
    { view: "train", sel: ["#train-progress:not([hidden])", "#train-cardio:not([hidden])", ".panel:has(> #train-history)", "#train-history"], title: "PRs and progress", text: "Every lift and machine gets its own progress chart, PR list and race results. Your history is saved below." },
    { view: "train", if: () => hasTrain() && Boolean(T().coach), sel: ["#train-coach"], title: "Coach tools", text: "Open the Program builder to write programs, add YouTube demo videos and see every member's results." },
    { view: "rewards", sel: ["#milestones", "#view-rewards .panel"], title: "Viking rewards", text: "Automatic shout-outs at 7 days, 30 days and every month after. Keep going and redeem your points for a sticker pack at 180 days and a T-shirt at 365." },
    { view: "ranks", sel: ["#leaderboard-list", "#view-ranks .panel"], title: "Ranks: the leaderboard", text: "Compete with other Vikings for the year-end grand prize. Others only see your display name, points and streak. Never your weight or notes." },
    { view: "coach", sel: ["#claude-chat-heading", "#view-coach .panel"], title: "Your Viking coach", text: "Stuck? Ask for motivation, a plan or help with a habit. Only what you type is sent." },
    { view: "today", sel: ["#open-settings"], title: "Settings", text: "Turn on reminders, choose which days are required and replay this tour anytime." },
    { view: "today", if: () => Boolean(HK), sel: ["#open-settings"], title: "Connect Apple Health ❤️", text: "In Settings, connect Apple Health so workouts from Garmin or Apple Watch, water from MyFitnessPal and your weigh-ins check off habits for you." },
    { view: "today", quick: true, sel: ["#viking-stage"], title: "You're ready. Skål! 🍻", text: "Tap your Viking anytime for a dose of wisdom. Now go knock out today's non-negotiables!" }
  ];
  const TOUR_STATE = { i: 0, on: false, steps: TOUR };
  function tourTarget(step) {
    for (const s of step.sel) { const el = document.querySelector(s); if (el && el.getClientRects().length) return el; }
    return null;
  }
  function placeTour() {
    if (!TOUR_STATE.on) return;
    const step = TOUR_STATE.steps[TOUR_STATE.i], el = tourTarget(step), hole = $("tour-hole"), card = $("tour-card");
    const vh = window.innerHeight, ch = card.offsetHeight, pad = 8;
    if (!el) { hole.classList.add("none"); hole.style.top = `${vh / 2}px`; hole.style.left = "50%"; card.style.top = `${Math.max(12, (vh - ch) / 2)}px`; return; }
    hole.classList.remove("none");
    const r = el.getBoundingClientRect();
    const top = Math.max(4, r.top - pad), bottom = Math.min(vh - 4, r.bottom + pad);
    Object.assign(hole.style, { top: `${top}px`, left: `${Math.max(4, r.left - pad)}px`, width: `${Math.min(window.innerWidth - 8, r.width + pad * 2)}px`, height: `${Math.max(0, bottom - top)}px` });
    const below = vh - bottom, above = top;
    if (below >= ch + 16) card.style.top = `${bottom + 12}px`;
    else if (above >= ch + 16) card.style.top = `${top - ch - 12}px`;
    else { // Tall section: highlight its top part and put the card underneath.
      const cut = Math.max(top + 60, vh - ch - 24);
      hole.style.height = `${cut - top}px`; card.style.top = `${cut + 12}px`;
    }
  }
  function showTourStep(i) {
    const steps = TOUR_STATE.steps;
    TOUR_STATE.i = Math.max(0, Math.min(steps.length - 1, i));
    const step = steps[TOUR_STATE.i], last = TOUR_STATE.i === steps.length - 1;
    if (location.hash.slice(1) !== step.view && !(step.view === "today" && !location.hash)) go(step.view);
    $("tour-count").textContent = `${TOUR_STATE.i + 1} of ${steps.length}`;
    $("tour-title").textContent = step.title; $("tour-text").textContent = step.text;
    $("tour-dots").replaceChildren(...steps.map((_, n) => make("i", n === TOUR_STATE.i ? "on" : "")));
    $("tour-back").hidden = TOUR_STATE.i === 0;
    $("tour-next").textContent = last ? "Let's go!" : TOUR_STATE.i === 0 ? "Show me" : "Next";
    $("tour-skip").hidden = last;
    setTimeout(() => {
      const el = tourTarget(step);
      if (el) {
        const r = el.getBoundingClientRect(), vh = window.innerHeight, room = vh - $("tour-card").offsetHeight - 40;
        if (r.height > room * 0.8) { if (r.top < 60 || r.top > 140) window.scrollBy({ top: r.top - 80, behavior: "instant" }); }
        else if (r.top < 70 || r.bottom > vh - 200) el.scrollIntoView({ block: "center", behavior: "instant" });
      }
      placeTour(); setTimeout(placeTour, 250);
    }, 120);
    if (last) setTimeout(() => viking?.cheer?.(), 400);
  }
  function startTour(quick = false) {
    if (TOUR_STATE.on) return;
    $("settings").hidden = true;
    TOUR_STATE.steps = TOUR.filter((s) => (!s.if || s.if()) && (!quick || s.quick));
    TOUR_STATE.on = true; $("tour").hidden = false; document.body.classList.add("touring");
    showTourStep(0); $("tour-next").focus();
  }
  function endTour() {
    TOUR_STATE.on = false; $("tour").hidden = true; document.body.classList.remove("touring");
    state.tourDone = true; save(); go("today"); window.scrollTo({ top: 0 });
  }
  $("tour-next").addEventListener("click", () => (TOUR_STATE.i >= TOUR_STATE.steps.length - 1 ? endTour() : showTourStep(TOUR_STATE.i + 1)));
  $("tour-back").addEventListener("click", () => showTourStep(TOUR_STATE.i - 1));
  $("tour-skip").addEventListener("click", endTour);
  $("replay-tour").addEventListener("click", () => startTour(false));
  document.addEventListener("keydown", (e) => {
    if (!TOUR_STATE.on) return;
    if (e.key === "Escape") endTour();
    else if (e.key === "ArrowRight") $("tour-next").click();
    else if (e.key === "ArrowLeft" && TOUR_STATE.i) $("tour-back").click();
  });
  window.addEventListener("resize", placeTour);
  // Top bar: tapping streak, points or freezes explains it in plain words first.
  const CHIP_HELP = {
    streak: { title: "🔥 Your streak", text: () => `Days in a row you finished all 8 non-negotiables. You're at ${plural(Number($("stat-streak").textContent) || 0, "day")}. Finish today's list to keep it going.`, view: "saga", btn: "See my streak" },
    points: { title: "⚡ Your points", text: () => "You earn points for every habit you check off, plus bonuses for perfect days and badges. Use them for rewards like a sticker or T-shirt.", view: "rewards", btn: "See rewards" },
    freezes: { title: "❄️ Freeze days", text: () => `Sick or traveling? A freeze day protects your streak. You have ${plural(Number($("stat-freezes").textContent) || 0, "freeze day")} left this year. Tap "Sick or freeze days" on Today to use one or plan ahead.`, view: "today", btn: "Sick or freeze days", run: () => openFreezeDays() }
  };
  document.querySelectorAll(".chip[data-explain]").forEach((chip) => chip.addEventListener("click", (e) => {
    const h = CHIP_HELP[chip.dataset.explain];
    if (!h || TOUR_STATE.on) return;
    e.preventDefault();
    openModal({ title: h.title, body: [h.text()], actions: [{ label: h.btn, cls: "btn", run: () => (h.run ? setTimeout(h.run, 50) : go(h.view)) }, { label: "Got it", cls: "btn ghost" }] });
  }));

  // First visit: once they're in, goals are picked and nothing else is on screen.
  setTimeout(function tourWhenReady() {
    if (state.tourDone || TOUR_STATE.on) return;
    if (!state.goalsChosen || !$("gate").hidden || !$("modal").hidden || !$("settings").hidden || notifyAskable()) return setTimeout(tourWhenReady, 1200);
    TOUR_STATE.firstRun = true; startTour(true);
  }, 1500);

  initChat();
  void initAccount();

  // greeting / mood on open
  {
    const t = today();
    let y = addDays(t, -1);
    for (let g = 0; g < 14 && y > state.startDate && isRest(y) && !isPerfect(y); g++) y = addDays(y, -1);
    const slipped = !isPerfect(y) && !isExcused(y) && (compute().streakAt[addDays(y, -1)] || 0) > 0 && G.streak === 0;
    if (frozeNow) {
      say(`I used ${plural(frozeNow.days, "freeze day")} to protect your ${frozeNow.streak}-day streak. Back at it!`);
      celebrateLater(() => openModal({ title: "Streak saved!", art: svgIcon('<circle cx="16" cy="16" r="13" fill="#eaf7ff" stroke="#5cc8ff" stroke-width="2"/><use href="#i-snow" x="6" y="6" width="20" height="20"/>'), body: [`You missed ${plural(frozeNow.days, "day")}, so your Viking used ${plural(frozeNow.days, "freeze day")}.`, `Your ${frozeNow.streak}-day streak is safe. ${freezesLeft()} freezes left this year.`] }));
      setTimeout(() => viking?.wave(), 900);
    } else if (slipped) {
      say("Your streak slipped... but every legend has a comeback. Start a fresh one today!");
      setTimeout(() => viking?.sadness(), 900);
    } else if (isPerfect(t)) {
      say(`Oath kept today. ${plural(G.streak, "day")} strong!`);
    } else {
      say(`“${quoteFor(t)}”`);
      setTimeout(() => viking?.wave(), 900);
    }
  }

  setInterval(() => {
    if (today() !== renderTimeLeft.day) { renderTimeLeft.day = today(); autoFreeze(); refresh(); queueSync(0); }
    void checkReminder();
  }, 30000);
  renderTimeLeft.day = today();
  setTimeout(checkReminder, 3000);
  setInterval(renderSeason, 60000);

  if ("serviceWorker" in navigator && location.protocol === "https:" && !window.Capacitor?.isNativePlatform?.()) navigator.serviceWorker.register("sw.js").catch((e) => console.warn("SW", e));

  window.nn = { state: () => state, compute, today, refresh };
})();
