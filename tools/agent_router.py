#!/usr/bin/env python3
"""Multi-provider model router with failure-based fallback and a decision trace.

Built as coursework scaffolding for an agentic-AI course. It gives several
model providers one interface, tries them in a policy order, falls back when a
provider fails, trips a circuit breaker on a provider that keeps failing, and
writes a JSONL trace of every decision so the routing can be reported on.

    python3 tools/agent_router.py "summarise the CAP theorem in two sentences"
    python3 tools/agent_router.py --task hard "derive the cost of a 7% frame win"
    python3 tools/agent_router.py --task cheap --trace run.jsonl "tag this text"
    python3 tools/agent_router.py --probe        # report provider health only

WHAT COUNTS AS A FAILURE, AND WHAT DOES NOT
    Fallback fires on transport and capacity faults: timeouts, connection
    errors, HTTP 429 and 5xx, an empty completion, or a response that fails the
    caller's validator. Those are the faults a second provider can actually
    cure.

    It deliberately does not fall back when a provider declines a request on
    policy grounds. That is not a fault, so retrying it elsewhere is not
    resilience: the first answer was the considered one, and a router that
    keeps asking around until some model says yes has not become more reliable,
    it has only stopped listening. Routing on refusal also wrecks the thing
    this class of system is judged on, which is whether the trace explains the
    outcome. A HTTP 451 or an explicit policy refusal is therefore recorded as
    a terminal result, like a 400, and the chain stops.
"""
from __future__ import annotations

import argparse
import json
import os
import random
import subprocess
import sys
import time
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from typing import Callable, Iterable

HERE = os.path.dirname(os.path.abspath(__file__))


# --------------------------------------------------------------------------- faults
class Fault(Exception):
    """A provider failed in a way a different provider might survive."""


class Terminal(Exception):
    """A provider answered definitively. Do not try anyone else."""


# --------------------------------------------------------------------------- providers
@dataclass
class Provider:
    name: str
    kind: str                      # "local" | "hosted"
    call: Callable[[list[dict], dict], str]
    cost_per_mtok: float = 0.0     # input side, USD, 0 for local
    breaker_after: int = 3
    breaker_seconds: float = 120.0
    _fails: int = field(default=0, repr=False)
    _open_until: float = field(default=0.0, repr=False)

    @property
    def available(self) -> bool:
        return time.time() >= self._open_until

    def record(self, ok: bool) -> None:
        if ok:
            self._fails = 0
            self._open_until = 0.0
            return
        self._fails += 1
        if self._fails >= self.breaker_after:
            self._open_until = time.time() + self.breaker_seconds


def _local_llama(messages: list[dict], opts: dict) -> str:
    """Runs the GGUF in this container through tools/ask_llama.py."""
    system = next((m["content"] for m in messages if m["role"] == "system"), None)
    user = "\n\n".join(m["content"] for m in messages if m["role"] == "user")
    cmd = [sys.executable, os.path.join(HERE, "ask_llama.py"), "--quiet",
           "--max-tokens", str(opts.get("max_tokens", 1024))]
    # Name the weights explicitly. Letting ask_llama pick the largest .gguf is
    # fine by hand and wrong here: adding a model would silently change which
    # one a named provider runs, and the benchmark would compare the wrong two.
    if opts.get("model_path"):
        cmd += ["--model", opts["model_path"]]
    if system:
        cmd += ["--system", system]
    cmd.append(user)
    try:
        r = subprocess.run(cmd, capture_output=True, text=True,
                           stdin=subprocess.DEVNULL,
                           timeout=opts.get("timeout", 600))
    except subprocess.TimeoutExpired as e:
        raise Fault(f"local llama timed out after {e.timeout:.0f}s") from e
    if r.returncode != 0:
        raise Fault(f"local llama exited {r.returncode}: {r.stderr.strip()[:300]}")
    return r.stdout.strip()


