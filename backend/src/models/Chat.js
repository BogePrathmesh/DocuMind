import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema(
	{
		role: { type: String, enum: ['user', 'assistant', 'system'], required: true },
		content: { type: String, required: true },
		citations: [
			{
				fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File' },
				paragraphIndex: { type: Number },
				textSnippet: { type: String }
			}
		]
	},
	{ _id: false }
);

const ChatSchema = new mongoose.Schema(
	{
		workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
		userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		title: { type: String },
		messages: [MessageSchema]
	},
	{ timestamps: true }
);

export default mongoose.model('Chat', ChatSchema);














