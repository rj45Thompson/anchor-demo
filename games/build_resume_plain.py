# Builds R.J.'s resumes from his own 2026-11-04 two-page resume (Google Drive).
# Style rules:
#   his wording, his dates, his entries; no em dashes; no rhetorical asides;
#   no invented "against your qualification list" section; bullets verb-first.
# Ground truth for dates is RJ_Thompson_Resume_Games_2page (2026-11-04).pdf.
import os
import sys
from reportlab.lib.pagesizes import LETTER
from reportlab.lib.units import inch
from reportlab.lib import colors
from reportlab.pdfgen import canvas
from reportlab.lib.utils import simpleSplit

# "--bc" lists the British Columbia home and writes to the directory given after it,
# so the published set keeps one location.
BC = "--bc" in sys.argv
LOCATION = "British Columbia" if BC else "Alberta"
OUTDIR = sys.argv[sys.argv.index("--bc") + 1] if BC else os.path.dirname(os.path.abspath(__file__))
W, H = LETTER
L, R = 0.75*inch, W - 0.75*inch
INK   = colors.HexColor("#111111")
HEADC = colors.HexColor("#1F3B4D")
MUTED = colors.HexColor("#555555")

EXPERIENCE = [
 ("Lead Developer", "Independent game studio (contract)", "2025 - present", [
   "Built the tactics camera and battle cinematics: best-angle turn camera, blend tables, dolly tracks, handheld noise and impulse, and a per-beat camera editor for cutscenes.",
   "Built the level and terrain editor and the pipeline tooling in Unity and C#: terrain sculpting and splat painting, prop snapping against colliders, an eighteen-state tile system and biome palettes.",
   "Built a Unity to Unreal Engine 5 VFX conversion tool for a port pilot; all 65 particle emitters convert to Niagara. Reported that the structure ports and the look does not, rather than calling it done.",
   "Verification without opening the editor: NUnit suites run headless, a console gate fails a change on new errors, and a check-in gate blocks any asset committed without its metadata file.",
 ]),
 ("Artificial Intelligence Researcher", "TNT (self-employed)", "Jan 2024 - present", [
   "ARC3, a knowledge engine answering from a graph with a measured confidence and a refusal when the evidence runs out: 66.4M facts over 12.2M subjects, no neural weights, runs in the browser.",
   "Published BossBench v1, a 100-problem adversarial benchmark for fabricated relations, on Zenodo (CC0, Croissant 1.0). The verification wrapper measured against it scores 91/100 end to end and 0/100 ablated, holds 91/100 in 61 ms with sockets blocked, and cuts token spend 74%.",
   "Published WarShip, 8,124 reasoning traces, Apache-2.0, on Hugging Face. Python and PyTorch throughout.",
   "Job Desk, a Claude-backed web application with a Python backend, held to 88 automated tests; running it for real surfaced a tool-access problem and a sign-in flaw, each closed and guarded by a regression test.",
 ]),
 ("Assistant to Lead Developer", "Utherverse", "Jan - May 2025 (contract)", [
   "Oversaw daily operations of the virtual world platform, coordinating cross-functional teams; managed staffing, including hiring, training and performance evaluations.",
 ]),
 ("Senior Software Engineer", "BioWare", "May - Aug 2024 (contract)", [
   "Shipped the dialog and narrative system for Dragon Age: The Veilguard on Frostbite.",
   "Mentored developers on the Frosted cinematic and narrative system through the final push to ship.",
 ]),
 ("Senior Software Engineer", "Eden Industries", "Feb 2022 - Dec 2023", [
   "Operation Tango: ported low-level networking and real-time voice chat to Nintendo Switch, and fixed real-time chat and Photon networking faults.",
   "Activision, Call of Duty: shipped a new live ops system; mentored junior developers and helped architect interop COM bridges for Android and iOS.",
   "Kabam, Disney Mirrorverse: debugged and fixed difficult low-level threading and networking issues.",
   "Integrated third-party libraries including Vivox, Photon and OpenCV (chat, video and computer vision). C++ and Unity on Switch, Android and iOS.",
 ]),
 ("Software Developer", "SEGA (Relic)", "Jan 2021 - Jan 2022", [
   "Company of Heroes 3: brought on to optimize WPFG, a port of WPF running on C++ rather than C#. Increased performance by up to 7%.",
   "Built the front-end UI and loadout system, implemented the HUD for terrain and unit indicators, and architected an improved UI API for the engine.",
   "Wrote build tools for Perforce and the pipeline's hot-reload functionality.",
   "Identified and fixed major process issues, improving the team's velocity by 10%.",
 ]),
 ("Senior Software Developer", "Electronic Arts", "Oct 2016 - Sep 2020", [
   "Four years on the Frosted editor for Frostbite, across the Editor Frameworks, Cinematics, Schematics and Lighting Workflows teams.",
   "Helped architect the keyframe editor, and wrote the artist-facing playback, rewind and preview HUD controls for cinematics, plus grouping and video controls.",
   "Core editor work: WPF and threading issues, docking, and performance and memory profiling.",
   "Architected MVVM upgrades to the legacy visual coding diagram library; wrote a crash control and recovery application; added Azure telemetry metrics and helped with the dashboard.",
 ]),
 ("Software Development Lead", "Finger Food Studios", "Apr 2015 - Sep 2016", [
   "Led the team across Skylanders, Star Wars BB-8, Call of Duty and MaxPlay, and the studio's move to Unity.",
   "Developed proprietary non-uniform animation scaling that kept character rigs compatible with the consoles' Havok engine; accelerated Skylanders asset-bundle loading by 200%.",
   "Architected and shipped Skylanders Imaginators on iOS and Android in Unity; held 30fps on low-end mobile devices.",
   "Architected n-tier real-time communications with consoles over Windows Universal Async Winsock and low-level TCP/IP. Wrote a 3D math library in JavaScript on Node.js and Electron.",
 ]),
 ("Development Team Lead", "Microsoft (Big Park)", "Apr 2013 - Aug 2014", [
   "Complex real-time Lua UI for the Xbox One NFL, ESPN, UFC and Bonnaroo apps.",
   "Built a system visualizing NFL players' positions from helmet telemetry and GPS.",
 ]),
 ("Software Developer", "Novadaq Technologies", "Apr 2012 - Apr 2013", [
   "Lead developer and architect of the Cinevaq 2.0 (SPY ELITE) product line, a regulated surgical fluorescence-imaging device, in C# with C++ video libraries.",
 ]),
 ("Software Developer", "Neoteric Technology", "Jul 2004 - Jun 2010", [
   "Built UI libraries from the ground up with the Win32 API in C++, over an n-tier backend.",
   "Led a team of four and was responsible for hiring and training. Owned UML design documents, test plans and automated test suites.",
 ]),
]

