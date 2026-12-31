/* Morning quote: the first time the app opens each day, show one motivational quote on its own for about
   4 seconds, then fade into the app. Tap to skip. Old-style JavaScript on purpose (runs before the app). */
(function () {
  var QUOTES = [
    ["You must do the thing you think you cannot do.", "Eleanor Roosevelt"],
    ["The best way out is always through.", "Robert Frost"],
    ["I am not afraid of storms, for I am learning how to sail my ship.", "Louisa May Alcott"],
    ["We are what we repeatedly do. Excellence, then, is not an act, but a habit.", "Will Durant"],
    ["Start where you are. Use what you have. Do what you can.", "Arthur Ashe"],
    ["It's not whether you get knocked down, it's whether you get up.", "Vince Lombardi"],
    ["You may encounter many defeats, but you must not be defeated.", "Maya Angelou"],
    ["Nothing will work unless you do.", "Maya Angelou"],
    ["Although the world is full of suffering, it is also full of the overcoming of it.", "Helen Keller"],
    ["Character cannot be developed in ease and quiet. Only through experience of trial and suffering can the soul be strengthened.", "Helen Keller"],
    ["Courage doesn't always roar. Sometimes courage is the quiet voice at the end of the day saying, \u201cI will try again tomorrow.\u201d", "Mary Anne Radmacher"],
    ["Life is not easy for any of us. But what of that? We must have perseverance and above all confidence in ourselves.", "Marie Curie"],
    ["Perseverance is not a long race; it is many short races one after the other.", "Walter Elliot"],
    ["The difference between the impossible and the possible lies in a person's determination.", "Tommy Lasorda"],
    ["Don't quit. Suffer now and live the rest of your life as a champion.", "Muhammad Ali"],
    ["Rivers know this: there is no hurry. We shall get there some day.", "A. A. Milne"],
    ["No act of kindness, no matter how small, is ever wasted.", "Aesop"],
    ["Out of difficulties grow miracles.", "Jean de La Bruy\u00e8re"],
    ["Do what you can, with what you have, where you are.", "Theodore Roosevelt"],
    ["Never give in, never, never, never.", "Winston Churchill"],
    ["Energy and persistence conquer all things.", "Benjamin Franklin"],
    ["Fall seven times, stand up eight.", "Japanese proverb"],
    ["A smooth sea never made a skilled sailor.", "English proverb"],
    ["Be not afraid of growing slowly; be afraid only of standing still.", "Chinese proverb"],
    ["Little by little, one travels far.", "Spanish proverb"],
    ["A longship is built one plank at a time. So is a life.", ""],
    ["Discipline is choosing what you want most over what you want now.", ""],
    ["The tide turns for those who keep rowing.", ""],
    ["Be gentle with yourself today. Progress, not perfection.", ""],
    ["You don't need a new year. You need a new day. Here it is.", ""]
  ];

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  var d = new Date(), day = d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  try { if (localStorage.getItem("nn-splash-day") === day) return; } catch (e) { return; }
  // Too-old browsers get the update message from check.js instead.
  try { new Function("var a = {}; a.b ||= 1; return a?.b;")(); } catch (e) { return; }

  var start = new Date(d.getFullYear(), 0, 0), doy = Math.floor((d - start) / 864e5);
  var q = QUOTES[doy % QUOTES.length];
  document.documentElement.classList.add("nn-splash-on");

  function show() {
    var el = document.createElement("div");
    el.id = "nn-splash"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Quote of the day");
    var quote = document.createElement("p"); quote.className = "nn-splash-quote"; quote.textContent = "\u201c" + q[0] + "\u201d";
    el.appendChild(quote);
    if (q[1]) { var who = document.createElement("p"); who.className = "nn-splash-who"; who.textContent = "\u2014 " + q[1]; el.appendChild(who); }
    var hint = document.createElement("p"); hint.className = "nn-splash-hint"; hint.textContent = "Tap to start your day";
    el.appendChild(hint);
    document.body.appendChild(el);
    try { localStorage.setItem("nn-splash-day", day); } catch (e) {}
    var gone = false;
    function close() {
      if (gone) return; gone = true;
      el.classList.add("out");
      document.documentElement.classList.remove("nn-splash-on");
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 600);
    }
    el.addEventListener("click", close);
    setTimeout(close, 4200);
  }
  if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
})();
