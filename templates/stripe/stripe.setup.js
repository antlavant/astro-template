/**
 * Stripe configuration template.
 * Copy to src/config/stripe.setup.js and populate with your keys.
 */

import { loadStripe } from '@stripe/stripe-js';

// Replace with your publishable key from https://dashboard.stripe.com/apikeys
const STRIPE_PUBLISHABLE_KEY = import.meta.env.PUBLIC_STRIPE_PUBLISHABLE_KEY;

let stripePromise;

export function getStripe() {
  if (!stripePromise) {
    stripePromise = loadStripe(STRIPE_PUBLISHABLE_KEY);
  }
  return stripePromise;
}
