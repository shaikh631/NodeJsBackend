import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import { DB_Name } from "../src/constants.js";
import { Comment } from "../src/models/comment.module.js";
import { Like } from "../src/models/like.module.js";
import { Post } from "../src/models/post.model.js";
import { Subscription } from "../src/models/subscription.model.js";
import { User } from "../src/models/user.model.js";

const demoDirectory = "demo-import";
const csvSpecs = [
    {
        fileName: "users.csv",
        model: User,
        expectedCount: 18,
        objectIdFields: ["_id"],
        dateFields: ["createdAt", "updatedAt"],
        booleanFields: ["isDemo"],
    },
    {
        fileName: "posts.csv",
        model: Post,
        expectedCount: 72,
        objectIdFields: ["_id", "owner"],
        dateFields: ["createdAt", "updatedAt"],
        numberFields: ["views"],
    },
    {
        fileName: "follows.csv",
        model: Subscription,
        expectedCount: 41,
        objectIdFields: ["_id", "channel", "subscriber"],
        dateFields: ["createdAt", "updatedAt"],
    },
    {
        fileName: "likes.csv",
        model: Like,
        expectedCount: 666,
        objectIdFields: ["_id", "post", "likedby"],
        dateFields: ["createdAt", "updatedAt"],
    },
    {
        fileName: "comments.csv",
        model: Comment,
        expectedCount: 216,
        objectIdFields: ["_id", "post", "owner"],
        dateFields: ["createdAt", "updatedAt"],
    },
];

function parseCsvRecord(line) {
    const values = [];
    let value = "";
    let insideQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
        const character = line[index];
        if (character === '"') {
            if (insideQuotes && line[index + 1] === '"') {
                value += '"';
                index += 1;
            } else {
                insideQuotes = !insideQuotes;
            }
        } else if (character === "," && !insideQuotes) {
            values.push(value);
            value = "";
        } else {
            value += character;
        }
    }

    if (insideQuotes) throw new Error("Malformed CSV: unmatched quote.");
    values.push(value);
    return values;
}

async function readCsv(spec) {
    const text = await readFile(`${demoDirectory}/${spec.fileName}`, "utf8");
    const lines = text.trimEnd().split(/\r?\n/);
    const columns = parseCsvRecord(lines.shift() ?? "").map((header) => header.split(".", 1)[0]);
    if (columns.length === 0 || lines.length !== spec.expectedCount) {
        throw new Error(`${spec.fileName} has an unexpected header or row count.`);
    }

    return lines.map((line) => {
        const values = parseCsvRecord(line);
        if (values.length !== columns.length) {
            throw new Error(`${spec.fileName} contains a row with an unexpected number of columns.`);
        }
        const document = Object.fromEntries(columns.map((column, index) => [column, values[index]]));

        for (const field of spec.objectIdFields ?? []) {
            if (!mongoose.Types.ObjectId.isValid(document[field])) {
                throw new Error(`${spec.fileName} contains an invalid ${field} ObjectId.`);
            }
            document[field] = new mongoose.Types.ObjectId(document[field]);
        }
        for (const field of spec.dateFields ?? []) {
            document[field] = new Date(document[field]);
            if (Number.isNaN(document[field].getTime())) {
                throw new Error(`${spec.fileName} contains an invalid ${field} date.`);
            }
        }
        for (const field of spec.numberFields ?? []) {
            document[field] = Number(document[field]);
            if (!Number.isSafeInteger(document[field])) {
                throw new Error(`${spec.fileName} contains an invalid ${field} number.`);
            }
        }
        for (const field of spec.booleanFields ?? []) {
            if (!["true", "false"].includes(document[field])) {
                throw new Error(`${spec.fileName} contains an invalid ${field} boolean.`);
            }
            document[field] = document[field] === "true";
        }
        return document;
    });
}

function ensureUniqueIds(spec, documents) {
    const ids = documents.map((document) => document._id.toString());
    if (new Set(ids).size !== ids.length) {
        throw new Error(`${spec.fileName} contains duplicate document IDs.`);
    }
}

function validateRelationships({ users, posts, follows, likes, comments }) {
    const demoUserIds = new Set(users.map((user) => user._id.toString()));
    const postIds = new Set(posts.map((post) => post._id.toString()));
    const externalUserIds = new Set();
    const addExternal = (id) => {
        if (!demoUserIds.has(id.toString())) externalUserIds.add(id.toString());
    };

    for (const post of posts) {
        if (!demoUserIds.has(post.owner.toString()) || post.status !== "active") {
            throw new Error("CSV posts must belong to active demo accounts.");
        }
    }
    for (const follow of follows) {
        addExternal(follow.channel);
        addExternal(follow.subscriber);
    }
    for (const like of likes) {
        if (!postIds.has(like.post.toString())) throw new Error("CSV like references a missing post.");
        addExternal(like.likedby);
    }
    for (const comment of comments) {
        if (!postIds.has(comment.post.toString())) throw new Error("CSV comment references a missing post.");
        addExternal(comment.owner);
    }

    if (externalUserIds.size !== 1) {
        throw new Error("CSV relationships must reference exactly one existing owner account.");
    }
    return new mongoose.Types.ObjectId([...externalUserIds][0]);
}

