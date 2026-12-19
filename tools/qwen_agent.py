#!/usr/bin/env python3
"""A tool-using agent driven by a local model. Runs shell, reads and writes files.

    python3 tools/qwen_agent.py "list the mcpServers in my Claude config"
    python3 tools/qwen_agent.py --go "install the meshy MCP server and set its key"
    MESHY_API_KEY=... python3 tools/qwen_agent.py --go --secret MESHY_API_KEY "..."

On Windows it shells through PowerShell, on Linux and macOS through bash, so the
same agent does the Windows job (install an MCP server, set its key, restart) and
the Linux one. It has to run ON the machine it is meant to change: a cloud
session cannot reach a desktop, so for BEAST, launch it on BEAST.

SECRETS
  Never put a key in the prompt. Put it in an environment variable and name that
  variable with --secret. The agent is told the variable exists and is told to
  reference it as $env:NAME (PowerShell) or $NAME (bash); the value is never
  placed in the model's context, never written to the step log, and is redacted
  from any command output the model is shown. The shell expands it at execution
  time, so the key reaches the config file without ever passing through the
  model.

SAFETY
  Dry run by default: commands are printed, not executed, so you can see the plan
  before it touches anything. --go executes. An 8B model drives this, so it is
  wrong sometimes; --max-steps caps the damage and every command is logged.
  Commands matching DENY are refused outright whatever the model asks for.
"""
from __future__ import annotations

import argparse
import json
import os
import platform
import re
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from agent_router import Fault, build_providers, POLICIES, route  # noqa: E402

WINDOWS = platform.system() == "Windows"
SHELL_NAME = "PowerShell" if WINDOWS else "bash"

# Refused no matter what the model proposes. Not a complete defence, a floor.
DENY = [
    r"\brm\s+-rf\s+/(?!\w)", r"\bRemove-Item\b[^\n]*\b-Recurse\b[^\n]*\b[A-Za-z]:\\\s*$",
    r"\bmkfs\b", r"\bdd\s+if=.*of=/dev/", r"\bFormat-Volume\b", r"\bformat\s+[a-z]:",
    r":\(\)\s*\{.*\};\s*:", r"\bshutdown\b", r"\bRestart-Computer\b",
    r"\bgit\s+push\b[^\n]*--force", r"\bcurl\b[^\n]*\|\s*(ba)?sh",
    r"\bInvoke-Expression\b[^\n]*\bInvoke-WebRequest\b",
]

TOOLS_DOC = """\
You work by emitting one JSON object per reply and nothing else. No prose, no
markdown fence. One of:

  {"tool": "shell", "command": "<one %(shell)s command>", "why": "<short reason>"}
  {"tool": "read_file", "path": "<path>"}
  {"tool": "write_file", "path": "<path>", "content": "<full new contents>"}
  {"done": true, "answer": "<what you found or changed>"}

Rules:
- One step at a time. You see each result before choosing the next step.
- Read a config file before you write it, and write back the whole file.
- Never print, echo or inspect a secret's value. Reference it only as the
  variable: %(secretref)s. The shell substitutes it.
- If a step fails, read the error and try a different approach, or stop with
  done and say what blocked you.
"""


def deny_reason(cmd: str) -> str | None:
    for pat in DENY:
        if re.search(pat, cmd, re.I):
            return f"refused by the agent's deny list (pattern {pat!r})"
    return None


def redact(text: str, secrets: dict[str, str]) -> str:
    for name, val in secrets.items():
        if val and len(val) >= 6:
            text = text.replace(val, f"$<{name} redacted>")
    return text


def run_shell(cmd: str, timeout: int) -> tuple[int, str]:
    if WINDOWS:
        argv = ["powershell", "-NoProfile", "-NonInteractive", "-Command", cmd]
    else:
        argv = ["bash", "-lc", cmd]
    try:
        r = subprocess.run(argv, capture_output=True, text=True,
                           stdin=subprocess.DEVNULL, timeout=timeout)
    except subprocess.TimeoutExpired:
        return 124, f"timed out after {timeout}s"
    out = (r.stdout or "") + (("\n[stderr]\n" + r.stderr) if r.stderr.strip() else "")
    return r.returncode, out.strip()


def extract_json(text: str) -> dict | None:
    text = re.sub(r"^\s*```(?:json)?|```\s*$", "", text.strip(), flags=re.M)
    start = text.find("{")
    if start < 0:
        return None
    depth, instr, esc = 0, False, False
    for i, ch in enumerate(text[start:], start):
        if instr:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == '"':
                instr = False
            continue
        if ch == '"':
            instr = True
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                try:
                    return json.loads(text[start:i + 1])
                except json.JSONDecodeError:
                    return None
    return None


