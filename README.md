# eslint-config

This repo serves as a centralized package for common ESLint rules that I prefer to setup on my own projects.

The TypeScript config enables `collation/prefer-lodash` with all default preferences and `collation/no-destructured-parameter`. Ordinary arrow callbacks may destructure parameters; other functions and React components must use named parameters.

`prefer-lodash` requires TypeScript type information (provided by the config's `parserOptions.project`) and uses `lodash` by default. Consuming projects must install `lodash` and its types, or override the rule's `module` option to `lodash-es` and install that package and its types.

React component prop types must be named `XProps`. Other named functions and methods cannot use `XProps` for parameter types; prefer `XParams` or `XOptions`.
