const fs = require('fs');
const path = require('path');
const GCSUploader = require('../gcs-upload');

// Example: Simple file upload using streams
async function uploadFileExample() {
  // Initialize the uploader (you can also use environment variables)
  const uploader = new GCSUploader(
    'your-project-id',
    'your-bucket-name',
    'path/to/service-account-key.json' // Optional if using default credentials
  );

  try {
    // Check bucket access first
    const hasAccess = await uploader.checkBucketAccess();
    if (!hasAccess) {
      console.error('Cannot access the bucket. Check your credentials and bucket name.');
      return;
    }

    // Example 1: Upload a file from local filesystem
    const filePath = './test-file.txt';
    
    // Create the test file if it doesn't exist
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, 'Hello from Google Cloud Storage!\nThis is a test file uploaded via stream.');
      console.log('Created test file:', filePath);
    }

    // Create a read stream from the file
    const fileStream = fs.createReadStream(filePath);
    
    // Upload with options
    const uploadOptions = {
      contentType: 'text/plain',
      makePublic: true, // Make the file publicly accessible
      metadata: {
        description: 'Test file uploaded via Node.js stream',
        uploadedAt: new Date().toISOString()
      }
    };

    console.log('Uploading file...');
    const result = await uploader.uploadStream(fileStream, 'my-test-file.txt', uploadOptions);
    
    console.log('Upload successful!');
    console.log('File details:', {
      fileName: result.fileName,
      size: result.size,
      publicUrl: result.publicUrl,
      gsUrl: result.gsUrl
    });

    // Example 2: Upload from memory (Buffer to Stream)
    console.log('\nUploading from memory buffer...');
    const textContent = 'This content is created in memory and uploaded as a stream!';
    const buffer = Buffer.from(textContent, 'utf8');
    
    // Convert buffer to readable stream
    const { Readable } = require('stream');
    const memoryStream = Readable.from(buffer);
    
    const memoryResult = await uploader.uploadStream(
      memoryStream, 
      'memory-upload.txt', 
      { 
        contentType: 'text/plain',
        makePublic: false 
      }
    );
    
    console.log('Memory upload successful!');
    console.log('File details:', {
      fileName: memoryResult.fileName,
      size: memoryResult.size,
      gsUrl: memoryResult.gsUrl
    });

    // Example 3: Generate a signed URL for the uploaded file
    console.log('\nGenerating signed URL...');
    const signedUrl = await uploader.getSignedUrl(memoryResult.fileName, {
      action: 'read',
      expires: Date.now() + 60 * 60 * 1000 // 1 hour
    });
    
    console.log('Signed URL:', signedUrl);

    // Example 4: List all files in the bucket
    console.log('\nListing files in bucket...');
    const files = await uploader.listFiles({ maxResults: 10 });
    console.log(`Found ${files.length} files:`);
    files.forEach(file => {
      console.log(`- ${file.name}`);
    });

    // Clean up: delete the test file from local filesystem
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log('\nCleaned up local test file');
    }

  } catch (error) {
    console.error('Upload failed:', error.message);
    console.error('Error details:', error);
  }
}

// Example: Upload multiple files
async function uploadMultipleFilesExample() {
  const uploader = new GCSUploader(
    'your-project-id',
    'your-bucket-name',
    'path/to/service-account-key.json'
  );

  try {
    // Create multiple test files
    const testFiles = [
      { name: 'file1.txt', content: 'Content of file 1' },
      { name: 'file2.txt', content: 'Content of file 2' },
      { name: 'file3.txt', content: 'Content of file 3' }
    ];

    // Prepare streams for upload
    const { Readable } = require('stream');
    const fileStreams = testFiles.map((file, index) => ({
      stream: Readable.from(Buffer.from(file.content, 'utf8')),
      fileName: `batch_${index}_${file.name}`,
      options: {
        contentType: 'text/plain',
        makePublic: false,
        metadata: {
          originalName: file.name,
          batchUpload: true
        }
      }
    }));

    console.log('Uploading multiple files...');
    const results = await uploader.uploadMultipleStreams(fileStreams);
    
    console.log(`Successfully uploaded ${results.length} files:`);
    results.forEach(result => {
      console.log(`- ${result.fileName} (${result.size} bytes)`);
    });

  } catch (error) {
    console.error('Batch upload failed:', error.message);
  }
}

// Run examples
async function runExamples() {
  console.log('=== Google Cloud Storage Stream Upload Examples ===\n');
  
  console.log('1. Simple File Upload Example:');
  await uploadFileExample();
  
  console.log('\n2. Multiple Files Upload Example:');
  await uploadMultipleFilesExample();
}

// Only run if this file is executed directly
if (require.main === module) {
  runExamples().catch(console.error);
}

module.exports = {
  uploadFileExample,
  uploadMultipleFilesExample
};