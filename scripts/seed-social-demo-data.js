import { chmod, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { DB_Name } from "../src/constants.js";
import { Comment } from "../src/models/comment.module.js";
import { Like } from "../src/models/like.module.js";
import { Post } from "../src/models/post.model.js";
import { Subscription } from "../src/models/subscription.model.js";
import { User } from "../src/models/user.model.js";
import {
    buildDemoPostSpecs,
    buildSocialDemoPlan,
    createDemoUsers,
    DEMO_USER_COUNT,
} from "./social-demo-data.js";

const BATCH_SIZE = 500;
const DEMO_POST_COUNT = 1200;
const isDryRun = process.argv.includes("--dry-run");
const unknownArguments = process.argv.slice(2).filter((argument) => argument !== "--dry-run");
if (unknownArguments.length > 0) {
    throw new Error(`Unsupported argument: ${unknownArguments[0]}`);
}

function assertSeedEnvironment() {
    if (!process.env.MONGODB_URI || !process.env.SEED_OWNER_USERNAME || !process.env.DEMO_USER_PASSWORD) {
        throw new Error("Set MONGODB_URI, SEED_OWNER_USERNAME, and DEMO_USER_PASSWORD in the private environment.");
    }
    if (process.env.DEMO_USER_PASSWORD.length < 12) {
        throw new Error("DEMO_USER_PASSWORD must be at least 12 characters.");
    }
    if (
        !isDryRun &&
        process.env.CONFIRM_SOCIAL_DEMO_SEED !== "yes"
    ) {
        throw new Error("Set CONFIRM_SOCIAL_DEMO_SEED=yes to confirm writing social demo records.");
    }
    if (
        process.env.NODE_ENV?.trim().toLowerCase() === "production" &&
        process.env.ALLOW_SOCIAL_DEMO_SEED_IN_PRODUCTION !== "true"
    ) {
        throw new Error("Social demo seeding is blocked in production unless explicitly reviewed and enabled.");
    }
}

async function findOwner() {
    const username = process.env.SEED_OWNER_USERNAME.trim().toLowerCase();
    const owner = await User.findOne({ username }).select("_id username isDemo").lean();
    if (!owner || owner.isDemo || owner.username.startsWith("demo_")) {
        throw new Error("SEED_OWNER_USERNAME must identify an existing non-demo account in the target database.");
    }
    return owner;
}

async function bindExistingUsers(users) {
    const expectedByUsername = new Map(users.map((user) => [user.username, user]));
    const expectedByEmail = new Map(users.map((user) => [user.email, user]));
    const existing = await User.find({
        $or: [
            { _id: { $in: users.map((user) => user._id) } },
            { username: { $in: users.map((user) => user.username) } },
            { email: { $in: users.map((user) => user.email) } },
        ],
    }).select("_id username email isDemo").lean();
    const existingUserIds = new Map();

    for (const user of existing) {
        const expected = expectedByUsername.get(user.username);
        const expectedByMatchingEmail = expectedByEmail.get(user.email);
        if (
            !expected ||
            expectedByMatchingEmail?.username !== expected.username ||
            user.email !== expected.email ||
            user.isDemo !== true
        ) {
            throw new Error(`A user record conflicts with demo account ${user.username}; no seed data was written.`);
        }
        existingUserIds.set(expected.username, user._id.toString());
    }

    return users.map((user) => ({
        ...user,
        _id: existingUserIds.get(user.username) ?? user._id,
    }));
}

async function bindExistingPosts(postSpecs) {
    const documents = postSpecs.map((spec) => spec.document);
    const expectedBySlug = new Map(documents.map((post) => [post.slug, post]));
    const expectedById = new Map(documents.map((post) => [post._id.toString(), post]));
    const existing = await Post.find({
        $or: [
            { _id: { $in: documents.map((post) => post._id) } },
            { slug: { $in: documents.map((post) => post.slug) } },
        ],
    }).select("_id slug owner").lean();

    for (const post of existing) {
        const expected = expectedBySlug.get(post.slug);
        if (
            !expected ||
            expected.owner.toString() !== post.owner.toString() ||
            (expectedById.has(post._id.toString()) && expectedById.get(post._id.toString()).slug !== post.slug)
        ) {
            throw new Error(`A post record conflicts with demo slug ${post.slug}; no seed data was written.`);
        }
        expected._id = post._id.toString();
    }

    return postSpecs;
}

async function validateDocuments(Model, documents) {
    for (const document of documents) {
        await new Model(document).validate();
    }
}

function buildUpsertOperations(documents, keyFields) {
    return documents.map((document) => ({
        updateOne: {
            filter: Object.fromEntries(keyFields.map((field) => [field, document[field]])),
            update: { $setOnInsert: document },
            upsert: true,
        },
    }));
}

async function upsertDocuments(Model, documents, keyFields) {
    const operations = buildUpsertOperations(documents, keyFields);
    let insertedCount = 0;

    for (let index = 0; index < operations.length; index += BATCH_SIZE) {
        const result = await Model.bulkWrite(operations.slice(index, index + BATCH_SIZE), {
            ordered: true,
            timestamps: false,
        });
        insertedCount += result.upsertedCount;
    }

    return insertedCount;
}

async function writeLocalCredentials(users, password) {
    const credentialsPath = fileURLToPath(new URL("../DEMO_CREDENTIALS.md", import.meta.url));
    const accounts = users
        .map((user) => `| ${user.username} | ${user.email} |`)
        .join("\n");
    const content = [
        "# Local MegaBlog demo accounts",
        "",
        "This file contains a local testing password. It is ignored by Git; never publish or share it.",
        "",
        `Shared password: \`${password}\``,
        "",
        "Sign in through the app with any username or email below and the shared password.",
        "",
        "| Username | Email |",
        "| --- | --- |",
        accounts,
        "",
    ].join("\n");

    await writeFile(credentialsPath, content, { encoding: "utf8", mode: 0o600 });
    await chmod(credentialsPath, 0o600);
}

function reportPlan({ users, postSpecs, follows, likes, comments }) {
    console.log(`${isDryRun ? "Dry run" : "Social demo seed"} for database "${DB_Name}":`);
    console.log(`- users: ${users.length}`);
    console.log(`- posts: ${postSpecs.length}`);
    console.log(`- follows: ${follows.length}`);
    console.log(`- likes: ${likes.length}`);
    console.log(`- comments: ${comments.length}`);
}

async function main() {
    assertSeedEnvironment();
    const now = new Date();
    const passwordHash = await bcrypt.hash(process.env.DEMO_USER_PASSWORD, 10);
    const generatedUsers = createDemoUsers(passwordHash, now);
    if (generatedUsers.length !== DEMO_USER_COUNT) {
        throw new Error(`Expected ${DEMO_USER_COUNT} demo users; generated ${generatedUsers.length}.`);
    }

    const baseUri = process.env.MONGODB_URI.replace(/\/+$/, "");
    await mongoose.connect(`${baseUri}/${DB_Name}`);
    try {
        const owner = await findOwner();
        const users = await bindExistingUsers(generatedUsers);
        const postSpecs = await bindExistingPosts(buildDemoPostSpecs(users, now));
        const plan = buildSocialDemoPlan({ users, ownerId: owner._id.toString(), now, postSpecs });
        const posts = plan.postSpecs.map((spec) => spec.document);
        const collections = [
            [User, users],
            [Post, posts],
            [Subscription, plan.follows],
            [Like, plan.likes],
            [Comment, plan.comments],
        ];

        for (const [Model, documents] of collections) {
            await validateDocuments(Model, documents);
        }

        reportPlan({ users, postSpecs: plan.postSpecs, ...plan });
        if (isDryRun) {
            console.log("Dry run passed; no database documents were written.");
            return;
        }

        const inserted = {};
        inserted.users = await upsertDocuments(User, users, ["username"]);
        inserted.posts = await upsertDocuments(Post, posts, ["slug"]);
        inserted.follows = await upsertDocuments(Subscription, plan.follows, ["subscriber", "channel"]);
        inserted.likes = await upsertDocuments(Like, plan.likes, ["post", "likedby"]);
        inserted.comments = await upsertDocuments(Comment, plan.comments, ["seedKey"]);

        console.log("Inserted new records; existing records were preserved:");
        for (const [collection, count] of Object.entries(inserted)) {
            console.log(`- ${collection}: ${count} new`);
        }
        if (process.env.NODE_ENV?.trim().toLowerCase() === "production") {
            console.log("Local plaintext credentials file was not written for this production seed.");
        } else {
            await writeLocalCredentials(users, process.env.DEMO_USER_PASSWORD);
            console.log("Local credentials written to ignored Backend-node.js/DEMO_CREDENTIALS.md.");
        }
    } finally {
        await mongoose.disconnect();
    }
}

main().catch((error) => {
    const configuredUri = process.env.MONGODB_URI;
    const message = error instanceof Error ? error.message : "Social demo seeding failed.";
    console.error(configuredUri ? message.replaceAll(configuredUri, "[configured MongoDB URI]") : message);
    process.exitCode = 1;
});
