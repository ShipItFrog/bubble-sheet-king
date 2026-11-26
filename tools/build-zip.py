"""Build the itch.io upload (from Lampspot): index.html at the zip root plus only the files the game loads.
Usage: python -I tools/build-zip.py <output.zip>"""
import os
import re
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = sys.argv[1]

html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
files = ["index.html", "style.css"] + re.findall(r'<script src="([^"]+)"', html)
missing = [f for f in files if not os.path.exists(os.path.join(ROOT, f))]
if missing:
    sys.exit("missing: %s" % missing)

with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
    for f in files:
        z.write(os.path.join(ROOT, f), f)
print("wrote %s with %d files, %d bytes" % (out, len(files), os.path.getsize(out)))
for f in files:
    print("  " + f)
