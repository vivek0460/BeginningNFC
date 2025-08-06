# Google Cloud Storage File Upload with Node.js Streams

A comprehensive Node.js solution for uploading files to Google Cloud Storage using streams. This project provides both a reusable utility class and a complete Express.js API server for handling file uploads efficiently.

## Features

- ✅ **Stream-based uploads** - Memory efficient for large files
- ✅ **Multiple upload methods** - Form uploads, URL uploads, direct streams
- ✅ **Batch uploads** - Upload multiple files simultaneously
- ✅ **Public/Private files** - Control file accessibility
- ✅ **Signed URLs** - Generate temporary access URLs
- ✅ **File management** - List, delete, and manage uploaded files
- ✅ **Metadata support** - Add custom metadata to uploaded files
- ✅ **Error handling** - Comprehensive error handling and validation
- ✅ **Health checks** - Monitor GCS connectivity

## Prerequisites

1. **Google Cloud Project** with Cloud Storage API enabled
2. **Service Account Key** (JSON file) with Storage Admin permissions
3. **Node.js** version 16 or higher

## Setup

### 1. Clone and Install

```bash
cd GCSFileUpload
npm install
```

### 2. Configure Google Cloud Storage

#### Option A: Service Account Key (Recommended for development)

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable the Cloud Storage API
4. Go to IAM & Admin → Service Accounts
5. Create a new service account with Storage Admin role
6. Download the JSON key file

#### Option B: Default Credentials (For production/GCP environments)

If running on Google Cloud Platform (GCE, GKE, Cloud Run, etc.), you can use default credentials without a key file.

### 3. Environment Configuration

Copy the example environment file and configure it:

```bash
cp .env.example .env
```

Edit `.env` file:

```env
# Google Cloud Storage Configuration
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GOOGLE_CLOUD_BUCKET_NAME=your-bucket-name
GOOGLE_APPLICATION_CREDENTIALS=path/to/your/service-account-key.json

# Server Configuration
PORT=3000
```

### 4. Create a GCS Bucket

```bash
# Using gcloud CLI
gsutil mb gs://your-bucket-name

# Or create via Google Cloud Console
```

## Usage

### Starting the Server

```bash
# Development mode with auto-reload
npm run dev

# Production mode
npm start
```

The server will start on `http://localhost:3000`

### Health Check

```bash
curl http://localhost:3000/health
```

## API Endpoints

### 1. Upload Single File

**POST** `/upload`

Upload a single file using multipart form data.

```bash
curl -X POST \
  -F "file=@/path/to/your/file.jpg" \
  -F "makePublic=true" \
  http://localhost:3000/upload
```

**Response:**
```json
{
  "success": true,
  "message": "File uploaded successfully",
  "file": {
    "fileName": "image_1703123456789.jpg",
    "bucket": "your-bucket-name",
    "size": "2048576",
    "contentType": "image/jpeg",
    "publicUrl": "https://storage.googleapis.com/your-bucket-name/image_1703123456789.jpg",
    "gsUrl": "gs://your-bucket-name/image_1703123456789.jpg"
  }
}
```

### 2. Upload Multiple Files

**POST** `/upload-multiple`

Upload up to 10 files simultaneously.

```bash
curl -X POST \
  -F "files=@/path/to/file1.jpg" \
  -F "files=@/path/to/file2.png" \
  -F "makePublic=false" \
  http://localhost:3000/upload-multiple
```

### 3. Upload from URL

**POST** `/upload-from-url`

Upload a file directly from a URL.

```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/image.jpg",
    "fileName": "downloaded-image.jpg",
    "makePublic": true
  }' \
  http://localhost:3000/upload-from-url
```

### 4. List Files

**GET** `/files?limit=50`

List files in the bucket.

```bash
curl http://localhost:3000/files?limit=10
```

### 5. Generate Signed URL

**POST** `/signed-url`

Generate a temporary signed URL for accessing a file.

```bash
curl -X POST \
  -H "Content-Type: application/json" \
  -d '{
    "fileName": "my-file.jpg",
    "action": "read",
    "expires": "2024-12-31T23:59:59Z"
  }' \
  http://localhost:3000/signed-url
```

