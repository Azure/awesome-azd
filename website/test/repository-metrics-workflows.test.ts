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
    expect(
      fs.existsSync(
        path.join(
          repositoryRoot,
          ".github",
          "workflows",
          "update-repository-metrics.yml",
        ),
      ),
    ).toBe(false);

    const workflow = readWorkflow("release.yml");
    expect(workflow.permissions).toEqual({
      "id-token": "write",
      contents: "read",
      pages: "write",
      deployments: "write",
    });

    const prepareSnapshot = workflow.jobs.deploy.steps.find(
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

  test("tests, refreshes, and builds the site before deployment", () => {
    const workflow = readWorkflow("release.yml");
    expect(workflow.jobs["test-website"].uses).toBe(
      "./.github/workflows/website-test.yml",
    );

    const deploy = workflow.jobs.deploy;
    expect(deploy.needs).toEqual(["guard", "test-website"]);
    const prepareSnapshotIndex = deploy.steps.findIndex(
      (step: any) =>
        step.name ===
        "Prepare release repository metrics snapshot",
    );
    const buildIndex = deploy.steps.findIndex(
      (step: any) => step.name === "Build website",
    );
    const deployIndex = deploy.steps.findIndex(
      (step: any) => step.id === "deployment",
    );

    expect(prepareSnapshotIndex).toBeGreaterThan(-1);
    expect(prepareSnapshotIndex).toBeLessThan(buildIndex);
    expect(buildIndex).toBeLessThan(deployIndex);
  });
});
