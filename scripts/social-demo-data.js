import { createHash } from "node:crypto";

const DAY_MS = 24 * 60 * 60 * 1000;
const SOCIAL_DEMO_NAMESPACE = "megablog-social-demo-v1";

const originalPersonas = [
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

const originalAvatars = [
    ["women", 44], ["men", 32], ["women", 68], ["men", 75], ["women", 12], ["men", 11],
    ["women", 27], ["men", 19], ["women", 37], ["men", 55], ["women", 89], ["men", 86],
    ["women", 57], ["men", 21], ["women", 18], ["men", 14], ["women", 91], ["men", 46],
];

const firstNames = [
    "Ada", "Aiden", "Aisha", "Amir", "Anika", "Aria", "Asher", "Ava", "Caleb", "Dalia",
    "Daniel", "Eli", "Elif", "Ella", "Emilia", "Farah", "Felix", "Hana", "Hugo", "Imani",
    "Iris", "Jamal", "Jin", "Jonah", "Kai", "Laila", "Leila", "Liam", "Lina", "Maya",
    "Mila", "Nadia", "Nico", "Noor", "Omar", "Priya", "Ravi", "Rina", "Sam", "Sana",
    "Theo", "Yara",
];

const lastNames = [
    "Adams", "Ali", "Bennett", "Brooks", "Campbell", "Carter", "Chen", "Cohen", "Diaz",
    "Evans", "Foster", "Garcia", "Gupta", "Haddad", "Hernandez", "Ito", "Johnson", "Khan",
    "Kim", "Lee", "Martin", "Miller", "Morgan", "Nakamura", "Nair", "Okafor", "Patel",
    "Rivera", "Rossi", "Singh", "Taylor", "Turner", "Walker", "Wong", "Young", "Zhang",
];

const interests = [
    "building thoughtful software and learning in public",
    "exploring practical AI tools and sharing what works",
    "collecting travel notes from small towns and long walks",
    "making photographs in changing light",
    "finding a sustainable rhythm for training and rest",
    "designing useful things with care and curiosity",
    "trying neighborhood food and cooking for friends",
    "making study notes that are easier to revisit",
    "learning from generous teams and new challenges",
    "games, soundtracks, and creative side projects",
    "everyday routines, local places, and small discoveries",
    "building calmer habits and finishing one thing at a time",
];

const profileImages = [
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
    "photo-1482192596544-9eb780fc7f66",
    "photo-1469474968028-56623f02e42e",
    "photo-1490730141103-6cac27aaab94",
    "photo-1523275335684-37898b6baf30",
    "photo-1529139574466-a303027c1d8",
    "photo-1504674900247-0877df9cc836",
    "photo-1517248135467-4c7edcad34c4",
    "photo-1498050108023-c5249f4df085",
    "photo-1516321318423-f06f85e504b3",
    "photo-1506126613408-eca07ce68773",
    "photo-1517836357463-d25dfeac3438",
    "photo-1511512578047-dfb367046420",
    "photo-1522202176988-66273c2fd55f",
    "photo-1521737711867-e3b97375f902",
    "photo-1470225620780-dba8ba36b745",
    "photo-1490750967868-88aa4486c946",
    "photo-1519681393784-d120267933ba",
    "photo-1500534314209-a25ddb2bd429",
    "photo-1495474472287-4d71bcdd2085",
    "photo-1545239351-1141bd82e8a6",
];

const videoUrls = [
    "https://res.cloudinary.com/demo/video/upload/dog.mp4",
    "https://res.cloudinary.com/demo/video/upload/sea_turtle.mp4",
];

const categories = [
    {
        name: "Programming",
        topics: ["a clearer API error", "a keyboard-friendly menu", "a faster page load", "a small refactor", "a better test fixture", "a useful developer tool", "a cleaner component boundary", "a safer deploy"],
        captions: [
            "I took time to improve {topic}, and the next step feels easier to understand. Small changes like this make a codebase kinder to the next person.",
            "Today's build was about {topic}. I wrote down what surprised me so I can make the next iteration simpler.",
            "A practical note on {topic}: start with the smallest reliable version, measure it, then improve one thing at a time.",
            "I used to overcomplicate {topic}. A short feedback loop and a couple of focused tests made the difference.",
        ],
        tags: ["#buildinpublic", "#webdevelopment", "#coding", "#softwareengineering"],
        comments: ["Would you share how you approached the first version?", "That trade-off makes sense; keeping the interface small helps.", "I ran into something similar last week. Tests made it much easier to change.", "Saving this idea for my next side project."],
    },
    {
        name: "AI and machine learning",
        topics: ["a useful prompt evaluation", "a tiny local model", "a retrieval experiment", "a responsible AI checklist", "a better dataset note", "a multimodal prototype", "an inference speed test", "a human review step"],
        captions: [
            "I tried {topic} on a small, clearly scoped task. The most useful result was learning where a person still needs to review the output.",
            "Today's experiment with {topic} had a few surprises. A simple baseline helped separate a real improvement from a good-looking demo.",
            "A note from the lab notebook: {topic} works best when the success criteria are written down before testing.",
            "There is more to {topic} than the model call. Clear data boundaries and a way to inspect failures matter just as much.",
        ],
        tags: ["#machinelearning", "#responsibleai", "#ai", "#experiments"],
        comments: ["Did you compare it with a simple baseline?", "I like that you included a human review step.", "The evaluation plan is the part I usually forget. Thanks for sharing.", "Curious how this behaves on edge cases."],
    },
    {
        name: "Travel and adventure",
        topics: ["a quiet trail above town", "a train with a view", "a windy afternoon by the coast", "a market before opening", "a first morning in a new city", "a detour to a small lake", "a neighborhood walk", "a campsite after rain"],
        captions: [
            "{topic} was not on the plan, which is probably why it became the best part of the day. I left plenty of time to take the slower route back.",
            "A few notes from {topic}: bring water, start early, and leave room for the places you did not know to look for.",
            "I expected a quick stop at {topic} and stayed until the light changed. Some days are better without a tight schedule.",
            "The map said {topic} was a short walk. The extra loop was worth it for the view and the quiet.",
        ],
        tags: ["#slowtravel", "#weekendtrip", "#outside", "#travelnotes"],
        comments: ["What time of year did you go?", "Adding this route to my weekend list.", "The slower route is almost always the right one.", "That light looks incredible."],
    },
    {
        name: "Photography",
        topics: ["a roll of film in soft light", "a street after the rain", "a portrait in window light", "a long exposure after sunset", "a pocket camera walk", "a set of imperfect frames", "a quiet corner of the city", "a new editing workflow"],
        captions: [
            "{topic} reminded me to slow down and look at the edges of the frame. The imperfect shots usually teach me the most.",
            "I went out with one small idea: notice how {topic} changes when I move a few steps to the left.",
            "A field note on {topic}: I kept the edit gentle and let the original light do most of the work.",
            "There is no big setup behind {topic}, just a camera, a little patience, and a walk without a deadline.",
        ],
        tags: ["#photography", "#filmisnotdead", "#streetphotography", "#lightandshadow"],
        comments: ["Which lens did you bring along?", "The framing feels so calm.", "I love seeing the outtakes too.", "This makes me want to take my camera out again."],
    },
    {
        name: "Fitness and wellbeing",
        topics: ["a steady morning run", "a strength session after work", "a mobility routine that stuck", "a new cycling loop", "a proper rest day", "a small training milestone", "a walk between meetings", "a simple meal after training"],
        captions: [
            "{topic} felt better once I stopped chasing a perfect week. A steady routine is easier to keep than a dramatic reset.",
            "Today's reminder from {topic}: recovery is part of training, not a reward for finishing it.",
            "I kept {topic} simple and focused on showing up. The small repeatable sessions are adding up.",
            "A small win from {topic}. I tracked how I felt as well as the numbers, and that made the progress easier to notice.",
        ],
        tags: ["#fitnessjourney", "#wellbeing", "#keepmoving", "#recovery"],
        comments: ["Consistency beats going all out every time.", "What helped you make this a routine?", "Needed the reminder about rest days today.", "Nice milestone. Keep enjoying the process."],
    },
    {
        name: "Fashion and design",
        topics: ["a jacket that works three ways", "a repaired favorite pair", "a palette from the weekend", "a more useful desk setup", "a small-space layout change", "a handmade accessory", "a thrifted find", "a quieter everyday outfit"],
        captions: [
            "{topic} came together by keeping the pieces comfortable and useful. I am trying to buy less and get more life from what I already own.",
            "I made one change to {topic} and lived with it for a week before deciding what to adjust next.",
            "A little design note from {topic}: the details matter, but the thing still needs to work on an ordinary day.",
            "I found {topic} while looking for something simple. The best part is how easily it fits into the rest of the week.",
        ],
        tags: ["#everydaystyle", "#designnotes", "#slowfashion", "#madebyhand"],
        comments: ["The color combination works so well.", "I appreciate the repair instead of replacing it.", "Where did you find that piece?", "Practical and thoughtful. Great balance."],
    },
    {
        name: "Food and cooking",
        topics: ["a weeknight noodle bowl", "tomatoes from the market", "bread that finally rose", "a family recipe with a new twist", "a lunch for friends", "a bright citrus salad", "a pot of slow-cooked beans", "a neighborhood cafe"],
        captions: [
            "{topic} started with what was already in the kitchen. A little patience and something fresh on top made it feel special.",
            "I wrote down the steps for {topic} this time, including the parts I usually improvise. It is worth making again.",
            "A good meal does not need a complicated plan. {topic} was mostly good ingredients and enough time to enjoy them.",
            "The best detail about {topic} was sharing it. I saved the notes so I can make the same thing for friends next week.",
        ],
        tags: ["#homecooking", "#foodnotes", "#seasonalfood", "#eatlocal"],
        comments: ["Would you share the recipe?", "This is exactly what I want for dinner.", "The market tomatoes make such a difference.", "Saving this for the weekend."],
    },
    {
        name: "Education and student life",
        topics: ["a study plan for a busy week", "notes that finally make sense", "a group project check-in", "a new way to revise", "a quiet library afternoon", "a lecture worth revisiting", "a first draft before the deadline", "a small exam-week win"],
        captions: [
            "{topic} went better after I broke the work into short sessions. I left a little space for questions I still need to look up.",
            "A student-life note from {topic}: doing a rough first pass is less intimidating than waiting to feel completely ready.",
            "I tried a different routine for {topic}. Writing a short summary from memory helped me see what I actually understood.",
            "A small win from {topic}. It is easier to keep going when the next step is clear and manageable.",
        ],
        tags: ["#studentlife", "#studywithme", "#learning", "#campusnotes"],
        comments: ["The short sessions are a great idea.", "Good luck with the rest of the semester!", "I use a similar revision method. It really helps.", "Small wins count, especially this week."],
    },
    {
        name: "Career and professional growth",
        topics: ["a helpful code review", "a portfolio update", "a lesson from a team handoff", "a thoughtful interview question", "a meeting-free focus block", "a new mentoring habit", "a project retrospective", "a skill practiced in public"],
        captions: [
            "{topic} reminded me that good work is usually a team effort. I am trying to share context earlier and ask clearer questions.",
            "A career note from {topic}: write down what changed and what you learned while the details are still fresh.",
            "I made time for {topic} this week. It is a small habit, but it is making the next conversation more useful.",
            "The most valuable part of {topic} was hearing another perspective. I left with one concrete thing to try.",
        ],
        tags: ["#careergrowth", "#workingtogether", "#professionaldevelopment", "#lessonslearned"],
        comments: ["Clear context makes such a difference.", "I am going to try this in my next retrospective.", "Thanks for sharing the practical takeaway.", "What would you recommend for someone starting out?"],
    },
    {
        name: "Gaming and entertainment",
        topics: ["a co-op night with friends", "a thoughtful game soundtrack", "a tiny indie game", "a difficult level finally cleared", "a favorite scene revisited", "a weekend tournament", "a new controller setup", "a story-driven game"],
        captions: [
            "{topic} was a good reminder that the best part is often sharing the experience. We took our time and let the side quests happen.",
            "I spent the evening with {topic}. The details in the sound and pacing kept me thinking about it afterward.",
            "A quick note on {topic}: it is the kind of thing that is more fun when nobody is rushing to finish first.",
            "I went back to {topic} after a long break and noticed details I had completely missed the first time.",
        ],
        tags: ["#indiegames", "#gaming", "#gamers", "#soundtrack"],
        comments: ["Which game is this?", "The soundtrack is so good.", "Co-op nights are the best kind of plan.", "Adding this to my wishlist."],
    },
    {
        name: "Daily lifestyle",
        topics: ["a screen-free first hour", "a small balcony garden", "a walk to the local shop", "a desk reset before Monday", "a book finished on the train", "a slow Sunday breakfast", "a neighborhood volunteer shift", "a useful little home fix"],
        captions: [
            "{topic} was an ordinary part of the week, but it made the day feel a little more intentional.",
            "I kept {topic} uncomplicated and left enough time to enjoy it. That turned out to be the whole point.",
            "A small everyday discovery from {topic}. I want to remember how nice it felt to have nowhere else to be.",
            "I made one small change around {topic}. It is not dramatic, but the routine feels easier now.",
        ],
        tags: ["#everydaylife", "#smalljoys", "#slowmorning", "#community"],
        comments: ["These are the moments worth keeping.", "A screen-free start makes a big difference.", "I like the reminder to keep it simple.", "That sounds like a lovely way to spend a Sunday."],
    },
    {
        name: "Motivation and productivity",
        topics: ["a realistic weekly reset", "one task finished before noon", "a calmer inbox routine", "a notebook beside the bed", "a better break between tasks", "a month of small steps", "a project finally wrapped up", "a plan with room to change"],
        captions: [
            "{topic} worked because I made the next step small enough to start. Progress felt more useful than a perfect checklist.",
            "I am trying a gentler approach to {topic}: choose one priority, protect a little focus time, and leave the rest flexible.",
            "A productivity note from {topic}: a real break often helps more than another tab or another reminder.",
            "I wrote down what helped with {topic} so I can repeat the useful parts and let go of the rest.",
        ],
        tags: ["#smallsteps", "#intentionalwork", "#productivity", "#motivation"],
        comments: ["This is a much healthier way to think about progress.", "I needed this today. Thank you.", "One priority at a time has helped me too.", "The room to change the plan matters."],
    },
];

function stableObjectId(key) {
    return createHash("sha256")
        .update(`${SOCIAL_DEMO_NAMESPACE}:${key}`)
        .digest("hex")
        .slice(0, 24);
}

function makePersonas() {
    const personas = originalPersonas.map(([handle, fullName, bio], index) => ({
        username: `demo_${handle}`,
        fullName: `${fullName} (Demo)`,
        bio: `DEMO ACCOUNT - ${bio}.`,
        interest: bio,
        avatar: `https://randomuser.me/api/portraits/${originalAvatars[index][0]}/${originalAvatars[index][1]}.jpg`,
    }));
    const usedNames = new Set(personas.map(({ fullName }) => fullName.toLowerCase()));

    for (const firstName of firstNames) {
        for (const lastName of lastNames) {
            const fullName = `${firstName} ${lastName} (Demo)`;
            if (usedNames.has(fullName.toLowerCase())) continue;
            const index = personas.length;
            personas.push({
                username: `demo_${firstName.toLowerCase()}_${lastName.toLowerCase()}_${String(index + 1).padStart(3, "0")}`,
                fullName,
                bio: `DEMO ACCOUNT - ${interests[index % interests.length]}.`,
                interest: interests[index % interests.length],
            });
            usedNames.add(fullName.toLowerCase());
            if (personas.length === 200) return personas;
        }
    }

    throw new Error("Unable to generate 200 unique demo personas.");
}

export function createDemoUsers(passwordHash, now = new Date(), existingUserIds = new Map()) {
    const personas = makePersonas();
    const usedAvatars = new Set(personas.slice(0, originalPersonas.length).map(({ avatar }) => avatar));
    const availableAvatars = [];
    for (const group of ["women", "men"]) {
        for (let index = 0; index < 100; index += 1) {
            const avatar = `https://randomuser.me/api/portraits/${group}/${index}.jpg`;
            if (!usedAvatars.has(avatar)) availableAvatars.push(avatar);
        }
    }

    for (const persona of personas.slice(originalPersonas.length)) {
        persona.avatar = availableAvatars.shift();
    }
    if (personas.some((persona) => !persona.avatar)) {
        throw new Error("Unable to assign a unique demo profile image to each account.");
    }

    return personas.map((persona, index) => {
        const createdAt = new Date(now.getTime() - (15 + ((index * 47) % 166)) * DAY_MS - ((index * 7919) % DAY_MS));
        return {
            _id: existingUserIds.get(persona.username) ?? stableObjectId(`user:${persona.username}`),
            username: persona.username,
            password: passwordHash,
            email: `${persona.username}@megablog.invalid`,
            fullName: persona.fullName,
            bio: persona.bio,
            isDemo: true,
            avatar: persona.avatar,
            coverImage: `https://images.unsplash.com/${profileImages[index % profileImages.length]}?auto=format&fit=crop&w=1400&q=85`,
            createdAt,
            updatedAt: createdAt,
        };
    });
}

function randomFor(key) {
    let state = Number.parseInt(createHash("sha256").update(key).digest("hex").slice(0, 8), 16) >>> 0;
    return () => {
        state = (1664525 * state + 1013904223) >>> 0;
        return state / 0x100000000;
    };
}

function sampleWithoutReplacement(values, count, random) {
    const pool = [...values];
    const selected = [];
    const limit = Math.min(count, pool.length);
    for (let index = 0; index < limit; index += 1) {
        const swapIndex = index + Math.floor(random() * (pool.length - index));
        [pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]];
        selected.push(pool[index]);
    }
    return selected;
}

