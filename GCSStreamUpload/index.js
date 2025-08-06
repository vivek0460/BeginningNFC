const { Storage } = require('@google-cloud/storage');
const fs = require('fs');
const path = require('path');

class GCSStreamUploader {
  constructor(options = {}) {
    // Initialize Google Cloud Storage client
    this.storage = new Storage({
      projectId: options.projectId,
      keyFilename: options.keyFilename, // Path to service account key file
      credentials: options.credentials, // Service account credentials object
    });
    
    this.bucketName = options.bucketName;
    this.bucket = this.storage.bucket(this.bucketName);
  }

  /**
   * Upload a file to Google Cloud Storage using streams
   * @param {string|Buffer|ReadableStream} source - File path, buffer, or readable stream
   * @param {string} destinationFileName - Name for the file in GCS
   * @param {Object} options - Upload options
   * @returns {Promise<Object>} Upload result with file metadata
   */
  async uploadStream(source, destinationFileName, options = {}) {
    return new Promise((resolve, reject) => {
      // Create a write stream to GCS
      const file = this.bucket.file(destinationFileName);
      const stream = file.createWriteStream({
        metadata: {
          contentType: options.contentType || 'application/octet-stream',
          metadata: options.metadata || {},
        },
        resumable: options.resumable !== false, // Default to resumable uploads
        validation: options.validation !== false, // Default to validation
        predefinedAcl: options.predefinedAcl, // e.g., 'publicRead', 'private'
      });

      // Handle stream events
      stream.on('error', (error) => {
        console.error('Upload failed:', error);
        reject(error);
      });

      stream.on('finish', async () => {
        try {
          console.log(`File ${destinationFileName} uploaded successfully`);
          
          // Get file metadata
          const [metadata] = await file.getMetadata();
          
          resolve({
            success: true,
            fileName: destinationFileName,
            bucket: this.bucketName,
            size: metadata.size,
            contentType: metadata.contentType,
            timeCreated: metadata.timeCreated,
            publicUrl: `https://storage.googleapis.com/${this.bucketName}/${destinationFileName}`,
            metadata: metadata
          });
        } catch (error) {
          reject(error);
        }
      });

      // Handle different source types
      if (typeof source === 'string') {
        // Source is a file path
        const readStream = fs.createReadStream(source);
        readStream.on('error', reject);
        readStream.pipe(stream);
      } else if (Buffer.isBuffer(source)) {
        // Source is a buffer
        stream.end(source);
      } else if (source && typeof source.pipe === 'function') {
        // Source is a readable stream
        source.on('error', reject);
        source.pipe(stream);
      } else {
        reject(new Error('Invalid source type. Must be file path, buffer, or readable stream.'));
      }
    });
  }

  /**
   * Upload multiple files concurrently
   * @param {Array} uploads - Array of upload configurations
   * @returns {Promise<Array>} Array of upload results
   */
  async uploadMultiple(uploads) {
    const uploadPromises = uploads.map(upload => 
      this.uploadStream(upload.source, upload.destination, upload.options)
    );
    
    return Promise.allSettled(uploadPromises);
  }

  /**
   * Create a signed URL for uploading directly to GCS
   * @param {string} fileName - Name of the file
   * @param {Object} options - Signed URL options
   * @returns {Promise<string>} Signed URL
   */
  async createSignedUploadUrl(fileName, options = {}) {
    const file = this.bucket.file(fileName);
    
    const [signedUrl] = await file.getSignedUrl({
      version: 'v4',
      action: 'write',
      expires: options.expires || Date.now() + 15 * 60 * 1000, // 15 minutes default
      contentType: options.contentType || 'application/octet-stream',
    });

    return signedUrl;
  }

  /**
   * Check if bucket exists and is accessible
   * @returns {Promise<boolean>} True if bucket exists and is accessible
   */
  async checkBucketAccess() {
    try {
      await this.bucket.getMetadata();
      return true;
    } catch (error) {
      console.error('Bucket access check failed:', error.message);
      return false;
    }
  }

  /**
   * List files in the bucket
   * @param {Object} options - List options
   * @returns {Promise<Array>} Array of file objects
   */
  async listFiles(options = {}) {
    try {
      const [files] = await this.bucket.getFiles({
        prefix: options.prefix,
        maxResults: options.maxResults || 100,
      });
      
      return files.map(file => ({
        name: file.name,
        bucket: file.bucket.name,
        size: file.metadata.size,
        contentType: file.metadata.contentType,
        timeCreated: file.metadata.timeCreated,
        updated: file.metadata.updated,
      }));
    } catch (error) {
      throw new Error(`Failed to list files: ${error.message}`);
    }
  }

  /**
   * Delete a file from the bucket
   * @param {string} fileName - Name of the file to delete
   * @returns {Promise<boolean>} True if deleted successfully
   */
  async deleteFile(fileName) {
    try {
      await this.bucket.file(fileName).delete();
      console.log(`File ${fileName} deleted successfully`);
      return true;
    } catch (error) {
      console.error(`Failed to delete file ${fileName}:`, error.message);
      return false;
    }
  }
}

module.exports = GCSStreamUploader;