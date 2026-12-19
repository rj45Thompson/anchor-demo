# A multi-provider agent stack, with GLM as a first-class provider

A worked example for an agentic-AI course: several models behind one interface,
a real task to perform, and numbers that say which model did it better.

The task is job-application screening. A posting goes in; a structured verdict
comes out; the verdict is validated; the validation rate, the latency and the
accuracy are measured per provider. Nothing here is a toy prompt.

## The pieces

| file | what it is |
|---|---|
| `ask_glm.py` | one call to Z.ai's GLM, OpenAI-compatible, stdlib only |
| `ask_llama.py` | one call to a local GGUF through llama.cpp, no key, no network |
| `agent_router.py` | the providers behind one interface, with policy order, retry, circuit breaker and a decision trace |
| `apply_agent.py` | the agent: reads a posting, returns a validated JSON verdict |
| `bench_apply.py` | runs a posting set through each provider and prints the stats |
| `jobscan.py` | fetches the postings in the first place, from public ATS APIs |

## Adding GLM as a provider

A provider is a name, a kind, and a callable. That is the whole contract:

```python
Provider("glm-4.6", "hosted",
         lambda msgs, opts: _zai(msgs, {**opts, "model": "glm-4.6"}),
         cost_per_mtok=0.60)
```

`_zai` posts to `https://api.z.ai/api/paas/v4/chat/completions`, which speaks
the OpenAI shape, so the same function serves every GLM model by swapping the
`model` field. Auth is `Authorization: Bearer <key>`. In a cloud session the key
lives in the environment's network secrets and the egress proxy injects it, so
the code ships a placeholder and never holds a secret. Locally, set
`ZAI_API_KEY`.

GLM-Flash models are free; GLM-4.6 is about $0.60 per million input tokens and
$2.20 output. That spread is why cost belongs in the provider record: the router
can prefer the cheap model and only reach the expensive one when the cheap one
actually fails.

## Routing

Policies are an ordered list per task class:

```python
POLICIES = {
    "cheap":   ["local", "glm-flash"],
    "default": ["glm-flash", "local", "glm-4.6"],
    "hard":    ["glm-4.6", "glm-flash", "local"],
    "offline": ["local"],
}
```

Cheapest capable provider first, so the expensive one is reached only on real
failure. Each provider carries a circuit breaker: three consecutive faults and
it is skipped for two minutes, which stops a dead endpoint from costing a
timeout on every subsequent call. Retries use exponential backoff with jitter.

Every decision is appended to a JSONL trace:

```json
{"ts":"2026-12-16T02:38:32Z","task":"cheap","winner":"local",
 "attempts":[{"provider":"local","ok":true,"seconds":8.6,"detail":""}]}
```

That file is the artifact to show. A router you cannot audit is not a router,
it is a shrug.

## What counts as a fault, and what does not

Fallback fires on transport and capacity faults: timeouts, connection errors,
HTTP 429 and 5xx, an empty completion, or a response that fails the caller's
validator. Those are the faults a second provider can actually cure.

It does **not** fire when a provider declines a request on policy grounds. That
is not a fault, so retrying it elsewhere is not resilience. The first answer was
the considered one, and a router that keeps asking around until some model says
yes has not become more reliable; it has only stopped listening. It is also the
design a reviewer will press on, because the honest question is "what failure
class triggers this fallback?" and "the first model said no" is not one: nothing
broke, so nothing was repaired. A refusal is recorded as terminal, like a 400,
and the chain stops.

Worth knowing for the write-up: every major provider publishes an acceptable-use
policy, Z.ai included. Model diversity buys you redundancy against outages and
rate limits. It does not buy you a model with no limits, only one whose limits
sit elsewhere and are harder to see from inside your own pipeline.

## The validator is the interesting part

The agent is asked for one JSON object:

```json
{"fit": 7, "resume_variant": "GameplayAI",
 "reasons": ["..."], "blockers": ["no shipped Unreal"],
 "opening": "..."}
```

`apply_agent.valid()` checks the shape: `fit` an integer in range,
`resume_variant` one of four known files, `reasons` and `blockers` lists of
strings, `opening` long enough to be real. The validator is passed into
`route()`, so a model that returns prose, a fenced block, or a plausible-looking
object with `fit: "high"` counts as a fault and the next provider gets a turn.

This is the cheapest useful lesson in the stack: schema validation turns "the
model was weird" into a number you can put in a table.

## The accuracy stat

Validity and latency are easy to measure and say little about whether the agent
is *good*. So the benchmark also measures one thing with a known right answer.

The candidate has not shipped a title on Unreal. Some postings demand Unreal.
A screener that reads such a posting and returns no blockers is overselling him
into an interview he cannot pass, and that is a concrete, countable error:

- `unreal_n` — postings in the set that demand Unreal
- `unreal_caught` — of those, the share where the model raised it as a blocker
- `overclaim` — of those, the share where the model returned no blockers at all

A model can score well on validity and badly here, which is the point. Run it:

```bash
python3 tools/bench_apply.py --providers local glm-flash glm-4.6 \
        --trace bench-trace.jsonl --out bench.json
```

## Honest limits

Discovery automates cleanly: Greenhouse, Lever and Ashby publish every posting
as JSON with no login and no captcha. Screening and drafting automate cleanly,
which is what this stack does.

Submission does not. Greenhouse, SmartRecruiters and most ATS forms run
invisible reCAPTCHA Enterprise, and a request from a cloud datacenter scores as
a bot and is rejected server-side even when the form is filled correctly. The
applier detects a human check and stops instead of firing a submit that will
bounce. The pipeline's output is therefore a ranked, drafted queue plus the
channel that does work without a browser: email to the employer.