def _zai(messages: list[dict], opts: dict) -> str:
    """Z.ai GLM over the OpenAI-compatible endpoint."""
    base = os.environ.get("ZAI_BASE_URL", "https://api.z.ai/api/paas/v4")
    body = json.dumps({
        "model": opts.get("model", os.environ.get("ZAI_MODEL", "glm-4.5-flash")),
        "messages": messages,
        "max_tokens": opts.get("max_tokens", 1024),
        "temperature": opts.get("temperature", 0.6),
        "stream": False,
    }).encode()
    req = urllib.request.Request(
        f"{base.rstrip('/')}/chat/completions", data=body, method="POST",
        headers={"Content-Type": "application/json",
                 "Authorization": "Bearer " + os.environ.get("ZAI_API_KEY", "proxy-injects-the-real-key")},
    )
    try:
        with urllib.request.urlopen(req, timeout=opts.get("timeout", 180)) as r:
            payload = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")[:300]
        if e.code in (408, 429) or e.code >= 500:
            raise Fault(f"z.ai HTTP {e.code}: {detail}") from e
        if e.code in (400, 451):
            raise Terminal(f"z.ai HTTP {e.code}: {detail}") from e
        # 401/403 are configuration, not capacity. A second provider will not
        # fix a missing key, but the chain should still continue past it.
        raise Fault(f"z.ai HTTP {e.code} (configuration): {detail}") from e
    except urllib.error.URLError as e:
        raise Fault(f"z.ai unreachable: {e.reason}") from e
    try:
        if payload["choices"][0].get("finish_reason") in ("sensitive", "content_filter"):
            raise Terminal("z.ai stopped on its content policy")
        text = payload["choices"][0]["message"].get("content") or ""
    except (KeyError, IndexError):
        raise Fault(f"z.ai returned no choices: {json.dumps(payload)[:300]}")
    if not text.strip():
        raise Fault("z.ai returned an empty completion")
    return text.strip()


MODEL_DIR = os.environ.get("LLAMA_MODEL_DIR", "/home/user/models")
LLAMA_GGUF = os.path.join(MODEL_DIR, "Llama-3.1-8B-Instruct-Q4_K_M.gguf")
QWEN_GGUF = os.path.join(MODEL_DIR, "Qwen3-8B-Q4_K_M.gguf")


def _local_with(path: str):
    return lambda msgs, opts: _local_llama(msgs, {**opts, "model_path": path})


def build_providers() -> dict[str, Provider]:
    return {
        "local": Provider("local", "local", _local_with(LLAMA_GGUF), cost_per_mtok=0.0),
        "qwen-local": Provider("qwen-local", "local", _local_with(QWEN_GGUF), cost_per_mtok=0.0),
        "glm-flash": Provider("glm-flash", "hosted", _zai, cost_per_mtok=0.0),
        "glm-4.6": Provider("glm-4.6", "hosted",
                            lambda m, o: _zai(m, {**o, "model": "glm-4.6"}),
                            cost_per_mtok=0.60),
    }


# Task classes pick an order. Cheapest capable provider first, so the expensive
# one is only reached when the cheap ones genuinely fail.
POLICIES: dict[str, list[str]] = {
    "cheap": ["local", "qwen-local", "glm-flash"],
    "default": ["glm-flash", "qwen-local", "local", "glm-4.6"],
    "hard": ["glm-4.6", "glm-flash", "qwen-local"],
    "offline": ["qwen-local", "local"],
}


# --------------------------------------------------------------------------- router
@dataclass
class Attempt:
    provider: str
    ok: bool
    seconds: float
    detail: str = ""


