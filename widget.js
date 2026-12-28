// Vocab widget for the Scriptable app (free). Paste this whole file into a new script named Vocab.
// It shows one word a day, in the long home-screen size and in the wide lock-screen size (with an empty small slot on
// each side of it, to put it in the middle). A tap shows the whole word.
// The words come from the Vocab site; the last copy is kept on the phone for when there is no internet.

const DATA_URL = 'https://mmilker.github.io/vocab-app/widget-words.json'

// The app's Ocean colors, light and dark. The widget follows the iPhone's setting.
const HEX = {
  bg: ['#eef2f6', '#0e131b'],
  ink: ['#151c27', '#e0e6ee'],
  muted: ['#596577', '#95a1b2'],
  accent: ['#2a5b8c', '#86b4e6'],
  title: ['#25517e', '#a9c8ec'],
}
const color = ([light, dark]) => Color.dynamic(new Color(light), new Color(dark))
const serif = (size, style) => new Font(style ? 'Georgia-' + style : 'Georgia', size)

async function loadWords() {
  const files = FileManager.local()
  const copy = files.joinPath(files.documentsDirectory(), 'vocab-widget-words.json')
  try {
    const request = new Request(DATA_URL)
    request.timeoutInterval = 10
    const data = await request.loadJSON()
    if (data.words.length) {
      files.writeString(copy, JSON.stringify(data))
      return data.words
    }
  } catch (error) {
    // No internet: fall back to the copy.
  }
  return files.fileExists(copy) ? JSON.parse(files.readString(copy)).words : []
}

