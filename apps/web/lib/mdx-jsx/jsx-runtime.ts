// MDX's JSX runtime. Next gives its server React only to .ts/.tsx modules, so
// compiled .mdx files import React through this file instead of directly.
export { Fragment, jsx, jsxs } from "react/jsx-runtime";
