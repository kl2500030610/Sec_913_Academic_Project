import mongoose from 'mongoose';

const commentSchema = new mongoose.Schema({
    post_id: {
        type: Number,
        required: true,
        index: true
    },
    user_id: {
        type: Number,
        required: true
    },
    username: {
        type: String,
        required: true
    },
    content: {
        type: String,
        required: true,
        trim: true
    },
    parent_comment_id: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Comment',
        default: null,
        index: true
    },
    created_at: {
        type: Date,
        default: Date.now
    }
});

const Comment = mongoose.model('Comment', commentSchema);
export default Comment;
