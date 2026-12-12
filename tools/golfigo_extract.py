#!/usr/bin/env python3
"""Turn two saved Golfigo pages (holes and tees) into course code for src/domain/courses.ts.

Usage:
  python3 -I tools/golfigo_extract.py HOLES.htm TEES.htm --id forest-hills-hotel-golf --name "Forest Hills Hotel & Golf"

Save the pages in a browser with Ctrl+S: the "Szakaszok" tab is the holes page, the "Elutok" tab is
the tees page (SR, CR, length). The files are treated as data only. The script prints a TypeScript
block on stdout and a check report on stderr, and exits with 1 when a check fails:
  - every hole has par, stroke index and a length for every tee colour
  - each tee's hole lengths add up to the total printed on the tees page
  - par is a whole-course value; stroke indexes do not repeat (18 holes: 1-18 exactly once)
Never add a course whose checks fail. Paste the block above `BUILTIN_COURSES` and add the constant to it.
"""
import argparse, json, re, sys
from html.parser import HTMLParser

COLOURS = {'#FFFFFF': 'white', '#FFEB3B': 'yellow', '#2196F3': 'blue', '#FF3D00': 'red', '#000000': 'black',
           '#CCAD34': 'gold', '#4CAF50': 'green', '#FF9800': 'orange'}
ORDER = ['black', 'gold', 'white', 'yellow', 'blue', 'green', 'red', 'orange']


class Tables(HTMLParser):
    def __init__(self):
        super().__init__()
        self.skip = 0
        self.rows = []
        self.cur = None
        self.cell = None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag in ('script', 'style', 'svg'):
            self.skip += 1
        if tag == 'tr':
            self.cur = []
        if tag in ('td', 'th') and self.cur is not None:
            self.cell = []
        m = re.search(r'background-color:\s*(#[0-9A-Fa-f]{6})', a.get('style', '') or '')
        if self.cell is not None and m:
            self.cell.append(('C', m.group(1).upper()))

    def handle_endtag(self, tag):
        if tag in ('script', 'style', 'svg'):
            self.skip -= 1
        if tag in ('td', 'th') and self.cell is not None and self.cur is not None:
            self.cur.append(self.cell)
            self.cell = None
        if tag == 'tr' and self.cur is not None:
            if self.cur:
                self.rows.append(self.cur)
            self.cur = None

    def handle_data(self, data):
        if not self.skip and self.cell is not None and data.strip():
            self.cell.append(('T', data.strip()))


def load(path):
    p = Tables()
    p.feed(open(path, encoding='utf-8', errors='replace').read())
    return p.rows


def text(cell):
    return ''.join(x[1] for x in cell if x[0] == 'T')


def read_holes(path):
    out = []
    for r in load(path):
        if len(r) < 4 or not re.fullmatch(r'\d+', text(r[0])):
            continue
        lengths, cur = {}, None
        for kind, val in r[3]:
            if kind == 'C':
                cur = COLOURS.get(val, val)
            elif cur and re.fullmatch(r'\d+\s*m', val):
                lengths[cur] = int(re.match(r'\d+', val).group())
                cur = None
        out.append(dict(n=int(text(r[0])), par=int(text(r[1])), si=int(text(r[2])), len=lengths))
    return out


def read_tees(path):
    out = []
    for r in load(path):
        if len(r) < 4:
            continue
        cols = [x[1] for x in r[0] if x[0] == 'C']
        vals = [text(c).replace('\xa0', ' ') for c in r[1:4]]
        if not cols or not re.fullmatch(r'[\d ]+', vals[2].strip() or 'x'):
            continue
        out.append(dict(name=text(r[0]), colour=COLOURS.get(cols[0], cols[0]), sr=float(vals[0]),
                        cr=float(vals[1].replace(',', '.')), total=int(re.sub(r'\D', '', vals[2]))))
    return out


def num(x):
    return str(int(x)) if float(x) == int(x) else str(x)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('holes')
    ap.add_argument('tees')
    ap.add_argument('--id', required=True)
    ap.add_argument('--name', required=True)
    ap.add_argument('--country', default='HU')
    args = ap.parse_args()
    holes, tees = read_holes(args.holes), read_tees(args.tees)
    problems = []
    n = len(holes)
    if n not in (9, 18):
        problems.append(f'{n} holes read, expected 9 or 18')
    si = sorted(h['si'] for h in holes)
    if n == 18 and si != list(range(1, 19)):
        problems.append('stroke indexes are not 1-18 exactly once')
    if n == 9 and len(set(si)) != 9:
        problems.append('stroke indexes repeat')
    colours = [c for c in ORDER if any(c in h['len'] for h in holes)]
    for c in colours:
        missing = [h['n'] for h in holes if c not in h['len']]
        if missing:
            problems.append(f'{c}: no length for holes {missing}')
        printed = {t['total'] for t in tees if t['colour'] == c}
        total = sum(h['len'].get(c, 0) for h in holes)
        if not printed:
            problems.append(f'{c}: no rating row on the tees page')
        elif total not in printed:
            problems.append(f'{c}: holes add up to {total} but the tees page says {sorted(printed)}')
        print(f'{c:7} holes add up to {total:5}  tees page {sorted(printed)}', file=sys.stderr)
    print(f'{n} holes, par {sum(h["par"] for h in holes)}', file=sys.stderr)
    const = re.sub(r'[^A-Z0-9]+', '_', args.id.upper()).strip('_')
    out = [f"/** {args.name}. */", f"export const {const}: Course = {{", f"  id: '{args.id}',", f"  name: '{args.name.replace(chr(92), chr(92) * 2).replace(chr(39), chr(92) + chr(39))}',",
           "  builtin: true,", f"  country: '{args.country}',", "  holes: ["]
    pairs = [f"[{h['par']}, {h['si']}]" for h in holes]
    for i in range(0, len(pairs), 9):
        out.append('    ' + ', '.join(pairs[i:i + 9]) + ',')
    out += ['  ].map(([par, si]) => ({ par, si })),', '  tees: [']
    for c in colours:
        ratings = [f"{{ gender: '{'women' if 'NŐI' in t['name'] else 'men'}', cr: {num(t['cr'])}, sr: {num(t['sr'])} }}" for t in tees if t['colour'] == c]
        out.append(f"    hencse('{c}', '{c}', [{', '.join(ratings)}],")
        out.append(f"      [{', '.join(str(h['len'].get(c, 0)) for h in holes)}]),")
    out += ['  ],', '};', '']
    print('\n'.join(out))
    if problems:
        print('\nCHECKS FAILED:', *problems, sep='\n  ', file=sys.stderr)
        sys.exit(1)
    print('ALL CHECKS PASSED', file=sys.stderr)


if __name__ == '__main__':
    main()
