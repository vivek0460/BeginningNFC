const { Storage } = require('@google-cloud/storage');
const path = require('path');

class GCSUploader {
  constructor(projectId, bucketName, keyFilename = null) {
    // Initialize Google Cloud Storage
    const storageOptions = {
      projectId: projectId
    };
    
    // Add credentials if provided
    if (keyFilename) {
      storageOptions.keyFilename = keyFilename;
    }
    
    this.storage = new Storage(storageOptions);
    this.bucket = this.storage.bucket(bucketName);
    this.bucketName = bucketName;
  }

  /**
   * Upload a file stream to Google Cloud Storage
   * @param {ReadableStream} fileStream - The file stream to upload
   * @param {string} fileName - The destination filename in GCS
   * @param {Object} options - Additional upload options
   * @returns {Promise<Object>} Upload result with file URL and metadata
   */
  async uploadStream(fileStream, fileName, options = {}) {
    return new Promise((resolve, reject) => {
      // Create a unique filename if not provided
      const timestamp = Date.now();
      const finalFileName = fileName || `upload_${timestamp}_${Math.random().toString(36).substring(7)}`;
      
      // Create GCS file reference
      const file = this.bucket.file(finalFileName);
      
      // Configure upload stream options
      const uploadOptions = {
        metadata: {
          contentType: options.contentType || 'application/octet-stream',
          ...options.metadata
        },
        resumable: options.resumable !== false, // Default to true
        validation: options.validation !== false, // Default to true
        ...options.uploadOptions
      };

      // Create upload stream
      const uploadStream = file.createWriteStream(uploadOptions);

      // Handle upload events
      uploadStream.on('error', (error) => {
        console.error('Upload stream error:', error);
        reject(error);
      });

      uploadStream.on('finish', async () => {
        try {
          // Make file public if requested
          if (options.makePublic) {
            await file.makePublic();
          }

          // Get file metadata
          const [metadata] = await file.getMetadata();
          
          // Generate public URL
          const publicUrl = options.makePublic 
            ? `https://storage.googleapis.com/${this.bucketName}/${finalFileName}`
            : null;

          const result = {
            fileName: finalFileName,
            bucket: this.bucketName,
            size: metadata.size,
            contentType: metadata.contentType,
            timeCreated: metadata.timeCreated,
            publicUrl: publicUrl,
            gsUrl: `gs://${this.bucketName}/${finalFileName}`,
            metadata: metadata
          };

          console.log(`File uploaded successfully: ${finalFileName}`);
          resolve(result);
        } catch (error) {
          console.error('Error getting file metadata:', error);
          reject(error);
        }
      });

      // Pipe the file stream to GCS upload stream
      fileStream.pipe(uploadStream);
    });
  }

  /**
   * Upload multiple files as streams
   * @param {Array} fileStreams - Array of {stream, fileName, options} objects
   * @returns {Promise<Array>} Array of upload results
   */
  async uploadMultipleStreams(fileStreams) {
    const uploadPromises = fileStreams.map(({ stream, fileName, options }) => 
      this.uploadStream(stream, fileName, options)
    );
    
    return Promise.all(uploadPromises);
  }

  /**
   * Check if bucket exists and is accessible
   * @returns {Promise<boolean>} True if bucket is accessible
   */
  async checkBucketAccess() {
    try {
      await this.bucket.getMetadata();
      return true;
    } catch (error) {
      console.error('Bucket access error:', error.message);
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
      const [files] = await this.bucket.getFiles(options);
      return files.map(file => ({
        name: file.name,
        bucket: file.bucket.name,
        generation: file.generation,
        metageneration: file.metageneration
      }));
    } catch (error) {
      console.error('Error listing files:', error);
      throw error;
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
      console.error('Error deleting file:', error);
      throw error;
    }
  }

  /**
   * Get a signed URL for temporary access to a file
   * @param {string} fileName - Name of the file
   * @param {Object} options - Signed URL options
   * @returns {Promise<string>} Signed URL
   */
  async getSignedUrl(fileName, options = {}) {
    const file = this.bucket.file(fileName);
    const signedUrlOptions = {
      version: 'v4',
      action: options.action || 'read',
      expires: options.expires || Date.now() + 15 * 60 * 1000, // 15 minutes
      ...options
    };

    try {
      const [signedUrl] = await file.getSignedUrl(signedUrlOptions);
      return signedUrl;
    } catch (error) {
      console.error('Error generating signed URL:', error);
      throw error;
    }
  }
}

module.exports = GCSUploader;