import base from '../../src/client/tailwind.config.js';

/** @type {import('tailwindcss').Config} */
export default {
  presets: [base],
  content: ['./src/**/*.{html,js,svelte,ts}', '../../src/client/src/lib/components/ui/**/*.svelte'],
};
