"""A stand-in for the lobby server for the screenshot tools (UC-HUB 1a-test): the page is opened with ?server=ws://127.0.0.1:9 and the
context answers that socket itself (Playwright route_web_socket), so no tool ever reaches the production lobby.

    import lobby_standin as LS
    ctx.route_web_socket(LS.PATTERN, LS.handler(others=4))   # before the page exists
    pg.goto(url + LS.QUERY)

It speaks the messages of server/lobby.js that the page reads: lwelcome, state (with the party list), emote. The player is id 1 and
walks where its pos messages say; `others` more players stand round the ring; queue/unqueue start and stop the party's search."""
import json

PATTERN = "ws://127.0.0.1:9/**"
QUERY = "?server=ws://127.0.0.1:9"


def handler(others=4):
    def on_socket(ws):
        me = {"name": "Hunter", "ch": 0, "x": 0.0, "z": 6.5, "f": 3.14, "m": 0}
        crowd = [[i + 2, f"Hunter {chr(66 + i)}", (i * 3 + 1) % 22, round(-6 + i * 3.1, 2), round(2 + (i % 2) * 2.5, 2), 0, 0, i + 2] for i in range(others)]
        q = {"on": None}

        def state():
            p = [[1, me["name"], me["ch"], me["x"], me["z"], me["f"], me["m"], 1]] + crowd
            pt = [[1, 1, [1], q["on"]]] + [[c[7], c[0], [c[0]], None] for c in crowd]
            ws.send(json.dumps({"t": "state", "p": p, "pt": pt}))

        def on_msg(m):
            d = json.loads(m); t = d.get("t")
            if t == "hello":
                me["name"] = d.get("name") or "Hunter"; me["ch"] = d.get("ch", 0)
                ws.send(json.dumps({"t": "lwelcome", "id": 1})); state()
            elif t == "pos":
                me.update({k: d[k] for k in ("x", "z", "f", "m") if k in d}); state()
            elif t == "hero":
                me["ch"] = d.get("ch", me["ch"]); state()
            elif t == "queue":
                q["on"] = 0; state()
            elif t == "unqueue":
                q["on"] = None; state()
            elif t == "emote":
                ws.send(json.dumps({"t": "emote", "id": 1}))
        ws.on_message(on_msg)
    return on_socket