EARLIER = ("Earlier: Industrial Alliance, architected Unification in .NET/WPF/WCF (2014-15) · FinancialCad, lead architect of the "
  "Silverlight/XNA presentation layer (2010-12) · Max Integration, project lead on a Win32 CRM, team of six (2004) · "
  "RedHawk Gaming, gaming subsystems and low-level device drivers (2001-03) · Infowave, QA lead of five (1997-2001) · "
  "Electronic Arts, QA on NHL 98, Need for Speed and Warcraft II (1996-97)")

EDU = ("BCIT, .NET High Tech Professional Software Systems Development, 2003-2004 · Advanced C++, 1999-2001 · "
  "WSA Consulting, UML (Unified Modeling Language), 2000 · OO techniques, building large-scale applications, "
  "development testing and automation tools, 1998-2001")

SKILLS_GAME = [
  ("Languages:", "C++ (11/14/17), C#, Lua, Python, JavaScript, SQL"),
  ("Engines and frameworks:", "Frostbite, Unity, Unreal, Essence, Havok, .NET, WPF/XAML, MVVM, Win32"),
  ("Platforms:", "Windows, Nintendo Switch, Xbox One, iOS and Android"),
  ("Systems:", "multithreading and debugging, low-level networking (sockets, TCP/IP), profiling and optimization, real-time systems, geometric algorithms and 3D math, n-tier and event-driven architecture"),
  ("Machine learning:", "PyTorch: convolutional and self-supervised models, graph neural networks, mixture-of-experts; CLIP and vision-language feature extraction"),
  ("Tools:", "Perforce, Git, Jenkins, Azure DevOps, Visual Studio"),
]

