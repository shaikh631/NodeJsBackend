import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import { DB_Name } from "../src/constants.js";
import { User } from "../src/models/user.model.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const profileImages = [
    ["women", 44], ["men", 32], ["women", 68], ["men", 75], ["women", 12], ["men", 11],
    ["women", 27], ["men", 19], ["women", 37], ["men", 55], ["women", 89], ["men", 86],
    ["women", 57], ["men", 21], ["women", 18], ["men", 14], ["women", 91], ["men", 46],
];
const personas = [
    ["maya_chen", "Maya Chen", "slow travel, film photography, and finding quiet trails"],
    ["ethan_brooks", "Ethan Brooks", "weekend hikes, coffee experiments, and city walks"],
    ["sofia_alvarez", "Sofia Alvarez", "coastal mornings, local food, and little adventures"],
    ["noah_williams", "Noah Williams", "architecture, running routes, and the view from above"],
    ["amara_okafor", "Amara Okafor", "gardens, good books, and stories from the road"],
    ["leo_martin", "Leo Martin", "street photography, live music, and everyday details"],
    ["priya_nair", "Priya Nair", "mountain air, home cooking, and mindful weekends"],
    ["mateo_silva", "Mateo Silva", "surf breaks, handmade things, and open-water swims"],
    ["aisha_rahman", "Aisha Rahman", "urban nature, sketchbooks, and independent cafes"],
    ["oliver_chen", "Oliver Chen", "long rides, trail maps, and learning as I go"],
    ["zara_hussein", "Zara Hussein", "colorful markets, family recipes, and faraway places"],
    ["kai_nakamura", "Kai Nakamura", "quiet design, small cameras, and good playlists"],
    ["nia_johnson", "Nia Johnson", "community gardens, running, and making time to create"],
    ["luca_moretti", "Luca Moretti", "old streets, fresh pasta, and slow afternoons"],
    ["elena_petrova", "Elena Petrova", "wild places, winter light, and thoughtful travel"],
    ["theo_laurent", "Theo Laurent", "cycling, bakeries, and the occasional film camera"],
    ["camille_dubois", "Camille Dubois", "books by the water, botanical walks, and art"],
    ["arjun_mehta", "Arjun Mehta", "night skies, long walks, and trying something new"],
];
const photoIds = [
    "photo-1500530855697-b586d89ba3ee",
    "photo-1518837695005-2083093ee35b",
    "photo-1470770841072-f978cf4d019e",
    "photo-1470252649378-9c29740c9fa8",
    "photo-1519681393784-d120267933ba",
    "photo-1500534623283-312aade485b7",
    "photo-1501785888041-af3ef285b470",
    "photo-1464822759023-fed622ff2c3b",
    "photo-1472214103451-9374bd1c798e",
    "photo-1441974231531-c6227db76b6e",
    "photo-1511497584788-876760111969",
    "photo-1439853949127-fa647821eba0",
];
const stories = [
    ["A little more sky", "We took the long path up and arrived just as the clouds opened. No plan, no rush, just a good view.", "#weekendwalk #outside #slowtravel"],
    ["The coast before breakfast", "An empty shoreline, cool air, and the first coffee waiting back in town. I would happily repeat this morning.", "#coastallife #morninglight #littlemoments"],
    ["A table worth sharing", "Found a tiny neighborhood kitchen that makes everything from scratch. The best meals still come with a story.", "#localfood #community #travelnotes"],
    ["City lines and late light", "A familiar street looked completely different in the last ten minutes of sun. Taking the camera out is always worth it.", "#streetphotography #citywalk #goldenhour"],
    ["Green things growing", "A few weeks of patience, a little rain, and the balcony is finally turning into the garden I imagined.", "#gardening #smalljoys #growlocal"],
    ["A trail with no signal", "We lost reception before we lost the trail. The quiet was the whole point, and the lake at the end was a bonus.", "#hiking #naturebreak #findyourpath"],
    ["Notes from the market", "Seasonal fruit, warm bread, and a conversation with the person who grew the tomatoes. Saturday done right.", "#farmersmarket #localstories #weekend"],
    ["One more lap", "The route was short, the legs were tired, and the view made the last climb feel easy. Keeping this one on repeat.", "#outsideeveryday #running #freshair"],
    ["Blue hour by the water", "Stayed a little longer after sunset and watched the whole color palette change. Some places ask you to slow down.", "#bluehour #waterside #traveljournal"],
    ["A small repair, a long life", "Brought an old favorite back to the workshop instead of replacing it. It feels good to keep useful things going.", "#repairculture #makeandmend #everydaylife"],
    ["The view from the train", "A window seat, a notebook, and a landscape that kept changing. This is still my favorite way to arrive somewhere.", "#slowtravel #railjourney #ontheway"],
    ["After the rain", "The park smelled like wet earth and the colors seemed brighter than usual. Took the scenic route home.", "#aftertherain #urbannature #walkmore"],
];
const videoUrls = [
    "https://res.cloudinary.com/demo/video/upload/dog.mp4",
    "https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4",
];
const conversations = [
    "This is such a good find. Where did you take this?",
    "Thanks for asking. It was a spontaneous stop, and I am glad we made the time.",
    "Adding this to my list. The light and the little details make it feel special.",
    "I went nearby last month. Going early really does make all the difference.",
];
const DAY_MS_OFFSET = DAY_MS;

