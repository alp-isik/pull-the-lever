import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";

// ESLint finds likely bugs, such as unused variables and wrong use of React hooks.
// Prettier does the formatting, so no style rules here.
export default [
  // art-source/ holds the source art, and git ignores it.
  { ignores: ["**/dist/", "**/node_modules/", "art-source/"] },

  js.configs.recommended,

  // The React app runs in the browser.
  {
    files: ["client/**/*.{js,jsx}"],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  {
    files: ["client/src/**/*.{js,jsx}"],
    ...reactHooks.configs.flat.recommended,
  },

  // The API, the tests and the config files run in Node.
  {
    files: ["server/**/*.js", "client/test/*.js", "*.js", "client/vite.config.js"],
    languageOptions: { globals: globals.node },
  },

  // The scripts run in Node, and send some functions to run in the browser.
  {
    files: ["scripts/**/*.js", "browser-tests/**/*.js"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
];
