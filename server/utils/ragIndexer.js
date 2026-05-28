/**
 * ragIndexer.js
 *
 * Runs after a document is uploaded to Cloudinary.
 * Downloads the PDF → extracts text → chunks → embeds → stores in pgvector.
 *
 * DEPENDENCIES (add to package.json):
 *   npm install pdf-parse @langchain/openai @langchain/community langchain pg pgvector
 *   (or swap OpenAI embeddings for another provider — the rest stays the same)
 */

const axios      = require("axios");
const pdfParse   = require("pdf-parse");
const { OpenAIEmbeddings } = require("@langchain/openai");          // or Cohere, HuggingFace, etc.
const { PGVectorStore }    = require("@langchain/community/vectorstores/pgvector");
const { RecursiveCharacterTextSplitter } = require("langchain/text_splitter");
const { Pool }   = require("pg");
const document_  = require("../models/document.module");
const logger     = require("../utils/logger");

// ─── Postgres pool (reuse your existing db config if you prefer) ───────────
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

// ─── Embeddings model ──────────────────────────────────────────────────────
// Swap to a different provider by replacing this one line.
const embeddings = new OpenAIEmbeddings({
  modelName: "text-embedding-3-small",   // 1536-dim, cheap, fast
  openAIApiKey: process.env.OPENAI_API_KEY,
});

// ─── Vector store config ───────────────────────────────────────────────────
// Requires a table created by:
//   CREATE EXTENSION IF NOT EXISTS vector;
//   CREATE TABLE document_embeddings (
//     id         BIGSERIAL PRIMARY KEY,
//     document_id INTEGER REFERENCES documents(id) ON DELETE CASCADE,
//     content    TEXT,
//     metadata   JSONB,
//     embedding  vector(1536)   -- match your embedding dimension
//   );
const vectorStoreConfig = {
  pool,
  tableName: "document_embeddings",
  columns: {
    idColumnName:        "id",
    vectorColumnName:    "embedding",
    contentColumnName:   "content",
    metadataColumnName:  "metadata",
  },
};

// ─────────────────────────────────────────────────────────────────────────────
// getVectorStore()
// Returns a PGVectorStore instance ready for similarity search.
// Call this from brainEngine.js instead of passing vectorStore manually.
// ─────────────────────────────────────────────────────────────────────────────
async function getVectorStore() {
  return PGVectorStore.initialize(embeddings, vectorStoreConfig);
}

// ─────────────────────────────────────────────────────────────────────────────
// indexDocument(documentId)
//
// Downloads the Cloudinary PDF, extracts text, splits into chunks,
// embeds them, and writes to pgvector — all linked to the document row.
//
// Call this at the end of upload_doc() after document.create() succeeds.
// ─────────────────────────────────────────────────────────────────────────────
async function indexDocument(documentId) {
  logger.info(`[RAG] Starting index for document ${documentId}`);

  // 1. Load document row so we have the Cloudinary URL
  const doc = await document_.findByPk(documentId);
  if (!doc) throw new Error(`Document ${documentId} not found`);

  // Mark as processing
  await doc.update({ d_status: "processing" });

  try {
    // 2. Download PDF bytes from Cloudinary
    const response = await axios.get(doc.filePath, { responseType: "arraybuffer" });
    const pdfBuffer = Buffer.from(response.data);

    // 3. Extract raw text
    const parsed = await pdfParse(pdfBuffer);
    const rawText = parsed.text;

    if (!rawText || rawText.trim().length === 0) {
      logger.warn(`[RAG] Document ${documentId} produced no extractable text (scanned PDF?)`);
      await doc.update({ d_status: "failed" });
      return;
    }

    // 4. Split into overlapping chunks
    //    chunk_size=800 chars ≈ ~200 tokens — good balance for retrieval
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 800,
      chunkOverlap: 100,
    });
    const chunks = await splitter.createDocuments(
      [rawText],
      // Metadata attached to every chunk — lets the agent cite the source
      [{ document_id: documentId, fileName: doc.fileName, category_id: doc.category_id }]
    );

    logger.info(`[RAG] Document ${documentId} split into ${chunks.length} chunks`);

    // 5. Embed + store in pgvector
    const store = await getVectorStore();
    await store.addDocuments(chunks);

    // 6. Mark as indexed
    await doc.update({ d_status: "indexed" });
    logger.info(`[RAG] Document ${documentId} indexed successfully`);

  } catch (error) {
    logger.error(`[RAG] Indexing failed for document ${documentId}: ${error.message}`);
    await doc.update({ d_status: "failed" });
    throw error;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// deleteDocumentVectors(documentId)
//
// Removes all embedding rows for a document when it is deleted.
// Call this from delete_doc() before or after deleteFromCloud().
// ─────────────────────────────────────────────────────────────────────────────
async function deleteDocumentVectors(documentId) {
  try {
    await pool.query(
      "DELETE FROM document_embeddings WHERE metadata->>'document_id' = $1",
      [String(documentId)]
    );
    logger.info(`[RAG] Vectors deleted for document ${documentId}`);
  } catch (error) {
    logger.error(`[RAG] Failed to delete vectors for document ${documentId}: ${error.message}`);
    throw error;
  }
}

module.exports = { indexDocument, deleteDocumentVectors, getVectorStore };
