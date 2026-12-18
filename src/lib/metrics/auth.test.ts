import { expect, test } from "vitest";
import { checkMetricsAuth } from "./auth";

const basic = (userPass: string) => `Basic ${Buffer.from(userPass, "utf8").toString("base64")}`;

test("no password configured -> disabled", async () => {
  expect(await checkMetricsAuth(basic("u:x"), undefined)).toBe("disabled");
  expect(await checkMetricsAuth(basic("u:"), "")).toBe("disabled");
});

test("missing or wrong credentials -> unauthorized", async () => {
  expect(await checkMetricsAuth(null, "s3cret")).toBe("unauthorized");
  expect(await checkMetricsAuth(basic("anyone:wrong"), "s3cret")).toBe("unauthorized");
  expect(await checkMetricsAuth(basic("anyone:s3cret!"), "s3cret")).toBe("unauthorized");
  expect(await checkMetricsAuth(basic("s3cret"), "s3cret")).toBe("unauthorized"); // no colon
});

test("right password with any username -> ok", async () => {
  expect(await checkMetricsAuth(basic("anyone:s3cret"), "s3cret")).toBe("ok");
  expect(await checkMetricsAuth(basic(":s3cret"), "s3cret")).toBe("ok");
  expect(await checkMetricsAuth(basic("u:a:b"), "a:b")).toBe("ok"); // split on the first colon only
  expect(await checkMetricsAuth(basic("u:비밀"), "비밀")).toBe("ok"); // UTF-8
});

test("malformed headers -> unauthorized", async () => {
  expect(await checkMetricsAuth("Bearer abc", "s3cret")).toBe("unauthorized");
  expect(await checkMetricsAuth("Basic !!!not-base64", "s3cret")).toBe("unauthorized");
  expect(await checkMetricsAuth("Basic", "s3cret")).toBe("unauthorized");
});
