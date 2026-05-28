import { pipeline } from '@xenova/transformers';

console.log("Starting pre-download of 'Xenova/all-MiniLM-L6-v2' model for local vector search...");
try {
    await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
    console.log("Success: Model has been downloaded and cached in the runtime directory.");
    process.exit(0);
} catch (error) {
    console.error("Failure: Could not pre-cache model files.", error);
    process.exit(1);
}
