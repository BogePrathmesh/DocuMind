import mongoose from 'mongoose';

const ChunkSchema = new mongoose.Schema(
	{
		workspaceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Workspace', required: true },
		fileId: { type: mongoose.Schema.Types.ObjectId, ref: 'File', required: true },
		text: { type: String, required: true },
		paragraphIndex: { type: Number, required: true },
		embedding: { type: [Number], index: '2dsphere', required: true }
	},
	{ timestamps: true }
);

export default mongoose.model('Chunk', ChunkSchema);














