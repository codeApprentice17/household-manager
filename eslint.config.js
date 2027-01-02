import js from "@eslint/js";
import globals from "globals";

export default [
  js.configs.recommended,
  {
    files: ["src/**/*.js"],
    languageOptions: { globals: globals.browser }
  },
  {
    files: ["sw.js"],
    languageOptions: { globals: globals.serviceworker }
  },
  {
    // Tests run in Node, with a page from jsdom put in its global scope
    files: ["tests/**/*.js", "e2e/**/*.js", "scripts/**/*.js", "eslint.config.js"],
    languageOptions: { globals: { ...globals.node, ...globals.browser } }
  },
  {
    rules: {
      // "const { completed, ...rest } = item" is how a property is left out
      "no-unused-vars": ["error", { ignoreRestSiblings: true }],
      eqeqeq: "error",
      "no-var": "error",
      "prefer-const": "error"
    }
  }
];
