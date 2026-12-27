import { resolve } from "node:path";
import ts from "typescript";
import { ESLint } from "eslint";
import { format } from "prettier";
import { describe, expect, it } from "vitest";
import tseslint from "typescript-eslint";
import fullConfig from "./eslint.config.mjs";

// Syntax-only fixtures do not provide a TypeScript program for Lodash checks.
const disableTypeChecked = {
    ...tseslint.configs.disableTypeChecked,
    rules: {
        ...tseslint.configs.disableTypeChecked.rules,
        "collation/prefer-lodash": "off",
        "vitest/unbound-method": "off",
    },
};

// Exercise the spacing blocks from the actual single-file configuration.
const spacing = fullConfig.filter((entry) =>
    Object.hasOwn(
        entry.rules ?? {},
        "@stylistic/padding-line-between-statements"
    )
);

const config = [...tseslint.configs.recommended, ...spacing];

// Exercise the real shared config, without unrelated unused fixture bindings.
const options = {
    overrideConfigFile: true,
    overrideConfig: [
        ...config,
        {
            rules: {
                "@typescript-eslint/no-unused-vars": "off",
                "no-unused-vars": "off",
                "vitest/require-top-level-describe": "off",
            },
        },
    ],
};

const lint = new ESLint(options);

const fix = new ESLint({ ...options, fix: true });

const formatSource = (source) =>
    format(source, { parser: "typescript", tabWidth: 4, trailingComma: "es5" });

