import { defineConfig } from "eslint/config";
import { fixupConfigRules } from "@eslint/compat";
import tsEslint from "typescript-eslint";
import collationPlugin from "eslint-plugin-collation";
import importPlugin from "eslint-plugin-import-x";
import stylistic from "@stylistic/eslint-plugin";
import vitest from "@vitest/eslint-plugin";
import reactPlugin from "eslint-plugin-react";
import reactHooksPlugin from "eslint-plugin-react-hooks";
import perfectionistPlugin from "eslint-plugin-perfectionist";
import packageJsonPlugin from "eslint-plugin-package-json";
import unicornPlugin from "eslint-plugin-unicorn";
import * as parserJsonc from "jsonc-eslint-parser";

const DECLARATION_TYPES = [
    "const",
    "let",
    "var",
    "using",
    "type",
    "interface",
    "enum",
    "function",
    "class",
    "function-overload",
];

// Export lists stay grouped; inline exported declarations still need separation.
const EXPORT_LIST = {
    selector: "ExportNamedDeclaration[declaration=null], ExportAllDeclaration",
};

// Callback-based route handlers and event listeners also form readable blocks.
const CALLBACK_BLOCK = {
    selector:
        "ExpressionStatement:has(CallExpression.expression > :matches(ArrowFunctionExpression, FunctionExpression))",
};

// Ordinary local variables may stay grouped; rule order makes this exception
// narrower than the boundaries around uppercase constants and function helpers.
const LOCAL_VARIABLES = {
    selector:
        ":matches(BlockStatement, SwitchCase, StaticBlock) > VariableDeclaration",
};

const UPPERCASE_CONSTANT = {
    selector:
        'VariableDeclaration[kind="const"]:has(VariableDeclarator > Identifier.id[name=/^[A-Z][A-Z0-9_]*$/])',
};

const FUNCTION_VARIABLE = {
    selector:
        "VariableDeclaration:has(VariableDeclarator > :matches(ArrowFunctionExpression, FunctionExpression).init)",
};

const STATEMENT_PADDING = [
    { blankLine: "always", prev: "*", next: DECLARATION_TYPES },
    { blankLine: "always", prev: DECLARATION_TYPES, next: "*" },
    { blankLine: "any", prev: LOCAL_VARIABLES, next: LOCAL_VARIABLES },
    { blankLine: "always", prev: "*", next: UPPERCASE_CONSTANT },
    { blankLine: "always", prev: UPPERCASE_CONSTANT, next: "*" },
    { blankLine: "always", prev: "*", next: FUNCTION_VARIABLE },
    { blankLine: "always", prev: FUNCTION_VARIABLE, next: "*" },
    { blankLine: "always", prev: "*", next: "block-like" },
    { blankLine: "always", prev: "block-like", next: "*" },
    { blankLine: "always", prev: "*", next: CALLBACK_BLOCK },
    { blankLine: "always", prev: CALLBACK_BLOCK, next: "*" },
    { blankLine: "always", prev: "*", next: "if" },
    { blankLine: "always", prev: "if", next: "*" },
    { blankLine: "always", prev: "*", next: "return" },
    { blankLine: "always", prev: "*", next: "import" },
    { blankLine: "always", prev: "import", next: "*" },
    { blankLine: "never", prev: "import", next: "import" },
    { blankLine: "always", prev: "*", next: "export" },
    { blankLine: "always", prev: "export", next: "*" },
    { blankLine: "never", prev: EXPORT_LIST, next: EXPORT_LIST },
    {
        blankLine: "never",
        prev: "function-overload",
        next: ["function-overload", "function"],
    },
];

// Vitest's padding rules recognize Playwright's test.* calls too.
// Include Node's hook names and Vitest's suite alias as well.
const ADDITIONAL_TEST_BLOCK = {
    selector:
        "ExpressionStatement[expression.callee.name=/^(before|after|suite)$/]",
};

