/**
 * GSAP setup snippet.
 * Import this file in any component or page that uses GSAP animations.
 *
 * Usage:
 *   import { gsap } from 'gsap';
 *   import { ScrollTrigger } from 'gsap/ScrollTrigger';
 *   gsap.registerPlugin(ScrollTrigger);
 */

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };
