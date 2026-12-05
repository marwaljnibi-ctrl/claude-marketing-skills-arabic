#!/usr/bin/env python3
"""Free text-to-image via Pollinations.ai (no API key). Standard library only."""
import argparse, random, sys, time, urllib.parse, urllib.request

BASE = "https://image.pollinations.ai/prompt/"

def build_url(prompt, width, height, model, seed):
    q = urllib.parse.urlencode({
        "width": width, "height": height, "model": model,
        "seed": seed, "nologo": "true", "enhance": "true",
    })
    return BASE + urllib.parse.quote(prompt, safe="") + "?" + q

def download(url, out, tries=3):
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "free-image-skill"})
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
                if not r.headers.get("Content-Type", "").startswith("image"):
                    raise RuntimeError("response is not an image")
            with open(out, "wb") as f:
                f.write(data)
            return True
        except Exception as e:  # network blocked, timeout, 5xx...
            last = e
            time.sleep(3 * (i + 1))
    print(f"DOWNLOAD FAILED: {last}", file=sys.stderr)
    return False

def main():
    p = argparse.ArgumentParser()
    p.add_argument("prompt")
    p.add_argument("--width", type=int, default=1024)
    p.add_argument("--height", type=int, default=1024)
    p.add_argument("--model", default="flux")
    p.add_argument("--seed", type=int)
    p.add_argument("--count", type=int, default=1)
    p.add_argument("--out", default="image.jpg")
    p.add_argument("--link-only", action="store_true")
    a = p.parse_args()

    ok = True
    for n in range(a.count):
        seed = a.seed if (a.seed is not None and a.count == 1) else random.randint(1, 10**8)
        url = build_url(a.prompt, a.width, a.height, a.model, seed)
        out = a.out if a.count == 1 else a.out.replace(".", f"_{n+1}.", 1) if "." in a.out else f"{a.out}_{n+1}"
        print(f"LINK: {url}")
        if not a.link_only:
            if download(url, out):
                print(f"SAVED: {out}")
            else:
                ok = False
    if not ok:
        print("Give the user the LINK above to open in a browser.", file=sys.stderr)
        sys.exit(2)

if __name__ == "__main__":
    main()
