import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import jwt from "jsonwebtoken";
import { User } from "../src/models/user.model.js";
import { VerifyJWT } from "../src/middlewares/auth.middleware.js";

test("VerifyJWT does not turn user lookup failures into authentication failures", async () => {
    const secret = randomBytes(32).toString("hex");
    const previousSecret = process.env.ACCESS_TOKEN_SECRET;
    const originalFindById = User.findById;
    process.env.ACCESS_TOKEN_SECRET = secret;
    User.findById = () => {
        throw new Error("database unavailable");
    };

    try {
        const token = jwt.sign({ _id: "507f1f77bcf86cd799439011" }, secret);
        const error = await new Promise((resolve) => {
            VerifyJWT(
                { cookies: {}, header: () => `Bearer ${token}` },
                {},
                resolve
            );
        });

        assert.match(error.message, /database unavailable/);
        assert.notEqual(error.statusCode, 401);
    } finally {
        User.findById = originalFindById;
        if (previousSecret === undefined) {
            delete process.env.ACCESS_TOKEN_SECRET;
        } else {
            process.env.ACCESS_TOKEN_SECRET = previousSecret;
        }
    }
});
