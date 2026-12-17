"""產生上傳學校 FTP 用的網站資料夾與 zip。

學校規定（StatSoft115 filezilla.htm）：
  - 組別資料夾最上層放 index.htm（全小寫）
  - 只用相對路徑
  - 檔名、資料夾名只用英文、數字、底線
  - 網頁存 UTF-8，<head> 有 <meta charset="utf-8">
  - 影片不上傳，放雲端硬碟後從網站連過去

repo 本身不改名（GitHub Pages 與重跑流程照舊），只在輸出的副本裡：
  1. 把檔名、資料夾名的 '-' 換成 '_'，中文檔名換成英文
  2. 檔名與內文的 Gxx 換成組別編號
  3. 把所有指向 repo 內檔案的相對路徑改成新名字
  4. 有 --video 時把影片位置換成雲端連結

用法：
  python tools/build_school_site.py [--group 07] \
      [--video https://drive.google.com/...] [--out dist/school_site] [--zip path.zip]
"""
import argparse
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parent.parent

# 不放上學校伺服器的檔案
EXCLUDE_PREFIX = ('.github/', '.claude/', 'tools/')
EXCLUDE_FILES = {'.gitignore', '.nojekyll', 'index.html'}  # index.html 只是轉址到 index.htm

# 中文檔名的英文名稱
CJK_RENAME = {
    'S1_平台首頁.png': 'S1_platform_home.png',
    'S2_示範A_P05.png': 'S2_demo_A_P05.png',
    'S3_示範B_P01.png': 'S3_demo_B_P01.png',
    'S4_報名_宵夜場.png': 'S4_signup_late_night.png',
    'S5_分隊比較.png': 'S5_team_split_compare.png',
    'S6_球館校正.png': 'S6_venue_calibration.png',
    'S7_成果網站首頁.png': 'S7_site_home.png',
    'T1_分隊工具_名單.png': 'T1_split_tool_roster.png',
    'T2_分隊工具_三種方法.png': 'T2_split_tool_compare.png',
    'T3_分隊工具_隊伍卡片.png': 'T3_split_tool_teams.png',
    '影片分鏡腳本.md': 'video_storyboard.md',
    '00_階段大綱.md': '00_stage_outline.md',
    '講稿.md': 'speaker_script.md',
    'Q5_Q6_結果說明.md': 'Q5_Q6_results.md',
    '樣張_A_網站同款淺色.png': 'sample_A_light.png',
    '樣張_B_深色舞台.png': 'sample_B_dark.png',
}

TEXT_EXT = {'.htm', '.html', '.js', '.css', '.md', '.json', '.csv', '.txt', '.srt',
            '.R', '.Rmd', '.py', '.sh', '.yml', '.yaml', '.toml', '.cfg', '.ini', '.lock', '.mmd', '.svg', '.diff'}

BOM_EXT = {'.md', '.txt', '.srt', '.csv', '.py', '.R', '.Rmd', '.mmd', '.diff'}

OK_NAME = re.compile(r'^[A-Za-z0-9_.]+$')


def rename_segment(seg: str, group: str) -> str:
    seg = CJK_RENAME.get(seg, seg)
    seg = seg.replace('Gxx', 'G' + group).replace('-', '_')
    return seg


def rename_path(p: str, group: str) -> str:
    return '/'.join(s if s in ('', '.', '..') else rename_segment(s, group) for s in p.split('/'))


def tracked_files():
    out = subprocess.run(['git', 'ls-files', '-z'], cwd=ROOT, check=True, capture_output=True).stdout
    files = []
    for f in out.decode('utf-8').split('\0'):
        if not f or f in EXCLUDE_FILES or f.startswith(EXCLUDE_PREFIX):
            continue
        if '__pycache__' in f or f.endswith('.pyc') or f.endswith('.gitkeep'):
            continue
        files.append(f)
    return files


# 路徑候選：引號、括號、空白之間不含空白的字串
TOKEN = re.compile(r'''(?:(?<=["'(=\s`>\[,])|^)([^\s"'()<>`\[\]{}|,;]+)''', re.M)


