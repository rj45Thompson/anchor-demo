#!/usr/bin/env python3
"""Send a prompt to a Llama model running locally. No account, no API key.

    python3 tools/ask_llama.py "what is a navmesh"
    python3 tools/ask_llama.py --system "answer in one line" "why is the sky blue"
    cat notes.txt | python3 tools/ask_llama.py "summarise this" -

The weights are a GGUF file on disk and the model runs on the CPU in this
container, so nothing leaves the machine and nothing is billed. Expect a few
tokens per second on four cores: fine for short answers, slow for essays.

Set LLAMA_MODEL to point at a different GGUF.
"""
import argparse
import glob
import os
import sys
import time

DEFAULT_DIR = os.environ.get("LLAMA_MODEL_DIR", "/home/user/models")


def find_model(explicit: str | None) -> str:
    if explicit:
        return explicit
    env = os.environ.get("LLAMA_MODEL")
    if env:
        return env
    found = sorted(glob.glob(os.path.join(DEFAULT_DIR, "*.gguf")))
    if not found:
        sys.exit(f"no .gguf found in {DEFAULT_DIR}; pass --model or set LLAMA_MODEL")
    # Prefer the largest, which is usually the most capable one present.
    return max(found, key=os.path.getsize)


def main() -> int:
    p = argparse.ArgumentParser(description="Prompt a local Llama model.")
    p.add_argument("prompt", nargs="*", help="the prompt; omit to read stdin")
    p.add_argument("--model", default=None, help="path to a .gguf file")
    p.add_argument("--system", default="You are a concise, accurate assistant.")
    p.add_argument("--max-tokens", type=int, default=1024)
    p.add_argument("--temperature", type=float, default=0.6)
    p.add_argument("--ctx", type=int, default=8192)
    p.add_argument("--threads", type=int, default=os.cpu_count() or 4)
    p.add_argument("--quiet", action="store_true", help="suppress the timing line")
    p.add_argument("--think", action="store_true",
                   help="let a reasoning model think out loud; off by default so the\n                        token budget goes to the answer")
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

    model_path = find_model(args.model)

    # Qwen3 and friends reason inside <think></think> before answering, which
    # eats the whole token budget on a short --max-tokens and leaves nothing for
    # the answer. "/no_think" is the documented switch for that family; models
    # that do not know it treat it as ordinary text.
    if not args.think:
        prompt = prompt + " /no_think"

    try:
        from llama_cpp import Llama
    except ImportError:
        sys.exit("llama_cpp is not installed. Run: pip install llama-cpp-python")

    t0 = time.time()
    llm = Llama(
        model_path=model_path,
        n_ctx=args.ctx,
        n_threads=args.threads,
        verbose=False,
    )
    loaded = time.time() - t0

    t1 = time.time()
    out = llm.create_chat_completion(
        messages=[
            {"role": "system", "content": args.system},
            {"role": "user", "content": prompt},
        ],
        max_tokens=args.max_tokens,
        temperature=args.temperature,
    )
    gen = time.time() - t1

    text = out["choices"][0]["message"]["content"]
    # Separate reasoning from the answer however the model marked it, including
    # an unclosed block from a budget that ran out mid-thought.
    think = ""
    if "<think>" in text:
        head, _, rest = text.partition("<think>")
        think, closed, tail = rest.partition("</think>")
        text = (head + tail) if closed else head
    if think.strip() and not args.quiet:
        print(f"[thinking]\n{think.strip()}\n", file=sys.stderr)
    text = text.strip()
    if not text:
        print("the model produced only reasoning and no answer; raise --max-tokens",
              file=sys.stderr)
    print(text)

    if not args.quiet:
        used = out.get("usage", {})
        n_out = used.get("completion_tokens", 0)
        rate = f"{n_out / gen:.1f} tok/s" if gen > 0 and n_out else "?"
        print(
            f"\n[{os.path.basename(model_path)}: loaded in {loaded:.0f}s, "
            f"{n_out} tokens in {gen:.0f}s, {rate}]",
            file=sys.stderr,
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
