# Moreum

**A browser tab that does not know what you did while you were away, and says so.**

<p align="center">
  <a href="https://cynkai.github.io/moreum/"><img src="assets/moreum.gif" width="760" alt="A small yellow creature lives in a browser tab. Someone goes to another tab, and its face up in the tab loses its colour: after 5 seconds, 30 seconds, 3 minutes, 15 minutes. When they come back it begins “I missed y”, stops, takes it back, and says: 15 minutes without a record. I could guess, but then you could not believe the rest."></a>
  <br><sub>The tab bar is drawn larger than life. The face and the name in it are the page's own.</sub>
</p>

**[Open it](https://cynkai.github.io/moreum/)**, go to another tab for ten seconds, and come back. On a phone, go to another app. Or [put it on your own site](#on-your-own-site) with one line. · [한국어](README.ko.md)

Other virtual pets tell you how lonely they were while you were gone. They were not. They were not running. This one says only what it can stand by.

- **While you are away**, its face up in the tab loses its colour. Four lights go out, after 5 seconds, 30 seconds, 3 minutes and 15 minutes. That is not sadness, it is how sure it still is that you are around.
- **When you come back**, it says how much is missing. Now and then it begins like other pets, "I missed y", stops, and takes it back.
- **Ask it something.** "Did you miss me?" "I was not there to miss you." "Are you hungry?" "I have never seen myself eat. So I cannot say."
- **The bar at the bottom** is today: filled where it saw you, blank where it did not. It never fills a blank, not even with "nothing happened".

Moreum (모름) is Korean for "not knowing".

## On your own site

One line, and the tab of your own site does the same:

```html
<script src="https://cdn.jsdelivr.net/gh/cynkai/moreum@1.0.0/moreum.js" integrity="sha384-vJYP1gM835xoP/muhF0WyYuR4H7APUJ8+nmZKRHnBb6kjqEtDOZ/TFsnCJCzs0z9" crossorigin="anonymous" defer></script>
```

<p align="center">
  <a href="https://cynkai.github.io/moreum/demo.html"><img src="assets/site.gif" width="760" alt="An ordinary page with a drop as its icon. While its visitor is in another tab, its tab wears the small yellow face, which loses its colour. When the visitor is back, the drop is back as well, and the creature comes up in the corner and says: 15 minutes without a record. I could guess, but then you could not believe the rest."></a>
</p>

There are shop plugins that change the title of the tab to "Come back!" as soon as you look away. This does the opposite in the same place. [Try it on an ordinary page.](https://cynkai.github.io/moreum/demo.html)

- **It gives everything back.** Your icon and your title are there again the moment the visitor is.
- **It does not get in the way.** It speaks the first time somebody comes back, and after that only when they were gone for a minute or more. Then it leaves by itself.
- **It sends nothing and keeps nothing.** No connection, no cookie, no storage. It is [one file](moreum.js) of 200 lines, 5 KB compressed. What stands behind the address above never changes, and `integrity` makes the browser check that. Or put the file on your own server.
- **It speaks the language of your page**, English or Korean. `data-lang="ko"` sets it, `data-side="left"` is the other corner, `data-say="no"` leaves only the face in the tab, `data-link="no"` takes away the link to its own page. If your site has a Content-Security-Policy, the face in the tab needs `data:` in `img-src`.

There is no option for other sentences. They would only make it lie.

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

If you catch it claiming something it did not see, [that is a bug](https://github.com/cynkai/moreum/issues/new).

## The code

No server, no build, nothing to install. `index.html` also works when you open it as a file.

| file | |
|---|---|
| [`js/memory.js`](js/memory.js) | what it saw: a list of times, and the gaps between them |
| [`js/words.js`](js/words.js) | everything it can say |
| [`js/face.js`](js/face.js) | sixteen by sixteen squares, on the page and in the tab |
| [`js/app.js`](js/app.js) | noticing that you come and go |
| [`moreum.js`](moreum.js) | the one file for other sites; a test keeps its face and its words the same as here |

```bash
node --test test/*.test.js
node test/real-tabs.js       # leaves and comes back in a real browser
```

## Where it comes from

In August 2026 it was a circuit board with a magnetic sensor and four lights, made for TOYTHON 2026, a hackathon on physical AI. The owner was a magnet. That version is in [`board/`](board) (Korean).

[MIT](LICENSE)
