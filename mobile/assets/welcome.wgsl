// The welcome screen's light. The Innkeep mark is two doorways that overlap,
// one per calendar, darker where they meet. Here they are made of light: a
// coral one and a blue one in the dark, violet where they cross, with dust
// drifting through what they shine on.
//
// `intro` runs from 0 to 1 as the screen opens: the doorways rise from a line
// of light on the floor. `tilt` is how the phone is held (x to the right, y
// towards the reader, each -1 to 1): the doorways, their light and the dust
// sit at different depths, so tilting the phone looks around them. `energy`
// is 1 while the app waits for an answer, and the light breathes faster.
// `join` is the welcome's game: at 0 the doorways stand apart and dim, and
// sliding the mark across brings them together, to the mark itself at 1.
// Reduce Motion holds it still.
struct Uniforms {
    time: f32,
    resolution: vec2f,
    energy: f32,
    intro: f32,
    join: f32,
    tilt: vec2f,
}
@group(0) @binding(0) var<uniform> u: Uniforms;

const NIGHT = vec3f(0.043, 0.051, 0.075);
const CORAL = vec3f(1.0, 0.365, 0.451);
const BLUE = vec3f(0.239, 0.427, 0.949);
const VIOLET = vec3f(0.36, 0.2, 0.86);

fn hash(p: vec2f) -> f32 {
    return fract(sin(dot(p, vec2f(127.1, 311.7))) * 43758.5453);
}

fn noise(p: vec2f) -> f32 {
    let i = floor(p);
    let f = fract(p);
    let s = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2f(1.0, 0.0)), s.x),
               mix(hash(i + vec2f(0.0, 1.0)), hash(i + vec2f(1.0, 1.0)), s.x), s.y);
}

// Distance to a doorway standing on the floor at y = 0: a box of half-width `w`
// up to `h`, and a round top above it.
fn doorway(p: vec2f, w: f32, h: f32) -> f32 {
    if (p.y > h) {
        return length(vec2f(p.x, p.y - h)) - w;
    }
    return max(abs(p.x) - w, -p.y);
}

// A doorway's light: full inside, a soft edge, and a glow that reaches well past it.
fn light(d: f32) -> f32 {
    let body = 1.0 - smoothstep(-0.012, 0.012, d);
    let glow = exp(-max(d, 0.0) * 5.5);
    return body * 0.62 + glow * 0.38;
}

// One layer of dust: a mote in some cells of a grid, drifting up, twinkling.
fn dust(p: vec2f, scale: f32, t: f32) -> f32 {
    let q = p * scale + vec2f(0.0, -t * 0.05 * scale);
    let cell = floor(q);
    let seed = hash(cell);
    if (seed < 0.72) {
        return 0.0;
    }
    let at = vec2f(hash(cell + 3.1), hash(cell + 7.7)) * 0.7 + 0.15;
    let d = length(fract(q) - at);
    let twinkle = 0.55 + 0.45 * sin(t * (0.6 + seed * 1.7) + seed * 40.0);
    return smoothstep(0.09, 0.0, d) * twinkle;
}

@fragment
fn main(@builtin(position) pixel: vec4f) -> @location(0) vec4f {
    // y up, 0 at the middle, one unit the screen's width: the doorways keep their shape on any phone.
    let uv = vec2f(pixel.x - 0.5 * u.resolution.x, 0.5 * u.resolution.y - pixel.y) / u.resolution.x;
    let aspect = u.resolution.y / u.resolution.x;
    let t = u.time;
    let tilt = clamp(u.tilt, vec2f(-1.0), vec2f(1.0));
    let open = smoothstep(0.0, 1.0, u.intro);
    let met = smoothstep(0.0, 1.0, clamp(u.join, 0.0, 1.0));
    // Apart, each doorway is narrower and stands to its side; together they overlap as the mark does.
    let apart = mix(0.27, 0.115, met);

    // The floor the pair stands on, in the upper part of the screen, above the words.
    let floorY = 0.2 * aspect - 0.2;
    let drift = 0.022 * sin(t * 0.45);
    let lift = 0.008 * sin(t * 0.31 + 1.3);
    // A slow shimmer inside the light, like heat over a doorstep.
    let wobble = (noise(uv * 3.0 + vec2f(0.0, t * 0.12)) - 0.5) * 0.02;

    // The coral doorway is nearer than the blue one: a tilt slides them over each other.
    let near = tilt * vec2f(-0.04, 0.02);
    let far = tilt * vec2f(0.024, -0.012);
    let height = 0.4 * open;
    let half = 0.165 * (0.3 + 0.7 * open) * (0.82 + 0.18 * met);
    let left = uv - vec2f(-apart - drift, floorY + lift) - near;
    let right = uv - vec2f(apart + drift, floorY - lift) - far;
    let a = light(doorway(left + wobble, half, height));
    let b = light(doorway(right - wobble, half, height));

    let breath = 0.88 + 0.12 * sin(t * (0.9 + 2.6 * u.energy));
    let shine = (0.25 + 0.75 * open) * breath * (0.5 + 0.5 * met);
    var colour = NIGHT;
    colour += CORAL * a * 0.78 * shine;
    colour += BLUE * b * 0.82 * shine;
    // Where both shine, the mark's violet: deeper, not brighter.
    colour = mix(colour, VIOLET * shine, clamp(a * b * 1.5, 0.0, 0.85));

    // Light spilling on the floor: it leans away from the way the phone is tipped.
    let below = floorY - uv.y;
    let lean = uv.x + tilt.x * below * 0.9;
    let spill = exp(-abs(below - 0.03) * 9.0) * exp(-abs(lean) * 3.0);
    colour += (CORAL * (0.6 - 0.4 * tilt.x) + BLUE * (0.6 + 0.4 * tilt.x)) * 0.09 * spill * open;
    // The first thing seen: a line of light where the doorways will stand.
    let slit = exp(-abs(below) * 160.0) * exp(-abs(uv.x) * 5.0) * (1.0 - open);
    colour += (CORAL + BLUE) * 0.5 * slit * smoothstep(0.0, 0.15, u.intro);

    // Dust in the light, nearest of all: it moves the most, and shows only where light reaches.
    let lit = clamp(a + b, 0.0, 1.0) * open;
    let motes = dust(uv - tilt * vec2f(-0.09, 0.04), 9.0, t) + 0.6 * dust(uv - tilt * vec2f(-0.14, 0.06), 15.0, t + 11.0);
    colour += mix(CORAL, BLUE, smoothstep(-0.2, 0.2, uv.x)) * motes * (0.1 + 0.5 * lit) * 0.55;

    // The dark the words and the form sit on.
    let shade = smoothstep(0.05 * aspect, -0.32 * aspect, uv.y);
    colour = mix(colour, NIGHT, shade * 0.86);

    // A little grain keeps the gradients from banding.
    // It stays in place: grain that changes at every frame reads as flicker on a phone's screen.
    colour += (hash(pixel.xy) - 0.5) * 0.018;
    return vec4f(clamp(colour, vec3f(0.0), vec3f(1.0)), 1.0);
}