function stableObjectId(key) {
    return new mongoose.Types.ObjectId(
        createHash("sha256").update(`megablog-demo:${key}`).digest("hex").slice(0, 24)
    );
}

function mediaUrl(photoId) {
    return `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1400&q=85`;
}

function daysAgo(days) {
    return new Date(Date.now() - days * DAY_MS_OFFSET);
}

function quoteCsv(value) {
    return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

function writeCsv(fileName, columns, rows) {
    const header = columns.map(([name, type]) => (
        `${name}.${type.endsWith(")") ? type : `${type}()`}`
    )).join(",");
    const lines = rows.map((row) => columns.map(([name]) => {
        const value = row[name];
        return typeof value === "number" || typeof value === "boolean"
            ? String(value)
            : quoteCsv(value);
    }).join(","));
    return writeFile(path.join("demo-import", fileName), `${header}\n${lines.join("\n")}\n`, "utf8");
}

async function makeUsers(password) {
    return Promise.all(personas.map(async ([handle, fullName, bio], index) => {
        const [group, imageNumber] = profileImages[index];
        const username = `demo_${handle}`;
        const createdAt = daysAgo(120 - index * 3);
        return {
            _id: stableObjectId(`user:${username}`).toString(),
            username,
            password: await bcrypt.hash(password, 10),
            email: `${username}@megablog.invalid`,
            fullName: `${fullName} (Demo)`,
            bio: `DEMO ACCOUNT - ${bio}.`,
            isDemo: true,
            avatar: `https://randomuser.me/api/portraits/${group}/${imageNumber}.jpg`,
            coverImage: mediaUrl(photoIds[index % photoIds.length]),
            createdAt: createdAt.toISOString(),
            updatedAt: createdAt.toISOString(),
        };
    }));
}

function makePosts(users) {
    const posts = [];
    for (let userIndex = 0; userIndex < users.length; userIndex += 1) {
        const postCount = 3 + (userIndex % 3);
        for (let postIndex = 0; postIndex < postCount; postIndex += 1) {
            const story = stories[(userIndex * 3 + postIndex) % stories.length];
            const isVideo = postIndex === postCount - 1 && userIndex % 3 === 0;
            const slug = `demo-${users[userIndex].username}-${postIndex + 1}`;
            const createdAt = daysAgo(5 + userIndex * 3 + postIndex * 7).toISOString();
            posts.push({
                _id: stableObjectId(`post:${slug}`).toString(),
                title: isVideo ? `${story[0]} (short film)` : story[0],
                slug,
                content: `<p>${story[1]}</p><p>${story[2]}</p>`,
                views: 18 + ((userIndex * 347 + postIndex * 193) % 12000),
                featuredImage: isVideo ? "" : mediaUrl(photoIds[(userIndex * 5 + postIndex + 2) % photoIds.length]),
                videoUrl: isVideo ? videoUrls[Math.floor(userIndex / 3) % videoUrls.length] : "",
                status: "active",
                owner: users[userIndex]._id,
                createdAt,
                updatedAt: createdAt,
                seedUserIndex: userIndex,
                seedPostIndex: postIndex,
            });
        }
    }
    return posts;
}

function makeFollows(users, ownerId) {
    const edges = new Map();
    const add = (subscriber, channel) => {
        if (subscriber !== channel) edges.set(`${subscriber}:${channel}`, { subscriber, channel });
    };
    users.forEach((user, index) => {
        add(user._id, users[(index + 1) % users.length]._id);
        if (index % 2 === 0) {
            add(user._id, users[(index + users.length - 1) % users.length]._id);
        }
    });
    users.slice(0, 7).forEach((user) => add(user._id, ownerId));
    users.slice(7, 14).forEach((user) => add(ownerId, user._id));

    return [...edges.values()].map(({ subscriber, channel }, index) => {
        const createdAt = daysAgo(10 + (index % 80)).toISOString();
        return {
            _id: stableObjectId(`follow:${subscriber}:${channel}`).toString(),
            channel,
            subscriber,
            createdAt,
            updatedAt: createdAt,
        };
    });
}

function makeLikes(posts, users, ownerId) {
    const actors = [...users, { _id: ownerId }];
    const likes = [];
    posts.forEach((post) => {
        const { seedUserIndex: userIndex, seedPostIndex: postIndex } = post;
        const authorId = post.owner;
        const candidates = actors.filter((user) => user._id !== authorId);
        const likeCount = 2 + ((userIndex * 11 + postIndex * 7) % Math.min(15, candidates.length));
        const firstCandidate = (userIndex * 3 + postIndex * 5) % candidates.length;
        for (let index = 0; index < likeCount; index += 1) {
            const likedby = candidates[(firstCandidate + index) % candidates.length]._id;
            const createdAt = new Date(
                new Date(post.createdAt).getTime() + (index + 1) * 60 * 60 * 1000
            ).toISOString();
            likes.push({
                _id: stableObjectId(`like:${post._id}:${likedby}`).toString(),
                post: post._id,
                likedby,
                createdAt,
                updatedAt: createdAt,
            });
        }
    });
    return likes;
}

function makeComments(posts, users, ownerId) {
    const actors = [...users, { _id: ownerId }];
    const comments = [];
    posts.forEach((post) => {
        const { seedUserIndex: userIndex, seedPostIndex: postIndex } = post;
        const count = 2 + ((userIndex + postIndex) % 3);
        for (let index = 0; index < count; index += 1) {
            const owner = index === 1
                ? post.owner
                : actors[(userIndex + postIndex + index + 1) % actors.length]._id;
            const seedKey = `${post.slug}:demo-comment:${index + 1}`;
            const createdAt = new Date(
                new Date(post.createdAt).getTime() + (index + 1) * 4 * 60 * 60 * 1000
            ).toISOString();
            comments.push({
                _id: stableObjectId(`comment:${seedKey}`).toString(),
                content: conversations[(userIndex + postIndex + index) % conversations.length],
                post: post._id,
                owner,
                seedKey,
                createdAt,
                updatedAt: createdAt,
            });
        }
    });
    return comments;
}

async function main() {
    const mongoUri = process.env.MONGODB_URI;
    const ownerUsername = process.env.SEED_OWNER_USERNAME?.trim().toLowerCase();
    const password = process.env.DEMO_USER_PASSWORD;
    if (!mongoUri || !ownerUsername || !password) {
        throw new Error("Set MONGODB_URI, SEED_OWNER_USERNAME, and DEMO_USER_PASSWORD in the private environment.");
    }
    if (password.length < 12) {
        throw new Error("DEMO_USER_PASSWORD must be at least 12 characters.");
    }

    const uri = mongoUri.replace(/\/+$/, "");
    await mongoose.connect(`${uri}/${DB_Name}`);
    try {
        const owner = await User.findOne({ username: ownerUsername }).select("_id");
        if (!owner) throw new Error("The configured owner account was not found.");

        const users = await makeUsers(password);
        const posts = makePosts(users);
        const follows = makeFollows(users, owner._id.toString());
        const likes = makeLikes(posts, users, owner._id.toString());
        const comments = makeComments(posts, users, owner._id.toString());

        if (
            users.length !== 18 ||
            posts.length !== 72 ||
            follows.length !== 41 ||
            likes.length !== 666 ||
            comments.length !== 216
        ) {
            throw new Error(
                `Generated record totals mismatch: users=${users.length}, posts=${posts.length}, ` +
                `follows=${follows.length}, likes=${likes.length}, comments=${comments.length}.`
            );
        }

        await mkdir("demo-import", { recursive: true });
        await Promise.all([
            writeCsv("users.csv", [
                ["_id", "string"], ["username", "string"], ["password", "string"],
                ["email", "string"], ["fullName", "string"], ["bio", "string"],
                ["isDemo", "boolean"], ["avatar", "string"], ["coverImage", "string"],
                ["createdAt", "date_go(2006-01-02T15:04:05.000Z)"],
                ["updatedAt", "date_go(2006-01-02T15:04:05.000Z)"],
            ], users),
            writeCsv("posts.csv", [
                ["_id", "string"], ["title", "string"], ["slug", "string"],
                ["content", "string"], ["views", "int32"], ["featuredImage", "string"],
                ["videoUrl", "string"], ["status", "string"], ["owner", "string"],
                ["createdAt", "date_go(2006-01-02T15:04:05.000Z)"],
                ["updatedAt", "date_go(2006-01-02T15:04:05.000Z)"],
            ], posts),
            writeCsv("follows.csv", [
                ["_id", "string"], ["channel", "string"], ["subscriber", "string"],
                ["createdAt", "date_go(2006-01-02T15:04:05.000Z)"],
                ["updatedAt", "date_go(2006-01-02T15:04:05.000Z)"],
            ], follows),
            writeCsv("likes.csv", [
                ["_id", "string"], ["post", "string"], ["likedby", "string"],
                ["createdAt", "date_go(2006-01-02T15:04:05.000Z)"],
                ["updatedAt", "date_go(2006-01-02T15:04:05.000Z)"],
            ], likes),
            writeCsv("comments.csv", [
                ["_id", "string"], ["content", "string"], ["post", "string"],
                ["owner", "string"], ["seedKey", "string"],
                ["createdAt", "date_go(2006-01-02T15:04:05.000Z)"],
                ["updatedAt", "date_go(2006-01-02T15:04:05.000Z)"],
            ], comments),
        ]);

        console.log("Generated typed CSV files in Backend-node.js/demo-import:");
        console.log(`- users.csv: ${users.length}`);
        console.log(`- posts.csv: ${posts.length}`);
        console.log(`- follows.csv: ${follows.length}`);
        console.log(`- likes.csv: ${likes.length}`);
        console.log(`- comments.csv: ${comments.length}`);
        console.log("Password values are bcrypt hashes; plaintext passwords are not written to the CSV files.");
    } finally {
        await mongoose.disconnect();
    }
}

main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
});