function randomDateAfter(startDate, endDate, random) {
    const start = startDate.getTime();
    const availableTime = Math.max(0, endDate.getTime() - start);
    return new Date(start + Math.floor(random() * availableTime));
}

function escapeHtml(value) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

export function buildDemoPostSpecs(users, now = new Date()) {
    if (users.length !== 200) throw new Error(`Expected 200 demo users, received ${users.length}.`);
    const demoUserIds = new Set(users.map((user) => user._id.toString()));
    if (demoUserIds.size !== users.length) throw new Error("Demo user IDs must be unique.");

    const postSpecs = [];
    users.forEach((user, userIndex) => {
        const postCount = 4 + (userIndex % 5);
        for (let postIndex = 0; postIndex < postCount; postIndex += 1) {
            const globalPostIndex = postSpecs.length;
            const category = categories[globalPostIndex % categories.length];
            const random = randomFor(`post:${user.username}:${postIndex}`);
            const topic = category.topics[(userIndex * 13 + postIndex * 5) % category.topics.length];
            const caption = category.captions[(userIndex * 7 + postIndex * 3) % category.captions.length]
                .replaceAll("{topic}", escapeHtml(topic))
                .replaceAll("{interest}", escapeHtml(user.bio.replace("DEMO ACCOUNT - ", "").replace(/\.$/, "")));
            const hashtag = category.tags[(userIndex + postIndex) % category.tags.length];
            const title = `${topic[0].toUpperCase()}${topic.slice(1)} | ${category.name}`;
            const slug = `social-demo-${user.username}-${String(postIndex + 1).padStart(3, "0")}`;
            const engagementBand = (globalPostIndex * 7 + userIndex * 3) % 10;
            const ageDays = Math.min(
                180,
                Math.round(7 + postIndex * (165 / Math.max(1, postCount - 1)) + ((userIndex * 7 + postIndex * 3) % 9))
            );
            const createdAt = new Date(now.getTime() - ageDays * DAY_MS - Math.floor(random() * DAY_MS));
            const isVideo = globalPostIndex % 19 === 0;
            const photoId = profileImages[(globalPostIndex * 7 + userIndex) % profileImages.length];
            const featuredImage = isVideo
                ? ""
                : `https://images.unsplash.com/${photoId}?auto=format&fit=crop&w=1400&q=85`;

            postSpecs.push({
                document: {
                    _id: stableObjectId(`post:${slug}`),
                    title,
                    slug,
                    content: `<p>${caption}</p><p>${hashtag} #${category.name.toLowerCase().replaceAll(" ", "")}</p>`,
                    views: engagementBand < 6
                        ? 10 + Math.floor(random() * 91)
                        : engagementBand < 9
                            ? 100 + Math.floor(random() * 901)
                            : 1000 + Math.floor(random() * 9001),
                    featuredImage,
                    videoUrl: isVideo ? videoUrls[Math.floor(random() * videoUrls.length)] : "",
                    status: "active",
                    owner: user._id,
                    createdAt,
                    updatedAt: createdAt,
                },
                category,
                userIndex,
                postIndex,
                globalPostIndex,
            });
        }
    });
    if (postSpecs.length !== 1200) throw new Error(`Expected 1,200 demo posts, generated ${postSpecs.length}.`);
    return postSpecs;
}