def rewrite_text(text: str, file_rel: str, old_set: set, old_dirs: set, group: str) -> str:
    base = PurePosixPath(file_rel).parent

    def fix(m):
        tok = m.group(1)
        if '://' in tok or tok.startswith(('mailto:', 'data:', '#', 'javascript:')):
            return tok
        path_part = re.split(r'[#?]', tok, maxsplit=1)[0]
        rest = tok[len(path_part):]
        if not path_part:
            return tok
        decoded = unquote(path_part)
        stripped = decoded.rstrip('/')
        # 相對於檔案所在資料夾，或相對於網站根目錄
        for anchor in (base, PurePosixPath('.')):
            target = PurePosixPath(*(anchor / stripped).parts)
            # 正規化 ..
            parts = []
            for s in target.parts:
                if s == '..':
                    if parts:
                        parts.pop()
                elif s != '.':
                    parts.append(s)
            norm = '/'.join(parts)
            if norm in old_set or norm in old_dirs:
                new = rename_path(decoded, group)
                return new + rest
        return tok

    text = TOKEN.sub(fix, text)
    return text


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--group', default='', help='組別編號，例如 07；不填就先保留 Gxx')
    ap.add_argument('--video', default='', help='Google 雲端硬碟影片觀看連結（檢視者權限）')
    ap.add_argument('--out', default=str(ROOT / 'dist' / 'school_site'))
    ap.add_argument('--zip', default='')
    a = ap.parse_args()
    group = a.group.strip() or 'xx'
    if group != 'xx' and not re.fullmatch(r'[0-9]{1,3}', group):
        sys.exit('組別編號只能是數字，例如 07')

    files = tracked_files()
    old_set = set(files)
    old_dirs = set()
    for f in files:
        p = PurePosixPath(f).parent
        while str(p) != '.':
            old_dirs.add(str(p))
            p = p.parent

    out = Path(a.out)
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    mapping = {}
    for f in files:
        new = rename_path(f, group)
        bad = [s for s in new.split('/') if not OK_NAME.match(s)]
        if bad:
            sys.exit(f'檔名仍不合規定：{f} -> {new}（請在 CJK_RENAME 加對照）')
        mapping[f] = new
    lower = {}
    for new in mapping.values():
        if new.lower() in lower:
            sys.exit(f'改名後撞名：{new} / {lower[new.lower()]}')
        lower[new.lower()] = new

    for f, new in mapping.items():
        src = ROOT / f
        dst = out / new
        dst.parent.mkdir(parents=True, exist_ok=True)
        if src.suffix in TEXT_EXT or src.suffix.lower() in TEXT_EXT:
            try:
                text = src.read_text(encoding='utf-8')
            except UnicodeDecodeError:
                shutil.copy2(src, dst)
                continue
            text = rewrite_text(text, f, old_set, old_dirs, group)
            text = text.replace('Gxx', 'G' + group)
            if f == 'index.htm':
                if a.video:
                    link = f'<a href="{a.video}" target="_blank" rel="noopener">雲端觀看連結</a>'
                    text = re.sub(r'<!-- VIDEO_LINK -->.*?<!-- /VIDEO_LINK -->', link, text, flags=re.S)
            if src.suffix.lower() in ('.htm', '.html') and not re.search(r'<meta\s+charset=["\']?utf-8', text, re.I):
                text = re.sub(r'<head([^>]*)>', r'<head\1>\n<meta charset="utf-8">', text, count=1, flags=re.I)
            # 伺服器送 .md/.txt 等檔案時通常不帶 charset，瀏覽器會把中文當成亂碼；
            # 加 UTF-8 BOM 讓瀏覽器一定用 UTF-8 讀（網頁、JS、JSON、shell 不加）
            bom = src.suffix in BOM_EXT and not text.isascii() and not text.startswith('\ufeff')
            dst.write_text(('\ufeff' if bom else '') + text, encoding='utf-8', newline='')
        else:
            shutil.copy2(src, dst)

    (out / 'RENAMED_FILES.csv').write_text(
        'repo_path,school_site_path\n' + ''.join(f'{k},{v}\n' for k, v in mapping.items() if k != v),
        encoding='utf-8')

    if a.zip:
        z = Path(a.zip)
        z.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(z, 'w', zipfile.ZIP_DEFLATED) as zf:
            for p in sorted(out.rglob('*')):
                if p.is_file():
                    zf.write(p, p.relative_to(out).as_posix())
    print(f'{len(mapping)} 個檔案 -> {out}（改名 {sum(k != v for k, v in mapping.items())} 個）')


if __name__ == '__main__':
    main()
