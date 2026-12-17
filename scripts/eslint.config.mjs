import globals from "../.local/node_modules/globals/index.js";
import react from "../.local/node_modules/eslint-plugin-react/index.js";
export default [
  {
    files: ["**/*.js", "**/*.jsx", "**/*.mjs"],
    plugins: { react },
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-undef": "error",
      "no-unused-vars": ["error", { args: "none" }],
      "react/jsx-uses-vars": "error",
      "no-unreachable": "error",
    },
  },
];