def route(
    messages: list[dict],
    task: str = "default",
    providers: dict[str, Provider] | None = None,
    validator: Callable[[str], bool] | None = None,
    opts: dict | None = None,
    retries_per_provider: int = 2,
    trace_path: str | None = None,
) -> tuple[str, list[Attempt]]:
    """Try the policy order until one provider returns a valid answer."""
    providers = providers or build_providers()
    opts = opts or {}
    order: Iterable[str] = POLICIES.get(task, POLICIES["default"])
    attempts: list[Attempt] = []

    for name in order:
        p = providers.get(name)
        if p is None:
            continue
        if not p.available:
            attempts.append(Attempt(name, False, 0.0, "circuit breaker open"))
            continue

        for n in range(retries_per_provider):
            t0 = time.time()
            try:
                text = p.call(messages, opts)
                if validator and not validator(text):
                    raise Fault("response failed the caller's validator")
            except Terminal as e:
                p.record(True)
                attempts.append(Attempt(name, False, time.time() - t0, f"terminal: {e}"))
                _write_trace(trace_path, task, attempts, None)
                raise
            except Fault as e:
                p.record(False)
                attempts.append(Attempt(name, False, time.time() - t0, str(e)[:300]))
                if n + 1 < retries_per_provider:
                    time.sleep(min(8.0, 0.75 * 2 ** n) * (0.6 + random.random() * 0.8))
                continue
            else:
                p.record(True)
                attempts.append(Attempt(name, True, time.time() - t0))
                _write_trace(trace_path, task, attempts, name)
                return text, attempts

    _write_trace(trace_path, task, attempts, None)
    raise Fault("every provider in the policy failed; see the trace")


def _write_trace(path: str | None, task: str, attempts: list[Attempt], winner: str | None) -> None:
    if not path:
        return
    rec = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "task": task,
        "winner": winner,
        "attempts": [a.__dict__ for a in attempts],
    }
    with open(path, "a", encoding="utf-8") as f:
        f.write(json.dumps(rec) + "\n")


# --------------------------------------------------------------------------- cli
def main() -> int:
    p = argparse.ArgumentParser(description="Route a prompt across model providers.")
    p.add_argument("prompt", nargs="*")
    p.add_argument("--task", default="default", choices=sorted(POLICIES))
    p.add_argument("--system", default=None)
    p.add_argument("--max-tokens", type=int, default=1024)
    p.add_argument("--trace", default=None, help="append a JSONL decision record here")
    p.add_argument("--probe", action="store_true", help="health-check every provider and exit")
    p.add_argument("--probe-timeout", type=int, default=120,
                   help="seconds a provider gets to answer a probe before it counts as down")
    args = p.parse_args()

    providers = build_providers()

    if args.probe:
        # A probe has to answer quickly to be worth running. A local model that
        # has not answered in two minutes is down as far as the caller cares,
        # so this does not inherit the generous per-call timeout.
        msgs = [{"role": "user", "content": "Reply with the single word: ok"}]
        for name, prov in providers.items():
            t0 = time.time()
            try:
                out = prov.call(msgs, {"max_tokens": 8, "timeout": args.probe_timeout})
                print(f"{name:10s} UP    {time.time()-t0:5.1f}s  {out[:60]!r}")
            except Exception as e:  # noqa: BLE001 - a probe reports whatever it hits
                print(f"{name:10s} DOWN  {time.time()-t0:5.1f}s  {str(e)[:110]}")
        return 0

    prompt = " ".join(args.prompt).strip()
    piped = "" if sys.stdin.isatty() else sys.stdin.read().strip()
    if piped:
        prompt = f"{prompt}\n\n{piped}".strip() if prompt else piped
    if not prompt:
        p.error("no prompt given")

    messages = ([{"role": "system", "content": args.system}] if args.system else []) + \
               [{"role": "user", "content": prompt}]

    try:
        text, attempts = route(messages, task=args.task, providers=providers,
                               opts={"max_tokens": args.max_tokens},
                               trace_path=args.trace)
    except Terminal as e:
        print(f"stopped, not retried elsewhere: {e}", file=sys.stderr)
        return 3
    except Fault as e:
        print(f"all providers failed: {e}", file=sys.stderr)
        return 1

    print(text)
    chain = " -> ".join(f"{a.provider}{'' if a.ok else ' (failed)'}" for a in attempts)
    print(f"\n[{args.task}: {chain}]", file=sys.stderr)
    return 0


if __name__ == "__main__":
    sys.exit(main())
