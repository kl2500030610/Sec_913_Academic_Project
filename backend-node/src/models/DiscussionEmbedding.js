import mongoose from 'mongoose';

const discussionEmbeddingSchema = new mongoose.Schema({
    post_id: {
        type: Number,
        required: true,
        unique: true,
        index: true
    },
    title: {
        type: String,
        required: true
    },
    content: {
        type: String,
        required: true
    },
    embedding: {
        type: [Number], // Float vector array (e.g. 384 dimensions)
        required: true
    },
    updated_at: {
        type: Date,
        default: Date.now
    }
});

const DiscussionEmbedding = mongoose.model('DiscussionEmbedding', discussionEmbeddingSchema);
export default DiscussionEmbedding;
