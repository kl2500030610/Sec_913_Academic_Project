import mongoose from 'mongoose';

const activityLogSchema = new mongoose.Schema({
    user_id: {
        type: Number,
        default: null, // Null indicates guest actions
        index: true
    },
    action: {
        type: String,
        required: true,
        enum: ['CREATE_POST', 'LIKE_POST', 'SEARCH', 'VIEW_POST', 'COMMENT_POST', 'LOGIN', 'REGISTER', 'DELETE_USER', 'UPDATE_USER']
    },
    target_id: {
        type: String,
        default: null // The ID of post, comment, category, or query text
    },
    ip_address: {
        type: String,
        default: '127.0.0.1'
    },
    user_agent: {
        type: String,
        default: 'Unknown'
    },
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    }
});

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
export default ActivityLog;
