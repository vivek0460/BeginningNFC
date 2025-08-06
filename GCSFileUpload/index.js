require('dotenv').config();
const express = require('express');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const GCSUploader = require('./gcs-upload');

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize GCS Uploader
const gcsUploader = new GCSUploader(
  process.env.GOOGLE_CLOUD_PROJECT_ID,
  process.env.GOOGLE_CLOUD_BUCKET_NAME,
  process.env.GOOGLE_APPLICATION_CREDENTIALS
);

// Configure multer for memory storage (files stored in memory as Buffer)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024, // 100MB limit
  },
  fileFilter: (req, file, cb) => {
    // Optional: Add file type filtering here
    console.log(`Uploading file: ${file.originalname}, type: ${file.mimetype}`);
    cb(null, true);
  }
});

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    const bucketAccessible = await gcsUploader.checkBucketAccess();
    res.json({
      status: 'healthy',
      timestamp: new Date().toISOString(),
      bucketAccessible: bucketAccessible
    });
  } catch (error) {
    res.status(500).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Upload single file endpoint
app.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    // Convert buffer to readable stream
    const fileStream = Readable.from(req.file.buffer);
    
    // Generate filename with timestamp and original extension
    const timestamp = Date.now();
    const originalName = req.file.originalname;
    const extension = path.extname(originalName);
    const baseName = path.basename(originalName, extension);
    const fileName = `${baseName}_${timestamp}${extension}`;

    // Upload options
    const uploadOptions = {
      contentType: req.file.mimetype,
      makePublic: req.body.makePublic === 'true', // Make public if requested
      metadata: {
        originalName: originalName,
        uploadedAt: new Date().toISOString(),
        uploadedBy: req.ip
      }
    };

    // Upload to GCS
    const result = await gcsUploader.uploadStream(fileStream, fileName, uploadOptions);
    
    res.json({
      success: true,
      message: 'File uploaded successfully',
      file: result
    });

  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({
      success: false,
      error: 'Upload failed',
      details: error.message
    });
  }
});

// Upload multiple files endpoint
app.post('/upload-multiple', upload.array('files', 10), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files provided' });
    }

    // Prepare file streams for upload
    const fileStreams = req.files.map((file, index) => {
      const fileStream = Readable.from(file.buffer);
      const timestamp = Date.now();
      const originalName = file.originalname;
      const extension = path.extname(originalName);
      const baseName = path.basename(originalName, extension);
      const fileName = `${baseName}_${timestamp}_${index}${extension}`;

      return {
        stream: fileStream,
        fileName: fileName,
        options: {
          contentType: file.mimetype,
          makePublic: req.body.makePublic === 'true',
          metadata: {
            originalName: originalName,
            uploadedAt: new Date().toISOString(),
            uploadedBy: req.ip
          }
        }
      };
    });

    // Upload all files
    const results = await gcsUploader.uploadMultipleStreams(fileStreams);
    
    res.json({
      success: true,
      message: `${results.length} files uploaded successfully`,
      files: results
    });

  } catch (error) {
    console.error('Multiple upload error:', error);
    res.status(500).json({
      success: false,
      error: 'Upload failed',
      details: error.message
    });
  }
});

// Upload from URL endpoint (stream from external URL)
app.post('/upload-from-url', async (req, res) => {
  try {
    const { url, fileName } = req.body;
    
    if (!url) {
      return res.status(400).json({ error: 'URL is required' });
    }

    // Import fetch dynamically (for Node.js 18+)
    const fetch = (await import('node-fetch')).default;
    
    // Fetch the file from URL
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // Get content type from response headers
    const contentType = response.headers.get('content-type') || 'application/octet-stream';
    
    // Generate filename if not provided
    const timestamp = Date.now();
    const finalFileName = fileName || `url_upload_${timestamp}`;

    // Upload options
    const uploadOptions = {
      contentType: contentType,
      makePublic: req.body.makePublic === 'true',
      metadata: {
        sourceUrl: url,
        uploadedAt: new Date().toISOString(),
        uploadedBy: req.ip
      }
    };

    // Upload the response body stream directly to GCS
    const result = await gcsUploader.uploadStream(response.body, finalFileName, uploadOptions);
    
    res.json({
      success: true,
      message: 'File uploaded from URL successfully',
      file: result
    });

  } catch (error) {
    console.error('URL upload error:', error);
    res.status(500).json({
      success: false,
      error: 'Upload from URL failed',
      details: error.message
    });
  }
});

// List files endpoint
app.get('/files', async (req, res) => {
  try {
    const files = await gcsUploader.listFiles({
      maxResults: parseInt(req.query.limit) || 50
    });
    
    res.json({
      success: true,
      files: files,
      count: files.length
    });
  } catch (error) {
    console.error('List files error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to list files',
      details: error.message
    });
  }
});

// Get signed URL endpoint
app.post('/signed-url', async (req, res) => {
  try {
    const { fileName, action = 'read', expires } = req.body;
    
    if (!fileName) {
      return res.status(400).json({ error: 'fileName is required' });
    }

    const options = {
      action: action,
      expires: expires ? new Date(expires) : Date.now() + 15 * 60 * 1000 // 15 minutes default
    };

    const signedUrl = await gcsUploader.getSignedUrl(fileName, options);
    
    res.json({
      success: true,
      signedUrl: signedUrl,
      fileName: fileName,
      action: action,
      expires: new Date(options.expires).toISOString()
    });
  } catch (error) {
    console.error('Signed URL error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate signed URL',
      details: error.message
    });
  }
});

// Delete file endpoint
app.delete('/files/:fileName', async (req, res) => {
  try {
    const { fileName } = req.params;
    
    await gcsUploader.deleteFile(fileName);
    
    res.json({
      success: true,
      message: `File ${fileName} deleted successfully`
    });
  } catch (error) {
    console.error('Delete file error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete file',
      details: error.message
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: 'File too large',
        details: 'File size exceeds the 100MB limit'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({
        success: false,
        error: 'Too many files',
        details: 'Maximum 10 files allowed'
      });
    }
  }
  
  console.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    details: error.message
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log('Make sure to configure your .env file with GCS credentials');
});

module.exports = app;