const testCases = [
    {
        name: "constants and schema declarations",
        input: `
            const first = 1;
            const second = 2;
            const schema = { first, second };
            const alias = schema;
        `,
        expected: `
            const first = 1;

            const second = 2;

            const schema = { first, second };

            const alias = schema;
        `,
    },
    {
        name: "types, interfaces, enums, and classes",
        input: `
            type Value = number;
            type Label = string;
            interface Item {
                value: Value;
            }
            enum Mode {
                Read,
                Write,
            }
            class Store {}
        `,
        expected: `
            type Value = number;

            type Label = string;

            interface Item {
                value: Value;
            }

            enum Mode {
                Read,
                Write,
            }

            class Store {}
        `,
    },
    {
        name: "named functions and arrow helpers",
        input: `
            function first() {
                return 1;
            }
            function second() {
                return 2;
            }
            const third = () => 3;
        `,
        expected: `
            function first() {
                return 1;
            }

            function second() {
                return 2;
            }

            const third = () => 3;
        `,
    },
    {
        name: "grouped local declarations and separated returns",
        input: `
            function total() {
                const first = 1;
                const second = 2;
                return first + second;
            }
        `,
        expected: `
            function total() {
                const first = 1;
                const second = 2;

                return first + second;
            }
        `,
    },
    {
        name: "local uppercase constants and function helpers remain separated",
        input: `
            function total() {
                const first = 1;
                const MAX_ITEMS = 2;
                const second = MAX_ITEMS;
                const third = second;
                const read = () => third;
                const fourth = read();
                const fifth = fourth;
                return first + fifth;
            }
        `,
        expected: `
            function total() {
                const first = 1;

                const MAX_ITEMS = 2;

                const second = MAX_ITEMS;
                const third = second;

                const read = () => third;

                const fourth = read();
                const fifth = fourth;

                return first + fifth;
            }
        `,
    },
    {
        name: "consecutive guard clauses and their following statements",
        input: `
            function read(value: number) {
                if (value < 0) {
                    return 0;
                }
                if (value === 0) {
                    return 1;
                }
                value += 1;
                return value;
            }
        `,
        expected: `
            function read(value: number) {
                if (value < 0) {
                    return 0;
                }

                if (value === 0) {
                    return 1;
                }

                value += 1;

                return value;
            }
        `,
    },
    {
        name: "class fields, constructors, methods, and getters",
        input: `
            class Store {
                value = 1;
                other = 2;
                constructor() {
                    this.value = 3;
                }
                read() {
                    return this.value;
                }
                get current() {
                    return this.value;
                }
            }
        `,
        expected: `
            class Store {
                value = 1;

                other = 2;

                constructor() {
                    this.value = 3;
                }

                read() {
                    return this.value;
                }

                get current() {
                    return this.value;
                }
            }
        `,
    },
    {
        name: "inline exports are declarations, not export lists",
        input: `
            export const first = 1;
            export type Value = number;
            export function read() {
                return first;
            }
            export class Store {}
        `,
        expected: `
            export const first = 1;

            export type Value = number;

            export function read() {
                return first;
            }

            export class Store {}
        `,
    },
    {
        name: "comments stay attached to the declaration they describe",
        input: `
            const first = 1;
            /** Describes the second constant. */
            const second = 2;
        `,
        expected: `
            const first = 1;

            /** Describes the second constant. */
            const second = 2;
        `,
    },
    {
        name: "test suites, hooks, modifiers, and parameterized tests",
        filename: "apps/api/src/fixture.test.ts",
        input: `
            import { describe, beforeEach, afterEach, it } from "vitest";
            describe("suite", () => {
                beforeEach(() => {});
                it("first", () => {});
                it.skip("second", () => {});
                it.each([1])("parameter", () => {});
                afterEach(() => {});
            });
            describe("other suite", () => {});
        `,
        expected: `
            import { describe, beforeEach, afterEach, it } from "vitest";

            describe("suite", () => {
                beforeEach(() => {});

                it("first", () => {});

                it.skip("second", () => {});

                it.each([1])("parameter", () => {});

                afterEach(() => {});
            });

            describe("other suite", () => {});
        `,
    },
    {
        name: "Node test hooks and awaited test calls",
        filename: "apps/api/test/fixture.ts",
        input: `
            import { before, after, test } from "node:test";
            before(() => {});
            after(() => {});
            await test("first", () => {});
            await test("second", () => {});
        `,
        expected: `
            import { before, after, test } from "node:test";

            before(() => {});

            after(() => {});

            await test("first", () => {});

            await test("second", () => {});
        `,
    },
    {
        name: "callback-based routes and event listeners",
        input: `
            import express from "express";
            const app = express();
            app.get("/first", () => {});
            app.get("/second", () => {});
            process.once("SIGTERM", () => {});
        `,
        expected: `
            import express from "express";

            const app = express();

            app.get("/first", () => {});

            app.get("/second", () => {});

            process.once("SIGTERM", () => {});
        `,
    },
    {
        name: "named test callbacks and todo blocks",
        filename: "apps/api/src/fixture.test.ts",
        input: `
            import { it } from "vitest";
            const body = () => {};
            it("first", body);
            it.todo("later");
            it.skip("second", body);
        `,
        expected: `
            import { it } from "vitest";

            const body = () => {};

            it("first", body);

            it.todo("later");

            it.skip("second", body);
        `,
    },
    {
        name: "Playwright tests and member-form hooks",
        filename: "tests/e2e/fixture.spec.ts",
        input: `
            import { test } from "@playwright/test";
            test.beforeEach(() => {});
            test("first", () => {});
            test("second", () => {});
        `,
        expected: `
            import { test } from "@playwright/test";

            test.beforeEach(() => {});

            test("first", () => {});

            test("second", () => {});
        `,
    },
];

