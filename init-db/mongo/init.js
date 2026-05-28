// MongoDB Initialization Script
// PS-22: Discussion Forum

db = db.getSiblingDB('discussion_forum');

// Clear existing collections if they exist to start fresh
db.comments.drop();
db.discussion_embeddings.drop();
db.activity_logs.drop();

// Create Indexes for high performance query pathing
db.comments.createIndex({ post_id: 1 });
db.comments.createIndex({ parent_comment_id: 1 });
db.discussion_embeddings.createIndex({ post_id: 1 }, { unique: true });
db.activity_logs.createIndex({ timestamp: -1 });
db.activity_logs.createIndex({ user_id: 1 });

// Helper to get dates relative to now
const now = new Date();
const hoursAgo = (h) => new Date(now.getTime() - h * 60 * 60 * 1000);

// Seed Comments for Post 1 (Introduction to Normalization - Post ID: 1)
// Let's create root comments and keep their IDs to create replies
const comment1 = {
    _id: ObjectId(),
    post_id: 1,
    user_id: 1,
    username: "admin",
    content: "Excellent writeup! In modern systems, do you think we normalize as strictly, or do we denormalize for performance?",
    parent_comment_id: null,
    created_at: hoursAgo(10)
};
db.comments.insertOne(comment1);

const reply1_1 = {
    _id: ObjectId(),
    post_id: 1,
    user_id: 2,
    username: "db_expert",
    content: "Generally, we normalize first to maintain a single source of truth, and then selectively denormalize only where read performance bottlenecks occur. Premature denormalization leads to data inconsistencies.",
    parent_comment_id: comment1._id,
    created_at: hoursAgo(9)
};
db.comments.insertOne(reply1_1);

const comment2 = {
    _id: ObjectId(),
    post_id: 1,
    user_id: 4,
    username: "frontend_ninja",
    content: "This helps me understand database structures a lot better. Relational constraints really enforce consistency.",
    parent_comment_id: null,
    created_at: hoursAgo(8)
};
db.comments.insertOne(comment2);

// Seed Comments for Post 5 (React & CSS Variables - Post ID: 5)
const comment3 = {
    _id: ObjectId(),
    post_id: 5,
    user_id: 3,
    username: "cloud_guru",
    content: "Agreed on avoiding Tailwind when doing bespoke custom layouts. CSS variables are extremely powerful when combined with CSS Grid.",
    parent_comment_id: null,
    created_at: hoursAgo(5)
};
db.comments.insertOne(comment3);

const reply3_1 = {
    _id: ObjectId(),
    post_id: 5,
    user_id: 4,
    username: "frontend_ninja",
    content: "Exactly! And dynamic variables can be updated using `document.documentElement.style.setProperty()` which makes theme switching a breeze.",
    parent_comment_id: comment3._id,
    created_at: hoursAgo(4)
};
db.comments.insertOne(reply3_1);

// Seed Comments for Post 6 (Why Vector Search... - Post ID: 6)
const comment4 = {
    _id: ObjectId(),
    post_id: 6,
    user_id: 2,
    username: "db_expert",
    content: "Vector search is amazing, but is it possible to combine it with traditional filters (like filtering by category first)?",
    parent_comment_id: null,
    created_at: hoursAgo(3)
};
db.comments.insertOne(comment4);

const reply4_1 = {
    _id: ObjectId(),
    post_id: 6,
    user_id: 1,
    username: "admin",
    content: "Yes! That is called Hybrid Search. In MongoDB, we can perform a `$vectorSearch` and apply standard filters in the same aggregation pipeline.",
    parent_comment_id: comment4._id,
    created_at: hoursAgo(2)
};
db.comments.insertOne(reply4_1);

// Seed some initial activity logs
db.activity_logs.insertMany([
    {
        user_id: 2,
        action: "VIEW_POST",
        target_id: "1",
        ip_address: "127.0.0.1",
        user_agent: "Mozilla/5.0",
        timestamp: hoursAgo(10)
    },
    {
        user_id: 1,
        action: "CREATE_POST",
        target_id: "6",
        ip_address: "127.0.0.1",
        user_agent: "Mozilla/5.0",
        timestamp: hoursAgo(11)
    },
    {
        user_id: 4,
        action: "COMMENT_POST",
        target_id: "5",
        ip_address: "127.0.0.1",
        user_agent: "Mozilla/5.0",
        timestamp: hoursAgo(4)
    }
]);
