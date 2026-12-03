// Motion tokens (spec §3.6). Springs use anime.js v5, whose `damping` is a
// COEFFICIENT, not a ratio: damping = 2·ζ·√stiffness (mass 1). These values
// were run through v5's solver: ζ = 0.900 (spatial) / 1.000 (effects).
import { spring, cubicBezier } from 'animejs';

const make = (stiffness: number, damping: number) => () => spring({ stiffness, damping });

/** Each call returns a fresh Spring: anime binds a Spring to one animation. */
export const springs = {
	fastSpatial: make(1400, 67.35), // ~460 ms settle — switches, buttons, pills
	defaultSpatial: make(700, 47.62), // ~560 ms — sheets, expanders
	slowSpatial: make(300, 31.18), // ~740 ms — full-screen
	fastEffects: make(3800, 123.29), // ~380 ms — color/opacity of small parts
	defaultEffects: make(1600, 80), // ~460 ms — opacity of lists/scrims
	slowEffects: make(800, 56.57) // ~560 ms — number count-up
};

/** Easing + duration pairs for screen transitions and exits (ms). */
export const curves = {
	enter: { ease: cubicBezier(0.05, 0.7, 0.1, 1), duration: 400 },
	enterPage: { ease: cubicBezier(0.05, 0.7, 0.1, 1), duration: 300 },
	enterSmall: { ease: cubicBezier(0, 0, 0, 1), duration: 250 },
	exit: { ease: cubicBezier(0.3, 0, 0.8, 0.15), duration: 200 },
	exitSmall: { ease: cubicBezier(0.3, 0, 1, 1), duration: 150 },
	fadeOut: { ease: cubicBezier(0.3, 0, 1, 1), duration: 100 },
	fadeIn: { ease: cubicBezier(0, 0, 0, 1), duration: 200 },
	fadeReduced: { ease: cubicBezier(0.2, 0, 0, 1), duration: 150 },
	pop: { ease: cubicBezier(0.42, 1.67, 0.21, 0.9), duration: 350 } // the one expressive use
};