def main() -> int:
    p = argparse.ArgumentParser(description="A local model with shell and file tools.")
    p.add_argument("task", nargs="+")
    p.add_argument("--go", action="store_true", help="execute commands instead of printing them")
    p.add_argument("--task-policy", default="offline",
                   help="router policy: offline keeps it on the local models")
    p.add_argument("--secret", action="append", default=[],
                   help="name an environment variable holding a secret; repeatable")
    p.add_argument("--max-steps", type=int, default=12)
    p.add_argument("--timeout", type=int, default=120, help="per command")
    p.add_argument("--log", default=None, help="append a JSONL record of every step")
    a = p.parse_args()

    secrets = {}
    for name in a.secret:
        val = os.environ.get(name)
        if not val:
            sys.exit(f"--secret {name} given but ${name} is not set in the environment")
        secrets[name] = val

    secretref = ", ".join(f"$env:{n}" if WINDOWS else f"${n}" for n in secrets) or "(none given)"
    system = (TOOLS_DOC % {"shell": SHELL_NAME, "secretref": secretref}) + (
        f"\nYou are on {platform.system()}. The shell is {SHELL_NAME}.\n"
        + (f"These secrets exist in the environment and may be referenced by name, "
           f"never printed: {', '.join(secrets)}.\n" if secrets else "")
    )

    providers = build_providers()
    task = " ".join(a.task)
    print(f"task   : {task}")
    print(f"shell  : {SHELL_NAME} on {platform.system()}")
    print(f"mode   : {'EXECUTING' if a.go else 'dry run, commands printed not run'}")
    if secrets:
        print(f"secrets: {', '.join(secrets)} (values never shown to the model)")
    print()

    transcript = [{"role": "user", "content": f"Task: {task}"}]
    seen: dict[str, str] = {}   # command -> result, to catch the model relooping
    for step in range(1, a.max_steps + 1):
        msgs = [{"role": "system", "content": system}] + transcript
        try:
            text, attempts = route(msgs, task=a.task_policy, providers=providers,
                                   validator=lambda t: extract_json(t) is not None,
                                   opts={"max_tokens": 700, "temperature": 0.1,
                                         "timeout": 600})
        except Fault as e:
            print(f"step {step}: no provider returned usable JSON: {e}", file=sys.stderr)
            return 1

        act = extract_json(text) or {}
        who = next((x.provider for x in attempts if x.ok), "?")

        if act.get("done"):
            print(f"\ndone ({who}): {act.get('answer', '')}")
            return 0

        tool = act.get("tool")
        result = ""
        if tool == "shell":
            cmd = act.get("command", "")
            print(f"step {step} [{who}] shell: {cmd}")
            if act.get("why"):
                print(f"         why: {act['why']}")
            bad = deny_reason(cmd)
            if bad:
                result = bad
                print(f"         {bad}")
            elif cmd in seen:
                # An 8B model will happily rerun the same command forever. Hand
                # back the earlier result and say so, rather than spending a step.
                result = ("You already ran this exact command. Its result was:\n"
                          + seen[cmd]
                          + "\n\nDo not run it again. Either take a different step, or "
                            'reply {"done": true, "answer": "..."} using what you have.')
                print("         already run this step; replaying the earlier result")
            elif not a.go:
                result = "dry run: not executed. Assume it would have worked and continue planning."
            else:
                code, out = run_shell(cmd, a.timeout)
                out = redact(out, secrets)
                result = f"exit {code}\n{out[:3000]}"
                seen[cmd] = result
                print(f"         exit {code}" + (f"\n{out[:1200]}" if out else ""))
        elif tool == "read_file":
            path = act.get("path", "")
            print(f"step {step} [{who}] read: {path}")
            try:
                with open(path, encoding="utf-8", errors="replace") as f:
                    result = redact(f.read()[:6000], secrets)
            except OSError as e:
                result = f"could not read: {e}"
                print(f"         {result}")
        elif tool == "write_file":
            path, content = act.get("path", ""), act.get("content", "")
            print(f"step {step} [{who}] write: {path} ({len(content)} chars)")
            if not a.go:
                result = "dry run: not written."
            else:
                try:
                    if os.path.exists(path):
                        backup = f"{path}.bak-{time.strftime('%Y%m%d-%H%M%S')}"
                        with open(path, encoding="utf-8", errors="replace") as f:
                            old = f.read()
                        with open(backup, "w", encoding="utf-8") as f:
                            f.write(old)
                        print(f"         backup: {backup}")
                    with open(path, "w", encoding="utf-8") as f:
                        f.write(content)
                    result = f"wrote {len(content)} chars"
                except OSError as e:
                    result = f"could not write: {e}"
                    print(f"         {result}")
        else:
            result = ('That was not one of the tools. Reply with a single JSON object using '
                      '"shell", "read_file", "write_file" or "done".')
            print(f"step {step} [{who}] unusable reply: {text.strip()[:160]}")

        if a.log:
            with open(a.log, "a", encoding="utf-8") as f:
                f.write(json.dumps({"step": step, "provider": who, "action": act,
                                    "result": result[:2000]}) + "\n")

        transcript.append({"role": "assistant", "content": json.dumps(act)})
        transcript.append({"role": "user", "content": f"Result:\n{result}"})

    print(f"\nstopped at the {a.max_steps}-step cap without finishing.", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