### 6. Delete File

**DELETE** `/files/:fileName`

Delete a file from the bucket.

```bash
curl -X DELETE http://localhost:3000/files/my-file.jpg
```

## Direct Usage (Without Express Server)

You can use the `GCSUploader` class directly in your applications:

```javascript
const GCSUploader = require('./gcs-upload');
const fs = require('fs');

async function uploadFile() {
  // Initialize uploader
  const uploader = new GCSUploader(
    'your-project-id',
    'your-bucket-name',
    'path/to/service-account-key.json'
  );

  // Upload from file stream
  const fileStream = fs.createReadStream('./my-file.pdf');
  const result = await uploader.uploadStream(fileStream, 'documents/my-file.pdf', {
    contentType: 'application/pdf',
    makePublic: false,
    metadata: {
      uploadedBy: 'user123',
      category: 'documents'
    }
  });

  console.log('Upload result:', result);
}
```

### Stream from Memory

```javascript
const { Readable } = require('stream');

// Create content in memory
const content = 'Hello, Google Cloud Storage!';
const buffer = Buffer.from(content, 'utf8');
const stream = Readable.from(buffer);

// Upload the stream
const result = await uploader.uploadStream(stream, 'text/hello.txt', {
  contentType: 'text/plain',
  makePublic: true
});
```

### Batch Upload

```javascript
const fileStreams = [
  {
    stream: fs.createReadStream('./file1.txt'),
    fileName: 'batch/file1.txt',
    options: { contentType: 'text/plain' }
  },
  {
    stream: fs.createReadStream('./file2.jpg'),
    fileName: 'batch/file2.jpg',
    options: { contentType: 'image/jpeg', makePublic: true }
  }
];

const results = await uploader.uploadMultipleStreams(fileStreams);
console.log(`Uploaded ${results.length} files`);
```

## Configuration Options

### Upload Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `contentType` | string | `'application/octet-stream'` | MIME type of the file |
| `makePublic` | boolean | `false` | Make file publicly accessible |
| `resumable` | boolean | `true` | Use resumable upload |
| `validation` | boolean | `true` | Enable upload validation |
| `metadata` | object | `{}` | Custom metadata for the file |

### Signed URL Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `action` | string | `'read'` | Action type (`'read'`, `'write'`, `'delete'`) |
| `expires` | Date/number | 15 minutes | Expiration time |
| `version` | string | `'v4'` | Signing version |

## Error Handling

The API includes comprehensive error handling:

- **400 Bad Request** - Missing files or invalid parameters
- **413 Payload Too Large** - File size exceeds 100MB limit
- **429 Too Many Requests** - Rate limiting (if implemented)
- **500 Internal Server Error** - GCS or server errors

Example error response:
```json
{
  "success": false,
  "error": "Upload failed",
  "details": "The specified bucket does not exist"
}
```

## Security Considerations

1. **Service Account Permissions**: Use least privilege principle
2. **File Validation**: Implement file type and size validation
3. **Rate Limiting**: Add rate limiting for production use
4. **CORS**: Configure CORS for web applications
5. **Authentication**: Add user authentication for production APIs

## Performance Tips

1. **Stream Processing**: Always use streams for large files
2. **Parallel Uploads**: Use batch upload for multiple files
3. **Resumable Uploads**: Enabled by default for reliability
4. **Memory Management**: Files are processed in memory-efficient streams

## Examples

Check the `examples/` directory for more usage examples:

```bash
# Run the simple upload example
node examples/simple-upload.js
```

## Troubleshooting

### Common Issues

1. **"Bucket does not exist"**
   - Verify bucket name in `.env`
   - Ensure bucket exists in your GCP project

2. **"Access Denied"**
   - Check service account permissions
   - Verify credentials file path

3. **"Request timeout"**
   - Check internet connectivity
   - Verify GCS API is enabled

4. **"File too large"**
   - Current limit is 100MB
   - Adjust in `index.js` if needed

### Enable Debug Logging

```javascript
// Add to your code for detailed logging
process.env.DEBUG = 'gcs-upload:*';
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review Google Cloud Storage documentation
3. Open an issue on GitHub