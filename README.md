# Moreum

**A small pet that lives in a browser tab. While you are away it sees nothing, and it does not pretend otherwise.**

English · [한국어](README.ko.md)

Other virtual pets tell you how lonely they were while you were gone. They were not. They were not running. This one says what it can stand by:

> 12 minutes without a record. I could guess, but then you could not believe the rest.

## Try it

Open `index.html`, go to another tab for ten seconds, and come back.

- While you are away its face up in the tab loses its colour. Four lights go out, after 5 seconds, 30 seconds, 3 minutes and 15 minutes. That is not sadness, it is how sure it still is that you are around.
- When you come back it says how much is missing. Now and then it begins like other pets, "I missed y", stops, and takes it back.
- Ask it something. "Did you miss me?" "I was not there to miss you." "Are you hungry?" "I have never seen myself eat. So I cannot say."
- The bar at the bottom is today: filled where it saw you, blank where it did not. It never fills a blank, not even with "nothing happened".

## What it knows, all of it

| | how |
|---|---|
| its tab comes into view or goes out of view | the browser says so, and it looks once a second |
| something moves in the tab | pointer, keys, scrolling |
| it did not run although the tab was in view | its own heartbeat stopped, as when a computer sleeps |
| you petted it | a click |

It does not know whether you are looking, what you do elsewhere, or who you are. What it knows stays in your browser. It has no way to send it: the page forbids itself every connection, and there is no code that would try.

## The rule

It may speak about what it saw, about now, and about the size of a gap. It never says what happened in a gap: not what you did, and not how it felt. [`test/words.test.js`](test/words.test.js) goes through every sentence it can say, in both languages, and fails on a claim it cannot make and on any number that is not in its record.

```bash
node --test test/*.test.js     # nothing to install
```

| file | |
|---|---|
| [`js/memory.js`](js/memory.js) | what it saw: a list of times, and the gaps between them |
| [`js/words.js`](js/words.js) | everything it can say |
| [`js/face.js`](js/face.js) | sixteen by sixteen squares, on the page and in the tab |
| [`js/app.js`](js/app.js) | noticing that you come and go |

## Where it comes from

In August 2026 it was a circuit board with a magnetic sensor and four lights, made for TOYTHON 2026, a hackathon on physical AI. The owner was a magnet. That version is in [`board/`](board) (Korean).

Moreum (모름) is Korean for "not knowing".

[MIT](LICENSE)