// One word per calendar day, in the list's order.
function todaysWord(words, now) {
  const day = Math.round(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
  return words[day % words.length]
}

const where = (word) => (word.show && word.ep ? word.show + ' · ' + word.ep : word.show)

function addText(parent, string, font, hex) {
  const text = parent.addText(string)
  text.font = font
  text.textColor = color(hex)
  text.lineLimit = 1
  return text
}

// A blank widget that asks to be redrawn just after midnight, when the word changes.
function newWidget() {
  const widget = new ListWidget()
  const tomorrow = new Date()
  tomorrow.setHours(24, 1, 0, 0)
  widget.refreshAfterDate = tomorrow
  return widget
}

function buildWidget(word) {
  const widget = newWidget()
  widget.backgroundColor = color(HEX.bg)
  widget.setPadding(13, 16, 12, 16)

  if (!word) {
    const text = addText(widget, 'Vocab needs the internet once to get your words.', serif(14), HEX.ink)
    text.lineLimit = 3
    return widget
  }
  widget.url = URLScheme.forRunningScript()

  const top = widget.addStack()
  addText(top, (where(word) || 'Word of the day').toUpperCase(), serif(10.5, 'Bold'), HEX.accent)
  top.addSpacer()
  addText(top, 'VOCAB', serif(10.5, 'Bold'), HEX.title)

  widget.addSpacer(7)
  const head = widget.addStack()
  head.bottomAlignContent()
  addText(head, word.w, serif(30, 'Bold'), HEX.ink).minimumScaleFactor = 0.5
  head.addSpacer(8)
  addText(head, word.t, serif(13, 'Italic'), HEX.muted)
  head.addSpacer()

  widget.addSpacer(3)
  addText(widget, word.m.replace(/\n/g, ' '), serif(14), HEX.ink).lineLimit = 2
  widget.addSpacer(8)

  if (word.example) addText(widget, word.example, serif(12.5, 'Italic'), HEX.ink).lineLimit = 2
  widget.addSpacer()
  return widget
}

// The wide lock-screen size (accessoryRectangular): the word, its type (spelled out) and the meaning.
// The lock screen has no colors: the iPhone paints it, so only white (and a fainter white) is used.
// Two wide widgets side by side fill the whole row (a widget cannot be wider than 2 of the row's 4 columns): the one with
// Parameter 1 draws the word and its type, the one with Parameter 2 the meaning, each on a soft rounded plate.
// Any other Parameter draws all of it, without plates.
const TYPES = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' }
// The lock widget shows the first line of the meaning (only Nihilism has a second one), so that the whole sentence fits.
const lockMeaning = (word) => word.m.split('\n')[0]
// Breaks a sentence into lines of at most `max` letters.
const lines = (sentence, max) =>
  sentence.split(' ').reduce((out, next) => {
    const longer = out.length ? out[out.length - 1] + ' ' + next : ''
    if (longer && longer.length <= max) out[out.length - 1] = longer
    else out.push(next)
    return out
  }, [])
const typeName = (type) => type.split(',').map((t) => TYPES[t.trim()] || t.trim()).join(', ')

function buildLockWidget(word, half) {
  const widget = newWidget()
  const white = (alpha) => new Color('#ffffff', alpha)
  const lock = (parent, string, font, alpha) => {
    const text = parent.addText(string)
    text.font = font
    text.textColor = white(alpha)
    text.lineLimit = 1
    return text
  }

  if (!word) {
    lock(widget, 'Vocab needs the internet once to get your words.', serif(12), 1).lineLimit = 3
    return widget
  }
  widget.url = URLScheme.forRunningScript()

  if (half === '1' || half === '2') {
    // The plate: a stack with a faint white fill and round corners that fills the whole widget. The text sits in its middle.
    // The fillers (a row, and a column on each side, holding only a spacer) make the plate as wide and as tall as the widget.
    // They get a height (the row) or a width (the columns) of 0.1 point: a bare filler took 8 points and pushed the text left.
    // A stack also puts a gap between its parts: it is set to 0, or the text sits off the middle and loses height.
    widget.setPadding(0, 0, 0, 0)
    const plate = widget.addStack()
    plate.layoutVertically()
    plate.centerAlignContent()
    plate.backgroundColor = white(0.2)
    plate.cornerRadius = 12
    plate.setPadding(2, 4, 2, 4)
    plate.spacing = 0
    const wide = plate.addStack()
    wide.size = new Size(0, 0.1)
    wide.addSpacer()
    const middle = plate.addStack()
    middle.spacing = 0
    middle.centerAlignContent()
    const filler = () => {
      const side = middle.addStack()
      side.size = new Size(0.1, 0)
      side.layoutVertically()
      side.addSpacer()
    }
    filler()
    const column = middle.addStack()
    column.layoutVertically()
    column.centerAlignContent()
    filler()
    // Every line is its own row between two spacers: inside a stack Scriptable ignores centerAlignText, so a text that wraps
    // by itself starts each line at the left edge and leaves the rest of the room on the right.
    const centred = (string, font, alpha) => {
      const row = column.addStack()
      row.spacing = 0
      row.addSpacer()
      const text = lock(row, string, font, alpha)
      row.addSpacer()
      return text
    }
    if (half === '1') {
      centred(word.w, serif(20, 'Bold'), 1).minimumScaleFactor = 0.5
      centred(typeName(word.t), serif(15, 'Italic'), 0.85).minimumScaleFactor = 0.75
    } else {
      // Not bold, and the size follows the length of the sentence so that all of it fits (about 7200 square points of
      // text fit the plate between its two spacers, worked out from the phone's preview 2026-12-28); the longest go down to 8.
      const meaning = lockMeaning(word)
      const size = Math.round(Math.max(8, Math.min(15, Math.sqrt(7200 / meaning.length))) * 2) / 2
      // 270 / size letters of Georgia are at most about 134 points wide, the room between the two spacers of a line.
      for (const line of lines(meaning, 270 / size)) centred(line, serif(size), 1).minimumScaleFactor = 0.8
    }
    return widget
  }

  const head = widget.addStack()
  head.bottomAlignContent()
  head.addSpacer()
  lock(head, word.w, serif(20, 'Bold'), 1).minimumScaleFactor = 0.5
  head.addSpacer(5)
  lock(head, typeName(word.t), serif(13, 'Italic'), 0.75)
  head.addSpacer()
  // The meaning sits in the middle; a long one shrinks a little (down to 0.75) before it is cut off.
  const row = widget.addStack()
  row.addSpacer()
  const meaning = lock(row, lockMeaning(word), serif(14), 1)
  meaning.centerAlignText()
  meaning.lineLimit = 2
  meaning.minimumScaleFactor = 0.75
  row.addSpacer()
  return widget
}

// The small lock-screen slot (accessoryCircular) stays empty. The wide widget takes 2 of the 4 columns of the lock screen's
// widget row, so one empty slot on each side puts it exactly under the clock. A tap still shows the word.
function buildSpacerWidget() {
  const widget = newWidget()
  widget.url = URLScheme.forRunningScript()
  return widget
}

// The whole word, shown after a tap.
function wordPage(word) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const part = (head, body) => (body ? '<h4>' + esc(head) + '</h4><p>' + esc(body) + '</p>' : '')
  const vars = (i) => Object.entries(HEX).map(([name, pair]) => '--' + name + ':' + pair[i]).join(';')
  const body = word
    ? '<h1>' + esc(word.w) + '</h1><i>' + esc(word.t) + '</i>' +
      part('Meaning', word.m) +
      part('Instead of', word.beats.join(', ')) +
      // A show's quote has its own heading just below, so it is not shown twice.
      part('Example', word.example === '“' + word.line + '”' ? '' : word.example) +
      (word.line ? part(where(word), '“' + word.line + '”') : '') +
      part('Where it comes from', word.origin)
    : '<p>Vocab needs the internet once to get your words.</p>'
  return '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<style>:root{' + vars(0) + '}@media (prefers-color-scheme:dark){:root{' + vars(1) + '}}' +
    'body{margin:0;padding:28px 22px;background:var(--bg);color:var(--ink);font:17px/1.45 ui-serif,Georgia,serif}' +
    'h1{margin:0;font-size:34px;line-height:1.15}i{color:var(--muted)}p{margin:0;white-space:pre-line}' +
    'h4{margin:20px 0 4px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}</style>' + body
}

const words = await loadWords()
const word = words.length ? todaysWord(words, new Date()) : undefined

if (config.runsInWidget) {
  const builders = { accessoryRectangular: buildLockWidget, accessoryCircular: buildSpacerWidget }
  const half = String(args.widgetParameter || '').trim()
  Script.setWidget((builders[config.widgetFamily] || buildWidget)(word, half))
} else {
  const view = new WebView()
  await view.loadHTML(wordPage(word))
  await view.present(true)
}
Script.complete()
