#!/usr/bin/env python3
"""Send a prompt to Z.ai's GLM models and print the reply.

    python3 tools/ask_glm.py "what is a navmesh"
    python3 tools/ask_glm.py --model glm-4.6 --system "answer in one line" "why is the sky blue"
    cat file.txt | python3 tools/ask_glm.py --model glm-4.6 "summarise this" -

Models: glm-4.5-flash / glm-4.7-flash / glm-4.6v-flash are free; glm-4.6 is
paid (about $0.60 per million input tokens, $2.20 output as of Dec 2026).

Auth: set ZAI_API_KEY, or leave it unset in a cloud session where the agent
proxy injects the key saved in the environment's network secrets. Standard
library only, so there is nothing to install.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request

DEFAULT_BASE = os.environ.get("ZAI_BASE_URL", "https://api.z.ai/api/paas/v4")
# The proxy rewrites this when the real key lives in the environment's secrets.
PLACEHOLDER = "proxy-injects-the-real-key"


def main() -> int:
    p = argparse.ArgumentParser(description="Prompt a GLM model on Z.ai.")
    p.add_argument("prompt", nargs="*", help="the prompt; omit to read stdin")
    p.add_argument("--model", default=os.environ.get("ZAI_MODEL", "glm-4.5-flash"))
    p.add_argument("--system", default=None, help="system prompt")
    p.add_argument("--max-tokens", type=int, default=4096)
    p.add_argument("--temperature", type=float, default=0.6)
    p.add_argument("--base-url", default=DEFAULT_BASE)
    p.add_argument("--timeout", type=int, default=180)
    p.add_argument("--raw", action="store_true", help="print the whole JSON response")
    args = p.parse_args()

    # A bare "-" means "and read stdin too". Without it, stdin is only consulted
    # when no prompt came in as arguments: reading it unconditionally hangs
    # forever whenever stdin is an unfed pipe, which is what a subprocess looks
    # like, and that hang is how this was found.
    words = [w for w in args.prompt if w != "-"]
    want_stdin = "-" in args.prompt
    prompt = " ".join(words).strip()
    piped = "" if not (want_stdin or (not prompt and not sys.stdin.isatty())) \
        else sys.stdin.read().strip()
    if piped:
        prompt = f"{prompt}\n\n{piped}".strip() if prompt else piped
    if not prompt:
        p.error("no prompt given (pass it as arguments or pipe it on stdin)")

    messages = []
    if args.system:
        messages.append({"role": "system", "content": args.system})
    messages.append({"role": "user", "content": prompt})

    body = json.dumps({
        "model": args.model,
        "messages": messages,
        "max_tokens": args.max_tokens,
        "temperature": args.temperature,
        "stream": False,
    }).encode()

    req = urllib.request.Request(
        f"{args.base_url.rstrip('/')}/chat/completions",
        data=body,
        method="POST",
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "Authorization": "Bearer " + os.environ.get("ZAI_API_KEY", PLACEHOLDER),
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=args.timeout) as r:
            payload = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:1200]
        print(f"HTTP {e.code} from {args.base_url}\n{detail}", file=sys.stderr)
        if e.code in (401, 403):
            print("\nThat is an auth failure. Either ZAI_API_KEY is unset and no key is "
                  "saved for api.z.ai, or the key is wrong. A newly saved key can take "
                  "about a minute to take effect.", file=sys.stderr)
        return 2
    except urllib.error.URLError as e:
        print(f"could not reach {args.base_url}: {e.reason}", file=sys.stderr)
        return 3

    if args.raw:
        print(json.dumps(payload, indent=2, ensure_ascii=False))
        return 0

    try:
        choice = payload["choices"][0]["message"]
    except (KeyError, IndexError):
        print(json.dumps(payload, indent=2, ensure_ascii=False))
        return 4

    reasoning = choice.get("reasoning_content")
    if reasoning:
        print(f"[thinking]\n{reasoning.strip()}\n", file=sys.stderr)
    print((choice.get("content") or "").strip())

    usage = payload.get("usage") or {}
    if usage:
        print(
            f"\n[{payload.get('model', args.model)}: "
            f"{usage.get('prompt_tokens', '?')} in, {usage.get('completion_tokens', '?')} out]",
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
