# Google Cloud Storage Stream Upload for Node.js

A comprehensive Node.js library for uploading files to Google Cloud Storage using streams. This library supports uploading from file paths, buffers, and readable streams with full control over upload options and metadata.

## Features

- ✅ **Stream-based uploads** - Memory efficient for large files
- ✅ **Multiple source types** - File paths, buffers, and readable streams
- ✅ **Resumable uploads** - Automatic retry for failed uploads
- ✅ **Concurrent uploads** - Upload multiple files simultaneously
- ✅ **Signed URLs** - Generate URLs for direct client uploads
- ✅ **Metadata support** - Add custom metadata to uploaded files
- ✅ **Access control** - Set predefined ACLs (public, private, etc.)
- ✅ **File management** - List, delete, and manage uploaded files

## Installation

```bash
npm install @google-cloud/storage
```

## Authentication Setup

### Method 1: Service Account Key File

1. Create a service account in Google Cloud Console
2. Download the JSON key file
3. Set the environment variable:

```bash
export GOOGLE_APPLICATION_CREDENTIALS="/path/to/your/service-account-key.json"
```

### Method 2: Environment Variables

Create a `.env` file in your project root:

```env
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GOOGLE_CLOUD_BUCKET_NAME=your-bucket-name
GOOGLE_APPLICATION_CREDENTIALS=/path/to/your/service-account-key.json
```

### Method 3: Default Application Credentials

```bash
gcloud auth application-default login
```

## Quick Start

```javascript
const GCSStreamUploader = require('./index');
const GCSConfig = require('./config');

async function uploadFile() {
  // Initialize with configuration
  const config = GCSConfig.getConfig();
  const uploader = new GCSStreamUploader(config);

  // Upload a file
  const result = await uploader.uploadStream(
    './local-file.txt',           // Source file
    'uploads/remote-file.txt',    // Destination in GCS
    {
      contentType: 'text/plain',
      metadata: { author: 'John Doe' }
    }
  );

  console.log('Upload successful:', result);
}

uploadFile().catch(console.error);
```

## API Reference

### Constructor

```javascript
const uploader = new GCSStreamUploader(options);
```

**Options:**
- `projectId` (string) - Google Cloud project ID
- `bucketName` (string) - GCS bucket name
- `keyFilename` (string) - Path to service account key file
- `credentials` (object) - Service account credentials object

### Methods

#### `uploadStream(source, destinationFileName, options)`

Upload a file to Google Cloud Storage using streams.

**Parameters:**
- `source` (string|Buffer|ReadableStream) - File path, buffer, or readable stream
- `destinationFileName` (string) - Name for the file in GCS
- `options` (object) - Upload options

**Options:**
- `contentType` (string) - MIME type of the file
- `metadata` (object) - Custom metadata
- `resumable` (boolean) - Enable resumable uploads (default: true)
- `validation` (boolean) - Enable validation (default: true)
- `predefinedAcl` (string) - Access control ('publicRead', 'private', etc.)

**Returns:** Promise<Object> with upload result

#### `uploadMultiple(uploads)`

Upload multiple files concurrently.

**Parameters:**
- `uploads` (Array) - Array of upload configurations

**Example:**
```javascript
const uploads = [
  {
    source: './file1.txt',
    destination: 'uploads/file1.txt',
    options: { contentType: 'text/plain' }
  },
  {
    source: Buffer.from('content'),
    destination: 'uploads/file2.txt',
    options: { contentType: 'text/plain' }
  }
];

const results = await uploader.uploadMultiple(uploads);
```

#### `createSignedUploadUrl(fileName, options)`

Create a signed URL for direct uploads to GCS.

**Parameters:**
- `fileName` (string) - Name of the file
- `options` (object) - Signed URL options
  - `expires` (number) - Expiration timestamp
  - `contentType` (string) - Expected content type

**Returns:** Promise<string> - Signed URL

#### `checkBucketAccess()`

Check if the bucket exists and is accessible.

**Returns:** Promise<boolean>

#### `listFiles(options)`

