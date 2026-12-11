"""UC-HUB route for the screenshot tools: the title is one press, every menu is a station in the walk-around hub (polish/UC_HUB.md).

    import hub_route as HR
    HR.enter(pg, touch)               # title -> hub (a key, or a tap on a touch page)
    HR.station(pg, 'versus', touch)   # stand at the station's door and use it (E, or the big action button); returns when the walk-in is over
The tools used to click the title's buttons (#bSolo, #bVersus, #lHall ...); those now live at their stations."""


def enter(pg, touch=False):
    if pg.evaluate("__sbf.app.role") == "lobby": return idle(pg)
    pg.wait_for_selector("#title:not([hidden])", timeout=20000)
    if touch:
        vp = pg.viewport_size; pg.touchscreen.tap(vp["width"] // 2, int(vp["height"] * 0.85))
    else: pg.keyboard.press("KeyE")
    pg.wait_for_function("__sbf.app.role==='lobby'&&!document.querySelector('#lobby').hidden", timeout=20000); idle(pg)


def idle(pg):
    pg.wait_for_function("!__sbfHub.anim&&!!__sbf.lobby.me&&!document.querySelector('#lobby').hidden", timeout=10000)


def station(pg, sid, touch=False):
    enter(pg, touch)
    pg.evaluate(f"(async()=>{{const m=await import('./hubstations.js');const s=m.byId['{sid}'];__sbf.lobby.place(s.door.x*.9,s.door.z*.9+(s.id==='shrine'?1.2:0),s.yaw+Math.PI)}})()")
    pg.wait_for_function(f"__sbfHub.near==='{sid}'", timeout=5000)
    if touch: pg.tap("#hubAct")
    else: pg.keyboard.press("KeyE")
    pg.wait_for_function("__sbfHub.inside!==null&&!__sbfHub.anim", timeout=8000)
