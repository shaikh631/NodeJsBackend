export function getAuthCookieOptions(nodeEnv = process.env.NODE_ENV) {
    const isLocalDevelopment = nodeEnv?.trim().toLowerCase() === "development";

    return {
        httpOnly: true,
        secure: !isLocalDevelopment,
        sameSite: isLocalDevelopment ? "lax" : "none",
        path: "/",
    };
}
