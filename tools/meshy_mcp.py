#!/usr/bin/env python3
"""An MCP server for batch Meshy 3D generation. Standard library only.

Install by adding it to your MCP config, then restarting the client:

  "mcpServers": {
    "meshy-batch": {
      "command": "python",
      "args": ["C:\\\\path\\\\to\\\\anchor-demo\\\\tools\\\\meshy_mcp.py"],
      "env": { "MESHY_API_KEY": "...", "MESHY_OUT": "C:\\\\path\\\\to\\\\models",
               "MESHY_STATE": "C:\\\\path\\\\to\\\\.meshy-state.json" }
    }
  }

Tools:
  meshy_balance                 credits left
  meshy_submit    {jobs:[...]}  fire N preview jobs at once, returns task ids
  meshy_refine    {names:[...]} refine finished previews
  meshy_status                  every job this server knows about
  meshy_collect   {out_dir?}    poll once and download whatever has finished

Every call returns quickly: submit does not wait for generation, and collect
polls once rather than blocking. Ask for status again instead of holding a call
open.

Credits are money, so a name that was already submitted is never submitted
again; the state file is the record. Delete it and you pay twice.
"""
from __future__ import annotations

import json
import os
import sys
import traceback

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import meshy_batch as mb  # noqa: E402

PROTOCOL = "2024-11-05"
STATE = os.environ.get("MESHY_STATE", os.path.join(os.path.expanduser("~"), ".meshy-state.json"))
OUT = os.environ.get("MESHY_OUT", os.path.join(os.path.expanduser("~"), "meshy-out"))
CONCURRENCY = int(os.environ.get("MESHY_CONCURRENCY", "4"))

TOOLS = [
    {
        "name": "meshy_balance",
        "description": "How many Meshy credits are left. Check before a big batch.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "meshy_submit",
        "description": ("Submit several text-to-3D preview jobs at once and return their task ids. "
                        "Spends credits. Returns immediately; generation continues server-side, so "
                        "poll with meshy_collect or meshy_status. A name already in the state file "
                        "is skipped rather than paid for twice."),
        "inputSchema": {
            "type": "object",
            "properties": {
                "jobs": {
                    "type": "array",
                    "description": "One entry per model.",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string", "description": "File-safe id, also the output filename."},
                            "prompt": {"type": "string"},
                            "art_style": {"type": "string", "enum": ["realistic", "sculpture"]},
                            "should_remesh": {"type": "boolean"},
                            "target_polycount": {"type": "integer"},
                        },
                        "required": ["name", "prompt"],
                    },
                },
            },
            "required": ["jobs"],
        },
    },
    {
        "name": "meshy_refine",
        "description": "Run the refine stage on previews that finished. Spends more credits.",
        "inputSchema": {
            "type": "object",
            "properties": {"names": {"type": "array", "items": {"type": "string"},
                                     "description": "Omit for every finished preview not yet refined."}},
        },
    },
    {
        "name": "meshy_status",
        "description": "Every job this server knows about, with task ids, stage status and files.",
        "inputSchema": {"type": "object", "properties": {}},
    },
    {
        "name": "meshy_collect",
        "description": ("Poll each unfinished task once and download any model that has finished. "
                        "Costs no credits. Safe to call repeatedly."),
        "inputSchema": {
            "type": "object",
            "properties": {"out_dir": {"type": "string", "description": f"Default {OUT}"}},
        },
    },
]


def tool_balance() -> str:
    bal = mb.balance()
    if bal is None:
        code, body = mb.call("GET", "/openapi/v1/balance")
        return f"Could not read the balance. HTTP {code}: {body.get('message', '')}"
    return f"{bal} credits"


def tool_submit(args: dict) -> str:
    from concurrent.futures import ThreadPoolExecutor, as_completed
    jobs = args.get("jobs") or []
    if not jobs:
        return "No jobs given."
    st = mb.State(STATE)
    names = set()
    for j in jobs:
        if not j.get("name") or not j.get("prompt"):
            return f"Every job needs name and prompt. Bad entry: {json.dumps(j)[:160]}"
        if j["name"] in names:
            return f"Duplicate name in this request: {j['name']}"
        names.add(j["name"])

    skip = [j["name"] for j in jobs if st.get(j["name"]).get("preview_id")]
    todo = [j for j in jobs if not st.get(j["name"]).get("preview_id")]
    lines = []
    if skip:
        lines.append(f"Already submitted earlier, not charged again: {', '.join(skip)}")
    if not todo:
        return "\n".join(lines) or "Nothing to do."

    bal = mb.balance()
    if bal is None:
        return "Refusing to submit: the credit balance could not be read, which usually means the API key is missing or wrong."
    lines.append(f"Credits before: {bal}")

    with ThreadPoolExecutor(max_workers=CONCURRENCY) as ex:
        futs = {ex.submit(mb.submit_preview, j): j for j in todo}
        for fut in as_completed(futs):
            j = futs[fut]
            try:
                code, body = fut.result()
            except Exception as e:  # noqa: BLE001
                lines.append(f"  {j['name']}: raised {e}")
                continue
            tid = body.get("result")
            if code in (200, 201, 202) and tid:
                st.set(j["name"], preview_id=tid, preview_status="PENDING", prompt=j["prompt"])
                lines.append(f"  {j['name']} -> {tid}")
            else:
                st.set(j["name"], preview_error=f"HTTP {code}: {body.get('message', '')}"[:300])
                lines.append(f"  {j['name']} FAILED HTTP {code}: {body.get('message', '')[:140]}")
    lines.append(f"\n{len(todo)} submitted, {CONCURRENCY} at a time. Call meshy_collect in a few minutes.")
    return "\n".join(lines)


