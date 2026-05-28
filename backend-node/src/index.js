import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import Comment from './models/Comment.js';
import ActivityLog from './models/ActivityLog.js';
import DiscussionEmbedding from './models/DiscussionEmbedding.js';
import { getEmbedding } from './services/embedding.js';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Connect to MongoDB
const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/discussion_forum';
mongoose.connect(mongoUri)
    .then(() => console.log('Successfully connected to MongoDB.'))
    .catch((err) => console.error('MongoDB connection error:', err));

// Helper: Calculate dot product of two vectors (for cosine similarity on L2-normalized vectors)
function calculateSimilarity(vecA, vecB) {
    if (!vecA || !vecB || vecA.length !== vecB.length) return 0;
    let dotProduct = 0;
    for (let i = 0; i < vecA.length; i++) {
        dotProduct += vecA[i] * vecB[i];
    }
    return dotProduct;
}

// Helper: Construct tree recursive structure for comments
function buildCommentTree(comments) {
    const commentMap = {};
    const roots = [];

    // Map each comment object with a replies array
    comments.forEach(comment => {
        const c = comment.toObject();
        c.replies = [];
        commentMap[c._id.toString()] = c;
    });

    // Populate replies for parents, or push to root list
    comments.forEach(comment => {
        const idStr = comment._id.toString();
        const c = commentMap[idStr];
        if (c.parent_comment_id) {
            const parentIdStr = c.parent_comment_id.toString();
            const parent = commentMap[parentIdStr];
            if (parent) {
                parent.replies.push(c);
            } else {
                roots.push(c); // Fallback: parent not found in dataset
            }
        } else {
            roots.push(c);
        }
    });

    // Sort replies recursively by created_at timestamp
    const sortTree = (nodes) => {
        nodes.sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
        nodes.forEach(node => sortTree(node.replies));
    };

    sortTree(roots);
    return roots;
}

// ==========================================
// 1. COMMENTS ENDPOINTS
// ==========================================

// Get nested comments tree for a specific post
app.get('/api/nosql/comments/post/:postId', async (req, res) => {
    try {
        const postId = parseInt(req.params.postId);
        if (isNaN(postId)) {
            return res.status(400).json({ error: 'Invalid Post ID' });
        }

        const comments = await Comment.find({ post_id: postId });
        const tree = buildCommentTree(comments);
        res.json(tree);
    } catch (error) {
        console.error('Error fetching comments:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Create a new comment/reply
app.post('/api/nosql/comments', async (req, res) => {
    try {
        const { post_id, user_id, username, content, parent_comment_id } = req.body;

        if (!post_id || !user_id || !username || !content) {
            return res.status(400).json({ error: 'Missing required comment fields' });
        }

        const comment = new Comment({
            post_id: parseInt(post_id),
            user_id: parseInt(user_id),
            username,
            content,
            parent_comment_id: parent_comment_id || null
        });

        const savedComment = await comment.save();

        // Write Activity Log asynchronously
        const log = new ActivityLog({
            user_id: parseInt(user_id),
            action: 'COMMENT_POST',
            target_id: post_id.toString(),
            ip_address: req.ip,
            user_agent: req.headers['user-agent']
        });
        await log.save().catch(err => console.error('Failed to log activity:', err));

        res.status(201).json(savedComment);
    } catch (error) {
        console.error('Error saving comment:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// ==========================================
// 2. VECTOR SEARCH & EMBEDDING ENDPOINTS
// ==========================================

// Sync / Upsert vector embedding (called by Spring Boot backend)
app.post('/api/nosql/embeddings', async (req, res) => {
    try {
        const { postId, title, content } = req.body;
        if (!postId || !title || !content) {
            return res.status(400).json({ error: 'Missing postId, title, or content' });
        }

        const combinedText = `${title} ${content}`;
        console.log(`Generating embedding locally for post ${postId}...`);
        const vector = await getEmbedding(combinedText);

        const updated = await DiscussionEmbedding.findOneAndUpdate(
            { post_id: parseInt(postId) },
            {
                post_id: parseInt(postId),
                title,
                content,
                embedding: vector,
                updated_at: new Date()
            },
            { upsert: true, new: true }
        );

        res.json({ success: true, message: 'Embedding synced successfully', data: { postId: updated.post_id } });
    } catch (error) {
        console.error('Error generating or storing embedding:', error);
        res.status(500).json({ error: 'Failed to process embedding sync' });
    }
});

// Semantic query search endpoint
app.get('/api/nosql/search', async (req, res) => {
    try {
        const queryText = req.query.query;
        const userId = req.query.userId ? parseInt(req.query.userId) : null;

        if (!queryText) {
            return res.status(400).json({ error: 'Missing query parameter' });
        }

        // 1. Generate embedding for query string
        const queryVector = await getEmbedding(queryText);

        // 2. Fetch all post embeddings from MongoDB
        const allEmbeddings = await DiscussionEmbedding.find({});

        // 3. Compute cosine similarity programmatically
        const scoredPosts = allEmbeddings.map(doc => {
            const score = calculateSimilarity(queryVector, doc.embedding);
            return {
                postId: doc.post_id,
                title: doc.title,
                content: doc.content,
                similarity: score
            };
        });

        // 4. Sort descending by score
        scoredPosts.sort((a, b) => b.similarity - a.similarity);

        // 5. Filter below threshold or slice to top 10
        // standard threshold for all-MiniLM-L6-v2 is around 0.2 to 0.3 for positive association
        const topResults = scoredPosts
            .filter(item => item.similarity >= 0.2)
            .slice(0, 10);

        // Write activity log asynchronously
        const log = new ActivityLog({
            user_id: userId,
            action: 'SEARCH',
            target_id: queryText,
            ip_address: req.ip,
            user_agent: req.headers['user-agent']
        });
        await log.save().catch(err => console.error('Failed to log search activity:', err));

        res.json(topResults);
    } catch (error) {
        console.error('Error performing semantic vector search:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// ==========================================
// 3. ACTIVITY LOGS ENDPOINTS
// ==========================================

// Write a manual activity log entry
app.post('/api/nosql/logs', async (req, res) => {
    try {
        const { user_id, action, target_id } = req.body;
        if (!action) {
            return res.status(400).json({ error: 'Action is required' });
        }

        const log = new ActivityLog({
            user_id: user_id ? parseInt(user_id) : null,
            action,
            target_id: target_id ? target_id.toString() : null,
            ip_address: req.ip,
            user_agent: req.headers['user-agent']
        });

        const savedLog = await log.save();
        res.status(201).json(savedLog);
    } catch (error) {
        console.error('Error saving activity log:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Get latest 50 logs for visual monitoring
app.get('/api/nosql/logs', async (req, res) => {
    try {
        const logs = await ActivityLog.find()
            .sort({ timestamp: -1 })
            .limit(50);
        res.json(logs);
    } catch (error) {
        console.error('Error fetching logs:', error);
        res.status(500).json({ error: 'Internal Server Error' });
    }
});

// Start express server
app.listen(port, () => {
    console.log(`Node.js service running on port ${port}`);
});