List files in the bucket.

**Parameters:**
- `options` (object) - List options
  - `prefix` (string) - File prefix filter
  - `maxResults` (number) - Maximum number of results

**Returns:** Promise<Array> - Array of file objects

#### `deleteFile(fileName)`

Delete a file from the bucket.

**Parameters:**
- `fileName` (string) - Name of the file to delete

**Returns:** Promise<boolean>

## Usage Examples

### Upload from File Path

```javascript
const result = await uploader.uploadStream(
  './document.pdf',
  'documents/document.pdf',
  {
    contentType: 'application/pdf',
    metadata: {
      uploadedBy: 'user123',
      category: 'documents'
    }
  }
);
```

### Upload from Buffer

```javascript
const buffer = Buffer.from('Hello World!', 'utf8');
const result = await uploader.uploadStream(
  buffer,
  'text/hello.txt',
  { contentType: 'text/plain' }
);
```

### Upload from Readable Stream

```javascript
const fs = require('fs');
const stream = fs.createReadStream('./large-file.zip');

const result = await uploader.uploadStream(
  stream,
  'archives/large-file.zip',
  {
    contentType: 'application/zip',
    resumable: true
  }
);
```

### Public File Upload

```javascript
const result = await uploader.uploadStream(
  './image.jpg',
  'public/image.jpg',
  {
    contentType: 'image/jpeg',
    predefinedAcl: 'publicRead'
  }
);

console.log('Public URL:', result.publicUrl);
```

### Batch Upload

```javascript
const files = ['file1.txt', 'file2.txt', 'file3.txt'];
const uploads = files.map(file => ({
  source: `./${file}`,
  destination: `batch/${file}`,
  options: { contentType: 'text/plain' }
}));

const results = await uploader.uploadMultiple(uploads);
results.forEach((result, index) => {
  if (result.status === 'fulfilled') {
    console.log(`✅ ${files[index]} uploaded successfully`);
  } else {
    console.error(`❌ ${files[index]} failed:`, result.reason.message);
  }
});
```

## Error Handling

```javascript
try {
  const result = await uploader.uploadStream(
    './file.txt',
    'uploads/file.txt'
  );
  console.log('Success:', result);
} catch (error) {
  console.error('Upload failed:', error.message);
  
  // Handle specific errors
  if (error.code === 404) {
    console.error('Bucket not found');
  } else if (error.code === 403) {
    console.error('Permission denied');
  }
}
```

## Configuration

### Environment Variables

```env
# Required
GOOGLE_CLOUD_PROJECT_ID=your-project-id
GOOGLE_CLOUD_BUCKET_NAME=your-bucket-name

# Authentication (choose one)
GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account-key.json
# OR
GOOGLE_CLOUD_CREDENTIALS={"type":"service_account","project_id":"..."}

# Optional
DEFAULT_CONTENT_TYPE=application/octet-stream
```

### Programmatic Configuration

```javascript
const uploader = new GCSStreamUploader({
  projectId: 'my-project',
  bucketName: 'my-bucket',
  keyFilename: './service-account.json'
});

// Or with credentials object
const uploader = new GCSStreamUploader({
  projectId: 'my-project',
  bucketName: 'my-bucket',
  credentials: {
    type: 'service_account',
    project_id: 'my-project',
    private_key: '...',
    client_email: '...'
  }
});
```

## Best Practices

1. **Use streams for large files** to avoid memory issues
2. **Enable resumable uploads** for reliability (enabled by default)
3. **Set appropriate content types** for better file handling
4. **Use batch uploads** for multiple small files
5. **Handle errors gracefully** with proper error checking
6. **Set metadata** for better file organization
7. **Use signed URLs** for client-side uploads when possible

## Running Examples

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your configuration
nano .env

# Run examples
npm run example
```

## License

MIT

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## Support

For issues and questions:
- Check the [Google Cloud Storage documentation](https://cloud.google.com/storage/docs)
- Review the [Node.js client library documentation](https://googleapis.dev/nodejs/storage/latest/)
- Open an issue in this repository