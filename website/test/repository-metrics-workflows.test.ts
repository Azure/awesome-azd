import { describe, expect, test } from "@jest/globals";
import fs from "node:fs";
import path from "node:path";

const yaml = require("js-yaml");
const repositoryRoot = path.resolve(__dirname, "..", "..");

function readWorkflow(fileName: string): any {
  const workflowPath = path.join(
    repositoryRoot,
    ".github",
    "workflows",
    fileName,
  );
  return yaml.load(fs.readFileSync(workflowPath, "utf8"));
}

describe("repository metrics workflows", () => {
  test("generates the release snapshot without repository write access", () => {
    const { build } = readWorkflow("release.yml").jobs;
    expect(build.permissions).toEqual({ contents: "read" });

    const prepareSnapshot = build.steps.find(
      (step: any) =>
        step.name ===
        "Prepare release repository metrics snapshot",
    );
    expect(prepareSnapshot.run).toContain(
      "if ! node scripts/update-repository-metrics-snapshot.js",
    );
    expect(prepareSnapshot.run).toContain("::warning::");
    expect(prepareSnapshot.run).toContain(
      "deploying with bundled star counts",
    );
  });

  test("tests, refreshes, and builds the site before uploading the Pages artifact", () => {
    const { build, "test-website": tests } = readWorkflow("release.yml").jobs;
    expect(tests.uses).toBe(
      "./.github/workflows/website-test.yml",
    );

    expect(build.needs).toEqual(["guard", "test-website"]);
    const prepareSnapshotIndex = build.steps.findIndex(
      (step: any) =>
        step.name ===
        "Prepare release repository metrics snapshot",
    );
    const buildIndex = build.steps.findIndex(
      (step: any) => step.name === "Build website",
    );
    const uploadIndex = build.steps.findIndex(
      (step: any) => step.uses?.startsWith("actions/upload-pages-artifact@"),
    );

    expect(prepareSnapshotIndex).toBeGreaterThan(-1);
    expect(prepareSnapshotIndex).toBeLessThan(buildIndex);
    expect(buildIndex).toBeLessThan(uploadIndex);
  });

  test("deploys the uploaded artifact in a separate job only after a successful build", () => {
    const { deploy } = readWorkflow("release.yml").jobs;
    expect(deploy.needs).toBe("build");
    expect(deploy.if).toBe("${{ !cancelled() && needs.build.result == 'success' }}");
    expect(deploy.permissions).toEqual({
      "id-token": "write",
      contents: "read",
      pages: "write",
      deployments: "write",
    });
    expect(deploy.environment.name).toBe("github-pages");
    expect(deploy.steps).toMatchObject([
      { id: "deployment", uses: expect.stringMatching(/^actions\/deploy-pages@/) },
    ]);
  });
});
