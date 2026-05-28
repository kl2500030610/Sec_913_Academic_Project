import { pipeline } from '@xenova/transformers';

let extractor = null;

/**
 * Generates a 384-dimensional normalized vector embedding for the given text.
 * @param {string} text The input text (e.g. title + content of a post)
 * @returns {Promise<number[]>} Array of floats representing the embedding vector
 */
export async function getEmbedding(text) {
    try {
        if (!extractor) {
            // Instantiate the feature extraction pipeline
            // By default, it will load the model from the local cache path
            extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
        }
        
        // Generate the feature vector
        // pooling: 'mean' averages token embeddings
        // normalize: true L2-normalizes the vector, meaning dot-product equals cosine similarity
        const result = await extractor(text, { pooling: 'mean', normalize: true });
        
        // Convert Float32Array to standard JavaScript number array
        return Array.from(result.data);
    } catch (error) {
        console.error('Error generating embedding in ONNX pipeline:', error);
        throw error;
    }
}