describe("eslint config", () => {
    it("autofixes guarded branches into early returns", async () => {
        const source = `
            function check(value: boolean) {
                if (value) {
                    finish();
                    complete();
                }
            }
        `;
        const eslint = new ESLint({
            overrideConfigFile: true,
            fix: true,
            overrideConfig: [
                ...fullConfig,
                disableTypeChecked,
                {
                    languageOptions: { parserOptions: { project: false } },
                    rules: {
                        "@typescript-eslint/naming-convention": "off",
                        "@typescript-eslint/no-unused-vars": "off",
                        "no-unused-vars": "off",
                    },
                },
            ],
        });

        const [result] = await eslint.lintText(source, {
            filePath: "fixtures/early-return.ts",
        });

        expect(result.messages).toEqual([]);
        expect(result.output).toBe(
            `            function check(value: boolean) {
                if (!value) {
                    return;
                }

                finish();
                complete();
            }` + "\n"
        );
    });

    describe("spacing", () => {
        it("detects missing boundaries, fixes them, and stays stable after Prettier", async () => {
            for (const testCase of testCases) {
                const source = await formatSource(testCase.input);

                const expected = await formatSource(testCase.expected);

                const filePath =
                    testCase.filename ?? "packages/common/src/fixture.ts";

                const [initial] = await lint.lintText(source, { filePath });

                const [fixed] = await fix.lintText(source, { filePath });

                const output = await formatSource(fixed.output ?? source);

                const [secondPass] = await fix.lintText(output, { filePath });

                expect(initial.errorCount, testCase.name).toBeGreaterThan(0);
                expect(fixed.messages, testCase.name).toEqual([]);
                expect(output, testCase.name).toBe(expected);
                expect(secondPass.messages, testCase.name).toEqual([]);
                expect(secondPass.output, testCase.name).toBeUndefined();
            }
        });

        it("allows compact local variables and intentional grouping in nested and test scopes", async () => {
            const source = await formatSource(`
            function total(input: number) {
                const first = input;
                let second = first;
                const { value } = { value: second };
                const [third] = [value];

                const fourth = third;
                const fifth = fourth;

                second += 1;

                if (fifth > 0) {
                    const nested = fifth;
                    const other = nested;

                    return other;
                }

                return second;
            }

            it("groups setup variables", () => {
                const first = total(1);
                const second = total(2);

                expect(first + second).toBe(3);
            });
        `);

            const [result] = await lint.lintText(source, {
                filePath: "apps/api/src/fixture.test.ts",
            });

            expect(result.messages).toEqual([]);
        });

        it("preserves compact imports, export lists, overloads, and assertion groups", async () => {
            const source = await formatSource(`
            import { assert, expect, it } from "vitest";
            import { z } from "zod";

            type Value = number;

            function read(value: number): number;
            function read(value: string): string;
            function read(value: number | string) { return value; }

            class Reader {
                read(value: number): number;
                read(value: string): string;
                read(value: number | string) { return value; }
            }

            it("keeps assertions together", () => {
                assert(true);
                expect(1).toBe(1);
                expect(() => { throw new Error("test"); }).toThrow("test");
                expect(2).toBe(2);
            });

            export { read, Reader, z };
            export type { Value };
        `);

            const [result] = await lint.lintText(source, {
                filePath: "apps/api/src/fixture.test.ts",
            });

            expect(result.messages).toEqual([]);
        });
    });

    it("composes with the canonical import, export, and class sorting rules", async () => {
        // Virtual fixtures do not have a consumer tsconfig. The formatting rules
        // still run together with the source config's other syntax-only policies.
        const combined = new ESLint({
            overrideConfigFile: true,
            fix: true,
            overrideConfig: [
                ...fullConfig,
                disableTypeChecked,
                { rules: { "@typescript-eslint/naming-convention": "off" } },
            ],
        });

        const source = await formatSource(`
        type Pair = {
            z: number;
            a: number;
        };
        class Reader {
            #value = 1;
            read() { return this.#value; }
            readonly label = "reader";
            constructor() {}
        }
        const createReader = () => new Reader();
        export { Reader, createReader };
        export type { Pair };
    `);

        const [fixed] = await combined.lintText(source, {
            filePath: "fixtures/reader.ts",
        });

        const output = await formatSource(fixed.output ?? source);

        const [again] = await combined.lintText(output, {
            filePath: "fixtures/reader.ts",
        });

        expect(fixed.messages).toEqual([]);
        expect(again.messages).toEqual([]);
        expect(again.output).toBeUndefined();
    });

    it("exposes the same spacing settings through the canonical config", async () => {
        const canonical = new ESLint({
            overrideConfigFile: true,
            overrideConfig: fullConfig,
        });

        const reference = new ESLint({
            overrideConfigFile: true,
            overrideConfig: config,
        });

        const ruleNames = new Set(
            spacing.flatMap((entry) => Object.keys(entry.rules))
        );

        const filePaths = [
            "fixtures/policy.ts",
            "fixtures/policy.mjs",
            "fixtures/policy.test.ts",
            "tests/e2e/policy.spec.ts",
        ];

        for (const filePath of filePaths) {
            const effective = await canonical.calculateConfigForFile(filePath);

            const expected = await reference.calculateConfigForFile(filePath);

            for (const name of ruleNames) {
                expect(effective.rules[name], `${filePath}: ${name}`).toEqual(
                    expected.rules[name]
                );
            }
        }
    });

    it.each([
        { expression: '"" === value', type: "string", method: "isEmpty" },
        {
            expression: 'typeof value === "number"',
            type: "number",
            method: "isNumber",
        },
        {
            expression: 'typeof value === "string"',
            type: "string",
            method: "isString",
        },
        {
            expression: 'typeof value === "boolean"',
            type: "boolean",
            method: "isBoolean",
        },
        {
            expression: 'typeof (() => {}) === "function"',
            type: "unknown",
            method: "isFunction",
        },
    ])("prefers $method by default", async (testCase) => {
        const [result] = await lintTypedSource(`
            function check(value: ${testCase.type}) {
                return ${testCase.expression};
            }

            export { check };
        `);
        const diagnostics = result.messages.filter(
            (message) => message.ruleId === "collation/prefer-lodash"
        );

        expect(result.fatalErrorCount).toBe(0);
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0].severity).toBe(2);
        expect(diagnostics[0].message).toContain(testCase.method);
        expect(diagnostics[0].fix.text).toContain('from "lodash"');
    });

    it.each([
        {
            fileName: "typed-fixture.ts",
            ruleId: "@typescript-eslint/unbound-method",
        },
        {
            fileName: "typed-fixture.test.ts",
            ruleId: "vitest/unbound-method",
        },
    ])("reports unbound static methods in $fileName", async (testCase) => {
        const [result] = await lintTypedSource(
            `
            class Store {
                static #count = 0;

                static read(): number {
                    return this.#count;
                }
            }

            const read = Store.read;

            export { read };
            `,
            testCase.fileName
        );

        expect(result.fatalErrorCount).toBe(0);
        expect(
            result.messages
                .map((message) => message.ruleId)
                .filter((ruleId) => ruleId?.endsWith("unbound-method"))
        ).toEqual([testCase.ruleId]);
    });

    it("allows static methods passed to vi.mocked and expect", async () => {
        const [result] = await lintTypedSource(
            `
            import { expect, vi } from "vitest";

            class Store {
                static read(): number {
                    return 1;
                }
            }

            vi.mocked(Store.read).mockReturnValue(2);
            expect(Store.read).not.toHaveBeenCalled();
            `,
            "typed-fixture.test.ts"
        );

        expect(result.fatalErrorCount).toBe(0);
        expect(
            result.messages.filter((message) =>
                message.ruleId?.endsWith("unbound-method")
            )
        ).toEqual([]);
    });

    it("allows destructured arrow callbacks while checking assigned arrows", async () => {
        const eslint = createBoundaryLinter();
        const [result] = await eslint.lintText(
            `
                items.map(({ value }) => value);
                const read = ({ value }: Input) => value;
            `,
            { filePath: "fixtures/parameters.ts" }
        );
        const diagnostics = result.messages.filter(
            (message) =>
                message.ruleId === "collation/no-destructured-parameter"
        );

        expect(result.fatalErrorCount).toBe(0);
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0].messageId).toBe("destructureInBody");
    });

    it("requires named JSX handlers, explicit boolean props, and body props destructuring", async () => {
        const eslint = new ESLint({
            overrideConfigFile: true,
            overrideConfig: [
                ...fullConfig,
                disableTypeChecked,
                {
                    files: ["**/*.tsx"],
                    languageOptions: { parserOptions: { project: false } },
                    rules: {
                        "@typescript-eslint/strict-boolean-expressions": "off",
                        "@typescript-eslint/naming-convention": "off",
                    },
                },
            ],
        });
        const source = `
        type ExampleProps = { label: string; onSave: () => void };

        const Example = ({ label, onSave }: ExampleProps) => (
            <>
                <button disabled onClick={() => onSave()}>{label}</button>
                <button onClick={onSave} />
            </>
        );

        export { Example };
    `;
        const [result] = await eslint.lintText(source, {
            filePath: "apps/web/src/example.tsx",
        });
        const ruleIds = result.messages.map((message) => message.ruleId);

        expect(ruleIds).toContain("collation/no-destructured-parameter");
        expect(ruleIds).toContain("react/jsx-boolean-value");
        expect(
            result.messages.filter(
                (message) => message.ruleId === "no-restricted-syntax"
            )
        ).toHaveLength(2);
    });

    it.each([
        {
            name: "ordinary functions",
            source: "function read({ value }: Input) { return value; }",
        },
        {
            name: "arrow functions with array parameters",
            source: "const read = ([value]: string[]) => value;",
        },
        {
            name: "function expressions",
            source: "const read = function ({ value }: Input) { return value; };",
        },
        {
            name: "class methods",
            source: "class Reader { read({ value }: Input) { return value; } }",
        },
        {
            name: "React components",
            filePath: "fixtures/parameters.tsx",
            source: "const Example = ({ value }: Input) => <span>{value}</span>;",
        },
    ])("requires body parameter destructuring for $name", async (testCase) => {
        const eslint = new ESLint({
            overrideConfigFile: true,
            overrideConfig: [
                ...fullConfig,
                disableTypeChecked,
                { rules: { "@typescript-eslint/naming-convention": "off" } },
            ],
        });
        const [result] = await eslint.lintText(testCase.source, {
            filePath: testCase.filePath ?? "fixtures/parameters.ts",
        });
        const diagnostics = result.messages.filter(
            (message) =>
                message.ruleId === "collation/no-destructured-parameter"
        );

        expect(result.fatalErrorCount).toBe(0);
        expect(diagnostics).toHaveLength(1);
        expect(diagnostics[0].severity).toBe(2);
    });

    it("allows named parameters with destructuring in function and method bodies", async () => {
        const eslint = new ESLint({
            overrideConfigFile: true,
            overrideConfig: [
                ...fullConfig,
                disableTypeChecked,
                { rules: { "@typescript-eslint/naming-convention": "off" } },
            ],
        });
        const source = `
            function read(input: Input) {
                const { value } = input;
                return value;
            }
            class Reader {
                read(input: Input) {
                    const { value } = input;
                    return value;
                }
            }
            const Example = (props: Input) => {
                const { value } = props;
                return <span>{value}</span>;
            };
        `;
        const [result] = await eslint.lintText(source, {
            filePath: "fixtures/parameters.tsx",
        });
        const effective = await eslint.calculateConfigForFile(
            "fixtures/parameters.tsx"
        );

        expect(result.fatalErrorCount).toBe(0);
        expect(
            result.messages.filter(
                (message) =>
                    message.ruleId === "collation/no-destructured-parameter"
            )
        ).toEqual([]);
        expect(
            effective.rules["collation/no-destructured-props-parameter"]
        ).toBeUndefined();
    });

    it("autofixes shorthand boolean props with the dedicated React rule", async () => {
        const options = {
            overrideConfigFile: true,
            overrideConfig: [
                ...fullConfig,
                disableTypeChecked,
                { rules: { "@typescript-eslint/naming-convention": "off" } },
            ],
        };
        const lint = new ESLint(options);
        const fix = new ESLint({ ...options, fix: true });
        const source = await formatSource(`
        const Example = () => <input disabled readOnly={true} required={false} />;

        export { Example };
    `);
        const [initial] = await lint.lintText(source, {
            filePath: "apps/web/src/example.tsx",
        });
        const [fixed] = await fix.lintText(source, {
            filePath: "apps/web/src/example.tsx",
        });

        expect(
            initial.messages.filter(
                (message) => message.ruleId === "react/jsx-boolean-value"
            )
        ).toHaveLength(1);
        expect(fixed.messages).toEqual([]);
        expect(fixed.output).toContain("disabled={true}");
        expect(fixed.output).toContain("readOnly={true}");
        expect(fixed.output).toContain("required={false}");
    });

    it("requires uppercase primitive constants while allowing runtime objects and pseudo-enums", async () => {
        const [result] = await lintTypedSource(`
        const retryCount = 2;

        const config = { apiUrl: "https://example.test" };

        const system = { theme: "example" };

        const logger = { info: () => undefined };

        const PseudoEnum = { Ready: "ready" } as const;

        const CONSTANT_LABELS = { public: "Public" };

        const createLabels = () => CONSTANT_LABELS;

        const Component = () => null;

        const Route = { id: "framework route" };

        const total = () => {
            const first = 1;
            const second = 2;

            return first + second;
        };

        export { retryCount, config, system, logger, PseudoEnum, CONSTANT_LABELS, createLabels, Component, Route, total };
    `);
        const namingErrors = result.messages.filter(
            (message) =>
                message.ruleId === "@typescript-eslint/naming-convention"
        );

        expect(namingErrors).toHaveLength(1);
        expect(namingErrors[0].message).toContain("retryCount");
    });

    it("requires type declarations at module scope while allowing exported types and augmentations", async () => {
        const eslint = new ESLint({
            overrideConfigFile: true,
            overrideConfig: [
                ...fullConfig,
                disableTypeChecked,
                { rules: { "@typescript-eslint/naming-convention": "off" } },
            ],
        });
        const source = `
        export type Global = string;

        declare module "example" {
            interface Register { value: Global }
        }

        function read() {
            type Local = string;
            interface Nested { value: Local }
            return "value";
        }

        export { read };
    `;
        const [result] = await eslint.lintText(source, {
            filePath: "apps/web/src/example.ts",
        });
        const scopeErrors = result.messages.filter(
            (message) => message.ruleId === "no-restricted-syntax"
        );

        expect(scopeErrors).toHaveLength(2);
        expect(
            scopeErrors.every((message) =>
                message.message.includes("module scope")
            )
        ).toBe(true);
    });

    it("reports JSX-returning helpers and multiple components as errors", async () => {
        const eslint = createBoundaryLinter();
        const source = await formatSource(`
            const First = () => <div>{renderLabel()}</div>;

            const Second = () => <div />;

            const renderLabel = () => <span>Label</span>;

            export { First, Second };
        `);

        const [result] = await eslint.lintText(source, {
            filePath: "fixtures/first.tsx",
        });

        expect(result.messages).toEqual([
            expect.objectContaining({
                ruleId: "collation/single-component-per-module",
                severity: 2,
            }),
            expect.objectContaining({
                ruleId: "collation/no-jsx-returning-helpers",
                severity: 2,
            }),
        ]);
    });

    it.each([
        {
            filePath: "fixtures/userService.ts",
            ruleId: "collation/consistent-filename-casing",
            source: "const userService = {}; export { userService };",
        },
        {
            filePath: "fixtures/user-service.ts",
            ruleId: "collation/export-matches-filename",
            source: "const other = {}; export { other };",
        },
        {
            filePath: "fixtures/user-service.test.ts",
            ruleId: "collation/no-array-test-cases",
            source: 'it.each([["a", 1]])("accepts %s", () => {});',
        },
        {
            filePath: "fixtures/button.ts",
            ruleId: "collation/no-dependency-reexports",
            source: 'export { button } from "ui-library";',
        },
        {
            filePath: "fixtures/list.tsx",
            ruleId: "collation/prefer-conditional-render",
            source: "const List = (props: ListProps) => <nav>{props.count > 0 ? <a /> : null}</nav>; export { List };",
        },
        {
            filePath: "fixtures/user.ts",
            ruleId: "collation/sort-module",
            source: "const user = {}; type User = string; export { user }; export type { User };",
        },
    ])("reports $ruleId as an error", async (testCase) => {
        const [result] = await createBoundaryLinter().lintText(
            testCase.source,
            { filePath: testCase.filePath }
        );

        expect(result.messages).toContainEqual(
            expect.objectContaining({ ruleId: testCase.ruleId, severity: 2 })
        );
    });

    it("requires index files to re-export every sibling module", async () => {
        const config =
            await createBoundaryLinter().calculateConfigForFile(
                "fixtures/index.ts"
            );

        expect(config.rules["collation/exhaustive-index"][0]).toBe(2);
    });

    it.each([
        { filePath: "fixtures/index.ts" },
        { filePath: "fixtures/user-service.test.tsx" },
        { filePath: "fixtures/user-service.test-utils.ts" },
        { filePath: "vitest.config.ts" },
    ])("allows the filename $filePath", async (testCase) => {
        const [result] = await createBoundaryLinter().lintText(
            "const other = {}; export { other };",
            { filePath: testCase.filePath }
        );

        expect(
            result.messages.filter((message) =>
                message.ruleId?.includes("filename")
            )
        ).toEqual([]);
    });

    it("limits TypeScript source files to 500 physical lines", async () => {
        const eslint = createBoundaryLinter();
        const source =
            "// Comment\n\n".repeat(249) + "// Comment\n// Comment\n";

        const [withinLimit] = await eslint.lintText(source, {
            filePath: "fixtures/source.ts",
        });
        const [overLimit] = await eslint.lintText(source + "// Comment\n", {
            filePath: "fixtures/source.ts",
        });

        expect(withinLimit.messages).toEqual([]);
        expect(overLimit.messages).toEqual([
            expect.objectContaining({ ruleId: "max-lines", severity: 2 }),
        ]);
    });

    it.each([
        "fixtures/source.test.ts",
        "fixtures/source.spec.tsx",
        "fixtures/source.integration.test.ts",
    ])(
        "exempts %s from the length limit while still linting it",
        async (filePath) => {
            const eslint = createBoundaryLinter();
            const source =
                "// Comment\n".repeat(500) + 'console.log("test");\n';

            const [result] = await eslint.lintText(source, { filePath });

            expect(result.messages).toEqual([
                expect.objectContaining({ ruleId: "no-console", severity: 2 }),
            ]);
        }
    );

    describe("parameter type names", () => {
        const lintNames = async (source, filePath) => {
            const [result] = await createBoundaryLinter().lintText(source, {
                filePath,
            });

            expect(result.fatalErrorCount).toBe(0);

            return result.messages
                .filter((message) => message.ruleId === "no-restricted-syntax")
                .map((message) => message.message);
        };

        it.each([
            "function Card(props: CardParams) { return <p />; }",
            "function Card(props: Props) { return <p />; }",
            "const Card = (props: CardOptions) => <p />;",
            "const Card = function (props: CardParams) { return <p />; };",
            "const Card = memo((props: CardParams) => <p />);",
            "const Card = React.forwardRef((props: CardParams, ref: CardRef) => <p />);",
            "const Card = memo(forwardRef((props: CardParams, ref: CardRef) => <p />));",
        ])("requires XProps for components: %s", async (source) => {
            expect(await lintNames(source, "fixtures/card.tsx")).toEqual([
                "Name React component prop types XProps.",
            ]);
        });

        it.each([
            "function readCard(input: CardProps) { return input; }",
            "function useCard(input: CardProps) { return input; }",
            "function readCard(id: string, input: CardProps) { return input; }",
            "function readCard(input: CardProps = {}) { return input; }",
            "const readCard = (input: CardProps) => input;",
            "const cards = { read(input: CardProps) { return input; } };",
            "class Cards { read(input: CardProps) { return input; } }",
            "class Cards { read = (input: CardProps) => input; }",
        ])("rejects XProps for other functions: %s", async (source) => {
            for (const filePath of ["fixtures/card.ts", "fixtures/card.tsx"]) {
                expect(await lintNames(source, filePath)).toEqual([
                    expect.stringContaining("XParams or XOptions"),
                ]);
            }
        });

        it.each([
            "function Card(props: CardProps) { return <p />; }",
            "function Card(props: PropsWithChildren<CardProps>) { return <p />; }",
            "function Card(props: React.ComponentProps<'a'>) { return <p />; }",
            "const Card = forwardRef((props: CardProps, ref: CardRef) => <p />);",
            "const Card = memo(CardBase, (prev: CardProps, next: CardProps) => prev === next);",
            "const CARDS = list.map((card: CardData) => card);",
            "function readCard(input: CardParams) { return input; }",
            "function renderHook<Props>(props: Props) { return props; }",
            "function readCard(input: CardOptions, card: SavedCard) { return card; }",
        ])("allows: %s", async (source) => {
            expect(await lintNames(source, "fixtures/card.tsx")).toEqual([]);
        });

        it("ignores PascalCase factories outside TSX", async () => {
            expect(
                await lintNames(
                    "function Inject(options: InjectOptions) { return options; }",
                    "fixtures/inject.ts"
                )
            ).toEqual([]);
        });
    });

    describe("test boundaries", () => {
        it("requires one outer suite for tests and lifecycle hooks", async () => {
            const eslint = createBoundaryLinter();
            const source = `
                import { beforeEach, describe, it, test } from "vitest";
                beforeEach(() => {});
                it("bare", () => {});
                test.each([1])("parameterized %s", () => {});
                describe("First", () => {});
                describe("Second", () => {});
            `;

            const [result] = await eslint.lintText(source, {
                filePath: "fixture.test.ts",
            });
            const diagnostics = result.messages.filter(
                (message) =>
                    message.ruleId === "vitest/require-top-level-describe"
            );

            expect(diagnostics.map((message) => message.messageId)).toEqual([
                "unexpectedHook",
                "unexpectedTestCase",
                "unexpectedTestCase",
                "tooManyDescribes",
            ]);
        });

        it("allows nested suites and scoped lifecycle hooks", async () => {
            const eslint = createBoundaryLinter();
            const source = `
                import { beforeEach, describe, it } from "vitest";
                describe("Service", () => {
                    beforeEach(() => {});
                    describe("operation", () => {
                        it.each([1])("value %s", () => {});
                    });
                });
            `;

            const [result] = await eslint.lintText(source, {
                filePath: "fixture.test.ts",
            });

            expect(
                result.messages.filter(
                    (message) =>
                        message.ruleId === "vitest/require-top-level-describe"
                )
            ).toEqual([]);
        });

        it.each([
            'import { factory } from "../test-utils/factory.js";',
            'export { factory } from "../test-utils/index.js";',
            'import type { Fixture } from "../test-utils/types.js";',
            'import { factory } from "./feature-test-utils.js";',
        ])(
            "blocks static production dependencies on test utilities: %s",
            async (source) => {
                const eslint = createBoundaryLinter();

                const [result] = await eslint.lintText(source, {
                    filePath: "apps/api/src/fixture.ts",
                });

                expect(
                    result.messages.filter(
                        (message) => message.ruleId === "no-restricted-imports"
                    )
                ).toHaveLength(1);
            }
        );

        it.each([
            "apps/api/src/fixture.test.ts",
            "apps/api/test/integration.ts",
            "apps/api/test-utils/fixture.ts",
            "scripts/init-test-utils.ts",
        ])("allows test utility dependencies from %s", async (filePath) => {
            const eslint = createBoundaryLinter();

            const [result] = await eslint.lintText(
                'import { factory } from "../test-utils/factory.js";',
                { filePath }
            );

            expect(
                result.messages.filter(
                    (message) => message.ruleId === "no-restricted-imports"
                )
            ).toEqual([]);
        });
    });
});

