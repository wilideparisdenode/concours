/**
 * document.controller.js  (updated)
 *
 * Changes from original:
 *  - upload_doc  → calls indexDocument() after create() succeeds (non-blocking)
 *  - delete_doc  → calls deleteDocumentVectors() before cloud deletion
 *  - All other functions unchanged
 */

const document_    = require("../models/document.module");
const logger       = require("../utils/logger");
const { uploadToCloud, deleteFromCloud } = require("../utils/cloudfare.engine");
const docC_Schema  = require("../models/DocCategory.model");
const { indexDocument, deleteDocumentVectors } = require("../services/ragIndexer");

// ─────────────────────────────────────────────────────────────────────────────
async function upload_doc(req, res) {
  let uploadedCloudAsset = null;

  if (!req.file) {
    return res.status(400).json({ success: false, message: "No document has been sent" });
  }

  const localFilePath = req.file.path;

  try {
    const { category_id } = req.body;

    // 1. Upload to Cloudinary
    uploadedCloudAsset = await uploadToCloud(localFilePath, "concour_documents");

    if (!uploadedCloudAsset) {
      return res.status(500).json({ success: false, message: "Cloud upload failed" });
    }

    // 2. Save document row
    const newDocument = await document_.create({
      fileName:    req.file.originalname,
      filePath:    uploadedCloudAsset.url,
      public_id:   uploadedCloudAsset.public_id,
      category_id: category_id || null,
      d_status:    "uploaded",   // indexer will advance this to "processing" → "indexed"
    });

    // 3. Respond immediately — indexing runs in the background
    res.status(201).json({
      success: true,
      message: "Document uploaded. Indexing started in the background.",
      data: newDocument,
    });

    // 4. Index asynchronously (do NOT await — client already has its response)
    indexDocument(newDocument.id).catch((err) =>
      logger.error(`[upload_doc] Background indexing failed for doc ${newDocument.id}: ${err.message}`)
    );

  } catch (error) {
    logger.error("Document Pipeline Failure: " + error.message);

    // Roll back orphaned cloud asset if DB write failed
    if (uploadedCloudAsset?.public_id) {
      logger.info(`Rolling back orphaned asset: ${uploadedCloudAsset.public_id}`);
      await deleteFromCloud(uploadedCloudAsset.public_id).catch((err) =>
        logger.error("Failed to clean up orphaned Cloudinary asset: " + err.message)
      );
    }

    res.status(500).json({ success: false, message: error.message });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
async function delete_doc(req, res) {
  const { id } = req.params;
  try {
    const doc = await document_.findByPk(id);
    if (!doc) {
      return res.status(404).json({ success: false, message: "No such document was found" });
    }

    const p_id = doc.public_id;

    // Delete DB row first
    await document_.destroy({ where: { id } });

    // Remove vectors (non-critical — log but don't fail the request)
    await deleteDocumentVectors(id).catch((err) =>
      logger.error(`[delete_doc] Vector cleanup failed for doc ${id}: ${err.message}`)
    );

    // Remove from Cloudinary
    await deleteFromCloud(p_id);

    return res.status(200).json({ success: true, message: "Document deleted successfully" });

  } catch (error) {
    logger.error(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Unchanged handlers below
// ─────────────────────────────────────────────────────────────────────────────

async function get_single_doc(req, res) {
  const { id } = req.params;
  try {
    const file = await document_.findByPk(id);
    if (!file) return res.status(404).json({ success: false, message: "No such document was found" });
    return res.send({ success: true, file });
  } catch (error) {
    logger.error(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

async function getAll_doc(req, res) {
  try {
    const file = await document_.findAll();
    return res.send({ success: true, file });
  } catch (error) {
    logger.error(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

async function get_doc_by_category(req, res) {
  const { category } = req.query;
  try {
    const cat = await docC_Schema.findOne({ where: { id: category } });
    if (!cat) return res.status(404).json({ success: false, message: "No such category was found" });

    const file = await document_.findAll({ where: { category_id: cat.id } });
    return res.send({ success: true, file });
  } catch (error) {
    logger.error(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

async function create_doc_category(req, res) {
  const { name, level } = req.body;
  try {
    const new_category = await docC_Schema.create({ name, level });
    return res.send({ success: true, new_category });
  } catch (error) {
    logger.error(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

async function del_doc_category(req, res) {
  const { id } = req.params;
  try {
    const del = await docC_Schema.destroy({ where: { id } });
    if (!del) return res.status(404).json({ success: false, message: "Category not found" });
    return res.send({ success: true, message: "Category deleted" });
  } catch (error) {
    logger.error(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

async function get_all_doc_category(req, res) {
  try {
    const categoriesres = await docC_Schema.findAll();
    return res.status(200).send({ success: true, categoriesres });
  } catch (error) {
    logger.error(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  upload_doc,
  delete_doc,
  get_single_doc,
  getAll_doc,
  get_doc_by_category,
  create_doc_category,
  del_doc_category,
  get_all_doc_category,
};