const SPACING = [
    {
        files: ["**/*.{js,mjs,mts,ts,tsx}"],
        plugins: { "@stylistic": stylistic },
        rules: {
            "@stylistic/padding-line-between-statements": [
                "error",
                ...STATEMENT_PADDING,
            ],
            "@stylistic/lines-between-class-members": [
                "error",
                "always",
                { exceptAfterOverload: true },
            ],
            "@stylistic/no-multiple-empty-lines": [
                "error",
                { max: 1, maxBOF: 0, maxEOF: 0 },
            ],
        },
    },
    {
        files: [
            "**/*.{test,spec}.{js,mjs,mts,ts,tsx}",
            "**/{test,tests}/**/*.{js,mjs,mts,ts,tsx}",
        ],
        plugins: { vitest },
        rules: {
            "@stylistic/padding-line-between-statements": [
                "error",
                ...STATEMENT_PADDING,
                { blankLine: "always", prev: "*", next: ADDITIONAL_TEST_BLOCK },
                { blankLine: "always", prev: ADDITIONAL_TEST_BLOCK, next: "*" },
            ],
            "vitest/require-top-level-describe": [
                "error",
                { maxNumberOfTopLevelDescribes: 1 },
            ],
            "vitest/padding-around-describe-blocks": "error",
            "vitest/padding-around-test-blocks": "error",
            "vitest/padding-around-before-all-blocks": "error",
            "vitest/padding-around-before-each-blocks": "error",
            "vitest/padding-around-after-all-blocks": "error",
            "vitest/padding-around-after-each-blocks": "error",
        },
    },
];

// PascalCase names; UPPER_CASE constants are not components.
const COMPONENT_NAME = "/^[A-Z](?=.*[a-z])[A-Za-z0-9]*$/";

const INLINE_FUNCTION = ":matches(ArrowFunctionExpression, FunctionExpression)";

const COMPONENT_WRAPPER =
    "CallExpression:matches([callee.name=/^(memo|forwardRef)$/], [callee.property.name=/^(memo|forwardRef)$/])";

const COMPONENT_FUNCTION = `:matches(${[
    `FunctionDeclaration[id.name=${COMPONENT_NAME}]`,
    `VariableDeclarator[id.name=${COMPONENT_NAME}] > ${INLINE_FUNCTION}`,
    `${COMPONENT_WRAPPER} > ${INLINE_FUNCTION}:first-child`,
].join(", ")})`;

// Anonymous callbacks are left alone: memo comparators do receive props.
const NAMED_FUNCTION = `:matches(${[
    "FunctionDeclaration[id.name=/^[^A-Z]/]",
    `VariableDeclarator[id.name=/^[^A-Z]/] > ${INLINE_FUNCTION}`,
    `Property[key.name=/^[^A-Z]/] > ${INLINE_FUNCTION}`,
    `PropertyDefinition > ${INLINE_FUNCTION}`,
    'MethodDefinition[kind!="constructor"] > FunctionExpression',
].join(", ")})`;

const PARAMETER_TYPE =
    "TSTypeAnnotation > TSTypeReference > Identifier.typeName";

const RESTRICTED_SYNTAX = [
    {
        selector:
            ":matches(BlockStatement, SwitchCase, StaticBlock) :matches(TSTypeAliasDeclaration, TSInterfaceDeclaration, TSEnumDeclaration)",
        message: "Declare types, interfaces, and enums at module scope.",
    },
    {
        selector:
            'JSXAttribute[name.name=/^on[A-Z]/] > JSXExpressionContainer :matches(ArrowFunctionExpression, FunctionExpression, CallExpression[callee.property.name="bind"])',
        message: "Extract a named handleX event handler before the JSX.",
    },
    {
        selector:
            "JSXAttribute[name.name=/^on[A-Z]/] > JSXExpressionContainer > Identifier:not([name=/^handle[A-Z]/])",
        message:
            "Name local event handlers handleX; forward parent handlers through props.onX.",
    },
    {
        selector: `:matches(${NAMED_FUNCTION} > .params, ${NAMED_FUNCTION} > AssignmentPattern.params > .left) > ${PARAMETER_TYPE}[name=/.Props$/]`,
        message:
            "Reserve XProps for React components; name function parameter types XParams or XOptions.",
    },
];

// PascalCase functions outside TSX are usually factories or decorators.
const COMPONENT_PROPS_SYNTAX = {
    selector: `${COMPONENT_FUNCTION} > :matches(Identifier, ObjectPattern):first-child > ${PARAMETER_TYPE}:not([name=/.Props$|^PropsWith|^Readonly$/])`,
    message: "Name React component prop types XProps.",
};