async function lintTypedSource(source, fileName = "typed-fixture.ts") {
    const filePath = resolve("packages/common/src", fileName);
    // Keep policy fixtures independent of disk caches and application dependencies.
    const compilerOptions = { strict: true, noLib: true, types: [] };
    const host = ts.createCompilerHost(compilerOptions);

    host.getSourceFile = (name) =>
        name === filePath
            ? ts.createSourceFile(name, source, ts.ScriptTarget.ES2023, true)
            : undefined;

    const program = ts.createProgram([filePath], compilerOptions, host);
    const eslint = new ESLint({
        overrideConfigFile: true,
        overrideConfig: [
            ...fullConfig,
            {
                languageOptions: {
                    parserOptions: { project: false, programs: [program] },
                },
            },
        ],
    });

    return eslint.lintText(source, { filePath });
}

function createBoundaryLinter() {
    return new ESLint({
        overrideConfigFile: true,
        overrideConfig: [
            ...fullConfig,
            disableTypeChecked,
            {
                languageOptions: { parserOptions: { project: false } },
                rules: {
                    "@typescript-eslint/consistent-type-exports": "off",
                    "@typescript-eslint/strict-boolean-expressions": "off",
                    "@typescript-eslint/naming-convention": "off",
                    "@typescript-eslint/no-unused-vars": "off",
                    "no-unused-vars": "off",
                },
            },
        ],
    });
}
