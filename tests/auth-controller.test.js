import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import jwt from "jsonwebtoken";
import { loginUser, logout, refreshAccessToken } from "../src/controllers/user.controller.js";
import { User } from "../src/models/user.model.js";

const userId = "507f1f77bcf86cd799439011";

function createResponse(onComplete) {
    return {
        cookies: new Map(),
        clearedCookies: new Map(),
        statusCode: null,
        body: null,
        status(statusCode) {
            this.statusCode = statusCode;
            return this;
        },
        cookie(name, value, options) {
            this.cookies.set(name, { value, options });
            return this;
        },
        clearCookie(name, options) {
            this.clearedCookies.set(name, options);
            return this;
        },
        json(body) {
            this.body = body;
            onComplete();
            return this;
        },
    };
}

async function invoke(handler, request) {
    let error;
    let complete;
    const completed = new Promise((resolve) => {
        complete = resolve;
    });
    const response = createResponse(complete);
    handler(request, response, (nextError) => {
        error = nextError;
        complete();
    });
    await completed;
    return { response, error };
}

function withTokenEnvironment(callback) {
    const keys = [
        "ACCESS_TOKEN_SECRET",
        "ACCESS_TOKEN_EXPIRY",
        "REFRESH_TOKEN_SECRET",
        "REFRESH_TOKEN_EXPIRY",
    ];
    const previousValues = new Map(keys.map((key) => [key, process.env[key]]));
    process.env.ACCESS_TOKEN_SECRET = randomBytes(32).toString("hex");
    process.env.ACCESS_TOKEN_EXPIRY = "1d";
    process.env.REFRESH_TOKEN_SECRET = randomBytes(32).toString("hex");
    process.env.REFRESH_TOKEN_EXPIRY = "10d";

    return Promise.resolve()
        .then(callback)
        .finally(() => {
            for (const [key, value] of previousValues) {
                if (value === undefined) {
                    delete process.env[key];
                } else {
                    process.env[key] = value;
                }
            }
        });
}

function createTokenUser(refreshToken = undefined) {
    return {
        _id: userId,
        email: "user@example.test",
        username: "test-user",
        refreshToken,
        isPasswordCorrect: async (password) => password === "correct-password",
        generateAccessToken() {
            return jwt.sign({ _id: this._id }, process.env.ACCESS_TOKEN_SECRET, {
                expiresIn: process.env.ACCESS_TOKEN_EXPIRY,
            });
        },
        generateRefreshToken() {
            return jwt.sign({ _id: this._id, jti: randomBytes(12).toString("hex") }, process.env.REFRESH_TOKEN_SECRET, {
                expiresIn: process.env.REFRESH_TOKEN_EXPIRY,
            });
        },
        save: async () => {},
    };
}

test("login issues usable tokens and cookies with root path", async () => {
    await withTokenEnvironment(async () => {
        const originalFindOne = User.findOne;
        const originalFindById = User.findById;
        const user = createTokenUser();
        let findByIdCalls = 0;
        User.findOne = async () => user;
        User.findById = () => {
            findByIdCalls += 1;
            if (findByIdCalls === 1) {
                return Promise.resolve(user);
            }
            return {
                select: async () => ({
                    _id: userId,
                    username: user.username,
                    email: user.email,
                }),
            };
        };

        try {
            const { response, error } = await invoke(loginUser, {
                body: { email: user.email, password: "correct-password" },
            });

            assert.equal(error, undefined);
            assert.equal(response.statusCode, 200);
            assert.equal(response.body.success, true);
            assert.equal(jwt.verify(response.body.data.AccessToken, process.env.ACCESS_TOKEN_SECRET)._id, userId);
            assert.equal(jwt.verify(response.body.data.RefreshToken, process.env.REFRESH_TOKEN_SECRET)._id, userId);
            assert.equal(response.cookies.get("accesstoken").value, response.body.data.AccessToken);
            assert.equal(response.cookies.get("refreshtoken").options.path, "/");
            assert.equal(response.cookies.get("refreshtoken").options.httpOnly, true);
        } finally {
            User.findOne = originalFindOne;
            User.findById = originalFindById;
        }
    });
});

