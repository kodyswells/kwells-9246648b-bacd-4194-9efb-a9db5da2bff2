/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './apps/dashboard/src/**/*.{html,ts}',
    './libs/**/*.{html,ts}',
  ],
  theme: { extend: {} },
  plugins: [],
};