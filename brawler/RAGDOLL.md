# Ragdolls in this game: prior art and what we took from it

| Source | What it says | What we use |
|---|---|---|
| Thomas Jakobsen, [Advanced Character Physics](https://edelkas.github.io/n/files/bib/jakobsen.pdf), GDC 2001 (Hitman: Codename 47) | A body as particles and distance constraints, stepped with Verlet and solved by repeated relaxation | The whole solver: 15 particles, 20 sticks |
| Macklin et al., Small Steps in Physics Simulation, SCA 2019 | Many small substeps with few solver passes beat one big step with many passes | 240 Hz substeps, 3 passes |
| Müller et al., [Detailed Rigid Body Simulation with XPBD](https://matthias-research.github.io/pages/publications/PBDBodies.pdf), SCA 2020 | Position-based joints, mass-weighted corrections | Mass per particle (heavy hips, light hands) |
| Müller et al., [Long Range Constraints for Rigid Body Simulations](https://matthias-research.github.io/pages/publications/LongRangeConstraintsSCA.pdf), 2017 | One-sided distance constraints across a chain stand in for angle limits | Elbow, knee, neck and hip ranges |
| [Unreal physics-driven animation](https://dev.epicgames.com/documentation/unreal-engine/physics-driven-animation-in-unreal-engine) | Blend physics in for the hit and back out to animation | Get-up: each part eases from where it lies to the animated pose |

How it plays: a knockdown or a knockout hands the body to the solver with the speed of the blow (the head and chest faster than the feet, so it folds and tumbles).
A knockdown blends back to animation while the fighter gets up. A knockout stays where it lands.