const TYPESCRIPT_FILES = ["**/*.{ts,tsx}"];

// Tests, test utilities and tool configs are named after what they cover or configure.
const FILENAME_EXCEPTIONS = ["*.{config,spec,test,test-utils}.*"];

const CONFIG = defineConfig([
    {
        files: TYPESCRIPT_FILES,
        rules: {
            curly: ["error", "all"],
            eqeqeq: [
                "error",
                "always",
                {
                    null: "ignore",
                },
            ],
            "id-length": [
                "error",
                {
                    exceptions: [],
                    min: 2,
                    properties: "never",
                },
            ],
            "no-console": "error",
            "no-else-return": [
                "error",
                {
                    allowElseIf: false,
                },
            ],
            "no-nested-ternary": "error",
            "no-new-wrappers": "error",
            "no-useless-rename": "error",
            "no-var": "error",
            "prefer-destructuring": [
                "error",
                {
                    array: true,
                    object: true,
                },
            ],
        },
    },
    {
        files: TYPESCRIPT_FILES,
        ignores: ["**/*.{test,spec}.{ts,tsx}"],
        rules: {
            "max-lines": ["error", 500],
        },
    },
    {
        files: TYPESCRIPT_FILES,
        plugins: {
            "@typescript-eslint": tsEslint.plugin,
        },
        languageOptions: {
            parser: tsEslint.parser,
            parserOptions: {
                ecmaFeatures: {
                    jsx: true,
                },
                project: "tsconfig.json",
            },
        },
        rules: {
            "@typescript-eslint/consistent-type-definitions": ["error", "type"],
            "@typescript-eslint/consistent-type-exports": "error",
            "@typescript-eslint/consistent-type-imports": "error",
            "@typescript-eslint/explicit-member-accessibility": [
                "error",
                {
                    accessibility: "no-public",
                },
            ],
            "@typescript-eslint/no-non-null-assertion": "error",
            "@typescript-eslint/naming-convention": [
                "error",
                {
                    // Runtime objects and pseudo-enums need semantic names too.
                    selector: "variable",
                    modifiers: ["const", "global"],
                    format: ["camelCase", "PascalCase", "UPPER_CASE"],
                },
                {
                    selector: "variable",
                    modifiers: ["const", "global"],
                    types: ["boolean", "number", "string", "array"],
                    format: ["UPPER_CASE"],
                },
            ],
            "@typescript-eslint/strict-boolean-expressions": [
                "error",
                {
                    allowNullableObject: false,
                    allowNumber: false,
                    allowString: false,
                },
            ],
            "@typescript-eslint/unbound-method": "error",
        },
    },
    {
        files: TYPESCRIPT_FILES,
        plugins: {
            collation: collationPlugin,
        },
        rules: {
            "collation/consistent-filename-casing": [
                "error",
                { casing: "kebab-case", ignore: FILENAME_EXCEPTIONS },
            ],
            "collation/exhaustive-index": "error",
            "collation/export-matches-filename": [
                "error",
                {
                    casing: "kebab-case",
                    ignore: ["index.*", ...FILENAME_EXCEPTIONS],
                },
            ],
            "collation/group-exports": "error",
            "collation/no-array-test-cases": "error",
            "collation/no-default-export": "error",
            "collation/no-dependency-reexports": "error",
            "collation/no-destructured-parameter": "error",
            "collation/no-inline-export": "error",
            "collation/no-inline-object-type": "error",
            "collation/prefer-lodash": "error",
            "collation/prefer-native-private-syntax": "error",
            "collation/sort-dependency-list": "error",
            "collation/sort-exports": "error",
            "collation/sort-module": "error",
        },
    },
    {
        files: TYPESCRIPT_FILES,
        settings: {
            react: {
                version: "detect",
            },
        },
        extends: [
            // eslint-plugin-react 7.37.5 still calls legacy rule context methods.
            ...fixupConfigRules(reactPlugin.configs.flat.recommended),
            reactHooksPlugin.configs.flat.recommended,
        ],
        rules: {
            "collation/no-jsx-returning-helpers": "error",
            "collation/prefer-conditional-render": "error",
            "collation/single-component-per-module": "error",
            "react-hooks/exhaustive-deps": "error",
            "react-hooks/rules-of-hooks": "error",
            "react/display-name": "error",
            "react/hook-use-state": "error",
            "react/jsx-boolean-value": ["error", "always"],
            "react/jsx-handler-names": [
                "error",
                { checkLocalVariables: true, checkInlineFunction: true },
            ],
            "no-restricted-syntax": ["error", ...RESTRICTED_SYNTAX],
            "react/jsx-no-constructed-context-values": "error",
            "react/jsx-sort-props": "error",
            "react/self-closing-comp": "error",
            "react/react-in-jsx-scope": "off",
            "react/prop-types": "off",
            "react/no-unescaped-entities": "off",
        },
    },
    {
        files: ["**/*.tsx"],
        rules: {
            "no-restricted-syntax": [
                "error",
                ...RESTRICTED_SYNTAX,
                COMPONENT_PROPS_SYNTAX,
            ],
        },
    },
    ...SPACING,
    {
        // Allows vi.mocked(Service.method) and expect(Service.method).
        files: ["**/*.{test,spec}.{ts,tsx}", "**/{test,tests}/**/*.{ts,tsx}"],
        plugins: { vitest },
        rules: {
            "@typescript-eslint/unbound-method": "off",
            "vitest/unbound-method": "error",
        },
    },
    {
        files: ["**/*.{js,mjs,mts,ts,tsx}"],
        ignores: [
            "**/*.{test,spec,integration}.{js,mjs,mts,ts,tsx}",
            "**/{test,tests,test-utils}/**",
            "**/*-test-utils.{js,mjs,mts,ts,tsx}",
        ],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            group: [
                                "**/test-utils",
                                "**/test-utils/**",
                                "**/*-test-utils",
                                "**/*-test-utils.*",
                            ],
                            message:
                                "Test utilities must only be imported by tests or other test utilities.",
                        },
                    ],
                },
            ],
        },
    },

    {
        files: TYPESCRIPT_FILES,
        plugins: {
            perfectionist: perfectionistPlugin,
        },
        rules: {
            "perfectionist/sort-classes": [
                "error",
                {
                    fallbackSort: { type: "unsorted" },
                    groups: [
                        "readonly-property",
                        "property",
                        "private-property",
                        "constructor",
                        "abstract-method",
                        "static-method",
                        ["get-method", "set-method"],
                        "method",
                        "private-static-method",
                        "private-method",
                    ],
                    ignoreCase: true,
                    newlinesBetween: "ignore",
                    newlinesInside: "ignore",
                    order: "asc",
                    partitionByComment: false,
                    partitionByNewLine: false,
                    specialCharacters: "keep",
                    type: "alphabetical",
                },
            ],
            "perfectionist/sort-exports": "error",
            "perfectionist/sort-imports": ["error", { newlinesBetween: 0 }],
            "perfectionist/sort-interfaces": "error",
            "perfectionist/sort-intersection-types": "error",
            "perfectionist/sort-object-types": "error",
            "perfectionist/sort-objects": "error",
            "perfectionist/sort-switch-case": "error",
            "perfectionist/sort-union-types": "error",
        },
    },
    {
        files: TYPESCRIPT_FILES,
        plugins: {
            "import-x": importPlugin,
        },
        rules: {
            "import-x/consistent-type-specifier-style": [
                "error",
                "prefer-top-level",
            ],
            "import-x/no-duplicates": "error",
        },
    },
    {
        files: TYPESCRIPT_FILES,
        plugins: {
            unicorn: unicornPlugin,
        },
        rules: {
            "unicorn/prefer-early-return": "error",
        },
    },
    {
        files: ["package.json"],
        plugins: {
            "package-json": packageJsonPlugin,
        },
        languageOptions: {
            parser: parserJsonc,
        },
        extends: [packageJsonPlugin.configs.recommended],
        rules: {
            "package-json/restrict-dependency-ranges": [
                "error",
                {
                    forDependencyTypes: ["dependencies", "devDependencies"],
                    rangeType: "pin",
                },
            ],
        },
    },
    { ignores: ["dist", "eslint.config.mjs"] },
]);

export default CONFIG;