SKILLS_ML = [
  ("Languages:", "Python, C++ (11/14/17), C#, Lua, JavaScript, SQL"),
  ("Machine learning:", "PyTorch: convolutional and self-supervised models, graph neural networks, mixture-of-experts; CLIP and vision-language feature extraction; LLM evaluation, retrieval grounding, benchmark design and ablation"),
  ("Systems:", "knowledge graphs and symbolic inference, multithreading, low-level networking, profiling and optimization, real-time systems"),
  ("Engines and frameworks:", "Frostbite, Unity, Unreal, Essence, Havok, .NET, WPF/XAML, Win32"),
  ("Platforms:", "Windows, Nintendo Switch, Xbox One, iOS and Android"),
  ("Tools:", "Perforce, Git, Jenkins, Azure DevOps, Visual Studio"),
]

SKILLS_LEAD = [
  ("Leading:", "team lead at Microsoft Big Park, Finger Food Studios, Max Integration and Neoteric; hiring, training and performance review; mentoring at BioWare and Activision"),
  ("Languages:", "C++ (11/14/17), C#, Lua, Python, JavaScript, SQL"),
  ("Engines and frameworks:", "Frostbite, Unity, Unreal, Essence, Havok, .NET, WPF/XAML, MVVM, Win32"),
  ("Platforms:", "Windows, Nintendo Switch, Xbox One, iOS and Android"),
  ("Systems:", "multithreading and debugging, low-level networking, profiling and optimization, real-time systems, n-tier and event-driven architecture"),
  ("Tools:", "Perforce, Git, Jenkins, Azure DevOps, Visual Studio"),
]

TITLES = ("Titles: Dragon Age: The Veilguard · Company of Heroes 3 · Call of Duty (live ops) · Operation Tango (Nintendo Switch) · "
  "Disney Mirrorverse · Skylanders Imaginators · Star Wars BB-8 · NFL, ESPN and UFC (Xbox One) · Zombie Crossing (Xbox 360)")

V = {
 "GameplayAI": dict(
  role="Game engineer: gameplay and AI systems, engine and tools, performance",
  summary=("Game engineer with 30 years shipping software, about 13 of them in games. Shipped the dialog and narrative system for "
    "Dragon Age: The Veilguard at BioWare, spent four years on EA's Frostbite editor across cinematics, schematics and lighting "
    "tools, optimized Company of Heroes 3 at Relic for a measured 7%, shipped live ops for Call of Duty, ported Nintendo Switch "
    "networking and voice, and led the team behind Skylanders and Star Wars BB-8 at Finger Food Studios. Two years of game AI "
    "research alongside it: agents entered on Kaggle's Generalist Gaming Agent challenge and on ARC-AGI-3, which have to play a "
    "game they have never seen. C++, C#, Unity, Frostbite and Essence, with deep threading, networking and real-time systems work."),
  skills=SKILLS_GAME),
 "MLResearch": dict(
  role="Applied ML research: NLP, knowledge graphs, benchmarks, and game tech",
  summary=("Applied machine learning researcher with 30 years shipping software, about 13 of them in games. Two years of published "
    "research on reading text and knowing what it does not support: BossBench v1, an adversarial NLP benchmark on Zenodo, and a "
    "verification wrapper scoring 91/100 end to end against 0/100 ablated, at 61 ms. On the game side, shipped the dialog and "
    "narrative system for Dragon Age: The Veilguard at BioWare and spent four years on EA's Frostbite editor across cinematics, "
    "schematics and lighting tools. Python and C++ both daily, C++ since 1996."),
  skills=SKILLS_ML),
 "Engineer": dict(
  role="Senior software engineer: C++ and C#, real-time systems, tools",
  summary=("Senior software engineer with 30 years shipping software, about 13 of them in games and the rest across medical devices, "
    "finance and enterprise. C++ since 1996 and C# since 2004. Four years on EA's Frostbite editor, a 7% optimization on Company "
    "of Heroes 3 at Relic, Nintendo Switch networking and voice at Eden, and lead developer on a regulated surgical imaging "
    "product at Novadaq. Deep threading, low-level networking, profiling and tooling work throughout."),
  skills=SKILLS_GAME),
 "Lead": dict(
  role="Engineering lead: teams, tooling and delivery",
  summary=("Engineering lead with 30 years shipping software, about 13 of them in games. Led teams at Microsoft Big Park, Finger Food "
    "Studios, Max Integration and Neoteric Technology, owning hiring, training and performance review, and mentored developers at "
    "BioWare and Activision. Hands-on throughout: four years on EA's Frostbite editor, a 7% optimization on Company of Heroes 3, "
    "and Skylanders Imaginators shipped at 30fps on low-end mobile."),
  skills=SKILLS_LEAD),
}


