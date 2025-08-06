require('dotenv').config();

/**
 * Configuration helper for Google Cloud Storage
 */
class GCSConfig {
  static getConfig() {
    const config = {
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
      bucketName: process.env.GOOGLE_CLOUD_BUCKET_NAME,
    };

    // Authentication method 1: Key file path
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      config.keyFilename = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    }
    
    // Authentication method 2: Credentials object
    if (process.env.GOOGLE_CLOUD_CREDENTIALS) {
      try {
        config.credentials = JSON.parse(process.env.GOOGLE_CLOUD_CREDENTIALS);
      } catch (error) {
        console.error('Invalid GOOGLE_CLOUD_CREDENTIALS JSON:', error.message);
      }
    }

    // Validate required configuration
    if (!config.projectId) {
      throw new Error('GOOGLE_CLOUD_PROJECT_ID is required');
    }
    
    if (!config.bucketName) {
      throw new Error('GOOGLE_CLOUD_BUCKET_NAME is required');
    }

    if (!config.keyFilename && !config.credentials) {
      console.warn('Warning: No authentication credentials provided. Make sure you have:');
      console.warn('1. GOOGLE_APPLICATION_CREDENTIALS environment variable set, or');
      console.warn('2. GOOGLE_CLOUD_CREDENTIALS environment variable set, or');
      console.warn('3. Default application credentials configured (gcloud auth application-default login)');
    }

    return config;
  }

  /**
   * Create GCS configuration from parameters
   * @param {Object} params - Configuration parameters
   * @returns {Object} GCS configuration
   */
  static createConfig(params) {
    const config = {
      projectId: params.projectId || process.env.GOOGLE_CLOUD_PROJECT_ID,
      bucketName: params.bucketName || process.env.GOOGLE_CLOUD_BUCKET_NAME,
    };

    if (params.keyFilename) {
      config.keyFilename = params.keyFilename;
    } else if (params.credentials) {
      config.credentials = params.credentials;
    } else if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
      config.keyFilename = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    } else if (process.env.GOOGLE_CLOUD_CREDENTIALS) {
      try {
        config.credentials = JSON.parse(process.env.GOOGLE_CLOUD_CREDENTIALS);
      } catch (error) {
        console.error('Invalid GOOGLE_CLOUD_CREDENTIALS JSON:', error.message);
      }
    }

    return config;
  }
}

module.exports = GCSConfig;