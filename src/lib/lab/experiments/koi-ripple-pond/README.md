# Koi Ripple Pond

A top-down pastel pond. Clicks drop ripples that bend the pebble floor, a school of
segmented koi flocks, scatters from disturbances and comes back. Petals fall, land and
leave small rings of their own.

## Technique

Three WebGL2 passes per frame, no image assets:

1. **Height field** (`SIM_FRAG`): a 256² `RGBA16F` ping-pong texture (R = height now,
   G = previous). A damped wave equation with a 9-point Laplacian, so rings stay round
   near the source, plus a small amount of diffusion against grid-scale ringing. Runs at
   a fixed 120 steps/s. Splashes (clicks, wake, koi, petals, food) are queued in JS and
   applied as smooth velocity bumps in the first step of each frame. The pond outline is
   a shared signed-distance function (GLSL in `shaders.ts`, mirrored in `scene.ts`) that
   pins the height to zero outside the water, so waves reflect off the shore.
2. **Koi layer** (`KOI_*`): about 12 boids in JS (`school.ts`) with separation,
   alignment, cohesion, wander, a loose pull toward open water, shore avoidance, flee and
   food seeking. Each koi drags an 8-joint follow-the-leader spine. A swim wave
   (sinusoidal, growing toward the tail, faster when the fish is faster) is added to a
   copy of the spine at draw time. Each fish is 7 instanced ellipse segments, a forked
   tail fan and two pectoral fins. Orange, white, gold and ink patches come from noise
   in continuous body coordinates, so they flow across segments as the body bends. This
   layer renders into an offscreen premultiplied texture.
3. **Composite** (`POND_FRAG`): normals from height differences refract the lookup
   into a procedural floor of oval pebbles scattered on sand. Caustics are focusing from
   the live surface curvature (negative Laplacian) on top of a slow ambient net. The koi
   layer is read again, offset, as a soft floor shadow, then laid over the floor with a
   slight refraction and water veil. Sky sheen on slopes, sharp sun glints, a bright
   shore lip, then lily pads (bobbing with the height under them, two with flowers),
   shore stones with moss, food pellets and petals, each with its own shadow. The pebble
   beach, the pastel grass and the small flowers are drawn in the same pass.

## Interaction

- Click or tap: a plop plus two delayed rebounds give three nested rings. Koi within
  reach flee hard for about 2 s, then drift back.
- Drag: a wake of small dips along the path, and the koi shy away from its head.
- Space or Enter on the focused pond: a ripple at a random spot.
- **Scatter food** button: 7 pellets land near the last pointer position (or the open
  water farthest from the school). The school dashes over and each pellet makes a gulp
  ripple when it is eaten.
- Reduced motion: a still pond. No simulation, no petals, no wakes and no loop; one
  frame is painted. A click draws one soft static ring, and the loop runs only for its
  1.6 s fade.
- `active = false` stops the loop. The last frame stays on the canvas.

## Tunables (`controls`)

| key          | range              | what it does                                             |
| ------------ | ------------------ | -------------------------------------------------------- |
| `koi`        | 8–16               | school size, changes live                                |
| `ripple`     | 0.3–2              | strength of every splash (clicks, wake, koi, petals)     |
| `calm`       | 0–1                | wave damping, 0 = ripples die fast, 1 = they ring around |
| `refraction` | 0–2                | how far the surface slope bends the floor                |
| `petals`     | 0–3                | petals per second, roughly ×0.75                         |
| `palette`    | spring, jade, dusk | water, sky, grass and sand tones                         |

## Cost

Measured on an M4 Pro in headless Chromium (ANGLE Metal) at 1440×900 with DPR 2, so a
2160×1350 canvas (DPR is capped at 1.5): about 4.7 ms per frame uncapped, including the
page. At DPR 1 it holds 120 fps. CPU side, the boids are O(n²) over at most 16 fish and
the instance buffer holds 160 parts. The composite is the heavy pass: 3×3 pebble cells,
11 height taps and small loops over pads, stones, petals and food for each pixel.

## Limits

- Needs WebGL2 with `EXT_color_buffer_float`; without it a one-line message shows.
- The sim grid is fixed at 256², so on very large screens one cell is about 6 px and very
  small splashes are widened to at least 3 cells.
- The pond outline is a superellipse with sine wobble. Its distance is approximate,
  which is fine for shading and steering but not exact.
- The koi do not read the height field back; they are not bobbed by the waves.
- On resize the layout is rebuilt (deterministic seed) and the fish are rescaled, but
  the height field is not.
