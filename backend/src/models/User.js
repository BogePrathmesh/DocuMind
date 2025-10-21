import mongoose from 'mongoose';

const WorkspaceMembershipSchema = new mongoose.Schema(
	{
		workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
		role: { type: String, enum: ['admin', 'member'], default: 'member' }
	},
	{ _id: false }
);

const UserSchema = new mongoose.Schema(
	{
		email: { type: String, required: true, unique: true, index: true },
		passwordHash: { type: String, required: true },
		name: { type: String, required: true },
		role: { type: String, enum: ['admin', 'user'], default: 'user' },
		memberships: [WorkspaceMembershipSchema]
	},
	{ timestamps: true }
);

export default mongoose.model('User', UserSchema);