def build(key, v):
    out = os.path.join(OUTDIR, f"RJ_Thompson_Resume_{key}.pdf")
    c = canvas.Canvas(out, pagesize=LETTER)
    st = {"y": H - 0.7*inch, "page": 1}

    def footer():
        c.setFont("Helvetica", 7.5); c.setFillColor(MUTED)
        c.drawRightString(R, 0.45*inch, f"R.J. Thompson  |  page {st['page']} of 2")
    def newpage():
        footer(); c.showPage(); st["page"] += 1; st["y"] = H - 0.7*inch
    def room(n):
        if st["y"] - n < 0.75*inch: newpage()
    def para(t, size=8.9, lead=11.2, colour=INK, font="Helvetica"):
        for line in simpleSplit(t, font, size, R-L):
            room(lead); c.setFont(font, size); c.setFillColor(colour); c.drawString(L, st["y"], line); st["y"] -= lead
    def section(title):
        room(28); st["y"] -= 6
        c.setFont("Helvetica-Bold", 8.4); c.setFillColor(HEADC); c.drawString(L, st["y"], title); st["y"] -= 4
        c.setStrokeColor(HEADC); c.setLineWidth(0.6); c.line(L, st["y"], R, st["y"]); st["y"] -= 10.5
    def job(title, org, dates):
        room(21)
        c.setFont("Helvetica-Bold", 9.6); c.setFillColor(INK); c.drawString(L, st["y"], title + ", ")
        tw = c.stringWidth(title + ", ", "Helvetica-Bold", 9.6)
        c.setFont("Helvetica", 9.6); c.drawString(L+tw, st["y"], org)
        c.setFont("Helvetica", 8.4); c.setFillColor(MUTED); c.drawRightString(R, st["y"], dates); st["y"] -= 12
    def bullet(t, size=8.9):
        for i, line in enumerate(simpleSplit(t, "Helvetica", size, R-L-11)):
            room(11); c.setFont("Helvetica", size); c.setFillColor(INK)
            if i == 0: c.drawString(L+2, st["y"], "•")
            c.drawString(L+11, st["y"], line); st["y"] -= 11

    c.setFont("Helvetica-Bold", 17); c.setFillColor(INK); c.drawString(L, st["y"], "R.J. THOMPSON")
    c.setFont("Helvetica", 9.2); c.setFillColor(MUTED); c.drawRightString(R, st["y"], v["role"]); st["y"] -= 13
    c.setFont("Helvetica", 8.5); c.setFillColor(INK)
    c.drawString(L, st["y"], "236-518-2711  |  RJ45Thompson@gmail.com  |  " + LOCATION + ", Canada"); st["y"] -= 10.2
    c.drawString(L, st["y"], "linkedin.com/in/r-j-thompson-9531588  |  github.com/rj45Thompson  |  rj45thompson.github.io/anchor-demo"); st["y"] -= 10.2
    c.drawString(L, st["y"], "Canadian citizen, no sponsorship needed. Open to remote, relocation or contract."); st["y"] -= 6
    c.setStrokeColor(HEADC); c.setLineWidth(1.0); c.line(L, st["y"], R, st["y"]); st["y"] -= 12

    section("SUMMARY"); para(v["summary"])
    st["y"] -= 3; para(TITLES, size=8.3, lead=10.4, colour=MUTED)

    section("EXPERIENCE")
    for t, o, d, bs in EXPERIENCE:
        job(t, o, d)
        for b in bs: bullet(b)
        st["y"] -= 2
    st["y"] -= 1
    para(EARLIER, size=8.1, lead=10.1, colour=MUTED)

    section("SKILLS")
    for label, body in v["skills"]:
        room(12)
        c.setFont("Helvetica-Bold", 8.9); c.setFillColor(INK); c.drawString(L, st["y"], label)
        lw = c.stringWidth(label, "Helvetica-Bold", 8.9)
        lines = simpleSplit(body, "Helvetica", 8.9, R-L-lw-4)
        c.setFont("Helvetica", 8.9); c.drawString(L+lw+4, st["y"], lines[0] if lines else ""); st["y"] -= 11
        if len(lines) > 1:
            para(" ".join(body.split()[len(lines[0].split()):]), size=8.9, lead=11)

    section("EDUCATION"); para(EDU, size=8.4, lead=10.5)
    footer(); c.save()
    print("wrote", out, os.path.getsize(out), "bytes")


if __name__ == "__main__":
    for k, v in V.items():
        build(k, v)
