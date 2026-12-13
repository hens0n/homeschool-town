import path from "node:path";
import { ESLint } from "eslint";
import { describe, expect, it } from "vitest";

const webRoot = path.resolve(__dirname, "../..");
const eslint = new ESLint({ cwd: webRoot });

async function lint(code: string) {
  const [result] = await eslint.lintText(code, {
    filePath: path.join(webRoot, "src/components/use-effect-ban-probe.tsx"),
  });
  return result;
}

function errorsFor(result: ESLint.LintResult, ruleId: string) {
  return result.messages.filter((m) => m.ruleId === ruleId && m.severity === 2);
}

function expectNoErrors(result: ESLint.LintResult) {
  expect(result.errorCount).toBe(0);
  expect(result.messages.filter((m) => m.severity === 2)).toEqual([]);
}

describe("useEffect ban", () => {
  it("reports importing and calling useEffect", async () => {
    const result = await lint(
      'import { useEffect } from "react";\nexport function C() { useEffect(() => {}, []); return null; }\n',
    );

    const importErrors = errorsFor(result, "no-restricted-imports");
    const syntaxErrors = errorsFor(result, "no-restricted-syntax");
    expect(importErrors.length).toBeGreaterThan(0);
    expect(syntaxErrors.length).toBeGreaterThan(0);
    for (const m of [...importErrors, ...syntaxErrors]) {
      expect(m.message).toContain("useEffect");
    }
  });

  it("reports React.useEffect", async () => {
    const result = await lint(
      'import React from "react";\nexport function C() { React.useEffect(() => {}, []); return null; }\n',
    );

    const syntaxErrors = errorsFor(result, "no-restricted-syntax");
    expect(syntaxErrors.length).toBeGreaterThan(0);
    for (const m of syntaxErrors) {
      expect(m.message).toContain("useEffect");
    }
  });

  it("allows useState", async () => {
    const result = await lint(
      'import { useState } from "react";\nexport function C() { const [n] = useState(0); return n; }\n',
    );

    expectNoErrors(result);
  });

  it("ignores useEffect mentioned only in a comment", async () => {
    const result = await lint(
      'import { useState } from "react";\n// useEffect is not used here\nexport function C() { const [n] = useState(0); return n; }\n',
    );

    expectNoErrors(result);
  });
});
