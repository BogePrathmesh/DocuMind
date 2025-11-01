import mongoose from 'mongoose';

const FileSchema = new mongoose.Schema(
	{
		workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
		userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
		originalName: { type: String, required: true },
		mimeType: { type: String, required: true },
		sizeBytes: { type: Number, required: true },
		storagePath: { type: String, required: true },
		extractedText: { type: String },
		language: { type: String }
	},
	{ timestamps: true }
);

export default mongoose.model('File', FileSchema);














