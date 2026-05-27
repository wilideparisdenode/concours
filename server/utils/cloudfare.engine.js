const cloudinary = require('cloudinary').v2;
const fs = require('fs');
const logger = require('./logger');
const {config}=require("dotenv");
config()
// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

async function uploadToCloud(filePath, folder = 'documents') {
  try {
    const result = await cloudinary.uploader.upload(filePath, {
      folder: folder,
      resource_type: "auto"
    });

    // Delete local file after upload
    fs.unlinkSync(filePath);

    return {
      url: result.secure_url,
      public_id: result.public_id
    };
  } catch (error) {
    logger.error('Cloud upload error:', error);
    throw error;
  }
}

async function deleteFromCloud(publicId) {
  try {
    await cloudinary.uploader.destroy(publicId,{ resource_type: 'raw' });
  } catch (error) {
   logger.error('Cloud delete error:', error);
    throw error;
  }
}

module.exports = {
  uploadToCloud,
  deleteFromCloud
}; 