"""Build the single-file dashboard from the scored check-ins.

Usage:
    python code/build_site.py --scored data/checkins_scored.json \
        --template code/site_template.html --output index.html

The result is one self-contained HTML file. Open it in any browser; no server is needed.
"""
import argparse, json


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--scored", required=True)
    ap.add_argument("--template", required=True)
    ap.add_argument("--output", required=True)
    args = ap.parse_args()

    template = open(args.template, encoding="utf-8").read()
    data = json.load(open(args.scored, encoding="utf-8"))
    if template.count("__DATA__") != 1:
        raise SystemExit("template must contain the placeholder __DATA__ exactly once")
    blob = json.dumps(data, ensure_ascii=False).replace("</", "<\\/")   # keep the JSON safe inside <script>
    open(args.output, "w", encoding="utf-8").write(template.replace("__DATA__", blob))
    n = sum(len(p["sessions"]) for p in data["patients"])
    print("wrote %s with %d patients and %d check-ins" % (args.output, len(data["patients"]), n))


if __name__ == "__main__":
    main()
