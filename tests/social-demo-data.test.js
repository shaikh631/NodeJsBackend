import assert from "node:assert/strict";
import test from "node:test";
import { Comment } from "../src/models/comment.module.js";
import { Like } from "../src/models/like.module.js";
import { Post } from "../src/models/post.model.js";
import { Subscription } from "../src/models/subscription.model.js";
import { User } from "../src/models/user.model.js";
import {
    buildDemoPostSpecs,
    buildSocialDemoPlan,
    createDemoUsers,
} from "../scripts/social-demo-data.js";

test("social demo plan is stable, relational, and large enough for genuine engagement", async () => {
    const now = new Date("2026-12-22T00:00:00.000Z");
    const passwordHash = "$2b$10$test-hash-used-only-by-this-unit-test";
    const ownerId = "ffffffffffffffffffffffff";
    const users = createDemoUsers(passwordHash, now);
    const postSpecs = buildDemoPostSpecs(users, now);
    const plan = buildSocialDemoPlan({ users, ownerId, now, postSpecs });

    assert.equal(users.length, 200);
    assert.equal(new Set(users.map((user) => user.username)).size, 200);
    assert.equal(new Set(users.map((user) => user.avatar)).size, 200);
    assert.ok(users.every((user) => user.isDemo && user.password === passwordHash));

    assert.equal(postSpecs.length, 1200);
    assert.equal(new Set(postSpecs.map(({ document }) => document.slug)).size, 1200);
    assert.equal(new Set(postSpecs.map(({ document }) => document.owner.toString())).size, 200);
    assert.ok(postSpecs.every(({ document }) =>
        document.status === "active" && (document.featuredImage || document.videoUrl)
    ));
    for (const { document, globalPostIndex, userIndex } of postSpecs) {
        const engagementBand = (globalPostIndex * 7 + userIndex * 3) % 10;
        if (engagementBand < 6) assert.ok(document.views >= 10 && document.views <= 100);
        else if (engagementBand < 9) assert.ok(document.views >= 100 && document.views <= 1000);
        else assert.ok(document.views >= 1000 && document.views <= 10000);
    }

    const postIds = new Set(postSpecs.map(({ document }) => document._id.toString()));
    const userIds = new Set(users.map((user) => user._id.toString()));
    const ownerFollowsDemo = plan.follows.some((follow) =>
        follow.subscriber.toString() === ownerId && userIds.has(follow.channel.toString())
    );
    const demoFollowsOwner = plan.follows.some((follow) =>
        userIds.has(follow.subscriber.toString()) && follow.channel.toString() === ownerId
    );
    assert.ok(ownerFollowsDemo);
    assert.ok(demoFollowsOwner);
    assert.ok(plan.likes.length > 10_000);
    assert.ok(plan.comments.length > 3_000);
    assert.ok(plan.likes.every((like) =>
        postIds.has(like.post.toString()) &&
        (userIds.has(like.likedby.toString()) || like.likedby.toString() === ownerId)
    ));
    assert.ok(plan.comments.every((comment) =>
        postIds.has(comment.post.toString()) &&
        (userIds.has(comment.owner.toString()) || comment.owner.toString() === ownerId)
    ));

    const likesPerPost = new Map();
    for (const like of plan.likes) {
        likesPerPost.set(like.post.toString(), (likesPerPost.get(like.post.toString()) ?? 0) + 1);
    }
    assert.ok([...likesPerPost.values()].some((count) => count >= 100));
    assert.ok(postSpecs.some(({ document }) => !likesPerPost.has(document._id.toString())));

    const repeatedUsers = createDemoUsers(passwordHash, now);
    const repeatedPosts = buildDemoPostSpecs(repeatedUsers, now);
    assert.deepEqual(repeatedUsers.map((user) => user._id), users.map((user) => user._id));
    assert.deepEqual(
        repeatedPosts.map(({ document }) => [document._id, document.slug]),
        postSpecs.map(({ document }) => [document._id, document.slug])
    );

    const sampleLike = plan.likes[0];
    const sampleComment = plan.comments[0];
    await new User(users[0]).validate();
    await new Post(postSpecs[0].document).validate();
    await new Subscription(plan.follows[0]).validate();
    await new Like(sampleLike).validate();
    await new Comment(sampleComment).validate();
});