async function validateExistingUsers(users) {
    const ids = users.map((user) => user._id);
    const usernames = users.map((user) => user.username);
    const emails = users.map((user) => user.email);
    const existing = await User.find({
        $or: [{ _id: { $in: ids } }, { username: { $in: usernames } }, { email: { $in: emails } }],
    }).select("_id username email isDemo").lean();
    const expectedById = new Map(users.map((user) => [user._id.toString(), user]));

    for (const user of existing) {
        const expected = expectedById.get(user._id.toString());
        if (
            !expected ||
            user.username !== expected.username ||
            user.email !== expected.email ||
            !user.isDemo
        ) {
            throw new Error(`Existing user conflicts with demo CSV account ${user.username}; no documents were imported.`);
        }
    }
}

async function validateExistingPosts(posts) {
    const ids = posts.map((post) => post._id);
    const slugs = posts.map((post) => post.slug);
    const existing = await Post.find({
        $or: [{ _id: { $in: ids } }, { slug: { $in: slugs } }],
    }).select("_id slug owner").lean();
    const expectedById = new Map(posts.map((post) => [post._id.toString(), post]));

    for (const post of existing) {
        const expected = expectedById.get(post._id.toString());
        if (
            !expected ||
            post.slug !== expected.slug ||
            post.owner.toString() !== expected.owner.toString()
        ) {
            throw new Error(`Existing post conflicts with demo CSV slug ${post.slug}; no documents were imported.`);
        }
    }
}

async function validateExistingRelations(spec, documents, naturalFields) {
    const naturalFilters = documents.map((document) =>
        Object.fromEntries(naturalFields.map((field) => [field, document[field]]))
    );
    const existing = await spec.model.find({
        $or: [{ _id: { $in: documents.map((document) => document._id) } }, ...naturalFilters],
    }).select("_id " + naturalFields.join(" ")).lean();
    const expectedById = new Map(
        documents.map((document) => [document._id.toString(), document])
    );

    for (const document of existing) {
        const expected = expectedById.get(document._id.toString());
        if (
            !expected ||
            naturalFields.some((field) => document[field].toString() !== expected[field].toString())
        ) {
            throw new Error(
                `Existing ${spec.model.modelName} record conflicts with demo CSV data; no documents were imported.`
            );
        }
    }
}

async function upsertDocuments(spec, documents) {
    const operations = documents.map((document) => ({
        updateOne: {
            filter: { _id: document._id },
            update: { $setOnInsert: document },
            upsert: true,
        },
    }));
    const result = await spec.model.bulkWrite(operations, { ordered: true, timestamps: false });
    return result.upsertedCount;
}

async function main() {
    const mongoUri = process.env.MONGODB_URI;
    const dryRun = process.argv.includes("--dry-run");
    if (!mongoUri) throw new Error("Set MONGODB_URI in the private environment.");
    if (!dryRun && process.env.CONFIRM_DEMO_CSV_IMPORT !== "yes") {
        throw new Error("Set CONFIRM_DEMO_CSV_IMPORT=yes to confirm importing demo CSV records.");
    }
    if (
        process.env.NODE_ENV?.trim().toLowerCase() === "production" &&
        process.env.ALLOW_DEMO_CSV_IMPORT_IN_PRODUCTION !== "true"
    ) {
        throw new Error("Demo CSV import is blocked in production unless explicitly reviewed and enabled.");
    }

    const documents = {};
    for (const spec of csvSpecs) {
        documents[spec.fileName] = await readCsv(spec);
        ensureUniqueIds(spec, documents[spec.fileName]);
    }

    const [users, posts, follows, likes, comments] = csvSpecs.map(
        (spec) => documents[spec.fileName]
    );
    if (users.some((user) => !user.username.startsWith("demo_") || user.isDemo !== true)) {
        throw new Error("The users CSV must contain only explicitly marked demo accounts.");
    }
    const ownerId = validateRelationships({ users, posts, follows, likes, comments });

    const baseUri = mongoUri.replace(/\/+$/, "");
    for (const spec of csvSpecs) {
        spec.model.schema.set("autoIndex", false);
        spec.model.schema.set("autoCreate", false);
    }
    await mongoose.connect(`${baseUri}/${DB_Name}`);
    try {
        const owner = await User.findById(ownerId).select("_id username isDemo").lean();
        if (!owner || owner.isDemo || owner.username.startsWith("demo_")) {
            throw new Error("The owner referenced by the CSVs is missing or is itself a demo account.");
        }

        await validateExistingUsers(users);
        await validateExistingPosts(posts);
        await validateExistingRelations(csvSpecs[2], follows, ["channel", "subscriber"]);
        await validateExistingRelations(csvSpecs[3], likes, ["post", "likedby"]);
        await validateExistingRelations(csvSpecs[4], comments, ["seedKey", "post", "owner"]);

        for (const user of users) await new User(user).validate();
        for (const post of posts) await new Post(post).validate();
        for (const follow of follows) await new Subscription(follow).validate();
        for (const comment of comments) await new Comment(comment).validate();

        if (dryRun) {
            console.log("CSV dry run passed; no database documents were written.");
            for (const spec of csvSpecs) {
                console.log(`- ${spec.fileName}: ${documents[spec.fileName].length} validated`);
            }
            return;
        }

        const imported = {};
        for (const spec of csvSpecs) {
            imported[spec.fileName] = await upsertDocuments(spec, documents[spec.fileName]);
        }
        console.log("CSV import completed. Existing demo records were left unchanged:");
        for (const spec of csvSpecs) {
            console.log(`- ${spec.fileName}: ${imported[spec.fileName]} new of ${spec.expectedCount}`);
        }
        console.log("No plaintext passwords were read or printed.");
    } finally {
        await mongoose.disconnect();
    }
}

main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
