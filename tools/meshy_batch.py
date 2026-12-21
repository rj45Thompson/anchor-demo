#!/usr/bin/env python3
"""Generate many Meshy 3D models at once instead of one at a time.

    python3 tools/meshy_batch.py --dry-run jobs.json
    python3 tools/meshy_batch.py --go jobs.json --out assets/models --concurrency 4
    python3 tools/meshy_batch.py --go --refine jobs.json
    python3 tools/meshy_batch.py --status            # what is still running

jobs.json is a list of objects, one per model:

    [{"name": "stone-lantern", "prompt": "a weathered stone lantern, game asset"},
     {"name": "crate",         "prompt": "a wooden supply crate, game asset",
      "art_style": "realistic", "should_remesh": true}]

CREDITS ARE MONEY, so this is built to never spend them twice. Every submitted
task id is written to a state file before anything else happens, and a rerun
picks those up rather than resubmitting. Deleting the state file is the only way
to make it pay for the same model again.

The key is read from MESHY_API_KEY, or left to a proxy that injects it for
api.meshy.ai. Nothing here prints or logs the value.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor, as_completed

API = os.environ.get("MESHY_BASE", "https://api.meshy.ai")
KEY = os.environ.get("MESHY_API_KEY", "proxy-injects-the-real-key")
STATE_DEFAULT = ".meshy-state.json"
TERMINAL = {"SUCCEEDED", "FAILED", "CANCELED", "EXPIRED"}


def call(method: str, path: str, body: dict | None = None, timeout: int = 60):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(
        API.rstrip("/") + path, data=data, method=method,
        headers={"Authorization": "Bearer " + KEY, "Accept": "application/json",
                 **({"Content-Type": "application/json"} if data else {})},
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw.strip() else {})
    except urllib.error.HTTPError as e:
        raw = e.read().decode(errors="replace")
        try:
            return e.code, json.loads(raw)
        except json.JSONDecodeError:
            return e.code, {"message": raw[:400]}
    except urllib.error.URLError as e:
        return 0, {"message": f"unreachable: {e.reason}"}


class State:
    """Task ids on disk. Written before work, so a crash never loses a paid job."""

    def __init__(self, path: str):
        self.path = path
        self.d: dict = {"jobs": {}}
        if os.path.exists(path):
            try:
                with open(path, encoding="utf-8") as f:
                    self.d = json.load(f)
            except (OSError, json.JSONDecodeError):
                pass
        self.d.setdefault("jobs", {})

    def save(self):
        tmp = self.path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self.d, f, indent=2)
        os.replace(tmp, self.path)

    def get(self, name: str) -> dict:
        return self.d["jobs"].setdefault(name, {})

    def set(self, name: str, **kw):
        self.get(name).update(kw)
        self.save()


def balance() -> int | None:
    code, body = call("GET", "/openapi/v1/balance")
    if code == 200:
        return body.get("balance", body.get("credits"))
    return None


def submit_preview(job: dict) -> tuple[int, dict]:
    payload = {
        "mode": "preview",
        "prompt": job["prompt"],
        "art_style": job.get("art_style", "realistic"),
        "should_remesh": job.get("should_remesh", True),
    }
    if job.get("ai_model"):
        payload["ai_model"] = job["ai_model"]
    if job.get("topology"):
        payload["topology"] = job["topology"]
    if job.get("target_polycount"):
        payload["target_polycount"] = job["target_polycount"]
    return call("POST", "/openapi/v2/text-to-3d", payload)


def submit_refine(preview_id: str) -> tuple[int, dict]:
    return call("POST", "/openapi/v2/text-to-3d",
                {"mode": "refine", "preview_task_id": preview_id})


def poll(task_id: str) -> dict:
    code, body = call("GET", f"/openapi/v2/text-to-3d/{task_id}")
    if code != 200:
        return {"status": "POLL_ERROR", "message": body.get("message", f"HTTP {code}")}
    return body


def download(url: str, dest: str, timeout: int = 300) -> int:
    # Asset URLs are pre-signed, so they carry no Authorization header.
    req = urllib.request.Request(url, headers={"Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=timeout) as r, open(dest, "wb") as f:
        n = 0
        while True:
            chunk = r.read(1 << 16)
            if not chunk:
                break
            f.write(chunk)
            n += len(chunk)
    return n


def load_jobs(path: str) -> list[dict]:
    with open(path, encoding="utf-8") as f:
        jobs = json.load(f)
    if not isinstance(jobs, list):
        sys.exit("jobs file must be a JSON list")
    seen = set()
    for j in jobs:
        if not j.get("name") or not j.get("prompt"):
            sys.exit(f"every job needs name and prompt: {j}")
        if j["name"] in seen:
            sys.exit(f"duplicate job name: {j['name']}")
        seen.add(j["name"])
    return jobs


def main() -> int:
    p = argparse.ArgumentParser(description="Batch Meshy text-to-3D jobs.")
    p.add_argument("jobs", nargs="?", help="jobs JSON file")
    p.add_argument("--go", action="store_true", help="actually submit and spend credits")
    p.add_argument("--dry-run", action="store_true", help="show what would be submitted")
    p.add_argument("--refine", action="store_true", help="refine each successful preview")
    p.add_argument("--out", default="meshy-out", help="where to write the models")
    p.add_argument("--concurrency", type=int, default=4)
    p.add_argument("--state", default=STATE_DEFAULT)
    p.add_argument("--poll-every", type=int, default=15)
    p.add_argument("--max-wait", type=int, default=1800, help="seconds per stage")
    p.add_argument("--status", action="store_true", help="report the state file and exit")
    a = p.parse_args()

    st = State(a.state)

    if a.status:
        if not st.d["jobs"]:
            print(f"no jobs recorded in {a.state}")
            return 0
        for name, j in st.d["jobs"].items():
            print(f"{name:28s} preview={j.get('preview_id','-')} {j.get('preview_status','-'):10s} "
                  f"refine={j.get('refine_id','-')} {j.get('refine_status','-'):10s} "
                  f"files={len(j.get('files', []))}")
        return 0

    if not a.jobs:
        p.error("give a jobs file, or --status")
    jobs = load_jobs(a.jobs)

    if not a.go or a.dry_run:
        print(f"DRY RUN: {len(jobs)} jobs, {a.concurrency} at a time, nothing submitted.\n")
        for j in jobs:
            prior = st.get(j["name"]).get("preview_id")
            mark = f"already submitted as {prior}" if prior else "would submit"
            print(f"  {j['name']:28s} {mark}")
            print(f"  {'':28s} {j['prompt'][:90]}")
        bal = balance()
        print(f"\ncredit balance: {bal if bal is not None else 'unreadable (no key yet?)'}")
        print("Add --go to submit. Credits are spent on submit, not on download.")
        return 0

    bal_before = balance()
    if bal_before is None:
        print("Could not read the credit balance. If that is an auth failure, the key is "
              "missing or wrong; fix it before spending anything.", file=sys.stderr)
        code, body = call("GET", "/openapi/v1/balance")
        print(f"  HTTP {code}: {body.get('message','')}", file=sys.stderr)
        return 2
    print(f"credits before: {bal_before}")
    os.makedirs(a.out, exist_ok=True)

    # ---- stage 1: submit previews, skipping anything already paid for
    todo = [j for j in jobs if not st.get(j["name"]).get("preview_id")]
    done_already = len(jobs) - len(todo)
    if done_already:
        print(f"{done_already} already submitted earlier, not resubmitting")
    print(f"submitting {len(todo)} previews, {a.concurrency} at a time")

    with ThreadPoolExecutor(max_workers=a.concurrency) as ex:
        futs = {ex.submit(submit_preview, j): j for j in todo}
        for fut in as_completed(futs):
            j = futs[fut]
            try:
                code, body = fut.result()
            except Exception as e:  # noqa: BLE001 - one failure must not sink the batch
                print(f"  {j['name']}: submit raised {e}")
                continue
            task_id = body.get("result")
            if code in (200, 201, 202) and task_id:
                st.set(j["name"], preview_id=task_id, preview_status="PENDING", prompt=j["prompt"])
                print(f"  {j['name']:28s} -> {task_id}")
            else:
                st.set(j["name"], preview_error=f"HTTP {code}: {body.get('message','')}"[:300])
                print(f"  {j['name']:28s} FAILED HTTP {code}: {body.get('message','')[:120]}")

    # ---- stage 2: wait
    def wait_stage(id_key: str, status_key: str, label: str) -> None:
        pending = {n: j[id_key] for n, j in st.d["jobs"].items()
                   if j.get(id_key) and j.get(status_key) not in TERMINAL}
        if not pending:
            return
        print(f"\nwaiting on {len(pending)} {label} tasks")
        t0 = time.time()
        while pending and time.time() - t0 < a.max_wait:
            time.sleep(a.poll_every)
            for name, tid in list(pending.items()):
                r = poll(tid)
                status, prog = r.get("status", "?"), r.get("progress", 0)
                if status in TERMINAL:
                    st.set(name, **{status_key: status})
                    if status == "SUCCEEDED":
                        st.get(name)["model_urls"] = r.get("model_urls", {})
                        st.save()
                    else:
                        st.set(name, **{f"{label}_message": str(r.get("task_error") or r.get("message") or "")[:300]})
                    print(f"  {name:28s} {status}")
                    pending.pop(name)
                else:
                    print(f"  {name:28s} {status} {prog}%", end="\r")
        if pending:
            print(f"\n  still running after {a.max_wait}s: {', '.join(pending)}")
            print("  nothing is lost; rerun with the same state file to pick them up.")

    wait_stage("preview_id", "preview_status", "preview")

    # ---- stage 3: optional refine
    if a.refine:
        ready = [n for n, j in st.d["jobs"].items()
                 if j.get("preview_status") == "SUCCEEDED" and not j.get("refine_id")]
        if ready:
            print(f"\nrefining {len(ready)}")
            with ThreadPoolExecutor(max_workers=a.concurrency) as ex:
                futs = {ex.submit(submit_refine, st.get(n)["preview_id"]): n for n in ready}
                for fut in as_completed(futs):
                    n = futs[fut]
                    code, body = fut.result()
                    tid = body.get("result")
                    if code in (200, 201, 202) and tid:
                        st.set(n, refine_id=tid, refine_status="PENDING")
                        print(f"  {n:28s} -> {tid}")
                    else:
                        st.set(n, refine_error=f"HTTP {code}: {body.get('message','')}"[:300])
                        print(f"  {n:28s} FAILED HTTP {code}")
            wait_stage("refine_id", "refine_status", "refine")

    # ---- stage 4: download
    print("\ndownloading")
    got = 0
    for name, j in st.d["jobs"].items():
        urls = j.get("model_urls") or {}
        if not urls:
            continue
        files = []
        for fmt in ("glb", "fbx", "obj", "usdz"):
            url = urls.get(fmt)
            if not url:
                continue
            dest = os.path.join(a.out, f"{name}{'-refined' if j.get('refine_status') == 'SUCCEEDED' else ''}.{fmt}")
            if os.path.exists(dest) and os.path.getsize(dest) > 0:
                files.append(dest)
                continue
            try:
                n = download(url, dest)
                files.append(dest)
                got += 1
                print(f"  {name}.{fmt}  {n/1e6:.1f} MB")
            except Exception as e:  # noqa: BLE001
                print(f"  {name}.{fmt} failed: {str(e)[:120]}")
        if files:
            st.set(name, files=files)

    bal_after = balance()
    print(f"\n{got} new files in {a.out}")
    if bal_before is not None and bal_after is not None:
        print(f"credits: {bal_before} -> {bal_after} (spent {bal_before - bal_after})")
    print(f"state: {a.state} — keep it, or the next run pays for these again.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