def tool_refine(args: dict) -> str:
    from concurrent.futures import ThreadPoolExecutor, as_completed
    st = mb.State(STATE)
    want = args.get("names")
    ready = [n for n, j in st.d["jobs"].items()
             if j.get("preview_status") == "SUCCEEDED" and not j.get("refine_id")
             and (not want or n in want)]
    if not ready:
        return "Nothing to refine: no finished preview without a refine already running."
    lines = [f"Refining {len(ready)}."]
    with ThreadPoolExecutor(max_workers=CONCURRENCY) as ex:
        futs = {ex.submit(mb.submit_refine, st.get(n)["preview_id"]): n for n in ready}
        for fut in as_completed(futs):
            n = futs[fut]
            code, body = fut.result()
            tid = body.get("result")
            if code in (200, 201, 202) and tid:
                st.set(n, refine_id=tid, refine_status="PENDING")
                lines.append(f"  {n} -> {tid}")
            else:
                st.set(n, refine_error=f"HTTP {code}: {body.get('message', '')}"[:300])
                lines.append(f"  {n} FAILED HTTP {code}")
    return "\n".join(lines)


def tool_status() -> str:
    st = mb.State(STATE)
    if not st.d["jobs"]:
        return f"No jobs recorded in {STATE}"
    rows = [f"state file: {STATE}"]
    for name, j in st.d["jobs"].items():
        rows.append(
            f"{name}: preview={j.get('preview_status', '-')} ({j.get('preview_id', '-')}) "
            f"refine={j.get('refine_status', '-')} files={len(j.get('files', []))}"
            + (f" error={j['preview_error'][:80]}" if j.get("preview_error") else "")
        )
    return "\n".join(rows)


def tool_collect(args: dict) -> str:
    out = args.get("out_dir") or OUT
    os.makedirs(out, exist_ok=True)
    st = mb.State(STATE)
    lines, moved = [], 0

    for name, j in st.d["jobs"].items():
        for id_key, status_key in (("preview_id", "preview_status"), ("refine_id", "refine_status")):
            tid = j.get(id_key)
            if not tid or j.get(status_key) in mb.TERMINAL:
                continue
            r = mb.poll(tid)
            status = r.get("status", "?")
            if status in mb.TERMINAL:
                st.set(name, **{status_key: status})
                if status == "SUCCEEDED":
                    st.get(name)["model_urls"] = r.get("model_urls", {})
                    st.save()
                lines.append(f"{name} {id_key.split('_')[0]}: {status}")
            else:
                lines.append(f"{name} {id_key.split('_')[0]}: {status} {r.get('progress', 0)}%")

    for name, j in st.d["jobs"].items():
        urls = j.get("model_urls") or {}
        files = list(j.get("files", []))
        for fmt in ("glb", "fbx", "obj", "usdz"):
            url = urls.get(fmt)
            if not url:
                continue
            dest = os.path.join(out, f"{name}{'-refined' if j.get('refine_status') == 'SUCCEEDED' else ''}.{fmt}")
            if os.path.exists(dest) and os.path.getsize(dest) > 0:
                if dest not in files:
                    files.append(dest)
                continue
            try:
                n = mb.download(url, dest)
                files.append(dest)
                moved += 1
                lines.append(f"downloaded {name}.{fmt} ({n/1e6:.1f} MB)")
            except Exception as e:  # noqa: BLE001
                lines.append(f"download failed {name}.{fmt}: {str(e)[:120]}")
        if files:
            st.set(name, files=files)

    lines.append(f"\n{moved} new files in {out}")
    return "\n".join(lines) if lines else "Nothing to collect yet."


def dispatch(name: str, args: dict) -> str:
    if name == "meshy_balance":
        return tool_balance()
    if name == "meshy_submit":
        return tool_submit(args)
    if name == "meshy_refine":
        return tool_refine(args)
    if name == "meshy_status":
        return tool_status()
    if name == "meshy_collect":
        return tool_collect(args)
    raise ValueError(f"unknown tool: {name}")


def reply(msg_id, result=None, error=None):
    out = {"jsonrpc": "2.0", "id": msg_id}
    if error is not None:
        out["error"] = error
    else:
        out["result"] = result
    sys.stdout.write(json.dumps(out) + "\n")
    sys.stdout.flush()


def main() -> int:
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            msg = json.loads(line)
        except json.JSONDecodeError:
            continue

        method, msg_id = msg.get("method"), msg.get("id")
        if method == "initialize":
            reply(msg_id, {"protocolVersion": PROTOCOL,
                           "capabilities": {"tools": {}},
                           "serverInfo": {"name": "meshy-batch", "version": "1.0.0"}})
        elif method in ("notifications/initialized", "initialized"):
            continue  # a notification has no id and takes no reply
        elif method == "tools/list":
            reply(msg_id, {"tools": TOOLS})
        elif method == "tools/call":
            params = msg.get("params") or {}
            try:
                text = dispatch(params.get("name", ""), params.get("arguments") or {})
                reply(msg_id, {"content": [{"type": "text", "text": text}]})
            except Exception as e:  # noqa: BLE001 - a tool error is data, not a crash
                reply(msg_id, {"content": [{"type": "text",
                                            "text": f"{type(e).__name__}: {e}\n{traceback.format_exc()[-600:]}"}],
                               "isError": True})
        elif method == "ping":
            reply(msg_id, {})
        elif msg_id is not None:
            reply(msg_id, error={"code": -32601, "message": f"method not found: {method}"})
    return 0


if __name__ == "__main__":
    sys.exit(main())