export function buildSocialDemoPlan({ users, ownerId, now = new Date(), postSpecs = buildDemoPostSpecs(users, now) }) {
    const demoUserIds = new Set(users.map((user) => user._id.toString()));
    if (demoUserIds.has(ownerId.toString())) throw new Error("The existing owner cannot be a demo account.");

    const followPairs = new Map();
    const addFollow = (subscriber, channel) => {
        const subscriberId = subscriber.toString();
        const channelId = channel.toString();
        if (subscriberId === channelId) return;
        followPairs.set(`${subscriberId}:${channelId}`, { subscriber, channel });
    };

    users.forEach((user, index) => {
        const possibleTargets = users.filter((candidate) => candidate._id.toString() !== user._id.toString());
        const random = randomFor(`follow:${user.username}`);
        const targetCount = 2 + Math.floor(random() * 7);
        addFollow(user._id, users[(index + 1) % users.length]._id);
        for (const target of sampleWithoutReplacement(possibleTargets, targetCount, random)) {
            addFollow(user._id, target._id);
        }
        if (index % 5 === 0) {
            addFollow(users[(index + 1) % users.length]._id, user._id);
        }
        if (index % 10 === 0) addFollow(user._id, ownerId);
    });
    users.forEach((user, index) => {
        if (index % 13 === 0) addFollow(ownerId, user._id);
    });

    const follows = [...followPairs.values()].map((pair, index) => {
        const createdAt = new Date(now.getTime() - (5 + ((index * 29) % 176)) * DAY_MS);
        return {
            _id: stableObjectId(`follow:${pair.subscriber}:${pair.channel}`),
            ...pair,
            createdAt,
            updatedAt: createdAt,
        };
    });

    const actors = [...users.map((user) => user._id), ownerId];
    const likes = [];
    const comments = [];
    for (const spec of postSpecs) {
        const post = spec.document;
        const random = randomFor(`engagement:${post.slug}`);
        const engagementBand = (spec.globalPostIndex * 7 + spec.userIndex * 3) % 10;
        let likeCount;
        if (engagementBand < 6) {
            likeCount = (spec.globalPostIndex + spec.userIndex) % 12 === 0
                ? 0
                : 1 + Math.floor(random() * 20);
        } else if (engagementBand < 9) {
            likeCount = 20 + Math.floor(random() * 81);
        } else {
            likeCount = 100 + Math.floor(random() * 100);
        }

        const eligibleActors = actors.filter((actorId) => actorId.toString() !== post.owner.toString());
        for (const likedby of sampleWithoutReplacement(eligibleActors, likeCount, random)) {
            const createdAt = randomDateAfter(post.createdAt, now, random);
            likes.push({
                _id: stableObjectId(`like:${post._id}:${likedby}`),
                post: post._id,
                likedby,
                createdAt,
                updatedAt: createdAt,
            });
        }

        if (spec.globalPostIndex % 7 !== 0) {
            const count = 2 + Math.floor(random() * 4);
            const eligibleCommenters = actors.filter((actorId) => actorId.toString() !== post.owner.toString());
            for (let commentIndex = 0; commentIndex < count; commentIndex += 1) {
                const owner = eligibleCommenters[Math.floor(random() * eligibleCommenters.length)];
                const createdAt = randomDateAfter(post.createdAt, now, random);
                const comment = spec.category.comments[
                    (spec.userIndex + spec.postIndex + commentIndex) % spec.category.comments.length
                ];
                comments.push({
                    _id: stableObjectId(`comment:${post.slug}:social-demo:${commentIndex + 1}`),
                    content: comment,
                    post: post._id,
                    owner,
                    seedKey: `${post.slug}:social-demo-comment:${commentIndex + 1}`,
                    createdAt,
                    updatedAt: createdAt,
                });
            }
        }
    }

    const ownerByPost = new Map(postSpecs.map((spec) => [spec.document._id.toString(), spec.document.owner.toString()]));
    if (likes.some((like) => ownerByPost.get(like.post.toString()) === like.likedby.toString())) {
        throw new Error("A post must not like itself.");
    }
    if (new Set(likes.map((like) => `${like.post}:${like.likedby}`)).size !== likes.length) {
        throw new Error("Generated likes contain duplicate user/post pairs.");
    }
    if (new Set(follows.map((follow) => `${follow.subscriber}:${follow.channel}`)).size !== follows.length) {
        throw new Error("Generated follows contain duplicate user pairs.");
    }
    if (new Set(comments.map((comment) => comment.seedKey)).size !== comments.length) {
        throw new Error("Generated comments contain duplicate seed keys.");
    }

    return { postSpecs, follows, likes, comments };
}

export const DEMO_USER_COUNT = 200;
