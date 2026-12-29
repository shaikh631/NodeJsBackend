import assert from "node:assert/strict";
import test from "node:test";
import { getAuthCookieOptions } from "../src/utils/auth-cookie-options.js";

test("auth cookies use secure cross-site flags except in explicit local development", () => {
    assert.deepEqual(getAuthCookieOptions("production"), {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
    });
    assert.deepEqual(getAuthCookieOptions(" DEVELOPMENT "), {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        path: "/",
    });
    assert.deepEqual(getAuthCookieOptions(undefined), {
        httpOnly: true,
        secure: true,
        sameSite: "none",
        path: "/",
    });
});
