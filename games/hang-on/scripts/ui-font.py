#!/usr/bin/env python3
"""
界面字体（3.0）：把游戏里写到的中文字从 Chiron GoRound（圆体，SIL OFL 1.1）里挑出来，只留 800 这一档，合成一个小文件；
英文和数字用 Baloo 2 800（SIL OFL 1.1）。结果放 src/ui/fonts/，跟着页面自己发，不用 Google Fonts。

什么时候跑：加了新的中文、发现有的字细一截（字体里没有的字退回系统字体，不会缺字）。
  pip install fonttools brotli
  python3 scripts/ui-font.py            # 自己从 npm 下两个字体包到临时文件夹

全角标点不收：这个字体的 ，。！？ 是港台样子（在正中间），简体用系统的。
"""
import json, os, re, subprocess, sys, tempfile
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'src/ui/fonts')
WEIGHT = 800


def strip_comments(s: str) -> str:
    """去掉 // 和 /* */ 注释，引号里的不动。"""
    out, i, n = [], 0, len(s)
    while i < n:
        c = s[i]
        if c in '\'"`':
            j = i + 1
            while j < n and s[j] != c:
                j += 2 if s[j] == '\\' else 1
            out.append(s[i:j + 1])
            i = j + 1
        elif s.startswith('//', i):
            i = s.find('\n', i)
            if i < 0:
                break
        elif s.startswith('/*', i):
            i = s.find('*/', i) + 2
        else:
            out.append(c)
            i += 1
    return ''.join(out)


def used_chars() -> set[str]:
    chars: set[str] = set()
    for base, dirs, files in os.walk(ROOT):
        dirs[:] = [d for d in dirs if d not in ('node_modules', 'dist', 'scripts', 'server', 'dev', 'proto', 'art', '.wrangler')]
        for f in files:
            p = os.path.join(base, f)
            if f.endswith('.test.ts') or f in ('music.html', 'play.html', 'README.md', 'CONTRACTS.md'):
                continue
            if f.endswith(('.ts', '.html')):
                s = open(p, encoding='utf8').read()
                chars |= set(re.sub(r'<!--.*?-->', '', s, flags=re.S) if f.endswith('.html') else strip_comments(s))
            elif f.endswith('.json') and os.sep + 'levels' in base:
                chars |= set(open(p, encoding='utf8').read())
    return {c for c in chars if '\u4e00' <= c <= '\u9fff'}


def npm(pkg: str, tmp: str) -> str:
    tgz = subprocess.run(['npm', 'pack', pkg], cwd=tmp, check=True, capture_output=True, text=True).stdout.strip().splitlines()[-1]
    d = os.path.join(tmp, re.sub(r'\W+', '-', pkg))
    os.makedirs(d)
    subprocess.run(['tar', 'xzf', tgz, '-C', d], cwd=tmp, check=True)
    return os.path.join(d, 'package')


def main() -> None:
    chars = used_chars()
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        cn = npm('@fontsource-variable/chiron-goround-tc@5.3.2', tmp)
        parts, left = [], {ord(c) for c in chars}
        for f in sorted(os.listdir(os.path.join(cn, 'files'))):
            if not f.endswith('-wght-normal.woff2'):
                continue
            font = TTFont(os.path.join(cn, 'files', f))
            have = left & set(font.getBestCmap())
            if not have:
                continue
            left -= have
            opt = subset.Options()
            opt.layout_features = []
            opt.hinting = False
            opt.notdef_outline = True
            opt.drop_tables += ['STAT', 'MVAR', 'GPOS', 'GSUB', 'GDEF', 'vhea', 'vmtx', 'VORG', 'BASE']
            sub = subset.Subsetter(opt)
            sub.populate(unicodes=have)
            sub.subset(font)
            font = instancer.instantiateVariableFont(font, {'wght': WEIGHT})
            p = os.path.join(tmp, f'part-{len(parts)}.ttf')
            font.flavor = None
            font.save(p)
            parts.append(p)
        merged = Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
        merged.flavor = 'woff2'
        merged.save(os.path.join(OUT, 'sc.woff2'))
        lat = npm('@fontsource/baloo-2@5.3.1', tmp)
        for a, b in ((os.path.join(lat, 'files/baloo-2-latin-800-normal.woff2'), 'latin.woff2'), (os.path.join(cn, 'LICENSE'), 'OFL-ChironGoRound.txt'), (os.path.join(lat, 'LICENSE'), 'OFL-Baloo2.txt')):
            open(os.path.join(OUT, b), 'wb').write(open(a, 'rb').read())
    print(f'{len(chars)} 个字，没找到 {len(left)} 个：{"".join(map(chr, sorted(left)))}')
    for f in ('sc.woff2', 'latin.woff2'):
        print(f, os.path.getsize(os.path.join(OUT, f)))


if __name__ == '__main__':
    main()