test("refresh rotates a valid refresh token and rejects expired or revoked tokens", async () => {
    await withTokenEnvironment(async () => {
        const originalFindById = User.findById;
        const originalFindOneAndUpdate = User.findOneAndUpdate;
        const refreshSecret = process.env.REFRESH_TOKEN_SECRET;
        const incomingToken = jwt.sign({ _id: userId }, refreshSecret, { expiresIn: "10d" });
        const user = createTokenUser(incomingToken);
        User.findById = async () => user;
        User.findOneAndUpdate = async (filter, update) => {
            assert.deepEqual(filter, { _id: userId, refreshToken: incomingToken });
            user.refreshToken = update.$set.refreshToken;
            return user;
        };

        try {
            const { response, error } = await invoke(refreshAccessToken, {
                cookies: { refreshtoken: incomingToken },
                body: {},
            });

            assert.equal(error, undefined);
            assert.equal(response.statusCode, 200);
            assert.equal(response.body.success, true);
            assert.equal(jwt.verify(response.body.data.AccessToken, process.env.ACCESS_TOKEN_SECRET)._id, userId);
            assert.equal(response.cookies.get("refreshtoken").value, response.body.data.RefreshToken);
            assert.equal(response.cookies.get("refreshtoken").options.path, "/");
            assert.notEqual(response.body.data.RefreshToken, incomingToken);

            const expiredToken = jwt.sign({ _id: userId }, refreshSecret, { expiresIn: -1 });
            const expiredResult = await invoke(refreshAccessToken, {
                cookies: { refreshtoken: expiredToken },
                body: {},
            });
            assert.equal(expiredResult.error?.statusCode, 401);
            assert.equal(expiredResult.error?.message, "Invalid refresh token");

            const revokedResult = await invoke(refreshAccessToken, {
                cookies: { refreshtoken: incomingToken },
                body: {},
            });
            assert.equal(revokedResult.error?.statusCode, 401);
            assert.equal(revokedResult.error?.message, "Refresh Token is Expired or Used");
        } finally {
            User.findById = originalFindById;
            User.findOneAndUpdate = originalFindOneAndUpdate;
        }
    });
});

test("refresh-token generation creates a unique, expiring token each time", async () => {
    await withTokenEnvironment(async () => {
        const generateRefreshToken = User.prototype.generateRefreshToken;
        const firstToken = generateRefreshToken.call({ _id: userId });
        const secondToken = generateRefreshToken.call({ _id: userId });
        const firstPayload = jwt.verify(firstToken, process.env.REFRESH_TOKEN_SECRET);
        const secondPayload = jwt.verify(secondToken, process.env.REFRESH_TOKEN_SECRET);

        assert.notEqual(firstToken, secondToken);
        assert.notEqual(firstPayload.jti, secondPayload.jti);
        assert.ok(firstPayload.exp > firstPayload.iat);
    });
});

test("refresh rejects a token when another request rotates it first", async () => {
    await withTokenEnvironment(async () => {
        const originalFindById = User.findById;
        const originalFindOneAndUpdate = User.findOneAndUpdate;
        const incomingToken = jwt.sign(
            { _id: userId },
            process.env.REFRESH_TOKEN_SECRET,
            { expiresIn: "10d" }
        );
        User.findById = async () => createTokenUser(incomingToken);
        User.findOneAndUpdate = async () => null;

        try {
            const { error } = await invoke(refreshAccessToken, {
                cookies: { refreshtoken: incomingToken },
                body: {},
            });

            assert.equal(error?.statusCode, 401);
            assert.equal(error?.message, "Refresh Token is Expired or Used");
        } finally {
            User.findById = originalFindById;
            User.findOneAndUpdate = originalFindOneAndUpdate;
        }
    });
});

test("logout revokes the stored refresh token and clears cookies at the same path", async () => {
    const originalFindByIdAndUpdate = User.findByIdAndUpdate;
    let updateArguments;
    User.findByIdAndUpdate = async (...args) => {
        updateArguments = args;
    };

    try {
        const { response, error } = await invoke(logout, {
            user: { _id: userId },
        });

        assert.equal(error, undefined);
        assert.equal(response.statusCode, 200);
        assert.deepEqual(updateArguments[1], { $unset: { refreshToken: 1 } });
        assert.equal(response.clearedCookies.get("accesstoken").path, "/");
        assert.equal(response.clearedCookies.get("refreshtoken").path, "/");
    } finally {
        User.findByIdAndUpdate = originalFindByIdAndUpdate;
    }
});
