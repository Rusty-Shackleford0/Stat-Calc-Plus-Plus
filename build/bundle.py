#!/usr/bin/env python3
"""Bundle StatCalc ++ into one self contained HTML file.

Usage (from the StatCalcPlusPlus folder):
    python3 build/bundle.py
    python3 build/bundle.py --src src --out shell/wwwroot/statcalcplusplus.html

Adapted from the original StatCalc2 bundler (SHA-256 f72c5084cdcd0910676daf6d82d143a4586acabb65e03c30a5e28bec1e54e858).
What it does:
  1. Reads src/index.html.
  2. Replaces each stylesheet link with an inline <style> block.
  3. Replaces each font url() with an embedded base64 data URI (Jost and the four look fonts).
  4. Replaces each <script src> with an inline <script> block, in the same order.
  5. Places src/app/statcalcplusplus-app.js inside the shell script at its APP SLOT line, because the
     app runs inside the shell's own function scope, where the template's demo app ran.
  6. Carries the Jost license (fonts/OFL.txt) inside the page, as the OFL requires.
  7. Writes the source hash into the footer and a .sha256 file beside the output.
  8. The output is the page the C# shell serves: shell/wwwroot/statcalcplusplus.html.

The output is deterministic: the same src folder always gives the same file and hash.
Standard library only. Nothing is downloaded.
"""
import argparse
import base64
import hashlib
import os
import re
import sys

LINK = re.compile(r'<link rel="stylesheet" href="([^"]+)">')
SCRIPT = re.compile(r'<script src="([^"]+)"></script>')
FONT_URL = re.compile(r'url\("([^"]+\.ttf)"\)')
APP_SLOT = re.compile(r'^/\* APP SLOT: bundle\.py places src/([^ ]+) here\..*\*/$', re.M)
FOOTER_SLOT = '<div id="buildHash"></div>'
LICENSE_SLOT = "</main>"


def fail(message):
    sys.exit("bundle failed: " + message)


def read_text(path):
    if not os.path.isfile(path):
        fail("missing file " + path)
    with open(path, "r", encoding="utf-8") as handle:
        return handle.read()


def sha256_file(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def source_manifest(src):
    """Every file under src with its sha256, sorted by path."""
    rows = []
    for folder, _, files in os.walk(src):
        for name in files:
            full = os.path.join(folder, name)
            rel = os.path.relpath(full, src).replace(os.sep, "/")
            rows.append((rel, sha256_file(full)))
    rows.sort()
    return rows


def source_hash(manifest):
    text = "".join(h + "  " + rel + "\n" for rel, h in manifest)
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def inline_fonts(css, css_path):
    base = os.path.dirname(css_path)

    def embed(match):
        font = os.path.normpath(os.path.join(base, match.group(1)))
        if not os.path.isfile(font):
            fail("missing font " + font)
        with open(font, "rb") as handle:
            data = base64.b64encode(handle.read()).decode("ascii")
        return 'url("data:font/ttf;base64,' + data + '")'

    return FONT_URL.sub(embed, css)


def bundle(src, out):
    index_path = os.path.join(src, "index.html")
    page = read_text(index_path)
    slots = []

    def style(match):
        css_path = os.path.join(src, match.group(1))
        css = inline_fonts(read_text(css_path), css_path)
        return "<style>\n/* " + match.group(1) + " */\n" + css + "</style>"

    def place_app(match):
        slots.append(match.group(1))
        app = read_text(os.path.join(src, match.group(1)))
        if APP_SLOT.search(app):
            fail(match.group(1) + " holds an APP SLOT line of its own")
        return "/* " + match.group(1) + " */\n" + app

    def script(match):
        js = read_text(os.path.join(src, match.group(1)))
        js = APP_SLOT.sub(place_app, js)
        if "</script" in js.lower():
            fail(match.group(1) + " contains a closing script tag and cannot be inlined")
        return "<script>\n/* " + match.group(1) + " */\n" + js + "</script>"

    page, styles = LINK.subn(style, page)
    page, scripts = SCRIPT.subn(script, page)
    if len(slots) != 1:
        fail("expected one APP SLOT in the shell script, found " + str(len(slots)))

    license_text = read_text(os.path.join(src, "fonts", "OFL.txt"))
    if "</script" in license_text.lower():
        fail("OFL.txt cannot be carried inside the page")
    if LICENSE_SLOT not in page:
        fail("no </main> in index.html to place the font license after")
    page = page.replace(
        LICENSE_SLOT,
        LICENSE_SLOT + '\n\n<script type="text/plain" id="jostLicense">\n' + license_text + "</script>",
        1,
    )

    manifest = source_manifest(src)
    digest = source_hash(manifest)
    if FOOTER_SLOT not in page:
        fail("no build hash slot in the footer of index.html")
    page = page.replace(
        FOOTER_SLOT,
        '<div id="buildHash">Single file build. Source sha256: <code>' + digest + "</code></div>",
        1,
    )

    leftover = re.findall(r'(?:src|href)="(?!data:)[^"#]+"', page)
    if leftover:
        fail("references left outside the page: " + ", ".join(leftover))

    os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
    with open(out, "w", encoding="utf-8", newline="\n") as handle:
        handle.write(page)
    file_digest = sha256_file(out)
    with open(out + ".sha256", "w", encoding="utf-8", newline="\n") as handle:
        handle.write(file_digest + "  " + os.path.basename(out) + "\n")

    print("styles inlined:  " + str(styles))
    print("scripts inlined: " + str(scripts))
    print("app placed:      " + slots[0])
    print("source files:    " + str(len(manifest)))
    print("source sha256:   " + digest)
    print("output:          " + out + " (" + str(os.path.getsize(out)) + " bytes)")
    print("output sha256:   " + file_digest)


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    parser = argparse.ArgumentParser(description="Bundle StatCalc ++ into one HTML file.")
    parser.add_argument("--src", default=os.path.join(root, "src"))
    parser.add_argument("--out", default=os.path.join(root, "shell", "wwwroot", "statcalcplusplus.html"))
    args = parser.parse_args()
    bundle(os.path.abspath(args.src), os.path.abspath(args.out))


if __name__ == "__main__":
    main()
