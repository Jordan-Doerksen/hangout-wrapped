// The year a run is about. Every script reads its settings through here, so one flag moves the
// whole tool to another year:
//
//   node scripts/scan.js --year 2027     this run only
//   config/wrapped.json  "year"          the default
//
// A year has its own folders, data/<year>/ and out/<year>/, so a new year never mixes with an old one.
// The list of hidden words is shared by every year: a word ruled out once stays out.

const path = require('path');

const ROOT = path.join(__dirname, '..');

function apply(raw, year) {
  if (!Number.isInteger(year) || year < 2015 || year > 2100) {
    throw new Error('the year must be a whole number such as 2027. Got: ' + year);
  }
  const cfg = JSON.parse(JSON.stringify(raw));
  const put = s => String(s).replace(/\{year\}/g, String(year));
  cfg.year = year;
  // Calendar year in the configured zone. 1 January is always standard time, so one offset serves every year.
  cfg.window = {
    label: String(year),
    start: year + '-01-01T00:00:00' + cfg.yearStartOffset,
    end: (year + 1) + '-01-01T00:00:00' + cfg.yearStartOffset,
  };
  cfg.output = Object.assign({}, cfg.output, { pageName: put(cfg.output.pageName), postsFolder: put(cfg.output.postsFolder) });
  cfg.paths = {
    data: path.join(ROOT, 'data', String(year)),
    out: path.join(ROOT, 'out', String(year)),
    hiddenWords: path.join(ROOT, 'data', 'hidden-words.json'),
  };
  return cfg;
}

function wanted(argv, fallback) {
  const i = argv.indexOf('--year');
  return i === -1 ? fallback : Number(argv[i + 1]);
}

// For a script: the settings for the year on the command line, else the configured year.
// A bad year stops the script here, before it reads or writes anything.
function load(argv) {
  const raw = require('../config/wrapped.json');
  try {
    return apply(raw, wanted(argv || process.argv, raw.year));
  } catch (err) {
    console.error('REFUSED: ' + err.message);
    process.exit(1);
  }
}

module.exports = { apply, wanted, load };
