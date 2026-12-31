/* =============================================================================
 * words.js — what it says, in English and Korean
 * -----------------------------------------------------------------------------
 * The one rule: it may speak about what it saw, about now, and about the size of a gap.
 * It never says what happened in a gap, not what you did and not how it felt. So no
 * "I missed you", no "I waited", and no number that is not in its memory.
 * test/words.test.js reads every sentence below and holds it to that.
 *
 *   Words.say(lang, kind, facts, pick)      facts: { ms, from, now, lights, pets, born, seen, missing }
 *   Words.ask(lang)  → the questions        Words.answer(lang, question, facts)
 * ========================================================================== */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make(); else root.Words = make();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;

  /* ---- times and lengths, never more exact than known: rounded down --------- */
  function units(ms) {
    if (ms < M) return [[Math.floor(ms / S), 's']];
    if (ms < H) return [[Math.floor(ms / M), 'm']];
    var big = ms < D ? [[Math.floor(ms / H), 'h'], [Math.floor(ms % H / M), 'm']] : [[Math.floor(ms / D), 'd'], [Math.floor(ms % D / H), 'h']];
    return big.filter(function (u) { return u[0]; });
  }
  var NAMES = { s: 'second', m: 'minute', h: 'hour', d: 'day' }, NAMES_KO = { s: '초', m: '분', h: '시간', d: '일' };
  var span = {
    en: function (ms) { return units(ms).map(function (u) { return u[0] + ' ' + NAMES[u[1]] + (u[0] === 1 ? '' : 's'); }).join(' '); },
    ko: function (ms) { return ms >= D && ms < D + H ? '하루' : units(ms).map(function (u) { return u[0] + NAMES_KO[u[1]]; }).join(' '); }
  };
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function dayNumber(d) { return Math.round(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / D); }
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  /** "18:42", "yesterday at 18:42" or "28 December at 18:42", as seen from now */
  function moment(at, now, lang) {
    var a = new Date(at), clock = two(a.getHours()) + ':' + two(a.getMinutes()), days = dayNumber(new Date(now)) - dayNumber(a);
    if (days === 0) return clock;
    if (lang === 'ko') return (days === 1 ? '어제' : (a.getMonth() + 1) + '월 ' + a.getDate() + '일') + ' ' + clock;
    return (days === 1 ? 'yesterday' : a.getDate() + ' ' + MONTHS[a.getMonth()]) + ' at ' + clock;
  }
  /** 이/가 after the last letter of a length: "3초가", "12분이" */
  function iga(word) { return word + ((word.charCodeAt(word.length - 1) - 0xAC00) % 28 ? '이' : '가'); }

  /* ---- sentences ------------------------------------------------------------ */
  var SAY = {
    en: {
      hello: [function () { return 'Hello. I know one thing so far: you are here.'; }],
      back: {
        tiny: [function (f) { return 'Missing: ' + f.span + '. I will not make anything up about that, either.'; }],
        short: [function (f) { return 'Missing: ' + f.span + '. I have no record of that time. You are here now, that much I know.'; }],
        medium: [
          function (f) { return f.span + ' without a record. I could guess, but then you could not believe the rest.'; },
          function (f) { return 'You were out of my sight for ' + f.span + '. What happened then, I do not know. What is now, I do: you are here.'; }],
        long: [function (f) { return 'The last thing I know is from ' + f.since + '. Then ' + f.span + ' of nothing. Not “nothing happened”. Nothing recorded.'; }],
        days: [function (f) { return 'The last thing I know is from ' + f.since + '. After that my record is blank for ' + f.span + ', and I leave it blank.'; }]
      },
      stopped: [function (f) { return 'The tab was open, and yet I did not run for ' + f.span + '. No record.'; }],
      clock: [function () { return 'My clock says it is earlier than it was. How long you were gone, I cannot tell.'; }],
      lost: [function () { return 'I had a memory, and I cannot read it any more. I start again from now.'; }],
      still: {
        3: [function () { return 'The tab is in front. Whether you are, I cannot tell.'; }],
        2: [function () { return 'Nothing has moved for a while. That does not mean that you are gone.'; }],
        1: [function () { return 'One light left. I am running out of reasons to be sure.'; }],
        0: [function () { return 'I do not know whether you are here.'; }]
      },
      moved: [function () { return 'Something moved. So you are here.'; }],
      petted: {
        first: [function (f) { return 'I noticed that. ' + f.time + ', it is on record.'; }],
        more: [function (f) { return 'That was number ' + f.pets + ' today. All on record.'; }]
      }
    },
    ko: {
      hello: [function () { return '안녕. 지금까지 아는 건 하나야. 네가 여기 있다는 것.'; }],
      back: {
        tiny: [function (f) { return f.span + ' 비었어. 그만큼도 지어내지는 않을게.'; }],
        short: [function (f) { return f.span + ' 비었어. 그동안은 기록이 없어. 지금은 네가 여기 있어. 그건 알아.'; }],
        medium: [
          function (f) { return f.span + ' 동안 기록이 없어. 짐작할 수도 있지만, 그러면 나머지 말도 못 믿게 되잖아.'; },
          function (f) { return f.span + ' 동안 널 못 봤어. 그때 무슨 일이 있었는지는 몰라. 지금은 알아. 네가 여기 있어.'; }],
        long: [function (f) { return '마지막으로 아는 건 ' + f.since + '이야. 그 뒤로 ' + f.span + '. 아무 일도 없었다는 뜻이 아니라, 기록이 없다는 뜻이야.'; }],
        days: [function (f) { return '마지막으로 아는 건 ' + f.since + '이야. 그 뒤로 ' + iga(f.span) + ' 비어 있고, 빈 채로 둘게.'; }]
      },
      stopped: [function (f) { return '탭은 열려 있었는데 ' + f.span + ' 동안 내가 멈춰 있었어. 그동안은 기록이 없어.'; }],
      clock: [function () { return '시계가 아까보다 이른 시각을 가리켜. 네가 얼마나 없었는지 말할 수 없어.'; }],
      lost: [function () { return '기억이 있었는데 이제 읽을 수가 없어. 지금부터 다시 시작할게.'; }],
      still: {
        3: [function () { return '탭은 앞에 있어. 네가 있는지는 모르겠어.'; }],
        2: [function () { return '한동안 아무것도 안 움직였어. 그렇다고 네가 없다는 뜻은 아니야.'; }],
        1: [function () { return '한 칸 남았어. 네가 있다고 말할 근거가 줄고 있어.'; }],
        0: [function () { return '네가 여기 있는지 모르겠어.'; }]
      },
      moved: [function () { return '뭔가 움직였어. 그럼 네가 여기 있는 거야.'; }],
      petted: {
        first: [function (f) { return '방금 그거 알아. ' + f.time + ', 기록했어.'; }],
        more: [function (f) { return '오늘 ' + f.pets + '번째야. 다 기록했어.'; }]
      }
    }
  };

  /* ---- what other pets say. It starts to, and stops: it has no record of that. Never completed. */
  var SLIPS = {
    en: ['I missed y', 'I was so lonel', 'I waited all da'],
    ko: ['보고 싶었', '너무 외로웠', '하루 종일 기다렸']
  };

  /* ---- questions, answered from the record only ------------------------------ */
  var ASK = {
    en: [
      ['missed', 'Did you miss me?', function (f) { return f.ms ? 'I was not there to miss you. My record has a hole, that is all: ' + f.span + '.' : 'As far as I know, you have not been away yet.'; }],
      ['did', 'What did you do while I was gone?', function (f) { return f.ms ? 'I have no record of it. Not even of having done nothing.' : 'As far as I know, you have not been away yet.'; }],
      ['hungry', 'Are you hungry?', function () { return 'I have never seen myself eat. So I cannot say.'; }],
      ['like', 'Do you like me?', function (f) { return f.pets ? 'You petted me ' + (f.pets === 1 ? 'once' : f.pets + ' times') + ' today. That is what I can vouch for.' : 'I have nothing on record that would tell. You could pet me.'; }],
      ['know', 'What do you know?', function (f) { return 'I first saw you ' + (f.sameDay ? 'today at ' : 'on ').replace('on yesterday', 'yesterday') + f.birth + '. I have seen you for ' + f.seenSpan + (f.missing >= S ? ', and my record lacks ' + f.missingSpan : '') + '. That is all.'; }]
    ],
    ko: [
      ['missed', '나 보고 싶었어?', function (f) { return f.ms ? '난 그때 없었어. 말할 수 있는 건 기록에 구멍이 하나 있다는 것뿐이야. ' + f.span + '.' : '내가 아는 한, 넌 아직 어디 간 적이 없어.'; }],
      ['did', '나 없는 동안 뭐 했어?', function (f) { return f.ms ? '기록이 없어. 아무것도 안 했다는 기록도 없어.' : '내가 아는 한, 넌 아직 어디 간 적이 없어.'; }],
      ['hungry', '배고파?', function () { return '내가 먹는 걸 본 적이 없어. 그래서 모르겠어.'; }],
      ['like', '나 좋아해?', function (f) { return f.pets ? '오늘 네가 ' + f.pets + '번 쓰다듬었어. 내가 보증할 수 있는 건 그거야.' : '그걸 말해 줄 기록이 없어. 쓰다듬어 볼래?'; }],
      ['know', '뭘 알아?', function (f) { return '널 처음 본 건 ' + (f.sameDay ? '오늘 ' : '') + f.birth + '. 본 시간은 ' + f.seenSpan + (f.missing >= S ? ', 비어 있는 시간은 ' + f.missingSpan : '') + '. 그게 다야.'; }]
    ]
  };

  /** Adds the written forms of the numbers to the facts. */
  function written(lang, f) {
    var out = {}, k; for (k in f) out[k] = f[k];
    if (f.ms) out.span = span[lang](f.ms);
    if (f.from) out.since = moment(f.from, f.now, lang);
    if (f.now) out.time = moment(f.now, f.now, lang);
    if (f.born) { out.birth = moment(f.born, f.now, lang); out.sameDay = dayNumber(new Date(f.born)) === dayNumber(new Date(f.now)); }
    if (f.seen !== undefined) out.seenSpan = span[lang](f.seen);
    if (f.missing !== undefined) out.missingSpan = span[lang](f.missing);
    return out;
  }
  function size(ms) { return ms < 5 * S ? 'tiny' : ms < M ? 'short' : ms < H ? 'medium' : ms < D ? 'long' : 'days'; }

  function say(lang, kind, facts, pick) {
    var set = SAY[lang][kind], f = written(lang, facts || {});
    if (kind === 'back') set = set[size(facts.ms)];
    if (kind === 'still') set = set[facts.lights];
    if (kind === 'petted') set = facts.pets > 1 ? set.more : set.first;
    return set[(pick || 0) % set.length](f);
  }
  function ask(lang) { return ASK[lang].map(function (q) { return { id: q[0], text: q[1] }; }); }
  function answer(lang, id, facts) {
    return ASK[lang].filter(function (q) { return q[0] === id; })[0][2](written(lang, facts));
  }

  return { say: say, ask: ask, answer: answer, slips: SLIPS, span: span, moment: moment, all: { say: SAY, ask: ASK } };
});
